const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const User = require('../models/User');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const [, , emailArg, passwordArg] = process.argv;
const email = String(emailArg || '').trim().toLowerCase();
const password = String(passwordArg || '');

if (!email || !password || password.length < 8) {
  console.error('Usage: npm run create-admin -- <email> <password>');
  process.exit(1);
}

async function createOrUpdateAdmin() {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/college-events');

    let user = await User.findOne({ email });
    if (user) {
      user.role = 'admin';
      user.password = password;
      await user.save();
      console.log(`Admin access updated for ${email}`);
    } else {
      await User.create({
        firstName: 'Ayojan',
        lastName: 'Admin',
        email,
        password,
        role: 'admin'
      });
      console.log(`Admin account created for ${email}`);
    }
  } catch (error) {
    console.error('Unable to create admin account:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

createOrUpdateAdmin();
