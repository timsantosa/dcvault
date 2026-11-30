const express = require('express');
const { getClassProgress, getClassHistory, getUpcomingClasses } = require('../controllers/classes/classHistoryController');

const classProgressRoutes = (db) => {
  const router = express.Router();
  router.get('/', (req, res) => getClassProgress(req, res, db));
  return router;
};

const classHistoryRoutes = (db) => {
  const router = express.Router();
  router.get('/upcoming', (req, res) => getUpcomingClasses(req, res, db));
  router.get('/', (req, res) => getClassHistory(req, res, db));
  return router;
};

module.exports = {
  classProgressRoutes,
  classHistoryRoutes,
};
