const mongoose = require('mongoose');
require('dotenv').config();

const connectDB = async () => {
  try {
    if (!process.env.MONGO_URI) {
      console.error("MONGO_URI is missing in environment");
      return false;
    }
    await mongoose.connect(process.env.MONGO_URI);
    console.log("MongoDB Connected Successfully!");
    return true;
  } catch (error) {
    console.error("MongoDB Connection Failed:", error.message);
    return false;
  }
};

module.exports = connectDB;
