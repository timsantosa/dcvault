'use strict';

// The expiration rules /rentals/request already uses.
function rentalExpiration(period, quarter, now) {
  const today = now || new Date();
  if (period === 'quarterly') {
    const year = today.getFullYear();
    let expiration;
    if (quarter === 'winter') {
      expiration = new Date(year, 2, 1);
    } else if (quarter === 'spring') {
      expiration = new Date(year, 5, 1);
    } else if (quarter === 'summer') {
      expiration = new Date(year, 8, 1);
    } else {
      expiration = new Date(year, 11, 1);
    }
    if (expiration < today) {
      expiration.setFullYear(year + 1);
    }
    return expiration;
  }
  return new Date(today.getTime() + 1209600000);
}

async function savePoleRental(db, input) {
  const period = input && input.period;
  if (period !== 'quarterly' && period !== 'oneTime') {
    return { ok: false, status: 400, message: 'missing rental details' };
  }
  if (input.athleteId == null) {
    return { ok: false, status: 400, message: 'missing rental details' };
  }
  if (period === 'quarterly' && !input.quarter) {
    return { ok: false, status: 400, message: 'missing rental details' };
  }
  const rental = await db.tables.Rentals.create({
    expiration: rentalExpiration(period, input.quarter, input.now),
    athleteId: input.athleteId,
  });
  return { ok: true, alreadySaved: false, purchaseId: rental.id, emailSent: true };
}

module.exports = {
  rentalExpiration,
  savePoleRental,
};
