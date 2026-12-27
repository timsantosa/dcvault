'use strict';

const { createFakeDb } = require('./support/fakeDb');
const { getUpcomingClasses } = require('../controllers/classes/classHistoryController');

const FAR = '2099-08-25';

function classRow(id, extra) {
  const series = Object.assign({
    id: id, title: 'Open Vault', startsOn: FAR, repeats: false, endsOn: null,
    startTime: '16:00:00', endTime: '18:00:00', visible: true, isReservable: true, capacity: 18,
    creditCost: 1, reservationCutoffMinutes: 60, cancellationCutoffMinutes: 60, deletedAt: null,
  }, extra);
  return Object.assign({ get: () => series }, series);
}

async function upcoming(user, classes, mine, everyone) {
  const db = createFakeDb({
    AthleteProfiles: { findByPk: { id: 20, userId: 2, firstName: 'Emma' } },
    ClassSeries: { findByPk: (id) => classes[id] || null },
    ClassReservations: { findAll: (query) => (query.where.athleteProfileId ? mine : everyone || mine) },
  });
  const res = { status: jest.fn(() => res), json: jest.fn() };
  await getUpcomingClasses({ user: user, query: { athleteProfileId: '20' } }, res, db);
  return res.json.mock.calls[0][0];
}

const member = { id: 2, permissions: ['reserve_classes'] };
const reservation = (id, seriesId, athleteProfileId, occursOn) => ({
  id: id, classSeriesId: seriesId, athleteProfileId: athleteProfileId, occursOn: occursOn || FAR,
});

describe('getUpcomingClasses schedule rows', () => {
  it('sends a class far past the schedule window with its spots and cancel state', async () => {
    const body = await upcoming(member, { 7: classRow(7) }, [reservation(1, 7, 20)], [
      reservation(1, 7, 20), reservation(2, 7, 21),
    ]);
    expect(body.sessions).toHaveLength(1);
    expect(body.sessions[0]).toMatchObject({
      seriesId: 7, occursOn: FAR, reserved: true, spotsTaken: 2, capacity: 18,
      blockReason: null, cancellationBlock: null,
    });
    expect(body.chips.some((chip) => chip.from <= FAR && chip.to >= FAR)).toBe(true);
    expect(body.firstName).toBe('Emma');
  });

  it('leaves out past classes and hidden classes, except hidden ones for staff', async () => {
    const classes = {
      7: classRow(7, { startsOn: '2020-08-25' }),
      8: classRow(8, { visible: false }),
    };
    const mine = [reservation(1, 7, 20, '2020-08-25'), reservation(2, 8, 20)];
    expect((await upcoming(member, classes, mine)).sessions).toEqual([]);
    const staff = { id: 2, permissions: ['reserve_classes', 'manage_classes'] };
    expect((await upcoming(staff, classes, mine)).sessions.map((row) => row.seriesId)).toEqual([8]);
  });

  it('sends an empty list and today’s chip when nothing is reserved', async () => {
    const body = await upcoming(member, {}, []);
    expect(body.sessions).toEqual([]);
    expect(body.chips).toHaveLength(1);
  });
});
