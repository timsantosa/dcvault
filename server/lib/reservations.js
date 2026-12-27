'use strict';

// Reservation rules. Callers load rows and write them. Dates on a class are
// YYYY-MM-DD. classStart and now are Date instants.

const { expandClassOccurrences } = require('./classSchedule');
const { day } = require('./dates');
const { allocateForReservation } = require('./creditInventory');
const { eligibilityReason } = require('./eligibility');
const { hasPermission } = require('./permissions');
const { validatePoleBrand } = require('../utils/poleBrandValidation');

const NOTE_LIMIT = 500;
const POLE_LIMIT = 5;

// Whether this member may take the spot. Input: session (the expanded class on
// that date), athlete and trainingGroups (see eligibilityReason),
// alreadyReserved, spotsTaken, note, poles, and Date instants now and
// classStart. Returns { ok:false, status, message } or { ok:true, note,
// poles, creditCost, paymentStatus }. A date with requirePoleSelection needs
// at least one pole. The caller locks rows and writes them.
// Hidden classes are a 404 so they match a missing class. Already reserved is
// checked before the full-class check. creditCost is a whole number; 0 means
// the signup has no credit hold. paymentStatus is 'external' when the class
// also has a dollar price, because this path does not charge it.
function decideReserve(input) {
  const session = input.session;
  if (isOff(session.visible)) {
    return reject(404, 'Class not found.');
  }
  if (session.status === 'canceled') {
    return reject(409, 'Canceled');
  }
  if (isOff(session.isReservable)) {
    return reject(409, 'View only');
  }
  if (input.alreadyReserved) {
    return reject(409, 'Already reserved.');
  }
  const notEligible = eligibilityReason({
    session: session,
    athlete: input.athlete,
    trainingGroups: input.trainingGroups,
  });
  if (notEligible) {
    return reject(409, notEligible);
  }
  const cutoffMinutes = Number(session.reservationCutoffMinutes);
  if (input.now.getTime() >= input.classStart.getTime() - cutoffMinutes * 60 * 1000) {
    return reject(409, closedMessage('Reservations closed', cutoffMinutes));
  }
  if (Number(input.spotsTaken) >= Number(session.capacity)) {
    return reject(409, 'Class is full');
  }
  const note = readNote(input.note);
  if (!note.ok) {
    return note;
  }
  const poles = readPoles(input.poles, session.requirePoleSelection === true);
  if (!poles.ok) {
    return poles;
  }
  return Object.assign({ ok: true, note: note.value, poles: poles.value }, signupTerms(session));
}

// Whether staff with manage_classes may reserve another athlete. Input:
// session and alreadyReserved. Group, age, the reservation cutoff, and
// capacity are not applied, and a hidden class is allowed. A canceled class,
// a view-only class, and an existing signup are rejected. Returns the same
// credit cost and payment status as decideReserve. The caller inserts the
// row with walkIn false. Poles are optional here, even on a date that
// requires them: staff may skip the pole step.
function decideStaffReserve(input) {
  const session = input.session;
  if (session.status === 'canceled') {
    return reject(409, 'Canceled');
  }
  if (isOff(session.isReservable)) {
    return reject(409, 'View only');
  }
  if (input.alreadyReserved) {
    return reject(409, 'Already reserved.');
  }
  const poles = readPoles(input.poles, false);
  if (!poles.ok) {
    return poles;
  }
  return Object.assign({ ok: true, poles: poles.value }, signupTerms(session));
}

// Who may cancel this signup. user is req.user (see lib/permissions). ownsProfile
// is true when the target profile belongs to the caller. manage_classes skips
// the cutoff for any profile. Otherwise the caller must own the profile and
// have reserve_classes, and the cutoff still applies. notify is true only when
// staff cancel a profile that is not theirs: that athlete gets one message.
// Returns { ok:true, overrideCutoff, notify } or { ok:false, status, message }.
// A profile that is not theirs is a 404 from the caller, before this runs.
function cancelAccess(user, ownsProfile) {
  if (hasPermission(user, 'manage_classes')) {
    return { ok: true, overrideCutoff: true, notify: ownsProfile !== true };
  }
  if (ownsProfile === true && hasPermission(user, 'reserve_classes')) {
    return { ok: true, overrideCutoff: false, notify: false };
  }
  return reject(403, 'Forbidden: Insufficient permissions');
}

// Whether this signup may be canceled. Input: reservation (null when they have
// none), cancellationCutoffMinutes, Date instants now and classStart, and
// overrideCutoff. Returns { ok:true } or { ok:false, status, message }. After
// the cutoff the reservation stays and the credit stays spent, unless
// overrideCutoff is set. The caller deletes both only when this returns ok.
// The same cutoff applies while a class-cancel hold is paused.
function decideMemberCancel(input) {
  if (!input.reservation) {
    return reject(404, 'Reservation not found.');
  }
  if (input.overrideCutoff) {
    return { ok: true };
  }
  const cutoffMinutes = Number(input.cancellationCutoffMinutes);
  if (input.now.getTime() >= input.classStart.getTime() - cutoffMinutes * 60 * 1000) {
    return reject(409, closedMessage('Cancellation closed', cutoffMinutes));
  }
  return { ok: true };
}

// Why the note and poles on a held reservation are read-only, or null while the
// member may still change them. Uses the reservation cutoff, not the
// cancellation cutoff.
function reservationEditBlock(input) {
  const session = input.session;
  if (session.status === 'canceled') {
    return 'Canceled';
  }
  if (isOff(session.isReservable)) {
    return 'View only';
  }
  const cutoffMinutes = Number(session.reservationCutoffMinutes);
  if (input.now.getTime() >= input.classStart.getTime() - cutoffMinutes * 60 * 1000) {
    return closedMessage('Reservations closed', cutoffMinutes);
  }
  return null;
}

// Whether a member may replace the note and poles on their reservation. Input:
// reservation (null when they have none), session, note, poles, and Date
// instants now and classStart. Returns { ok:true, note, poles } or
// { ok:false, status, message }. On a date with requirePoleSelection the last
// pole cannot be removed. A reservation that never had poles still stands, so
// its note can change without adding one.
function decideReservationEdit(input) {
  if (!input.reservation) {
    return reject(404, 'Reservation not found.');
  }
  const block = reservationEditBlock(input);
  if (block) {
    return reject(409, block);
  }
  const note = readNote(input.note);
  if (!note.ok) {
    return note;
  }
  const saved = input.reservation.poles;
  const hasPoles = Array.isArray(saved) && saved.length > 0;
  const poles = readPoles(input.poles, input.session.requirePoleSelection === true && hasPoles);
  if (!poles.ok) {
    return poles;
  }
  return { ok: true, note: note.value, poles: poles.value };
}

// What a class save does to existing signups. before and after are class
// graphs (series, slots, occurrences). reservationDates are the YYYY-MM-DD
// dates members are signed up for. Returns { moves, removals, pauses, resumes }.
// moves are { from, to }. The other lists are dates.
// Reservations point at a series and a date, not a classOccurrences row,
// because those rows are deleted and recreated on every save. A repeating
// date moves only when an occurrence carries rescheduledFrom. A one-off moves
// only when startsOn changes. Dropping a weekday is a removal, not a guessed
// move. Deleting the series, or a date that no longer exists, is a removal
// (the caller returns the credit and deletes the signup). Becoming canceled
// pauses the hold on the date the class lands on. Leaving canceled resumes it.
function reservationEffects(before, after, reservationDates) {
  const dates = uniqueDates(reservationDates);
  const empty = { moves: [], removals: [], pauses: [], resumes: [] };
  if (!dates.length) {
    return empty;
  }
  if (after.series.deletedAt != null) {
    return { moves: [], removals: dates, pauses: [], resumes: [] };
  }

  const range = effectRange(before, after, dates);
  const beforeByDate = indexByDate(expanded(before, range));
  const afterByOrigin = {};
  expanded(after, range).forEach((session) => {
    afterByOrigin[originOf(after, session.occursOn)] = session;
  });

  const oneOffFrom = before.series.repeats ? null : day(before.series.startsOn);
  const oneOffTo = after.series.repeats ? null : day(after.series.startsOn);
  const oneOffMove = oneOffFrom && oneOffTo && oneOffFrom !== oneOffTo && before.series.deletedAt == null;

  const moves = [];
  const removals = [];
  const pauses = [];
  const resumes = [];

  dates.forEach((date) => {
    let fromSession;
    let toSession;
    let target;
    if (oneOffMove && date === oneOffFrom) {
      fromSession = beforeByDate[date];
      toSession = afterByOrigin[oneOffTo];
      target = oneOffTo;
      if (!toSession) {
        removals.push(date);
        return;
      }
      moves.push({ from: date, to: target });
    } else {
      fromSession = beforeByDate[date];
      if (!fromSession) {
        removals.push(date);
        return;
      }
      toSession = afterByOrigin[originOf(before, date)];
      if (!toSession) {
        removals.push(date);
        return;
      }
      target = toSession.occursOn;
      if (target !== date) {
        moves.push({ from: date, to: target });
      }
    }
    if (fromSession && fromSession.status !== 'canceled' && toSession.status === 'canceled') {
      pauses.push(target);
    }
    if (fromSession && fromSession.status === 'canceled' && toSession.status !== 'canceled') {
      resumes.push(target);
    }
  });

  return {
    moves: uniqueMoves(moves),
    removals: uniqueDates(removals),
    pauses: uniqueDates(pauses),
    resumes: uniqueDates(resumes),
  };
}

// Rebuild credit holds when a canceled class is restored. Input reservations
// are { id, athleteId, classStart, creditCost } for signups whose hold was
// paused. creditCost is the stored amount, not the class price now. grants
// are the athletes' current packages. holdingAllocations are holds already
// counting against those grants, excluding the paused rows being replaced.
// Returns { ok:true, allocations } or { ok:false } with no allocations key.
// One athlete who cannot cover fails the whole restore, so the caller rolls
// the save back. New holds are added to the in-memory list as each athlete is
// processed, oldest reservation id first, so two signups cannot spend the
// same remaining credit. A cost of 0 produces no allocation rows.
function reallocatePaused(input) {
  const created = [];
  const holding = (input.holdingAllocations || []).slice();
  const reservations = (input.reservations || []).slice().sort((a, b) => a.id - b.id);
  for (let i = 0; i < reservations.length; i += 1) {
    const reservation = reservations[i];
    const grants = (input.grants || []).filter((grant) => grant.athleteId === reservation.athleteId);
    const grantIds = {};
    grants.forEach((grant) => {
      grantIds[grant.id] = true;
    });
    const relevant = holding.filter((allocation) => grantIds[allocation.creditGrantId]);
    const result = allocateForReservation({
      grants: grants,
      allocations: relevant,
      classStart: reservation.classStart,
      creditCost: reservation.creditCost,
      reservationId: reservation.id,
    });
    if (!result.ok) {
      return { ok: false };
    }
    result.allocations.forEach((allocation) => {
      created.push(allocation);
      holding.push(allocation);
    });
  }
  return { ok: true, allocations: created };
}

// The expanded session on one YYYY-MM-DD, or null when that date is not on
// the class. Used to load the date a member is reserving, and to confirm a
// restored date still exists before charging it again.
function sessionOnDate(graph, occursOn) {
  const sessions = expandClassOccurrences({
    series: graph.series,
    slots: graph.slots || [],
    occurrences: graph.occurrences || [],
    rangeStart: occursOn,
    rangeEnd: occursOn,
  });
  for (let i = 0; i < sessions.length; i += 1) {
    if (sessions[i].occursOn === occursOn) {
      return sessions[i];
    }
  }
  return null;
}

function expanded(graph, range) {
  if (graph.series.deletedAt != null) {
    return [];
  }
  return expandClassOccurrences({
    series: graph.series,
    slots: graph.slots || [],
    occurrences: graph.occurrences || [],
    rangeStart: range.from,
    rangeEnd: range.to,
  });
}

// Window passed to the occurrence expander. Includes reservation dates, a
// one-off's startsOn, and each occurrence's occursOn and rescheduledFrom.
// A repeating series' startsOn is left out so an old series start does not
// pull every week into the comparison.
function effectRange(before, after, dates) {
  const all = dates.slice();
  [before, after].forEach((graph) => {
    if (!graph.series.repeats) {
      all.push(day(graph.series.startsOn));
    }
    (graph.occurrences || []).forEach((occurrence) => {
      all.push(day(occurrence.occursOn));
      if (occurrence.rescheduledFrom != null) {
        all.push(day(occurrence.rescheduledFrom));
      }
    });
  });
  const sorted = uniqueDates(all);
  return { from: sorted[0], to: sorted[sorted.length - 1] };
}

function indexByDate(sessions) {
  const indexed = {};
  sessions.forEach((session) => {
    indexed[session.occursOn] = session;
  });
  return indexed;
}

// The date a session came from. A moved occurrence is stored on its new
// occursOn and points back with rescheduledFrom, so a signup on the old date
// can follow the class. Deleted occurrences are ignored. An unmoved date is
// its own origin.
function originOf(graph, occursOn) {
  const occurrences = graph.occurrences || [];
  for (let i = 0; i < occurrences.length; i += 1) {
    const occurrence = occurrences[i];
    if (occurrence.deletedAt != null || occurrence.rescheduledFrom == null) {
      continue;
    }
    if (day(occurrence.occursOn) === occursOn) {
      return day(occurrence.rescheduledFrom);
    }
  }
  return occursOn;
}

function readNote(note) {
  if (note == null || note === '') {
    return { ok: true, value: null };
  }
  if (typeof note !== 'string') {
    return reject(400, 'Note must be text.');
  }
  const trimmed = note.trim();
  if (!trimmed) {
    return { ok: true, value: null };
  }
  if (trimmed.length > NOTE_LIMIT) {
    return reject(400, 'Note must be 500 characters or less.');
  }
  return { ok: true, value: trimmed };
}

// (value, required) -> { ok:true, value } or a 400. value is null or an
// ordered copy of [{ poleId?, brand, lengthInches, weight }]. Other keys are
// dropped. An empty list is null.
function readPoles(value, required) {
  if (value == null || (Array.isArray(value) && !value.length)) {
    return required ? reject(400, 'Choose at least one pole.') : { ok: true, value: null };
  }
  if (!Array.isArray(value)) {
    return reject(400, 'Poles must be a list.');
  }
  if (value.length > POLE_LIMIT) {
    return reject(400, 'Choose ' + POLE_LIMIT + ' poles or fewer.');
  }
  const poles = [];
  for (let i = 0; i < value.length; i += 1) {
    const pole = readPole(value[i]);
    if (!pole) {
      return reject(400, 'Each pole needs a brand, length, and weight.');
    }
    poles.push(pole);
  }
  return { ok: true, value: poles };
}

function readPole(pole) {
  if (!pole || typeof pole !== 'object' || Array.isArray(pole)) {
    return null;
  }
  // Same brand list as jumps: known brands in their stored case, anything else is Other.
  const brand = typeof pole.brand === 'string' ? validatePoleBrand(pole.brand.trim()) : null;
  if (!brand || !isPositive(pole.lengthInches) || !isPositive(pole.weight)) {
    return null;
  }
  const read = { brand: brand, lengthInches: pole.lengthInches, weight: pole.weight };
  if (pole.poleId != null) {
    if (!Number.isInteger(pole.poleId) || pole.poleId < 1) {
      return null;
    }
    read.poleId = pole.poleId;
  }
  return read;
}

function isPositive(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function closedMessage(prefix, minutes) {
  if (minutes === 0) {
    return prefix + ' at start';
  }
  return prefix + ' ' + durationLabel(minutes) + ' before start';
}

function durationLabel(minutes) {
  if (minutes % 60 === 0) {
    const hours = minutes / 60;
    return hours === 1 ? '1 hour' : hours + ' hours';
  }
  return minutes === 1 ? '1 minute' : minutes + ' minutes';
}

// creditCost is a whole number; 0 means the signup has no credit hold.
// paymentStatus is 'external' when the class also has a dollar price.
function signupTerms(session) {
  const dollarCost = session.dollarCost == null || session.dollarCost === ''
    ? 0
    : Number(session.dollarCost);
  return {
    creditCost: wholeCost(session.creditCost),
    paymentStatus: dollarCost > 0 ? 'external' : null,
  };
}

// Credit costs are whole numbers. A fractional value is a caller bug, so this
// throws instead of rounding it into a different cost.
function wholeCost(value) {
  const cost = Number(value);
  if (!isFinite(cost) || cost < 0 || Math.floor(cost) !== cost) {
    throw new Error('creditCost must be a whole number of 0 or more');
  }
  return cost;
}

function reject(status, message) {
  return { ok: false, status: status, message: message };
}

function isOff(value) {
  return value === false || value === 0;
}

function uniqueDates(values) {
  const seen = {};
  const dates = [];
  (values || []).forEach((value) => {
    const date = day(value);
    if (!date || seen[date]) {
      return;
    }
    seen[date] = true;
    dates.push(date);
  });
  dates.sort();
  return dates;
}

function uniqueMoves(moves) {
  const seen = {};
  const unique = [];
  moves.forEach((move) => {
    const key = move.from + '|' + move.to;
    if (seen[key]) {
      return;
    }
    seen[key] = true;
    unique.push(move);
  });
  return unique;
}

module.exports = {
  decideReserve,
  decideStaffReserve,
  readPoles,
  cancelAccess,
  decideMemberCancel,
  reservationEditBlock,
  decideReservationEdit,
  reservationEffects,
  reallocatePaused,
  sessionOnDate,
};
