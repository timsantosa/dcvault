'use strict';

const { activeAthleteIds, isProfileActive } = require('../lib/activeStatus');

const NOW = new Date(2026, 11, 17, 12);
const WINTER = { startsAt: new Date(2026, 11, 1), expiresAt: new Date(2027, 2, 1) };

function grant(fields) {
  return Object.assign({
    athleteId: 1,
    source: 'staff_add',
    quantity: 4,
    startsAt: WINTER.startsAt,
    expiresAt: WINTER.expiresAt,
  }, fields);
}

function purchase(quarter, createdAt, athleteId) {
  return { athleteId: athleteId || 1, quarter: quarter, createdAt: createdAt };
}

function isActive(rows) {
  return activeAthleteIds({ grants: rows.grants || [], purchases: rows.purchases || [], now: NOW }).has(1);
}

describe('activeAthleteIds — grants', () => {
  it('counts a staff grant alone', () => {
    expect(isActive({ grants: [grant()] })).toBe(true);
  });

  it('counts a website purchase grant', () => {
    expect(isActive({ grants: [grant({ source: 'website_purchase', quantity: 8 })] })).toBe(true);
  });

  it('counts an unlimited grant and one with no window', () => {
    expect(isActive({ grants: [grant({ quantity: null })] })).toBe(true);
    expect(isActive({ grants: [grant({ startsAt: null, expiresAt: null })] })).toBe(true);
  });

  it('does not count a next-quarter grant yet', () => {
    expect(isActive({ grants: [grant({ startsAt: new Date(2027, 2, 1), expiresAt: new Date(2027, 5, 1) })] })).toBe(false);
  });

  it('counts a grant ended earlier this quarter', () => {
    expect(isActive({ grants: [grant({ expiresAt: new Date(2026, 11, 5, 15) })] })).toBe(true);
  });

  it('does not count a grant that ended before the quarter', () => {
    expect(isActive({ grants: [grant({ startsAt: new Date(2026, 8, 1), expiresAt: new Date(2026, 11, 1) })] })).toBe(false);
  });

  it('counts a used-up grant (allocations are not read)', () => {
    expect(isActive({ grants: [grant({ quantity: 1 })] })).toBe(true);
  });

  it('does not count staff_remove rows or a grant of 0', () => {
    expect(isActive({ grants: [grant({ source: 'staff_remove', quantity: -2 })] })).toBe(false);
    expect(isActive({ grants: [grant({ quantity: 0 })] })).toBe(false);
  });

  it('collects every active athlete id', () => {
    const ids = activeAthleteIds({
      grants: [grant({ athleteId: 3 }), grant({ athleteId: 4, source: 'staff_remove', quantity: -1 })],
      purchases: [purchase('winter', new Date(2026, 11, 2)), purchase('winter', new Date(2026, 0, 2), 5)],
      now: NOW,
    });
    expect(Array.from(ids).sort()).toEqual([1, 3]);
  });
});

describe('activeAthleteIds — purchase path', () => {
  it('counts a winter purchase made this December', () => {
    expect(isActive({ purchases: [purchase('winter', new Date(2026, 11, 2))] })).toBe(true);
  });

  it('counts a winter purchase bought ahead in November once winter starts', () => {
    expect(isActive({ purchases: [purchase('winter', new Date(2026, 10, 20))] })).toBe(true);
  });

  it('does not count a winter purchase bought in November until winter starts', () => {
    const ids = activeAthleteIds({ grants: [], purchases: [purchase('winter', new Date(2026, 10, 20))], now: new Date(2026, 10, 25) });
    expect(ids.has(1)).toBe(false);
  });

  it('does not count last January’s winter purchase in December', () => {
    expect(isActive({ purchases: [purchase('winter', new Date(2026, 0, 29))] })).toBe(false);
  });

  it('does not count a winter purchase from two winters ago', () => {
    expect(isActive({ purchases: [purchase('winter', new Date(2025, 1, 19))] })).toBe(false);
  });

  it('does not count a purchase whose quarter is not a season', () => {
    expect(isActive({ purchases: [purchase('Q1', new Date(2026, 11, 2))] })).toBe(false);
  });

  it('accepts createdAt as a string', () => {
    expect(isActive({ purchases: [purchase('winter', new Date(2026, 11, 2).toISOString())] })).toBe(true);
  });
});

describe('isProfileActive', () => {
  const ids = new Set([7]);

  it('is active when the athlete is in the active ids', () => {
    expect(isProfileActive({ athleteId: 7 }, ids)).toBe(true);
  });

  it('is not active when the athlete is missing from the ids', () => {
    expect(isProfileActive({ athleteId: 8 }, ids)).toBe(false);
  });

  it('is not active for a profile with no athlete', () => {
    expect(isProfileActive({ athleteId: null }, ids)).toBe(false);
  });

  it('is active from the override alone', () => {
    expect(isProfileActive({ athleteId: null, alwaysActiveOverride: true }, new Set())).toBe(true);
  });
});
