#!/usr/bin/env node

const db = require('./db');
const Sequelize = require('sequelize');
const config = require('../config/config');
const helpers = require('../lib/helpers');

// Initialize database (same as createTestUser)
const schema = new Sequelize(config.db.name, config.db.user, config.db.pass, {
  logging: false,
  host: 'localhost',
  dialect: 'mysql',
  dialectOptions: { insecureAuth: true }
});

const VALID_QUARTERS = ['winter', 'spring', 'summer', 'fall'];

// Parse command line arguments: userId [quarter] [fname] [lname] [dob] [email]
// quarter defaults to current quarter (winter|spring|summer|fall)
const args = process.argv.slice(2);
const userId = args[0] ? parseInt(args[0], 10) : null;
const quarterArg = args[1];
const quarter = VALID_QUARTERS.includes(quarterArg)
  ? quarterArg
  : helpers.getCurrentQuarter();
// If args[1] was a valid quarter, athlete fields start at 2; otherwise at 1
const athleteStart = VALID_QUARTERS.includes(quarterArg) ? 2 : 1;
const fname = args[athleteStart] || 'Test';
const lname = args[athleteStart + 1] || 'Athlete';
const dob = args[athleteStart + 2] || '2000-01-01';
const email = args[athleteStart + 3] || null;

if (!userId || isNaN(userId)) {
  console.log('Usage: node registerAthlete.js <userId> [quarter] [fname] [lname] [dob] [email]');
  console.log('  quarter: winter | spring | summer | fall (default: current quarter)');
  console.log('Example: node registerAthlete.js 1');
  console.log('Example: node registerAthlete.js 1 fall');
  console.log('Example: node registerAthlete.js 1 spring Jane Doe 2010-05-15 jane@example.com');
  process.exit(1);
}

const registerAthlete = async () => {
  try {
    await db.syncTables(schema, false);

    const foundUser = await db.tables.Users.findOne({ where: { id: userId } });
    if (!foundUser) {
      console.log(`Error: No user found with id ${userId}`);
      await schema.close();
      process.exit(1);
    }

    const athleteEmail = email || foundUser.email || 'test@test.com';

    // Build athleteInfo shape expected by registration finalize logic
    const athleteInfo = {
      fname,
      lname,
      dob,
      email: athleteEmail,
      lstserv: 'email',
      'emergency-contact': 'Emergency Contact',
      'emergency-relation': 'Parent',
      'emergency-phone': '555-000-0000',
      school: 'Test School',
      state: 'MD',
      usatf: '',
      gender: 'male',
      conditions: ''
    };

    let foundAthlete = await db.tables.Athletes.findOne({
      where: { firstName: athleteInfo.fname, lastName: athleteInfo.lname, dob: athleteInfo.dob }
    });

    const athleteData = {
      firstName: athleteInfo.fname,
      lastName: athleteInfo.lname,
      dob: athleteInfo.dob,
      email: athleteInfo.email,
      notifications: athleteInfo.lstserv,
      emergencyContactName: athleteInfo['emergency-contact'],
      emergencyContactRelation: athleteInfo['emergency-relation'],
      emergencyContactMDN: athleteInfo['emergency-phone'],
      school: athleteInfo.school,
      state: athleteInfo.state,
      usatf: athleteInfo.usatf,
      gender: athleteInfo.gender,
      userId: userId,
      medConditions: athleteInfo.conditions
    };

    let newAthlete;
    if (!foundAthlete) {
      newAthlete = await db.tables.Athletes.create(athleteData);
      console.log('Created new athlete.');
    } else {
      newAthlete = await foundAthlete.update(athleteData);
      console.log('Updated existing athlete.');
    }

    const athleteId = newAthlete.dataValues.id;

    // Build purchase payload with same normalization as /registration/finalize
    let grp = 'adult';
    let mem = 'none';
    let mth = 'none';
    let noapp = 'none';
    let app = 'none';
    let strengthFam = 'no';

    if (grp !== 'fly-kids' && mem !== 'basic') {
      if (grp === 'adult') {
        mem = 'adult';
      } else {
        mth = 'none';
      }
    }
    if (!mem) mem = 'none';
    if (noapp === 'none') {
      app = 'none';
    } else if (app === '') {
      app = 'purchased, need size';
    }

    const waiverDate = new Date().toISOString().slice(0, 10);
    await db.tables.Purchases.create({
      athleteId,
      userId,
      quarter,
      month: mth,
      group: grp,
      facility: 'dcv',
      waiverSignatory: 'Script Waiver',
      size: app,
      strength: 'no',
      strengthFam,
      membership: mem,
      waiverDate,
      paymentId: `script-register-${Date.now()}`,
      payerId: 'script'
    });

    console.log('✅ Athlete registered successfully!');
    console.log(`   Athlete ID: ${athleteId}`);
    console.log(`   User ID: ${userId}`);
    console.log(`   Quarter: ${quarter}`);
    console.log(`   Name: ${fname} ${lname}`);
    console.log(`   DOB: ${dob}`);
    console.log(`   Email: ${athleteEmail}`);

    await schema.close();
    process.exit(0);
  } catch (error) {
    console.error('❌ Error registering athlete:', error.message);
    await schema.close();
    process.exit(1);
  }
};

registerAthlete();
