'use strict';

const { loadCatalogState, saveRegistrationPurchase } = require('./saveRegistrationPurchase');
const { saveEventPurchase } = require('./saveEventPurchase');
const { savePoleRental } = require('./savePoleRental');
const { resolveCatalogPurchase } = require('./registrationCatalog');
const {
  amountsMatch,
  registrationTotalUsd,
  legacyTrainingPackageUsd,
  chargeShirt,
  eventTotalUsd,
  competitionTotalUsd,
  poleTotalUsd,
} = require('./checkoutAmounts');
const {
  isCheckoutFlow,
  normalizeCheckoutAmount,
  buildPaypalOrder,
  interpretPaypalCapture,
  nextCheckoutAction,
  validPaypalId,
} = require('./registrationCheckout');
const {
  paypalCredentials,
  createPaypalOrder,
  capturePaypalOrder,
  getPaypalOrder,
} = require('./paypalApi');

async function registrationPackageUsd(db, purchaseInfo) {
  const selectPackage = purchaseInfo.selectPackage || {};
  const catalogState = await loadCatalogState(db);
  if (!catalogState.useClassPackageCatalog) {
    return { ok: true, packageUsd: legacyTrainingPackageUsd(selectPackage) };
  }
  let inviteLevel = null;
  if (selectPackage.invite) {
    const invite = await db.tables.Invites.findOne({ where: { code: selectPackage.invite } });
    if (invite) {
      inviteLevel = invite.level;
    }
  }
  const resolved = resolveCatalogPurchase({
    useClassPackageCatalog: true,
    membership: selectPackage.membership,
    packages: catalogState.packages,
    inviteLevel: inviteLevel,
    season: selectPackage.quarter,
  });
  if (!resolved.ok) {
    return { ok: false, message: resolved.message };
  }
  const selected = catalogState.packages.find((pkg) => Number(pkg.id) === resolved.classPackage.id);
  const packageUsd = selected ? Number(selected.price) : NaN;
  if (!Number.isFinite(packageUsd)) {
    return { ok: false, message: 'That package is not available.' };
  }
  return { ok: true, packageUsd: packageUsd };
}

async function discountFraction(db, purchaseInfo) {
  const code = purchaseInfo && purchaseInfo.payment && purchaseInfo.payment.discount;
  if (!code) {
    return { ok: true, fraction: 0 };
  }
  const row = await db.tables.Discounts.findOne({ where: { code: code } });
  if (!row) {
    return { ok: false, message: 'Invalid or expired discount.' };
  }
  const fraction = Number(row.amount);
  if (!Number.isFinite(fraction) || fraction < 0) {
    return { ok: true, fraction: 0 };
  }
  return { ok: true, fraction: fraction > 1 ? 1 : fraction };
}

async function expectedTotal(db, flow, body) {
  if (flow === 'registration') {
    const purchaseInfo = body && body.purchaseInfo;
    if (!purchaseInfo || !purchaseInfo.selectPackage) {
      return { ok: false, message: 'missing purchase details' };
    }
    const priced = await registrationPackageUsd(db, purchaseInfo);
    if (!priced.ok) {
      return priced;
    }
    const discount = await discountFraction(db, purchaseInfo);
    if (!discount.ok) {
      return discount;
    }
    const total = registrationTotalUsd({
      packageUsd: priced.packageUsd,
      discountFraction: discount.fraction,
      chargeShirt: chargeShirt(purchaseInfo.selectPackage),
    });
    if (!total) {
      return { ok: false, message: 'Invalid payment amount.' };
    }
    return { ok: true, total: total };
  }
  if (flow === 'event_registration') {
    const athlete = body && body.purchaseInfo && body.purchaseInfo.athleteInfo;
    if (!athlete) {
      return { ok: false, message: 'missing purchase details' };
    }
    const total = eventTotalUsd(athlete);
    if (!total || Number(total) < 0.01) {
      return { ok: false, message: 'Invalid payment amount.' };
    }
    return { ok: true, total: total };
  }
  if (flow === 'compete') {
    const athlete = body && body.purchaseInfo && body.purchaseInfo.athleteInfo;
    if (!athlete) {
      return { ok: false, message: 'missing purchase details' };
    }
    const total = competitionTotalUsd(athlete);
    if (!total || Number(total) < 0.01) {
      return { ok: false, message: 'Invalid payment amount.' };
    }
    return { ok: true, total: total };
  }
  if (flow === 'pole_quarterly' || flow === 'pole_48h') {
    return { ok: true, total: poleTotalUsd(flow) };
  }
  return { ok: false, message: 'Unknown payment.' };
}

function payloadForFlow(flow, body) {
  if (flow === 'registration' || flow === 'event_registration' || flow === 'compete') {
    return body.purchaseInfo || null;
  }
  return {
    athleteId: body.athleteId,
    period: flow === 'pole_quarterly' ? 'quarterly' : 'oneTime',
    quarter: body.quarter || null,
  };
}

async function startCheckout(db, input) {
  const flow = input && input.flow;
  const body = input && input.body || {};
  if (!isCheckoutFlow(flow)) {
    return { ok: false, status: 400, message: 'Unknown payment.' };
  }
  if (!paypalCredentials().configured) {
    return { ok: false, status: 503, message: 'PayPal is not configured.' };
  }
  const quoted = normalizeCheckoutAmount(body.amount);
  if (!quoted.ok) {
    return { ok: false, status: 400, message: quoted.message };
  }
  const expected = await expectedTotal(db, flow, body);
  if (!expected.ok) {
    return { ok: false, status: 400, message: expected.message };
  }
  if (!amountsMatch(quoted.total, expected.total)) {
    return { ok: false, status: 400, message: 'The payment amount does not match the order.' };
  }
  const payload = payloadForFlow(flow, body);
  if (!payload) {
    return { ok: false, status: 400, message: 'missing purchase details' };
  }
  if ((flow === 'registration' || flow === 'event_registration' || flow === 'compete') && !payload.athleteInfo) {
    return { ok: false, status: 400, message: 'missing purchase details' };
  }
  if (flow === 'registration' && !payload.agreement) {
    return { ok: false, status: 400, message: 'missing purchase details' };
  }
  if ((flow === 'pole_quarterly' || flow === 'pole_48h') && payload.athleteId == null) {
    return { ok: false, status: 400, message: 'missing rental details' };
  }
  if (flow === 'pole_quarterly' && !payload.quarter) {
    return { ok: false, status: 400, message: 'missing rental details' };
  }

  const checkout = await db.tables.RegistrationCheckouts.create({
    userId: input.userId == null ? null : input.userId,
    flow: flow,
    status: 'pending',
    paypalPaymentId: null,
    amount: expected.total,
    payload: JSON.stringify(payload),
    purchaseId: null,
  });

  let created;
  try {
    created = await createPaypalOrder(buildPaypalOrder({
      total: expected.total,
      flow: flow,
      purchaseInfo: body.purchaseInfo,
      checkoutId: checkout.id,
    }));
  } catch (error) {
    await checkout.destroy().catch(() => {});
    console.error('PayPal create order error:', error.message);
    return { ok: false, status: 502, message: 'PayPal could not start the payment.' };
  }
  if (created.statusCode < 200 || created.statusCode >= 300 || !created.body || !validPaypalId(created.body.id)) {
    await checkout.destroy().catch(() => {});
    console.error('PayPal create order rejected:', created.body && created.body.name, created.body && created.body.message);
    return { ok: false, status: 502, message: 'PayPal could not start the payment.' };
  }
  await checkout.update({ paypalPaymentId: created.body.id });
  return { ok: true, orderID: created.body.id };
}

async function readCapture(orderId) {
  const captured = await capturePaypalOrder(orderId);
  const interpreted = interpretPaypalCapture(captured.statusCode, captured.body);
  if (interpreted.ok && !interpreted.alreadyDone) {
    return interpreted;
  }
  if (interpreted.ok && interpreted.alreadyDone) {
    const order = await getPaypalOrder(orderId);
    const fetched = interpretPaypalCapture(order.statusCode, order.body);
    if (fetched.ok && fetched.captureId) {
      return { ok: true, alreadyDone: true, captureId: fetched.captureId, value: fetched.value, payerId: fetched.payerId };
    }
  }
  console.error('PayPal capture rejected:', orderId, captured.body && captured.body.name, captured.body && captured.body.message);
  return { ok: false };
}

async function writeCheckout(db, checkout, capture) {
  const flow = checkout.flow || 'registration';
  const payload = JSON.parse(checkout.payload);
  if (flow === 'registration') {
    payload.payment = Object.assign({}, payload.payment, {
      paymentId: capture.captureId,
      payerId: capture.payerId || checkout.paypalPaymentId,
    });
    return saveRegistrationPurchase(db, { userId: checkout.userId, purchaseInfo: payload });
  }
  if (flow === 'event_registration' || flow === 'compete') {
    payload['event-payment'] = {
      paymentId: capture.captureId,
      payerId: capture.payerId || checkout.paypalPaymentId,
    };
    return saveEventPurchase(db, { flow: flow, purchaseInfo: payload });
  }
  return savePoleRental(db, {
    athleteId: payload.athleteId,
    period: payload.period,
    quarter: payload.quarter,
  });
}

// Captures the order and writes the registration, event, or rental.
// A second call for the same order returns the row already stored.
async function finishCheckout(db, checkout) {
  let action = nextCheckoutAction(checkout.status);
  if (action === 'done') {
    return { ok: true, alreadySaved: true, purchaseId: checkout.purchaseId, emailSent: true };
  }
  if (action === 'missing') {
    return { ok: false, status: 404, charged: false, message: 'checkout not found' };
  }
  if (action === 'busy') {
    const again = await db.tables.RegistrationCheckouts.findOne({ where: { id: checkout.id } });
    if (again && (again.status === 'completed' || again.purchaseId)) {
      return { ok: true, alreadySaved: true, purchaseId: again.purchaseId, emailSent: true };
    }
    await db.tables.RegistrationCheckouts.update(
      { status: 'captured' },
      { where: { id: checkout.id, status: 'writing', purchaseId: null } }
    );
    return { ok: false, status: 409, charged: true, message: 'Your payment was received, but the registration is not saved yet.' };
  }

  let charged = checkout.status === 'captured';
  let captureResult;
  if (action === 'capture') {
    const captured = await readCapture(checkout.paypalPaymentId);
    if (!captured.ok) {
      return { ok: false, status: 502, charged: false, message: 'PayPal could not capture the payment.' };
    }
    if (captured.value && !amountsMatch(captured.value, checkout.amount)) {
      console.error('PayPal capture amount differs from checkout', checkout.paypalPaymentId, captured.value, checkout.amount);
    }
    charged = true;
    const [claimed] = await db.tables.RegistrationCheckouts.update(
      { status: 'writing' },
      { where: { id: checkout.id, status: 'pending' } }
    );
    if (!claimed) {
      const again = await db.tables.RegistrationCheckouts.findOne({ where: { id: checkout.id } });
      if (again && again.status === 'completed') {
        return { ok: true, alreadySaved: true, purchaseId: again.purchaseId, emailSent: true };
      }
      return { ok: false, status: 409, charged: true, message: 'Your payment was received, but the registration is not saved yet.' };
    }
    checkout.status = 'writing';
    captureResult = captured;
  } else {
    captureResult = await readCapture(checkout.paypalPaymentId);
    if (!captureResult.ok || !captureResult.captureId) {
      return { ok: false, status: 502, charged: true, message: 'Your payment was received, but the registration is not saved yet.' };
    }
    const [claimed] = await db.tables.RegistrationCheckouts.update(
      { status: 'writing' },
      { where: { id: checkout.id, status: 'captured', purchaseId: null } }
    );
    if (!claimed) {
      const again = await db.tables.RegistrationCheckouts.findOne({ where: { id: checkout.id } });
      if (again && (again.status === 'completed' || again.purchaseId)) {
        return { ok: true, alreadySaved: true, purchaseId: again.purchaseId, emailSent: true };
      }
      return { ok: false, status: 409, charged: true, message: 'Your payment was received, but the registration is not saved yet.' };
    }
  }

  let saved;
  try {
    saved = await writeCheckout(db, checkout, captureResult);
  } catch (error) {
    await db.tables.RegistrationCheckouts.update(
      { status: 'captured' },
      { where: { id: checkout.id, status: 'writing' } }
    );
    throw error;
  }
  if (!saved.ok) {
    await db.tables.RegistrationCheckouts.update(
      { status: 'captured' },
      { where: { id: checkout.id, status: 'writing' } }
    );
    console.error('Checkout save failed after PayPal capture:', checkout.paypalPaymentId, saved.message);
    return { ok: false, status: 500, charged: true, message: 'Your payment was received, but the registration is not saved yet.' };
  }
  await checkout.update({ status: 'completed', purchaseId: saved.purchaseId });
  return {
    ok: true,
    alreadySaved: !!saved.alreadySaved,
    purchaseId: saved.purchaseId,
    emailSent: !!saved.emailSent,
    charged: charged,
  };
}

module.exports = {
  expectedTotal,
  startCheckout,
  finishCheckout,
};
