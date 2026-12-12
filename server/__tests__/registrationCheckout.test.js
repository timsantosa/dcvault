'use strict';

const {
  normalizeCheckoutAmount,
  paymentDescription,
  validPaypalId,
  buildPaypalOrder,
  interpretPaypalCapture,
  nextCheckoutAction,
} = require('../lib/registrationCheckout');

describe('normalizeCheckoutAmount', () => {
  it('accepts a positive two-decimal total and a number', () => {
    expect(normalizeCheckoutAmount('350.00')).toEqual({ ok: true, total: '350.00' });
    expect(normalizeCheckoutAmount(1)).toEqual({ ok: true, total: '1.00' });
  });

  it('rejects a missing, zero, or oversized total', () => {
    expect(normalizeCheckoutAmount('350').ok).toBe(false);
    expect(normalizeCheckoutAmount('0.00').ok).toBe(false);
    expect(normalizeCheckoutAmount(10000.01).ok).toBe(false);
    expect(normalizeCheckoutAmount(null).ok).toBe(false);
  });
});

describe('checkout helpers', () => {
  it('describes the athlete and stays within PayPal\'s 127 characters', () => {
    expect(paymentDescription('registration', { athleteInfo: { fname: 'Ada', lname: 'Lovelace' } }))
      .toBe('DC Vault registration for Ada Lovelace');
    const longName = 'A'.repeat(200);
    expect(paymentDescription('registration', { athleteInfo: { fname: longName, lname: '' } }).length).toBe(127);
  });

  it('accepts PayPal order ids', () => {
    expect(validPaypalId('5O190127TN364715T')).toBe(true);
    expect(validPaypalId('PAY-1AB23456CD789012EF345678')).toBe(true);
    expect(validPaypalId('pay id')).toBe(false);
    expect(validPaypalId('')).toBe(false);
  });
});

describe('buildPaypalOrder', () => {
  it('builds an uncaptured order tagged with the checkout id', () => {
    expect(buildPaypalOrder({
      total: '425.00',
      flow: 'registration',
      checkoutId: 44,
      purchaseInfo: { athleteInfo: { fname: 'Ada', lname: 'Lovelace' } },
    })).toEqual({
      intent: 'CAPTURE',
      application_context: {
        shipping_preference: 'NO_SHIPPING',
        user_action: 'PAY_NOW',
      },
      purchase_units: [
        {
          amount: { currency_code: 'USD', value: '425.00' },
          description: 'DC Vault registration for Ada Lovelace',
          custom_id: '44',
        },
      ],
    });
  });
});

describe('interpretPaypalCapture', () => {
  const captured = {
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
  };

  it('reads a completed capture and an order that was already captured', () => {
    expect(interpretPaypalCapture(201, captured)).toEqual({
      ok: true,
      alreadyDone: false,
      captureId: 'CAP123456',
      value: '72.10',
      payerId: 'PAYER1',
    });
    expect(interpretPaypalCapture(422, {
      name: 'UNPROCESSABLE_ENTITY',
      details: [{ issue: 'ORDER_ALREADY_CAPTURED' }],
    })).toEqual({ ok: true, alreadyDone: true });
  });

  it('rejects a capture that did not complete', () => {
    expect(interpretPaypalCapture(200, { status: 'CREATED' }).ok).toBe(false);
    expect(interpretPaypalCapture(422, { name: 'UNPROCESSABLE_ENTITY', details: [{ issue: 'INSTRUMENT_DECLINED' }] }).ok).toBe(false);
  });
});

describe('nextCheckoutAction', () => {
  it('captures a pending order and writes one that PayPal already captured', () => {
    expect(nextCheckoutAction('pending')).toBe('capture');
    expect(nextCheckoutAction('captured')).toBe('write');
    expect(nextCheckoutAction('writing')).toBe('busy');
    expect(nextCheckoutAction('completed')).toBe('done');
    expect(nextCheckoutAction('nope')).toBe('missing');
  });
});
