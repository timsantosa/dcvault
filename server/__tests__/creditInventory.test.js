'use strict';

const { getCurrentQuarter } = require('../lib/helpers');
const {
  seasonOf,
  resolveSeasonWindow,
  buildStaffAddGrant,
  buildStaffRemoveGrant,
  buildWebsitePurchaseGrant,
  endGrant,
  prepareStaffCreditAction,
  prepareEndGrant,
  presentStaffCredits,
  staffPeriods,
  grantBalance,
  allocateForReservation,
  releaseReservation,
  quarterSpan,
  creditChip,
  formatHistoryLine,
  heldTotal,
} = require('../lib/creditInventory');

function expectLocalMidnight(actual, year, monthIndex, day) {
  expect(actual.getFullYear()).toBe(year);
  expect(actual.getMonth()).toBe(monthIndex);
  expect(actual.getDate()).toBe(day);
  expect(actual.getHours()).toBe(0);
  expect(actual.getMinutes()).toBe(0);
  expect(actual.getSeconds()).toBe(0);
  expect(actual.getMilliseconds()).toBe(0);
}

function grant(overrides) {
  return Object.assign({
    id: 1,
    athleteId: 10,
    quantity: 8,
    startsAt: null,
    expiresAt: null,
    originalExpiresAt: null,
  }, overrides);
}

describe('seasonOf', () => {
  it('uses the same month groups as getCurrentQuarter', () => {
    const months = {
      winter: [11, 0, 1],
      spring: [2, 3, 4],
      summer: [5, 6, 7],
      fall: [8, 9, 10],
    };
    Object.keys(months).forEach((season) => {
      months[season].forEach((monthIndex) => {
        expect(seasonOf(new Date(2026, monthIndex, 15))).toBe(season);
      });
    });
    expect(seasonOf(new Date())).toBe(getCurrentQuarter());
  });
});

describe('resolveSeasonWindow', () => {
  const table = [
    {
      today: new Date(2026, 8, 27),
      fall: [2026, 8, 1, 2026, 11, 1],
      winter: [2026, 11, 1, 2027, 2, 1],
      spring: [2027, 2, 1, 2027, 5, 1],
      summer: [2027, 5, 1, 2027, 8, 1],
    },
    {
      today: new Date(2027, 0, 15),
      fall: [2027, 8, 1, 2027, 11, 1],
      winter: [2026, 11, 1, 2027, 2, 1],
      spring: [2027, 2, 1, 2027, 5, 1],
      summer: [2027, 5, 1, 2027, 8, 1],
    },
  ];

  table.forEach((row) => {
    const label = row.today.getFullYear() + '-' + (row.today.getMonth() + 1) + '-' + row.today.getDate();
    ['fall', 'winter', 'spring', 'summer'].forEach((season) => {
      it(label + ' ' + season + ' matches the credit inventory window', () => {
        const bounds = row[season];
        const window = resolveSeasonWindow(season, row.today);
        expectLocalMidnight(window.startsAt, bounds[0], bounds[1], bounds[2]);
        expectLocalMidnight(window.expiresAt, bounds[3], bounds[4], bounds[5]);
      });
    });
  });

  it('treats the start instant as inside and the end instant as the next season', () => {
    const fallStart = resolveSeasonWindow('fall', new Date(2026, 8, 1));
    expectLocalMidnight(fallStart.startsAt, 2026, 8, 1);

    const winterStart = resolveSeasonWindow('winter', new Date(2026, 11, 1));
    expectLocalMidnight(winterStart.startsAt, 2026, 11, 1);

    const fallEnded = resolveSeasonWindow('fall', new Date(2026, 11, 1));
    expectLocalMidnight(fallEnded.startsAt, 2027, 8, 1);
  });

  it('rejects an unknown season', () => {
    expect(() => resolveSeasonWindow('quarterly', new Date(2026, 8, 27))).toThrow(/season/);
  });
});

describe('buildStaffAddGrant', () => {
  it('copies the expiration onto originalExpiresAt and does not share the caller date', () => {
    const expiresAt = new Date(2026, 11, 1);
    const startsAt = new Date(2026, 8, 1);
    const created = buildStaffAddGrant({
      athleteId: 4,
      quantity: 1,
      label: 'Makeup credit',
      startsAt: startsAt,
      expiresAt: expiresAt,
      createdByUserId: 9,
    });

    expect(created).toMatchObject({
      athleteId: 4,
      classPackageId: null,
      purchaseId: null,
      source: 'staff_add',
      label: 'Makeup credit',
      quantity: 1,
      createdByUserId: 9,
    });
    expect(created.expiresAt.getTime()).toBe(expiresAt.getTime());
    expect(created.originalExpiresAt.getTime()).toBe(expiresAt.getTime());
    expect(created.startsAt.getTime()).toBe(startsAt.getTime());
    created.expiresAt.setFullYear(1999);
    expect(expiresAt.getFullYear()).toBe(2026);
  });

  it('rejects null, zero, negative, and fractional amounts', () => {
    [null, 0, -1, 1.5].forEach((quantity) => {
      expect(() => buildStaffAddGrant({
        athleteId: 4,
        quantity: quantity,
        label: 'Makeup credit',
      })).toThrow(/quantity/);
    });
  });
});

describe('buildStaffRemoveGrant', () => {
  it('stores a new negative grant and leaves the original grant alone', () => {
    const original = grant({ id: 3, quantity: 8 });
    const removal = buildStaffRemoveGrant({
      athleteId: 4,
      quantity: 1,
      label: 'Credit removed',
      startsAt: new Date(2026, 8, 1),
      expiresAt: new Date(2026, 11, 1),
      createdByUserId: 9,
    });

    expect(original.quantity).toBe(8);
    expect(removal.source).toBe('staff_remove');
    expect(removal.quantity).toBe(-1);
    expect(removal.classPackageId).toBeNull();
    expect(removal.originalExpiresAt.getTime()).toBe(removal.expiresAt.getTime());
  });
});

describe('buildWebsitePurchaseGrant', () => {
  const classPackage = { id: 5, name: '8 Classes', creditCount: 8 };
  const today = new Date(2026, 8, 27);

  it('builds one grant for the picked season, including a null unlimited count', () => {
    const finite = buildWebsitePurchaseGrant({
      athleteId: 4,
      classPackage: classPackage,
      purchaseId: 20,
      season: 'fall',
      today: today,
      existingGrants: [],
    });
    expect(finite.created).toBe(true);
    expect(finite.grant).toMatchObject({
      athleteId: 4,
      classPackageId: 5,
      purchaseId: 20,
      source: 'website_purchase',
      label: '8 Classes',
      quantity: 8,
      createdByUserId: null,
    });
    expectLocalMidnight(finite.grant.startsAt, 2026, 8, 1);
    expectLocalMidnight(finite.grant.expiresAt, 2026, 11, 1);
    expect(finite.grant.originalExpiresAt.getTime()).toBe(finite.grant.expiresAt.getTime());

    const unlimited = buildWebsitePurchaseGrant({
      athleteId: 4,
      classPackage: { id: 6, name: 'Unlimited Classes', creditCount: null },
      purchaseId: 21,
      season: 'fall',
      today: today,
      existingGrants: [],
    });
    expect(unlimited.grant.quantity).toBeNull();
  });

  it('returns the existing grant when the purchase was already granted', () => {
    const first = buildWebsitePurchaseGrant({
      athleteId: 4,
      classPackage: classPackage,
      purchaseId: 20,
      season: 'fall',
      today: today,
      existingGrants: [],
    });
    const second = buildWebsitePurchaseGrant({
      athleteId: 4,
      classPackage: { id: 99, name: 'Other', creditCount: 2 },
      purchaseId: 20,
      season: 'winter',
      today: today,
      existingGrants: [first.grant],
    });

    expect(second.created).toBe(false);
    expect(second.grant).toBe(first.grant);
    expect(first.grant.quantity).toBe(8);
  });

  it('rejects a zero credit count so a blank package cannot become unlimited', () => {
    expect(() => buildWebsitePurchaseGrant({
      athleteId: 4,
      classPackage: { id: 5, name: '8 Classes', creditCount: 0 },
      purchaseId: 20,
      season: 'fall',
      today: today,
      existingGrants: [],
    })).toThrow(/creditCount/);
  });
});

describe('endGrant', () => {
  const originalExpiresAt = new Date(2026, 11, 1);
  const now = new Date(2026, 8, 27, 15, 0, 0);

  it('moves a future or open expiration to now and leaves quantity and the original date', () => {
    const open = grant({ quantity: null, expiresAt: null, originalExpiresAt: null });
    const endedOpen = endGrant(open, now);
    expect(endedOpen.changed).toBe(true);
    expect(endedOpen.grant.expiresAt.getTime()).toBe(now.getTime());
    expect(endedOpen.grant.originalExpiresAt).toBeNull();
    expect(open.expiresAt).toBeNull();

    const future = grant({
      quantity: 8,
      expiresAt: new Date(originalExpiresAt.getTime()),
      originalExpiresAt: new Date(originalExpiresAt.getTime()),
    });
    const ended = endGrant(future, now);
    expect(ended.changed).toBe(true);
    expect(ended.grant.expiresAt.getTime()).toBe(now.getTime());
    expect(ended.grant.originalExpiresAt.getTime()).toBe(originalExpiresAt.getTime());
    expect(ended.grant.quantity).toBe(8);
    expect(future.expiresAt.getTime()).toBe(originalExpiresAt.getTime());
  });

  it('does nothing when the original end has passed or the grant was already ended', () => {
    const pastOriginal = grant({
      expiresAt: new Date(2026, 11, 1),
      originalExpiresAt: new Date(2026, 8, 1),
    });
    const afterOriginal = endGrant(pastOriginal, new Date(2026, 8, 15));
    expect(afterOriginal.changed).toBe(false);
    expect(afterOriginal.grant).toBe(pastOriginal);

    const alreadyEnded = grant({
      expiresAt: new Date(2026, 8, 1),
      originalExpiresAt: new Date(2026, 11, 1),
    });
    const again = endGrant(alreadyEnded, now);
    expect(again.changed).toBe(false);
    expect(alreadyEnded.expiresAt.getTime()).toBe(new Date(2026, 8, 1).getTime());
  });

  it('does not end a credit removal, which would give those credits back', () => {
    const removal = grant({
      quantity: -1,
      expiresAt: new Date(2026, 11, 1),
      originalExpiresAt: new Date(2026, 11, 1),
    });
    const ended = endGrant(removal, now);
    expect(ended.changed).toBe(false);
    expect(ended.grant).toBe(removal);
  });
});

describe('allocateForReservation', () => {
  const classStart = new Date(2026, 8, 29, 16, 0, 0);

  function spend(grants, extra) {
    return allocateForReservation(Object.assign({
      grants: grants,
      allocations: [],
      classStart: classStart,
      creditCost: 1,
      reservationId: 50,
    }, extra));
  }

  it('spends soonest-expiring finite grants first, null expirations last, then oldest id', () => {
    const soon = grant({ id: 2, quantity: 1, expiresAt: new Date(2026, 9, 1) });
    const later = grant({ id: 3, quantity: 5, expiresAt: new Date(2026, 11, 1) });
    const open = grant({ id: 4, quantity: 5, expiresAt: null });
    const sameDayHighId = grant({ id: 8, quantity: 1, expiresAt: new Date(2026, 9, 1) });
    const sameDayLowId = grant({ id: 7, quantity: 1, expiresAt: new Date(2026, 9, 1) });

    const split = spend([later, open, soon], { creditCost: 3 });
    expect(split.ok).toBe(true);
    expect(split.allocations).toEqual([
      { reservationId: 50, creditGrantId: 2, amount: 1 },
      { reservationId: 50, creditGrantId: 3, amount: 2 },
    ]);

    const withOpen = spend([open, later], { creditCost: 6 });
    expect(withOpen.allocations).toEqual([
      { reservationId: 50, creditGrantId: 3, amount: 5 },
      { reservationId: 50, creditGrantId: 4, amount: 1 },
    ]);

    const tie = spend([sameDayHighId, sameDayLowId], { creditCost: 1 });
    expect(tie.allocations).toEqual([
      { reservationId: 50, creditGrantId: 7, amount: 1 },
    ]);
  });

  it('respects an inclusive start and an exclusive end', () => {
    const startsAt = new Date(2026, 9, 1);
    const expiresAt = new Date(2026, 11, 1);
    const windowed = grant({ id: 1, quantity: 4, startsAt: startsAt, expiresAt: expiresAt });

    expect(spend([windowed], { classStart: new Date(startsAt.getTime() - 1) }).ok).toBe(false);
    expect(spend([windowed], { classStart: startsAt }).ok).toBe(true);
    expect(spend([windowed], { classStart: new Date(expiresAt.getTime() - 1) }).ok).toBe(true);
    expect(spend([windowed], { classStart: expiresAt }).reason).toBe('no_credits');
  });

  it('counts a negative removal in the finite total', () => {
    const pack = grant({ id: 1, quantity: 5, expiresAt: new Date(2026, 11, 1) });
    const removal = grant({
      id: 2,
      quantity: -3,
      source: 'staff_remove',
      expiresAt: new Date(2026, 11, 1),
    });

    expect(spend([pack, removal], { creditCost: 3 }).reason).toBe('no_credits');
    expect(spend([pack, removal], { creditCost: 2 }).allocations).toEqual([
      { reservationId: 50, creditGrantId: 1, amount: 2 },
    ]);
  });

  it('leaves finite credits in place when a shortfall spends one unlimited grant', () => {
    const finite = grant({ id: 1, quantity: 2, expiresAt: new Date(2026, 9, 1) });
    const soonerUnlimited = grant({ id: 3, quantity: null, expiresAt: new Date(2026, 11, 1) });
    const laterUnlimited = grant({ id: 2, quantity: null, expiresAt: new Date(2027, 2, 1) });
    const openUnlimited = grant({ id: 4, quantity: null, expiresAt: null });
    const existing = [];

    const covered = spend([finite, soonerUnlimited], { creditCost: 1 });
    expect(covered.allocations).toEqual([
      { reservationId: 50, creditGrantId: 1, amount: 1 },
    ]);

    const shortfall = spend(
      [finite, laterUnlimited, openUnlimited, soonerUnlimited],
      { creditCost: 3, allocations: existing }
    );
    expect(shortfall.allocations).toEqual([
      { reservationId: 50, creditGrantId: 3, amount: 3 },
    ]);
    expect(existing).toEqual([]);
    expect(grantBalance(finite, existing)).toBe(2);
    expect(finite.quantity).toBe(2);
  });

  it('does not allocate for a free or dollar class', () => {
    expect(spend([], { creditCost: 0 })).toEqual({ ok: true, allocations: [] });
  });

  it('rejects a fractional credit cost', () => {
    const soon = grant({ id: 2, quantity: 1, expiresAt: new Date(2026, 9, 1) });
    expect(() => spend([soon], { creditCost: 0.5 })).toThrow(/whole number/);
    expect(() => spend([soon], { creditCost: 1.5 })).toThrow(/whole number/);
  });

  it('ignores a paused hold when measuring what is left to spend', () => {
    const pack = grant({ id: 1, quantity: 2, expiresAt: new Date(2026, 11, 1) });
    const paused = [{ reservationId: 9, creditGrantId: 1, amount: 1, holding: false }];
    expect(grantBalance(pack, paused)).toBe(2);
    expect(spend([pack], { allocations: paused, creditCost: 2 }).ok).toBe(true);
  });
});

describe('releaseReservation', () => {
  it('returns the held amount to the same grant', () => {
    const pack = grant({ id: 1, quantity: 8, expiresAt: new Date(2026, 11, 1) });
    const allocations = [
      { reservationId: 9, creditGrantId: 1, amount: 1 },
      { reservationId: 10, creditGrantId: 1, amount: 2 },
    ];

    expect(grantBalance(pack, allocations)).toBe(5);
    const released = releaseReservation(allocations, 9);
    expect(released).toEqual([{ reservationId: 10, creditGrantId: 1, amount: 2 }]);
    expect(allocations).toHaveLength(2);
    expect(grantBalance(pack, released)).toBe(6);
  });

  it('puts a returned credit on a grant that is no longer spendable after it was ended', () => {
    const pack = grant({
      id: 1,
      quantity: 8,
      expiresAt: new Date(2026, 11, 1),
      originalExpiresAt: new Date(2026, 11, 1),
    });
    const now = new Date(2026, 8, 27, 15, 0, 0);
    const ended = endGrant(pack, now).grant;
    const held = [{ reservationId: 9, creditGrantId: 1, amount: 1 }];
    const released = releaseReservation(held, 9);

    expect(grantBalance(ended, released)).toBe(8);
    expect(allocateForReservation({
      grants: [ended],
      allocations: released,
      classStart: new Date(2026, 8, 29, 16, 0, 0),
      creditCost: 1,
      reservationId: 11,
    })).toEqual({ ok: false, reason: 'no_credits' });
  });
});

describe('creditChip', () => {
  const now = new Date(2026, 8, 27, 12, 0, 0);

  it('sums remaining, counts upcoming reservations, and groups the soonest expiration', () => {
    const soon = grant({
      id: 1,
      quantity: 4,
      expiresAt: new Date(2026, 9, 1),
      originalExpiresAt: new Date(2026, 9, 1),
    });
    const later = grant({
      id: 2,
      quantity: 9,
      expiresAt: new Date(2026, 11, 1),
      originalExpiresAt: new Date(2026, 11, 1),
    });
    const allocations = [
      { reservationId: 1, creditGrantId: 2, amount: 1 },
      { reservationId: 2, creditGrantId: 2, amount: 2 },
      { reservationId: 3, creditGrantId: 2, amount: 1 },
      { reservationId: 4, creditGrantId: 2, amount: 1 },
    ];
    const summary = creditChip({
      grants: [later, soon],
      allocations: allocations,
      classStartByReservationId: {
        1: new Date(2026, 8, 29),
        2: new Date(2026, 9, 2),
        3: new Date(2026, 9, 6),
        4: new Date(2026, 8, 20),
      },
      now: now,
    });

    expect(summary).toMatchObject({
      unlimited: false,
      remaining: 8,
      reserved: 3,
      expiringCount: 4,
      through: null,
    });
    expectLocalMidnight(summary.expiringOn, 2026, 8, 30);
    expect(summary.text).toBe('8 remaining · 3 reserved · 4 expire Sep 30');
  });

  it('shows Unlimited from the soonest spendable unlimited grant and hides the finite count', () => {
    const finite = grant({ id: 1, quantity: 4, expiresAt: new Date(2026, 9, 1) });
    const sooner = grant({ id: 3, quantity: null, expiresAt: new Date(2026, 11, 1) });
    const later = grant({ id: 2, quantity: null, expiresAt: new Date(2027, 2, 1) });
    const summary = creditChip({
      grants: [finite, later, sooner],
      allocations: [
        { reservationId: 1, creditGrantId: 3, amount: 1 },
        { reservationId: 2, creditGrantId: 3, amount: 1 },
        { reservationId: 3, creditGrantId: 3, amount: 1 },
      ],
      classStartByReservationId: {
        1: new Date(2026, 8, 29),
        2: new Date(2026, 9, 1),
        3: new Date(2026, 9, 2),
      },
      now: now,
    });

    expect(summary.unlimited).toBe(true);
    expect(summary.remaining).toBeNull();
    expect(summary.reserved).toBe(3);
    expectLocalMidnight(summary.through, 2026, 10, 30);
    expect(summary.text).toBe('Unlimited · 3 reserved · through Nov 30');
  });

  it('omits the through date when unlimited has no expiration', () => {
    const summary = creditChip({
      grants: [grant({ id: 1, quantity: null, expiresAt: null })],
      allocations: [{ reservationId: 1, creditGrantId: 1, amount: 1 }],
      classStartByReservationId: { 1: new Date(2026, 8, 29) },
      now: now,
    });
    expect(summary.text).toBe('Unlimited · 1 reserved');
  });

  it('omits the expire clause when every remaining credit has no expiration', () => {
    const summary = creditChip({
      grants: [grant({ id: 1, quantity: 8, expiresAt: null, originalExpiresAt: null })],
      allocations: [],
      classStartByReservationId: {},
      now: now,
    });
    expect(summary.text).toBe('8 remaining · 0 reserved');
  });

  it('keeps a future hold in the reserved count until class start and drops it after', () => {
    const pack = grant({ id: 1, quantity: 4, expiresAt: new Date(2026, 11, 1) });
    const allocations = [
      { reservationId: 1, creditGrantId: 1, amount: 1 },
      { reservationId: 2, creditGrantId: 1, amount: 1 },
      { reservationId: 3, creditGrantId: 1, amount: 1, holding: false },
    ];
    const beforeStart = creditChip({
      grants: [pack],
      allocations: allocations,
      classStartByReservationId: {
        1: new Date(2026, 8, 27, 18, 0, 0),
        2: new Date(2026, 8, 27, 11, 0, 0),
        3: new Date(2026, 8, 29, 16, 0, 0),
      },
      now: now,
    });
    expect(beforeStart.reserved).toBe(1);
    expect(beforeStart.remaining).toBe(2);

    const atStart = creditChip({
      grants: [pack],
      allocations: allocations,
      classStartByReservationId: {
        1: new Date(2026, 8, 27, 12, 0, 0),
      },
      now: now,
    });
    expect(atStart.reserved).toBe(0);
    expect(atStart.remaining).toBe(2);
  });

  it('counts a free reservation until start when the caller passes reservation rows', () => {
    const summary = creditChip({
      grants: [grant({ id: 1, quantity: 4, expiresAt: new Date(2026, 11, 1) })],
      allocations: [],
      reservations: [
        { classStart: new Date(2026, 8, 29, 16, 0, 0), paused: false },
        { classStart: new Date(2026, 8, 20, 16, 0, 0), paused: false },
        { classStart: new Date(2026, 8, 29, 16, 0, 0), paused: true },
      ],
      now: now,
    });
    expect(summary.reserved).toBe(1);
    expect(summary.remaining).toBe(4);
  });

  it('floors a negative finite total at zero and ignores a future start', () => {
    const summary = creditChip({
      grants: [
        grant({ id: 1, quantity: 2, expiresAt: new Date(2026, 11, 1) }),
        grant({ id: 2, quantity: -5, expiresAt: new Date(2026, 11, 1) }),
        grant({ id: 3, quantity: 8, startsAt: new Date(2026, 11, 1), expiresAt: new Date(2027, 2, 1) }),
      ],
      allocations: [],
      classStartByReservationId: {},
      now: now,
    });
    expect(summary.remaining).toBe(0);
    expect(summary.expiringCount).toBeNull();
    expect(summary.text).toBe('0 remaining · 0 reserved');
  });
});

describe('creditChip range', () => {
  const now = new Date(2026, 8, 27, 12, 0, 0);
  const fall = { from: '2026-09-01', to: '2026-11-30' };
  const winter = { from: '2026-12-01', to: '2027-02-28' };

  function pack(id, quantity, startsAt, expiresAt) {
    return grant({
      id: id,
      quantity: quantity,
      startsAt: startsAt,
      expiresAt: expiresAt,
      originalExpiresAt: expiresAt,
    });
  }

  const fallPack = pack(1, 4, new Date(2026, 8, 1), new Date(2026, 11, 1));
  const winterPack = pack(2, 7, new Date(2026, 11, 1), new Date(2027, 2, 1));
  const reservations = [
    { occursOn: '2026-11-20', classStart: new Date(2026, 10, 20, 16), paused: false },
    { occursOn: '2026-12-10', classStart: new Date(2026, 11, 10, 16), paused: false },
  ];

  it('keeps a winter grant and reservation off the fall chip', () => {
    const summary = creditChip({
      now: now,
      from: fall.from,
      to: fall.to,
      name: 'Fall 2026',
      grants: [fallPack, winterPack],
      reservations: reservations,
    });
    expect(summary.text).toBe('Fall 2026 · 4 remaining · 1 reserved · 4 expire Nov 30');
  });

  it('keeps a fall grant, reservation, and expiration off the winter chip', () => {
    const summary = creditChip({
      now: now,
      from: winter.from,
      to: winter.to,
      name: 'Winter 2026',
      grants: [fallPack, winterPack],
      reservations: reservations,
    });
    expect(summary.text).toBe('Winter 2026 · 7 remaining · 1 reserved · 7 expire Feb 28');
  });

  it('drops only the name when the range is unnamed', () => {
    const summary = creditChip({
      now: now,
      from: winter.from,
      to: winter.to,
      grants: [winterPack],
      reservations: [],
    });
    expect(summary.text).toBe('7 remaining · 0 reserved · 7 expire Feb 28');
  });

  it('prints the name it is given and leaves the through date off an unlimited range', () => {
    const summary = creditChip({
      now: now,
      from: winter.from,
      to: winter.to,
      name: 'Winter 2026',
      grants: [grant({
        id: 3,
        quantity: null,
        startsAt: new Date(2026, 11, 1),
        expiresAt: new Date(2027, 2, 1),
      })],
      reservations: reservations,
    });
    expect(summary.text).toBe('Winter 2026 · Unlimited · 1 reserved');
    expect(summary.through).toBeNull();
  });

  it('does not let a removal in one range reduce the other', () => {
    const removal = pack(4, -3, new Date(2026, 11, 1), new Date(2027, 2, 1));
    const fallChip = creditChip({
      now: now,
      from: fall.from,
      to: fall.to,
      grants: [fallPack, removal],
      reservations: [],
    });
    const winterChip = creditChip({
      now: now,
      from: winter.from,
      to: winter.to,
      grants: [winterPack, removal],
      reservations: [],
    });
    expect(fallChip.remaining).toBe(4);
    expect(winterChip.remaining).toBe(4);
  });

  it('counts a grant with no end date and skips one that starts after the range', () => {
    const open = creditChip({
      now: now,
      from: winter.from,
      to: winter.to,
      grants: [grant({ id: 1, quantity: 3, startsAt: new Date(2026, 8, 1), expiresAt: null })],
      reservations: [],
    });
    const later = creditChip({
      now: now,
      from: fall.from,
      to: fall.to,
      grants: [winterPack],
      reservations: [],
    });
    expect(open.remaining).toBe(3);
    expect(later.remaining).toBe(0);
    expect(later.needsRegistration).toBe(true);
  });

  it('shows a grant that spans two quarters on both chips', () => {
    const spanning = pack(5, 6, new Date(2026, 10, 15), new Date(2027, 0, 15));
    const fallChip = creditChip({
      now: now,
      from: fall.from,
      to: fall.to,
      grants: [spanning],
      reservations: [],
    });
    const winterChip = creditChip({
      now: now,
      from: winter.from,
      to: winter.to,
      grants: [spanning],
      reservations: [],
    });
    expect(fallChip.remaining).toBe(6);
    expect(winterChip.remaining).toBe(6);
  });

  it('leaves out a paused reservation and a class that already started', () => {
    const summary = creditChip({
      now: now,
      from: fall.from,
      to: fall.to,
      grants: [fallPack],
      reservations: [
        { occursOn: '2026-11-20', classStart: new Date(2026, 10, 20, 16), paused: true },
        { occursOn: '2026-09-01', classStart: new Date(2026, 8, 1, 16), paused: false },
        { occursOn: '2026-11-28', classStart: new Date(2026, 10, 28, 16), paused: false },
      ],
    });
    expect(summary.reserved).toBe(1);
  });
});

describe('quarterSpan', () => {
  it('names December and the following January as the winter that starts in December', () => {
    expect(quarterSpan(new Date(2026, 11, 15))).toMatchObject({
      from: '2026-12-01',
      to: '2027-02-28',
      name: 'Winter 2026',
    });
    expect(quarterSpan(new Date(2027, 0, 15)).name).toBe('Winter 2026');
  });
});

describe('formatHistoryLine', () => {
  it('formats purchase, unlimited, staff add, staff remove, and an early end', () => {
    expect(formatHistoryLine(grant({
      quantity: 8,
      expiresAt: new Date(2026, 9, 1),
      originalExpiresAt: new Date(2026, 9, 1),
    }))).toBe('+8 · exp Sep 30');

    expect(formatHistoryLine(grant({
      quantity: null,
      expiresAt: new Date(2026, 11, 1),
      originalExpiresAt: new Date(2026, 11, 1),
    }))).toBe('Unlimited · through Nov 30');

    expect(formatHistoryLine(grant({
      quantity: 1,
      expiresAt: new Date(2026, 9, 1),
      originalExpiresAt: new Date(2026, 9, 1),
    }))).toBe('+1 · exp Sep 30');

    expect(formatHistoryLine(grant({
      quantity: -1,
      expiresAt: new Date(2026, 9, 1),
      originalExpiresAt: new Date(2026, 9, 1),
    }))).toBe('\u22121 · exp Sep 30');

    expect(formatHistoryLine(grant({
      quantity: null,
      expiresAt: new Date(2026, 8, 27, 15, 0, 0),
      originalExpiresAt: new Date(2026, 11, 1),
    }))).toBe('Unlimited · ended Sep 27');
  });

  it('shows the real last day of February, including leap day', () => {
    expect(formatHistoryLine(grant({
      quantity: null,
      expiresAt: new Date(2027, 2, 1),
      originalExpiresAt: new Date(2027, 2, 1),
    }))).toBe('Unlimited · through Feb 28');

    expect(formatHistoryLine(grant({
      quantity: null,
      expiresAt: new Date(2028, 2, 1),
      originalExpiresAt: new Date(2028, 2, 1),
    }))).toBe('Unlimited · through Feb 29');
  });
});

describe('prepareStaffCreditAction', () => {
  const today = new Date(2026, 8, 27, 15, 0, 0);

  function prepare(extra) {
    return prepareStaffCreditAction(Object.assign({
      action: 'add',
      quantity: 1,
      today: today,
      athleteId: 4,
      createdByUserId: 9,
    }, extra));
  }

  it('adds a fixed-label grant on the current quarter and asks to notify', () => {
    const prepared = prepare({ label: 'Makeup credit' });
    expect(prepared.ok).toBe(true);
    expect(prepared.notifyRequested).toBe(true);
    expect(prepared.grant).toMatchObject({
      athleteId: 4,
      classPackageId: null,
      purchaseId: null,
      source: 'staff_add',
      label: 'Credit added',
      quantity: 1,
      createdByUserId: 9,
    });
    expectLocalMidnight(prepared.grant.startsAt, 2026, 8, 1);
    expectLocalMidnight(prepared.grant.expiresAt, 2026, 11, 1);
    expect(prepared.grant.originalExpiresAt.getTime()).toBe(prepared.grant.expiresAt.getTime());
  });

  it('removes as a new negative grant and keeps an explicit window', () => {
    const startsAt = '2026-01-01T05:00:00.000Z';
    const expiresAt = '2026-04-01T04:00:00.000Z';
    const prepared = prepare({
      action: 'remove',
      quantity: 3,
      startsAt: startsAt,
      expiresAt: expiresAt,
    });
    expect(prepared.ok).toBe(true);
    expect(prepared.notifyRequested).toBe(true);
    expect(prepared.grant.source).toBe('staff_remove');
    expect(prepared.grant.label).toBe('Credit removed');
    expect(prepared.grant.quantity).toBe(-3);
    expect(prepared.grant.startsAt.toISOString()).toBe(startsAt);
    expect(prepared.grant.expiresAt.toISOString()).toBe(expiresAt);
    expect(prepared.grant.expiresAt.getMonth()).not.toBe(11);
  });

  it('rejects a bad quantity, half a window, and an unknown action', () => {
    [null, 0, -1, 1.5, '1'].forEach((quantity) => {
      const prepared = prepare({ quantity: quantity });
      expect(prepared.ok).toBe(false);
      expect(prepared.message).toMatch(/quantity/);
    });
    expect(prepare({ startsAt: new Date(2026, 8, 1) }).message).toMatch(/both be set/);
    expect(prepare({
      startsAt: new Date(2026, 11, 1),
      expiresAt: new Date(2026, 11, 1),
    }).message).toMatch(/before/);
    expect(prepare({ startsAt: 'nope', expiresAt: 'also nope' }).message).toMatch(/startsAt/);
    expect(prepare({ action: 'end' }).ok).toBe(false);
  });

  it('saves a later season from the season name', () => {
    const prepared = prepare({ season: 'winter' });
    expect(prepared.ok).toBe(true);
    expectLocalMidnight(prepared.grant.startsAt, 2026, 11, 1);
    expectLocalMidnight(prepared.grant.expiresAt, 2027, 2, 1);
    expect(prepared.grant.originalExpiresAt.getTime()).toBe(prepared.grant.expiresAt.getTime());
  });

  it('turns an inclusive custom day into the next midnight', () => {
    const prepared = prepare({ startsOn: '2026-09-10', endsOn: '2026-09-10' });
    expect(prepared.ok).toBe(true);
    expectLocalMidnight(prepared.grant.startsAt, 2026, 8, 10);
    expectLocalMidnight(prepared.grant.expiresAt, 2026, 8, 11);
  });

  it('rejects a custom range that ends before it starts', () => {
    const prepared = prepare({ startsOn: '2026-09-15', endsOn: '2026-09-10' });
    expect(prepared.ok).toBe(false);
    expect(prepared.message).toMatch(/endsOn/);
  });

  it('stores a grant with no expiration when asked', () => {
    const prepared = prepare({ expiration: 'none' });
    expect(prepared.ok).toBe(true);
    expect(prepared.grant.startsAt).toBeNull();
    expect(prepared.grant.expiresAt).toBeNull();
    expect(prepared.grant.originalExpiresAt).toBeNull();
    expect(prepared.grant.quantity).toBe(1);
  });

  it('adds an unlimited package only when unlimited is true', () => {
    const prepared = prepareStaffCreditAction({
      action: 'add',
      unlimited: true,
      today: today,
      athleteId: 4,
      createdByUserId: 9,
    });
    expect(prepared.ok).toBe(true);
    expect(prepared.grant).toMatchObject({
      source: 'staff_add',
      label: 'Unlimited',
      quantity: null,
    });
    expectLocalMidnight(prepared.grant.startsAt, 2026, 8, 1);
    expectLocalMidnight(prepared.grant.expiresAt, 2026, 11, 1);
  });

  it('does not treat a missing amount as unlimited', () => {
    const missing = prepareStaffCreditAction({
      action: 'add',
      today: today,
      athleteId: 4,
      createdByUserId: 9,
    });
    expect(missing.ok).toBe(false);
    expect(missing.message).toMatch(/quantity/);

    expect(prepare({ unlimited: true }).ok).toBe(false);
    expect(prepare({ action: 'remove', unlimited: true, quantity: undefined }).ok).toBe(false);
  });
});

describe('staffPeriods', () => {
  it('lists the current season first, then the next three', () => {
    const periods = staffPeriods(new Date(2026, 8, 27, 15, 0, 0));
    expect(periods.map((period) => period.season)).toEqual(['fall', 'winter', 'spring', 'summer']);
    expect(periods[0]).toMatchObject({
      current: true,
      label: 'End of current quarter',
      rangeText: 'Sep 1 \u2013 Nov 30',
      startsOn: '2026-09-01',
      endsOn: '2026-11-30',
    });
    expect(periods[1]).toMatchObject({
      current: false,
      label: 'Winter',
      rangeText: 'Dec 1 \u2013 Feb 28',
      startsOn: '2026-12-01',
      endsOn: '2027-02-28',
    });
    expect(periods[2].startsOn).toBe('2027-03-01');
    expect(periods[2].endsOn).toBe('2027-05-31');
    expect(periods[3].startsOn).toBe('2027-06-01');
    expect(periods[3].endsOn).toBe('2027-08-31');
  });
});

describe('prepareEndGrant', () => {
  const now = new Date(2026, 8, 27, 15, 0, 0);

  it('asks to notify only when the expiration moves', () => {
    const open = grant({
      quantity: null,
      expiresAt: new Date(2026, 11, 1),
      originalExpiresAt: new Date(2026, 11, 1),
    });
    const ended = prepareEndGrant(open, now);
    expect(ended.changed).toBe(true);
    expect(ended.notifyRequested).toBe(true);
    expect(ended.grant.expiresAt.getTime()).toBe(now.getTime());
    expect(ended.grant.originalExpiresAt.getTime()).toBe(new Date(2026, 11, 1).getTime());
    expect(open.expiresAt.getTime()).toBe(new Date(2026, 11, 1).getTime());

    const again = prepareEndGrant(ended.grant, now);
    expect(again.changed).toBe(false);
    expect(again.notifyRequested).toBe(false);
    expect(again.grant).toBe(ended.grant);
  });
});

describe('presentStaffCredits', () => {
  const now = new Date(2026, 8, 27, 15, 0, 0);
  const quarter = {
    startsAt: new Date(2026, 8, 1),
    expiresAt: new Date(2026, 11, 1),
    originalExpiresAt: new Date(2026, 11, 1),
  };

  it('lists every grant oldest first, including a removal and unlimited', () => {
    const pack = grant(Object.assign({
      id: 2,
      source: 'website_purchase',
      label: '8 Classes',
      quantity: 8,
    }, quarter));
    const unlimited = grant(Object.assign({
      id: 3,
      source: 'website_purchase',
      label: 'Unlimited',
      quantity: null,
    }, quarter));
    const removal = grant(Object.assign({
      id: 4,
      source: 'staff_remove',
      label: 'Credit removed',
      quantity: -1,
    }, quarter));
    const presented = presentStaffCredits({
      grants: [unlimited, removal, pack],
      allocations: [
        { reservationId: 9, creditGrantId: 2, amount: 1, holding: true },
        { reservationId: 10, creditGrantId: 2, amount: 5, holding: false },
      ],
      now: now,
    });

    expect(presented.grants.map((row) => row.id)).toEqual([2, 3, 4]);
    expect(presented.grants[0]).toMatchObject({
      balance: 7,
      historyLine: '+8 · exp Nov 30',
      canEnd: true,
    });
    expect(presented.grants[1]).toMatchObject({
      quantity: null,
      balance: null,
      historyLine: 'Unlimited · through Nov 30',
      canEnd: true,
    });
    expect(presented.grants[2]).toMatchObject({
      source: 'staff_remove',
      label: 'Credit removed',
      quantity: -1,
      balance: -1,
      historyLine: '\u22121 · exp Nov 30',
      canEnd: false,
    });
    expect(presented.summary).toMatchObject({
      unlimited: true,
      remaining: null,
      reserved: 0,
      expiringCount: null,
      expiringOn: null,
      summaryText: 'Unlimited · 0 reserved · through Nov 30',
    });
    expectLocalMidnight(presented.summary.through, 2026, 10, 30);
  });

  it('drops the remaining total by a negative grant and refuses to end one already closed', () => {
    const pack = grant(Object.assign({
      id: 1,
      source: 'website_purchase',
      label: '8 Classes',
      quantity: 8,
    }, quarter));
    const removal = grant(Object.assign({
      id: 2,
      source: 'staff_remove',
      label: 'Credit removed',
      quantity: -1,
    }, quarter));
    const closed = grant({
      id: 3,
      source: 'website_purchase',
      label: 'Unlimited',
      quantity: null,
      startsAt: new Date(2026, 8, 1),
      expiresAt: new Date(2026, 8, 1, 15, 0, 0),
      originalExpiresAt: new Date(2026, 11, 1),
    });
    const presented = presentStaffCredits({
      grants: [closed, removal, pack],
      allocations: [],
      now: now,
    });

    expect(presented.summary).toMatchObject({
      unlimited: false,
      remaining: 7,
      reserved: 0,
      expiringCount: 8,
      summaryText: '7 remaining · 0 reserved · 8 expire Nov 30',
    });
    expectLocalMidnight(presented.summary.expiringOn, 2026, 10, 30);
    expect(presented.grants[2].canEnd).toBe(false);
    expect(presented.grants[2].historyLine).toBe('Unlimited · ended Sep 1');
  });

  it('counts a future reservation and skips a paused or started class', () => {
    const pack = grant(Object.assign({
      id: 1,
      source: 'website_purchase',
      label: '8 Classes',
      quantity: 8,
    }, quarter));
    const future = presentStaffCredits({
      grants: [pack],
      allocations: [{ reservationId: 9, creditGrantId: 1, amount: 1, holding: true }],
      reservations: [{ classStart: new Date(2026, 8, 29, 18, 0, 0), paused: false }],
      now: now,
    });
    expect(future.summary.reserved).toBe(1);
    expect(future.summary.summaryText).toBe('7 remaining · 1 reserved · 7 expire Nov 30');

    const paused = presentStaffCredits({
      grants: [pack],
      allocations: [],
      reservations: [{ classStart: new Date(2026, 8, 29, 18, 0, 0), paused: true }],
      now: now,
    });
    expect(paused.summary.reserved).toBe(0);

    const started = presentStaffCredits({
      grants: [pack],
      allocations: [],
      reservations: [{ classStart: new Date(2026, 8, 27, 14, 0, 0), paused: false }],
      now: now,
    });
    expect(started.summary.reserved).toBe(0);
  });
});

describe('heldTotal', () => {
  it('adds the credits still held and skips paused holds', () => {
    expect(heldTotal([
      { amount: 1, holding: true },
      { amount: '2', holding: 1 },
      { amount: 1, holding: false },
      { amount: 1, holding: 0 },
    ])).toBe(3);
  });

  it('is 0 with no allocations', () => {
    expect(heldTotal([])).toBe(0);
    expect(heldTotal(null)).toBe(0);
  });
});
