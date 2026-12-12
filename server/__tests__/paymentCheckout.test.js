'use strict';

jest.mock('../lib/paypalApi', () => ({
  paypalCredentials: () => ({ configured: true, clientId: 'id', clientSecret: 'secret', apiBase: 'https://api-m.sandbox.paypal.com' }),
  createPaypalOrder: jest.fn(),
  capturePaypalOrder: jest.fn(),
  getPaypalOrder: jest.fn(),
}));

jest.mock('../lib/helpers', () => ({
  sendConfirmationEmails: jest.fn(),
  sendDMVEventConfirmationEmails: jest.fn(() => Promise.resolve()),
  sendEventConfirmationEmails: jest.fn(() => Promise.resolve()),
}));

const { capturePaypalOrder } = require('../lib/paypalApi');
const { expectedTotal, finishCheckout } = require('../lib/paymentCheckout');

function packageRow(overrides) {
  return Object.assign({
    id: 3,
    name: '8 Classes',
    audience: 'adult',
    creditCount: 8,
    inviteLevel: null,
    active: true,
    sortOrder: 1,
    price: '425.00',
  }, overrides);
}

function catalogDb() {
  return {
    tables: {
      RegistrationSettings: {
        findOne: async () => ({ id: 1, useClassPackageCatalog: 1 }),
      },
      ClassPackages: {
        findAll: async () => [packageRow()],
      },
      Invites: { findOne: async () => null },
      Discounts: { findOne: async () => null },
    },
  };
}

function checkoutRow(overrides) {
  const row = Object.assign({
    id: 9,
    userId: null,
    flow: 'event_registration',
    status: 'pending',
    paypalPaymentId: '5O190127TN364715T',
    amount: '72.10',
    payload: JSON.stringify({
      athleteInfo: {
        fname: 'Ada',
        lname: 'Lovelace',
        email: 'ada@example.com',
        age: '16',
        dates1: 'pvchamps26',
      },
      agreement: { name: 'Ada', date: '2026-12-11' },
    }),
    purchaseId: null,
  }, overrides);
  row.update = async (next) => {
    Object.assign(row, next);
    return row;
  };
  return row;
}

function eventDb(checkout) {
  const purchases = [];
  let nextId = 1;
  return {
    purchases: purchases,
    tables: {
      RegistrationCheckouts: {
        findOne: async () => checkout,
        update: async (values, query) => {
          const where = query.where;
          if (checkout.id !== where.id || checkout.status !== where.status) {
            return [0];
          }
          if (where.purchaseId !== undefined && checkout.purchaseId !== where.purchaseId) {
            return [0];
          }
          Object.assign(checkout, values);
          return [1];
        },
      },
      EventAthletes: { create: async () => ({ id: 1 }) },
      EventPurchases: {
        findOne: async ({ where }) => purchases.find((item) => item.paymentId === where.paymentId) || null,
        create: async (data) => {
          const created = Object.assign({ id: nextId }, data);
          nextId += 1;
          purchases.push(created);
          return created;
        },
      },
    },
  };
}

describe('expectedTotal', () => {
  it('uses the class package price instead of the old hardcoded package table', async () => {
    const total = await expectedTotal(catalogDb(), 'registration', {
      purchaseInfo: {
        athleteInfo: { fname: 'Ada', lname: 'Lovelace' },
        agreement: { name: 'Ada' },
        selectPackage: {
          membership: 'pkg:3',
          quarter: 'winter',
          yesApparel: 'none',
        },
      },
    });
    expect(total).toEqual({ ok: true, total: '437.75' });
  });
});

describe('finishCheckout', () => {
  beforeEach(() => {
    capturePaypalOrder.mockReset();
    capturePaypalOrder.mockResolvedValue({
      statusCode: 201,
      body: {
        status: 'COMPLETED',
        payer: { payer_id: 'PAYER1' },
        purchase_units: [
          {
            payments: {
              captures: [
                { id: 'CAP123456', status: 'COMPLETED', amount: { value: '72.10' } },
              ],
            },
          },
        ],
      },
    });
  });

  it('writes the event once and returns that purchase on a second capture', async () => {
    const checkout = checkoutRow();
    const db = eventDb(checkout);
    const first = await finishCheckout(db, checkout);
    const second = await finishCheckout(db, checkout);
    expect(first.ok).toBe(true);
    expect(first.alreadySaved).toBe(false);
    expect(second).toMatchObject({
      ok: true,
      alreadySaved: true,
      purchaseId: first.purchaseId,
    });
    expect(db.purchases).toHaveLength(1);
    expect(capturePaypalOrder).toHaveBeenCalledTimes(1);
  });

  it('returns the rental already stored for a completed pole order', async () => {
    const checkout = checkoutRow({
      flow: 'pole_48h',
      status: 'completed',
      amount: '51.50',
      purchaseId: 15,
      payload: JSON.stringify({ athleteId: 4, period: 'oneTime', quarter: null }),
    });
    const db = eventDb(checkout);
    db.tables.Rentals = { create: jest.fn() };
    const again = await finishCheckout(db, checkout);
    expect(again).toMatchObject({ ok: true, alreadySaved: true, purchaseId: 15 });
    expect(db.tables.Rentals.create).not.toHaveBeenCalled();
  });
});
