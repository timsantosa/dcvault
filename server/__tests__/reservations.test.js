'use strict';

const {
  decideReserve,
  decideStaffReserve,
  readPoles,
  cancelAccess,
  decideMemberCancel,
  decideReservationEdit,
  reservationEffects,
  reallocatePaused,
} = require('../lib/reservations');

const START = new Date('2026-08-25T22:00:00.000Z');
const DAY_BEFORE = new Date('2026-08-24T21:00:00.000Z');
const HOUR_BEFORE = new Date('2026-08-25T21:00:00.000Z');

function session(overrides) {
  return Object.assign({
    visible: true,
    isReservable: true,
    status: 'active',
    capacity: 18,
    creditCost: 1,
    dollarCost: null,
    reservationCutoffMinutes: 1440,
    cancellationCutoffMinutes: 1440,
  }, overrides);
}

function openReserve(overrides) {
  return decideReserve(Object.assign({
    now: DAY_BEFORE,
    classStart: START,
    session: session(),
    spotsTaken: 6,
    alreadyReserved: false,
    note: null,
  }, overrides));
}

function series(overrides) {
  return Object.assign({
    id: 4,
    title: 'Open Vault',
    startsOn: '2026-08-25',
    repeats: true,
    endsOn: null,
    startTime: null,
    endTime: null,
    visible: true,
    isReservable: true,
    capacity: 18,
    creditCost: 1,
    dollarCost: null,
    reservationCutoffMinutes: 1440,
    cancellationCutoffMinutes: 1440,
    canceledAt: null,
    deletedAt: null,
  }, overrides);
}

function graph(seriesRow, slots, occurrences) {
  return {
    series: seriesRow,
    slots: slots || [{ weekday: 2, startTime: '18:00:00', endTime: '20:00:00' }],
    occurrences: occurrences || [],
  };
}

function oneOff(overrides) {
  return series(Object.assign({
    repeats: false,
    startsOn: '2026-08-25',
    startTime: '16:00:00',
    endTime: '18:00:00',
  }, overrides));
}

describe('decideReserve', () => {
  it('accepts an open class and stores a dollar class as external without a credit hold decision', () => {
    const reserved = openReserve({ note: '  14\'7" 180  ' });
    expect(reserved).toEqual({
      ok: true,
      note: '14\'7" 180',
      poles: null,
      creditCost: 1,
      paymentStatus: null,
    });

    const lesson = openReserve({
      session: session({ creditCost: 0, dollarCost: 40 }),
    });
    expect(lesson.ok).toBe(true);
    expect(lesson.creditCost).toBe(0);
    expect(lesson.paymentStatus).toBe('external');

    const both = openReserve({
      session: session({ creditCost: 1, dollarCost: 10 }),
    });
    expect(both.creditCost).toBe(1);
    expect(both.paymentStatus).toBe('external');
  });

  it('rejects a hidden, canceled, view-only, duplicate, late, or full class', () => {
    expect(openReserve({ session: session({ visible: false }) }).status).toBe(404);
    expect(openReserve({ session: session({ status: 'canceled' }) }).message).toBe('Canceled');
    expect(openReserve({ session: session({ isReservable: false }) }).message).toBe('View only');
    expect(openReserve({ alreadyReserved: true }).message).toBe('Already reserved.');
    expect(openReserve({ now: HOUR_BEFORE }).message).toBe('Reservations closed 24 hours before start');
    expect(openReserve({ spotsTaken: 18 }).message).toBe('Class is full');
    expect(openReserve({ note: 'x'.repeat(501) }).status).toBe(400);
  });

  it('still says already reserved when the class is also full', () => {
    expect(openReserve({ alreadyReserved: true, spotsTaken: 18 }).message).toBe('Already reserved.');
  });

  it('rejects a group or age mismatch with the reason, ahead of the cutoff and full checks', () => {
    const catalog = [
      { id: 3, key: 'allages', label: 'Open / All Ages' },
      { id: 4, key: 'elite', label: 'Elite Development' },
    ];
    const athlete = { firstName: 'Emma', dob: '2014-01-01', trainingGroups: [] };
    const blocked = openReserve({
      session: session({ trainingGroupIds: [4] }),
      athlete: athlete,
      trainingGroups: catalog,
      now: HOUR_BEFORE,
      spotsTaken: 18,
    });
    expect(blocked).toEqual({
      ok: false,
      status: 409,
      message: 'Emma is in Open / All Ages. This class is Elite Development.',
    });
    expect(openReserve({
      session: session({ occursOn: '2026-08-25', maxAge: 10 }),
      athlete: athlete,
      trainingGroups: catalog,
    }).message).toBe('Emma is 12. This class is for age 10 or younger.');
    expect(openReserve({
      session: session({ occursOn: '2026-08-25', trainingGroupIds: [3, 4], minAge: 8, maxAge: 14 }),
      athlete: athlete,
      trainingGroups: catalog,
    }).ok).toBe(true);
  });
});

describe('readPoles', () => {
  const ucs = { poleId: 3, brand: 'UCS', lengthInches: 168, weight: 150 };
  const own = { brand: 'Pacer', lengthInches: 156, weight: 140 };

  it('needs a pole when required, and is null when not', () => {
    expect(readPoles(null, true)).toEqual({ ok: false, status: 400, message: 'Choose at least one pole.' });
    expect(readPoles([], true).message).toBe('Choose at least one pole.');
    expect(readPoles(null, false)).toEqual({ ok: true, value: null });
    expect(readPoles([], false)).toEqual({ ok: true, value: null });
  });

  it('keeps several poles in order and drops other keys', () => {
    expect(readPoles([own, Object.assign({ flex: 15.2, gripInches: 150 }, ucs)], true)).toEqual({
      ok: true,
      value: [own, ucs],
    });
  });

  it('stores a brand in the jump list case, and an unknown brand as Other', () => {
    expect(readPoles([{ brand: ' ucs ', lengthInches: 168, weight: 150 }], true).value[0].brand).toBe('UCS');
    expect(readPoles([{ brand: 'Gill', lengthInches: 168, weight: 150 }], true).value[0].brand).toBe('Other');
  });

  it('rejects an empty row, a bad shape, and too many poles', () => {
    const message = 'Each pole needs a brand, length, and weight.';
    expect(readPoles([{}], true).message).toBe(message);
    expect(readPoles([{ brand: ' ', lengthInches: 168, weight: 150 }], true).message).toBe(message);
    expect(readPoles([{ brand: 'UCS', lengthInches: 0, weight: 150 }], true).message).toBe(message);
    expect(readPoles([{ brand: 'UCS', lengthInches: 168, weight: '150' }], true).message).toBe(message);
    expect(readPoles([Object.assign({}, ucs, { poleId: 'x' })], true).message).toBe(message);
    expect(readPoles(['UCS'], true).message).toBe(message);
    expect(readPoles(ucs, true).message).toBe('Poles must be a list.');
    expect(readPoles([own, own, own, own, own, own], true).message).toBe('Choose 5 poles or fewer.');
  });
});

describe('decideReserve with poles', () => {
  const pole = { brand: 'UCS', lengthInches: 168, weight: 150 };

  it('rejects a member reserve with no pole on a date that requires one', () => {
    const none = openReserve({ session: session({ requirePoleSelection: true }) });
    expect(none).toEqual({ ok: false, status: 400, message: 'Choose at least one pole.' });

    const picked = openReserve({ session: session({ requirePoleSelection: true }), poles: [pole] });
    expect(picked.ok).toBe(true);
    expect(picked.poles).toEqual([pole]);
  });

  it('accepts optional poles on a date that does not require them', () => {
    expect(openReserve().poles).toBeNull();
    expect(openReserve({ poles: [pole] }).poles).toEqual([pole]);
    expect(openReserve({ poles: [{}] }).status).toBe(400);
  });

  it('lets staff skip poles on a date that requires them, and still checks a sent pole', () => {
    const required = session({ requirePoleSelection: true });
    expect(decideStaffReserve({ session: required, alreadyReserved: false }).poles).toBeNull();
    expect(decideStaffReserve({ session: required, alreadyReserved: false, poles: [pole] }).poles).toEqual([pole]);
    expect(decideStaffReserve({ session: required, alreadyReserved: false, poles: [{}] }).status).toBe(400);
  });
});

describe('decideStaffReserve', () => {
  const catalog = [
    { id: 3, key: 'allages', label: 'Open / All Ages' },
    { id: 4, key: 'elite', label: 'Elite Development' },
  ];
  const athlete = { firstName: 'Emma', dob: '2014-01-01', trainingGroups: [] };

  function staffReserve(overrides) {
    return decideStaffReserve(Object.assign({
      session: session(),
      alreadyReserved: false,
      athlete: athlete,
      trainingGroups: catalog,
    }, overrides));
  }

  it('reserves after the cutoff, when the class is full, hidden, or the athlete is ineligible', () => {
    const hidden = {
      now: DAY_BEFORE,
      classStart: START,
      session: session({ visible: false }),
      spotsTaken: 6,
      alreadyReserved: false,
      note: null,
    };
    expect(decideReserve(hidden).status).toBe(404);
    expect(decideStaffReserve(hidden)).toEqual({ ok: true, poles: null, creditCost: 1, paymentStatus: null });

    const late = {
      now: HOUR_BEFORE,
      classStart: START,
      session: session(),
      spotsTaken: 6,
      alreadyReserved: false,
      note: null,
    };
    expect(decideReserve(late).message).toBe('Reservations closed 24 hours before start');
    expect(decideStaffReserve(late).ok).toBe(true);

    const full = {
      now: DAY_BEFORE,
      classStart: START,
      session: session(),
      spotsTaken: 18,
      alreadyReserved: false,
      note: null,
    };
    expect(decideReserve(full).message).toBe('Class is full');
    expect(decideStaffReserve(full).ok).toBe(true);

    const ineligible = {
      now: DAY_BEFORE,
      classStart: START,
      session: session({ occursOn: '2026-08-25', trainingGroupIds: [4] }),
      athlete: athlete,
      trainingGroups: catalog,
      spotsTaken: 6,
      alreadyReserved: false,
      note: null,
    };
    expect(decideReserve(ineligible).message).toBe('Emma is in Open / All Ages. This class is Elite Development.');
    expect(decideStaffReserve(ineligible)).toEqual({ ok: true, poles: null, creditCost: 1, paymentStatus: null });

    const lesson = staffReserve({
      session: session({ creditCost: 0, dollarCost: 40 }),
    });
    expect(lesson.creditCost).toBe(0);
    expect(lesson.paymentStatus).toBe('external');

    const both = staffReserve({
      session: session({ creditCost: 1, dollarCost: 10 }),
    });
    expect(both.creditCost).toBe(1);
    expect(both.paymentStatus).toBe('external');
  });

  it('rejects a canceled class, a view-only class, and someone already reserved', () => {
    expect(staffReserve({ session: session({ status: 'canceled' }) }).message).toBe('Canceled');
    expect(staffReserve({ session: session({ isReservable: false }) }).message).toBe('View only');
    expect(staffReserve({ alreadyReserved: true }).message).toBe('Already reserved.');
    expect(staffReserve({
      alreadyReserved: true,
      session: session({ status: 'canceled' }),
    }).message).toBe('Canceled');
  });
});

describe('cancelAccess', () => {
  it('lets manage_classes skip the cutoff for any profile', () => {
    expect(cancelAccess({ permissions: ['manage_classes'] }, false)).toEqual({ ok: true, overrideCutoff: true, notify: true });
  });

  it('does not notify when staff cancel their own profile', () => {
    expect(cancelAccess({ permissions: ['manage_classes', 'reserve_classes'] }, true)).toEqual({ ok: true, overrideCutoff: true, notify: false });
  });

  it('lets the owner cancel inside the cutoff, without a notice', () => {
    expect(cancelAccess({ permissions: ['reserve_classes'] }, true)).toEqual({ ok: true, overrideCutoff: false, notify: false });
  });

  it('rejects an owner without reserve_classes', () => {
    const denied = cancelAccess({ permissions: ['manage_attendance'] }, true);
    expect(denied.ok).toBe(false);
    expect(denied.status).toBe(403);
  });

  it('rejects reserve_classes for a profile the caller does not own', () => {
    const denied = cancelAccess({ permissions: ['reserve_classes'] }, false);
    expect(denied.ok).toBe(false);
    expect(denied.status).toBe(403);
  });
});

describe('decideMemberCancel', () => {
  it('allows a cancel before the cutoff and rejects one after it', () => {
    expect(decideMemberCancel({
      now: DAY_BEFORE,
      classStart: START,
      cancellationCutoffMinutes: 1440,
      reservation: { id: 1 },
    })).toEqual({ ok: true });

    const late = decideMemberCancel({
      now: HOUR_BEFORE,
      classStart: START,
      cancellationCutoffMinutes: 1440,
      reservation: { id: 1 },
    });
    expect(late.ok).toBe(false);
    expect(late.status).toBe(409);
    expect(late.message).toBe('Cancellation closed 24 hours before start');
  });

  it('skips the cutoff when staff override it', () => {
    expect(decideMemberCancel({
      now: HOUR_BEFORE,
      classStart: START,
      cancellationCutoffMinutes: 1440,
      reservation: { id: 1 },
      overrideCutoff: true,
    })).toEqual({ ok: true });
  });

  it('still requires a signup when the cutoff is overridden', () => {
    const missing = decideMemberCancel({
      now: HOUR_BEFORE,
      classStart: START,
      cancellationCutoffMinutes: 1440,
      reservation: null,
      overrideCutoff: true,
    });
    expect(missing.ok).toBe(false);
    expect(missing.status).toBe(404);
  });

  it('uses the same cutoff when the hold is already paused', () => {
    const late = decideMemberCancel({
      now: HOUR_BEFORE,
      classStart: START,
      cancellationCutoffMinutes: 1440,
      reservation: { id: 1 },
    });
    expect(late.ok).toBe(false);
  });
});

describe('decideReservationEdit', () => {
  const pole = { brand: 'Pacer', lengthInches: 156, weight: 140 };

  function edit(overrides, sessionOverrides) {
    return decideReservationEdit(Object.assign({
      now: DAY_BEFORE,
      classStart: START,
      session: session(sessionOverrides),
      reservation: { id: 1, poles: null },
      note: null,
      poles: null,
    }, overrides));
  }

  it('is open until the reservation cutoff and closed from it on', () => {
    const cutoff = START.getTime() - 1440 * 60 * 1000;
    expect(edit({ now: new Date(cutoff - 1), note: ' new ' })).toEqual({ ok: true, note: 'new', poles: null });
    const closed = { ok: false, status: 409, message: 'Reservations closed 24 hours before start' };
    expect(edit({ now: new Date(cutoff) })).toEqual(closed);
    expect(edit({ now: HOUR_BEFORE })).toEqual(closed);
  });

  it('uses the reservation cutoff, not the cancellation cutoff', () => {
    expect(edit({ now: HOUR_BEFORE }, { reservationCutoffMinutes: 30 }).ok).toBe(true);
  });

  it('stays open until start when the cutoff is 0', () => {
    const untilStart = { reservationCutoffMinutes: 0 };
    expect(edit({ now: HOUR_BEFORE }, untilStart).ok).toBe(true);
    expect(edit({ now: START }, untilStart).message).toBe('Reservations closed at start');
  });

  it('rejects a missing reservation, a canceled class, and a view-only class', () => {
    expect(edit({ reservation: null }).status).toBe(404);
    expect(edit({}, { status: 'canceled' })).toEqual({ ok: false, status: 409, message: 'Canceled' });
    expect(edit({}, { isReservable: false })).toEqual({ ok: false, status: 409, message: 'View only' });
  });

  it('keeps at least one pole on a date that requires them', () => {
    const held = { reservation: { id: 1, poles: [pole] } };
    const required = { requirePoleSelection: true };
    expect(edit(Object.assign({ poles: [] }, held), required)).toEqual({
      ok: false, status: 400, message: 'Choose at least one pole.',
    });
    expect(edit(Object.assign({ poles: [pole, pole] }, held), required).poles).toEqual([pole, pole]);
  });

  it('lets a reservation with no poles change only its note, or add poles', () => {
    const required = { requirePoleSelection: true };
    expect(edit({ note: 'late' }, required)).toEqual({ ok: true, note: 'late', poles: null });
    expect(edit({ poles: [pole] }, required).poles).toEqual([pole]);
  });

  it('lets poles be cleared on a date that does not require them', () => {
    expect(edit({ reservation: { id: 1, poles: [pole] }, poles: [] })).toEqual({ ok: true, note: null, poles: null });
  });

  it('checks the note length and each pole', () => {
    expect(edit({ note: 'a'.repeat(500) }).ok).toBe(true);
    expect(edit({ note: 'a'.repeat(501) }).status).toBe(400);
    expect(edit({ poles: [{ brand: 'Pacer', lengthInches: 0, weight: 140 }] }).status).toBe(400);
  });
});

describe('reservationEffects', () => {
  const before = graph(series());

  it('follows one moved date and a one-off startsOn change', () => {
    const moved = reservationEffects(before, graph(series(), null, [{
      occursOn: '2026-08-26',
      rescheduledFrom: '2026-08-25',
      status: null,
      deletedAt: null,
    }]), ['2026-08-25']);
    expect(moved.moves).toEqual([{ from: '2026-08-25', to: '2026-08-26' }]);
    expect(moved.removals).toEqual([]);

    const oneOffBefore = graph(oneOff(), []);
    const oneOffAfter = graph(oneOff({ startsOn: '2026-08-26' }), []);
    const shifted = reservationEffects(oneOffBefore, oneOffAfter, ['2026-08-25']);
    expect(shifted.moves).toEqual([{ from: '2026-08-25', to: '2026-08-26' }]);
  });

  it('pauses on cancel and resumes on restore', () => {
    const canceled = reservationEffects(
      before,
      graph(series({ canceledAt: '2026-08-20T12:00:00.000Z' })),
      ['2026-08-25']
    );
    expect(canceled.pauses).toEqual(['2026-08-25']);
    expect(canceled.moves).toEqual([]);

    const restored = reservationEffects(
      graph(series({ canceledAt: '2026-08-20T12:00:00.000Z' })),
      before,
      ['2026-08-25']
    );
    expect(restored.resumes).toEqual(['2026-08-25']);
  });

  it('removes a deleted date and does not pair a slot change with the new weekday', () => {
    const deleted = reservationEffects(before, graph(series(), null, [{
      occursOn: '2026-08-25',
      rescheduledFrom: null,
      status: null,
      deletedAt: '2026-08-20T12:00:00.000Z',
    }]), ['2026-08-25']);
    expect(deleted.removals).toEqual(['2026-08-25']);

    const wednesday = graph(series(), [{ weekday: 3, startTime: '18:00:00', endTime: '20:00:00' }]);
    const rewritten = reservationEffects(before, wednesday, ['2026-08-25']);
    expect(rewritten.removals).toEqual(['2026-08-25']);
    expect(rewritten.moves).toEqual([]);
  });

  it('removes every reservation when the series is deleted', () => {
    const effects = reservationEffects(
      before,
      graph(series({ deletedAt: '2026-08-20T12:00:00.000Z' })),
      ['2026-08-25', '2026-09-01']
    );
    expect(effects.removals).toEqual(['2026-08-25', '2026-09-01']);
    expect(effects.moves).toEqual([]);
  });
});

describe('reallocatePaused', () => {
  const classStart = new Date('2026-08-25T22:00:00.000Z');

  function grant(id, athleteId, quantity) {
    return {
      id: id,
      athleteId: athleteId,
      quantity: quantity,
      startsAt: null,
      expiresAt: new Date('2026-12-01T04:00:00.000Z'),
    };
  }

  it('rebuilds every paused hold or returns no rows when anyone is short', () => {
    const ready = reallocatePaused({
      reservations: [
        { id: 1, athleteId: 10, classStart: classStart, creditCost: 1 },
        { id: 2, athleteId: 11, classStart: classStart, creditCost: 2 },
      ],
      grants: [grant(5, 10, 2), grant(6, 11, 2)],
      holdingAllocations: [],
    });
    expect(ready.ok).toBe(true);
    expect(ready.allocations).toEqual([
      { reservationId: 1, creditGrantId: 5, amount: 1 },
      { reservationId: 2, creditGrantId: 6, amount: 2 },
    ]);

    const short = reallocatePaused({
      reservations: [
        { id: 1, athleteId: 10, classStart: classStart, creditCost: 1 },
        { id: 2, athleteId: 11, classStart: classStart, creditCost: 1 },
      ],
      grants: [grant(5, 10, 2), grant(6, 11, 0)],
      holdingAllocations: [],
    });
    expect(short).toEqual({ ok: false });
  });
});
