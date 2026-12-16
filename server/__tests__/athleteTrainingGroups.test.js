'use strict';

const {
  mayCopyPurchaseGroups,
  shouldAddDerivedGroups,
} = require('../lib/athleteTrainingGroups');

describe('mayCopyPurchaseGroups', () => {
  it('allows an athlete on the same account', () => {
    expect(mayCopyPurchaseGroups(4, '4')).toBe(true);
  });

  it('refuses a different account and a missing user', () => {
    expect(mayCopyPurchaseGroups(4, 9)).toBe(false);
    expect(mayCopyPurchaseGroups(null, 4)).toBe(false);
    expect(mayCopyPurchaseGroups(4, null)).toBe(false);
    expect(mayCopyPurchaseGroups(null, null)).toBe(false);
  });
});

describe('shouldAddDerivedGroups', () => {
  it('adds on create and when the linked athlete changes', () => {
    expect(shouldAddDerivedGroups({ isCreate: true })).toBe(true);
    expect(shouldAddDerivedGroups({ athleteLinkChanged: true })).toBe(true);
  });

  it('keeps an explicit group list as sent', () => {
    expect(shouldAddDerivedGroups({ groupsWritten: true, isCreate: true })).toBe(false);
    expect(shouldAddDerivedGroups({ groupsWritten: true, athleteLinkChanged: true })).toBe(false);
  });

  it('does nothing on an update that leaves the link alone', () => {
    expect(shouldAddDerivedGroups({})).toBe(false);
    expect(shouldAddDerivedGroups()).toBe(false);
  });
});
