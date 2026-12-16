'use strict';

const { parseId, callerId, readIdList } = require('../lib/ids');

describe('parseId', () => {
  it('accepts positive integers and digit strings', () => {
    expect(parseId(12)).toBe(12);
    expect(parseId('12')).toBe(12);
  });

  it('rejects zero and negatives', () => {
    expect(parseId(0)).toBeNull();
    expect(parseId('0')).toBeNull();
    expect(parseId(-3)).toBeNull();
    expect(parseId('-3')).toBeNull();
  });

  it('rejects partial, decimal, and empty strings', () => {
    expect(parseId('12abc')).toBeNull();
    expect(parseId('1.5')).toBeNull();
    expect(parseId(1.5)).toBeNull();
    expect(parseId('')).toBeNull();
    expect(parseId(' 12')).toBeNull();
  });

  it('rejects other types and unsafe numbers', () => {
    expect(parseId(null)).toBeNull();
    expect(parseId(undefined)).toBeNull();
    expect(parseId(NaN)).toBeNull();
    expect(parseId(['1'])).toBeNull();
    expect(parseId('99999999999999999999')).toBeNull();
  });
});

describe('callerId', () => {
  it('reads the signed-in user id', () => {
    expect(callerId({ user: { id: 7 } })).toBe(7);
    expect(callerId({ user: { id: '7' } })).toBe(7);
  });

  it('returns null with no user or a bad id', () => {
    expect(callerId({})).toBeNull();
    expect(callerId(undefined)).toBeNull();
    expect(callerId({ user: { id: 0 } })).toBeNull();
    expect(callerId({ user: { id: '7a' } })).toBeNull();
  });
});

describe('readIdList', () => {
  const known = [1, 2, 4];

  it('accepts known ids and sorts them', () => {
    expect(readIdList([], 'coach', known)).toEqual({ ok: true, ids: [] });
    expect(readIdList([4, '1'], 'coach', known)).toEqual({ ok: true, ids: [1, 4] });
  });

  it('names the label in each error', () => {
    expect(readIdList(null, 'coach', known).message).toBe('coach ids must be a list');
    expect(readIdList([0], 'coach', known).message).toBe('coach ids must be a list');
    expect(readIdList(['1.5'], 'coach', known).message).toBe('coach ids must be a list');
    expect(readIdList([1, 1], 'coach', known).message).toBe('Duplicate coach.');
    expect(readIdList([3], 'coach', known).message).toBe('Unknown coach.');
  });

  it('treats missing knownIds as none known', () => {
    expect(readIdList([1], 'coach').message).toBe('Unknown coach.');
  });
});
