 const axios = require('axios');

const API = 'http://localhost:5000';

async function testSync() {
    console.log('🚀 Starting Verification Script...');
    try {
        console.log('--- Step 1: Fetch current stats ---');
        const res1 = await axios.get(`${API}/api/dashboard-stats`);
        const data1 = res1.data;
        console.log('Current Deposit:', data1.totalSales);

        const newValue = '$' + Math.floor(Math.random() * 1000000);
        console.log(`\n--- Step 2: Update stats (Simulate Admin) to ${newValue} ---`);
        const res2 = await axios.post(`${API}/api/admin/dashboard-stats`, { 
            ...data1, 
            totalSales: newValue 
        });
        console.log('Update response:', res2.data.message);

        console.log('\n--- Step 3: Fetch again to verify (with cache-buster) ---');
        const res3 = await axios.get(`${API}/api/dashboard-stats?t=${Date.now()}`);
        const data3 = res3.data;
        console.log('New Deposit:', data3.totalSales);

        if (data3.totalSales === newValue) {
            console.log('\n✅ VERIFICATION SUCCESS: Data updated and retrieved correctly!');
        } else {
            console.log('\n❌ VERIFICATION FAILED: Data mismatch!');
        }
    } catch (err) {
        console.error('❌ Error during verification:', err.message);
        if (err.response) {
            console.error('Response data:', err.response.data);
            console.error('Response status:', err.response.status);
        }
        console.log('Note: Ensure the backend server is running on port 5000.');
    }
}

testSync();
