'use strict';

jest.mock('../utils/messagesUtils', () => ({ postAthleteNotice: jest.fn(() => Promise.resolve()) }));

const { createFakeDb } = require('./support/fakeDb');
const { postAthleteNotice } = require('../utils/messagesUtils');
const { sendCoachReserveNotices } = require('../controllers/classes/reservationsController');

const athlete = { id: 20, userId: 2, firstName: 'Alex', lastName: 'Smith' };

function session(overrides) {
  return Object.assign({
    seriesId: 7,
    title: 'Open Vault',
    occursOn: '2026-08-25',
    startTime: '16:00:00',
    notifyCoachOnReserve: true,
    coachIds: [10, 11],
  }, overrides);
}

describe('sendCoachReserveNotices', () => {
  beforeEach(() => postAthleteNotice.mockClear());

  it('posts one notice per coach, sent as the reserved athlete', async () => {
    const db = createFakeDb();
    await sendCoachReserveNotices(db, { id: 2, athleteProfileIds: [20] }, athlete, session());
    expect(postAthleteNotice).toHaveBeenCalledTimes(2);
    expect(postAthleteNotice).toHaveBeenCalledWith(db, {
      athleteProfileId: 10,
      senderId: 20,
      summary: 'Alex Smith reserved Open Vault on Aug 25 at 4:00 PM.',
      note: undefined,
      body: 'Alex Smith reserved Open Vault on Aug 25 at 4:00 PM.\n[[class:7:2026-08-25|View class]]',
    });
    expect(postAthleteNotice.mock.calls[1][1].athleteProfileId).toBe(11);
  });

  it('posts nothing when the flag is off', async () => {
    await sendCoachReserveNotices(createFakeDb(), { id: 2, athleteProfileIds: [20] }, athlete,
      session({ notifyCoachOnReserve: false }));
    expect(postAthleteNotice).not.toHaveBeenCalled();
  });

  it('does not tell the staff member who made the reserve', async () => {
    await sendCoachReserveNotices(createFakeDb(), { id: 1, athleteProfileIds: [10] }, athlete, session());
    expect(postAthleteNotice).toHaveBeenCalledTimes(1);
    expect(postAthleteNotice.mock.calls[0][1].athleteProfileId).toBe(11);
  });

  it('keeps going when one send fails', async () => {
    const quiet = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    postAthleteNotice.mockImplementationOnce(() => Promise.reject(new Error('down')));
    await sendCoachReserveNotices(createFakeDb(), { id: 2, athleteProfileIds: [20] }, athlete, session());
    expect(postAthleteNotice).toHaveBeenCalledTimes(2);
    quiet.mockRestore();
  });
});
