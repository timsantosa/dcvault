'use strict';

// The loops that check many profiles at once must load active status once
// (one grant query, one purchase query), not once per profile.

const { createFakeDb } = require('./support/fakeDb');

let mockDb;
jest.mock('../db/db', () => ({
  get tables() {
    return mockDb.tables;
  },
}));

const rankingCache = require('../controllers/athleteRankingCache');
const { getPinnedPolesPerProfile } = require('../controllers/polesController');
const { syncActiveAthleteParticipants } = require('../utils/messagesUtils');

// Open-ended grant: covers whatever quarter the test runs in.
const GRANTS = [{ athleteId: 7, source: 'staff_add', quantity: 1, startsAt: null, expiresAt: null }];

const PROFILES = [
  { id: 1, athleteId: 7, alwaysActiveOverride: false, gender: 'male', personalRecords: [] },
  { id: 2, athleteId: 8, alwaysActiveOverride: false, gender: 'male', personalRecords: [] },
  { id: 3, athleteId: null, alwaysActiveOverride: true, gender: 'male', personalRecords: [] },
  { id: 4, athleteId: null, alwaysActiveOverride: false, gender: 'male', personalRecords: [] },
];

function expectOneLoad(db) {
  expect(db.tables.CreditGrants.findAll).toHaveBeenCalledTimes(1);
  expect(db.tables.Purchases.findAll).toHaveBeenCalledTimes(1);
  expect(db.tables.CreditGrants.findAll.mock.calls[0][0].where.athleteId).toBeUndefined();
}

beforeEach(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('rankingCache.generateRanking (active)', () => {
  it('ranks only active profiles from one load', async () => {
    mockDb = createFakeDb({ AthleteProfiles: { findAll: PROFILES }, CreditGrants: { findAll: GRANTS } });
    await rankingCache.generateRanking('male', 'active', 'global');

    const ranked = rankingCache.rankings.male.active.global.map((entry) => entry.athleteProfileId);
    expect(ranked.sort()).toEqual([1, 3]);
    expectOneLoad(mockDb);
  });
});

describe('getPinnedPolesPerProfile (activeProfiles=true)', () => {
  it('includes only active profiles from one load', async () => {
    const db = createFakeDb({
      AthleteProfiles: {
        findAll: (query) => (query.where ? PROFILES.filter((p) => query.where.id[db.tables.schema.Sequelize.Op.in].includes(p.id)) : PROFILES),
      },
      CreditGrants: { findAll: GRANTS },
    });
    const res = { json: jest.fn(), status: jest.fn(() => res) };
    await getPinnedPolesPerProfile({ query: { activeProfiles: 'true' } }, res, db);

    const lastFindAll = db.tables.AthleteProfiles.findAll.mock.calls[1][0];
    expect(lastFindAll.where.id[db.tables.schema.Sequelize.Op.in]).toEqual([1, 3]);
    expect(res.json.mock.calls[0][0].profiles.map((p) => p.id).sort()).toEqual([1, 3]);
    expectOneLoad(db);
  });
});

describe('syncActiveAthleteParticipants', () => {
  it('adds active profiles and removes inactive ones from one load', async () => {
    const db = createFakeDb({
      AthleteProfiles: { findAll: PROFILES },
      CreditGrants: { findAll: GRANTS },
      ConversationParticipants: { findAll: [{ athleteProfileId: 2 }, { athleteProfileId: 3 }] },
    });
    await expect(syncActiveAthleteParticipants(10, db)).resolves.toEqual({ added: 1, removed: 1 });

    expect(db.tables.ConversationParticipants.bulkCreate.mock.calls[0][0]).toEqual([
      { conversationId: 10, athleteProfileId: 1, role: 'member' },
    ]);
    expect(db.tables.ConversationParticipants.destroy.mock.calls[0][0].where.athleteProfileId).toEqual([2]);
    expect(db.transaction.commit).toHaveBeenCalledTimes(1);
    expectOneLoad(db);
  });
});
