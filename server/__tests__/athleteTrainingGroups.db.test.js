'use strict';

const { createFakeDb } = require('./support/fakeDb');
const {
  addCheckoutTrainingGroup,
  addGroupsForLinkedAthlete,
} = require('../lib/athleteTrainingGroups');

const catalog = { allages: 3, 'fly-kids': 1 };
const flyKidsPurchase = { membership: 'pkg:3', group: 'fly-kids' };

// TrainingGroups.findAll answers from `catalog` for the keys it is asked about.
function dbWith(results) {
  return createFakeDb(Object.assign({
    TrainingGroups: {
      findAll: ({ where }) => where.key
        .filter((key) => catalog[key] != null)
        .map((key) => ({ id: catalog[key] })),
    },
  }, results));
}

function insertedGroupIds(db) {
  const calls = db.tables.AthleteProfileTrainingGroups.bulkCreate.mock.calls;
  return calls.length === 0 ? [] : calls[0][0].map((row) => row.trainingGroupId).sort();
}

describe('addGroupsForLinkedAthlete', () => {
  it('adds the new-profile groups on create with no athlete', async () => {
    const db = dbWith();
    await addGroupsForLinkedAthlete(db, { profileId: 5, athleteId: null, isNew: true });
    expect(insertedGroupIds(db)).toEqual([3]);
    expect(db.tables.Purchases.findAll).not.toHaveBeenCalled();
  });

  it("adds the athlete's purchase groups when the athlete is on the profile's account", async () => {
    const db = dbWith({
      Athletes: { findByPk: { userId: 8 } },
      Purchases: { findAll: [flyKidsPurchase] },
    });
    await addGroupsForLinkedAthlete(db, { profileId: 5, athleteId: 12, profileUserId: 8 });
    expect(insertedGroupIds(db)).toEqual([1, 3]);
    expect(db.tables.AthleteProfileTrainingGroups.bulkCreate.mock.calls[0][1].ignoreDuplicates).toBe(true);
  });

  it("skips another account's purchase groups", async () => {
    const db = dbWith({
      Athletes: { findByPk: { userId: 99 } },
      Purchases: { findAll: [flyKidsPurchase] },
    });
    await addGroupsForLinkedAthlete(db, { profileId: 5, athleteId: 12, profileUserId: 8 });
    expect(db.tables.Purchases.findAll).not.toHaveBeenCalled();
    expect(insertedGroupIds(db)).toEqual([]);
  });

  it('lets staff who can edit others link any athlete', async () => {
    const db = dbWith({ Purchases: { findAll: [flyKidsPurchase] } });
    await addGroupsForLinkedAthlete(db, { profileId: 5, athleteId: 12, profileUserId: 8, canEditOthers: true });
    expect(db.tables.Athletes.findByPk).not.toHaveBeenCalled();
    expect(insertedGroupIds(db)).toEqual([1, 3]);
  });
});

describe('addCheckoutTrainingGroup', () => {
  const purchase = { id: 7, membership: 'pkg:3', group: 'fly-kids' };

  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    console.error.mockRestore();
  });

  it("adds the purchase's groups to the linked profile", async () => {
    const db = dbWith({ AthleteProfiles: { findOne: { id: 5 } } });
    await addCheckoutTrainingGroup(db, 12, purchase);
    expect(db.tables.AthleteProfileTrainingGroups.bulkCreate.mock.calls[0][0]).toEqual([
      { athleteProfileId: 5, trainingGroupId: 1 },
      { athleteProfileId: 5, trainingGroupId: 3 },
    ]);
    expect(console.error).not.toHaveBeenCalled();
  });

  it('does nothing when no profile is linked to the athlete', async () => {
    const db = dbWith();
    await addCheckoutTrainingGroup(db, 12, purchase);
    expect(db.tables.AthleteProfileTrainingGroups.bulkCreate).not.toHaveBeenCalled();
  });

  it('logs and does not throw when a database call fails', async () => {
    const db = dbWith({
      AthleteProfiles: { findOne: { id: 5 } },
      AthleteProfileTrainingGroups: { bulkCreate: new Error('lock wait timeout') },
    });
    await expect(addCheckoutTrainingGroup(db, 12, purchase)).resolves.toBeUndefined();
    expect(console.error).toHaveBeenCalled();
  });
});
