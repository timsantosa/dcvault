'use strict';

const {
  hasPermission,
  ownsAthleteProfile,
  ownsAthleteProfileOrHasPermission,
} = require('../lib/permissions');

describe('hasPermission', () => {
  const user = { permissions: ['manage_classes', 'verify_images'] };

  it('is true when the user has any of the keys', () => {
    expect(hasPermission(user, 'manage_classes')).toBe(true);
    expect(hasPermission(user, 'manage_attendance', 'verify_images')).toBe(true);
  });

  it('is false for other keys, no keys, and a missing user or list', () => {
    expect(hasPermission(user, 'manage_credits')).toBe(false);
    expect(hasPermission(user)).toBe(false);
    expect(hasPermission(undefined, 'manage_classes')).toBe(false);
    expect(hasPermission({}, 'manage_classes')).toBe(false);
    expect(hasPermission({ permissions: 'manage_classes' }, 'manage_classes')).toBe(false);
  });
});

describe('ownsAthleteProfile', () => {
  it('matches owned ids given as numbers or digit strings', () => {
    const user = { athleteProfileIds: [4, '9'] };
    expect(ownsAthleteProfile(user, 4)).toBe(true);
    expect(ownsAthleteProfile(user, '4')).toBe(true);
    expect(ownsAthleteProfile(user, 9)).toBe(true);
  });

  it('falls back to the single athleteProfileId on older tokens', () => {
    expect(ownsAthleteProfile({ athleteProfileId: 4 }, '4')).toBe(true);
    expect(ownsAthleteProfile({ athleteProfileId: 4 }, 5)).toBe(false);
  });

  it('is false for other ids, bad ids, and a missing user', () => {
    const user = { athleteProfileIds: [4] };
    expect(ownsAthleteProfile(user, 5)).toBe(false);
    expect(ownsAthleteProfile(user, '4abc')).toBe(false);
    expect(ownsAthleteProfile(user, NaN)).toBe(false);
    expect(ownsAthleteProfile(undefined, 4)).toBe(false);
    expect(ownsAthleteProfile({}, 4)).toBe(false);
  });
});

describe('ownsAthleteProfileOrHasPermission', () => {
  it('allows the owner or someone with the permission', () => {
    expect(ownsAthleteProfileOrHasPermission({ athleteProfileIds: [4] }, 4, 'verify_images')).toBe(true);
    expect(ownsAthleteProfileOrHasPermission({ permissions: ['verify_images'] }, 4, 'verify_images')).toBe(true);
    expect(ownsAthleteProfileOrHasPermission({ athleteProfileIds: [5], permissions: [] }, 4, 'verify_images')).toBe(false);
  });
});
