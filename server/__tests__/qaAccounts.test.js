'use strict';

const {
  QA_ACCOUNTS,
  QA_EMAIL_DOMAIN,
  isLocalConfig,
  selectQaAccounts,
  qaUserFields,
  missingRoleNames,
  qaAthleteFields,
  qaProfileFields,
} = require('../lib/qaAccounts');

const byKey = (key) => QA_ACCOUNTS.find((account) => account.key === key);

describe('QA_ACCOUNTS', () => {
  it('uses the reserved test domain for every email', () => {
    QA_ACCOUNTS.forEach((account) => {
      expect(account.email.endsWith(`@${QA_EMAIL_DOMAIN}`)).toBe(true);
    });
  });

  it('gives every account Base, since login only adds Base to users with no roles', () => {
    QA_ACCOUNTS.forEach((account) => {
      expect(account.roles).toContain('Base');
    });
  });

  it('gives the coach Base as well as Coach, since login only adds Base to users with no roles', () => {
    expect(byKey('coach').roles).toEqual(expect.arrayContaining(['Base', 'Coach']));
  });

  it('makes only the admin an admin', () => {
    expect(QA_ACCOUNTS.filter((account) => account.isAdmin).map((account) => account.key)).toEqual(['admin']);
  });

  it('has one account without a profile', () => {
    expect(byKey('noprofile').profile).toBeNull();
  });
});

describe('isLocalConfig', () => {
  it('accepts a localhost site domain, with or without a port', () => {
    expect(isLocalConfig({ server: { domain: 'localhost:8080' } })).toBe(true);
    expect(isLocalConfig({ server: { domain: 'localhost' } })).toBe(true);
    expect(isLocalConfig({ server: { domain: '127.0.0.1:8080' } })).toBe(true);
  });

  it('rejects a real domain, even one containing "localhost"', () => {
    expect(isLocalConfig({ server: { domain: 'dcvault.com' } })).toBe(false);
    expect(isLocalConfig({ server: { domain: 'localhost.dcvault.com' } })).toBe(false);
  });

  it('rejects a missing config or domain', () => {
    expect(isLocalConfig(undefined)).toBe(false);
    expect(isLocalConfig({ server: {} })).toBe(false);
  });
});

describe('selectQaAccounts', () => {
  it('returns every account when no keys are given', () => {
    expect(selectQaAccounts([])).toBe(QA_ACCOUNTS);
    expect(selectQaAccounts(undefined)).toBe(QA_ACCOUNTS);
  });

  it('returns only the named accounts', () => {
    expect(selectQaAccounts(['coach', 'athlete']).map((account) => account.key)).toEqual(['athlete', 'coach']);
  });

  it('throws on an unknown key and lists the known ones', () => {
    expect(() => selectQaAccounts(['athlete', 'parent'])).toThrow(/Unknown QA account: parent .*known: athlete/);
  });
});

describe('qaUserFields', () => {
  it('sets the hash, verifies the user, and copies the admin flag', () => {
    expect(qaUserFields(byKey('admin'), 'HASH')).toEqual({
      email: 'qa-admin@dcvault.test',
      name: 'QA Admin',
      password: 'HASH',
      verified: true,
      isAdmin: true,
    });
  });
});

describe('missingRoleNames', () => {
  it('returns the wanted roles the user lacks', () => {
    expect(missingRoleNames(['Base', 'Coach'], ['Base'])).toEqual(['Coach']);
  });

  it('returns nothing when all are present', () => {
    expect(missingRoleNames(['Base'], ['Base', 'Coach'])).toEqual([]);
  });

  it('treats a missing list as no roles', () => {
    expect(missingRoleNames(['Admin'], undefined)).toEqual(['Admin']);
  });
});

describe('qaAthleteFields and qaProfileFields', () => {
  it('builds the Athletes row from the profile, owned by the user', () => {
    const fields = qaAthleteFields(byKey('athlete'), 12);
    expect(fields).toEqual(expect.objectContaining({
      firstName: 'QA', lastName: 'Athlete', dob: '2005-04-12', email: 'qa-athlete@dcvault.test', userId: 12,
    }));
  });

  it('links the profile to the user and the Athletes row', () => {
    expect(qaProfileFields(byKey('coach'), 12, 40)).toEqual({
      firstName: 'QA', lastName: 'Coach', dob: '1990-06-01', gender: 'male', userId: 12, athleteId: 40,
    });
  });
});
