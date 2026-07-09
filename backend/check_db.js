const mongoose = require('mongoose');
const dotenv = require('dotenv');
dotenv.config();

const userSchema = new mongoose.Schema({
    fullName: String,
    totalPurchases: String,
    accountBalance: String
});
const User = mongoose.model('User', userSchema);

const withdrawalRequestSchema = new mongoose.Schema({
    userId: mongoose.Schema.Types.ObjectId,
    amount: Number,
    status: String
});
const WithdrawalRequest = mongoose.model('WithdrawalRequest', withdrawalRequestSchema);

async function check() {
    await mongoose.connect(process.env.MONGO_URI);
    const users = await User.find().limit(5);
    console.log('Users:', users.map(u => ({ id: u._id, name: u.fullName, balance: u.accountBalance, totalPurchases: u.totalPurchases })));
    
    const requests = await WithdrawalRequest.find({ status: 'pending' }).limit(5);
    console.log('Pending Requests:', requests.map(r => ({ id: r._id, userId: r.userId, amount: r.amount })));
    
    await mongoose.disconnect();
}

check();
