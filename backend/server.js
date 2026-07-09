const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer'); // Added for emails

dotenv.config();
const app = express();

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));
const SECRET = process.env.JWT_SECRET || 'bex-secret-key';

// --- AUTH MIDDLEWARE ---
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) return res.status(401).json({ message: 'Access Denied: No Token' });

    jwt.verify(token, SECRET, (err, user) => {
        if (err) return res.status(403).json({ message: 'Invalid Token' });
        req.user = user;
        next();
    });
};

const isAdmin = async (req, res, next) => {
    try {
        const user = await User.findById(req.user.id);
        if (user && user.role === 'admin') {
            next();
        } else {
            res.status(403).json({ message: 'Access Denied: Admins Only' });
        }
    } catch (err) {
        res.status(500).json({ message: 'Auth Error', error: err.message });
    }
};

// --- 1. Database Connection ---
const connectDB = async () => {
    try {
        const conn = await mongoose.connect(process.env.MONGO_URI);
        console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
    } catch (error) {
        console.error(`❌ Database Error: ${error.message}`);
        process.exit(1);
    }
};
connectDB();

// --- 2. Nodemailer Transporter ---
// This uses your credentials from .env to send the verification emails
const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS, // Use Google App Password here
    },
});

// --- 3. User Schema & Model ---
const userSchema = new mongoose.Schema({
    fullName: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    isVerified: { type: Boolean, default: false },
    verificationCode: { type: String },
    createdAt: { type: Date, default: Date.now },

    // Location
    country: { type: String, default: '' },
    timezone: { type: String, default: 'UTC' },

    // Active Investment Package
    activePackage: {
        name: { type: String, default: null },
        amount: { type: Number, default: 0 },
        profit: { type: String, default: '$0.00' },
        status: { type: String, default: 'Active' },
        purchasedAt: { type: Date }
    },

    // Financial Metrics (Per User)
    totalSales: { type: String, default: '$0.00' },
    totalPurchases: { type: String, default: '$0.00' },
    totalPaid: { type: String, default: '$0.00' },
    profits: { type: String, default: '$0.00' },
    accountBalance: { type: String, default: '$0.00' },
    recentTrades: { type: String, default: '[]' },
    role: { type: String, default: 'user', enum: ['user', 'admin'] },

    // ETH Benchmark & Withdrawal Locking
    totalDepositedUSD: { type: Number, default: 0 },
    ethPriceAtDeposit: { type: Number, default: 0 },
    withdrawalStatus: { type: String, default: 'None', enum: ['None', 'Pending_Confirmation', 'Locked'] },
    lockedAmount: { type: Number, default: 0 },
    balances: {
        type: Map,
        of: Number,
        default: { BTC: 0, ETH: 0, SOL: 0, BNB: 0 }
    },
    referralId: { type: String, unique: true },
    referredBy: { type: String },
    referralsCount: { type: Number, default: 0 },
    depositAddress: { type: String, default: '' },
    profilePicture: { type: String, default: '' }
});

const User = mongoose.model('User', userSchema);

// --- DashboardStats Schema (Admin-controlled figures) ---
const dashboardStatsSchema = new mongoose.Schema({
    // KPI Cards
    totalSales: { type: String, default: '$0.00' },
    totalPurchases: { type: String, default: '$0.00' },
    totalPaid: { type: String, default: '$0.00' },
    profits: { type: String, default: '$0.00' },

    // Portfolio Donut
    accountBalance: { type: String, default: '$0.00' },
    recentTrades: { type: String, default: '[]' },
    cryptoAddress: { type: String, default: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh' },
    updatedAt: { type: Date, default: Date.now }
});

const DashboardStats = mongoose.model('DashboardStats', dashboardStatsSchema);

// --- Deposit Schema & Model ---
const depositSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    userName: { type: String, default: 'Unknown' },
    userEmail: { type: String, default: 'Unknown' },
    amount: { type: String, required: true },
    method: { type: String, default: 'crypto', enum: ['crypto', 'bank'] },
    status: { type: String, default: 'pending', enum: ['pending', 'confirmed', 'rejected'] },
    proofImage: { type: String }, // Base64 screenshot
    createdAt: { type: Date, default: Date.now },
    confirmedAt: { type: Date }
});

const Deposit = mongoose.model('Deposit', depositSchema);
// --- Transaction Schema & Model ---
const transactionSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['Deposit', 'Withdrawal', 'Trade_Margin', 'Trade_Profit', 'Adjustment', 'Conversion', 'Referral_Bonus', 'Plan_Purchase', 'Bot_Allocation', 'Bot_Deallocation'], required: true },
    amount: { type: Number, required: true },
    status: { type: String, default: 'Completed', enum: ['Pending', 'Completed', 'Failed'] },
    description: { type: String },
    destination: { type: String },
    walletAddress: { type: String },
    createdAt: { type: Date, default: Date.now }
});

const Transaction = mongoose.model('Transaction', transactionSchema);

// --- GET all user transactions (User Dashboard) ---
app.get('/api/user/transactions', authenticateToken, async (req, res) => {
    try {
        const { userId, date } = req.query;
        if (!userId) return res.status(400).json({ message: 'userId is required.' });

        let query = { userId };
        
        // Filter by specific day if provided
        if (date) {
            const startOfDay = new Date(date);
            startOfDay.setHours(0, 0, 0, 0);
            const endOfDay = new Date(date);
            endOfDay.setHours(23, 59, 59, 999);
            query.createdAt = { $gte: startOfDay, $lte: endOfDay };
        }

        const transactions = await Transaction.find(query).sort({ createdAt: -1 });
        res.json(transactions);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching transactions.', error: error.message });
    }
});

// --- GET Referral Info (User Dashboard) ---
app.get('/api/user/referrals', authenticateToken, async (req, res) => {
    try {
        const user = await User.findById(req.user.id);
        if (!user) return res.status(404).json({ message: 'User not found.' });

        // Find users referred by this user
        const referredUsers = await User.find({ referredBy: user.referralId })
            .select('fullName email createdAt')
            .sort({ createdAt: -1 });

        res.json({
            referralId: user.referralId,
            referrals: referredUsers,
            count: referredUsers.length
        });
    } catch (error) {
        res.status(500).json({ message: 'Error fetching referrals.', error: error.message });
    }
});

app.get('/api/dashboard-stats', async (req, res) => {
    try {
        const { userId } = req.query;

        if (userId) {
            const user = await User.findById(userId);
            if (!user) return res.status(404).json({ message: 'User not found' });
            
            const globalStats = await DashboardStats.findOne() || {};

            const stats = {
                fullName: user.fullName,
                role: user.role,
                totalSales: user.totalSales,
                totalPurchases: user.totalPurchases,
                totalPaid: user.totalPaid,
                profits: user.profits,
                accountBalance: user.accountBalance,
                recentTrades: JSON.parse(user.recentTrades || '[]'),
                
                // New Fields
                totalDepositedUSD: user.totalDepositedUSD || 0,
                ethPriceAtDeposit: user.ethPriceAtDeposit || 0,
                withdrawalStatus: user.withdrawalStatus || 'None',
                lockedAmount: user.lockedAmount || 0,
                activePackage: user.activePackage || null,

                // Global Configs (Fallback) or User-Specific
                cryptoAddress: user.depositAddress || globalStats.cryptoAddress || 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
                profilePicture: user.profilePicture || ''
            };
            return res.json(stats);
        }

        // Fallback to global stats if no userId provided (backward compatibility)
        let stats = await DashboardStats.findOne();
        if (!stats) stats = await new DashboardStats({}).save();
        const parsed = { ...stats.toObject(), recentTrades: JSON.parse(stats.recentTrades || '[]') };
        res.json(parsed);
    } catch (err) {
        res.status(500).json({ message: 'Error loading dashboard stats', error: err.message });
    }
});

// --- POST admin update dashboard stats (Global) ---
app.post('/api/admin/dashboard-stats', authenticateToken, isAdmin, async (req, res) => {
    try {
        const updates = { ...req.body };
        delete updates._id; delete updates.__v;
        if (Array.isArray(updates.recentTrades)) updates.recentTrades = JSON.stringify(updates.recentTrades);
        updates.updatedAt = new Date();

        await DashboardStats.findOneAndUpdate({}, { $set: updates }, { upsert: true });
        res.json({ message: 'Global dashboard updated successfully!' });
    } catch (err) {
        res.status(500).json({ message: 'Error saving global stats', error: err.message });
    }
});

// --- POST send email to user (Admin) ---
app.post('/api/admin/send-email', authenticateToken, isAdmin, async (req, res) => {
    try {
        const { userId, subject, message } = req.body;
        if (!userId || !subject || !message) {
            return res.status(400).json({ message: 'Missing userId, subject, or message.' });
        }

        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ message: 'User not found.' });

        const htmlContent = `
            <!DOCTYPE html>
            <html>
            <head>
                <style>
                    body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
                    .container { max-width: 600px; margin: 20px auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.05); }
                    .header { background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); padding: 30px; text-align: center; }
                    .header h1 { color: #00b69b; margin: 0; font-size: 24px; font-weight: 800; letter-spacing: 1px; }
                    .content { padding: 40px; background: #ffffff; }
                    .content h2 { color: #0f172a; margin-top: 0; font-size: 20px; font-weight: 700; }
                    .message { color: #4b5563; font-size: 16px; white-space: pre-wrap; line-height: 1.8; }
                    .footer { background: #f8fafc; padding: 20px; text-align: center; border-top: 1px solid #e2e8f0; }
                    .footer p { color: #94a3b8; font-size: 12px; margin: 5px 0; }
                    .btn { display: inline-block; padding: 12px 24px; background: #00b69b; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: 600; margin-top: 25px; }
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="header">
                        <h1>BEx Broker</h1>
                    </div>
                    <div class="content">
                        <h2>Hello ${user.fullName.split(' ')[0] || 'User'},</h2>
                        <div class="message">${message}</div>
                        <a href="${process.env.FRONTEND_URL || 'https://bexchange-broker.com'}/dashboard" class="btn">Access Dashboard</a>
                    </div>
                    <div class="footer">
                        <p>© 2026 BEx Financial Group. All rights reserved.</p>
                        <p>This is an automated administrative message from BEx Broker Support.</p>
                    </div>
                </div>
            </body>
            </html>
        `;

        const mailOptions = {
            from: `"BEx Support" <${process.env.EMAIL_USER}>`,
            to: user.email,
            subject: subject,
            html: htmlContent,
        };

        await transporter.sendMail(mailOptions);
        res.json({ message: 'Email sent successfully!' });
    } catch (err) {
        console.error('Email Error:', err);
        res.status(500).json({ message: 'Failed to send email', error: err.message });
    }
});


// --- GET all users (Admin) ---
app.get('/api/admin/users', authenticateToken, isAdmin, async (req, res) => {
    try {
        // Exclude heavy fields to dramatically speed up the payload load time
        const users = await User.find({}, '-password -profilePicture -recentTrades');
        res.json(users);
    } catch (err) {
        res.status(500).json({ message: 'Error fetching users', error: err.message });
    }
});

// --- GET single user details (Admin) ---
app.get('/api/admin/users/:id', authenticateToken, isAdmin, async (req, res) => {
    try {
        const user = await User.findById(req.params.id, '-password');
        if (!user) return res.status(404).json({ message: 'User not found' });
        res.json(user);
    } catch (err) {
        res.status(500).json({ message: 'Error fetching user', error: err.message });
    }
});

// --- POST update user records (Command Center) ---
app.post('/api/admin/update-user', authenticateToken, isAdmin, async (req, res) => {
    try {
        const { userId, updates } = req.body;
        if (!userId || !updates) return res.status(400).json({ message: 'Missing userId or updates.' });

        // Ensure recentTrades is stringified if passed as an array
        if (updates.recentTrades && Array.isArray(updates.recentTrades)) {
            updates.recentTrades = JSON.stringify(updates.recentTrades);
        }

        const updatedUser = await User.findByIdAndUpdate(
            userId,
            { $set: updates },
            { new: true, runValidators: true }
        );

        if (!updatedUser) return res.status(404).json({ message: 'User not found.' });
        res.json({ message: 'User records synchronized successfully!', user: updatedUser });
    } catch (err) {
        res.status(500).json({ message: 'Error synchronizing user data', error: err.message });
    }
});

// --- Purchase Package Endpoint ---
app.post('/api/user/purchase-plan', authenticateToken, async (req, res) => {
    try {
        const { userId, planName, amount } = req.body;
        
        // Removed req.user.id check since authenticateToken sets req.user
        // If the token matches, proceed.
        
        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ message: 'User not found' });

        const currentBalance = parseFloat(user.accountBalance.replace(/[^0-9.-]+/g, "")) || 0;
        
        if (currentBalance < amount) {
            return res.status(400).json({ message: 'Insufficient balance' });
        }

        const newBalance = currentBalance - amount;
        
        user.accountBalance = '$' + newBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        user.activePackage = {
            name: planName,
            amount: amount,
            profit: '$0.00',
            status: 'Active',
            purchasedAt: new Date()
        };

        await user.save();
        res.json({ message: 'Plan purchased successfully', user });
    } catch (err) {
        console.error("Purchase plan error:", err);
        res.status(500).json({ message: 'Server error' });
    }
});

// --- POST initiate deposit (User) ---
app.post('/api/deposit/initiate', async (req, res) => {
    try {
        const { userId, amount, method } = req.body;
        if (!userId || !amount) return res.status(400).json({ message: 'userId and amount are required.' });

        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ message: 'User not found.' });

        const deposit = new Deposit({
            userId,
            userName: user.fullName,
            userEmail: user.email,
            amount,
            method: method || 'crypto',
            status: 'pending'
        });
        await deposit.save();

        console.log(`\n💰 [DEPOSIT INITIATED] =============================`);
        console.log(`   User   : ${user.fullName} (${user.email})`);
        console.log(`   Amount : $${amount}`);
        console.log(`   Method : ${method || 'crypto'}`);
        console.log(`   ID     : ${deposit._id}`);
        console.log(`   Time   : ${new Date().toLocaleString()}`);
        console.log(`====================================================\n`);

        res.status(201).json({ message: 'Deposit initiated.', depositId: deposit._id });
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// Helper to parse currency string (e.g. "$1,234.56" -> 1234.56)
const parseCurrency = (str) => {
    if (!str) return 0;
    return parseFloat(str.replace(/[^0-9.-]+/g, ""));
};

// Helper to format number back to currency
const formatCurrency = (num) => {
    return '$' + num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

// --- POST sync live balance from frontend (keeps DB in sync with ETH market) ---
app.post('/api/user/sync-balance', authenticateToken, async (req, res) => {
    try {
        const { userId, liveBalance } = req.body;
        if (!userId || isNaN(liveBalance)) {
            return res.status(400).json({ message: 'userId and valid liveBalance are required.' });
        }

        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ message: 'User not found.' });

        // Only sync if the account is NOT locked for withdrawal (don't overwrite locked state)
        if (user.withdrawalStatus === 'Locked') {
            return res.json({ message: 'Balance is locked for withdrawal — skipping sync.', accountBalance: user.accountBalance });
        }

        user.accountBalance = formatCurrency(parseFloat(liveBalance));
        await user.save();

        res.json({ message: 'Balance synced.', accountBalance: user.accountBalance });
    } catch (err) {
        res.status(500).json({ message: 'Sync error', error: err.message });
    }
});

// --- POST update user profile (User) ---
app.post('/api/user/update-profile', authenticateToken, async (req, res) => {
    try {
        const { userId, fullName, profilePicture } = req.body;
        if (!userId) return res.status(400).json({ message: 'userId is required.' });

        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ message: 'User not found.' });

        if (fullName) user.fullName = fullName;
        if (profilePicture !== undefined) user.profilePicture = profilePicture;

        await user.save();

        res.json({ 
            message: 'Profile updated successfully!', 
            user: {
                id: user._id,
                fullName: user.fullName,
                email: user.email,
                role: user.role,
                profilePicture: user.profilePicture
            }
        });
    } catch (err) {
        res.status(500).json({ message: 'Error updating profile', error: err.message });
    }
});

// --- POST execute a trade (User places a trade) ---
app.post('/api/user/trade', authenticateToken, async (req, res) => {
    try {
        const { userId, pair, leverage, expiration, amount, side, entryPrice, liveBalance } = req.body;

        if (!userId || !pair || !amount || !side || !leverage) {
            return res.status(400).json({ message: 'Missing required trade details.' });
        }

        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ message: 'User not found.' });

        const tradeAmount = parseFloat(amount);

        // Use the live ETH-adjusted balance from the frontend if available,
        // otherwise fall back to the DB balance. This ensures the user can
        // trade with their full ETH-market-adjusted portfolio value.
        const currentBalance = (liveBalance && parseFloat(liveBalance) > 0)
            ? parseFloat(liveBalance)
            : parseCurrency(user.accountBalance);

        if (tradeAmount > currentBalance) {
            return res.status(400).json({ message: 'Insufficient funds: Please deposit into your account.' });
        }

        // Deduct the trade margin from the live balance and store it
        const newBalance = currentBalance - tradeAmount;
        user.accountBalance = formatCurrency(newBalance);

        const tradeId = '#' + Math.floor(100000 + Math.random() * 900000);

        const newTrade = {
            id: tradeId,
            pair,
            amount: '$' + tradeAmount.toLocaleString(),
            side: side.toUpperCase(),
            leverage: leverage.replace(/[^0-9.-]+/g, ''),
            entryPrice: entryPrice || '0',
            status: 'Filled',
            date: new Date().toLocaleDateString('en-GB')
        };

        let trades = [];
        try {
            trades = JSON.parse(user.recentTrades || '[]');
        } catch (e) { }

        trades.unshift(newTrade);
        user.recentTrades = JSON.stringify(trades);

        // Create Transaction Record
        const marginTrx = new Transaction({
            userId,
            type: 'Trade_Margin',
            amount: tradeAmount,
            status: 'Completed',
            description: `${side.toUpperCase()} ${pair} Trade Initiation`
        });

        await user.save();
        await marginTrx.save();

        res.status(201).json({
            message: 'Trade placed successfully!',
            trade: newTrade,
            newBalance: user.accountBalance
        });
    } catch (err) {
        res.status(500).json({ message: 'Server error placing trade', error: err.message });
    }
});

// --- POST close a trade (User manually stops trade) ---
app.post('/api/user/close-trade', authenticateToken, async (req, res) => {
    try {
        const { userId, tradeId, currentPrice } = req.body;

        if (!userId || !tradeId || !currentPrice) {
            return res.status(400).json({ message: 'Missing trade closure details.' });
        }

        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ message: 'User not found.' });

        let trades = [];
        try { trades = JSON.parse(user.recentTrades || '[]'); } catch (e) { }

        const tradeIndex = trades.findIndex(t => t.id === tradeId);
        if (tradeIndex === -1) return res.status(404).json({ message: 'Trade not found.' });
        
        const trade = trades[tradeIndex];
        if (trade.status === 'Closed') return res.status(400).json({ message: 'Trade already closed.' });

        // P/L CALCULATION
        const entry = parseFloat(trade.entryPrice);
        const exit = parseFloat(currentPrice);
        const amount = parseCurrency(trade.amount);
        const leverage = parseFloat(trade.leverage) || 1;
        
        let pnlPercentage = 0;
        if (trade.side === 'BUY') {
            pnlPercentage = (exit - entry) / entry;
        } else {
            pnlPercentage = (entry - exit) / entry;
        }

        const earnings = pnlPercentage * amount * leverage;
        const totalReturn = amount + earnings;

        // Update User Financials
        const oldBalance = parseCurrency(user.accountBalance);
        const oldProfits = parseCurrency(user.profits);

        const newAccountBalance = oldBalance + totalReturn;
        const newProfits = oldProfits + earnings;

        user.accountBalance = formatCurrency(newAccountBalance);
        user.profits = formatCurrency(newProfits);

        // Rebase totalDepositedUSD to include profits so the ETH fluctuation
        // applies to the full enriched portfolio going forward.
        // Only add positive earnings (losses stay, don't deflate the base separately).
        if (earnings > 0) {
            user.totalDepositedUSD = (user.totalDepositedUSD || 0) + earnings;
        }

        // Update Trade status
        trade.status = 'Closed';
        trade.exitPrice = exit.toString();
        trade.earnings = formatCurrency(earnings);
        trade.dateClosed = new Date().toLocaleDateString('en-GB');

        user.recentTrades = JSON.stringify(trades);

        // Create Transaction Record
        const profitTrx = new Transaction({
            userId,
            type: 'Trade_Profit',
            amount: totalReturn, // Total returned (Principal + P&L)
            status: 'Completed',
            description: `Closed ${trade.pair} | P/L: ${trade.earnings}`
        });

        await user.save();
        await profitTrx.save();

        console.log(`\n📊 [TRADE CLOSED] ===================================`);
        console.log(`   User    : ${user.fullName}`);
        console.log(`   Pair    : ${trade.pair} | Side: ${trade.side}`);
        console.log(`   Earnings: ${trade.earnings}`);
        console.log(`   Balance : ${user.accountBalance} | Profits: ${user.profits}`);
        console.log(`====================================================\n`);

        res.json({
            message: `Trade closed. Earnings: ${trade.earnings}`,
            earnings: trade.earnings,
            newBalance: user.accountBalance,
            newProfits: user.profits
        });

    } catch (err) {
        res.status(500).json({ message: 'Server error closing trade', error: err.message });
    }
});

// --- POST Convert USD to Crypto ---
app.post('/api/user/convert', authenticateToken, async (req, res) => {
    try {
        const { userId, from, to, amount, targetAmount } = req.body;

        if (!userId || !from || !to || !amount || !targetAmount) {
            return res.status(400).json({ message: 'Missing conversion details.' });
        }

        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ message: 'User not found.' });

        const currentUSD = parseCurrency(user.accountBalance);
        const amountNum = parseFloat(amount);

        if (amountNum > currentUSD) {
            return res.status(400).json({ message: 'Deposit in your account' });
        }

        // Deduct USD
        user.accountBalance = formatCurrency(currentUSD - amountNum);

        // Initialize balances if not exists
        if (!user.balances) user.balances = new Map();
        
        // Add Crypto
        const currentCrypto = user.balances.get(to) || 0;
        user.balances.set(to, currentCrypto + parseFloat(targetAmount));

        await user.save();

        // Create Transaction
        const convertTrx = new Transaction({
            userId,
            type: 'Conversion',
            amount: -amountNum,
            status: 'Completed',
            description: `Converted ${formatCurrency(amountNum)} to ${targetAmount} ${to}`
        });
        await convertTrx.save();

        res.json({ 
            message: `Successfully converted ${formatCurrency(amountNum)} to ${to}`,
            accountBalance: user.accountBalance,
            balances: Object.fromEntries(user.balances)
        });
    } catch (error) {
        console.error('Conversion error:', error);
        res.status(500).json({ message: 'Internal server error.' });
    }
});

// --- POST upload deposit proof (User) ---
app.post('/api/deposit/upload-proof', async (req, res) => {
    try {
        const { depositId, proofImage } = req.body;
        if (!depositId || !proofImage) return res.status(400).json({ message: 'depositId and proofImage are required.' });

        const deposit = await Deposit.findById(depositId);
        if (!deposit) return res.status(404).json({ message: 'Deposit record not found.' });

        deposit.proofImage = proofImage;
        await deposit.save();

        console.log(`\n📸 [PROOF UPLOADED] ================================`);
        console.log(`   User   : ${deposit.userName} (${deposit.userEmail})`);
        console.log(`   Deposit ID: ${deposit._id}`);
        console.log(`====================================================\n`);

        res.json({ message: 'Proof of payment uploaded successfully.' });
    } catch (err) {
        res.status(500).json({ message: 'Error uploading proof', error: err.message });
    }
});

// --- POST confirm deposit (User clicks "I Have Made This Deposit") ---
app.post('/api/deposit/confirm', async (req, res) => {
    try {
        const { depositId } = req.body;
        if (!depositId) return res.status(400).json({ message: 'depositId is required.' });

        const deposit = await Deposit.findById(depositId);
        if (!deposit) return res.status(404).json({ message: 'Deposit record not found.' });

        // deposit.status = 'confirmed'; // Removed: Only Admin should set this
        deposit.confirmedAt = new Date(); // Track user signed time
        await deposit.save();

        console.log(`\n✅ [DEPOSIT CONFIRMED] ==============================`);
        console.log(`   User   : ${deposit.userName} (${deposit.userEmail})`);
        console.log(`   Amount : $${deposit.amount}`);
        console.log(`   Method : ${deposit.method}`);
        console.log(`   ID     : ${deposit._id}`);
        console.log(`   Time   : ${new Date().toLocaleString()}`);
        console.log(`====================================================\n`);

        res.json({ message: 'Deposit confirmed successfully.' });
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// --- POST settle deposit (Admin approves/rejects) ---
app.post('/api/admin/settle-deposit', authenticateToken, isAdmin, async (req, res) => {
    try {
        const { depositId, action } = req.body;
        if (!depositId || !action) return res.status(400).json({ message: 'depositId and action are required.' });

        const deposit = await Deposit.findById(depositId);
        if (!deposit) return res.status(404).json({ message: 'Deposit record not found.' });

        if (deposit.status === 'confirmed' || deposit.status === 'rejected') {
            return res.status(400).json({ message: 'Deposit already settled.' });
        }

        if (action === 'approve') {
            const user = await User.findById(deposit.userId);
            if (!user) return res.status(404).json({ message: 'Owner of this deposit not found.' });

            // Financial Update
            const depositAmount = parseFloat(deposit.amount);
            const currentBalance = parseCurrency(user.accountBalance);
            const currentSales = parseCurrency(user.totalSales);

            // Fetch live ETH price at the moment of approval
            let currentEthPrice = 0;
            try {
                const ethRes = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd');
                const ethData = await ethRes.json();
                if (ethData.ethereum && ethData.ethereum.usd) {
                    currentEthPrice = ethData.ethereum.usd;
                }
            } catch (err) {
                console.error("Backend ETH price fetch failed, using fallback:", err.message);
                currentEthPrice = 3300; // Sensible default fallback
            }

            // Sync benchmark fields
            user.accountBalance = formatCurrency(currentBalance + depositAmount);
            user.totalSales = formatCurrency(currentSales + depositAmount);
            user.totalDepositedUSD = (user.totalDepositedUSD || 0) + depositAmount;
            
            // Update ETH benchmark price (Weighted average or just latest?)
            // We'll update it to current price if it's the first deposit, 
            // or keep it simple by assigning the latest entry price for the whole portfolio 
            // to simulate the user "buying into" the fund at the current rate.
            user.ethPriceAtDeposit = currentEthPrice; 
            user.withdrawalStatus = 'None'; // Reset withdrawal status on new deposit
            user.lockedAmount = 0;

            deposit.status = 'confirmed';
            deposit.confirmedAt = new Date();

            // Create Transaction Record
            const settleTrx = new Transaction({
                userId: deposit.userId,
                type: 'Deposit',
                amount: depositAmount,
                status: 'Completed',
                description: `Deposit processed successfully`
            });

            await user.save();
            await deposit.save();
            await settleTrx.save();

            // Referral Bonus Logic (10% of deposit)
            if (user.referredBy) {
                const referrer = await User.findOne({ referralId: user.referredBy });
                if (referrer) {
                    const bonusAmount = depositAmount * 0.1;
                    const referrerBalance = parseCurrency(referrer.accountBalance);
                    const referrerProfits = parseCurrency(referrer.profits);
                    
                    referrer.accountBalance = formatCurrency(referrerBalance + bonusAmount);
                    referrer.profits = formatCurrency(referrerProfits + bonusAmount);
                    await referrer.save();

                    const bonusTrx = new Transaction({
                        userId: referrer._id,
                        type: 'Referral_Bonus',
                        amount: bonusAmount,
                        status: 'Completed',
                        description: `Referral Bonus from ${user.fullName}'s deposit`
                    });
                    await bonusTrx.save();
                    console.log(`🎁 [REFERRAL BONUS] $${bonusAmount} sent to Referrer: ${referrer.fullName}`);
                }
            }

            console.log(`\n💎 [SETTLEMENT: APPROVED] ===========================`);
            console.log(`   User   : ${user.fullName} (${user.email})`);
            console.log(`   Amount : $${depositAmount}`);
            console.log(`   New Bal: ${user.accountBalance}`);
            console.log(`====================================================\n`);

            res.json({ message: 'Deposit successfully approved and settled.', newBalance: user.accountBalance });
        } else if (action === 'reject') {
            deposit.status = 'rejected';
            await deposit.save();
            res.json({ message: 'Deposit request has been rejected.' });
        } else {
            res.status(400).json({ message: 'Invalid settlement action.' });
        }
    } catch (err) {
        res.status(500).json({ message: 'Settlement Error', error: err.message });
    }
});

// --- POST lock withdrawal balance (User) ---
app.post('/api/withdraw/lock', authenticateToken, async (req, res) => {
    try {
        const { userId, lockedAmount } = req.body;
        if (!userId || isNaN(lockedAmount)) return res.status(400).json({ message: 'userId and valid lockedAmount are required.' });

        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ message: 'User not found.' });

        user.withdrawalStatus = 'Locked';
        user.lockedAmount = parseFloat(lockedAmount);
        
        // When locked, the accountBalance string should reflect this fixed amount
        user.accountBalance = formatCurrency(user.lockedAmount);

        // Create Transaction Record
        const withdrawTrx = new Transaction({
            userId,
            type: 'Withdrawal',
            amount: user.lockedAmount,
            status: 'Pending',
            description: `Withdrawal request initiated and value locked`
        });
        
        await user.save();
        await withdrawTrx.save();

        console.log(`\n🔒 [WITHDRAWAL LOCKED] ============================`);
        console.log(`   User   : ${user.fullName}`);
        console.log(`   Amount : $${user.lockedAmount.toLocaleString()}`);
        console.log(`   Time   : ${new Date().toLocaleString()}`);
        console.log(`====================================================\n`);

        res.json({ message: 'Withdrawal value locked successfully.', lockedAmount: user.lockedAmount });
    } catch (err) {
        res.status(500).json({ message: 'Error locking withdrawal', error: err.message });
    }
});

// --- GET all deposits (Admin) ---
app.get('/api/admin/deposits', authenticateToken, isAdmin, async (req, res) => {
    try {
        const deposits = await Deposit.find().sort({ createdAt: -1 }).limit(100);
        res.json(deposits);
    } catch (err) {
        res.status(500).json({ message: 'Error fetching deposits', error: err.message });
    }
});

// --- 4. Registration Route (Sends Code) ---
app.post('/api/register', async (req, res) => {
    try {
        let { fullName, email, password, referredBy, country, timezone } = req.body;
        if (email) email = email.trim().toLowerCase();
        
        if (!fullName || !email || !password) return res.status(400).json({ message: 'All fields are required.' });

        const existingUser = await User.findOne({ email });
        if (existingUser) return res.status(400).json({ message: 'Operator already exists.' });

        const hashedPassword = await bcrypt.hash(password, 10);
        const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();
        
        // Generate Unique Referral ID
        const referralId = Math.random().toString(36).substring(2, 8).toUpperCase();

        const newUser = new User({
            fullName,
            email,
            password: hashedPassword,
            verificationCode,
            referralId,
            referredBy: referredBy || null,
            country: country || '',
            timezone: timezone || 'UTC'
        });

        // If referred, increment referrer count
        if (referredBy) {
            await User.findOneAndUpdate({ referralId: referredBy }, { $inc: { referralsCount: 1 } });
        }

        await newUser.save();

        // Generate token immediately so frontend can log them in
        const token = jwt.sign(
            { id: newUser._id },
            process.env.JWT_SECRET,
            { expiresIn: '24h' }
        );

        // Send the email
        const mailOptions = {
            from: `"BEX Broker" <${process.env.EMAIL_USER}>`,
            to: email,
            subject: 'BEX Terminal - Verification Code',
            html: `
                <div style="font-family: sans-serif; padding: 20px; background: #0b0e11; color: #ffffff; border-radius: 10px;">
                    <h2 style="color: #2ebd67;">BEX Terminal Activation</h2>
                    <p>Your institutional trading profile is ready for initialization.</p>
                    <p>Use the access code below to verify your network email:</p>
                    <h1 style="background: #1e2329; padding: 10px; text-align: center; border: 1px solid #2ebd67; color: #2ebd67; letter-spacing: 5px;">${verificationCode}</h1>
                    <p style="font-size: 0.8rem; color: #848e9c;">If you did not request this, please ignore this email.</p>
                </div>
            `
        };

        await transporter.sendMail(mailOptions);

        res.status(201).json({ message: 'Verification code sent to email.' });

    } catch (error) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
});

// --- 5. Verification Route ---
app.post('/api/verify', async (req, res) => {
    try {
        const { email, code } = req.body;

        const user = await User.findOne({ email });
        if (!user) return res.status(400).json({ message: "User not found." });

        if (user.verificationCode !== code) {
            return res.status(400).json({ message: "Invalid or expired code." });
        }

        user.isVerified = true;
        user.verificationCode = undefined; // Remove code after success
        await user.save();

        const token = jwt.sign(
            { id: user._id },
            process.env.JWT_SECRET,
            { expiresIn: '24h' }
        );

        res.status(200).json({
            message: "Account verified successfully!",
            token,
            user: {
                id: user._id,
                fullName: user.fullName,
                email: user.email,
                role: user.role,
                country: user.country || '',
                timezone: user.timezone || 'UTC',
                profilePicture: user.profilePicture || ''
            }
        });

    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
});

// --- 6. Login Route (Checks if Verified) ---
app.post('/api/login', async (req, res) => {
    console.log(`\n🔑 [LOGIN REQUEST] ${req.body.email}`);
    try {
        let { email, password } = req.body;
        if (email) email = email.trim().toLowerCase();

        const user = await User.findOne({ email });
        if (!user) {
            console.log(`❌ [LOGIN FAILED] User not found: ${email}`);
            return res.status(400).json({ message: 'Invalid credentials.' });
        }

        // Only allow login if verified
        if (!user.isVerified) {
            return res.status(401).json({ message: 'Please verify your email before logging in.' });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(400).json({ message: 'Access denied. Incorrect password.' });
        }

        const token = jwt.sign(
            { id: user._id },
            process.env.JWT_SECRET,
            { expiresIn: '24h' }
        );

        res.json({
            message: 'Authentication successful',
            token,
            user: {
                id: user._id,
                fullName: user.fullName,
                email: user.email,
                role: user.role,
                country: user.country || '',
                timezone: user.timezone || 'UTC',
                profilePicture: user.profilePicture || ''
            }
        });

    } catch (error) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
});

// --- Forgot Password Route ---
app.post('/api/forgot-password', async (req, res) => {
    try {
        let { email } = req.body;
        if (email) email = email.trim().toLowerCase();
        
        console.log(`\n📧 [FORGOT PASSWORD REQUEST] ${email}`);

        if (!email) return res.status(400).json({ message: 'Email is required.' });

        const user = await User.findOne({ email });
        if (!user) {
            console.log(`❌ [FORGOT PW FAILED] User not found: ${email}`);
            return res.status(404).json({ message: 'No account found with this email.' });
        }
        
        console.log(`✅ [FORGOT PW] User found: ${user.fullName} (${email})`);

        const resetCode = Math.floor(100000 + Math.random() * 900000).toString();
        user.verificationCode = resetCode;
        await user.save();

        const mailOptions = {
            from: `"BEX Broker" <${process.env.EMAIL_USER}>`,
            to: email,
            subject: 'BEX Terminal - Password Reset Code',
            html: `
                <div style="font-family: sans-serif; padding: 20px; background: #0b0e11; color: #ffffff; border-radius: 10px;">
                    <h2 style="color: #2ebd67;">Password Reset Request</h2>
                    <p>We received a request to reset your BEX Terminal password.</p>
                    <p>Use the code below to complete the reset process:</p>
                    <h1 style="background: #1e2329; padding: 10px; text-align: center; border: 1px solid #2ebd67; color: #2ebd67; letter-spacing: 5px;">${resetCode}</h1>
                    <p style="font-size: 0.8rem; color: #848e9c;">If you did not request this, please ignore this email and your password will remain unchanged.</p>
                </div>
            `
        };

        await transporter.sendMail(mailOptions);
        console.log(`📨 [FORGOT PW] Reset code sent to ${email}`);
        res.status(200).json({ message: 'Password reset code sent to email.' });

    } catch (error) {
        console.error(`🚨 [FORGOT PW ERROR] ${error.message}`);
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
});

// --- Reset Password Route ---
app.post('/api/reset-password', async (req, res) => {
    try {
        let { email, code, newPassword } = req.body;
        if (email) email = email.trim().toLowerCase();
        
        console.log(`\n🔄 [RESET PASSWORD REQUEST] ${email}`);

        if (!email || !code || !newPassword) {
            return res.status(400).json({ message: 'Email, code, and new password are required.' });
        }

        const user = await User.findOne({ email });
        if (!user) {
            console.log(`❌ [RESET PW FAILED] User not found: ${email}`);
            return res.status(404).json({ message: "User not found." });
        }

        if (user.verificationCode !== code) {
            console.log(`❌ [RESET PW FAILED] Invalid code for ${email}: expected ${user.verificationCode}, got ${code}`);
            return res.status(400).json({ message: "Invalid or expired reset code." });
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);
        user.password = hashedPassword;
        user.verificationCode = undefined; // Clear code
        user.isVerified = true; // Auto-verify if they reset via email
        await user.save();

        console.log(`✅ [RESET PW SUCCESS] Password updated for ${email}`);
        res.status(200).json({ message: "Password updated successfully! You can now log in." });

    } catch (error) {
        console.error(`🚨 [RESET PW ERROR] ${error.message}`);
        res.status(500).json({ message: "Server error", error: error.message });
    }
});

// --- API for Bot Capital Allocation / Deallocation ---
app.post('/api/user/bot-action', authenticateToken, async (req, res) => {
    try {
        const { userId, botName, capital, action } = req.body;
        if (!userId || !capital || !action) return res.status(400).json({ message: 'Missing parameters.' });

        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ message: 'User not found' });

        const capValue = parseFloat(capital);
        let currentBalance = parseCurrency(user.accountBalance);

        if (action === 'start') {
            if (currentBalance < capValue) {
                return res.status(400).json({ message: 'Insufficient funds for this bot allocation.' });
            }
            currentBalance -= capValue;
            
            const trx = new Transaction({
                userId,
                type: 'Bot_Allocation',
                amount: capValue,
                status: 'Completed',
                description: `Capital Allocated to ${botName}`
            });
            await trx.save();
        } else if (action === 'stop') {
            // Refund capital back
            currentBalance += capValue;
            
            const trx = new Transaction({
                userId,
                type: 'Bot_Deallocation',
                amount: capValue,
                status: 'Completed',
                description: `Capital Returned from ${botName}`
            });
            await trx.save();
        }

        user.accountBalance = formatCurrency(currentBalance);
        await user.save();

        res.json({
            message: `Bot ${action} successful.`,
            newBalance: user.accountBalance
        });
    } catch (err) {
        res.status(500).json({ message: 'Server error processing bot action', error: err.message });
    }
});

// --- API for Bot Trading Simulation ---
app.post('/api/user/bot-trade', authenticateToken, async (req, res) => {
    try {
        const { userId, botName, capital, pair } = req.body;
        if (!userId || !capital) return res.status(400).json({ message: 'Missing bot trade parameters.' });

        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ message: 'User not found.' });

        const capValue = parseFloat(capital);
        
        // Randomly simulate a positive yield (80% chance of win, 20% tiny loss) to trend upward.
        const isWin = Math.random() > 0.15;
        let pnlPercentage = 0;
        
        if (isWin) {
            pnlPercentage = (Math.random() * 0.02) + 0.005; // Win 0.5% to 2.5% per trade
        } else {
            pnlPercentage = -(Math.random() * 0.01) - 0.002; // Lose 0.2% to 1.2% per trade
        }

        const earnings = capValue * pnlPercentage;
        
        // Update user financials
        const oldBalance = parseCurrency(user.accountBalance);
        const oldProfits = parseCurrency(user.profits);

        const newAccountBalance = oldBalance + earnings; // Since it's automated, we just add/subtract the PNL to their balance instantly
        const newProfits = oldProfits + earnings;

        user.accountBalance = formatCurrency(newAccountBalance);
        user.profits = formatCurrency(newProfits);
        
        if (earnings > 0) {
           user.totalDepositedUSD = (user.totalDepositedUSD || 0) + earnings; // Adjust base for ETH calculation
        }

        const tradeId = '#' + Math.floor(100000 + Math.random() * 900000);
        const tradedPair = pair || 'BTC/USD';
        const side = Math.random() > 0.5 ? 'BUY' : 'SELL';

        const closedTrade = {
            id: tradeId,
            pair: tradedPair,
            amount: '$' + capValue.toLocaleString(),
            side: side,
            leverage: 'BOT',
            entryPrice: 'Auto',
            exitPrice: 'Auto',
            status: 'Closed',
            earnings: formatCurrency(earnings),
            date: new Date().toLocaleDateString('en-GB'),
            dateClosed: new Date().toLocaleDateString('en-GB')
        };

        let trades = [];
        try { trades = JSON.parse(user.recentTrades || '[]'); } catch (e) { }
        trades.unshift(closedTrade);
        user.recentTrades = JSON.stringify(trades);

        const profitTrx = new Transaction({
            userId,
            type: 'Trade_Profit',
            amount: Math.abs(earnings),
            status: 'Completed',
            description: `${botName} Auto Trade | ${isWin ? 'Profit' : 'Loss'}`
        });

        await user.save();
        await profitTrx.save();

        res.json({
            message: `Bot executed trade. P/L: ${formatCurrency(earnings)}`,
            earnings: formatCurrency(earnings),
            newBalance: user.accountBalance,
            newProfits: user.profits,
            trade: closedTrade
        });

    } catch (err) {
        res.status(500).json({ message: 'Server error processing bot trade', error: err.message });
    }
});

// =====================================================================
// --- WITHDRAWAL REQUEST SCHEMA & ROUTES ---
// =====================================================================

const withdrawalRequestSchema = new mongoose.Schema({
    userId:     { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    userName:   { type: String },
    userEmail:  { type: String },
    amount:     { type: Number, required: true },
    method:     { type: String, enum: ['crypto', 'bank'], required: true },
    asset:      { type: String }, // e.g. BTC, ETH, USDT, USD
    destination: { type: String }, // wallet address or bank details string
    // Admin can override the destination
    editedDestination: { type: String, default: '' },
    status:     { type: String, default: 'pending', enum: ['pending', 'accepted', 'rejected'] },
    adminNote:  { type: String, default: '' },
    createdAt:  { type: Date, default: Date.now },
    settledAt:  { type: Date }
});

const WithdrawalRequest = mongoose.model('WithdrawalRequest', withdrawalRequestSchema);

// --- POST submit withdrawal request (User) ---
app.post('/api/withdraw/request', authenticateToken, async (req, res) => {
    try {
        const { userId, amount, method, asset, destination } = req.body;
        if (!userId || !amount || !method || !destination) {
            return res.status(400).json({ message: 'Missing required fields.' });
        }

        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ message: 'User not found.' });

        const amountNum = parseFloat(amount);
        const currentBalance = parseCurrency(user.accountBalance);

        if (amountNum <= 0) return res.status(400).json({ message: 'Invalid amount.' });
        if (amountNum > currentBalance) return res.status(400).json({ message: 'Insufficient balance.' });

        const request = new WithdrawalRequest({
            userId,
            userName: user.fullName,
            userEmail: user.email,
            amount: amountNum,
            method,
            asset: asset || (method === 'bank' ? 'USD' : 'USDT'),
            destination,
            status: 'pending'
        });

        await request.save();

        console.log(`\n💸 [WITHDRAWAL REQUESTED] ===========================`);
        console.log(`   User   : ${user.fullName} (${user.email})`);
        console.log(`   Amount : $${amountNum.toLocaleString()}`);
        console.log(`   Method : ${method} | Asset: ${asset}`);
        console.log(`   To     : ${destination}`);
        console.log(`====================================================\n`);

        res.status(201).json({ message: 'Withdrawal request submitted successfully.', requestId: request._id });
    } catch (err) {
        res.status(500).json({ message: 'Server error submitting withdrawal', error: err.message });
    }
});

// --- GET user's own withdrawal requests ---
app.get('/api/withdraw/my-requests', authenticateToken, async (req, res) => {
    try {
        const { userId } = req.query;
        if (!userId) return res.status(400).json({ message: 'userId is required.' });
        const requests = await WithdrawalRequest.find({ userId }).sort({ createdAt: -1 }).limit(20);
        res.json(requests);
    } catch (err) {
        res.status(500).json({ message: 'Error fetching requests', error: err.message });
    }
});

// --- GET all withdrawal requests (Admin) ---
app.get('/api/admin/withdrawals', authenticateToken, isAdmin, async (req, res) => {
    try {
        const requests = await WithdrawalRequest.find().sort({ createdAt: -1 }).limit(200);
        res.json(requests);
    } catch (err) {
        res.status(500).json({ message: 'Error fetching withdrawal requests', error: err.message });
    }
});

// --- POST admin action: accept / reject / pending ---
app.post('/api/admin/withdrawals/action', authenticateToken, isAdmin, async (req, res) => {
    try {
        const { requestId, action, adminNote } = req.body;
        if (!requestId || !action) return res.status(400).json({ message: 'requestId and action are required.' });
        if (!['accepted', 'rejected', 'pending'].includes(action)) {
            return res.status(400).json({ message: 'Invalid action. Must be accepted, rejected, or pending.' });
        }

        const wr = await WithdrawalRequest.findById(requestId);
        if (!wr) return res.status(404).json({ message: 'Withdrawal request not found.' });

        wr.status = action;
        if (adminNote !== undefined) wr.adminNote = adminNote;
        if (action === 'accepted') wr.settledAt = new Date();

        // If accepting, deduct from user balance
        if (action === 'accepted') {
            const user = await User.findById(wr.userId);
            if (user) {
                const currentBalance = parseCurrency(user.accountBalance);
                const currentPurchases = parseCurrency(user.totalPurchases);
                
                const newBalance = Math.max(0, currentBalance - wr.amount);
                user.accountBalance = formatCurrency(newBalance);
                user.totalPurchases = formatCurrency(currentPurchases + wr.amount);

                const trx = new Transaction({
                    userId: wr.userId,
                    type: 'Withdrawal',
                    amount: wr.amount,
                    status: 'Completed',
                    description: `Withdrawal processed | ${wr.method.toUpperCase()} | ${wr.asset}`,
                    destination: wr.editedDestination || wr.destination,
                    walletAddress: wr.editedDestination || wr.destination
                });

                await user.save();
                await trx.save();
            }
        } else if (action === 'rejected') {
            const user = await User.findById(wr.userId);
            if (user) {
                const trx = new Transaction({
                    userId: wr.userId,
                    type: 'Withdrawal',
                    amount: wr.amount,
                    status: 'Failed',
                    description: `Withdrawal rejected | ${wr.method.toUpperCase()} | ${wr.asset}`,
                    destination: wr.editedDestination || wr.destination,
                    walletAddress: wr.editedDestination || wr.destination
                });
                await trx.save();
            }
        }

        await wr.save();

        console.log(`\n⚙️ [WITHDRAWAL ACTION] ================================`);
        console.log(`   Action   : ${action.toUpperCase()}`);
        console.log(`   User     : ${wr.userName}`);
        console.log(`   Amount   : $${wr.amount.toLocaleString()}`);
        console.log(`====================================================\n`);

        res.json({ message: `Withdrawal request ${action} successfully.` });
    } catch (err) {
        res.status(500).json({ message: 'Error processing action', error: err.message });
    }
});

// --- POST admin edit withdrawal destination ---
app.post('/api/admin/withdrawals/edit-destination', authenticateToken, isAdmin, async (req, res) => {
    try {
        const { requestId, editedDestination } = req.body;
        if (!requestId || !editedDestination) {
            return res.status(400).json({ message: 'requestId and editedDestination are required.' });
        }

        const wr = await WithdrawalRequest.findById(requestId);
        if (!wr) return res.status(404).json({ message: 'Withdrawal request not found.' });

        wr.editedDestination = editedDestination;
        await wr.save();

        res.json({ message: 'Destination updated successfully.', editedDestination });
    } catch (err) {
        res.status(500).json({ message: 'Error updating destination', error: err.message });
    }
});

// --- POST Purchase Investment Plan (User) ---
app.post('/api/user/purchase-plan', authenticateToken, async (req, res) => {
    try {
        const { userId, planName, amount } = req.body;
        if (!userId || !planName || !amount) {
            return res.status(400).json({ message: 'Missing purchase details.' });
        }

        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ message: 'User not found.' });

        const purchaseAmount = parseFloat(amount);
        const currentBalance = parseCurrency(user.accountBalance);

        if (purchaseAmount > currentBalance) {
            return res.status(400).json({ message: 'Insufficient funds for this plan.' });
        }

        // Deduct balance
        const newBalance = currentBalance - purchaseAmount;
        user.accountBalance = formatCurrency(newBalance);
        
        // Update total sales (active capital)
        const currentSales = parseCurrency(user.totalSales);
        user.totalSales = formatCurrency(currentSales + purchaseAmount);

        // Create Transaction
        const purchaseTrx = new Transaction({
            userId,
            type: 'Plan_Purchase',
            amount: -purchaseAmount,
            status: 'Completed',
            description: `Purchased Investment Plan: ${planName}`
        });

        await user.save();
        await purchaseTrx.save();

        console.log(`\n📦 [PLAN PURCHASED] ================================`);
        console.log(`   User   : ${user.fullName}`);
        console.log(`   Plan   : ${planName}`);
        console.log(`   Amount : $${purchaseAmount.toLocaleString()}`);
        console.log(`====================================================\n`);

        res.json({ 
            message: `Successfully purchased ${planName} plan!`, 
            accountBalance: user.accountBalance,
            totalSales: user.totalSales
        });
    } catch (err) {
        res.status(500).json({ message: 'Error purchasing plan', error: err.message });
    }
});

// --- POST Admin Inject Trade (Admin) ---
app.post('/api/admin/inject-trade', authenticateToken, isAdmin, async (req, res) => {
    try {
        const { userId, tradeData } = req.body;
        if (!userId || !tradeData) return res.status(400).json({ message: 'Missing userId or tradeData.' });

        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ message: 'User not found.' });

        const { pair, amount, side, status, earnings, leverage, entryPrice } = tradeData;

        const newTrade = {
            id: '#' + Math.floor(100000 + Math.random() * 900000),
            pair: pair || 'BTC/USD',
            amount: formatCurrency(parseFloat(amount || 0)),
            side: (side || 'BUY').toUpperCase(),
            leverage: (leverage || '1').toString().replace(/[^0-9.-]+/g, ''),
            entryPrice: (entryPrice || '0').toString(),
            status: status || 'Closed',
            date: new Date().toLocaleDateString('en-GB')
        };

        if (newTrade.status === 'Closed') {
            newTrade.exitPrice = (parseFloat(entryPrice || 0) * 1.05).toString(); // Simulated exit
            newTrade.earnings = formatCurrency(parseFloat(earnings || 0));
            newTrade.dateClosed = new Date().toLocaleDateString('en-GB');

            // Update user stats if injecting a closed trade
            const gain = parseFloat(earnings || 0);
            const principal = parseFloat(amount || 0);
            
            const currentBalance = parseCurrency(user.accountBalance);
            const currentProfits = parseCurrency(user.profits);

            user.accountBalance = formatCurrency(currentBalance + gain + principal);
            user.profits = formatCurrency(currentProfits + gain);
        } else {
            // If injecting an open trade, deduct principal from balance
            const principal = parseFloat(amount || 0);
            const currentBalance = parseCurrency(user.accountBalance);
            user.accountBalance = formatCurrency(currentBalance - principal);
        }

        let trades = [];
        try { trades = JSON.parse(user.recentTrades || '[]'); } catch (e) { }
        trades.unshift(newTrade);
        user.recentTrades = JSON.stringify(trades);

        await user.save();

        res.json({ message: 'Trade injected successfully!', user });
    } catch (err) {
        res.status(500).json({ message: 'Error injecting trade', error: err.message });
    }
});

// --- Ping Route for Connectivity Check ---
app.get('/api/ping', (req, res) => {
    res.json({ status: 'online', time: new Date().toISOString() });
});

// --- 7. Start Server ---
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`🚀 Server flying on port ${PORT}`);
    console.log(`📡 Terminal Protocol: v7.4 Active`);
});

