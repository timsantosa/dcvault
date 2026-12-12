'use strict';

const {
  registrationTotalUsd,
  eventTotalUsd,
  competitionTotalUsd,
  poleTotalUsd,
} = require('../lib/checkoutAmounts');

describe('checkout amounts', () => {
  it('prices a class package with the shirt and processing fee', () => {
    expect(registrationTotalUsd({
      packageUsd: 425,
      discountFraction: 0,
      chargeShirt: true,
    })).toBe('473.80');
  });

  it('charges the event screen price, including the member price', () => {
    expect(eventTotalUsd({ dates1: 'pvchamps26' })).toBe('72.10');
    expect(eventTotalUsd({
      dates1: 'pvchamps26',
      memberdisc: 'dcvault-member',
    })).toBe('5.15');
  });

  it('uses the competition two-week price and drops add-ons', () => {
    expect(competitionTotalUsd({
      dates1: 'week-1',
      dates2: 'week-2',
      dates6: 'addon',
    })).toBe('772.50');
  });

  it('prices pole rentals from the rental screen', () => {
    expect(poleTotalUsd('pole_quarterly')).toBe('206.00');
    expect(poleTotalUsd('pole_48h')).toBe('51.50');
  });
});
