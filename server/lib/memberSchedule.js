'use strict';

// Read-only member schedule. Callers load sessions and grants. Dates on a class
// are wall-clock America/New_York. Grants are Date instants. No database.

const { isoDay, day } = require('./dates');
const { creditChip, quarterSpan, grantBalance } = require('./creditInventory');
const { eligibilityReason } = require('./eligibility');
const { reservationEditBlock } = require('./reservations');

const TIME_ZONE = 'America/New_York';
const DAYS_BEHIND = 14;
const DAYS_AHEAD = 77;
const NOT_ELIGIBLE = 'Not eligible';

function memberScheduleRange(now) {
  const today = nyDateString(now);
  return {
    today: today,
    from: addIsoDays(today, -DAYS_BEHIND),
    to: addIsoDays(today, DAYS_AHEAD),
  };
}

function classStartInstant(occursOn, startTime) {
  const date = occursOn.split('-').map(Number);
  const clock = String(startTime || '00:00:00').split(':');
  const utcGuess = Date.UTC(date[0], date[1] - 1, date[2], Number(clock[0]), Number(clock[1]), Number(clock[2] || 0));
  const offset = zoneOffsetMs(utcGuess);
  let instant = utcGuess - offset;
  const offsetAtInstant = zoneOffsetMs(instant);
  if (offsetAtInstant !== offset) {
    instant = utcGuess - offsetAtInstant;
  }
  return new Date(instant);
}

function presentMemberSchedule(input) {
  const now = input.now;
  const grants = input.grants || [];
  const allocations = input.allocations || [];
  const chipInput = {
    now: now,
    grants: grants,
    allocations: allocations,
    reservations: input.chipReservations,
  };
  const today = quarterSpan(now);
  const todayChip = creditChip(Object.assign({}, chipInput, {
    from: today.from,
    to: today.to,
    name: today.name,
  }));
  const signups = {};
  (input.signups || []).forEach((signup) => {
    signups[signup.seriesId + '|' + signup.occursOn] = signup;
  });
  const sessions = (input.sessions || [])
    .filter((session) => input.includeHidden || !isOff(session.visible))
    .map((session) => {
      // No athlete means the caller already checked eligibility (reserve's credit message).
      const notEligible = input.athlete
        ? eligibilityReason({ session: session, athlete: input.athlete, trainingGroups: input.trainingGroups })
        : null;
      return presentSession(session, grants, now, allocations, signups[session.seriesId + '|' + session.occursOn], notEligible);
    })
    .sort(compareSessions);

  return {
    today: nyDateString(now),
    chipText: todayChip.text,
    needsRegistration: todayChip.needsRegistration,
    chips: quarterChips(input.from, input.to, chipInput),
    sessions: sessions,
  };
}

function quarterChips(from, to, chipInput) {
  if (from == null || to == null) {
    return [];
  }
  return quartersOverlapping(from, to).map((span) => {
    const chip = creditChip(Object.assign({}, chipInput, {
      from: span.from,
      to: span.to,
      name: span.name,
    }));
    return {
      from: span.from,
      to: span.to,
      text: chip.text,
      needsRegistration: chip.needsRegistration,
    };
  });
}

function quartersOverlapping(from, to) {
  const spans = [];
  let cursor = isoDay(from);
  const end = isoDay(to);
  while (cursor <= end) {
    const span = quarterSpan(cursor);
    spans.push(span);
    const next = isoDay(span.to);
    next.setDate(next.getDate() + 1);
    if (next <= cursor) {
      break;
    }
    cursor = next;
  }
  return spans;
}

function presentSession(session, grants, now, allocations, signup, notEligible) {
  const creditCost = numericCost(session.creditCost);
  const spotsTaken = signup ? Number(signup.spotsTaken) : 0;
  const reserved = signup ? signup.reserved === true : false;
  const block = blockReason(session, grants, now, allocations, spotsTaken, reserved, notEligible);
  return {
    seriesId: session.seriesId,
    occursOn: session.occursOn,
    startTime: session.startTime,
    endTime: session.endTime,
    title: session.title,
    quarterName: quarterSpan(isoDay(session.occursOn)).name,
    description: session.description == null ? null : session.description,
    location: session.location == null ? null : session.location,
    locationAddress: session.locationAddress == null ? null : session.locationAddress,
    note: session.note == null ? null : session.note,
    reservationNote: reservationNote(reserved, signup),
    requirePoleSelection: session.requirePoleSelection === true,
    reservationPoles: reserved && signup && Array.isArray(signup.poles) && signup.poles.length ? signup.poles : null,
    color: session.color == null || session.color === '' ? null : session.color,
    capacity: Number(session.capacity),
    spotsTaken: spotsTaken,
    status: session.status,
    isReservable: !isOff(session.isReservable),
    creditCost: creditCost,
    dollarCost: session.dollarCost == null || session.dollarCost === '' ? null : Number(session.dollarCost),
    reservationCutoffMinutes: Number(session.reservationCutoffMinutes),
    cancellationCutoffMinutes: Number(session.cancellationCutoffMinutes),
    blockReason: block,
    eligibilityReason: block === NOT_ELIGIBLE ? notEligible : null,
    cancellationNote: cancellationNote(session, reserved),
    cancellationBlock: cancellationBlock(session, now, reserved),
    canEditReservation: reserved && reservationEditBlock({
      session: session,
      classStart: classStartInstant(session.occursOn, session.startTime),
      now: now,
    }) === null,
    reserved: reserved,
    attendance: attendanceMark(session, signup, nyDateString(now)),
    hidden: isOff(session.visible),
  };
}

// This athlete's reservation note, or null. A blank note and a class they have
// not reserved add no line. The class note stays on session.note.
function reservationNote(reserved, signup) {
  if (!reserved || !signup || signup.note == null) {
    return null;
  }
  const trimmed = String(signup.note).trim();
  return trimmed === '' ? null : trimmed;
}

// 'attended' when checked in. 'missed' when reserved, not checked in, the day has
// passed, and the class was not canceled. Otherwise null.
function attendanceMark(session, signup, today) {
  if (!signup || signup.reserved !== true) {
    return null;
  }
  if (signup.checkedIn === true) {
    return 'attended';
  }
  if (session.status === 'canceled' || session.occursOn >= today) {
    return null;
  }
  return 'missed';
}

function blockReason(session, grants, now, allocations, spotsTaken, reserved, notEligible) {
  if (session.status === 'canceled') {
    return 'Canceled';
  }
  if (isOff(session.isReservable)) {
    return 'View only';
  }
  if (reserved) {
    return null;
  }
  if (notEligible) {
    return NOT_ELIGIBLE;
  }
  const cutoffMs = Number(session.reservationCutoffMinutes) * 60 * 1000;
  const start = classStartInstant(session.occursOn, session.startTime);
  if (now.getTime() >= start.getTime() - cutoffMs) {
    return closedReason(Number(session.reservationCutoffMinutes));
  }
  if (!reserved && spotsTaken >= Number(session.capacity)) {
    return 'Class is full';
  }
  return creditShortfallReason(session, grants, now, allocations);
}

// Why this athlete cannot cover the class. Null when the class is free or a
// grant covers it. Ignores the cutoff, capacity, and whether the class is
// hidden, so a staff reserve can say this after those checks have been skipped.
function creditShortfallReason(session, grants, now, allocations) {
  const creditCost = numericCost(session.creditCost);
  if (creditCost === 0) {
    return null;
  }
  const start = classStartInstant(session.occursOn, session.startTime);
  if (canAfford(creditCost, grants, start, allocations)) {
    return null;
  }
  const futureStart = soonestFutureStart(grants, start, allocations);
  if (futureStart) {
    return 'Credits start ' + nyMonthDay(futureStart);
  }
  if (creditsCoverNow(grants, now, allocations)) {
    return 'Credits expire before this class';
  }
  return 'Register to reserve';
}

function cancellationNote(session, reserved) {
  if (session.status === 'canceled' || isOff(session.isReservable)) {
    return null;
  }
  if (!reserved) {
    const minutes = Number(session.reservationCutoffMinutes);
    if (minutes === 0) {
      return 'Can reserve until start';
    }
    return 'Can reserve up to ' + durationLabel(minutes) + ' before start';
  }
  const minutes = Number(session.cancellationCutoffMinutes);
  if (minutes === 0) {
    return 'Cancel before start to keep your credit';
  }
  return 'Cancel up to ' + durationLabel(minutes) + ' before start to keep your credit';
}

function cancellationBlock(session, now, reserved) {
  if (!reserved || session.status === 'canceled' || isOff(session.isReservable)) {
    return null;
  }
  const start = classStartInstant(session.occursOn, session.startTime);
  const minutes = Number(session.cancellationCutoffMinutes);
  if (now.getTime() >= start.getTime() - minutes * 60 * 1000) {
    return minutes === 0
      ? 'Cancellation closed at start'
      : 'Cancellation closed ' + durationLabel(minutes) + ' before start';
  }
  return null;
}

function closedReason(minutes) {
  if (minutes === 0) {
    return 'Reservations closed at start';
  }
  return 'Reservations closed ' + durationLabel(minutes) + ' before start';
}

function durationLabel(minutes) {
  if (minutes % 60 === 0) {
    const hours = minutes / 60;
    return hours === 1 ? '1 hour' : hours + ' hours';
  }
  return minutes === 1 ? '1 minute' : minutes + ' minutes';
}

function canAfford(creditCost, grants, classStart, allocations) {
  const pool = coveredPool(grants, classStart, allocations);
  if (pool.finite >= creditCost) {
    return true;
  }
  return pool.unlimited;
}

function creditsCoverNow(grants, now, allocations) {
  const pool = coveredPool(grants, now, allocations);
  return pool.unlimited || pool.finite > 0;
}

function coveredPool(grants, instant, allocations) {
  let finite = 0;
  let unlimited = false;
  grants.forEach((grant) => {
    if (!covers(grant, instant)) {
      return;
    }
    if (grant.quantity == null) {
      unlimited = true;
      return;
    }
    finite += grantBalance(grant, allocations);
  });
  return { finite: finite, unlimited: unlimited };
}

function soonestFutureStart(grants, classStart, allocations) {
  let soonest = null;
  grants.forEach((grant) => {
    if (grant.startsAt == null || grant.startsAt <= classStart) {
      return;
    }
    if (grant.expiresAt != null && grant.startsAt >= grant.expiresAt) {
      return;
    }
    if (grant.quantity != null && grantBalance(grant, allocations) <= 0) {
      return;
    }
    if (soonest == null || grant.startsAt < soonest) {
      soonest = grant.startsAt;
    }
  });
  return soonest;
}

function covers(grant, instant) {
  if (grant.startsAt != null && instant < grant.startsAt) {
    return false;
  }
  if (grant.expiresAt != null && instant >= grant.expiresAt) {
    return false;
  }
  return true;
}

function numericCost(value) {
  const cost = Number(value);
  if (!Number.isFinite(cost) || cost < 0) {
    return 0;
  }
  return cost;
}

function isOff(value) {
  return value === false || value === 0;
}

function compareSessions(a, b) {
  if (a.occursOn !== b.occursOn) {
    return a.occursOn < b.occursOn ? -1 : 1;
  }
  if (a.startTime !== b.startTime) {
    return a.startTime < b.startTime ? -1 : 1;
  }
  return a.seriesId - b.seriesId;
}

function nyDateString(date) {
  const parts = zonedParts(date, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return parts.year + '-' + parts.month + '-' + parts.day;
}

function nyMonthDay(date) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: TIME_ZONE,
    month: 'short',
    day: 'numeric',
  }).format(date);
}

function zonedParts(date, options) {
  const parts = {};
  new Intl.DateTimeFormat('en-US', Object.assign({ timeZone: TIME_ZONE }, options))
    .formatToParts(date)
    .forEach((part) => {
      if (part.type !== 'literal') {
        parts[part.type] = part.value;
      }
    });
  return parts;
}

function zoneOffsetMs(utcMs) {
  const parts = zonedParts(new Date(utcMs), {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  let hour = Number(parts.hour);
  if (hour === 24) {
    hour = 0;
  }
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    hour,
    Number(parts.minute),
    Number(parts.second)
  );
  return asUtc - utcMs;
}

function addIsoDays(iso, days) {
  const date = iso.split('-').map(Number);
  const utc = new Date(Date.UTC(date[0], date[1] - 1, date[2]));
  utc.setUTCDate(utc.getUTCDate() + days);
  const month = utc.getUTCMonth() + 1;
  const day = utc.getUTCDate();
  return utc.getUTCFullYear() + '-' + (month < 10 ? '0' : '') + month + '-' + (day < 10 ? '0' : '') + day;
}

// (reservation rows, profileId) -> [{ seriesId, occursOn, spotsTaken, reserved, checkedIn, note, poles }].
// note and poles are this profile's. Other athletes' notes and poles stay off the schedule.
function signupCounts(rows, profileId) {
  const grouped = {};
  rows.forEach((row) => {
    const occursOn = day(row.occursOn);
    const key = row.classSeriesId + '|' + occursOn;
    if (!grouped[key]) {
      grouped[key] = {
        seriesId: row.classSeriesId,
        occursOn: occursOn,
        spotsTaken: 0,
        reserved: false,
        checkedIn: false,
        note: null,
        poles: null,
      };
    }
    grouped[key].spotsTaken += 1;
    if (row.athleteProfileId === profileId) {
      grouped[key].reserved = true;
      grouped[key].checkedIn = row.checkedInAt != null;
      grouped[key].note = row.note == null ? null : row.note;
      grouped[key].poles = row.poles == null ? null : row.poles;
    }
  });
  return Object.keys(grouped).map((key) => grouped[key]);
}

module.exports = {
  memberScheduleRange,
  classStartInstant,
  presentMemberSchedule,
  creditShortfallReason,
  attendanceMark,
  signupCounts,
  nyDateString,
};
