'use strict';

const { createFakeDb } = require('./support/fakeDb');
const { cancelReservation } = require('../controllers/classes/reservationsController');

function response() {
  const res = {};
  res.status = jest.fn(() => res);
  res.json = jest.fn(() => res);
  return res;
}

// A coach (user 1, profile 10) canceling athlete profile 20, which belongs to user 2.
function staffRequest(body) {
  return {
    user: { id: 1, permissions: ['manage_classes'], athleteProfileIds: [10] },
    body: Object.assign({ athleteProfileId: 20, seriesId: 7, occursOn: '2026-08-25' }, body),
  };
}

describe('cancelReservation (staff notice sender)', () => {
  it('rejects a staff cancel with no sender before anything changes', async () => {
    const db = createFakeDb({ AthleteProfiles: { findOne: { id: 20, userId: 2 } } });
    const res = response();
    await cancelReservation(staffRequest({}), res, db);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(db.tables.schema.transaction).not.toHaveBeenCalled();
  });

  it('rejects a sender profile that is not the caller’s', async () => {
    const db = createFakeDb({ AthleteProfiles: { findOne: { id: 20, userId: 2 } } });
    const res = response();
    await cancelReservation(staffRequest({ senderAthleteProfileId: 20 }), res, db);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(db.tables.schema.transaction).not.toHaveBeenCalled();
  });

  // The fake transaction cannot lock the series, so this stops inside the transaction.
  // It only checks that no sender was asked for first.
  it('does not ask for a sender when staff cancel their own profile', async () => {
    const quiet = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const db = createFakeDb({ AthleteProfiles: { findOne: { id: 10, userId: 1 } } });
    const res = response();
    await cancelReservation(staffRequest({ athleteProfileId: 10 }), res, db);
    expect(res.status).not.toHaveBeenCalledWith(400);
    expect(db.tables.schema.transaction).toHaveBeenCalled();
    quiet.mockRestore();
  });
});
