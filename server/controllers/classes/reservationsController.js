'use strict';

const { allocateForReservation, heldTotal } = require('../../lib/creditInventory');
const { creditShortfallReason, classStartInstant } = require('../../lib/memberSchedule');
const { callerId } = require('../../lib/ids');
const { hasPermission, ownsAthleteProfile } = require('../../lib/permissions');
const { staffCancelNotice, coachReserveNotice } = require('../../lib/classNotices');
const { postAthleteNotice } = require('../../utils/messagesUtils');
const {
  decideReserve,
  decideStaffReserve,
  cancelAccess,
  decideMemberCancel,
  decideReservationEdit,
  sessionOnDate,
} = require('../../lib/reservations');
const { loadClassGraph, sendClassNotices } = require('./classesController');
const { loadEligibilityInput } = require('../../lib/athleteTrainingGroups');

async function reserveClass(req, res, db) {
  try {
    const parsed = readTarget(req.body, true);
    if (!parsed.ok) {
      return res.status(400).json({ ok: false, message: parsed.message });
    }
    const userId = callerId(req);
    if (!userId) {
      return res.status(401).json({ ok: false, message: 'Unauthorized' });
    }
    const profile = await db.tables.AthleteProfiles.findOne({
      where: { id: parsed.athleteProfileId, userId: userId },
    });
    if (!profile) {
      return res.status(404).json({ ok: false, message: 'Athlete profile not found.' });
    }

    const eligibility = await loadEligibilityInput(db, profile);
    const { reservation: created, session } = await db.tables.schema.transaction(async (transaction) => {
      const session = await lockedSession(db, parsed.seriesId, parsed.occursOn, transaction);
      const existing = await db.tables.ClassReservations.findAll({
        where: { classSeriesId: parsed.seriesId, occursOn: parsed.occursOn },
        transaction: transaction,
        lock: transaction.LOCK.UPDATE,
      });
      const decision = decideReserve({
        now: new Date(),
        classStart: classStartInstant(session.occursOn, session.startTime),
        session: session,
        athlete: eligibility.athlete,
        trainingGroups: eligibility.trainingGroups,
        spotsTaken: existing.length,
        alreadyReserved: existing.some((row) => row.athleteProfileId === profile.id),
        note: parsed.note,
        poles: parsed.poles,
      });
      if (!decision.ok) {
        throw coded(decision.status, decision.message);
      }

      let allocated = [];
      if (decision.creditCost > 0) {
        allocated = await takeCredits(db, profile, session, decision.creditCost, transaction);
      }

      const reservation = await db.tables.ClassReservations.create({
        athleteProfileId: profile.id,
        classSeriesId: parsed.seriesId,
        occursOn: parsed.occursOn,
        note: decision.note,
        poles: decision.poles,
        paymentStatus: decision.paymentStatus,
      }, { transaction: transaction });

      for (let i = 0; i < allocated.length; i += 1) {
        await db.tables.CreditAllocations.create({
          reservationId: reservation.id,
          creditGrantId: allocated[i].creditGrantId,
          amount: allocated[i].amount,
          holding: true,
        }, { transaction: transaction });
      }

      const json = {
        id: reservation.id,
        athleteProfileId: reservation.athleteProfileId,
        seriesId: reservation.classSeriesId,
        occursOn: parsed.occursOn,
        note: reservation.note,
        poles: reservation.poles,
        paymentStatus: reservation.paymentStatus,
      };
      return { session: session, reservation: json };
    });

    res.status(201).json({ ok: true, reservation: created });
    await sendCoachReserveNotices(db, req.user, profile, session);
  } catch (error) {
    sendError(res, error, 'Error in reserveClass:');
  }
}

async function reserveForAthlete(req, res, db) {
  try {
    const parsed = readTarget(req.body, false);
    if (!parsed.ok) {
      return res.status(400).json({ ok: false, message: parsed.message });
    }
    const userId = callerId(req);
    if (!userId) {
      return res.status(401).json({ ok: false, message: 'Unauthorized' });
    }
    const profile = await db.tables.AthleteProfiles.findOne({
      where: { id: parsed.athleteProfileId },
    });
    if (!profile) {
      return res.status(404).json({ ok: false, message: 'Athlete profile not found.' });
    }

    const { reservation: created, session } = await db.tables.schema.transaction(async (transaction) => {
      const session = await lockedSession(db, parsed.seriesId, parsed.occursOn, transaction);
      const existing = await db.tables.ClassReservations.findAll({
        where: { classSeriesId: parsed.seriesId, occursOn: parsed.occursOn },
        transaction: transaction,
        lock: transaction.LOCK.UPDATE,
      });
      const decision = decideStaffReserve({
        session: session,
        alreadyReserved: existing.some((row) => row.athleteProfileId === profile.id),
        poles: parsed.poles,
      });
      if (!decision.ok) {
        throw coded(decision.status, decision.message);
      }

      let allocated = [];
      if (decision.creditCost > 0) {
        allocated = await takeCredits(db, profile, session, decision.creditCost, transaction);
      }

      const reservation = await db.tables.ClassReservations.create({
        athleteProfileId: profile.id,
        classSeriesId: parsed.seriesId,
        occursOn: parsed.occursOn,
        note: null,
        poles: decision.poles,
        paymentStatus: decision.paymentStatus,
        walkIn: false,
      }, { transaction: transaction });

      for (let i = 0; i < allocated.length; i += 1) {
        await db.tables.CreditAllocations.create({
          reservationId: reservation.id,
          creditGrantId: allocated[i].creditGrantId,
          amount: allocated[i].amount,
          holding: true,
        }, { transaction: transaction });
      }

      const json = {
        id: reservation.id,
        athleteProfileId: reservation.athleteProfileId,
        seriesId: reservation.classSeriesId,
        occursOn: parsed.occursOn,
        note: reservation.note,
        poles: reservation.poles,
        paymentStatus: reservation.paymentStatus,
        walkIn: false,
      };
      return { session: session, reservation: json };
    });

    res.status(201).json({ ok: true, reservation: created });
    await sendCoachReserveNotices(db, req.user, profile, session);
  } catch (error) {
    sendError(res, error, 'Error in reserveForAthlete:');
  }
}

// Replaces the note and poles on the caller's own reservation. The credit hold,
// payment status, and spot do not change.
async function updateReservation(req, res, db) {
  try {
    const parsed = readTarget(req.body, true);
    if (!parsed.ok) {
      return res.status(400).json({ ok: false, message: parsed.message });
    }
    const userId = callerId(req);
    if (!userId) {
      return res.status(401).json({ ok: false, message: 'Unauthorized' });
    }
    const profile = await db.tables.AthleteProfiles.findOne({
      where: { id: parsed.athleteProfileId, userId: userId },
    });
    if (!profile) {
      return res.status(404).json({ ok: false, message: 'Athlete profile not found.' });
    }

    await db.tables.schema.transaction(async (transaction) => {
      const session = await lockedSession(db, parsed.seriesId, parsed.occursOn, transaction);
      const reservation = await db.tables.ClassReservations.findOne({
        where: {
          athleteProfileId: profile.id,
          classSeriesId: parsed.seriesId,
          occursOn: parsed.occursOn,
        },
        transaction: transaction,
        lock: transaction.LOCK.UPDATE,
      });
      const decision = decideReservationEdit({
        now: new Date(),
        classStart: classStartInstant(session.occursOn, session.startTime),
        session: session,
        reservation: reservation,
        note: parsed.note,
        poles: parsed.poles,
      });
      if (!decision.ok) {
        throw coded(decision.status, decision.message);
      }
      await reservation.update(
        { note: decision.note, poles: decision.poles },
        { transaction: transaction }
      );
    });

    res.json({ ok: true });
  } catch (error) {
    sendError(res, error, 'Error in updateReservation:');
  }
}

async function cancelReservation(req, res, db) {
  try {
    const parsed = readTarget(req.body, false);
    if (!parsed.ok) {
      return res.status(400).json({ ok: false, message: parsed.message });
    }
    const userId = callerId(req);
    if (!userId) {
      return res.status(401).json({ ok: false, message: 'Unauthorized' });
    }
    const staff = hasPermission(req.user, 'manage_classes');
    const where = { id: parsed.athleteProfileId };
    if (!staff) {
      where.userId = userId;
    }
    const profile = await db.tables.AthleteProfiles.findOne({ where: where });
    if (!profile) {
      return res.status(404).json({ ok: false, message: 'Athlete profile not found.' });
    }
    const access = cancelAccess(req.user, Number(profile.userId) === userId);
    if (!access.ok) {
      return res.status(access.status).json({ ok: false, message: access.message });
    }
    const senderId = parseInt(req.body && req.body.senderAthleteProfileId, 10);
    if (access.notify && !ownsAthleteProfile(req.user, senderId)) {
      return res.status(400).json({ ok: false, message: 'senderAthleteProfileId is required' });
    }

    const canceled = await db.tables.schema.transaction(async (transaction) => {
      const session = await lockedSession(db, parsed.seriesId, parsed.occursOn, transaction);
      const reservation = await db.tables.ClassReservations.findOne({
        where: {
          athleteProfileId: profile.id,
          classSeriesId: parsed.seriesId,
          occursOn: parsed.occursOn,
        },
        transaction: transaction,
        lock: transaction.LOCK.UPDATE,
      });
      const decision = decideMemberCancel({
        now: new Date(),
        classStart: classStartInstant(session.occursOn, session.startTime),
        cancellationCutoffMinutes: session.cancellationCutoffMinutes,
        reservation: reservation,
        overrideCutoff: access.overrideCutoff,
      });
      if (!decision.ok) {
        throw coded(decision.status, decision.message);
      }
      const allocations = await db.tables.CreditAllocations.findAll({
        where: { reservationId: reservation.id },
        transaction: transaction,
      });
      await db.tables.CreditAllocations.destroy({
        where: { reservationId: reservation.id },
        transaction: transaction,
      });
      await reservation.destroy({ transaction: transaction });
      return { session: session, returned: heldTotal(allocations) };
    });

    let notified = 0;
    if (access.notify) {
      notified = await sendStaffCancelNotice(db, profile.id, senderId, parsed.seriesId, canceled);
    }
    res.json({ ok: true, notified: notified });
  } catch (error) {
    sendError(res, error, 'Error in cancelReservation:');
  }
}

// A failed send does not undo the cancel. Returns 1 when the message was saved.
async function sendStaffCancelNotice(db, athleteProfileId, senderId, seriesId, canceled) {
  const notice = staffCancelNotice({
    title: canceled.session.title,
    seriesId: seriesId,
    occursOn: canceled.session.occursOn,
    startTime: canceled.session.startTime,
    returned: canceled.returned,
  });
  try {
    await postAthleteNotice(db, {
      athleteProfileId: athleteProfileId,
      senderId: senderId,
      summary: notice.summary,
      body: notice.body,
    });
    return 1;
  } catch (error) {
    console.error('Error sending staff cancel notice:', error);
    return 0;
  }
}

// When the class asks for it, each coach on that date gets one message in their
// Notifications conversation, sent as the athlete who was reserved. Runs after the
// 201, so it never throws. Coaches who reserved, for themselves or for someone
// else, are not told about their own reserve.
async function sendCoachReserveNotices(db, user, profile, session) {
  try {
    const notice = coachReserveNotice({
      notify: session.notifyCoachOnReserve,
      coachIds: (session.coachIds || []).filter((id) => !ownsAthleteProfile(user, id)),
      reservedProfileId: profile.id,
      athleteName: [profile.firstName, profile.lastName].filter(Boolean).join(' '),
      title: session.title,
      seriesId: session.seriesId,
      occursOn: session.occursOn,
      startTime: session.startTime,
    });
    if (!notice) {
      return;
    }
    const notices = notice.coachIds.map((coachId) => ({
      athleteProfileId: coachId,
      summary: notice.summary,
      body: notice.body,
    }));
    await sendClassNotices(db, notices, profile.id);
  } catch (error) {
    console.error('Error sending coach reserve notices:', error);
  }
}

// Lock the series. (seriesId, occursOn 'YYYY-MM-DD') -> session, or throws 404.
async function lockedSession(db, seriesId, occursOn, transaction) {
  const locked = await db.tables.ClassSeries.findByPk(seriesId, {
    transaction: transaction,
    lock: transaction.LOCK.UPDATE,
  });
  if (!locked || locked.deletedAt) {
    throw coded(404, 'Class not found.');
  }
  const graph = await loadClassGraph(db, seriesId, transaction);
  const session = graph && sessionOnDate(graph, occursOn);
  if (!session) {
    throw coded(404, 'Class not found.');
  }
  return session;
}

// Lock grants and allocate. (profile, session, creditCost) -> [{ reservationId, creditGrantId, amount }], or throws.
async function takeCredits(db, profile, session, creditCost, transaction) {
  if (!profile.athleteId) {
    throw coded(409, 'Register to reserve');
  }
  const grantRows = await db.tables.CreditGrants.findAll({
    where: { athleteId: profile.athleteId },
    transaction: transaction,
    lock: transaction.LOCK.UPDATE,
  });
  const grantIds = grantRows.map((row) => row.id);
  const allocationRows = grantIds.length
    ? await db.tables.CreditAllocations.findAll({
      where: { creditGrantId: grantIds },
      transaction: transaction,
    })
    : [];
  const grants = grantRows.map(toGrant);
  const allocations = allocationRows.filter(isHolding).map(toAllocation);
  const classStart = classStartInstant(session.occursOn, session.startTime);
  const allocated = allocateForReservation({
    grants: grants,
    allocations: allocations,
    classStart: classStart,
    creditCost: creditCost,
    reservationId: 0,
  });
  if (!allocated.ok) {
    throw coded(409, creditMessage(session, grants, allocations));
  }
  return allocated.allocations;
}

// (session, grants, allocations) -> block-reason string.
function creditMessage(session, grants, allocations) {
  return creditShortfallReason(session, grants, new Date(), allocations) || 'Register to reserve';
}

// (body, withNote) -> { ok, athleteProfileId, seriesId, occursOn, note, poles } or { ok: false, message }.
function readTarget(body, withNote) {
  if (!body || typeof body !== 'object') {
    return { ok: false, message: 'athleteProfileId is required' };
  }
  const athleteProfileId = parseInt(body.athleteProfileId, 10);
  const seriesId = parseInt(body.seriesId, 10);
  const occursOn = typeof body.occursOn === 'string' ? body.occursOn.slice(0, 10) : '';
  if (!Number.isInteger(athleteProfileId) || athleteProfileId < 1) {
    return { ok: false, message: 'athleteProfileId is required' };
  }
  if (!Number.isInteger(seriesId) || seriesId < 1) {
    return { ok: false, message: 'seriesId is required' };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(occursOn)) {
    return { ok: false, message: 'occursOn is required' };
  }
  return {
    ok: true,
    athleteProfileId: athleteProfileId,
    seriesId: seriesId,
    occursOn: occursOn,
    note: withNote ? body.note : null,
    poles: body.poles,
  };
}

// Grant row -> { id, athleteId, quantity, startsAt, expiresAt }.
function toGrant(row) {
  return {
    id: row.id,
    athleteId: row.athleteId,
    quantity: row.quantity == null ? null : Number(row.quantity),
    startsAt: row.startsAt == null ? null : new Date(row.startsAt),
    expiresAt: row.expiresAt == null ? null : new Date(row.expiresAt),
  };
}

// Allocation row -> { reservationId, creditGrantId, amount, holding }.
function toAllocation(row) {
  return {
    reservationId: row.reservationId,
    creditGrantId: row.creditGrantId,
    amount: Number(row.amount),
    holding: row.holding,
  };
}

// A paused hold has holding false.
function isHolding(row) {
  return row.holding !== false && row.holding !== 0;
}

// Error the catch block sends as that HTTP status.
function coded(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

// Coded errors keep their status. Anything else is a 500.
function sendError(res, error, label) {
  if (error.status) {
    res.status(error.status).json({ ok: false, message: error.message });
    return;
  }
  console.error(label, error);
  res.status(500).json({ ok: false, message: 'Internal server error.' });
}

module.exports = {
  reserveClass,
  reserveForAthlete,
  updateReservation,
  cancelReservation,
  sendCoachReserveNotices,
  lockedSession,
  takeCredits,
};
