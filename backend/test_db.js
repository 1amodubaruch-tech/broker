const mongoose = require('mongoose');
const dotenv = require('dotenv');
dotenv.config();

console.log("Attempting to connect to:", process.env.MONGO_URI.split('@')[1]); // Log only the host for security

mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 5000 })
  .then(() => {
    console.log("✅ Connection Successful!");
    process.exit(0);
  })
  .catch(err => {
    console.error("❌ Connection Failed:", err.message);
    process.exit(1);
  });
