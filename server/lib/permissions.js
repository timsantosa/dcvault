'use strict';

const { parseId } = require('./ids');

// Permission checks for the signed-in user. `user` is req.user (the JWT payload authController
// builds) or any object with the same fields: permissions is the list of permission keys,
// athleteProfileIds the profiles the user owns. A missing user or list means no access.

// True when the user has any of the keys.
function hasPermission(user, ...keys) {
  const permissions = user && user.permissions;
  if (!Array.isArray(permissions)) {
    return false;
  }
  return keys.some((key) => permissions.includes(key));
}

// True when the athlete profile is one of the user's. Ids may be numbers or digit strings.
function ownsAthleteProfile(user, athleteProfileId) {
  const id = parseId(athleteProfileId);
  if (!user || id == null) {
    return false;
  }
  if (Array.isArray(user.athleteProfileIds)) {
    return user.athleteProfileIds.some((owned) => parseId(owned) === id);
  }
  // Older tokens carry a single athleteProfileId.
  return parseId(user.athleteProfileId) === id;
}

// The user owns the profile, or has any of the keys.
function ownsAthleteProfileOrHasPermission(user, athleteProfileId, ...keys) {
  return hasPermission(user, ...keys) || ownsAthleteProfile(user, athleteProfileId);
}

module.exports = {
  hasPermission,
  ownsAthleteProfile,
  ownsAthleteProfileOrHasPermission,
};
