   const mongoose = require('mongoose');
require('dotenv').config();

const MONGO_URI = process.env.MONGO_URI || "mongodb://localhost:27017/broker-app";

const userSchema = new mongoose.Schema({
    email: String,
    role: String
});

const User = mongoose.model('User', userSchema);

async function makeAdmin(email) {
    try {
        await mongoose.connect(MONGO_URI);
        console.log("Connected to MongoDB");

        const user = await User.findOne({ email });
        if (!user) {
            console.log("User not found: " + email);
            return;
        }

        user.role = 'admin';
        await user.save();
        console.log(`Successfully promoted ${email} to ADMIN.`);

    } catch (err) {
        console.error("Error:", err.message);
    } finally {
        await mongoose.disconnect();
    }
}

const targetEmail = process.argv[2];
if (!targetEmail) {
    console.log("Usage: node make_admin.js <email>");
    process.exit(1);
}

makeAdmin(targetEmail);
