import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Save, RefreshCw, Plus, Trash2, ShieldCheck, AlertCircle,
    LayoutDashboard, Activity, Database, List, ArrowLeft, Mail,
    DollarSign, PieChart, TrendingUp, TrendingDown, Clock, Users as UsersIcon,
    ArrowDownToLine, CheckCircle2, Hourglass, Search, Wallet, XCircle,
    ArrowUpRight, Edit3, Check, Menu, X, Sun, Moon
} from 'lucide-react';
import './AdminDashboard.css';
import API_BASE_URL from '../config';
import { useTheme } from '../context/ThemeContext';

const API = API_BASE_URL;

const defaultStats = {
    fullName: '',
    email: '',
    totalSales: '$0.00',
    totalPurchases: '$0.00',
    profits: '$0.00',
    accountBalance: '$0.00',
    recentTrades: [],
    role: 'user',
    depositAddress: '',
    activePackage: {
        name: null,
        amount: 0,
        profit: '$0.00',
        status: 'Active'
    }
};

const parseCurrency = (str) => {
    if (!str) return 0;
    return Number(str.toString().replace(/[$,]/g, '')) || 0;
};

const formatCurrency = (num) => {
    return '$' + Number(num).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const Field = ({ label, name, value, onChange, placeholder, icon: Icon, type = 'text', compact = false }) => (
    <div className={`admin-field-group ${compact ? 'compact' : ''}`}>
        {label && !compact && (
            <label>
                {Icon && <Icon size={14} />} {label}
            </label>
        )}
        <div className="admin-input-wrapper">
            <input
                type={type}
                name={name}
                value={value || ''}
                placeholder={placeholder}
                onChange={e => {
                    let val = e.target.value;
                    const currencyFields = ['totalSales', 'totalPurchases', 'profits', 'accountBalance'];
                    if (currencyFields.includes(name)) {
                        if (!val.startsWith('$')) {
                            val = '$' + val.replace(/^\$*/, '');
                        }
                    }
                    onChange(name, val);
                }}
            />
        </div>
    </div>
);

const AdminDashboard = () => {
    const navigate = useNavigate();
    const [stats, setStats] = useState(defaultStats);
    const [status, setStatus] = useState(null);
    const [loading, setLoading] = useState(false);
    const [activeSection, setActiveSection] = useState('Users');
    const { theme, setTheme } = useTheme();
    const isDark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    const [user, setUser] = useState(null);
    const [allUsers, setAllUsers] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedUser, setSelectedUser] = useState(null); // String ID
    const [selectedUserData, setSelectedUserData] = useState(null); // Object
    const [deposits, setDeposits] = useState([]);
    const [depositsLoading, setDepositsLoading] = useState(false);
    const [settleLoading, setSettleLoading] = useState(null); // ID of deposit being settled
    const [viewingProof, setViewingProof] = useState(null); // Base64 or null
    const [btcPrice, setBtcPrice] = useState(65000);
    const [withdrawals, setWithdrawals] = useState([]);
    const [withdrawalsLoading, setWithdrawalsLoading] = useState(false);
    const [actionLoading, setActionLoading] = useState(null); // requestId being acted on
    const [editingDestId, setEditingDestId] = useState(null); // requestId being edited
    const [editedDestValue, setEditedDestValue] = useState('');
    const [destSaving, setDestSaving] = useState(false);
    const [isUserModalOpen, setIsUserModalOpen] = useState(false);
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [modalTab, setModalTab] = useState('Account');
    const [injectTradeData, setInjectTradeData] = useState({
        pair: 'BTC/USD',
        amount: '',
        side: 'BUY',
        status: 'Closed',
        earnings: '',
        leverage: '1',
        entryPrice: ''
    });
    const [isInjecting, setIsInjecting] = useState(false);
    
    // Email Modal States
    const [showEmailModal, setShowEmailModal] = useState(false);
    const [emailSubject, setEmailSubject] = useState('');
    const [emailMessage, setEmailMessage] = useState('');
    const [isSendingEmail, setIsSendingEmail] = useState(false);
    
    // Global Platform States
    const [globalStats, setGlobalStats] = useState({ cryptoAddress: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh' });

    // Security Check - Verify Admin Portal Access
    useEffect(() => {
        const adminAccess = sessionStorage.getItem('adminPortalAccess');
        const accessTime = sessionStorage.getItem('adminAccessTime');
        
        // Check if admin portal access is valid (exists and less than 1 hour old)
        if (!adminAccess || !accessTime) {
            navigate('/bx-admin-secure-access-portal-v2024');
            return;
        }
        
        const now = new Date().getTime();
        const accessAge = now - parseInt(accessTime);
        const oneHourMs = 60 * 60 * 1000; // 1 hour
        
        if (accessAge > oneHourMs) {
            // Session expired, require re-authentication
            sessionStorage.removeItem('adminPortalAccess');
            sessionStorage.removeItem('adminAccessTime');
            navigate('/bx-admin-secure-access-portal-v2024');
        }
    }, [navigate]);

    // Fetch BTC price for conversion preview
    useEffect(() => {
        const fetchBtcPrice = async () => {
            try {
                const res = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd');
                const data = await res.json();
                if (data.bitcoin && data.bitcoin.usd) setBtcPrice(data.bitcoin.usd);
            } catch (err) { console.error('BTC Price fetch failed'); }
        };
        fetchBtcPrice();
    }, []);

    const formatToBtc = (usdString) => {
        if (!usdString) return '0.00000000';
        const usd = parseFloat(usdString.replace(/[^0-9.-]+/g, ""));
        if (isNaN(usd)) return '0.00000000';
        return (usd / btcPrice).toFixed(8);
    };

    const fetchDeposits = useCallback((token) => {
        setDepositsLoading(true);
        fetch(`${API}/api/admin/deposits?t=${Date.now()}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        })
            .then(r => r.json())
            .then(data => { if (Array.isArray(data)) setDeposits(data); })
            .catch(err => console.error('Error fetching deposits:', err))
            .finally(() => setDepositsLoading(false));
    }, []);

    const fetchWithdrawals = useCallback((token) => {
        setWithdrawalsLoading(true);
        fetch(`${API}/api/admin/withdrawals?t=${Date.now()}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        })
            .then(r => r.json())
            .then(data => { if (Array.isArray(data)) setWithdrawals(data); })
            .catch(err => console.error('Error fetching withdrawals:', err))
            .finally(() => setWithdrawalsLoading(false));
    }, []);

    const handleWithdrawalAction = async (requestId, action) => {
        setActionLoading(requestId + action);
        try {
            const r = await fetch(`${API}/api/admin/withdrawals/action`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${sessionStorage.getItem('token')}`
                },
                body: JSON.stringify({ requestId, action })
            });
            const data = await r.json();
            if (r.ok) {
                fetchWithdrawals(sessionStorage.getItem('token'));
                if (action === 'accepted') fetchAllUsers(sessionStorage.getItem('token'));
            } else {
                // alert(data.message || 'Action failed');
            }
        } catch (err) {
            console.error(err);
        } finally {
            setActionLoading(null);
        }
    };

    const fetchGlobalStats = useCallback(async (token) => {
        try {
            const res = await fetch(`${API}/api/dashboard-stats`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            const data = await res.json();
            if (res.ok) setGlobalStats(data);
        } catch (err) { console.error('Error fetching global stats', err); }
    }, []);

    const handleSaveGlobalStats = async () => {
        setLoading(true);
        try {
            const token = sessionStorage.getItem('token');
            const res = await fetch(`${API}/api/admin/dashboard-stats`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(globalStats)
            });
            if (res.ok) {
                alert('Global platform configuration synchronized successfully!');
            }
        } catch (err) { console.error(err); }
        finally { setLoading(false); }
    };

    const handleSaveDestination = async (requestId) => {
        setDestSaving(true);
        try {
            const r = await fetch(`${API}/api/admin/withdrawals/edit-destination`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${sessionStorage.getItem('token')}`
                },
                body: JSON.stringify({ requestId, editedDestination: editedDestValue })
            });
            if (r.ok) {
                fetchWithdrawals(sessionStorage.getItem('token'));
                setEditingDestId(null);
                setEditedDestValue('');
            }
        } catch (err) {
            console.error(err);
        } finally {
            setDestSaving(false);
        }
    };

    const fetchAllUsers = useCallback((token) => {
        fetch(`${API}/api/admin/users`, { headers: { 'Authorization': `Bearer ${token}` } })
            .then(r => r.json())
            .then(data => setAllUsers(data))
            .catch(err => console.error('Error fetching users:', err));
    }, []);

    useEffect(() => {
        const loggedInUserString = sessionStorage.getItem('user');
        const token = sessionStorage.getItem('token');

        if (!loggedInUserString || !token) {
            navigate('/login');
            return;
        }

        const loggedInUser = JSON.parse(loggedInUserString);
        if (loggedInUser.role !== 'admin') {
            navigate('/dashboard');
            return;
        }
        setUser(loggedInUser);

        fetchAllUsers(token);
        fetchDeposits(token);
        fetchWithdrawals(token);
        fetchGlobalStats(token);
    }, [navigate, fetchDeposits, fetchAllUsers, fetchWithdrawals, fetchGlobalStats]);

    // Polling Interval - Paused during active edits or when tab is hidden
    useEffect(() => {
        const token = sessionStorage.getItem('token');
        if (!token || editingDestId || isUserModalOpen || showEmailModal) return;

        const interval = setInterval(() => {
            if (document.visibilityState === 'visible') {
                fetchDeposits(token);
                fetchWithdrawals(token);
            }
        }, 25000); // Increased interval to 25s for stability

        return () => clearInterval(interval);
    }, [editingDestId, isUserModalOpen, showEmailModal, fetchDeposits, fetchWithdrawals]);

    const handleSettle = async (depositId, action) => {
        if (!window.confirm(`Are you sure you want to ${action} this transaction?`)) return;

        setSettleLoading(depositId);
        try {
            const r = await fetch(`${API}/api/admin/settle-deposit`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${sessionStorage.getItem('token')}`
                },
                body: JSON.stringify({ depositId, action })
            });
            const data = await r.json();
            if (r.ok) {
                // alert(data.message);
                fetchDeposits(sessionStorage.getItem('token'));
                fetchAllUsers(sessionStorage.getItem('token'));
            } else {
                // alert(data.message || 'Settlement failed');
            }
        } catch (err) {
            console.error(err);
        } finally {
            setSettleLoading(null);
        }
    };

    const selectUser = async (u, openModal = false) => {
        if (!u) return;
        
        // Temporarily set basic data so UI responds instantly
        setSelectedUser(u._id);
        setSelectedUserData(u);
        setStats({
            fullName: u.fullName || '',
            email: u.email || '',
            totalSales: u.totalSales || '$0.00',
            totalPurchases: u.totalPurchases || '$0.00',
            profits: u.profits || '$0.00',
            accountBalance: u.accountBalance || '$0.00',
            recentTrades: [],
            role: u.role || 'user',
            depositAddress: u.depositAddress || '',
            activePackage: u.activePackage || { name: null, amount: 0, profit: '$0.00', status: 'Active' }
        });
        setStatus('Loading full user profile...');

        try {
            const token = sessionStorage.getItem('token');
            const res = await fetch(`${API}/api/admin/users/${u._id}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const fullUser = await res.json();
                setSelectedUserData(fullUser);
                setStats({
                    fullName: fullUser.fullName || '',
                    email: fullUser.email || '',
                    totalSales: fullUser.totalSales || '$0.00',
                    totalPurchases: fullUser.totalPurchases || '$0.00',
                    profits: fullUser.profits || '$0.00',
                    accountBalance: fullUser.accountBalance || '$0.00',
                    recentTrades: JSON.parse(fullUser.recentTrades || '[]').map(t => ({ ...t, _tempId: Math.random().toString(36).slice(2, 9) })),
                    role: fullUser.role || 'user',
                    depositAddress: fullUser.depositAddress || '',
                    activePackage: fullUser.activePackage || { name: null, amount: 0, profit: '$0.00', status: 'Active' }
                });
                setStatus(null);
            }
        } catch (err) {
            console.error('Failed to load full user details:', err);
            setStatus('Error loading full profile.');
        }

        if (openModal) {
            setModalTab('Account');
            setIsUserModalOpen(true);
        }
    };

    const saveStats = async () => {
        if (!selectedUser) return;
        setLoading(true);
        setStatus(null);
        try {
            const token = sessionStorage.getItem('token');
            const response = await fetch(`${API}/api/admin/update-user`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    userId: selectedUser,
                    updates: {
                        ...stats,
                        recentTrades: undefined // Don't overwrite user trades from Admin
                    }
                })
            });

            if (response.ok) {
                const data = await response.json();
                setStatus(`Records for ${stats.fullName || 'User'} synchronized successfully.`);

                // Update local selected states to reflect new reality
                if (data.user) {
                    setSelectedUserData(data.user);
                }

                fetchAllUsers(token);
                setTimeout(() => setStatus(null), 5000);
            }
        } catch (err) {
            console.error(err);
            } finally {
                setLoading(false);
            }
    };

    const handleSendEmail = async () => {
        if (!selectedUser || !emailSubject || !emailMessage) {
            // alert('Please select a user and enter both subject and message.');
            return;
        }

        setIsSendingEmail(true);
        try {
            const token = sessionStorage.getItem('token');
            const response = await fetch(`${API}/api/admin/send-email`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    userId: selectedUser,
                    subject: emailSubject,
                    message: emailMessage
                })
            });

            if (response.ok) {
                // alert('Email sent successfully!');
                setShowEmailModal(false);
                setEmailSubject('');
                setEmailMessage('');
            } else {
                const data = await response.json();
                // alert(data.message || 'Failed to send email');
            }
        } catch (err) {
            console.error('Email error:', err);
            alert('An error occurred while sending the email.');
        } finally {
            setIsSendingEmail(false);
        }
    };

    const handleInjectTrade = async () => {
        if (!selectedUser || !injectTradeData.amount || !injectTradeData.entryPrice) {
            alert("Please fill in required trade fields (Amount, Entry Price).");
            return;
        }

        setIsInjecting(true);
        try {
            const token = sessionStorage.getItem('token');
            const res = await fetch(`${API}/api/admin/inject-trade`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    userId: selectedUser,
                    tradeData: injectTradeData
                })
            });

            const data = await res.json();
            if (res.ok) {
                alert("Trade injected successfully!");
                setInjectTradeData({
                    pair: 'BTC/USD',
                    amount: '',
                    side: 'BUY',
                    status: 'Closed',
                    earnings: '',
                    leverage: '1',
                    entryPrice: ''
                });
                // Update local stats to show new trade list
                if (data.user) {
                    selectUser(data.user); // Refresh stats from returned user
                }
                fetchAllUsers(token);
            } else {
                alert(data.message || "Injection failed");
            }
        } catch (err) {
            alert("System error injecting trade.");
        } finally {
            setIsInjecting(false);
        }
    };

    const handleDeleteTrade = async (tradeId) => {
        if (!window.confirm("Are you sure you want to delete this trade from history? (Note: This does not revert balance changes)")) return;

        try {
            const token = sessionStorage.getItem('token');
            const updatedTrades = stats.recentTrades.filter(t => t.id !== tradeId);
            
            const response = await fetch(`${API}/api/admin/update-user`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    userId: selectedUser,
                    updates: {
                        recentTrades: updatedTrades
                    }
                })
            });

            if (response.ok) {
                setStats(prev => ({ ...prev, recentTrades: updatedTrades }));
                alert("Trade removed from history.");
            }
        } catch (err) {
            console.error("Delete trade error:", err);
        }
    };

    const handleChange = (key, val) => setStats(prev => ({ ...prev, [key]: val }));
    const handlePackageChange = (key, val) => setStats(prev => ({
        ...prev, 
        activePackage: { ...prev.activePackage, [key]: val }
    }));

    const filteredUsers = allUsers.filter(u =>
        u.fullName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        u.email?.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div className={`admin-console-wrapper ${isSidebarOpen ? 'sidebar-open' : ''}`}>
            {/* MOBILE OVERLAY */}
            {isSidebarOpen && (
                <div className="admin-sidebar-overlay" onClick={() => setIsSidebarOpen(false)}></div>
            )}

            <aside className={`admin-sidebar-nav ${isSidebarOpen ? 'open' : ''}`}>
                <div className="admin-nav-logo">
                    <span>BEx</span> COMMAND
                </div>

                <div className="admin-nav-links">
                    <div className={`admin-nav-item ${activeSection === 'Users' ? 'active' : ''}`} onClick={() => { setActiveSection('Users'); setIsSidebarOpen(false); }}>
                        <UsersIcon size={18} /> User Records
                    </div>
                    <div className={`admin-nav-item ${activeSection === 'Deposits' ? 'active' : ''}`} onClick={() => { setActiveSection('Deposits'); setIsSidebarOpen(false); }}>
                        <ArrowDownToLine size={18} /> Pending Deposits
                    </div>
                    <div className={`admin-nav-item ${activeSection === 'Withdrawals' ? 'active' : ''}`} onClick={() => { setActiveSection('Withdrawals'); setIsSidebarOpen(false); }}>
                        <ArrowUpRight size={18} /> Withdrawals
                        {withdrawals.filter(w => w.status === 'pending').length > 0 && (
                            <span style={{ marginLeft: 'auto', background: '#f93c65', color: '#fff', borderRadius: '10px', padding: '1px 7px', fontSize: '0.7rem', fontWeight: 800 }}>
                                {withdrawals.filter(w => w.status === 'pending').length}
                            </span>
                        )}
                    </div>
                    <div className={`admin-nav-item ${activeSection === 'Trades' ? 'active' : ''}`} onClick={() => { setActiveSection('Trades'); setIsSidebarOpen(false); }}>
                        <Activity size={18} /> Global Trades
                    </div>
                    <div className={`admin-nav-item ${activeSection === 'System' ? 'active' : ''}`} onClick={() => { setActiveSection('System'); setIsSidebarOpen(false); }}>
                        <Database size={18} /> System Logs
                    </div>

                    <div className="admin-nav-divider" style={{ margin: '15px 0', borderTop: '1px solid rgba(255,255,255,0.05)' }}></div>

                    <div className="admin-nav-item theme-toggle-item" onClick={() => setTheme(isDark ? 'light' : 'dark')}>
                        {isDark ? <Sun size={18} /> : <Moon size={18} />}
                        {isDark ? 'Light Perspective' : 'Dark Perspective'}
                    </div>
                </div>

                <div style={{ marginTop: 'auto' }}>
                    <div className="admin-nav-item" onClick={() => navigate('/dashboard')} style={{ color: '#94a3b8' }}>
                        <ArrowLeft size={18} /> Exit Terminal
                    </div>
                </div>
            </aside>

            <main className="admin-main-viewport">
                {/* MOBILE HEADER */}
                <div className="admin-mobile-header">
                    <div className="admin-nav-logo" style={{ marginBottom: 0, fontSize: '1rem' }}>
                        <span>BEx</span> COMMAND
                    </div>
                    <button className="admin-menu-toggle" onClick={() => setIsSidebarOpen(!isSidebarOpen)}>
                        {isSidebarOpen ? <X size={24} /> : <Menu size={24} />}
                    </button>
                </div>
                <div className="admin-global-snapshot">
                    <div className="snapshot-card">
                        <div className="snapshot-icon"><UsersIcon size={20} /></div>
                        <div>
                            <div className="snapshot-label">Active Traders</div>
                            <div className="snapshot-val">{allUsers.length}</div>
                        </div>
                    </div>
                    <div className="snapshot-card">
                        <div className="snapshot-icon"><DollarSign size={20} /></div>
                        <div>
                            <div className="snapshot-label">Verified Value</div>
                            <div className="snapshot-val">${deposits.filter(d => d.status === 'confirmed').reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0).toLocaleString()}</div>
                        </div>
                    </div>
                    <div className="snapshot-card">
                        <div className="snapshot-icon"><Hourglass size={20} /></div>
                        <div>
                            <div className="snapshot-label">Awaiting Review</div>
                            <div className="snapshot-val">{deposits.filter(d => d.status === 'pending').length}</div>
                        </div>
                    </div>
                    <div className="snapshot-card">
                        <div className="snapshot-icon"><Activity size={20} /></div>
                        <div>
                            <div className="snapshot-label">Platform Health</div>
                            <div className="snapshot-val" style={{ color: '#10b981' }}>OPTIMAL</div>
                        </div>
                    </div>
                </div>

                {activeSection === 'Users' && (
                    <div className="admin-split-layout">
                        <div className="admin-user-list-card">
                            <div className="user-list-header">
                                <h3>Master record database</h3>
                                <div className="user-search-wrapper">
                                    <Search size={16} className="user-search-icon" />
                                    <input
                                        type="text"
                                        placeholder="Search by name or email..."
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                    />
                                </div>
                            </div>
                            <div className="user-rows-scroll">
                                {filteredUsers.length > 0 ? filteredUsers.map((u) => (
                                    <div
                                        key={u._id}
                                        className={`user-row-item ${selectedUser === u._id ? 'active' : ''}`}
                                        onClick={() => selectUser(u)}
                                    >
                                        <div className="user-avatar text-uppercase">
                                            {u.profilePicture ? (
                                                <img src={u.profilePicture} alt="Avatar" style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} />
                                            ) : (
                                                u.fullName?.charAt(0) || u.email?.charAt(0)
                                            )}
                                        </div>
                                        <div className="user-info-stack">
                                            <span className="user-info-name">{u.fullName || u.name}</span>
                                            <span 
                                                className="user-info-email clickable" 
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    selectUser(u, true);
                                                }}
                                            >
                                                {u.email}
                                            </span>
                                        </div>
                                    </div>
                                )) : (
                                    <div style={{ padding: '2rem', textAlign: 'center', color: '#94a3b8', fontSize: '0.9rem' }}>
                                        No users found matches the query
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="admin-management-console">
                            {!selectedUser ? (
                                <div className="empty-selection-state">
                                    <ShieldCheck size={64} strokeWidth={1} color="var(--adm-text-sub)" />
                                    <h2 style={{ color: '#64748b', fontWeight: 800, margin: '1rem 0 0.5rem' }}>Secure Management Link</h2>
                                    <p style={{ fontSize: '0.95rem', lineHeight: 1.6 }}>Select a user from the master record to initiate <br />secure financial and account management protocols.</p>
                                </div>
                            ) : (
                                <div className="management-active-view">
                                    <div className="management-header">
                                        <div className="management-user-badge">
                                            <div className="user-avatar" style={{ width: '60px', height: '60px', fontSize: '1.5rem', background: 'var(--adm-bg)', overflow: 'hidden' }}>
                                                {selectedUserData?.profilePicture ? (
                                                    <img src={selectedUserData.profilePicture} alt="Avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                                ) : (
                                                    selectedUserData?.fullName?.charAt(0) || selectedUserData?.email?.charAt(0)
                                                )}
                                            </div>
                                            <div className="management-user-info">
                                                <h2>{selectedUserData?.fullName || selectedUserData?.name}</h2>
                                                <span className={`status-chip ${stats.role === 'admin' ? 'admin' : 'standard'}`}>
                                                    {stats.role} profile active
                                                </span>
                                            </div>
                                        </div>
                                        <div className="management-actions" style={{ display: 'flex', gap: '10px' }}>
                                            <button
                                                onClick={() => setShowEmailModal(true)}
                                                className="admin-secondary-btn"
                                                style={{ 
                                                    background: 'rgba(59, 130, 246, 0.1)', 
                                                    color: '#3b82f6', 
                                                    border: '1px solid rgba(59, 130, 246, 0.2)',
                                                    padding: '10px 20px',
                                                    borderRadius: '12px',
                                                    fontWeight: 700,
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: '8px',
                                                    cursor: 'pointer'
                                                }}
                                            >
                                                <Mail size={18} /> Send Message
                                            </button>
                                            <button
                                                onClick={saveStats}
                                                disabled={loading}
                                                className="admin-save-btn"
                                            >
                                                {loading ? <RefreshCw size={18} className="spin" /> : <Save size={18} />}
                                                {loading ? 'Synchronizing...' : 'Update Records'}
                                            </button>
                                        </div>
                                    </div>

                                    {status && (
                                        <div className="status-alert">
                                            <CheckCircle2 size={18} />
                                            {status}
                                        </div>
                                    )}

                                    <div className="management-grid">
                                        <div className="management-tile">
                                            <div className="tile-header">
                                                <div className="flex-align-center gap-10">
                                                    <div className="tile-icon"><UsersIcon size={20} /></div>
                                                    <h3>Profile Information</h3>
                                                </div>
                                            </div>
                                            <Field label="Full Name" name="fullName" value={stats.fullName} onChange={handleChange} placeholder="Full Name" icon={UsersIcon} />
                                            <Field label="Contact Email" name="email" value={stats.email} onChange={handleChange} placeholder="Email" icon={Mail} />
                                        </div>

                                        <div className="management-tile">
                                            <div className="tile-header">
                                                <div className="flex-align-center gap-10">
                                                    <div className="tile-icon"><TrendingUp size={20} /></div>
                                                    <h3>Financial Position</h3>
                                                </div>
                                            </div>
                                            <div className="admin-field-with-preview">
                                                <Field label="Portfolio Balance" name="accountBalance" value={stats.accountBalance} onChange={handleChange} placeholder="$0.00" icon={Wallet} />
                                                <div className="btc-conversion-preview">
                                                    ≈ {formatToBtc(stats.accountBalance)} BTC
                                                </div>
                                            </div>
                                            <Field label="Total Deposits" name="totalSales" value={stats.totalSales} onChange={handleChange} placeholder="$0.00" icon={ArrowDownToLine} />
                                            <Field label="Total Withdrawals" name="totalPurchases" value={stats.totalPurchases} onChange={handleChange} placeholder="$0.00" icon={ArrowUpRight} />
                                            <Field label="Calculated Profit" name="profits" value={stats.profits} onChange={handleChange} placeholder="$0.00" icon={PieChart} />
                                            
                                            {/* Active Package Management */}
                                            {stats.activePackage?.name && (
                                                <div style={{ marginTop: '20px', padding: '15px', background: 'rgba(0, 182, 155, 0.05)', border: '1px solid rgba(0, 182, 155, 0.2)', borderRadius: '12px' }}>
                                                    <h4 style={{ margin: '0 0 15px', fontSize: '0.85rem', color: '#00b69b', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                        <Activity size={16} /> Active Package: {stats.activePackage.name}
                                                    </h4>
                                                    <div className="admin-field-group compact">
                                                        <label>Invested Amount</label>
                                                        <div className="admin-input-wrapper">
                                                            <input type="text" value={`$${stats.activePackage.amount.toLocaleString()}`} disabled style={{ opacity: 0.7 }} />
                                                        </div>
                                                    </div>
                                                    <Field label="Package Profit" name="profit" value={stats.activePackage.profit} onChange={handlePackageChange} placeholder="$0.00" />
                                                    <div className="admin-field-group compact" style={{ marginTop: '10px' }}>
                                                        <label>Package Status</label>
                                                        <select
                                                            value={stats.activePackage.status}
                                                            onChange={e => handlePackageChange('status', e.target.value)}
                                                            className="admin-select"
                                                        >
                                                            <option value="Active">Active</option>
                                                            <option value="Settled">Settled</option>
                                                        </select>
                                                    </div>
                                                </div>
                                            )}
                                        </div>

                                        <div className="management-tile">
                                            <div className="tile-header">
                                                <div className="flex-align-center gap-10">
                                                    <div className="tile-icon"><ShieldCheck size={20} /></div>
                                                    <h3>Access Control</h3>
                                                </div>
                                            </div>
                                            <div className="admin-field-group">
                                                <label>Account clearance level</label>
                                                <select
                                                    value={stats.role}
                                                    onChange={e => handleChange('role', e.target.value)}
                                                    className="admin-select"
                                                >
                                                    <option value="user">Standard Trader Profile</option>
                                                    <option value="admin">System Administrator</option>
                                                </select>
                                            </div>
                                            <div className="critical-notice">
                                                <span className="notice-title">
                                                    <AlertCircle size={14} /> Security Protocol
                                                </span>
                                                <p>Upgrading to System Administrator grants unrestricted terminal access. Always verify identity before escalating.</p>
                                            </div>
                                        </div>

                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {activeSection === 'Deposits' && (
                    <div className="admin-management-console full-width">
                        <div className="management-header">
                            <div className="management-user-info">
                                <h2>Pending Transaction Requests</h2>
                                <p>Live stream of incoming deposit notifications from the network.</p>
                            </div>
                            <div className="flex-align-center gap-10">
                                <span className="status-chip warning">⏳ Queue: {deposits.filter(d => d.status === 'pending').length}</span>
                                <span className="status-chip success">✅ Settled: {deposits.filter(d => d.status === 'confirmed').length}</span>
                            </div>
                        </div>

                        <div className="admin-table-wrapper">
                            <table>
                                <thead>
                                    <tr>
                                        <th>Origin Trader</th>
                                        <th>Transaction Volume</th>
                                        <th>Gateway</th>
                                        <th>Verification State</th>
                                        <th>Proof</th>
                                        <th>Network Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {deposits.length > 0 ? deposits.map((dep) => (
                                        <tr key={dep._id}>
                                            <td>
                                                <div className="trader-name">{dep.userName}</div>
                                                <div className="trader-email">{dep.userEmail}</div>
                                            </td>
                                            <td className="trader-volume">${Number(dep.amount).toLocaleString()}</td>
                                            <td><span className="status-chip standard">{dep.method}</span></td>
                                            <td>
                                                <span className={`status-chip ${dep.status === 'confirmed' ? 'success' : dep.status === 'rejected' ? 'danger' : 'warning'}`}>
                                                    {dep.status}
                                                </span>
                                            </td>
                                            <td>
                                                {dep.proofImage ? (
                                                    <div className="proof-thumbnail-wrapper" onClick={() => setViewingProof(dep)}>
                                                        <img src={dep.proofImage} alt="Receipt Preview" className="proof-thumbnail" />
                                                        <div className="proof-thumbnail-overlay">
                                                            <Search size={16} />
                                                            <span>Examine</span>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>No proof</span>
                                                )}
                                            </td>
                                            <td>
                                                {dep.status === 'pending' ? (
                                                    <div className="settle-actions">
                                                        <button
                                                            className="settle-btn approve"
                                                            onClick={() => handleSettle(dep._id, 'approve')}
                                                            disabled={settleLoading === dep._id}
                                                        >
                                                            {settleLoading === dep._id ? <RefreshCw size={14} className="spin" /> : <CheckCircle2 size={14} />}
                                                            Accept
                                                        </button>
                                                        <button
                                                            className="settle-btn reject"
                                                            onClick={() => handleSettle(dep._id, 'reject')}
                                                            disabled={settleLoading === dep._id}
                                                        >
                                                            <XCircle size={14} />
                                                            Reject
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <span style={{ fontSize: '0.8rem', color: '#94a3b8', fontStyle: 'italic' }}>
                                                        {dep.status === 'confirmed' ? '✅ Deposit Accepted' : '❌ Request Rejected'}
                                                    </span>
                                                )}
                                            </td>
                                        </tr>
                                    )) : (
                                        <tr>
                                            <td colSpan="4" style={{ textAlign: 'center', padding: '4rem', color: '#94a3b8' }}>
                                                No transaction records currently in the queue.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {activeSection === 'System' && (
                    <div className="admin-management-console full-width">
                        <div className="management-header">
                            <div className="management-user-info">
                                <h2>Global Platform Configuration</h2>
                                <p>Modify core system parameters and network deposit endpoints.</p>
                            </div>
                            <button className="admin-save-btn" onClick={handleSaveGlobalStats} disabled={loading}>
                                {loading ? <RefreshCw size={14} className="spin" /> : <Save size={14} />}
                                Synchronize Platform
                            </button>
                        </div>

                        <div className="admin-split-layout" style={{ marginTop: '2rem' }}>
                            <div className="admin-card-base" style={{ flex: 1, padding: '30px' }}>
                                <div className="mgmt-section-title" style={{ marginBottom: '20px' }}>Deposit Network Configuration</div>
                                <div className="admin-field-group">
                                    <label><Database size={14} /> Bitcoin Deposit Address</label>
                                    <div className="admin-input-wrapper">
                                        <input 
                                            type="text" 
                                            value={globalStats.cryptoAddress || ''} 
                                            onChange={(e) => setGlobalStats(prev => ({ ...prev, cryptoAddress: e.target.value }))}
                                            placeholder="bc1q..."
                                            style={{ fontFamily: 'monospace', fontSize: '0.9rem' }}
                                        />
                                    </div>
                                    <p style={{ fontSize: '0.75rem', color: 'var(--adm-text-sub)', marginTop: '8px' }}>
                                        This address is displayed to all users during the deposit flow. Ensure it is accurate.
                                    </p>
                                </div>
                            </div>

                            <div className="admin-card-base" style={{ width: '400px', padding: '30px', background: 'var(--adm-bg)' }}>
                                <div className="mgmt-section-title" style={{ marginBottom: '15px' }}>System Status</div>
                                <div className="system-log-terminal" style={{ maxHeight: 'none' }}>
                                    <div className="log-success">[INFO] Handshake: SECURE</div>
                                    <div>[INFO] Polling Interval: 25s</div>
                                    <div>[INFO] Crypto Gateway: ACTIVE</div>
                                    <div style={{ opacity: 0.5, marginTop: '10px' }}>Monitoring global handshake...</div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {activeSection === 'Withdrawals' && (
                    <div className="admin-management-console full-width">
                        <div className="management-header">
                            <div className="management-user-info">
                                <h2>Withdrawal Requests</h2>
                                <p>Review, approve, or reject user withdrawal requests. You can also edit the destination before approval.</p>
                            </div>
                            <div className="flex-align-center gap-10">
                                <span className="status-chip warning">⏳ Pending: {withdrawals.filter(w => w.status === 'pending').length}</span>
                                <span className="status-chip success">✅ Accepted: {withdrawals.filter(w => w.status === 'accepted').length}</span>
                                <span className="status-chip danger">❌ Rejected: {withdrawals.filter(w => w.status === 'rejected').length}</span>
                            </div>
                        </div>

                        {withdrawalsLoading ? (
                            <div style={{ textAlign: 'center', padding: '4rem', color: '#94a3b8' }}>
                                <RefreshCw size={24} className="spin" />
                            </div>
                        ) : (
                            <div className="admin-table-wrapper">
                                <table>
                                    <thead>
                                        <tr>
                                            <th>Trader</th>
                                            <th>Amount</th>
                                            <th>Method / Asset</th>
                                            <th>Destination</th>
                                            <th>Status</th>
                                            <th>Date</th>
                                            <th>Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {withdrawals.length > 0 ? withdrawals.map((w) => (
                                            <tr key={w._id}>
                                                <td>
                                                    <div className="trader-name">{w.userName}</div>
                                                    <div className="trader-email">{w.userEmail}</div>
                                                </td>
                                                <td className="trader-volume">
                                                    ${Number(w.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                                </td>
                                                <td>
                                                    <span className="status-chip standard">
                                                        {w.method === 'crypto' ? `${w.asset} Crypto` : 'Bank Transfer'}
                                                    </span>
                                                </td>
                                                <td style={{ maxWidth: '230px' }}>
                                                    {editingDestId === w._id ? (
                                                        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                                                            <input
                                                                type="text"
                                                                value={editedDestValue}
                                                                onChange={e => setEditedDestValue(e.target.value)}
                                                                style={{ flex: 1, padding: '6px 10px', border: '1px solid var(--adm-border)', borderRadius: '8px', fontSize: '0.78rem', fontFamily: 'monospace', outline: 'none', background: 'var(--adm-bg)', color: 'var(--adm-text-main)' }}
                                                                placeholder="Enter new destination..."
                                                            />
                                                            <button
                                                                onClick={() => handleSaveDestination(w._id)}
                                                                disabled={destSaving || !editedDestValue}
                                                                style={{ padding: '6px 10px', background: '#10b981', color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.78rem', fontWeight: 700 }}
                                                            >
                                                                {destSaving ? <RefreshCw size={12} className="spin" /> : <Check size={12} />} Save
                                                            </button>
                                                            <button
                                                                onClick={() => setEditingDestId(null)}
                                                                style={{ padding: '6px 10px', background: 'var(--adm-bg)', border: '1px solid var(--adm-border)', borderRadius: '8px', cursor: 'pointer', fontSize: '0.8rem', color: 'var(--adm-text-sub)' }}
                                                            >
                                                                ✕
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px' }}>
                                                            <span style={{ fontSize: '0.78rem', fontFamily: 'monospace', color: 'var(--adm-text-main)', wordBreak: 'break-all', flex: 1 }}>
                                                                {w.editedDestination || w.destination}
                                                            </span>
                                                            <button
                                                                onClick={() => { setEditingDestId(w._id); setEditedDestValue(w.editedDestination || w.destination); }}
                                                                title="Edit destination"
                                                                style={{ padding: '4px 8px', background: 'var(--adm-bg)', border: '1px solid var(--adm-border)', borderRadius: '6px', cursor: 'pointer', flexShrink: 0 }}
                                                            >
                                                                <Edit3 size={12} color="var(--adm-text-sub)" />
                                                            </button>
                                                        </div>
                                                    )}
                                                    {w.editedDestination && w.editedDestination !== w.destination && (
                                                        <div style={{ fontSize: '0.68rem', color: '#f59e0b', marginTop: '3px', fontWeight: 600 }}>⚠ Admin-edited destination</div>
                                                    )}
                                                </td>
                                                <td>
                                                    <span
                                                        className={`status-chip ${w.status === 'accepted' ? 'success' : w.status === 'rejected' ? 'danger' : 'warning'}`}
                                                    >
                                                        {w.status}
                                                    </span>
                                                </td>
                                                <td style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                                                    {new Date(w.createdAt).toLocaleDateString()}
                                                </td>
                                                <td>
                                                    {w.status === 'pending' ? (
                                                        <div className="settle-actions">
                                                            <button
                                                                className="settle-btn approve"
                                                                onClick={() => handleWithdrawalAction(w._id, 'accepted')}
                                                                disabled={actionLoading === w._id + 'accepted'}
                                                                title="Accept & deduct from user balance"
                                                            >
                                                                {actionLoading === w._id + 'accepted'
                                                                    ? <RefreshCw size={13} className="spin" />
                                                                    : <CheckCircle2 size={13} />}
                                                                Accept
                                                            </button>
                                                            <button
                                                                className="settle-btn reject"
                                                                onClick={() => handleWithdrawalAction(w._id, 'rejected')}
                                                                disabled={actionLoading === w._id + 'rejected'}
                                                            >
                                                                <XCircle size={13} /> Reject
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                                            <span style={{ fontSize: '0.78rem', color: '#94a3b8', fontStyle: 'italic' }}>
                                                                {w.status === 'accepted' ? '✅ Accepted' : '❌ Rejected'}
                                                            </span>
                                                            <button
                                                                onClick={() => handleWithdrawalAction(w._id, 'pending')}
                                                                disabled={actionLoading === w._id + 'pending'}
                                                                style={{ padding: '4px 8px', fontSize: '0.72rem', fontWeight: 700, background: 'var(--bg-warning-soft)', color: 'var(--text-warning)', border: '1px solid var(--border-warning)', borderRadius: '6px', cursor: 'pointer' }}
                                                            >
                                                                Move to Pending
                                                            </button>
                                                        </div>
                                                    )}
                                                </td>
                                            </tr>
                                        )) : (
                                            <tr>
                                                <td colSpan="7" style={{ textAlign: 'center', padding: '4rem', color: '#94a3b8' }}>
                                                    No withdrawal requests at this time.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                )}
            </main>

            {viewingProof && (
                <div className="proof-modal-overlay" onClick={() => setViewingProof(null)}>
                    <div className="proof-modal-content" onClick={e => e.stopPropagation()}>
                        <div className="proof-modal-header">
                            <div>
                                <h3>Transaction Proof of Payment</h3>
                                <p style={{ fontSize: '0.75rem', color: '#94a3b8', margin: 0 }}>
                                    Trader: {viewingProof.userName} | Volume: ${Number(viewingProof.amount).toLocaleString()}
                                </p>
                            </div>
                            <button onClick={() => setViewingProof(null)}>×</button>
                        </div>
                        <div className="proof-modal-body">
                            <img src={viewingProof.proofImage} alt="Deposit Proof" />
                        </div>
                        <div className="proof-modal-footer">
                            {viewingProof.status === 'pending' ? (
                                <>
                                    <button 
                                        className="settle-btn approve" 
                                        style={{ flex: 1, padding: '12px' }}
                                        onClick={() => {
                                            handleSettle(viewingProof._id, 'approve');
                                            setViewingProof(null);
                                        }}
                                    >
                                        <CheckCircle2 size={16} /> Accept Deposit
                                    </button>
                                    <button 
                                        className="settle-btn reject"
                                        style={{ padding: '12px' }}
                                        onClick={() => {
                                            handleSettle(viewingProof._id, 'reject');
                                            setViewingProof(null);
                                        }}
                                    >
                                        <XCircle size={16} /> Reject
                                    </button>
                                </>
                            ) : (
                                <div style={{ color: '#10b981', fontWeight: 700, fontSize: '0.9rem' }}>
                                    ✅ Transaction already settled.
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
            {isUserModalOpen && selectedUserData && (
                <div className="admin-modal-overlay" onClick={() => setIsUserModalOpen(false)}>
                    <div className="admin-user-mgmt-modal" onClick={e => e.stopPropagation()}>
                        <div className="modal-mgmt-sidebar">
                            <div className="modal-user-profile-summary">
                                <div className="user-avatar" style={{ width: '50px', height: '50px', fontSize: '1.2rem', marginBottom: '10px' }}>
                                    {selectedUserData.fullName?.charAt(0) || selectedUserData.email?.charAt(0)}
                                </div>
                                <div className="u-summary-name">{selectedUserData.fullName || "Traders"}</div>
                                <div className="u-summary-email">{selectedUserData.email}</div>
                            </div>
                            <div className="modal-mgmt-tabs">
                                <div className={`m-tab-item ${modalTab === 'Account' ? 'active' : ''}`} onClick={() => setModalTab('Account')}>
                                    <UsersIcon size={16} /> Account
                                </div>
                                <div className={`m-tab-item ${modalTab === 'Financials' ? 'active' : ''}`} onClick={() => setModalTab('Financials')}>
                                    <Wallet size={16} /> Financials
                                </div>
                                <div className={`m-tab-item ${modalTab === 'Security' ? 'active' : ''}`} onClick={() => setModalTab('Security')}>
                                    <ShieldCheck size={16} /> Security
                                </div>
                                <div className={`m-tab-item ${modalTab === 'Trades' ? 'active' : ''}`} onClick={() => setModalTab('Trades')}>
                                    <Activity size={16} /> Trades Control
                                </div>
                            </div>
                            <button className="modal-close-trigger" onClick={() => setIsUserModalOpen(false)}>
                                <XCircle size={16} /> Close Terminal
                            </button>
                        </div>
                        <div className="modal-mgmt-body">
                            <div className="modal-body-header">
                                <h2>Manage {modalTab}</h2>
                                <button className="admin-save-btn compact" onClick={saveStats} disabled={loading}>
                                    {loading ? <RefreshCw size={14} className="spin" /> : <Save size={14} />}
                                    Update
                                </button>
                            </div>
                            
                            <div className="modal-body-content">
                                {modalTab === 'Account' && (
                                    <div className="mgmt-section-grid">
                                        <div className="mgmt-section-title">Identity & Profile</div>
                                        <Field label="Display Name" name="fullName" value={stats.fullName} onChange={handleChange} placeholder="Full Name" icon={UsersIcon} />
                                        <Field label="System Email" name="email" value={stats.email} onChange={handleChange} placeholder="Email" icon={Mail} />
                                        
                                        <div className="mgmt-section-title" style={{ marginTop: '1.5rem' }}>Deposit Gateway Override</div>
                                        <Field 
                                            label="Individual Deposit Address" 
                                            name="depositAddress" 
                                            value={stats.depositAddress} 
                                            onChange={handleChange} 
                                            placeholder="Leave empty to use global address" 
                                            icon={Database} 
                                        />
                                    </div>
                                )}

                                {modalTab === 'Financials' && (
                                    <div className="mgmt-section-grid">
                                        <div className="mgmt-section-title">Balance & Assets</div>
                                        <div className="admin-field-with-preview">
                                            <Field label="Available Balance" name="accountBalance" value={stats.accountBalance} onChange={handleChange} placeholder="$0.00" icon={Wallet} />
                                            <div className="btc-conversion-preview">
                                                ≈ {formatToBtc(stats.accountBalance)} BTC
                                            </div>
                                        </div>
                                        <Field label="Total Deposited" name="totalSales" value={stats.totalSales} onChange={handleChange} placeholder="$0.00" icon={ArrowDownToLine} />
                                        <Field label="Realized Profits" name="profits" value={stats.profits} onChange={handleChange} placeholder="$0.00" icon={PieChart} />
                                    </div>
                                )}

                                {modalTab === 'Security' && (
                                    <div className="mgmt-section-grid">
                                        <div className="mgmt-section-title">Privileges & Access</div>
                                        <div className="admin-field-group">
                                            <label>Access Role</label>
                                            <select
                                                value={stats.role}
                                                onChange={e => handleChange('role', e.target.value)}
                                                className="admin-select"
                                            >
                                                <option value="user">Standard User</option>
                                                <option value="admin">System Admin</option>
                                            </select>
                                        </div>
                                        <div className="critical-notice" style={{ marginTop: '20px' }}>
                                            <span className="notice-title">
                                                <AlertCircle size={14} /> Warning
                                            </span>
                                            <p>Admin privileges grant full access to financial settlement and system logs.</p>
                                        </div>
                                    </div>
                                )}

                                {modalTab === 'Trades' && (
                                    <div className="mgmt-trades-container">
                                        <div className="mgmt-section-title">Trade Injection</div>
                                        <div className="inject-form-grid">
                                            <Field label="Asset Pair" name="pair" value={injectTradeData.pair} onChange={(n, v) => setInjectTradeData(p => ({ ...p, pair: v }))} placeholder="BTC/USD" icon={Activity} compact />
                                            <Field label="Margin Amount" name="amount" value={injectTradeData.amount} onChange={(n, v) => setInjectTradeData(p => ({ ...p, amount: v }))} placeholder="500" icon={DollarSign} compact />
                                            <div className="admin-field-group compact">
                                                <label><TrendingUp size={14} /> Side</label>
                                                <select className="admin-select" value={injectTradeData.side} onChange={e => setInjectTradeData(p => ({ ...p, side: e.target.value }))}>
                                                    <option value="BUY">BUY / LONG</option>
                                                    <option value="SELL">SELL / SHORT</option>
                                                </select>
                                            </div>
                                            <Field label="Entry Price" name="entryPrice" value={injectTradeData.entryPrice} onChange={(n, v) => setInjectTradeData(p => ({ ...p, entryPrice: v }))} placeholder="65000" icon={Activity} compact />
                                            <div className="admin-field-group compact">
                                                <label><Clock size={14} /> Status</label>
                                                <select className="admin-select" value={injectTradeData.status} onChange={e => setInjectTradeData(p => ({ ...p, status: e.target.value }))}>
                                                    <option value="Closed">Closed (Settled)</option>
                                                    <option value="Filled">Open (Active)</option>
                                                </select>
                                            </div>
                                            {injectTradeData.status === 'Closed' && (
                                                <Field label="Profit/Loss ($)" name="earnings" value={injectTradeData.earnings} onChange={(n, v) => setInjectTradeData(p => ({ ...p, earnings: v }))} placeholder="+250 or -100" icon={PieChart} compact />
                                            )}
                                        </div>
                                        <button className="inject-btn" onClick={handleInjectTrade} disabled={isInjecting}>
                                            {isInjecting ? <RefreshCw size={14} className="spin" /> : <Plus size={14} />}
                                            Inject Trade to History
                                        </button>

                                        <div className="mgmt-section-title" style={{ marginTop: '25px' }}>Trade History Ledger</div>
                                        <div className="trade-history-mini-table">
                                            {stats.recentTrades.length > 0 ? (
                                                <table>
                                                    <thead>
                                                        <tr>
                                                            <th>Pair</th>
                                                            <th>Type</th>
                                                            <th>P/L</th>
                                                            <th>Status</th>
                                                            <th></th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {stats.recentTrades.map((t, i) => (
                                                            <tr key={t.id || i}>
                                                                <td>{t.pair}</td>
                                                                <td style={{ color: t.side === 'BUY' ? '#10b981' : '#f43f5e', fontWeight: 700 }}>{t.side}</td>
                                                                <td style={{ color: parseCurrency(t.earnings) >= 0 ? '#10b981' : '#f43f5e' }}>{t.earnings || '---'}</td>
                                                                <td>{t.status}</td>
                                                                <td>
                                                                    <button className="delete-trade-trigger" onClick={() => handleDeleteTrade(t.id)}>
                                                                        <Trash2 size={12} />
                                                                    </button>
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            ) : (
                                                <div className="no-trades-notice">No trade records found for this user.</div>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}
            {/* EMAIL MODAL */}
            {showEmailModal && (
                <div className="admin-modal-overlay" style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    background: 'rgba(15, 23, 42, 0.8)',
                    backdropFilter: 'blur(8px)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 2000,
                    padding: '20px'
                }}>
                    <div className="admin-email-modal" style={{
                        background: 'var(--adm-card)',
                        width: '100%',
                        maxWidth: '600px',
                        borderRadius: '24px',
                        overflow: 'hidden',
                        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
                        border: '1px solid var(--adm-border)'
                    }}>
                        <div className="modal-header" style={{
                            padding: '25px 30px',
                            background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
                            color: 'white',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center'
                        }}>
                            <div>
                                <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800 }}>Compose Message</h3>
                                <p style={{ margin: '5px 0 0', opacity: 0.7, fontSize: '0.85rem' }}>Recipient: {selectedUserData?.fullName} ({selectedUserData?.email})</p>
                            </div>
                            <button 
                                onClick={() => setShowEmailModal(false)}
                                style={{ background: 'rgba(255,255,255,0.1)', border: 'none', color: 'white', width: '32px', height: '32px', borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                            >
                                <XCircle size={20} />
                            </button>
                        </div>
                        <div className="modal-body" style={{ padding: '30px' }}>
                            <div className="admin-field-group" style={{ marginBottom: '20px' }}>
                                <label style={{ display: 'block', marginBottom: '8px', fontWeight: 700, fontSize: '0.85rem', color: 'var(--adm-text-sub)' }}>Subject Line</label>
                                <input 
                                    type="text" 
                                    placeholder="Important: Account Update..."
                                    value={emailSubject}
                                    onChange={(e) => setEmailSubject(e.target.value)}
                                    style={{
                                        width: '100%',
                                        padding: '12px 16px',
                                        borderRadius: '12px',
                                        border: '1px solid var(--adm-border)',
                                        background: 'var(--adm-bg)',
                                        color: 'var(--adm-text-main)',
                                        fontSize: '0.95rem',
                                        outline: 'none',
                                        transition: 'all 0.2s',
                                        boxSizing: 'border-box'
                                    }}
                                />
                            </div>
                            <div className="admin-field-group">
                                <label style={{ display: 'block', marginBottom: '8px', fontWeight: 700, fontSize: '0.85rem', color: 'var(--adm-text-sub)' }}>Message Body</label>
                                <textarea 
                                    placeholder="Type your message here..."
                                    value={emailMessage}
                                    onChange={(e) => setEmailMessage(e.target.value)}
                                    rows={8}
                                    style={{
                                        width: '100%',
                                        padding: '16px',
                                        borderRadius: '12px',
                                        border: '1px solid var(--adm-border)',
                                        background: 'var(--adm-bg)',
                                        color: 'var(--adm-text-main)',
                                        fontSize: '0.95rem',
                                        outline: 'none',
                                        resize: 'vertical',
                                        minHeight: '200px',
                                        fontFamily: 'inherit',
                                        lineHeight: 1.6,
                                        boxSizing: 'border-box'
                                    }}
                                />
                            </div>
                            <div style={{ marginTop: '15px', padding: '12px', background: 'var(--adm-bg)', borderRadius: '10px', display: 'flex', gap: '10px', alignItems: 'flex-start', border: '1px solid var(--adm-border)' }}>
                                <AlertCircle size={18} color="var(--adm-accent)" style={{ flexShrink: 0 }} />
                                <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--adm-text-sub)', lineHeight: 1.5 }}>
                                    This message will be wrapped in a premium HTML template automatically. You don't need to add styling or signature.
                                </p>
                            </div>
                        </div>
                        <div className="modal-footer" style={{ padding: '20px 30px', background: 'var(--adm-bg)', borderTop: '1px solid var(--adm-border)', display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
                            <button 
                                onClick={() => setShowEmailModal(false)}
                                style={{ padding: '10px 20px', borderRadius: '10px', border: 'none', background: 'transparent', color: 'var(--adm-text-sub)', fontWeight: 700, cursor: 'pointer' }}
                            >
                                Cancel
                            </button>
                            <button 
                                onClick={handleSendEmail}
                                disabled={isSendingEmail}
                                style={{ 
                                    padding: '10px 25px', 
                                    borderRadius: '10px', 
                                    border: 'none', 
                                    background: '#00b69b', 
                                    color: 'white', 
                                    fontWeight: 700, 
                                    display: 'flex', 
                                    alignItems: 'center', 
                                    gap: '8px', 
                                    cursor: isSendingEmail ? 'not-allowed' : 'pointer',
                                    boxShadow: '0 4px 12px rgba(0, 182, 155, 0.2)'
                                }}
                            >
                                {isSendingEmail ? <RefreshCw size={18} className="spin" /> : <Mail size={18} />}
                                {isSendingEmail ? 'Sending...' : 'Send Message'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>

    );
};

export default AdminDashboard;
