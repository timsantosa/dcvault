const express = require('express');
const {
  getProfile,
  createProfile,
  updateProfile,
  deleteProfile,
  getRankedProfiles,
  getProfiles,
  getRegisteredAthletesForUser,
  getMedalCountsForProfile,
  getRegisteredAthlete,
  refreshRankingCache
} = require('../controllers/athletesController');
const {
  checkPermission,
  checkOwnAthleteProfileOrPermission,
  checkOwnUserOrPermission,
  checkOwnUserOrProfileOrPermission,
} = require('../middlewares/mobileAuthMiddleware');


const athleteRoutes = (db) => {
  const router = express.Router();

  const checkSelfOrAdmin = (req, res, next) => {
    const user = req.user;
    if (user.isAdmin) {
      return next();
    }

    const userId = req.query.userId

    // If the request has a userId, and it's the same as the user's who
    // is sending the request, then we're good.
    if (userId && user.id &&
      userId === user.id
    ) {
      return next();
    }

    return res.status(403).json({ ok: false, message: 'Forbidden' });
  }

  const checkEditProfilePermission = (req, res, next) => {
    checkOwnAthleteProfileOrPermission(req, res, next, 'edit_others_profiles');
  }
  const checkCreateProfilePermission = (req, res, next) => {
    checkOwnUserOrProfileOrPermission(req, res, next, 'edit_others_profiles');
  }
  const checkManageRolesPermission = (req, res, next) => {
    checkOwnUserOrPermission(req, res, next, 'manage_roles');
  }

  // Pass the db to the controller functions
  router.route('/profile') // TODO: Consider converting to use user id as a path parameter
    .get(checkPermission('view_profiles'), (req, res) => getProfile(req, res, db))
    .delete(checkEditProfilePermission, (req, res) => deleteProfile(req, res, db));

  router.post('/profile/create', checkCreateProfilePermission, (req, res) => createProfile(req, res, db));
  router.put('/profile/update', checkEditProfilePermission, (req, res) => updateProfile(req, res, db));

  router.get('/profiles', checkPermission('view_profiles'), (req, res) => getProfiles(req, res, db));
  router.get('/profiles/ranked', checkPermission('view_profiles'), (req, res) => getRankedProfiles(req, res, db));

  router.get('/user/registered', checkManageRolesPermission, (req, res) => getRegisteredAthletesForUser(req, res, db));
  router.get('/medals', checkPermission('view_profiles'), (req, res) => getMedalCountsForProfile(req, res, db));
  router.post('/rankings/refresh', checkPermission('refresh_ranking_cache'), (req, res) => refreshRankingCache(req, res, db));

  // Own athlete, or any athlete with manage_roles. Checked in the controller.
  router.get('/registered', (req, res) => getRegisteredAthlete(req, res, db));

  return router;
};

module.exports = athleteRoutes;