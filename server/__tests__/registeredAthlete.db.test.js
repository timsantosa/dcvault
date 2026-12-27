'use strict';

const { getRegisteredAthlete } = require('../controllers/athletesController');
const { createFakeDb } = require('./support/fakeDb');

async function get(user, athlete) {
  const res = { statusCode: 200 };
  res.status = (code) => { res.statusCode = code; return res; };
  res.json = (body) => { res.body = body; return res; };
  await getRegisteredAthlete({ user, query: { athleteId: '7' } }, res, createFakeDb({ Athletes: { findByPk: athlete } }));
  return res;
}

describe('getRegisteredAthlete', () => {
  const athlete = { id: 7, userId: 4, medConditions: 'asthma' };

  it('returns the athlete to its owner and to staff with manage_roles', async () => {
    expect((await get({ id: 4, permissions: [] }, athlete)).body.athlete).toBe(athlete);
    expect((await get({ id: 9, permissions: ['manage_roles'] }, athlete)).body.athlete).toBe(athlete);
  });

  it('answers another user the same way as a missing athlete', async () => {
    const other = await get({ id: 9, permissions: ['view_profiles'] }, athlete);
    const missing = await get({ id: 9, permissions: [] }, null);
    expect(other.statusCode).toBe(404);
    expect(other.body).toEqual(missing.body);
    expect(other.body.athlete).toBeUndefined();
  });

  it('does not match an athlete with no user', async () => {
    expect((await get({ id: 9, permissions: [] }, { id: 7, userId: null })).statusCode).toBe(404);
  });
});
