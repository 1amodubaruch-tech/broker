const mongoose = require('mongoose');
const dotenv = require('dotenv');
dotenv.config();

const userSchema = new mongoose.Schema({
    fullName: String,
    totalPurchases: String,
    accountBalance: String
});
const User = mongoose.model('User', userSchema);

async function check() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        const user = await User.findOne();
        if (user) {
            console.log('User found:', { id: user._id, name: user.fullName, totalPurchases: user.totalPurchases });
        } else {
            console.log('No users found.');
        }
    } catch (err) {
        console.error('Error:', err);
    } finally {
        await mongoose.disconnect();
    }
}

check();
