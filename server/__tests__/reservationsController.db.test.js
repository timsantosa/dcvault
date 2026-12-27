'use strict';

const { createFakeDb } = require('./support/fakeDb');
const { cancelReservation, updateReservation } = require('../controllers/classes/reservationsController');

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

  // The fake db has no series, so this stops inside the transaction. It only checks
  // that no sender was asked for first.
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

describe('updateReservation', () => {
  const pole = { brand: 'Pacer', lengthInches: 156, weight: 140 };

  function memberRequest(body) {
    return {
      user: { id: 2, permissions: ['reserve_classes'], athleteProfileIds: [20] },
      body: Object.assign({
        athleteProfileId: 20, seriesId: 7, occursOn: '2099-08-25', note: ' Left hand ', poles: [pole],
      }, body),
    };
  }

  function dbWithClass(occursOn, reservation) {
    const series = {
      id: 7, title: 'Open Vault', startsOn: occursOn, repeats: false, endsOn: null,
      startTime: '16:00:00', endTime: '18:00:00', visible: true, isReservable: true, capacity: 18,
      creditCost: 1, reservationCutoffMinutes: 60, cancellationCutoffMinutes: 60, deletedAt: null,
    };
    return createFakeDb({
      AthleteProfiles: { findOne: { id: 20, userId: 2 } },
      ClassSeries: { findByPk: Object.assign({ get: () => series }, series) },
      ClassReservations: { findOne: reservation },
    });
  }

  it('hides a profile that belongs to someone else', async () => {
    const db = createFakeDb();
    const res = response();
    await updateReservation(memberRequest(), res, db);
    expect(db.tables.AthleteProfiles.findOne).toHaveBeenCalledWith({ where: { id: 20, userId: 2 } });
    expect(res.status).toHaveBeenCalledWith(404);
    expect(db.tables.schema.transaction).not.toHaveBeenCalled();
  });

  it('writes only the note and poles', async () => {
    const reservation = { id: 1, poles: null, update: jest.fn(() => Promise.resolve()) };
    const db = dbWithClass('2099-08-25', reservation);
    const res = response();
    await updateReservation(memberRequest(), res, db);
    expect(res.json).toHaveBeenCalledWith({ ok: true });
    expect(db.tables.ClassReservations.findOne).toHaveBeenCalledWith(expect.objectContaining({
      where: { athleteProfileId: 20, classSeriesId: 7, occursOn: '2099-08-25' },
    }));
    expect(reservation.update).toHaveBeenCalledWith(
      { note: 'Left hand', poles: [pole] },
      { transaction: db.transaction }
    );
  });

  it('writes nothing after the cutoff', async () => {
    const reservation = { id: 1, poles: null, update: jest.fn() };
    const db = dbWithClass('2020-08-25', reservation);
    const res = response();
    await updateReservation(memberRequest({ occursOn: '2020-08-25' }), res, db);
    expect(res.status).toHaveBeenCalledWith(409);
    expect(reservation.update).not.toHaveBeenCalled();
  });
});
