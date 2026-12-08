const mongoose = require('mongoose');

async function connectDB() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log(`[DB] Connected: ${mongoose.connection.name}`);
}
module.exports = connectDB;
