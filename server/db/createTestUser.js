#!/usr/bin/env node

const db = require('./db');
const Sequelize = require('sequelize');
const config = require('../config/config');
const bcrypt = require('bcrypt-nodejs');
const helpers = require('../lib/helpers');

// Initialize database
const schema = new Sequelize(config.db.name, config.db.user, config.db.pass, { 
  logging: false, 
  host: 'localhost', 
  dialect: 'mysql', 
  dialectOptions: { insecureAuth: true } 
});

// Parse command line arguments
const args = process.argv.slice(2);
const email = args[0];
const password = args[1];

if (!email || !password) {
  console.log('Usage: node createUser.js <email> <password>');
  console.log('Example: node createUser.js john@example.com mypassword123');
  process.exit(1);
}

// Validate email format
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
if (!emailRegex.test(email)) {
  console.log('Error: Invalid email format');
  process.exit(1);
}

// Validate password length
if (password.length < 6) {
  console.log('Error: Password must be at least 6 characters long');
  process.exit(1);
}

const createUser = async () => {
  try {
    // Sync tables first
    await db.syncTables(schema, false);
    
    // Check if user already exists
    const existingUser = await db.tables.Users.findOne({ where: { email: email } });
    if (existingUser) {
      console.log(`Error: User with email ${email} already exists`);
      process.exit(1);
    }

    // Create the user
    const hashedPassword = bcrypt.hashSync(password);
    const verificationCode = helpers.randString();
    
    const userData = {
      email: email,
      password: hashedPassword,
      verified: true, // Set to true for command line created users
      isAdmin: false,
      verificationCode: verificationCode,
      name: email.split('@')[0] // Use email prefix as name
    };

    const newUser = await db.tables.Users.create(userData);
    
    console.log(`✅ User created successfully!`);
    console.log(`   ID: ${newUser.id}`);
    console.log(`   Email: ${newUser.email}`);
    console.log(`   Name: ${newUser.name}`);
    console.log(`   Verified: ${newUser.verified}`);
    console.log(`   Admin: ${newUser.isAdmin}`);
    
    // Close database connection
    await schema.close();
    process.exit(0);
    
  } catch (error) {
    console.error('❌ Error creating user:', error.message);
    await schema.close();
    process.exit(1);
  }
};

// Run the script
createUser();
