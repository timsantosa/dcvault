'use strict';

const { isSameAccount } = require('./athleteTrainingGroups');
const { parseId } = require('./ids');

// Why a profile save may not set this athlete link, or null when it may.
// A member can link only an athlete registered on the profile's own account.
// Staff who can edit other profiles may link any athlete. Saving the link the
// profile already has is always allowed.
// input: { athleteId (as sent), currentAthleteId, profileUserId, canEditOthers }
async function athleteLinkError(db, input) {
  if (!input.athleteId) {
    return null;
  }
  // Reject what MySQL would otherwise turn into an id, such as "5.0".
  const athleteId = parseId(input.athleteId);
  if (athleteId == null) {
    return { status: 400, message: 'Invalid athlete ID' };
  }
  if (input.canEditOthers || athleteId === parseId(input.currentAthleteId)) {
    return null;
  }
  const athlete = await db.tables.Athletes.findByPk(athleteId, { attributes: ['userId'] });
  if (!athlete || !isSameAccount(athlete.userId, input.profileUserId)) {
    return { status: 403, message: 'That registered athlete is not on this account' };
  }
  return null;
}

module.exports = {
  athleteLinkError,
};
