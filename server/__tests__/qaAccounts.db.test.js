'use strict';

const { createFakeDb } = require('./support/fakeDb');
const { QA_ACCOUNTS, seedQaAccount } = require('../lib/qaAccounts');

const byKey = (key) => QA_ACCOUNTS.find((account) => account.key === key);
const roleIds = { Admin: 1, Base: 2, Coach: 3 };

function row(values) {
  return Object.assign({ update: jest.fn(() => Promise.resolve()) }, values);
}

function dbWith(results) {
  return createFakeDb(Object.assign({
    Users: { create: (fields) => row(Object.assign({ id: 20 }, fields)) },
    Roles: { findOne: ({ where }) => (roleIds[where.roleName] ? { id: roleIds[where.roleName] } : null) },
    Athletes: { create: (fields) => row(Object.assign({ id: 40 }, fields)) },
    AthleteProfiles: { create: (fields) => row(Object.assign({ id: 60 }, fields)) },
  }, results));
}

describe('seedQaAccount', () => {
  it('creates the user, its roles, an Athletes row, and a linked profile', async () => {
    const db = dbWith();
    const result = await seedQaAccount(db, byKey('coach'), 'HASH');

    expect(db.tables.Users.create).toHaveBeenCalledWith(expect.objectContaining({
      email: 'qa-coach@dcvault.test', password: 'HASH', verified: true, isAdmin: false,
    }));
    expect(db.tables.User_Roles.create.mock.calls.map((call) => call[0])).toEqual([
      { userId: 20, roleId: 2 },
      { userId: 20, roleId: 3 },
    ]);
    expect(db.tables.AthleteProfiles.create).toHaveBeenCalledWith(expect.objectContaining({ userId: 20, athleteId: 40 }));
    expect(result).toEqual({
      key: 'coach', email: 'qa-coach@dcvault.test', userId: 20, createdUser: true, addedRoles: ['Base', 'Coach'], profileId: 60,
    });
  });

  it('resets an existing user and profile and adds only missing roles', async () => {
    const user = row({ id: 7 });
    const profile = row({ id: 9 });
    const db = dbWith({
      Users: { findOne: user },
      User_Roles: { findAll: [{ role: { roleName: 'Base' } }] },
      Athletes: { findOne: { id: 33 } },
      AthleteProfiles: { findOne: profile },
    });

    const result = await seedQaAccount(db, byKey('coach'), 'HASH2');

    expect(db.tables.Users.create).not.toHaveBeenCalled();
    expect(user.update).toHaveBeenCalledWith(expect.objectContaining({ password: 'HASH2' }));
    expect(db.tables.User_Roles.create).toHaveBeenCalledTimes(1);
    expect(db.tables.User_Roles.create).toHaveBeenCalledWith({ userId: 7, roleId: 3 });
    expect(db.tables.Athletes.create).not.toHaveBeenCalled();
    expect(db.tables.AthleteProfiles.create).not.toHaveBeenCalled();
    expect(profile.update).toHaveBeenCalledWith(expect.objectContaining({ userId: 7, athleteId: 33 }));
    expect(result.createdUser).toBe(false);
    expect(result.profileId).toBe(9);
  });

  it('does not create athlete rows for the no-profile account', async () => {
    const db = dbWith();
    const result = await seedQaAccount(db, byKey('noprofile'), 'HASH');

    expect(db.tables.Athletes.findOne).not.toHaveBeenCalled();
    expect(db.tables.AthleteProfiles.create).not.toHaveBeenCalled();
    expect(result.profileId).toBeNull();
  });

  it('fails with a clear message when a role has not been seeded', async () => {
    const db = dbWith({ Roles: { findOne: null } });
    await expect(seedQaAccount(db, byKey('athlete'), 'HASH')).rejects.toThrow(/Role Base is missing/);
  });
});
