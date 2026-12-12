'use strict';

jest.mock('../lib/helpers', () => ({
  sendConfirmationEmails: jest.fn(),
}));

const helpers = require('../lib/helpers');
const { saveRegistrationPurchase } = require('../lib/saveRegistrationPurchase');

function row(data) {
  const record = Object.assign({}, data);
  record.dataValues = record;
  record.update = async (next) => {
    Object.assign(record, next);
    return record;
  };
  return record;
}

function matches(record, where) {
  return Object.keys(where).every((key) => record[key] === where[key]);
}

function fakeDb(seed) {
  const athletes = [];
  const purchases = [];
  const grants = [];
  let nextId = 1;
  return {
    tables: {
      RegistrationSettings: {
        findOne: async () => seed.settings,
      },
      ClassPackages: {
        findAll: async () => seed.packages || [],
      },
      Invites: {
        findOne: async ({ where }) => (seed.invites || []).find((item) => matches(item, where)) || null,
        destroy: async () => {},
      },
      Discounts: {
        destroy: async () => {},
      },
      Users: {
        findOne: async () => ({ id: seed.userId, email: 'parent@example.com' }),
      },
      Athletes: {
        findOne: async ({ where }) => athletes.find((item) => matches(item, where)) || null,
        create: async (data) => {
          const created = row(Object.assign({ id: nextId++ }, data));
          athletes.push(created);
          return created;
        },
      },
      Purchases: {
        findOne: async ({ where }) => purchases.find((item) => matches(item, where)) || null,
        create: async (data) => {
          const created = row(Object.assign({ id: nextId++ }, data));
          purchases.push(created);
          return created;
        },
      },
      CreditGrants: {
        findAll: async ({ where }) => grants.filter((item) => matches(item, where)),
        create: async (data) => {
          grants.push(row(Object.assign({ id: nextId++ }, data)));
        },
      },
    },
    purchases: purchases,
    grants: grants,
    athletes: athletes,
  };
}

function purchaseInfo(overrides) {
  return Object.assign({
    athleteInfo: {
      fname: 'Ada',
      lname: 'Lovelace',
      dob: '2000-01-01',
      email: 'ada@example.com',
      lstserv: true,
      'emergency-contact': 'Pat',
      'emergency-relation': 'parent',
      'emergency-phone': '555',
      school: 'Test',
      state: 'VA',
      usatf: '1',
      gender: 'F',
      conditions: '',
    },
    selectPackage: {
      quarter: 'winter',
      group: 'adult',
      membership: 'pkg:3',
      facility: 'dcv',
      yesApparel: 'none',
      apparel: '',
      strength: 'none',
      strengthFam: 'none',
      month: 'none',
    },
    agreement: { name: 'Pat Lovelace', date: '2026-12-10' },
    payment: { paymentId: 'PAY-123456', payerId: 'PAYER1', discount: '' },
  }, overrides);
}

const eightClasses = {
  id: 3,
  name: '8 Classes',
  audience: 'adult',
  creditCount: 8,
  inviteLevel: null,
  active: true,
  sortOrder: 1,
  price: '350.00',
};

describe('saveRegistrationPurchase', () => {
  beforeEach(() => {
    helpers.sendConfirmationEmails.mockClear();
  });

  it('creates one purchase and one grant, and a second call for the same payment does not duplicate them', async () => {
    const db = fakeDb({
      userId: 7,
      settings: { useClassPackageCatalog: true },
      packages: [eightClasses],
    });
    const info = purchaseInfo();

    const first = await saveRegistrationPurchase(db, { userId: 7, purchaseInfo: info });
    const second = await saveRegistrationPurchase(db, { userId: 7, purchaseInfo: info });

    expect(first.ok).toBe(true);
    expect(first.alreadySaved).toBe(false);
    expect(second).toEqual({ ok: true, alreadySaved: true, purchaseId: first.purchaseId, emailSent: true });
    expect(db.purchases).toHaveLength(1);
    expect(db.purchases[0].paymentId).toBe('PAY-123456');
    expect(db.purchases[0].membership).toBe('pkg:3');
    expect(db.grants).toHaveLength(1);
    expect(db.grants[0].quantity).toBe(8);
    expect(db.grants[0].purchaseId).toBe(first.purchaseId);
    expect(helpers.sendConfirmationEmails).toHaveBeenCalledTimes(2);
    expect(helpers.sendConfirmationEmails).toHaveBeenCalledWith('parent@example.com');
    expect(helpers.sendConfirmationEmails).toHaveBeenCalledWith('ada@example.com');
  });

  it('creates the missing grant when the purchase already exists', async () => {
    const db = fakeDb({
      userId: 7,
      settings: { useClassPackageCatalog: true },
      packages: [eightClasses],
    });
    db.purchases.push(row({
      id: 50,
      paymentId: 'PAY-123456',
      athleteId: 9,
      userId: 7,
    }));

    const saved = await saveRegistrationPurchase(db, { userId: 7, purchaseInfo: purchaseInfo() });

    expect(saved.alreadySaved).toBe(true);
    expect(db.purchases).toHaveLength(1);
    expect(db.grants).toHaveLength(1);
    expect(db.grants[0].athleteId).toBe(9);
    expect(helpers.sendConfirmationEmails).not.toHaveBeenCalled();
  });

  it('still saves a captured payment when the package was deactivated', async () => {
    const db = fakeDb({
      userId: 7,
      settings: { useClassPackageCatalog: 1 },
      packages: [Object.assign({}, eightClasses, { active: false })],
    });

    const saved = await saveRegistrationPurchase(db, { userId: 7, purchaseInfo: purchaseInfo() });

    expect(saved.ok).toBe(true);
    expect(db.purchases).toHaveLength(1);
    expect(db.grants).toHaveLength(1);
    expect(db.grants[0].quantity).toBe(8);
  });
});
