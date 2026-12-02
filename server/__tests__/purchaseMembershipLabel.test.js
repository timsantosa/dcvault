'use strict';

const {
  purchaseMembershipLabel,
  applyPurchaseMembershipLabels,
} = require('../lib/registrationCatalog');

const open8 = { id: 9, name: 'Open 8', creditCount: 15 };

describe('purchaseMembershipLabel', () => {
  it('shows the package name and that grant’s count', () => {
    expect(purchaseMembershipLabel('pkg:9', open8, { quantity: 8 })).toBe('Open 8 · 8');
    expect(purchaseMembershipLabel(' pkg:9 ', open8, { quantity: 8 })).toBe('Open 8 · 8');
  });

  it('uses the word Unlimited when the grant has no quantity', () => {
    expect(purchaseMembershipLabel('pkg:9', open8, { quantity: null })).toBe('Open 8 · Unlimited');
  });

  it('keeps the stored text when the package is missing', () => {
    expect(purchaseMembershipLabel('pkg:9', null, { quantity: 8 })).toBe('pkg:9');
    expect(purchaseMembershipLabel('pkg:9', { id: 4, name: 'Other' }, { quantity: 8 })).toBe('pkg:9');
    expect(purchaseMembershipLabel('pkg:9', { id: 9, name: '' }, { quantity: 8 })).toBe('pkg:9');
  });

  it('keeps a non-pkg value as stored', () => {
    expect(purchaseMembershipLabel('8classes', open8, { quantity: 8 })).toBe('8classes');
    expect(purchaseMembershipLabel('pkg:0', open8, { quantity: 8 })).toBe('pkg:0');
    expect(purchaseMembershipLabel(null, open8, { quantity: 8 })).toBeNull();
  });

  it('keeps the stored text when the purchase has no grant', () => {
    expect(purchaseMembershipLabel('pkg:9', open8, null)).toBe('pkg:9');
  });
});

describe('applyPurchaseMembershipLabels', () => {
  it('labels each purchase from its own grant, not the package’s current count', () => {
    const purchases = [
      { id: 20, membership: 'pkg:9' },
      { id: 21, membership: '8classes' },
      { id: 22, membership: 'pkg:9' },
    ];
    applyPurchaseMembershipLabels(purchases, [open8], [
      { purchaseId: null, quantity: 1 },
      { purchaseId: 20, quantity: 8 },
      { purchaseId: 99, quantity: 4 },
    ]);
    expect(purchases[0].membership).toBe('pkg:9');
    expect(purchases[0].membershipLabel).toBe('Open 8 · 8');
    expect(purchases[1].membershipLabel).toBe('8classes');
    expect(purchases[2].membershipLabel).toBe('pkg:9');
  });

  it('reads a sequelize-style row without changing membership', () => {
    const purchase = { dataValues: { id: 20, membership: 'pkg:9' } };
    applyPurchaseMembershipLabels([purchase], [open8], [{ purchaseId: 20, quantity: null }]);
    expect(purchase.dataValues.membership).toBe('pkg:9');
    expect(purchase.dataValues.membershipLabel).toBe('Open 8 · Unlimited');
  });
});
