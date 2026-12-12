'use strict';

const helpers = require('./helpers');

function joinedDates(athlete) {
  const parts = [];
  for (let i = 1; i <= 10; i += 1) {
    const value = athlete['dates' + i];
    if (value) {
      parts.push(value);
    }
  }
  if (!parts.length) {
    return '';
  }
  return parts.join(', ') + ', ';
}

function sendEventEmail(flow, athlete, dates) {
  const email = athlete && athlete.email;
  if (!email) {
    return;
  }
  const emailData = JSON.stringify({
    firstName: athlete.fname,
    lastName: athlete.lname,
    email: athlete.email,
  });
  const sender = flow === 'event_registration'
    ? helpers.sendDMVEventConfirmationEmails
    : helpers.sendEventConfirmationEmails;
  try {
    const pending = flow === 'event_registration'
      ? sender(email, emailData, dates)
      : sender(email, emailData);
    if (pending && typeof pending.catch === 'function') {
      pending.catch((error) => {
        console.error('Event confirmation email failed:', email, error.message);
      });
    }
  } catch (error) {
    console.error('Event confirmation email failed:', email, error.message);
  }
}

// Writes the event athlete and event purchase. A second call with the same
// PayPal capture id returns the purchase already stored.
async function saveEventPurchase(db, input) {
  const purchaseInfo = input && input.purchaseInfo;
  const athlete = purchaseInfo && purchaseInfo.athleteInfo;
  if (!athlete) {
    return { ok: false, status: 400, message: 'missing purchase details' };
  }
  const payment = purchaseInfo['event-payment'] || {};
  const paymentId = typeof payment.paymentId === 'string' && payment.paymentId.trim()
    ? payment.paymentId.trim()
    : null;

  if (paymentId) {
    const existing = await db.tables.EventPurchases.findOne({ where: { paymentId: paymentId } });
    if (existing) {
      return { ok: true, alreadySaved: true, purchaseId: existing.id, emailSent: true };
    }
  }

  const ageInt = parseInt(athlete.age, 10);
  if (isNaN(ageInt)) {
    console.warn('Event finalize: missing/invalid age, saving with null age', {
      paymentId: paymentId,
      age: athlete.age,
    });
  }

  const dates = joinedDates(athlete);
  let purchase;
  try {
    await db.tables.EventAthletes.create({
      firstName: athlete.fname,
      lastName: athlete.lname,
      email: athlete.email,
      dob: athlete.dob,
      pr: athlete.pr,
      team: athlete.team,
      usatf: athlete.usatf,
      emergencyContactName: athlete['emergency-contact'],
      emergencyContactMDN: athlete['emergency-phone'],
      emergencyContactRelation: athlete['emergency-relation'],
      gender: athlete.gender,
      state: athlete.state,
      division: athlete.division,
      accomplishments: athlete.accomplishments,
      dates: dates,
      age: isNaN(ageInt) ? null : ageInt,
    });
    purchase = await db.tables.EventPurchases.create({
      waiverSignatory: purchaseInfo.agreement ? purchaseInfo.agreement.name : 'Not provided',
      waiverDate: purchaseInfo.agreement ? purchaseInfo.agreement.date : null,
      paymentId: paymentId,
      payerId: payment.payerId || null,
      athlete: (athlete.fname || '') + (athlete.lname || ''),
    });
  } catch (error) {
    if (!error || error.name !== 'SequelizeUniqueConstraintError' || !paymentId) {
      throw error;
    }
    const raced = await db.tables.EventPurchases.findOne({ where: { paymentId: paymentId } });
    if (!raced) {
      throw error;
    }
    return { ok: true, alreadySaved: true, purchaseId: raced.id, emailSent: true };
  }

  sendEventEmail(input.flow || 'event_registration', athlete, dates);
  return { ok: true, alreadySaved: false, purchaseId: purchase.id, emailSent: true };
}

module.exports = {
  joinedDates,
  saveEventPurchase,
};
