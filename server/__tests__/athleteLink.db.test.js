'use strict';

const { athleteLinkError } = require('../lib/athleteLink');
const { createFakeDb } = require('./support/fakeDb');

const dbWithAthlete = (athlete) => createFakeDb({ Athletes: { findByPk: athlete } });
const link = (changes) => Object.assign({
  athleteId: 7, currentAthleteId: null, profileUserId: 4, canEditOthers: false,
}, changes);

describe('athleteLinkError', () => {
  it('allows an athlete on the same account', async () => {
    expect(await athleteLinkError(dbWithAthlete({ userId: 4 }), link())).toBeNull();
    expect(await athleteLinkError(dbWithAthlete({ userId: 4 }), link({ athleteId: '7', profileUserId: '4' }))).toBeNull();
  });

  it('refuses an athlete on another account, with no account, or that does not exist', async () => {
    for (const athlete of [{ userId: 9 }, { userId: null }, null]) {
      expect(await athleteLinkError(dbWithAthlete(athlete), link())).toMatchObject({ status: 403 });
    }
  });

  it('refuses changing an existing link to another account', async () => {
    expect(await athleteLinkError(dbWithAthlete({ userId: 9 }), link({ currentAthleteId: 6 })))
      .toMatchObject({ status: 403 });
  });

  it('lets staff who edit other profiles link any athlete', async () => {
    expect(await athleteLinkError(dbWithAthlete({ userId: 9 }), link({ canEditOthers: true }))).toBeNull();
  });

  it('allows saving the link a profile already has, or no link', async () => {
    const db = dbWithAthlete({ userId: 9 });
    expect(await athleteLinkError(db, link({ athleteId: '7', currentAthleteId: 7 }))).toBeNull();
    expect(await athleteLinkError(db, link({ athleteId: undefined }))).toBeNull();
    expect(db.tables.Athletes.findByPk).not.toHaveBeenCalled();
  });

  it('refuses an id the database would coerce', async () => {
    for (const athleteId of ['7.0', ' 7', [7], '7abc']) {
      expect(await athleteLinkError(dbWithAthlete({ userId: 9 }), link({ athleteId }))).toMatchObject({ status: 400 });
    }
  });
});
