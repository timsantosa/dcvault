'use strict';

const { createFakeDb } = require('./support/fakeDb');

describe('createFakeDb', () => {
  it('resolves listed results, calls functions with the query, and rejects errors', async () => {
    const db = createFakeDb({
      Athletes: { findByPk: { id: 1 } },
      Purchases: { findAll: (query) => [query.where] },
      AthleteProfiles: { update: new Error('boom') },
    });
    await expect(db.tables.Athletes.findByPk(1)).resolves.toEqual({ id: 1 });
    await expect(db.tables.Purchases.findAll({ where: { athleteId: 2 } })).resolves.toEqual([{ athleteId: 2 }]);
    await expect(db.tables.AthleteProfiles.update({})).rejects.toThrow('boom');
  });

  it('gives defaults for anything not listed and records calls', async () => {
    const db = createFakeDb();
    await expect(db.tables.Anything.findAll()).resolves.toEqual([]);
    await expect(db.tables.Anything.bulkCreate([])).resolves.toEqual([]);
    await expect(db.tables.Anything.findOne()).resolves.toBeNull();
    expect(db.tables.Anything.findOne).toHaveBeenCalledTimes(1);
  });

  it('runs schema.transaction callbacks with a fake transaction', async () => {
    const db = createFakeDb();
    await expect(db.tables.schema.transaction((t) => t)).resolves.toBe(db.transaction);
  });
});

describe('createFakeDb — sequelize helpers', () => {
  it('gives <Table>.sequelize.transaction() a fake transaction with commit and rollback', async () => {
    const db = createFakeDb();
    const t = await db.tables.Conversations.sequelize.transaction();
    expect(t).toBe(db.transaction);
    await t.commit();
    expect(db.transaction.commit).toHaveBeenCalledTimes(1);
  });

  it('exposes Sequelize Op on schema', () => {
    const { Op } = require('sequelize');
    expect(createFakeDb().tables.schema.Sequelize.Op).toBe(Op);
  });
});
