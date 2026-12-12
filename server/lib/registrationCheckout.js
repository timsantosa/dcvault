'use strict';

// Pure decisions for a PayPal order. Callers talk to PayPal and the database.

const CHECKOUT_ACTIONS = {
  pending: 'capture',
  captured: 'write',
  writing: 'busy',
  completed: 'done',
};

const FLOWS = ['registration', 'event_registration', 'compete', 'pole_quarterly', 'pole_48h'];

function isCheckoutFlow(flow) {
  return FLOWS.indexOf(flow) !== -1;
}

function normalizeCheckoutAmount(amount) {
  let text = amount;
  if (typeof amount === 'number' && Number.isFinite(amount)) {
    text = amount.toFixed(2);
  }
  if (typeof text !== 'string' || !/^\d+\.\d{2}$/.test(text)) {
    return { ok: false, message: 'Invalid payment amount.' };
  }
  const value = Number(text);
  if (value < 0.01 || value > 10000) {
    return { ok: false, message: 'Invalid payment amount.' };
  }
  return { ok: true, total: text };
}

function paymentDescription(flow, purchaseInfo) {
  const athlete = (purchaseInfo && purchaseInfo.athleteInfo) || {};
  const name = [athlete.fname, athlete.lname].filter(Boolean).join(' ').trim();
  let text = 'DC Vault';
  if (flow === 'registration') {
    text = name ? 'DC Vault registration for ' + name : 'DC Vault training registration';
  } else if (flow === 'event_registration' || flow === 'compete') {
    text = name ? 'DC Vault event for ' + name : 'DC Vault event registration';
  } else if (flow === 'pole_quarterly') {
    text = 'DC Vault quarterly pole rental';
  } else if (flow === 'pole_48h') {
    text = 'DC Vault 48 hour pole rental';
  }
  return text.slice(0, 127);
}

function validPaypalId(value) {
  return typeof value === 'string' && /^[A-Za-z0-9-]{6,64}$/.test(value);
}

function buildPaypalOrder(input) {
  const source = input || {};
  return {
    intent: 'CAPTURE',
    application_context: {
      shipping_preference: 'NO_SHIPPING',
      user_action: 'PAY_NOW',
    },
    purchase_units: [
      {
        amount: { currency_code: 'USD', value: source.total },
        description: paymentDescription(source.flow, source.purchaseInfo),
        custom_id: String(source.checkoutId).slice(0, 127),
      },
    ],
  };
}

function captureRecord(body) {
  try {
    return body.purchase_units[0].payments.captures[0];
  } catch (error) {
    return null;
  }
}

// statusCode and body: a capture response, or a fetched order when the capture was already done.
// alreadyDone means PayPal captured earlier, so the database write should still run.
function interpretPaypalCapture(statusCode, body) {
  const payload = body || {};
  const captured = captureRecord(payload);
  if (statusCode >= 200 && statusCode < 300 && payload.status === 'COMPLETED' && captured && captured.status === 'COMPLETED') {
    return {
      ok: true,
      alreadyDone: false,
      captureId: captured.id,
      value: captured.amount && captured.amount.value,
      payerId: payload.payer && payload.payer.payer_id,
    };
  }
  const details = payload.details || [];
  const already = payload.name === 'ORDER_ALREADY_CAPTURED' || details.some((detail) => {
    return detail && detail.issue === 'ORDER_ALREADY_CAPTURED';
  });
  if (already) {
    return { ok: true, alreadyDone: true };
  }
  return { ok: false };
}

function nextCheckoutAction(status) {
  return CHECKOUT_ACTIONS[status] || 'missing';
}

module.exports = {
  isCheckoutFlow,
  normalizeCheckoutAmount,
  paymentDescription,
  validPaypalId,
  buildPaypalOrder,
  captureRecord,
  interpretPaypalCapture,
  nextCheckoutAction,
};
