#!/usr/bin/env node
'use strict';

// Creates or resets the QA accounts in server/lib/qaAccounts.js on the LOCAL database.
// Used by the verify-app skill to click through the app and website as known users.
//
//   node server/db/seedQaAccounts.js                 # all accounts
//   node server/db/seedQaAccounts.js athlete coach   # only these
//
// Password: QA_PASSWORD, or the default below. Local only: refuses to run unless
// config.server.domain is localhost (on the prod server, the localhost db IS production).

const Sequelize = require('sequelize');
const bcrypt = require('bcrypt-nodejs');
const db = require('./db');
const config = require('../config/config');
const { isLocalConfig, selectQaAccounts, seedQaAccount } = require('../lib/qaAccounts');

if (!isLocalConfig(config)) {
  console.error(`Refusing to seed QA accounts: config.server.domain is "${config.server && config.server.domain}", not localhost.`);
  console.error('These accounts have a known password and are for local development only.');
  process.exit(1);
}

const DEFAULT_QA_PASSWORD = 'qa-local-pass-1';

const schema = new Sequelize(config.db.name, config.db.user, config.db.pass, {
  logging: false,
  host: 'localhost',
  dialect: 'mysql',
  dialectOptions: { insecureAuth: true },
});

async function main() {
  const accounts = selectQaAccounts(process.argv.slice(2));
  const password = process.env.QA_PASSWORD || DEFAULT_QA_PASSWORD;
  const passwordHash = bcrypt.hashSync(password);

  await db.syncTables(schema, false);
  for (const account of accounts) {
    const result = await seedQaAccount(db, account, passwordHash);
    const roles = result.addedRoles.length ? ` +roles ${result.addedRoles.join(',')}` : '';
    const profile = result.profileId ? ` profile ${result.profileId}` : ' no profile';
    console.log(`${result.createdUser ? 'created' : 'reset  '} ${result.email} (user ${result.userId}${profile}${roles})`);
  }
  console.log(`password: ${password}`);
}

main()
  .then(() => schema.close())
  .catch(async (error) => {
    console.error('Seeding QA accounts failed:', error.message);
    await schema.close();
    process.exit(1);
  });
