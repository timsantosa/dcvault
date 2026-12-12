'use strict';

jest.mock('../lib/helpers', () => ({
  sendDMVEventConfirmationEmails: jest.fn(() => Promise.resolve()),
  sendEventConfirmationEmails: jest.fn(() => Promise.resolve()),
}));

const { saveEventPurchase } = require('../lib/saveEventPurchase');

function fakeDb() {
  const purchases = [];
  let nextId = 1;
  return {
    purchases: purchases,
    tables: {
      EventAthletes: {
        create: async () => ({ id: nextId }),
      },
      EventPurchases: {
        findOne: async ({ where }) => purchases.find((row) => row.paymentId === where.paymentId) || null,
        create: async (data) => {
          const row = Object.assign({ id: nextId }, data);
          nextId += 1;
          purchases.push(row);
          return row;
        },
      },
    },
  };
}

const purchaseInfo = {
  athleteInfo: {
    fname: 'Ada',
    lname: 'Lovelace',
    email: 'ada@example.com',
    age: '16',
    dates1: 'pvchamps26',
  },
  agreement: { name: 'Ada Lovelace', date: '2026-12-11' },
  'event-payment': { paymentId: 'CAP123456', payerId: 'PAYER1' },
};

describe('saveEventPurchase', () => {
  it('returns the existing event purchase when the same capture is saved again', async () => {
    const db = fakeDb();
    const first = await saveEventPurchase(db, { flow: 'event_registration', purchaseInfo: purchaseInfo });
    const second = await saveEventPurchase(db, { flow: 'event_registration', purchaseInfo: purchaseInfo });
    expect(first.ok).toBe(true);
    expect(first.alreadySaved).toBe(false);
    expect(second).toEqual({
      ok: true,
      alreadySaved: true,
      purchaseId: first.purchaseId,
      emailSent: true,
    });
    expect(db.purchases).toHaveLength(1);
  });
});
