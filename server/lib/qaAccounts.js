'use strict';

// Known accounts for clicking through the app and website on a LOCAL database
// (server/db/seedQaAccounts.js). Never seed these into production.
//
// Roles are set here rather than left to login: authController only adds Base (or Admin)
// when a user has no roles at all, so a Coach-only user would never get Base. Every account
// has Base, which holds the basic app permissions.

const QA_EMAIL_DOMAIN = 'dcvault.test';

const QA_ACCOUNTS = [
  {
    key: 'athlete',
    email: `qa-athlete@${QA_EMAIL_DOMAIN}`,
    name: 'QA Athlete',
    isAdmin: false,
    roles: ['Base'],
    profile: { firstName: 'QA', lastName: 'Athlete', dob: '2005-04-12', gender: 'female' },
  },
  {
    key: 'coach',
    email: `qa-coach@${QA_EMAIL_DOMAIN}`,
    name: 'QA Coach',
    isAdmin: false,
    roles: ['Base', 'Coach'],
    profile: { firstName: 'QA', lastName: 'Coach', dob: '1990-06-01', gender: 'male' },
  },
  {
    key: 'admin',
    email: `qa-admin@${QA_EMAIL_DOMAIN}`,
    name: 'QA Admin',
    isAdmin: true,
    roles: ['Base', 'Admin'],
    profile: { firstName: 'QA', lastName: 'Admin', dob: '1985-09-20', gender: 'male' },
  },
  {
    key: 'noprofile',
    email: `qa-noprofile@${QA_EMAIL_DOMAIN}`,
    name: 'QA No Profile',
    isAdmin: false,
    roles: ['Base'],
    profile: null,
  },
];

// True only for a local dev config. On the production server "localhost" is the production
// database, so the seed script checks the configured site domain, not the db host.
function isLocalConfig(config) {
  const domain = config && config.server && config.server.domain;
  return typeof domain === 'string' && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(domain);
}

// The accounts to seed: all of them, or those whose key is listed. Throws on an unknown key.
function selectQaAccounts(keys) {
  if (!keys || keys.length === 0) {
    return QA_ACCOUNTS;
  }
  const unknown = keys.filter((key) => !QA_ACCOUNTS.some((account) => account.key === key));
  if (unknown.length > 0) {
    const known = QA_ACCOUNTS.map((account) => account.key).join(', ');
    throw new Error(`Unknown QA account: ${unknown.join(', ')} (known: ${known})`);
  }
  return QA_ACCOUNTS.filter((account) => keys.includes(account.key));
}

// The user columns to write. The password hash is always rewritten so the known password works
// even after someone changed it in the app.
function qaUserFields(account, passwordHash) {
  return {
    email: account.email,
    name: account.name,
    password: passwordHash,
    verified: true,
    isAdmin: account.isAdmin,
  };
}

// Role names in `wanted` the user does not have yet.
function missingRoleNames(wanted, currentRoleNames) {
  const current = currentRoleNames || [];
  return wanted.filter((name) => !current.includes(name));
}

// Athletes (website registration) row for an account with a profile.
function qaAthleteFields(account, userId) {
  const p = account.profile;
  return {
    firstName: p.firstName,
    lastName: p.lastName,
    dob: p.dob,
    gender: p.gender,
    email: account.email,
    state: 'DC',
    school: 'QA School',
    emergencyContactName: 'QA Contact',
    emergencyContactRelation: 'Parent',
    emergencyContactMDN: '555-000-0000',
    notifications: 'email',
    userId: userId,
  };
}

// AthleteProfiles (mobile) row, linked to the user and the Athletes row.
function qaProfileFields(account, userId, athleteId) {
  const p = account.profile;
  return {
    firstName: p.firstName,
    lastName: p.lastName,
    dob: p.dob,
    gender: p.gender,
    userId: userId,
    athleteId: athleteId,
  };
}

// Creates or resets one QA account. Idempotent: run it again to restore a known state for the
// user, its roles, and its athlete profile. Leaves other data (purchases, credits, reservations)
// alone; seed those with the task's own scripts.
async function seedQaAccount(db, account, passwordHash) {
  const { tables } = db;
  const fields = qaUserFields(account, passwordHash);

  let user = await tables.Users.findOne({ where: { email: account.email } });
  const createdUser = !user;
  if (user) {
    await user.update(fields);
  } else {
    user = await tables.Users.create(fields);
  }

  const links = await tables.User_Roles.findAll({ where: { userId: user.id }, include: [{ model: tables.Roles }] });
  const currentRoleNames = links.map((link) => link.role && link.role.roleName).filter(Boolean);
  const addedRoles = [];
  for (const roleName of missingRoleNames(account.roles, currentRoleNames)) {
    const role = await tables.Roles.findOne({ where: { roleName } });
    if (!role) {
      throw new Error(`Role ${roleName} is missing. Start the backend once so it seeds roles.`);
    }
    await tables.User_Roles.create({ userId: user.id, roleId: role.id });
    addedRoles.push(roleName);
  }

  let profileId = null;
  if (account.profile) {
    let athlete = await tables.Athletes.findOne({ where: { userId: user.id, email: account.email } });
    if (!athlete) {
      athlete = await tables.Athletes.create(qaAthleteFields(account, user.id));
    }
    let profile = await tables.AthleteProfiles.findOne({ where: { userId: user.id } });
    if (profile) {
      await profile.update(qaProfileFields(account, user.id, athlete.id));
    } else {
      profile = await tables.AthleteProfiles.create(qaProfileFields(account, user.id, athlete.id));
    }
    profileId = profile.id;
  }

  return { key: account.key, email: account.email, userId: user.id, createdUser, addedRoles, profileId };
}

module.exports = {
  QA_ACCOUNTS,
  QA_EMAIL_DOMAIN,
  isLocalConfig,
  selectQaAccounts,
  qaUserFields,
  missingRoleNames,
  qaAthleteFields,
  qaProfileFields,
  seedQaAccount,
};
