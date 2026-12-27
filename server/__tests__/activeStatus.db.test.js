'use strict';

const { Op } = require('sequelize');
const { createFakeDb } = require('./support/fakeDb');
const { loadQuarterActivity, loadActiveAthleteIds, isAthleteActive } = require('../lib/activeStatus');

const NOW = new Date(2026, 11, 17, 12);

describe('loadQuarterActivity', () => {
  it('loads every athlete with one grant query and one purchase query', async () => {
    const db = createFakeDb();
    await loadQuarterActivity(db, NOW);

    expect(db.tables.CreditGrants.findAll).toHaveBeenCalledTimes(1);
    expect(db.tables.Purchases.findAll).toHaveBeenCalledTimes(1);
    expect(db.tables.CreditGrants.findAll.mock.calls[0][0].where.athleteId).toBeUndefined();
    expect(db.tables.Purchases.findAll.mock.calls[0][0].where).toMatchObject({ quarter: 'winter' });
  });

  it('bounds purchases between the end of last year\u2019s winter and the end of this one', async () => {
    const db = createFakeDb();
    await loadQuarterActivity(db, NOW);

    const createdAt = db.tables.Purchases.findAll.mock.calls[0][0].where.createdAt;
    expect(createdAt[Op.gte]).toEqual(new Date(2026, 2, 1));
    expect(createdAt[Op.lt]).toEqual(new Date(2027, 2, 1));
  });

  it('scopes both queries to one athlete when given', async () => {
    const db = createFakeDb();
    await loadQuarterActivity(db, NOW, 7);

    expect(db.tables.CreditGrants.findAll.mock.calls[0][0].where.athleteId).toBe(7);
    expect(db.tables.Purchases.findAll.mock.calls[0][0].where.athleteId).toBe(7);
  });
});

describe('isAthleteActive', () => {
  it('returns true for the override without querying', async () => {
    const db = createFakeDb();
    await expect(isAthleteActive({ alwaysActiveOverride: true, athleteId: 7 }, db, NOW)).resolves.toBe(true);
    expect(db.tables.CreditGrants.findAll).not.toHaveBeenCalled();
  });

  it('returns false for a profile with no athlete without querying', async () => {
    const db = createFakeDb();
    await expect(isAthleteActive({ athleteId: null }, db, NOW)).resolves.toBe(false);
    expect(db.tables.Purchases.findAll).not.toHaveBeenCalled();
  });

  it('is active from a staff grant alone', async () => {
    const db = createFakeDb({
      CreditGrants: {
        findAll: [{ athleteId: 7, source: 'staff_add', quantity: 1, startsAt: new Date(2026, 11, 1), expiresAt: new Date(2027, 2, 1) }],
      },
    });
    await expect(isAthleteActive({ athleteId: 7 }, db, NOW)).resolves.toBe(true);
  });

  it('is not active with no grant and no current purchase', async () => {
    const db = createFakeDb({
      Purchases: { findAll: [{ athleteId: 7, quarter: 'winter', createdAt: new Date(2026, 0, 29) }] },
    });
    await expect(isAthleteActive({ athleteId: 7 }, db, NOW)).resolves.toBe(false);
  });
});

describe('loadActiveAthleteIds', () => {
  it('returns the active ids from one grant query and one purchase query', async () => {
    const db = createFakeDb({
      CreditGrants: {
        findAll: [
          { athleteId: 7, source: 'staff_add', quantity: 1, startsAt: new Date(2026, 11, 1), expiresAt: new Date(2027, 2, 1) },
          { athleteId: 8, source: 'staff_add', quantity: 0, startsAt: new Date(2026, 11, 1), expiresAt: new Date(2027, 2, 1) },
        ],
      },
    });
    const ids = await loadActiveAthleteIds(db, NOW);

    expect([...ids]).toEqual([7]);
    expect(db.tables.CreditGrants.findAll).toHaveBeenCalledTimes(1);
    expect(db.tables.Purchases.findAll).toHaveBeenCalledTimes(1);
  });
});
