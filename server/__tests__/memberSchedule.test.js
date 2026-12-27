'use strict';

const {
  memberScheduleRange,
  classStartInstant,
  presentMemberSchedule,
  creditShortfallReason,
  attendanceMark,
  signupCounts,
} = require('../lib/memberSchedule');
const { quarterSpan } = require('../lib/creditInventory');
const { isoDay } = require('../lib/dates');

function session(overrides) {
  return Object.assign({
    seriesId: 1,
    occursOn: '2026-07-20',
    startTime: '16:00:00',
    endTime: '18:00:00',
    title: 'Open Vault',
    description: 'Monday practice',
    location: 'DC Vault',
    note: 'Bring a 14\' pole',
    color: '#336699',
    visible: true,
    isReservable: true,
    capacity: 18,
    creditCost: 1,
    dollarCost: null,
    reservationCutoffMinutes: 1440,
    cancellationCutoffMinutes: 1440,
    status: 'active',
  }, overrides);
}

function grant(overrides) {
  return Object.assign({
    id: 1,
    quantity: 8,
    startsAt: null,
    expiresAt: null,
  }, overrides);
}

describe('classStartInstant', () => {
  it('reads the wall clock as America/New_York, including daylight time', () => {
    expect(classStartInstant('2026-01-15', '16:00:00').toISOString()).toBe('2026-01-15T21:00:00.000Z');
    expect(classStartInstant('2026-07-15', '16:00:00').toISOString()).toBe('2026-07-15T20:00:00.000Z');
  });
});

describe('creditShortfallReason', () => {
  const afterCutoff = new Date('2026-07-19T22:00:00.000Z');

  it('names the credit problem after the cutoff and on a hidden class', () => {
    const hidden = session({ visible: false });
    const closed = presentMemberSchedule({
      now: afterCutoff,
      grants: [],
      sessions: [session()],
    });
    expect(closed.sessions[0].blockReason).toBe('Reservations closed 24 hours before start');
    expect(creditShortfallReason(hidden, [], afterCutoff, [])).toBe('Register to reserve');
    expect(creditShortfallReason(
      session({ visible: false, occursOn: '2026-10-25' }),
      [grant({ startsAt: new Date('2026-11-01T04:00:00.000Z') })],
      afterCutoff,
      []
    )).toBe('Credits start Nov 1');
    expect(creditShortfallReason(
      hidden,
      [grant({ expiresAt: new Date('2026-07-20T04:00:00.000Z') })],
      afterCutoff,
      []
    )).toBe('Credits expire before this class');
  });

  it('says nothing when the class is free or a grant covers it', () => {
    expect(creditShortfallReason(session({ creditCost: 0 }), [], afterCutoff, [])).toBeNull();
    expect(creditShortfallReason(session(), [grant()], afterCutoff, [])).toBeNull();
  });
});

describe('attendanceMark', () => {
  const today = '2026-07-20';

  it('says attended when checked in, even today', () => {
    expect(attendanceMark(session({ occursOn: today }), { reserved: true, checkedIn: true }, today)).toBe('attended');
  });

  it('says missed for a past reservation with no check-in', () => {
    expect(attendanceMark(session({ occursOn: '2026-07-19' }), { reserved: true, checkedIn: false }, today)).toBe('missed');
  });

  it('says nothing for today or a future date without a check-in', () => {
    expect(attendanceMark(session({ occursOn: today }), { reserved: true, checkedIn: false }, today)).toBeNull();
    expect(attendanceMark(session({ occursOn: '2026-07-21' }), { reserved: true, checkedIn: false }, today)).toBeNull();
  });

  it('says nothing for a canceled class', () => {
    const canceled = session({ occursOn: '2026-07-19', status: 'canceled' });
    expect(attendanceMark(canceled, { reserved: true, checkedIn: false }, today)).toBeNull();
  });

  it('says nothing when this athlete is not reserved', () => {
    const past = session({ occursOn: '2026-07-19' });
    expect(attendanceMark(past, { reserved: false, checkedIn: false }, today)).toBeNull();
    expect(attendanceMark(past, undefined, today)).toBeNull();
  });

  it('is on the schedule payload', () => {
    const presented = presentMemberSchedule({
      now: new Date('2026-07-20T16:00:00.000Z'),
      sessions: [session({ occursOn: '2026-07-19' }), session({ seriesId: 2, occursOn: '2026-07-19' })],
      signups: [{ seriesId: 1, occursOn: '2026-07-19', spotsTaken: 1, reserved: true, checkedIn: false }],
    });
    expect(presented.sessions.map((row) => row.attendance)).toEqual(['missed', null]);
  });
});

describe('memberScheduleRange', () => {
  it('starts 14 days before the New York date and runs 77 days ahead', () => {
    const range = memberScheduleRange(new Date('2026-10-23T03:30:00.000Z'));
    expect(range.today).toBe('2026-10-22');
    expect(range.from).toBe('2026-10-08');
    expect(range.to).toBe('2027-01-07');
  });
});

describe('presentMemberSchedule', () => {
  const open = new Date('2026-07-18T12:00:00.000Z');

  it('drops hidden sessions and keeps canceled ones', () => {
    const presented = presentMemberSchedule({
      now: open,
      grants: [grant()],
      sessions: [
        session({ seriesId: 1, visible: false, title: 'Hidden' }),
        session({ seriesId: 2, status: 'canceled', title: 'Canceled class' }),
      ],
    });
    expect(presented.sessions.map((item) => item.title)).toEqual(['Canceled class']);
    expect(presented.sessions[0].blockReason).toBe('Canceled');
    expect(presented.sessions[0].spotsTaken).toBe(0);
    expect(presented.sessions[0].reserved).toBe(false);
    expect(presented.sessions[0].hidden).toBe(false);
  });

  it('keeps hidden sessions when includeHidden is set', () => {
    const presented = presentMemberSchedule({
      now: open,
      grants: [grant()],
      includeHidden: true,
      sessions: [
        session({ seriesId: 1, visible: false, title: 'Hidden' }),
        session({ seriesId: 2, title: 'Open' }),
      ],
    });
    expect(presented.sessions.map((item) => item.title)).toEqual(['Hidden', 'Open']);
    expect(presented.sessions[0].hidden).toBe(true);
    expect(presented.sessions[1].hidden).toBe(false);
  });

  it('uses the first matching reason', () => {
    const presented = presentMemberSchedule({
      now: new Date('2026-07-20T20:00:00.000Z'),
      grants: [],
      sessions: [
        session({ seriesId: 1, status: 'canceled', isReservable: false }),
        session({ seriesId: 2, occursOn: '2026-07-21', isReservable: false }),
        session({ seriesId: 3, occursOn: '2026-07-15' }),
      ],
    });
    expect(presented.sessions.map((item) => item.blockReason)).toEqual([
      'Reservations closed 24 hours before start',
      'Canceled',
      'View only',
    ]);
  });

  it('leaves a class open when the cutoff has not passed and credits cover it', () => {
    const presented = presentMemberSchedule({
      now: open,
      grants: [grant()],
      sessions: [session()],
    });
    expect(presented.sessions[0].blockReason).toBeNull();
    expect(presented.sessions[0].reserved).toBe(false);
    expect(presented.sessions[0].cancellationNote).toBe(
      'Can reserve up to 24 hours before start'
    );
  });

  it('lets the athlete edit their reservation until the reservation cutoff', () => {
    const canEdit = (now, reserved) => presentMemberSchedule({
      now: now,
      grants: [grant()],
      sessions: [session({ reservationCutoffMinutes: 60 })],
      signups: [{ seriesId: 1, occursOn: '2026-07-20', spotsTaken: 1, reserved: reserved }],
    }).sessions[0].canEditReservation;
    expect(canEdit(new Date('2026-07-20T18:59:00.000Z'), true)).toBe(true);
    expect(canEdit(new Date('2026-07-20T19:00:00.000Z'), true)).toBe(false);
    expect(canEdit(new Date('2026-07-20T18:59:00.000Z'), false)).toBe(false);
  });

  it('switches the cutoff note once this athlete has reserved', () => {
    const openHour = presentMemberSchedule({
      now: open,
      grants: [grant()],
      sessions: [session({ reservationCutoffMinutes: 60, cancellationCutoffMinutes: 1440 })],
    });
    expect(openHour.sessions[0].cancellationNote).toBe('Can reserve up to 1 hour before start');

    const reserved = presentMemberSchedule({
      now: open,
      grants: [grant()],
      sessions: [session({ reservationCutoffMinutes: 60, cancellationCutoffMinutes: 1440 })],
      signups: [{ seriesId: 1, occursOn: '2026-07-20', spotsTaken: 1, reserved: true }],
    });
    expect(reserved.sessions[0].cancellationNote).toBe(
      'Cancel up to 24 hours before start to keep your credit'
    );

    const untilStart = presentMemberSchedule({
      now: new Date('2026-07-20T19:00:00.000Z'),
      grants: [grant()],
      sessions: [session({ reservationCutoffMinutes: 0, cancellationCutoffMinutes: 0 })],
    });
    expect(untilStart.sessions[0].blockReason).toBeNull();
    expect(untilStart.sessions[0].cancellationNote).toBe('Can reserve until start');

    const reservedUntilStart = presentMemberSchedule({
      now: new Date('2026-07-20T19:00:00.000Z'),
      grants: [grant()],
      sessions: [session({ reservationCutoffMinutes: 60, cancellationCutoffMinutes: 0 })],
      signups: [{ seriesId: 1, occursOn: '2026-07-20', spotsTaken: 1, reserved: true }],
    });
    expect(reservedUntilStart.sessions[0].cancellationNote).toBe(
      'Cancel before start to keep your credit'
    );
  });

  it('closes reservations at the class start when the cutoff is zero', () => {
    const presented = presentMemberSchedule({
      now: new Date('2026-07-20T20:00:00.000Z'),
      grants: [grant()],
      sessions: [session({ reservationCutoffMinutes: 0, cancellationCutoffMinutes: 0 })],
    });
    expect(presented.sessions[0].blockReason).toBe('Reservations closed at start');
  });

  it('says when the only credits start after the class', () => {
    const presented = presentMemberSchedule({
      now: open,
      grants: [grant({ startsAt: new Date('2026-11-01T04:00:00.000Z') })],
      sessions: [session({ occursOn: '2026-10-25' })],
    });
    expect(presented.sessions[0].blockReason).toBe('Credits start Nov 1');
  });

  it('does not ask for credits when the class costs none', () => {
    const presented = presentMemberSchedule({
      now: open,
      grants: [],
      sessions: [session({ creditCost: 0, dollarCost: 40 })],
    });
    expect(presented.sessions[0].blockReason).toBeNull();
    expect(presented.sessions[0].dollarCost).toBe(40);
  });

  it('says when current credits expire before the class', () => {
    const presented = presentMemberSchedule({
      now: open,
      grants: [grant({ expiresAt: new Date('2026-07-19T04:00:00.000Z') })],
      sessions: [session()],
    });
    expect(presented.sessions[0].blockReason).toBe('Credits expire before this class');
    expect(presented.needsRegistration).toBe(false);
  });

  it('asks the member to register when nothing covers the class', () => {
    const presented = presentMemberSchedule({
      now: open,
      grants: [],
      sessions: [session()],
    });
    expect(presented.sessions[0].blockReason).toBe('Register to reserve');
    expect(presented.needsRegistration).toBe(true);
    expect(presented.chipText).toBe(quarterSpan(open).name + ' · 0 remaining · 0 reserved');
  });

  it('builds the chip from grants with no reservations', () => {
    const grants = [grant()];
    const now = open;
    const presented = presentMemberSchedule({
      now: now,
      grants: grants,
      sessions: [],
    });
    expect(presented.chipText).toBe(quarterSpan(now).name + ' · 8 remaining · 0 reserved');
    expect(presented.chipText).toContain('0 reserved');
    expect(presented.needsRegistration).toBe(false);
  });

  it('shows Unlimited and does not ask the member to register', () => {
    const presented = presentMemberSchedule({
      now: open,
      grants: [grant({ quantity: null })],
      sessions: [session()],
    });
    expect(presented.chipText).toBe(quarterSpan(open).name + ' · Unlimited · 0 reserved');
    expect(presented.needsRegistration).toBe(false);
    expect(presented.sessions[0].blockReason).toBeNull();
  });

  it('shows this athlete’s reservation note only when they are reserved and it is not blank', () => {
    const withNote = presentMemberSchedule({
      now: open,
      grants: [grant()],
      sessions: [session()],
      signups: [{ seriesId: 1, occursOn: '2026-07-20', spotsTaken: 1, reserved: true, note: '  14\'7"  ' }],
    });
    expect(withNote.sessions[0].reservationNote).toBe('14\'7"');
    expect(withNote.sessions[0].note).toBe('Bring a 14\' pole');

    const blank = presentMemberSchedule({
      now: open,
      grants: [grant()],
      sessions: [session()],
      signups: [{ seriesId: 1, occursOn: '2026-07-20', spotsTaken: 1, reserved: true, note: '   ' }],
    });
    expect(blank.sessions[0].reservationNote).toBeNull();

    const notReserved = presentMemberSchedule({
      now: open,
      grants: [grant()],
      sessions: [session()],
      signups: [{ seriesId: 1, occursOn: '2026-07-20', spotsTaken: 1, reserved: false, note: '14\'7"' }],
    });
    expect(notReserved.sessions[0].reserved).toBe(false);
    expect(notReserved.sessions[0].reservationNote).toBeNull();
    expect(notReserved.sessions[0].note).toBe('Bring a 14\' pole');
  });

  it('shows the pole flag, and this athlete’s poles only when reserved', () => {
    const poles = [{ poleId: 3, brand: 'UCS', lengthInches: 168, weight: 150 }];
    const flagged = presentMemberSchedule({
      now: open,
      grants: [grant()],
      sessions: [session({ requirePoleSelection: true })],
      signups: [{ seriesId: 1, occursOn: '2026-07-20', spotsTaken: 1, reserved: true, poles: poles }],
    });
    expect(flagged.sessions[0].requirePoleSelection).toBe(true);
    expect(flagged.sessions[0].reservationPoles).toEqual(poles);

    const off = presentMemberSchedule({
      now: open,
      grants: [grant()],
      sessions: [session()],
      signups: [{ seriesId: 1, occursOn: '2026-07-20', spotsTaken: 1, reserved: true, poles: [] }],
    });
    expect(off.sessions[0].requirePoleSelection).toBe(false);
    expect(off.sessions[0].reservationPoles).toBeNull();

    const notReserved = presentMemberSchedule({
      now: open,
      grants: [grant()],
      sessions: [session({ requirePoleSelection: true })],
      signups: [{ seriesId: 1, occursOn: '2026-07-20', spotsTaken: 1, reserved: false, poles: poles }],
    });
    expect(notReserved.sessions[0].reservationPoles).toBeNull();
  });

  it('keeps another athlete’s poles off this profile’s signup', () => {
    const poles = [{ brand: 'Pacer', lengthInches: 156, weight: 140 }];
    const counts = signupCounts([
      { classSeriesId: 1, occursOn: '2026-07-20', athleteProfileId: 9, poles: [{ brand: 'UCS', lengthInches: 1, weight: 1 }], checkedInAt: null },
      { classSeriesId: 1, occursOn: '2026-07-20', athleteProfileId: 4, poles: poles, checkedInAt: null },
    ], 4);
    expect(counts[0].poles).toEqual(poles);

    const other = signupCounts([
      { classSeriesId: 1, occursOn: '2026-07-20', athleteProfileId: 9, poles: poles, checkedInAt: null },
    ], 4);
    expect(other[0].poles).toBeNull();
  });

  it('keeps another athlete’s note off this profile’s signup', () => {
    const counts = signupCounts([
      { classSeriesId: 1, occursOn: '2026-07-20', athleteProfileId: 9, note: 'secret', checkedInAt: null },
      { classSeriesId: 1, occursOn: '2026-07-20', athleteProfileId: 4, note: '14\'7"', checkedInAt: new Date() },
    ], 4);
    expect(counts).toEqual([{
      seriesId: 1,
      occursOn: '2026-07-20',
      spotsTaken: 2,
      reserved: true,
      checkedIn: true,
      note: '14\'7"',
      poles: null,
    }]);

    const other = signupCounts([
      { classSeriesId: 1, occursOn: '2026-07-20', athleteProfileId: 9, note: 'secret', checkedInAt: null },
    ], 4);
    expect(other[0].reserved).toBe(false);
    expect(other[0].note).toBeNull();
    expect(other[0].spotsTaken).toBe(1);
  });

  it('counts spots, marks this profile reserved, and blocks a full class', () => {
    const presented = presentMemberSchedule({
      now: open,
      grants: [grant()],
      sessions: [
        session({ seriesId: 1 }),
        session({ seriesId: 2, occursOn: '2026-07-21', capacity: 2 }),
      ],
      signups: [
        { seriesId: 1, occursOn: '2026-07-20', spotsTaken: 7, reserved: true },
        { seriesId: 2, occursOn: '2026-07-21', spotsTaken: 2, reserved: false },
      ],
    });
    expect(presented.sessions[0].spotsTaken).toBe(7);
    expect(presented.sessions[0].reserved).toBe(true);
    expect(presented.sessions[0].blockReason).toBeNull();
    expect(presented.sessions[1].blockReason).toBe('Class is full');
  });

  it('does not tell a member to register for a class they already reserved', () => {
    const presented = presentMemberSchedule({
      now: open,
      grants: [grant({ quantity: 1 })],
      allocations: [{ reservationId: 4, creditGrantId: 1, amount: 1, holding: true }],
      sessions: [session()],
      signups: [{ seriesId: 1, occursOn: '2026-07-20', spotsTaken: 1, reserved: true }],
    });
    expect(presented.sessions[0].reserved).toBe(true);
    expect(presented.sessions[0].blockReason).toBeNull();
    expect(presented.sessions[0].cancellationBlock).toBeNull();
  });

  it('leaves cancel open after the reservation cutoff and closes it at the cancellation cutoff', () => {
    const reserved = [{ seriesId: 1, occursOn: '2026-07-20', spotsTaken: 1, reserved: true }];
    const stillOpen = presentMemberSchedule({
      now: new Date('2026-07-19T12:00:00.000Z'),
      grants: [grant()],
      sessions: [session({ reservationCutoffMinutes: 2880, cancellationCutoffMinutes: 1440 })],
      signups: reserved,
    });
    expect(stillOpen.sessions[0].blockReason).toBeNull();
    expect(stillOpen.sessions[0].cancellationBlock).toBeNull();

    const closed = presentMemberSchedule({
      now: new Date('2026-07-19T20:00:00.000Z'),
      grants: [grant()],
      sessions: [session()],
      signups: reserved,
    });
    expect(closed.sessions[0].blockReason).toBeNull();
    expect(closed.sessions[0].cancellationBlock).toBe('Cancellation closed 24 hours before start');

    const atStart = presentMemberSchedule({
      now: new Date('2026-07-20T20:00:00.000Z'),
      grants: [grant()],
      sessions: [session({ reservationCutoffMinutes: 0, cancellationCutoffMinutes: 0 })],
      signups: reserved,
    });
    expect(atStart.sessions[0].cancellationBlock).toBe('Cancellation closed at start');
  });

  it('does not close cancellation for a class this athlete has not reserved', () => {
    const presented = presentMemberSchedule({
      now: new Date('2026-07-19T20:00:00.000Z'),
      grants: [grant()],
      sessions: [session()],
    });
    expect(presented.sessions[0].cancellationBlock).toBeNull();
    expect(presented.sessions[0].blockReason).toBe('Reservations closed 24 hours before start');
  });

  describe('eligibility', () => {
    const catalog = [
      { id: 3, key: 'allages', label: 'Open / All Ages' },
      { id: 4, key: 'elite', label: 'Elite Development' },
    ];
    const athlete = { firstName: 'Emma', dob: '2014-01-01', trainingGroups: [] };

    it('blocks an ineligible class with Not eligible and the reason, ahead of credit reasons', () => {
      const presented = presentMemberSchedule({
        now: open,
        grants: [],
        athlete: athlete,
        trainingGroups: catalog,
        sessions: [
          session({ seriesId: 1, trainingGroupIds: [4] }),
          session({ seriesId: 2, trainingGroupIds: [3] }),
          session({ seriesId: 3, minAge: 13 }),
        ],
      });
      expect(presented.sessions.map((item) => item.blockReason)).toEqual([
        'Not eligible',
        'Register to reserve',
        'Not eligible',
      ]);
      expect(presented.sessions[0].eligibilityReason).toBe(
        'Emma is in Open / All Ages. This class is Elite Development.'
      );
      expect(presented.sessions[1].eligibilityReason).toBeNull();
      expect(presented.sessions[2].eligibilityReason).toBe('Emma is 12. This class is for age 13 or older.');
    });

    it('keeps Canceled and View only first, and leaves a reserved class alone', () => {
      const presented = presentMemberSchedule({
        now: open,
        grants: [grant()],
        athlete: athlete,
        trainingGroups: catalog,
        sessions: [
          session({ seriesId: 1, trainingGroupIds: [4], status: 'canceled' }),
          session({ seriesId: 2, trainingGroupIds: [4], isReservable: false }),
          session({ seriesId: 3, trainingGroupIds: [4] }),
        ],
        signups: [{ seriesId: 3, occursOn: '2026-07-20', spotsTaken: 1, reserved: true }],
      });
      expect(presented.sessions.map((item) => item.blockReason)).toEqual(['Canceled', 'View only', null]);
      expect(presented.sessions.map((item) => item.eligibilityReason)).toEqual([null, null, null]);
    });

    it('skips the check when no athlete is passed', () => {
      const presented = presentMemberSchedule({
        now: open,
        grants: [grant()],
        sessions: [session({ trainingGroupIds: [4] })],
      });
      expect(presented.sessions[0].blockReason).toBeNull();
    });
  });

  it('keeps a reserved count until start and leaves a paused hold out of it', () => {
    const now = new Date('2026-07-20T18:00:00.000Z');
    const presented = presentMemberSchedule({
      now: now,
      grants: [grant({ quantity: 4 })],
      sessions: [session()],
      allocations: [
        { reservationId: 9, creditGrantId: 1, amount: 1, holding: true },
      ],
      classStartByReservationId: {
        9: new Date('2026-07-20T20:00:00.000Z'),
      },
      chipReservations: [
        { occursOn: '2026-07-20', classStart: new Date('2026-07-20T20:00:00.000Z'), paused: false },
        { occursOn: '2026-07-20', classStart: new Date('2026-07-20T16:00:00.000Z'), paused: false },
        { occursOn: '2026-07-21', classStart: new Date('2026-07-21T20:00:00.000Z'), paused: true },
      ],
    });
    expect(presented.chipText).toContain('1 reserved');
    expect(presented.chipText).toContain('3 remaining');
  });

  it('returns one chip for each quarter the range touches', () => {
    const now = new Date(2026, 10, 17, 12);
    const presented = presentMemberSchedule({
      now: now,
      from: '2026-11-01',
      to: '2026-12-15',
      grants: [
        { id: 1, quantity: 4, startsAt: new Date(2026, 8, 1), expiresAt: new Date(2026, 11, 1) },
        { id: 2, quantity: 7, startsAt: new Date(2026, 11, 1), expiresAt: new Date(2027, 2, 1) },
      ],
      chipReservations: [
        { occursOn: '2026-11-20', classStart: new Date(2026, 10, 20, 16), paused: false },
        { occursOn: '2026-12-10', classStart: new Date(2026, 11, 10, 16), paused: false },
      ],
      sessions: [],
    });
    expect(presented.chips.map((chip) => chip.text)).toEqual([
      'Fall 2026 · 4 remaining · 1 reserved · 4 expire Nov 30',
      'Winter 2026 · 7 remaining · 1 reserved · 7 expire Feb 28',
    ]);
  });

  it('names each class with the quarter its date falls in', () => {
    const presented = presentMemberSchedule({
      now: open,
      grants: [grant()],
      sessions: [
        session({ seriesId: 1, occursOn: '2026-07-20' }),
        session({ seriesId: 2, occursOn: '2026-07-20' }),
        session({ seriesId: 3, occursOn: '2026-12-15' }),
        session({ seriesId: 4, occursOn: '2027-01-15' }),
      ],
    });
    expect(presented.sessions.map((item) => item.quarterName)).toEqual([
      quarterSpan(isoDay('2026-07-20')).name,
      quarterSpan(isoDay('2026-07-20')).name,
      quarterSpan(isoDay('2026-12-15')).name,
      quarterSpan(isoDay('2027-01-15')).name,
    ]);
    expect(presented.sessions[0].quarterName).toBe('Summer 2026');
    expect(presented.sessions[1].quarterName).toBe(presented.sessions[0].quarterName);
    expect(presented.sessions[2].quarterName).toBe('Winter 2026');
    expect(presented.sessions[3].quarterName).toBe('Winter 2026');
  });
});
