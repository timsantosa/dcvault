'use strict';

const { Op } = require('sequelize');

// The one fake `db` for tests of code that calls db.tables.<Table>.<method>(...).
// Use it in <module>.db.test.js files; keep pure-function tests in <module>.test.js.
//
//   const db = createFakeDb({
//     AthleteProfiles: { findOne: { id: 5 } },               // resolves to this value
//     TrainingGroups: { findAll: (query) => [...] },          // called with the query args
//     AthleteProfileTrainingGroups: { bulkCreate: new Error('lock wait timeout') }, // rejects
//   });
//   expect(db.tables.Purchases.findAll).not.toHaveBeenCalled();
//
// Every table and method exists and is a jest.fn. A method not listed resolves to [] when its
// name starts with findAll or bulkCreate, otherwise to null.
// db.tables.schema.transaction(fn) calls fn with a fake transaction.
// db.tables.<Table>.sequelize.transaction() resolves to the same fake transaction (commit/rollback are jest.fn).
// db.tables.schema.Sequelize.Op is Sequelize's real Op.
function createFakeDb(results) {
  const given = results || {};
  const tables = {};

  function table(name) {
    if (!tables[name]) {
      const methods = {};
      tables[name] = new Proxy(methods, {
        get(target, method) {
          if (typeof method !== 'string') {
            return undefined;
          }
          if (method === 'sequelize') {
            return sequelize;
          }
          if (!target[method]) {
            target[method] = fakeMethod((given[name] || {})[method], method);
          }
          return target[method];
        },
      });
    }
    return tables[name];
  }

  const transaction = {
    fake: 'transaction',
    LOCK: { UPDATE: 'UPDATE' },
    commit: jest.fn(() => Promise.resolve()),
    rollback: jest.fn(() => Promise.resolve()),
  };
  const schema = {
    transaction: jest.fn((fn) => Promise.resolve(fn(transaction))),
    Sequelize: { Op: Op },
  };
  const sequelize = {
    transaction: jest.fn(() => Promise.resolve(transaction)),
  };

  return {
    transaction: transaction,
    tables: new Proxy({}, {
      get(target, name) {
        if (name === 'schema') {
          return schema;
        }
        return typeof name === 'string' ? table(name) : undefined;
      },
    }),
  };
}

function fakeMethod(result, method) {
  return jest.fn((...args) => {
    if (result instanceof Error) {
      return Promise.reject(result);
    }
    if (typeof result === 'function') {
      return Promise.resolve(result(...args));
    }
    if (result !== undefined) {
      return Promise.resolve(result);
    }
    return Promise.resolve(/^(findAll|bulkCreate)/.test(method) ? [] : null);
  });
}

module.exports = {
  createFakeDb,
};
