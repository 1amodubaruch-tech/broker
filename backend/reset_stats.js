const mongoose = require('mongoose');
require('dotenv').config();

const MONGO_URI = process.env.MONGO_URI || "mongodb://localhost:27017/broker-app";

const dashboardStatsSchema = new mongoose.Schema({
    totalSales:     { type: String, default: '$0.00' },
    totalPurchases: { type: String, default: '$0.00' },
    totalPaid:      { type: String, default: '$0.00' },
    profits:        { type: String, default: '$0.00' },
    earnings:       { type: String, default: '$0.00' },
    losses:         { type: String, default: '$0.00' },
    withdrawals:    { type: String, default: '$0.00' },
    fees:           { type: String, default: '$0.00' },
    netPnl:         { type: String, default: '+0%'   },
    recentTrades:   { type: String, default: '[]'    },
    updatedAt:      { type: Date,   default: Date.now }
});

const DashboardStats = mongoose.model('DashboardStats', dashboardStatsSchema);

async function resetStats() {
    try {
        await mongoose.connect(MONGO_URI);
        console.log('Connected to MongoDB');

        const zeroStats = {
            totalSales: '$0.00',
            totalPurchases: '$0.00',
            totalPaid: '$0.00',
            profits: '$0.00',
            earnings: '$0.00',
            losses: '$0.00',
            withdrawals: '$0.00',
            fees: '$0.00',
            netPnl: '+0%',
            recentTrades: '[]',
            updatedAt: new Date()
        };

        await DashboardStats.deleteMany({});
        await new DashboardStats(zeroStats).save();

        console.log('✅ Global dashboard stats have been reset to $0.00');
        process.exit(0);
    } catch (err) {
        console.error('Error:', err);
        process.exit(1);
    }
}

resetStats();
