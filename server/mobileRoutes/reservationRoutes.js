const express = require('express');
const { checkPermission } = require('../middlewares/mobileAuthMiddleware');
const { reserveClass, reserveForAthlete, updateReservation, cancelReservation } = require('../controllers/classes/reservationsController');

const reservationRoutes = (db) => {
  const router = express.Router();
  router.post('/', checkPermission('reserve_classes'), (req, res) => reserveClass(req, res, db));
  // Any athlete, for manage_classes. The member route above stays own-profile only.
  router.post('/staff', checkPermission('manage_classes'), (req, res) => reserveForAthlete(req, res, db));
  // Note and poles on the caller's own reservation, until the reservation cutoff.
  router.post('/update', checkPermission('reserve_classes'), (req, res) => updateReservation(req, res, db));
  // Own profile with reserve_classes, or any profile with manage_classes.
  router.post('/cancel', (req, res) => cancelReservation(req, res, db));
  return router;
};

module.exports = reservationRoutes;
