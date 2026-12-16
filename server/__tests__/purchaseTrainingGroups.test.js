'use strict';

const {
  trainingGroupKeysForPurchase,
  trainingGroupKeysForProfile,
} = require('../lib/purchaseTrainingGroups');

describe('trainingGroupKeysForPurchase', () => {
  it('maps a Fly Kids package to Fly Kids and Open / All Ages', () => {
    expect(trainingGroupKeysForPurchase({ membership: 'pkg:2', group: 'fly-kids' }))
      .toEqual(['fly-kids', 'allages']);
  });

  it('maps every other package group to Open / All Ages', () => {
    ['adult', 'allages', 'elite', '', null].forEach((group) => {
      expect(trainingGroupKeysForPurchase({ membership: 'pkg:3', group: group })).toEqual(['allages']);
    });
  });

  it('adds nothing for a non-catalog purchase', () => {
    expect(trainingGroupKeysForPurchase({ membership: '8classes', group: 'fly-kids' })).toEqual([]);
    expect(trainingGroupKeysForPurchase({ group: 'fly-kids' })).toEqual([]);
    expect(trainingGroupKeysForPurchase(null)).toEqual([]);
  });
});

describe('trainingGroupKeysForProfile', () => {
  it('adds the new-profile groups only when asked', () => {
    expect(trainingGroupKeysForProfile({ includeNewProfileGroups: true })).toEqual(['allages']);
    expect(trainingGroupKeysForProfile({ includeNewProfileGroups: false })).toEqual([]);
  });

  it('dedupes keys across purchases', () => {
    expect(trainingGroupKeysForProfile({
      includeNewProfileGroups: true,
      purchases: [
        { membership: 'pkg:5', group: 'adult' },
        { membership: 'pkg:2', group: 'fly-kids' },
        { membership: '8classes', group: 'elite' },
      ],
    })).toEqual(['allages', 'fly-kids']);
  });
});
