'use strict';

const helpers = require('./helpers');
const { buildWebsitePurchaseGrant } = require('./creditInventory');
const { toClassPackageJson } = require('./classPackageCatalog');
const {
  isCatalogFlagOn,
  resolvePaidCatalogPurchase,
  registrationPurchaseFields,
} = require('./registrationCatalog');

async function loadCatalogState(db) {
  const settings = await db.tables.RegistrationSettings.findOne({ where: { id: 1 } });
  const useClassPackageCatalog = isCatalogFlagOn(settings);
  if (!useClassPackageCatalog) {
    return { useClassPackageCatalog: false, packages: [] };
  }
  const rows = await db.tables.ClassPackages.findAll();
  return {
    useClassPackageCatalog: true,
    packages: rows.map(toClassPackageJson),
  };
}

async function createWebsitePurchaseGrant(db, input) {
  const existing = await db.tables.CreditGrants.findAll({
    where: { purchaseId: input.purchaseId },
  });
  const built = buildWebsitePurchaseGrant({
    athleteId: input.athleteId,
    classPackage: input.classPackage,
    purchaseId: input.purchaseId,
    season: input.season,
    today: new Date(),
    existingGrants: existing,
  });
  if (!built.created) {
    return;
  }
  try {
    await db.tables.CreditGrants.create(built.grant);
  } catch (error) {
    if (!error || error.name !== 'SequelizeUniqueConstraintError') {
      throw error;
    }
  }
}

function paymentIdOf(purchaseInfo) {
  const id = purchaseInfo && purchaseInfo.payment && purchaseInfo.payment.paymentId;
  if (typeof id !== 'string' || !id.trim()) {
    return null;
  }
  return id.trim();
}

function sendRegistrationEmails(addresses) {
  const seen = {};
  addresses.forEach((email) => {
    if (!email || seen[email]) {
      return;
    }
    seen[email] = true;
    try {
      helpers.sendConfirmationEmails(email);
    } catch (error) {
      console.error('Registration confirmation email failed:', email, error.message);
    }
  });
}

// Writes the athlete, purchase, and credit grant for one paid registration.
// A second call with the same PayPal payment id returns the purchase already stored
// and still creates the grant if that part failed the first time.
// Catalog problems do not reject the save: the payment has already been captured.
async function saveRegistrationPurchase(db, input) {
  const purchaseInfo = input && input.purchaseInfo;
  const userId = input && input.userId;
  if (!purchaseInfo || !purchaseInfo.athleteInfo || !purchaseInfo.selectPackage || !purchaseInfo.agreement) {
    return { ok: false, status: 400, message: 'missing purchase details' };
  }
  if (userId == null) {
    return { ok: false, status: 400, message: 'missing purchase details' };
  }

  const catalogState = await loadCatalogState(db);
  let inviteLevel = null;
  const selectPackage = purchaseInfo.selectPackage;
  if (selectPackage.invite) {
    const invite = await db.tables.Invites.findOne({ where: { code: selectPackage.invite } });
    if (invite) {
      inviteLevel = invite.level;
    }
  }
  const resolved = resolvePaidCatalogPurchase({
    useClassPackageCatalog: catalogState.useClassPackageCatalog,
    membership: selectPackage.membership,
    packages: catalogState.packages,
    inviteLevel: inviteLevel,
    season: selectPackage.quarter,
  });
  const catalogPurchase = resolved.grant ? resolved : null;

  const paymentId = paymentIdOf(purchaseInfo);
  if (paymentId) {
    const existing = await db.tables.Purchases.findOne({ where: { paymentId: paymentId } });
    if (existing) {
      if (catalogPurchase) {
        await createWebsitePurchaseGrant(db, {
          athleteId: existing.athleteId,
          classPackage: catalogPurchase.classPackage,
          purchaseId: existing.id,
          season: catalogPurchase.season,
        });
      }
      return { ok: true, alreadySaved: true, purchaseId: existing.id, emailSent: true };
    }
  }

  const athlete = purchaseInfo.athleteInfo;
  let foundAthlete = null;
  if (athlete.athleteId) {
    foundAthlete = await db.tables.Athletes.findOne({
      where: { id: athlete.athleteId, userId: userId },
    });
  }
  if (!foundAthlete && !athlete.athleteId) {
    foundAthlete = await db.tables.Athletes.findOne({
      where: { firstName: athlete.fname, lastName: athlete.lname, dob: athlete.dob, userId: userId },
    });
  }

  const athleteData = {
    firstName: athlete.fname,
    lastName: athlete.lname,
    dob: athlete.dob,
    email: athlete.email,
    notifications: athlete.lstserv,
    emergencyContactName: athlete['emergency-contact'],
    emergencyContactRelation: athlete['emergency-relation'],
    emergencyContactMDN: athlete['emergency-phone'],
    school: athlete.school,
    state: athlete.state,
    usatf: athlete.usatf,
    gender: athlete.gender,
    userId: userId,
    medConditions: athlete.conditions,
  };

  const savedAthlete = foundAthlete
    ? await foundAthlete.update(athleteData)
    : await db.tables.Athletes.create(athleteData);
  const athleteId = savedAthlete.dataValues.id;

  let group = selectPackage.group;
  let membership = selectPackage.membership;
  let month = selectPackage.month;
  const purchaseFields = registrationPurchaseFields({
    catalogPurchase: catalogPurchase,
    group: group,
    membership: membership,
    month: month,
  });
  group = purchaseFields.group;
  membership = purchaseFields.membership;
  month = purchaseFields.month;

  let apparel = selectPackage.apparel;
  if (selectPackage.yesApparel === 'none') {
    apparel = 'none';
  } else if (apparel === '') {
    apparel = 'purchased, need size';
  }
  if (group == 'fly-kids') {
    purchaseInfo.selectPackage.strengthFam = 'yes';
  }

  const payment = purchaseInfo.payment || {};
  let purchase;
  try {
    purchase = await db.tables.Purchases.create({
      athleteId: athleteId,
      userId: userId,
      quarter: catalogPurchase ? catalogPurchase.season : selectPackage.quarter,
      month: month,
      group: group,
      facility: selectPackage.facility,
      waiverSignatory: purchaseInfo.agreement.name,
      size: apparel,
      strength: selectPackage.strength,
      strengthFam: selectPackage.strengthFam,
      membership: membership,
      waiverDate: purchaseInfo.agreement.date,
      paymentId: payment.paymentId,
      payerId: payment.payerId,
    });
  } catch (error) {
    if (!error || error.name !== 'SequelizeUniqueConstraintError' || !paymentId) {
      throw error;
    }
    const raced = await db.tables.Purchases.findOne({ where: { paymentId: paymentId } });
    if (!raced) {
      throw error;
    }
    if (catalogPurchase) {
      await createWebsitePurchaseGrant(db, {
        athleteId: raced.athleteId,
        classPackage: catalogPurchase.classPackage,
        purchaseId: raced.id,
        season: catalogPurchase.season,
      });
    }
    return { ok: true, alreadySaved: true, purchaseId: raced.id, emailSent: true };
  }

  if (catalogPurchase) {
    await createWebsitePurchaseGrant(db, {
      athleteId: athleteId,
      classPackage: catalogPurchase.classPackage,
      purchaseId: purchase.id,
      season: catalogPurchase.season,
    });
  }

  if (selectPackage.invite) {
    try {
      await db.tables.Invites.destroy({ where: { code: selectPackage.invite } });
    } catch (error) {
      console.error('Registration invite cleanup failed:', error.message);
    }
  }
  if (payment.discount) {
    try {
      await db.tables.Discounts.destroy({ where: { code: payment.discount } });
    } catch (error) {
      console.error('Registration discount cleanup failed:', error.message);
    }
  }

  const user = await db.tables.Users.findOne({ where: { id: userId } });
  const athleteEmail = athlete.email;
  sendRegistrationEmails([user && user.email, athleteEmail]);

  return { ok: true, alreadySaved: false, purchaseId: purchase.id, emailSent: true };
}

module.exports = {
  loadCatalogState,
  saveRegistrationPurchase,
};
