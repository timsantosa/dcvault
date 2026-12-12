'use strict';

// Totals the payment screens already charge. Registration uses a class-package
// price from the database when the catalog is on. These helpers only turn that
// price, or the amounts already on the event, competition, and pole screens,
// into the PayPal total.

const PROCESSING_FEE = 1.03;
const APPAREL_USD = 35;

function money(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) {
    return null;
  }
  return (Math.round(n * 100) / 100).toFixed(2);
}

function amountsMatch(captured, expected) {
  const left = Number(captured);
  const right = Number(expected);
  if (!Number.isFinite(left) || !Number.isFinite(right)) {
    return false;
  }
  return Math.abs(left - right) < 0.02;
}

// packageUsd: classPackages.price, or the flag-off screen price.
// discountFraction: 0 to 1 from a discount code. Shirt is $35 unless the
// screen treats the package as summer camp. The screen charges $1 when the
// package is under $10 after discount, then adds the shirt, then 3%.
function registrationTotalUsd(input) {
  const source = input || {};
  const packageUsd = Number(source.packageUsd);
  if (!Number.isFinite(packageUsd) || packageUsd < 0) {
    return null;
  }
  let discount = Number(source.discountFraction);
  if (!Number.isFinite(discount) || discount < 0) {
    discount = 0;
  }
  if (discount > 1) {
    discount = 1;
  }
  let afterDiscount = packageUsd * (1 - discount);
  if (afterDiscount < 10) {
    afterDiscount = 1;
  }
  const shirt = source.chargeShirt ? APPAREL_USD : 0;
  return money((afterDiscount + shirt) * PROCESSING_FEE);
}

// The flag-off registration form. The catalog-on form uses classPackages.price instead.
function legacyTrainingPackageUsd(selectPackage) {
  const pkg = selectPackage || {};
  const group = pkg.group;
  const membership = pkg.membership;
  const fk = pkg.fkmembership;
  if (group === 'fly-kids') {
    if (fk === '8classes') return 200;
    if (fk === '2classes') return 60;
    if (fk === '15classes') return 300;
    if (fk === 'summercamp') return 350;
    return 550;
  }
  if (group === 'dropin') return 75;
  if (group === 'plesson') return 250;
  if (group === 'adult') return membership === '2classes' ? 100 : 350;
  if (group === 'elite' || group === 'professional') return 0;
  if (group === 'allages') {
    if (membership === '4classes') return 250;
    if (membership === '8classes') return 425;
    if (membership === '15classes') return 575;
    return 825;
  }
  return 600;
}

function chargeShirt(selectPackage) {
  const pkg = selectPackage || {};
  return pkg.yesApparel !== 'none' && pkg.membership !== 'summercamp';
}

// Event registration screen: dates1 is a comma-separated item list.
function eventSubtotalUsd(athleteInfo) {
  const athlete = athleteInfo || {};
  if (!athlete.dates1 || typeof athlete.dates1 !== 'string') {
    return 0;
  }
  const items = athlete.dates1.split(',').map((item) => item.trim()).filter(Boolean);
  let price = 0;
  items.forEach((item) => {
    if (item === 'pvchamps26') {
      price += (athlete.memberdisc === 'dcvault-member' || athlete.elitedisc === 'elite') ? 5 : 70;
    } else if (item === 'spring-fling-urself') {
      price += 30;
    } else if (item.indexOf('afterparty-') === 0) {
      const tickets = parseInt(item.split('-')[1], 10);
      price += (Number.isFinite(tickets) && tickets > 0 ? tickets : 0) * 30;
    } else if (item === 'eventbag') {
      price += 85;
    }
  });
  return price;
}

function eventTotalUsd(athleteInfo) {
  return money(eventSubtotalUsd(athleteInfo) * PROCESSING_FEE);
}

// Competition screen. Two or more weeks replace the week sum with $750.
// That replacement also drops add-on amounts, which is what the screen does.
function competitionSubtotalUsd(athleteInfo) {
  const athlete = athleteInfo || {};
  let price = 0;
  let weeks = 0;
  if (athlete.dates1) {
    price += 450;
    weeks += 1;
  }
  if (athlete.dates2) {
    price += 400;
    weeks += 1;
  }
  if (athlete.dates3) {
    price += 350;
    weeks += 1;
  }
  if (athlete.dates4) {
    price += 350;
    weeks += 1;
  }
  if (athlete.dates5) {
    price += 350;
    weeks += 1;
  }
  if (athlete.dates6) price += 25;
  if (athlete.dates7) price += 25;
  if (athlete.dates8) price += 25;
  if (athlete.dates9) price += 25;
  if (athlete.dates10) price += 25;
  if (weeks >= 2) {
    price = 750;
  }
  return price;
}

function competitionTotalUsd(athleteInfo) {
  return money(competitionSubtotalUsd(athleteInfo) * PROCESSING_FEE);
}

function poleTotalUsd(flow) {
  const base = flow === 'pole_quarterly' ? 200 : 50;
  return money(base * PROCESSING_FEE);
}

module.exports = {
  money,
  amountsMatch,
  registrationTotalUsd,
  legacyTrainingPackageUsd,
  chargeShirt,
  eventSubtotalUsd,
  eventTotalUsd,
  competitionSubtotalUsd,
  competitionTotalUsd,
  poleTotalUsd,
};
