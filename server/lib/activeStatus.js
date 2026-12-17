'use strict';

// Active member status (L63 in docs/CLASS_RESERVATION_LATER_PHASES.md).
// An athlete is active for the current quarter when a credit grant covers that
// quarter, or alwaysActiveOverride is set. Staff grants count. staff_remove rows
// and grants of 0 do not. A used-up grant still counts.

const { Op } = require('sequelize');
const { SEASONS, seasonOf, quarterSpan, resolveSeasonWindow, grantOverlaps } = require('./creditInventory');

function grantCoversQuarter(grant, quarter) {
  if (grant.source === 'staff_remove') {
    return false;
  }
  if (grant.quantity != null && grant.quantity <= 0) {
    return false;
  }
  return grantOverlaps(grant, quarter);
}

// --- Purchase path (L63) --------------------------------------------------
// Second path for purchases that have no grant (old registration form, and
// purchases from before the credit inventory). Remove this function, its call
// in activeAthleteIds, and the purchase query (and `purchases` in the
// destructure) in loadQuarterActivity once every active purchase has a grant.
function purchaseCoversQuarter(purchase, quarter) {
  if (SEASONS.indexOf(purchase.quarter) === -1) {
    return false;
  }
  const window = resolveSeasonWindow(purchase.quarter, new Date(purchase.createdAt));
  return grantOverlaps(window, quarter);
}
// --------------------------------------------------------------------------

function activeAthleteIds({ grants, purchases, now }) {
  const quarter = quarterSpan(now);
  const ids = new Set();
  grants.filter((grant) => grantCoversQuarter(grant, quarter)).forEach((grant) => ids.add(grant.athleteId));
  purchases.filter((purchase) => purchaseCoversQuarter(purchase, quarter)).forEach((purchase) => ids.add(purchase.athleteId));
  return ids;
}

// Loads the grants and purchases that could make someone active this quarter.
// Pass athleteId for one athlete; omit it for everyone (one query each, not one per athlete).
async function loadQuarterActivity(db, now, athleteId) {
  const quarter = quarterSpan(now);
  const forAthlete = athleteId == null ? {} : { athleteId: athleteId };

  const [grants, purchases] = await Promise.all([
    db.tables.CreditGrants.findAll({
      where: Object.assign({}, forAthlete, {
        source: { [Op.ne]: 'staff_remove' },
        [Op.and]: [
          { [Op.or]: [{ startsAt: null }, { startsAt: { [Op.lt]: quarter.expiresAt } }] },
          { [Op.or]: [{ expiresAt: null }, { expiresAt: { [Op.gt]: quarter.startsAt } }] },
        ],
      }),
    }),
    // Purchase path (L63): remove with purchaseCoversQuarter. A purchase made
    // before last year's same season ended cannot resolve to this quarter.
    db.tables.Purchases.findAll({
      where: Object.assign({}, forAthlete, {
        quarter: seasonOf(now),
        createdAt: {
          [Op.gte]: new Date(quarter.startsAt.getFullYear(), quarter.startsAt.getMonth() - 9, 1),
          [Op.lt]: quarter.expiresAt,
        },
      }),
    }),
  ]);

  return { grants: grants, purchases: purchases, now: now };
}

// Whether a profile is active, given the ids from activeAthleteIds. Use it when
// checking many profiles: load once with loadActiveAthleteIds, then call this per profile.
function isProfileActive(profile, ids) {
  return Boolean(profile.alwaysActiveOverride || (profile.athleteId && ids.has(profile.athleteId)));
}

// Loads once and returns the ids of every athlete active this quarter.
async function loadActiveAthleteIds(db, now) {
  return activeAthleteIds(await loadQuarterActivity(db, now));
}

async function isAthleteActive(profile, db, now) {
  if (profile.alwaysActiveOverride) {
    return true;
  }
  if (!profile.athleteId) {
    return false;
  }
  const activity = await loadQuarterActivity(db, now, profile.athleteId);
  return isProfileActive(profile, activeAthleteIds(activity));
}

module.exports = {
  activeAthleteIds,
  loadQuarterActivity,
  loadActiveAthleteIds,
  isProfileActive,
  isAthleteActive,
};
