import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Save, RefreshCw, Plus, Trash2, ShieldCheck, AlertCircle,
    LayoutDashboard, Activity, Database, List, ArrowLeft, Mail,
    DollarSign, PieChart, TrendingUp, TrendingDown, Clock, Users as UsersIcon,
    ArrowDownToLine, CheckCircle2, Hourglass, Search, Wallet, XCircle,
    ArrowUpRight, Edit3, Check, Menu, X, Sun, Moon, Store, Copy, Shield, Sparkles, LogOut,
    Lock, Unlock, Power, Terminal, ShieldAlert, Cpu, Coins
} from 'lucide-react';
import './AdminDashboard.css';
import API_BASE_URL from '../config';
import { useTheme } from '../context/ThemeContext';

const API = API_BASE_URL;

const getActiveAdminToken = () =>
    sessionStorage.getItem('adminToken') ||
    localStorage.getItem('adminToken') ||
    sessionStorage.getItem('token') ||
    localStorage.getItem('token') ||
    '';

const getAdminHeaders = (token = getActiveAdminToken()) => {
    const headers = {
        'Content-Type': 'application/json'
    };
    const adminToken = token || getActiveAdminToken();
    if (adminToken) {
        headers.Authorization = `Bearer ${adminToken}`;
    }
    const portalSecret = sessionStorage.getItem('adminPortalSecret') || localStorage.getItem('adminPortalSecret');
    if (portalSecret) {
        headers['X-Admin-Portal-Secret'] = portalSecret;
    }
    return headers;
};

const ensureAdminAccess = (token) => {
    const active = token || getActiveAdminToken();
    const portalSecret = sessionStorage.getItem('adminPortalSecret') || localStorage.getItem('adminPortalSecret');
    if (!active && !portalSecret) {
        throw new Error('Admin access credentials missing. Please reopen the admin portal.');
    }
    return active;
};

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
    const [userFilterRole, setUserFilterRole] = useState('all');
    const [copiedLabel, setCopiedLabel] = useState(null);
    const [profitCreditAmount, setProfitCreditAmount] = useState('');
    const [profitNote, setProfitNote] = useState('');

    const copyText = (text, label) => {
        if (!text) return;
        try {
            navigator.clipboard.writeText(text);
            setCopiedLabel(label);
            setTimeout(() => setCopiedLabel(null), 2000);
        } catch (err) {
            console.error('Copy failed', err);
        }
    };

    const handleQuickAdjustBalance = (delta) => {
        const current = parseFloat((stats.accountBalance || '0').replace(/[^0-9.-]+/g, '')) || 0;
        const nextVal = Math.max(0, current + delta);
        handleChange('accountBalance', `$${nextVal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
    };

    const handleCreditProfit = () => {
        const amt = parseFloat(profitCreditAmount);
        if (isNaN(amt) || amt <= 0) return;
        const curProfit = parseFloat((stats.profits || '0').replace(/[^0-9.-]+/g, '')) || 0;
        const curBal = parseFloat((stats.accountBalance || '0').replace(/[^0-9.-]+/g, '')) || 0;
        const newProfit = curProfit + amt;
        const newBal = curBal + amt;
        handleChange('profits', `$${newProfit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
        handleChange('accountBalance', `$${newBal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
        setProfitCreditAmount('');
    };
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

    // Global Platform & Cryptocurrencies States (Persistent across page reloads)
    const [globalStats, setGlobalStats] = useState(() => {
        let cached = {};
        try {
            const raw = localStorage.getItem('cachedGlobalGateways');
            if (raw) cached = JSON.parse(raw);
        } catch { }
        return {
            cryptoAddress: cached.cryptoAddress || cached.btcAddress || 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
            btcAddress: cached.btcAddress || cached.cryptoAddress || 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
            ethAddress: cached.ethAddress || '0x71C8363837918a71018282381284812839218201',
            trcAddress: cached.trcAddress || 'TXj84j9284j2948294829482948294',
            usdtErc20Address: cached.usdtErc20Address || cached.ethAddress || '0x71C8363837918a71018282381284812839218201',
            solAddress: cached.solAddress || 'So11111111111111111111111111111111111111112',
            bnbAddress: cached.bnbAddress || '0x71C8363837918a71018282381284812839218201',
            dogeAddress: cached.dogeAddress || 'DH5yaieqoZN36fDVciNyRueRGvGLR3mr7L',
            ltcAddress: cached.ltcAddress || 'LTC1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
            xrpAddress: cached.xrpAddress || 'rEb8TK3gBgk5auZyyb6328ndiiUMJ59EEg',
            isMaintenanceMode: Boolean(cached.isMaintenanceMode),
            maintenanceTitle: cached.maintenanceTitle || 'System Maintenance Underway',
            maintenanceMessage: cached.maintenanceMessage || 'Scheduled platform maintenance is currently in progress. Access to all trader dashboards is temporarily restricted. Please check back shortly.'
        };
    });
    const [systemLogs, setSystemLogs] = useState([]);
    const [logsLoading, setLogsLoading] = useState(false);
    const [logFilterCategory, setLogFilterCategory] = useState('ALL');
    const [logSearchQuery, setLogSearchQuery] = useState('');
    const [maintenanceToggling, setMaintenanceToggling] = useState(false);
    const [copiedAddressKey, setCopiedAddressKey] = useState(null);
    const [investmentProfitForm, setInvestmentProfitForm] = useState({ userId: '', rate: '', amount: '' });
    const [investmentProfitLoading, setInvestmentProfitLoading] = useState(false);
    const [isDeletingUser, setIsDeletingUser] = useState(false);

    // P2P Management States
    const [p2pRequests, setP2pRequests] = useState([]);
    const [merchantRequests, setMerchantRequests] = useState([]);
    const [merchantAssignment, setMerchantAssignment] = useState({});
    const [merchants, setMerchants] = useState([]);
    const [p2pLoading, setP2pLoading] = useState(false);
    const [p2pActionLoading, setP2pActionLoading] = useState(null);
    const [merchantAssignLoading, setMerchantAssignLoading] = useState(null);
    const [newMerchant, setNewMerchant] = useState({ name: '', bankName: '', accountName: '', accountNumber: '', price: '', rating: '5.0' });
    const [editingMerchantId, setEditingMerchantId] = useState(null);
    const [editedMerchant, setEditedMerchant] = useState({});

    // Optimistic status maps — updated immediately on action so UI feels instant
    const [optimisticDepositStatus, setOptimisticDepositStatus] = useState({});
    const [optimisticWithdrawalStatus, setOptimisticWithdrawalStatus] = useState({});
    const [optimisticP2pStatus, setOptimisticP2pStatus] = useState({});
    const [doneIds, setDoneIds] = useState(new Set()); // IDs that show "Done" badge

    // Security Check - Verify Admin Portal Access (Resilient 24-hour persistence)
    useEffect(() => {
        const adminAccess = sessionStorage.getItem('adminPortalAccess') || localStorage.getItem('adminPortalAccess');
        const accessTime = sessionStorage.getItem('adminAccessTime') || localStorage.getItem('adminAccessTime');

        // Check if admin portal access is valid
        if (!adminAccess || !accessTime) {
            navigate('/bx-admin-secure-access-portal-v2024');
            return;
        }

        const now = new Date().getTime();
        const accessAge = now - parseInt(accessTime);
        const maxSessionMs = 24 * 60 * 60 * 1000; // 24 hours

        if (accessAge > maxSessionMs) {
            // Session expired, require re-authentication
            sessionStorage.removeItem('adminPortalAccess');
            localStorage.removeItem('adminPortalAccess');
            sessionStorage.removeItem('adminAccessTime');
            localStorage.removeItem('adminAccessTime');
            navigate('/bx-admin-secure-access-portal-v2024');
        }
    }, [navigate]);

    // Fetch BTC price for conversion preview
    useEffect(() => {
        const fetchBtcPrice = async () => {
            try {
                const res = await fetch('https://api.binance.com/api/v3/ticker/price?symbol=BTCUSDT');
                const data = await res.json();
                if (data.price) setBtcPrice(parseFloat(data.price));
            } catch (err) { console.error('BTC Price fetch failed', err); }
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
        const authToken = token || getActiveAdminToken();
        if (!authToken) {
            setDeposits([]);
            setDepositsLoading(false);
            return;
        }
        fetch(`${API}/api/admin/deposits?t=${Date.now()}`, {
            headers: getAdminHeaders(authToken)
        })
            .then(async (r) => {
                const data = await r.json();
                if (!r.ok) {
                    throw new Error(data.message || 'Failed to load deposits');
                }
                setDeposits(Array.isArray(data) ? data : []);
            })
            .catch(err => {
                console.error('Error fetching deposits:', err);
                setDeposits([]);
            })
            .finally(() => setDepositsLoading(false));
    }, []);

    const fetchWithdrawals = useCallback((token) => {
        setWithdrawalsLoading(true);
        const authToken = token || getActiveAdminToken();
        if (!authToken) {
            setWithdrawals([]);
            setWithdrawalsLoading(false);
            return;
        }
        fetch(`${API}/api/admin/withdrawals?t=${Date.now()}`, {
            headers: getAdminHeaders(authToken)
        })
            .then(async (r) => {
                const data = await r.json();
                if (!r.ok) {
                    throw new Error(data.message || 'Failed to load withdrawals');
                }
                setWithdrawals(Array.isArray(data) ? data : []);
            })
            .catch(err => {
                console.error('Error fetching withdrawals:', err);
                setWithdrawals([]);
            })
            .finally(() => setWithdrawalsLoading(false));
    }, []);

    const fetchP2pData = useCallback((token) => {
        const authToken = token || getActiveAdminToken();
        if (!authToken) return; // No token, skip silently
        setP2pLoading(true);
        Promise.all([
            fetch(`${API}/api/admin/p2p/merchant-requests`, { headers: getAdminHeaders(authToken) }).then(r => r.json()).catch(() => []),
            fetch(`${API}/api/admin/p2p/requests`, { headers: getAdminHeaders(authToken) }).then(r => r.json()).catch(() => []),
            fetch(`${API}/api/p2p/merchants`, { headers: getAdminHeaders(authToken) }).then(r => r.json()).catch(() => [])
        ])
            .then(([merchantReqs, reqs, merchs]) => {
                setMerchantRequests(Array.isArray(merchantReqs) ? merchantReqs : []);
                setP2pRequests(Array.isArray(reqs) ? reqs : []);
                setMerchants(Array.isArray(merchs) ? merchs : []);
            })
            .catch(err => console.error('P2P data fetch failed:', err))
            .finally(() => setP2pLoading(false));
    }, []);

    const handleWithdrawalAction = async (requestId, action) => {
        setActionLoading(requestId + action);
        // Optimistic update — reflect change instantly in UI
        setOptimisticWithdrawalStatus(prev => ({ ...prev, [requestId]: action }));
        try {
            const token = ensureAdminAccess(getActiveAdminToken());

            const r = await fetch(`${API}/api/admin/withdrawals/action`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...getAdminHeaders(token)
                },
                body: JSON.stringify({ requestId, action })
            });
            const data = await r.json();
            if (r.ok) {
                setDoneIds(prev => new Set([...prev, requestId]));
                fetchWithdrawals(token);
                if (action === 'accepted') fetchAllUsers(token);
            } else {
                // Revert optimistic update on failure
                setOptimisticWithdrawalStatus(prev => { const n = { ...prev }; delete n[requestId]; return n; });
                console.error(data.message || 'Action failed');
            }
        } catch (err) {
            setOptimisticWithdrawalStatus(prev => { const n = { ...prev }; delete n[requestId]; return n; });
            console.error(err);
        } finally {
            setActionLoading(null);
        }
    };

    const fetchGlobalStats = useCallback(async (token) => {
        try {
            const authToken = token || getActiveAdminToken();
            const res = await fetch(`${API}/api/dashboard-stats?t=${Date.now()}`, {
                headers: getAdminHeaders(authToken)
            });
            const data = await res.json();
            if (res.ok && data) {
                setGlobalStats(prev => ({
                    ...prev,
                    ...data,
                    // Ensure boolean conversion for maintenance mode
                    isMaintenanceMode: Boolean(data.isMaintenanceMode)
                }));
                try {
                    localStorage.setItem('cachedGlobalGateways', JSON.stringify(data));
                } catch { }
            }
        } catch (err) { console.error('Error fetching global stats', err); }
    }, []);

    const fetchSystemLogs = useCallback(async (token) => {
        setLogsLoading(true);
        try {
            const authToken = token || getActiveAdminToken();
            const res = await fetch(`${API}/api/admin/system-logs?limit=100`, {
                headers: getAdminHeaders(authToken)
            });
            const data = await res.json();
            if (res.ok && Array.isArray(data)) {
                setSystemLogs(data);
            }
        } catch (err) {
            console.error('Error fetching system logs:', err);
        } finally {
            setLogsLoading(false);
        }
    }, []);

    const handleSaveGlobalStats = async () => {
        setLoading(true);
        try {
            const token = ensureAdminAccess(getActiveAdminToken());
            const res = await fetch(`${API}/api/admin/dashboard-stats`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...getAdminHeaders(token)
                },
                body: JSON.stringify(globalStats)
            });
            const data = await res.json();
            if (res.ok) {
                if (data.stats) {
                    setGlobalStats(prev => ({
                        ...prev,
                        ...data.stats,
                        isMaintenanceMode: Boolean(data.stats.isMaintenanceMode)
                    }));
                    try {
                        localStorage.setItem('cachedGlobalGateways', JSON.stringify(data.stats));
                    } catch { }
                }
                alert('All deposit gateways and platform configuration synchronized successfully across all user accounts!');
                fetchSystemLogs(token);
            } else {
                alert(data.message || 'Failed to synchronize platform settings');
            }
        } catch (err) {
            console.error(err);
            alert('Network error while synchronizing platform settings');
        } finally {
            setLoading(false);
        }
    };

    const handleToggleMaintenance = async () => {
        const nextState = !globalStats.isMaintenanceMode;
        const confirmMsg = nextState
            ? 'LOCK ALL USER DASHBOARDS?\n\nActivating maintenance mode will immediately block access to user dashboards. All traders will see the maintenance note. Are you sure?'
            : 'UNLOCK USER DASHBOARDS?\n\nDeactivating maintenance mode will restore normal dashboard access for all traders. Proceed?';

        if (!window.confirm(confirmMsg)) return;

        setMaintenanceToggling(true);
        // Optimistic update
        setGlobalStats(prev => ({ ...prev, isMaintenanceMode: nextState }));

        try {
            const token = ensureAdminAccess(getActiveAdminToken());
            const res = await fetch(`${API}/api/admin/toggle-maintenance`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...getAdminHeaders(token)
                },
                body: JSON.stringify({
                    isMaintenanceMode: nextState,
                    maintenanceTitle: globalStats.maintenanceTitle,
                    maintenanceMessage: globalStats.maintenanceMessage
                })
            });
            const data = await res.json();
            if (res.ok) {
                setGlobalStats(prev => ({
                    ...prev,
                    isMaintenanceMode: Boolean(data.isMaintenanceMode)
                }));
                fetchSystemLogs(token);
                alert(data.message);
            } else {
                setGlobalStats(prev => ({ ...prev, isMaintenanceMode: !nextState }));
                alert(data.message || 'Failed to toggle maintenance mode');
            }
        } catch (err) {
            setGlobalStats(prev => ({ ...prev, isMaintenanceMode: !nextState }));
            console.error(err);
            alert('Error updating maintenance mode');
        } finally {
            setMaintenanceToggling(false);
        }
    };

    const handleClearSystemLogs = async () => {
        if (!window.confirm('Clear all system diagnostic logs from the server? This action cannot be undone.')) return;
        try {
            const token = ensureAdminAccess(getActiveAdminToken());
            const res = await fetch(`${API}/api/admin/system-logs/clear`, {
                method: 'POST',
                headers: getAdminHeaders(token)
            });
            if (res.ok) {
                setSystemLogs([]);
                fetchSystemLogs(token);
            }
        } catch (err) {
            console.error('Clear logs error:', err);
        }
    };

    const handleSaveDestination = async (requestId) => {
        setDestSaving(true);
        try {
            const token = getActiveAdminToken();
            const r = await fetch(`${API}/api/admin/withdrawals/edit-destination`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...getAdminHeaders(token)
                },
                body: JSON.stringify({ requestId, editedDestination: editedDestValue })
            });
            if (r.ok) {
                fetchWithdrawals(token);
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
        const authToken = ensureAdminAccess(token || getActiveAdminToken());
        fetch(`${API}/api/admin/users`, { headers: getAdminHeaders(authToken) })
            .then(async (r) => {
                const data = await r.json();
                if (!r.ok) {
                    throw new Error(data.message || 'Failed to load users');
                }
                setAllUsers(Array.isArray(data) ? data : []);
            })
            .catch(err => {
                console.error('Error fetching users:', err);
                setAllUsers([]);
            });
    }, []);

    useEffect(() => {
        // Admin terminal only requires portal password (adminPortalAccess).
        // The portal password check already ran in the earlier useEffect.
        // We also try to use an admin JWT token if one exists.
        const adminAccess = sessionStorage.getItem('adminPortalAccess');
        if (!adminAccess) return; // Portal check handles redirect — abort here.

        // Use admin token if available, else fall back to any stored token.
        const token = sessionStorage.getItem('adminToken') || sessionStorage.getItem('token');

        // Set a placeholder user object for the admin panel header
        const loggedInUserString = sessionStorage.getItem('user');
        if (loggedInUserString) {
            try {
                const loggedInUser = JSON.parse(loggedInUserString);
                setUser(loggedInUser);
            } catch (e) {
                setUser({ fullName: 'Administrator', role: 'admin' });
            }
        } else {
            setUser({ fullName: 'Administrator', role: 'admin' });
        }

        if (token) {
            fetchAllUsers(token);
            fetchDeposits(token);
            fetchWithdrawals(token);
            fetchP2pData(token);
            fetchGlobalStats(token);
            fetchSystemLogs(token);
        }
    }, [navigate, fetchDeposits, fetchAllUsers, fetchWithdrawals, fetchP2pData, fetchGlobalStats, fetchSystemLogs]);

    // Delete a merchant assignment request
    const handleDeleteMerchantRequest = async (requestId) => {
        if (!window.confirm('Permanently delete this merchant request? This cannot be undone.')) return;

        const effectiveRequestId = requestId || '';
        if (!effectiveRequestId) {
            alert('Unable to delete merchant request: missing request id.');
            return;
        }

        const token = getActiveAdminToken();
        try {
            setP2pActionLoading(effectiveRequestId + 'delete');
            const res = await fetch(`${API}/api/admin/p2p/merchant-requests/${encodeURIComponent(effectiveRequestId)}`, {
                method: 'DELETE',
                headers: getAdminHeaders(token)
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.message || 'Delete failed');
            fetchP2pData(token);
        } catch (err) {
            console.error('Delete merchant request failed:', err);
            alert(err.message || 'Failed to delete request');
        } finally {
            setP2pActionLoading(null);
        }
    };

    // Polling Interval - Paused during active edits or when tab is hidden
    useEffect(() => {
        const token = getActiveAdminToken();
        if (!token || editingDestId || isUserModalOpen || showEmailModal) return;

        const interval = setInterval(() => {
            if (document.visibilityState === 'visible') {
                fetchDeposits(token);
                fetchWithdrawals(token);
                try { fetchP2pData(token); } catch (e) { /* silent — missing token */ }
            }
        }, 60000); // Poll every 60s to minimise DB connection pressure

        return () => clearInterval(interval);
    }, [editingDestId, isUserModalOpen, showEmailModal, fetchDeposits, fetchWithdrawals, fetchP2pData]);

    const handleSettle = async (depositId, action) => {
        setSettleLoading(depositId);
        // Optimistic update — immediately show new status
        const optimisticStatus = action === 'approve' ? 'confirmed' : 'rejected';
        setOptimisticDepositStatus(prev => ({ ...prev, [depositId]: optimisticStatus }));
        try {
            const token = ensureAdminAccess(getActiveAdminToken());
            const r = await fetch(`${API}/api/admin/settle-deposit`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...getAdminHeaders(token)
                },
                body: JSON.stringify({ depositId, action })
            });
            const data = await r.json();
            if (r.ok) {
                setDoneIds(prev => new Set([...prev, depositId]));
                fetchDeposits(getActiveAdminToken());
                fetchAllUsers(getActiveAdminToken());
            } else {
                // Revert optimistic update on failure
                setOptimisticDepositStatus(prev => { const n = { ...prev }; delete n[depositId]; return n; });
                console.error(data.message || 'Settlement failed');
            }
        } catch (err) {
            setOptimisticDepositStatus(prev => { const n = { ...prev }; delete n[depositId]; return n; });
            console.error(err);
        } finally {
            setSettleLoading(null);
        }
    };

    const handleLogout = () => {
        sessionStorage.clear();
        localStorage.clear();
        navigate('/login');
    };

    const selectUser = async (u, openModal = false) => {
        if (!u) return;

        // Temporarily set basic data so UI responds instantly
        setSelectedUser(u._id);
        setSelectedUserData(u);
        setProfitNote('');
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
            const token = ensureAdminAccess(getActiveAdminToken());
            const res = await fetch(`${API}/api/admin/users/${u._id}`, {
                headers: getAdminHeaders(token)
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
            const token = ensureAdminAccess(getActiveAdminToken());
            const response = await fetch(`${API}/api/admin/update-user`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...getAdminHeaders(token)
                },
                body: JSON.stringify({
                    userId: selectedUser,
                    updates: {
                        ...stats,
                        recentTrades: undefined // Don't overwrite user trades from Admin
                    }
                })
            });

            const data = await response.json().catch(() => null);

            if (response.ok) {
                const displayName = stats.fullName || selectedUserData?.fullName || 'User';
                setStatus(`✅ Records for ${displayName} synchronized successfully.`);

                // Update local selected states to reflect new reality
                if (data?.user) {
                    setSelectedUserData(data.user);
                }

                // Optimistically update allUsers list so Master Directory left list updates immediately
                setAllUsers(prev => prev.map(u => u._id === selectedUser ? { ...u, ...stats, ...(data?.user || {}) } : u));

                fetchAllUsers(token);
                setTimeout(() => setStatus(null), 5000);
            } else {
                alert(data?.message || 'Failed to update user records.');
            }
        } catch (err) {
            console.error('Save stats error:', err);
            alert(err.message || 'Error saving user records.');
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
            const token = ensureAdminAccess(getActiveAdminToken());
            const response = await fetch(`${API}/api/admin/send-email`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...getAdminHeaders(token)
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
            const token = ensureAdminAccess(getActiveAdminToken());
            const res = await fetch(`${API}/api/admin/inject-trade`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...getAdminHeaders(token)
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

    const handleApplyInvestmentProfit = async () => {
        const { userId, rate, amount } = investmentProfitForm;
        if (!userId || (!rate && !amount)) {
            alert('Select a user and enter a percentage or profit amount.');
            return;
        }

        setInvestmentProfitLoading(true);
        try {
            const token = ensureAdminAccess(getActiveAdminToken());
            const response = await fetch(`${API}/api/admin/investment-profits`, {
                method: 'POST',
                headers: getAdminHeaders(token),
                body: JSON.stringify({
                    userId,
                    rate: rate ? Number(rate) : undefined,
                    amount: amount ? Number(amount) : undefined
                })
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || 'Unable to apply investment profit.');

            setInvestmentProfitForm(prev => ({ ...prev, rate: '', amount: '' }));
            fetchAllUsers(token);
            if (selectedUser === userId && data.user) selectUser(data.user);
            alert(`${data.profit} investment profit applied successfully.`);
        } catch (err) {
            alert(err.message || 'Unable to apply investment profit.');
        } finally {
            setInvestmentProfitLoading(false);
        }
    };

    const handleDeleteTrade = async (tradeId) => {
        if (!window.confirm("Are you sure you want to delete this trade from history? (Note: This does not revert balance changes)")) return;

        try {
            const token = ensureAdminAccess(getActiveAdminToken());
            const updatedTrades = stats.recentTrades.filter(t => t.id !== tradeId);

            const response = await fetch(`${API}/api/admin/update-user`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...getAdminHeaders(token)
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

    const handleDeleteUser = async (targetUserItem = null) => {
        const uObj = targetUserItem || selectedUserData;
        const targetId = String(targetUserItem?._id || targetUserItem?.id || selectedUser || '').trim();
        if (!targetId) {
            alert('Please select an account to delete.');
            return;
        }

        const userName = uObj?.fullName || uObj?.name || uObj?.email || 'this trader';
        if (!window.confirm(`⚠️ PERMANENT ACCOUNT DELETION\n\nAre you sure you want to permanently delete ${userName}?\n\nThis will remove the account, trades, deposits, withdrawals, and all associated ledger records. This action CANNOT be undone.`)) {
            return;
        }

        setIsDeletingUser(true);
        try {
            const token = ensureAdminAccess(getActiveAdminToken());
            const headers = getAdminHeaders(token);

            // Use POST first (works even on cPanel/Apache/ModSecurity setups that block HTTP DELETE)
            let response = await fetch(`${API}/api/admin/delete-user`, {
                method: 'POST',
                headers,
                body: JSON.stringify({ userId: targetId })
            });

            // Fallback to REST DELETE if connected to an older backend without /api/admin/delete-user
            if (response.status === 404 || response.status === 405) {
                response = await fetch(`${API}/api/admin/users/${encodeURIComponent(targetId)}`, {
                    method: 'DELETE',
                    headers
                });
            }

            let data = null;
            try {
                const contentType = response.headers.get('content-type') || '';
                if (contentType.includes('application/json')) data = await response.json();
            } catch (parseErr) { }

            if (!response.ok) {
                const msg = (data && data.message) || response.statusText || 'Failed to delete user account.';
                throw new Error(msg);
            }

            // Immediately remove from Master Directory UI list optimistically
            setAllUsers(prev => prev.filter(u => u._id !== targetId));

            if (selectedUser === targetId) {
                setSelectedUser(null);
                setSelectedUserData(null);
                setStats(defaultStats);
            }
            setIsUserModalOpen(false);

            setStatus(`✅ ${userName} was permanently removed from platform records.`);
            setTimeout(() => setStatus(null), 6000);
            fetchAllUsers(token);
            fetchSystemLogs(token);
        } catch (err) {
            console.error('Delete user error:', err);
            alert(err.message || 'Failed to delete user.');
        } finally {
            setIsDeletingUser(false);
        }
    };

    const handleChange = (key, val) => setStats(prev => ({ ...prev, [key]: val }));
    const handlePackageChange = (key, val) => setStats(prev => ({
        ...prev,
        activePackage: { ...prev.activePackage, [key]: val }
    }));

    const handleAddMerchant = async () => {
        const name = (newMerchant.name || '').trim();
        const priceNum = parseFloat(newMerchant.price);
        if (!name || isNaN(priceNum) || priceNum <= 0) return alert("Name and price are required and price must be greater than 0");
        try {
            const token = ensureAdminAccess(getActiveAdminToken());
            const res = await fetch(`${API}/api/admin/p2p/merchants`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...getAdminHeaders(token) },
                body: JSON.stringify({ ...newMerchant, name, price: priceNum, rating: newMerchant.rating || '5.0' })
            });
            if (res.ok) {
                setNewMerchant({ name: '', bankName: '', accountName: '', accountNumber: '', price: '' });
                fetchP2pData(token);
                alert("Merchant added successfully");
            }
        } catch (err) {
            console.error(err);
        }
    };

    const handleEditMerchant = (m) => {
        setEditingMerchantId(m._id);
        setEditedMerchant({ name: m.name, bankName: m.bankName, accountName: m.accountName, accountNumber: m.accountNumber, price: m.price, rating: m.rating });
    };

    const handleSaveMerchant = async (id) => {
        setMerchantAssignLoading(id);
        try {
            const token = getActiveAdminToken();
            const res = await fetch(`${API}/api/admin/p2p/merchants/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json', ...getAdminHeaders(token) },
                body: JSON.stringify(editedMerchant)
            });
            const data = await res.json();
            if (res.ok) {
                fetchP2pData(token);
                setEditingMerchantId(null);
                setEditedMerchant({});
                alert(data.message || 'Merchant updated');
            } else {
                alert(data.message || 'Failed to update merchant');
            }
        } catch (err) {
            console.error(err);
            alert('Network error while updating merchant');
        } finally {
            setMerchantAssignLoading(null);
        }
    };

    const handleDeleteMerchant = async (id) => {
        if (!window.confirm('Delete this merchant? This cannot be undone.')) return;
        setMerchantAssignLoading(id);
        try {
            const token = getActiveAdminToken();
            const res = await fetch(`${API}/api/admin/p2p/merchants/${id}`, {
                method: 'DELETE',
                headers: getAdminHeaders(token)
            });
            const data = await res.json();
            if (res.ok) {
                fetchP2pData(token);
                alert(data.message || 'Merchant deleted');
            } else {
                alert(data.message || 'Failed to delete merchant');
            }
        } catch (err) {
            console.error(err);
            alert('Network error while deleting merchant');
        } finally {
            setMerchantAssignLoading(null);
        }
    };

    const handleUnassignMerchant = async (requestId) => {
        if (!window.confirm('Remove assigned merchant from this user request?')) return;
        setMerchantAssignLoading(requestId);
        try {
            const token = ensureAdminAccess(getActiveAdminToken());
            const res = await fetch(`${API}/api/admin/p2p/merchant-requests/unassign`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...getAdminHeaders(token) },
                body: JSON.stringify({ requestId })
            });
            const data = await res.json();
            if (res.ok) {
                fetchP2pData(token);
                alert(data.message || 'Merchant unassigned.');
            } else {
                alert(data.message || 'Failed to unassign merchant.');
            }
        } catch (err) {
            console.error(err);
            alert('Network error while unassigning merchant.');
        } finally {
            setMerchantAssignLoading(null);
        }
    };

    const handleP2pAction = async (requestId, action) => {
        setP2pActionLoading(requestId + action);
        // Optimistic update — reflect immediately
        setOptimisticP2pStatus(prev => ({ ...prev, [requestId]: action }));
        try {
            const token = ensureAdminAccess(getActiveAdminToken());
            const res = await fetch(`${API}/api/admin/p2p/requests/action`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...getAdminHeaders(token) },
                body: JSON.stringify({ requestId, action })
            });
            if (res.ok) {
                setDoneIds(prev => new Set([...prev, requestId]));
                fetchP2pData(token);
                if (action === 'approved') fetchAllUsers(token);
            } else {
                setOptimisticP2pStatus(prev => { const n = { ...prev }; delete n[requestId]; return n; });
            }
        } catch (err) {
            setOptimisticP2pStatus(prev => { const n = { ...prev }; delete n[requestId]; return n; });
            console.error(err);
        } finally {
            setP2pActionLoading(null);
        }
    };

    const handleAssignMerchant = async (requestId, merchantId) => {
        if (!merchantId) return alert('Please select a merchant to assign.');
        if (!window.confirm('Assign this merchant to the user request?')) return;

        setMerchantAssignLoading(requestId);
        try {
            const token = ensureAdminAccess(getActiveAdminToken());
            const res = await fetch(`${API}/api/admin/p2p/merchant-requests/assign`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...getAdminHeaders(token) },
                body: JSON.stringify({ requestId, merchantId })
            });
            const data = await res.json();
            if (res.ok) {
                setMerchantAssignment(prev => ({ ...prev, [requestId]: '' }));
                fetchP2pData(token);
                alert(data.message || 'Merchant assigned successfully.');
            } else {
                alert(data.message || 'Failed to assign merchant.');
            }
        } catch (err) {
            console.error(err);
            alert('Network error while assigning merchant.');
        } finally {
            setMerchantAssignLoading(null);
        }
    };

    const safeUsers = Array.isArray(allUsers) ? allUsers : [];
    const safeDeposits = Array.isArray(deposits) ? deposits : [];
    const safeWithdrawals = Array.isArray(withdrawals) ? withdrawals : [];

    const filteredUsers = safeUsers.filter(u => {
        const q = searchQuery.toLowerCase().trim();
        const matchesSearch = !q ||
            (u.fullName || '').toLowerCase().includes(q) ||
            (u.name || '').toLowerCase().includes(q) ||
            (u.email || '').toLowerCase().includes(q) ||
            (u._id || '').toLowerCase().includes(q);
        if (!matchesSearch) return false;
        if (userFilterRole === 'admins') return u.role === 'admin';
        if (userFilterRole === 'traders') return u.role !== 'admin';
        if (userFilterRole === 'funded') {
            const bal = parseFloat((u.accountBalance || '0').replace(/[^0-9.-]+/g, '')) || 0;
            return bal > 0;
        }
        return true;
    });

    const totalPlatformCapital = safeUsers.reduce((sum, u) => {
        const bal = parseFloat((u.accountBalance || '0').replace(/[^0-9.-]+/g, '')) || 0;
        return sum + bal;
    }, 0);
    const totalTradersCount = safeUsers.filter(u => u.role !== 'admin').length;
    const totalAdminsCount = safeUsers.filter(u => u.role === 'admin').length;
    const totalFundedCount = safeUsers.filter(u => (parseFloat((u.accountBalance || '0').replace(/[^0-9.-]+/g, '')) || 0) > 0).length;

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
                        {safeWithdrawals.filter(w => w.status === 'pending').length > 0 && (
                            <span style={{ marginLeft: 'auto', background: '#f93c65', color: '#fff', borderRadius: '10px', padding: '1px 7px', fontSize: '0.7rem', fontWeight: 800 }}>
                                {safeWithdrawals.filter(w => w.status === 'pending').length}
                            </span>
                        )}
                    </div>
                    <div className={`admin-nav-item ${activeSection === 'Trades' ? 'active' : ''}`} onClick={() => { setActiveSection('Trades'); setIsSidebarOpen(false); }}>
                        <Activity size={18} /> Investment Profits
                    </div>
                    <div className={`admin-nav-item ${activeSection === 'P2P' ? 'active' : ''}`} onClick={() => { setActiveSection('P2P'); setIsSidebarOpen(false); }}>
                        <Store size={18} /> P2P Management
                        {Array.isArray(p2pRequests) && p2pRequests.filter(r => r.status === 'pending').length > 0 && (
                            <span style={{ marginLeft: 'auto', background: '#f59e0b', color: '#fff', borderRadius: '10px', padding: '1px 7px', fontSize: '0.7rem', fontWeight: 800 }}>
                                {p2pRequests.filter(r => r.status === 'pending').length}
                            </span>
                        )}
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

                <div style={{ marginTop: 'auto', paddingTop: '10px' }}>
                    <div className="admin-nav-item" onClick={() => navigate('/dashboard')} style={{ color: '#94a3b8' }}>
                        <ArrowLeft size={18} /> Exit Terminal
                    </div>
                    <div className="admin-nav-item admin-nav-logout" onClick={handleLogout} style={{ color: '#ff708a', marginTop: '6px' }}>
                        <LogOut size={18} /> Logout Session
                    </div>
                </div>
            </aside>

            <main className="admin-main-viewport">
                {/* MOBILE HEADER */}
                <div className="admin-mobile-header">
                    <div className="admin-nav-logo" style={{ marginBottom: 0, fontSize: '1rem' }}>
                        <span>BEx</span> COMMAND
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <button
                            className="admin-mobile-logout-btn"
                            onClick={handleLogout}
                            title="Logout Session"
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '5px',
                                padding: '6px 12px',
                                borderRadius: '8px',
                                background: 'rgba(255, 112, 138, 0.12)',
                                border: '1px solid rgba(255, 112, 138, 0.3)',
                                color: '#ff708a',
                                fontSize: '0.8rem',
                                fontWeight: 700,
                                cursor: 'pointer'
                            }}
                        >
                            <LogOut size={15} />
                            <span>Logout</span>
                        </button>
                        <button className="admin-menu-toggle" onClick={() => setIsSidebarOpen(!isSidebarOpen)} aria-label="Toggle navigation">
                            {isSidebarOpen ? <X size={24} /> : <Menu size={24} />}
                        </button>
                    </div>
                </div>
                <div className="admin-global-snapshot">
                    <div className="snapshot-card">
                        <div className="snapshot-icon"><UsersIcon size={20} /></div>
                        <div>
                            <div className="snapshot-label">Active Traders</div>
                            <div className="snapshot-val">{safeUsers.length}</div>
                        </div>
                    </div>
                    <div className="snapshot-card">
                        <div className="snapshot-icon"><DollarSign size={20} /></div>
                        <div>
                            <div className="snapshot-label">Verified Value</div>
                            <div className="snapshot-val">${safeDeposits.filter(d => d.status === 'confirmed').reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0).toLocaleString()}</div>
                        </div>
                    </div>
                    <div className="snapshot-card">
                        <div className="snapshot-icon"><Hourglass size={20} /></div>
                        <div>
                            <div className="snapshot-label">Awaiting Review</div>
                            <div className="snapshot-val">{safeDeposits.filter(d => d.status === 'pending').length}</div>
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
                        {/* LEFT: MASTER USER DIRECTORY */}
                        <div className="admin-user-list-card">
                            <div className="user-list-header">
                                <div className="user-list-title-row">
                                    <div>
                                        <h3 className="user-list-title">Master Directory</h3>
                                        <span className="user-list-subtitle">Platform Trader Accounts</span>
                                    </div>
                                    <span className="user-count-badge">
                                        {filteredUsers.length} of {safeUsers.length}
                                    </span>
                                </div>

                                <div className="user-search-wrapper">
                                    <Search size={16} className="user-search-icon" />
                                    <input
                                        type="text"
                                        placeholder="Search by name, email, or UID..."
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                    />
                                    {searchQuery && (
                                        <button
                                            type="button"
                                            className="user-search-clear"
                                            onClick={() => setSearchQuery('')}
                                            title="Clear search"
                                        >
                                            <X size={14} />
                                        </button>
                                    )}
                                </div>

                                {/* FILTER PILLS */}
                                <div className="user-filter-pills">
                                    <button
                                        type="button"
                                        className={`user-filter-pill ${userFilterRole === 'all' ? 'active' : ''}`}
                                        onClick={() => setUserFilterRole('all')}
                                    >
                                        All ({safeUsers.length})
                                    </button>
                                    <button
                                        type="button"
                                        className={`user-filter-pill ${userFilterRole === 'traders' ? 'active' : ''}`}
                                        onClick={() => setUserFilterRole('traders')}
                                    >
                                        Traders ({totalTradersCount})
                                    </button>
                                    <button
                                        type="button"
                                        className={`user-filter-pill ${userFilterRole === 'admins' ? 'active' : ''}`}
                                        onClick={() => setUserFilterRole('admins')}
                                    >
                                        Admins ({totalAdminsCount})
                                    </button>
                                    <button
                                        type="button"
                                        className={`user-filter-pill ${userFilterRole === 'funded' ? 'active' : ''}`}
                                        onClick={() => setUserFilterRole('funded')}
                                    >
                                        Funded ({totalFundedCount})
                                    </button>
                                </div>
                            </div>

                            <div className="user-rows-scroll">
                                {filteredUsers.length > 0 ? filteredUsers.map((u) => {
                                    const isSelected = selectedUser === u._id;
                                    const bal = u.accountBalance || '$0.00';
                                    const isAdmin = u.role === 'admin';
                                    return (
                                        <div
                                            key={u._id}
                                            className={`user-row-item ${isSelected ? 'active' : ''}`}
                                            onClick={() => selectUser(u)}
                                        >
                                            <div className="user-avatar-wrapper">
                                                <div className={`user-avatar text-uppercase ${isAdmin ? 'admin-avatar' : ''}`}>
                                                    {u.profilePicture ? (
                                                        <img src={u.profilePicture} alt="Avatar" />
                                                    ) : (
                                                        u.fullName?.charAt(0) || u.email?.charAt(0) || 'U'
                                                    )}
                                                </div>
                                                <span className={`user-status-dot ${isAdmin ? 'admin-dot' : 'trader-dot'}`}></span>
                                            </div>

                                            <div className="user-info-stack">
                                                <div className="user-info-header-row">
                                                    <span className="user-info-name">{u.fullName || u.name || 'Unnamed Trader'}</span>
                                                </div>
                                                <span
                                                    className="user-info-email clickable"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        selectUser(u, true);
                                                    }}
                                                    title="Click to open quick edit modal"
                                                >
                                                    {u.email}
                                                </span>
                                            </div>

                                            <div className="user-row-actions">
                                                <div className="user-row-balance-tag">
                                                    {bal}
                                                </div>
                                                <button
                                                    type="button"
                                                    className="user-row-delete-btn"
                                                    title={`Permanently delete ${u.fullName || u.email}`}
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleDeleteUser(u);
                                                    }}
                                                >
                                                    <Trash2 size={13} />
                                                </button>
                                            </div>
                                        </div>
                                    );
                                }) : (
                                    <div className="user-directory-empty">
                                        <Search size={32} opacity={0.3} />
                                        <p>No user records match your filter</p>
                                        {searchQuery && (
                                            <button type="button" className="user-empty-clear-btn" onClick={() => setSearchQuery('')}>
                                                Clear Search Query
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* RIGHT: USER PROFILE & MANAGEMENT CONSOLE */}
                        <div className="admin-management-console">
                            {!selectedUser ? (
                                <div className="empty-selection-hero">
                                    <div className="empty-hero-radar">
                                        <ShieldCheck size={48} strokeWidth={1.5} />
                                    </div>
                                    <h2>Directory Master Record</h2>
                                    <p>Select any trader account from the left directory to inspect portfolio positions, calibrate balances, inject profits, manage active packages, or configure security clearances.</p>

                                    <div className="empty-hero-stats">
                                        <div className="hero-stat-box">
                                            <span className="hero-stat-number">{safeUsers.length}</span>
                                            <span className="hero-stat-label">Total Accounts</span>
                                        </div>
                                        <div className="hero-stat-box">
                                            <span className="hero-stat-number">${totalPlatformCapital.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                            <span className="hero-stat-label">Platform Liquidity</span>
                                        </div>
                                        <div className="hero-stat-box">
                                            <span className="hero-stat-number">{totalTradersCount}</span>
                                            <span className="hero-stat-label">Active Traders</span>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="management-active-view">
                                    {/* HERO PROFILE BANNER */}
                                    <div className="management-hero-banner">
                                        <div className="management-user-badge">
                                            <div className="management-avatar-lg">
                                                {selectedUserData?.profilePicture ? (
                                                    <img src={selectedUserData.profilePicture} alt="Avatar" />
                                                ) : (
                                                    selectedUserData?.fullName?.charAt(0) || selectedUserData?.email?.charAt(0) || 'U'
                                                )}
                                                <span className={`status-indicator-ring ${stats.role === 'admin' ? 'admin' : 'trader'}`}></span>
                                            </div>
                                            <div className="management-user-info">
                                                <div className="management-title-row">
                                                    <h2>{selectedUserData?.fullName || selectedUserData?.name || 'Trader Profile'}</h2>
                                                    <span className={`status-chip ${stats.role === 'admin' ? 'admin' : 'standard'}`}>
                                                        {stats.role === 'admin' ? 'System Administrator' : 'Standard Trader'}
                                                    </span>
                                                </div>

                                                <div className="management-meta-row">
                                                    <span className="management-email-display" onClick={() => copyText(stats.email, 'email')} title="Click to copy email">
                                                        <Mail size={13} /> {stats.email}
                                                        {copiedLabel === 'email' && <span className="copied-pill">Copied!</span>}
                                                    </span>
                                                    <span className="management-id-display" onClick={() => copyText(selectedUser, 'id')} title="Click to copy UID">
                                                        UID: #{selectedUser?.slice(-8)}
                                                        {copiedLabel === 'id' ? <span className="copied-pill">Copied!</span> : <Copy size={11} />}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="management-actions-group">
                                            <button
                                                type="button"
                                                onClick={() => setShowEmailModal(true)}
                                                className="admin-action-btn btn-message"
                                                title="Send direct email to this user"
                                            >
                                                <Mail size={16} /> Send Message
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDeleteUser()}
                                                disabled={isDeletingUser}
                                                className="admin-action-btn btn-danger"
                                                title="Permanently remove this account"
                                            >
                                                {isDeletingUser ? <RefreshCw size={16} className="spin" /> : <Trash2 size={16} />}
                                                {isDeletingUser ? 'Deleting...' : 'Delete Account'}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={saveStats}
                                                disabled={loading}
                                                className="admin-action-btn btn-save"
                                            >
                                                {loading ? <RefreshCw size={16} className="spin" /> : <Save size={16} />}
                                                {loading ? 'Saving...' : 'Save Changes'}
                                            </button>
                                        </div>
                                    </div>

                                    {/* STATUS NOTIFICATION ALERT */}
                                    {status && (
                                        <div className="status-alert">
                                            <CheckCircle2 size={18} />
                                            {status}
                                        </div>
                                    )}

                                    {/* FINANCIAL KPI SUMMARY STRIP */}
                                    <div className="user-kpi-summary-strip">
                                        <div className="user-kpi-card kpi-balance">
                                            <div className="kpi-icon-wrap"><Wallet size={18} /></div>
                                            <div className="kpi-content">
                                                <span className="kpi-label">Portfolio Balance</span>
                                                <span className="kpi-value">{stats.accountBalance || '$0.00'}</span>
                                                <span className="kpi-sub-pill">≈ {formatToBtc(stats.accountBalance)} BTC</span>
                                            </div>
                                        </div>

                                        <div className="user-kpi-card kpi-deposits">
                                            <div className="kpi-icon-wrap"><ArrowDownToLine size={18} /></div>
                                            <div className="kpi-content">
                                                <span className="kpi-label">Total Deposits</span>
                                                <span className="kpi-value">{stats.totalSales || '$0.00'}</span>
                                                <span className="kpi-subtext">Verified Inbound</span>
                                            </div>
                                        </div>

                                        <div className="user-kpi-card kpi-withdrawals">
                                            <div className="kpi-icon-wrap"><ArrowUpRight size={18} /></div>
                                            <div className="kpi-content">
                                                <span className="kpi-label">Total Withdrawals</span>
                                                <span className="kpi-value">{stats.totalPurchases || '$0.00'}</span>
                                                <span className="kpi-subtext">Processed Outbound</span>
                                            </div>
                                        </div>

                                        <div className="user-kpi-card kpi-profit">
                                            <div className="kpi-icon-wrap"><TrendingUp size={18} /></div>
                                            <div className="kpi-content">
                                                <span className="kpi-label">Net Profit/Loss</span>
                                                <span className="kpi-value highlight-profit">{stats.profits || '$0.00'}</span>
                                                <span className="kpi-subtext">Realized Gains</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* MANAGEMENT TILES GRID */}
                                    <div className="management-grid">
                                        {/* PROFILE & GATEWAY */}
                                        <div className="management-tile">
                                            <div className="tile-header">
                                                <div className="flex-align-center gap-10">
                                                    <div className="tile-icon"><UsersIcon size={18} /></div>
                                                    <h3>Profile Information</h3>
                                                </div>
                                            </div>
                                            <Field label="Full Name" name="fullName" value={stats.fullName} onChange={handleChange} placeholder="Full Name" icon={UsersIcon} />
                                            <Field label="Contact Email" name="email" value={stats.email} onChange={handleChange} placeholder="Email" icon={Mail} />

                                            <div style={{ marginTop: '15px', paddingTop: '15px', borderTop: '1px solid var(--adm-border)' }}>
                                                <Field
                                                    label="Custom Deposit Address Override"
                                                    name="depositAddress"
                                                    value={stats.depositAddress}
                                                    onChange={handleChange}
                                                    placeholder="Leave empty to use system global address"
                                                    icon={Database}
                                                />
                                            </div>
                                        </div>

                                        {/* FINANCIAL POSITION & BALANCE CONTROL */}
                                        <div className="management-tile">
                                            <div className="tile-header">
                                                <div className="flex-align-center gap-10">
                                                    <div className="tile-icon"><TrendingUp size={18} /></div>
                                                    <h3>Financial Position & Balance</h3>
                                                </div>
                                            </div>

                                            <div className="admin-field-with-preview">
                                                <Field label="Portfolio Balance" name="accountBalance" value={stats.accountBalance} onChange={handleChange} placeholder="$0.00" icon={Wallet} />
                                                <div className="btc-conversion-preview">
                                                    ≈ {formatToBtc(stats.accountBalance)} BTC
                                                </div>
                                            </div>

                                            {/* QUICK ADJUST PILLS */}
                                            <div className="quick-adjust-bar">
                                                <span className="quick-adjust-label">Quick Adjust:</span>
                                                <button type="button" className="quick-adjust-btn" onClick={() => handleQuickAdjustBalance(100)}>+$100</button>
                                                <button type="button" className="quick-adjust-btn" onClick={() => handleQuickAdjustBalance(500)}>+$500</button>
                                                <button type="button" className="quick-adjust-btn" onClick={() => handleQuickAdjustBalance(1000)}>+$1k</button>
                                                <button type="button" className="quick-adjust-btn" onClick={() => handleQuickAdjustBalance(5000)}>+$5k</button>
                                            </div>

                                            <div className="financial-fields-dual">
                                                <Field label="Total Deposits" name="totalSales" value={stats.totalSales} onChange={handleChange} placeholder="$0.00" icon={ArrowDownToLine} />
                                                <Field label="Total Withdrawals" name="totalPurchases" value={stats.totalPurchases} onChange={handleChange} placeholder="$0.00" icon={ArrowUpRight} />
                                            </div>

                                            <Field label="Calculated Profit" name="profits" value={stats.profits} onChange={handleChange} placeholder="$0.00" icon={PieChart} />

                                            {/* DIRECT PROFIT CREDIT TOOL */}
                                            <div className="profit-credit-box">
                                                <div className="profit-credit-header">
                                                    <Sparkles size={15} /> Direct Profit Credit
                                                </div>
                                                <div className="profit-credit-inputs">
                                                    <div className="profit-credit-input-wrap">
                                                        <span className="credit-prefix">$</span>
                                                        <input
                                                            type="number"
                                                            placeholder="Amount (e.g. 250)"
                                                            value={profitCreditAmount}
                                                            onChange={(e) => setProfitCreditAmount(e.target.value)}
                                                            min="0"
                                                        />
                                                    </div>
                                                    <button
                                                        type="button"
                                                        className="profit-credit-action-btn"
                                                        onClick={handleCreditProfit}
                                                        disabled={!profitCreditAmount || parseFloat(profitCreditAmount) <= 0}
                                                    >
                                                        Credit to Balance
                                                    </button>
                                                </div>
                                                <span className="profit-credit-hint">Instantly increments both User Balance and Realized Profits</span>
                                            </div>
                                        </div>

                                        {/* ACTIVE PACKAGE MANAGEMENT */}
                                        <div className="management-tile">
                                            <div className="tile-header">
                                                <div className="flex-align-center gap-10">
                                                    <div className="tile-icon"><Activity size={18} /></div>
                                                    <h3>Investment Package</h3>
                                                </div>
                                            </div>

                                            {stats.activePackage?.name ? (
                                                <div className="active-package-card">
                                                    <div className="package-card-header">
                                                        <div className="package-name-chip">
                                                            <Activity size={15} /> {stats.activePackage.name}
                                                        </div>
                                                        <span className={`package-status-pill ${stats.activePackage.status === 'Active' ? 'status-active' : 'status-settled'}`}>
                                                            {stats.activePackage.status || 'Active'}
                                                        </span>
                                                    </div>

                                                    <div className="package-details-grid">
                                                        <div className="admin-field-group compact">
                                                            <label>Invested Amount</label>
                                                            <div className="admin-input-wrapper">
                                                                <input type="text" value={`$${Number(stats.activePackage.amount || 0).toLocaleString()}`} disabled style={{ opacity: 0.8 }} />
                                                            </div>
                                                        </div>
                                                        <Field label="Package Profit" name="profit" value={stats.activePackage.profit} onChange={handlePackageChange} placeholder="$0.00" />
                                                    </div>

                                                    <div className="admin-field-group compact" style={{ marginTop: '12px' }}>
                                                        <label>Settlement Status</label>
                                                        <select
                                                            value={stats.activePackage.status || 'Active'}
                                                            onChange={e => handlePackageChange('status', e.target.value)}
                                                            className="admin-select"
                                                        >
                                                            <option value="Active">Active (Generating Profits)</option>
                                                            <option value="Settled">Settled (Matured & Completed)</option>
                                                        </select>
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="package-empty-card">
                                                    <Activity size={28} strokeWidth={1.5} opacity={0.4} />
                                                    <p>No active investment package assigned for this user.</p>
                                                </div>
                                            )}
                                        </div>

                                        {/* ACCESS CONTROL */}
                                        <div className="management-tile">
                                            <div className="tile-header">
                                                <div className="flex-align-center gap-10">
                                                    <div className="tile-icon"><ShieldCheck size={18} /></div>
                                                    <h3>Access & Role Clearance</h3>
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
                                                    <AlertCircle size={15} /> Security Protocol
                                                </span>
                                                <p>Escalating an account to Administrator grants unrestricted backend command and database control. Exercise extreme caution.</p>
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
                                <span className="status-chip warning">⏳ Queue: {safeDeposits.filter(d => d.status === 'pending').length}</span>
                                <span className="status-chip success">✅ Settled: {safeDeposits.filter(d => d.status === 'confirmed').length}</span>
                            </div>
                        </div>

                        <div className="table-scroll-nav-container">
                            <div className="table-scroll-area" id="deposits-scroll-area">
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
                                            {safeDeposits.length > 0 ? safeDeposits.map((dep) => (
                                                <tr key={dep._id}>
                                                    <td>
                                                        <div className="trader-name">{dep.userName}</div>
                                                        <div className="trader-email">{dep.userEmail}</div>
                                                    </td>
                                                    <td className="trader-volume">${Number(dep.amount).toLocaleString()}</td>
                                                    <td><span className="status-chip standard">{dep.method}</span></td>
                                                    <td>
                                                        {(() => {
                                                            const s = optimisticDepositStatus[dep._id] || dep.status;
                                                            return <span className={`status-chip ${s === 'confirmed' ? 'success' : s === 'rejected' ? 'danger' : 'warning'}`}>{s}</span>;
                                                        })()}
                                                    </td>
                                                    <td>
                                                        {dep.proofImage ? (
                                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'flex-start' }}>
                                                                <div className="proof-thumbnail-wrapper" onClick={() => setViewingProof(dep)} title="Click to inspect proof receipt">
                                                                    <img src={dep.proofImage} alt="Receipt Preview" className="proof-thumbnail" />
                                                                    <div className="proof-thumbnail-overlay">
                                                                        <Search size={16} />
                                                                        <span>Examine</span>
                                                                    </div>
                                                                </div>
                                                                <button
                                                                    type="button"
                                                                    className="proof-examine-pill-btn"
                                                                    onClick={() => setViewingProof(dep)}
                                                                >
                                                                    🔍 Inspect Proof
                                                                </button>
                                                                {dep.txHash && (
                                                                    <span className="tx-hash-badge" title={dep.txHash}>
                                                                        Tx: {dep.txHash.slice(0, 10)}…
                                                                    </span>
                                                                )}
                                                            </div>
                                                        ) : dep.txHash ? (
                                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                                                <span className="tx-hash-badge" title={dep.txHash}>
                                                                    Tx: {dep.txHash.slice(0, 12)}…
                                                                </span>
                                                                <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>TxID provided</span>
                                                            </div>
                                                        ) : (
                                                            <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>No proof</span>
                                                        )}
                                                    </td>
                                                    <td>
                                                        {doneIds.has(dep._id) ? (
                                                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 14px', background: 'rgba(16,185,129,0.15)', color: '#10b981', borderRadius: '8px', fontWeight: 700, fontSize: '0.82rem', border: '1px solid rgba(16,185,129,0.3)' }}>
                                                                <CheckCircle2 size={14} /> Done
                                                            </span>
                                                        ) : (optimisticDepositStatus[dep._id] || dep.status) === 'pending' ? (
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
                                                                {(optimisticDepositStatus[dep._id] || dep.status) === 'confirmed' ? '✅ Deposit Accepted' : '❌ Request Rejected'}
                                                            </span>
                                                        )}
                                                    </td>
                                                </tr>
                                            )) : (
                                                <tr>
                                                    <td colSpan="6" style={{ textAlign: 'center', padding: '4rem', color: '#94a3b8' }}>
                                                        No transaction records currently in the queue.
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                            {safeDeposits.length > 3 && (
                                <div className="scroll-nav-buttons">
                                    <button
                                        className="scroll-nav-btn"
                                        onClick={() => { const el = document.getElementById('deposits-scroll-area'); if (el) el.scrollBy({ top: -220, behavior: 'smooth' }); }}
                                    >
                                        ↑ Scroll Up
                                    </button>
                                    <span className="scroll-position-indicator">
                                        {safeDeposits.length} Deposits
                                    </span>
                                    <button
                                        className="scroll-nav-btn"
                                        onClick={() => { const el = document.getElementById('deposits-scroll-area'); if (el) el.scrollBy({ top: 220, behavior: 'smooth' }); }}
                                    >
                                        ↓ Scroll Down
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {activeSection === 'P2P' && (
                    <div className="admin-management-console full-width">
                        <div className="management-header">
                            <div className="management-user-info">
                                <h2>P2P Market Management</h2>
                                <p>Manage P2P merchants, assign incoming merchant requests, and review withdrawal requests.</p>
                            </div>
                            <div className="flex-align-center gap-10">
                                <button
                                    className="settle-btn"
                                    onClick={() => fetchP2pData()}
                                    disabled={p2pLoading}
                                    style={{ padding: '6px 14px', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}
                                    title="Refresh P2P requests"
                                >
                                    <RefreshCw size={13} className={p2pLoading ? "spin" : ""} /> Refresh
                                </button>
                                <span className="status-chip warning">⏳ Pending Assignments: {merchantRequests.filter(r => r.status === 'pending').length}</span>
                                <span className="status-chip success">Available Merchants: {merchants.length}</span>
                                <span className="status-chip standard">Withdrawals: {p2pRequests.filter(r => r.status === 'pending').length}</span>
                            </div>
                        </div>

                        <div className="admin-card-base" style={{ margin: '1.5rem 0', padding: '24px' }}>
                            <div className="mgmt-section-title" style={{ marginBottom: '18px' }}>Merchant Assignment Requests</div>
                            <div className="admin-table-wrapper">
                                <table>
                                    <thead>
                                        <tr>
                                            <th>User</th>
                                            <th>Amount</th>
                                            <th>Status</th>
                                            <th>Assigned Merchant</th>
                                            <th>Action</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {merchantRequests.length > 0 ? merchantRequests.map(req => (
                                            <tr key={req._id}>
                                                <td>
                                                    <div className="trader-name">{req.userName}</div>
                                                    <div className="trader-email">{req.userEmail}</div>
                                                </td>
                                                <td className="trader-volume">${Number(req.amount).toLocaleString()}</td>
                                                <td>
                                                    {(() => {
                                                        const s = optimisticP2pStatus[req._id] || req.status;
                                                        return <span className={`status-chip ${s === 'fulfilled' ? 'success' : s === 'cancelled' ? 'danger' : 'warning'}`}>{s}</span>;
                                                    })()}
                                                </td>
                                                <td style={{ minWidth: '220px' }}>
                                                    {req.status === 'fulfilled' ? req.merchantName : 'Pending assignment'}
                                                </td>
                                                <td style={{ minWidth: '260px' }}>
                                                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                                                        <select
                                                            value={merchantAssignment[req._id] || ''}
                                                            onChange={(e) => setMerchantAssignment(prev => ({ ...prev, [req._id]: e.target.value }))}
                                                            style={{ padding: '8px 10px', minWidth: '160px', borderRadius: '8px', border: '1px solid var(--adm-border)', background: 'var(--adm-bg)', color: 'var(--adm-text-main)' }}
                                                        >
                                                            <option value="">Select merchant</option>
                                                            {merchants.map((m) => (
                                                                <option key={m._id} value={m._id}>{m.name} @ ${Number(m.price).toLocaleString()}</option>
                                                            ))}
                                                        </select>
                                                        <div className="merchant-view-scroll">
                                                            <button
                                                                className="view-btn"
                                                                onClick={() => { setSelectedUser({ id: req.userId }); window.open(`/user/${req.userId}`, '_blank'); }}
                                                                title="Open user profile in new tab"
                                                            >
                                                                View Request
                                                            </button>
                                                        </div>
                                                        <button
                                                            className="settle-btn approve"
                                                            disabled={!merchantAssignment[req._id] || merchantAssignLoading === req._id}
                                                            onClick={() => handleAssignMerchant(req._id, merchantAssignment[req._id])}
                                                        >
                                                            {merchantAssignLoading === req._id ? 'Assigning…' : (req.status === 'fulfilled' ? 'Replace' : 'Assign')}
                                                        </button>
                                                        {req.status === 'fulfilled' && (
                                                            <button
                                                                className="settle-btn reject"
                                                                onClick={() => handleUnassignMerchant(req._id)}
                                                                disabled={merchantAssignLoading === req._id}
                                                            >
                                                                {merchantAssignLoading === req._id ? 'Removing…' : 'Remove'}
                                                            </button>
                                                        )}
                                                        <button
                                                            className="settle-btn reject"
                                                            onClick={() => handleDeleteMerchantRequest(req._id || req.id)}
                                                            disabled={p2pActionLoading === (req._id || req.id) + 'delete'}
                                                            title="Delete request"
                                                        >
                                                            {p2pActionLoading === (req._id || req.id) + 'delete' ? 'Deleting…' : 'Delete'}
                                                        </button>
                                                    </div>
                                                    {req.status === 'fulfilled' && (
                                                        <div style={{ marginTop: '6px', fontSize: '0.85rem', color: 'var(--text-muted)' }}>{req.merchantName}</div>
                                                    )}
                                                </td>
                                            </tr>
                                        )) : (
                                            <tr><td colSpan="5" style={{ textAlign: 'center', padding: '2rem' }}>No merchant requests at this time.</td></tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        <div className="admin-split-layout" style={{ marginTop: '2rem' }}>
                            <div className="admin-card-base" style={{ flex: 1, padding: '30px' }}>
                                <div className="mgmt-section-title" style={{ marginBottom: '20px' }}>P2P Withdrawal Requests</div>
                                {p2pLoading ? (
                                    <div style={{ textAlign: 'center', padding: '2rem' }}><RefreshCw size={24} className="spin" /></div>
                                ) : (
                                    <div className="admin-table-wrapper">
                                        <table>
                                            <thead>
                                                <tr>
                                                    <th>Trader</th>
                                                    <th>Amount</th>
                                                    <th>Merchant</th>
                                                    <th>Status</th>
                                                    <th>Proof</th>
                                                    <th>Actions</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {p2pRequests.length > 0 ? p2pRequests.map(req => (
                                                    <tr key={req._id}>
                                                        <td>
                                                            <div className="trader-name">{req.userName}</div>
                                                            <div className="trader-email">{req.userEmail}</div>
                                                        </td>
                                                        <td className="trader-volume">${Number(req.amount).toLocaleString()}</td>
                                                        <td><span className="status-chip standard">{req.merchantName}</span></td>
                                                        <td>
                                                            {(() => {
                                                                const s = optimisticP2pStatus[req._id] || req.status;
                                                                return <span className={`status-chip ${s === 'approved' ? 'success' : s === 'rejected' ? 'danger' : 'warning'}`}>{s}</span>;
                                                            })()}
                                                        </td>
                                                        <td>
                                                            {req.proofImage ? (
                                                                <div className="proof-thumbnail-wrapper" onClick={() => setViewingProof({ ...req, isP2p: true })}>
                                                                    <img src={req.proofImage} alt="Proof" className="proof-thumbnail" />
                                                                </div>
                                                            ) : 'No Proof'}
                                                        </td>
                                                        <td>
                                                            {doneIds.has(req._id) ? (
                                                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 14px', background: 'rgba(16,185,129,0.15)', color: '#10b981', borderRadius: '8px', fontWeight: 700, fontSize: '0.82rem', border: '1px solid rgba(16,185,129,0.3)' }}>
                                                                    <CheckCircle2 size={14} /> Done
                                                                </span>
                                                            ) : (optimisticP2pStatus[req._id] || req.status) === 'pending' ? (
                                                                <div className="settle-actions">
                                                                    <button className="settle-btn approve" onClick={() => handleP2pAction(req._id, 'approved')} disabled={p2pActionLoading === req._id + 'approved'}>Accept</button>
                                                                    <button className="settle-btn reject" onClick={() => handleP2pAction(req._id, 'rejected')} disabled={p2pActionLoading === req._id + 'rejected'}>Reject</button>
                                                                </div>
                                                            ) : (
                                                                <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>{optimisticP2pStatus[req._id] || req.status}</span>
                                                            )}
                                                        </td>
                                                    </tr>
                                                )) : (
                                                    <tr><td colSpan="6" style={{ textAlign: 'center', padding: '2rem' }}>No P2P requests</td></tr>
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>

                            <div className="admin-card-base responsive-card" style={{ padding: '30px', background: 'var(--adm-bg)' }}>
                                <div className="mgmt-section-title" style={{ marginBottom: '15px' }}>Add Merchant</div>
                                <div className="admin-field-group">
                                    <label>Merchant Name</label>
                                    <input type="text" value={newMerchant.name} onChange={e => setNewMerchant(p => ({ ...p, name: e.target.value }))} className="admin-input-wrapper" style={{ width: '100%', padding: '10px' }} />
                                </div>
                                <div className="admin-field-group">
                                    <label>Rating</label>
                                    <input type="text" value={newMerchant.rating} onChange={e => setNewMerchant(p => ({ ...p, rating: e.target.value }))} className="admin-input-wrapper" style={{ width: '100%', padding: '10px' }} placeholder="e.g. 4.8" />
                                </div>
                                <div className="admin-field-group">
                                    <label>Exchange Rate ($)</label>
                                    <input type="number" value={newMerchant.price} onChange={e => setNewMerchant(p => ({ ...p, price: e.target.value }))} className="admin-input-wrapper" style={{ width: '100%', padding: '10px' }} />
                                </div>
                                <div className="admin-field-group">
                                    <label>Bank Name</label>
                                    <input type="text" value={newMerchant.bankName} onChange={e => setNewMerchant(p => ({ ...p, bankName: e.target.value }))} className="admin-input-wrapper" style={{ width: '100%', padding: '10px' }} />
                                </div>
                                <div className="admin-field-group">
                                    <label>Account Number</label>
                                    <input type="text" value={newMerchant.accountNumber} onChange={e => setNewMerchant(p => ({ ...p, accountNumber: e.target.value }))} className="admin-input-wrapper" style={{ width: '100%', padding: '10px' }} />
                                </div>
                                <div className="admin-field-group">
                                    <label>Account Name</label>
                                    <input type="text" value={newMerchant.accountName} onChange={e => setNewMerchant(p => ({ ...p, accountName: e.target.value }))} className="admin-input-wrapper" style={{ width: '100%', padding: '10px' }} />
                                </div>
                                <button className="admin-save-btn full-width" style={{ marginTop: '15px' }} onClick={handleAddMerchant}>Add Merchant</button>

                                <div style={{ marginTop: '18px' }}>
                                    <div style={{ fontWeight: 800, marginBottom: '8px' }}>Existing Merchants</div>
                                    <div style={{ maxHeight: '260px', overflowY: 'auto' }}>
                                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                            <thead>
                                                <tr>
                                                    <th style={{ textAlign: 'left', padding: '6px' }}>ID</th>
                                                    <th style={{ textAlign: 'left', padding: '6px' }}>Name</th>
                                                    <th style={{ textAlign: 'left', padding: '6px' }}>Price</th>
                                                    <th style={{ textAlign: 'left', padding: '6px' }}>Rating</th>
                                                    <th style={{ textAlign: 'left', padding: '6px' }}>Actions</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {merchants.map(m => (
                                                    <tr key={m._id} style={{ borderTop: '1px solid var(--adm-border)' }}>
                                                        <td style={{ padding: '8px', fontFamily: 'monospace', fontSize: '0.8rem' }}>{String(m._id).slice(-8)}</td>
                                                        <td style={{ padding: '8px' }}>
                                                            {editingMerchantId === m._id ? (
                                                                <input value={editedMerchant.name || ''} onChange={e => setEditedMerchant(prev => ({ ...prev, name: e.target.value }))} />
                                                            ) : m.name}
                                                        </td>
                                                        <td style={{ padding: '8px' }}>
                                                            {editingMerchantId === m._id ? (
                                                                <input type="number" value={editedMerchant.price || ''} onChange={e => setEditedMerchant(prev => ({ ...prev, price: e.target.value }))} style={{ width: '100px' }} />
                                                            ) : `$${Number(m.price).toLocaleString()}`}
                                                        </td>
                                                        <td style={{ padding: '8px' }}>
                                                            {editingMerchantId === m._id ? (
                                                                <input value={editedMerchant.rating || ''} onChange={e => setEditedMerchant(prev => ({ ...prev, rating: e.target.value }))} style={{ width: '60px' }} />
                                                            ) : m.rating}
                                                        </td>
                                                        <td style={{ padding: '8px' }}>
                                                            {editingMerchantId === m._id ? (
                                                                <>
                                                                    <button className="settle-btn approve" onClick={() => handleSaveMerchant(m._id)} disabled={merchantAssignLoading === m._id}>Save</button>
                                                                    <button className="settle-btn reject" onClick={() => { setEditingMerchantId(null); setEditedMerchant({}); }}>Cancel</button>
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <button className="settle-btn approve" onClick={() => handleEditMerchant(m)}>Edit</button>
                                                                    <button className="settle-btn reject" onClick={() => handleDeleteMerchant(m._id)} disabled={merchantAssignLoading === m._id}>Delete</button>
                                                                </>
                                                            )}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {activeSection === 'Trades' && (
                    <div className="admin-management-console full-width investment-profit-console">
                        <div className="management-header">
                            <div className="management-user-info">
                                <h2>Investment Profits</h2>
                                <p>Calculate and apply a profit to a user&apos;s active investment package.</p>
                            </div>
                        </div>

                        <div className="investment-profit-layout">
                            <div className="admin-card-base investment-profit-form-card">
                                <div className="mgmt-section-title">Profit Calculator</div>
                                <div className="admin-field-group">
                                    <label><UsersIcon size={14} /> Investment account</label>
                                    <select
                                        className="admin-select"
                                        value={investmentProfitForm.userId}
                                        onChange={e => setInvestmentProfitForm(prev => ({ ...prev, userId: e.target.value }))}
                                    >
                                        <option value="">Select a user</option>
                                        {safeUsers.map(userItem => (
                                            <option key={userItem._id} value={userItem._id}>
                                                {userItem.fullName} ({userItem.email})
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="investment-profit-input-grid">
                                    <div className="admin-field-group">
                                        <label><TrendingUp size={14} /> Profit rate (%)</label>
                                        <input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            value={investmentProfitForm.rate}
                                            onChange={e => setInvestmentProfitForm(prev => ({ ...prev, rate: e.target.value, amount: '' }))}
                                            placeholder="e.g. 5"
                                        />
                                    </div>
                                    <div className="admin-field-group">
                                        <label><DollarSign size={14} /> Fixed amount</label>
                                        <input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            value={investmentProfitForm.amount}
                                            onChange={e => setInvestmentProfitForm(prev => ({ ...prev, amount: e.target.value, rate: '' }))}
                                            placeholder="e.g. 250"
                                        />
                                    </div>
                                </div>

                                {(() => {
                                    const selectedProfitUser = safeUsers.find(userItem => userItem._id === investmentProfitForm.userId);
                                    const packageAmount = Number(selectedProfitUser?.activePackage?.amount) || 0;
                                    const calculatedProfit = investmentProfitForm.amount
                                        ? Number(investmentProfitForm.amount)
                                        : packageAmount * (Number(investmentProfitForm.rate) || 0) / 100;
                                    return (
                                        <div className="investment-profit-preview">
                                            <span>Estimated profit</span>
                                            <strong>{formatCurrency(calculatedProfit || 0)}</strong>
                                            <small>Based on the selected account&apos;s active package amount of {formatCurrency(packageAmount)}.</small>
                                        </div>
                                    );
                                })()}

                                <button className="admin-save-btn investment-profit-submit" onClick={handleApplyInvestmentProfit} disabled={investmentProfitLoading}>
                                    {investmentProfitLoading ? <RefreshCw size={16} className="spin" /> : <TrendingUp size={16} />}
                                    {investmentProfitLoading ? 'Applying...' : 'Calculate and Apply Profit'}
                                </button>
                                <p className="investment-profit-note">The applied amount updates the package profit, realized profits, and available balance, and is recorded in the transaction ledger.</p>
                            </div>

                            <div className="admin-card-base investment-profit-help-card">
                                <div className="mgmt-section-title">Calculation Rules</div>
                                <ul>
                                    <li>Use a percentage to calculate profit from the active package amount.</li>
                                    <li>Use a fixed amount when the exact profit is already known.</li>
                                    <li>Only users with an active package can receive an investment profit.</li>
                                </ul>
                            </div>
                        </div>
                    </div>
                )}

                {activeSection === 'System' && (
                    <div className="admin-management-console full-width sys-console-root">
                        {/* 1. MANAGEMENT HEADER */}
                        <div className="management-header sys-mgmt-header">
                            <div className="management-user-info">
                                <div className="sys-header-badge">
                                    <Cpu size={13} />
                                    <span>CORE SYSTEM TELEMETRY & GATEWAYS</span>
                                </div>
                                <h2>Global Platform Control & Audit Logs</h2>
                                <p>Manage platform access lockdown, multi-currency deposit endpoints, and real-time kernel audit stream.</p>
                            </div>
                            <div className="sys-header-actions">
                                <button className="sys-action-btn secondary" onClick={() => { fetchGlobalStats(); fetchSystemLogs(); }} title="Refresh System Telemetry">
                                    <RefreshCw size={14} className={logsLoading ? 'spin' : ''} />
                                    <span>Sync Telemetry</span>
                                </button>
                                <button className="sys-action-btn primary" onClick={handleSaveGlobalStats} disabled={loading}>
                                    {loading ? <RefreshCw size={14} className="spin" /> : <Save size={14} />}
                                    <span>Save All Changes</span>
                                </button>
                            </div>
                        </div>

                        {/* 2. EXECUTIVE PLATFORM HEALTH HUD */}
                        <div className="system-overview-kpi-grid">
                            <div className={`sys-kpi-card ${globalStats.isMaintenanceMode ? 'status-locked' : 'status-ok'}`}>
                                <div className="sys-kpi-icon-wrap">
                                    {globalStats.isMaintenanceMode ? <Lock size={20} /> : <Unlock size={20} />}
                                </div>
                                <div className="sys-kpi-info">
                                    <span className="sys-kpi-label">Trader Dashboard Access</span>
                                    <div className="sys-kpi-val">
                                        {globalStats.isMaintenanceMode ? 'LOCKED (MAINTENANCE)' : 'ACTIVE & UNLOCKED'}
                                    </div>
                                    <span className="sys-kpi-sub">
                                        {globalStats.isMaintenanceMode ? 'Users blocked with notice screen' : 'Full access to user dashboards'}
                                    </span>
                                </div>
                            </div>

                            <div className="sys-kpi-card">
                                <div className="sys-kpi-icon-wrap blue">
                                    <Wallet size={20} />
                                </div>
                                <div className="sys-kpi-info">
                                    <span className="sys-kpi-label">Deposit Gateways</span>
                                    <div className="sys-kpi-val">9 Active Networks</div>
                                    <span className="sys-kpi-sub">BTC, ETH, TRC20, SOL, BNB, etc.</span>
                                </div>
                            </div>

                            <div className="sys-kpi-card">
                                <div className="sys-kpi-icon-wrap amber">
                                    <Terminal size={20} />
                                </div>
                                <div className="sys-kpi-info">
                                    <span className="sys-kpi-label">Audit Logs Buffer</span>
                                    <div className="sys-kpi-val">{systemLogs.length} Events Logged</div>
                                    <span className="sys-kpi-sub">Real-time kernel audit stream</span>
                                </div>
                            </div>

                            <div className="sys-kpi-card">
                                <div className="sys-kpi-icon-wrap purple">
                                    <ShieldCheck size={20} />
                                </div>
                                <div className="sys-kpi-info">
                                    <span className="sys-kpi-label">Platform Handshake</span>
                                    <div className="sys-kpi-val">SECURE (TLS v1.3)</div>
                                    <span className="sys-kpi-sub">Ledgers verified cryptographically</span>
                                </div>
                            </div>
                        </div>

                        {/* 3. ACCESS CONTROL & MAINTENANCE GATEWAY */}
                        <div className="sys-panel-card">
                            <div className="sys-panel-header">
                                <div className="sys-panel-title-group">
                                    <div className="sys-panel-badge-icon red">
                                        <Power size={18} />
                                    </div>
                                    <div>
                                        <h3>Platform Lockdown & Access Switch</h3>
                                        <p>Turn ON to restrict user dashboard access during upgrades. Turn OFF to restore normal dashboard access.</p>
                                    </div>
                                </div>
                            </div>

                            <div className={`admin-maintenance-control-banner ${globalStats.isMaintenanceMode ? 'lockdown-active' : 'operational-active'}`}>
                                <div className="m-banner-left">
                                    <div className="m-banner-status-pill">
                                        <span className="m-status-pulse"></span>
                                        {globalStats.isMaintenanceMode ? (
                                            <span className="m-status-text danger">🔒 LOCKDOWN ACTIVE • USERS RESTRICTED</span>
                                        ) : (
                                            <span className="m-status-text success">✅ PLATFORM OPERATIONAL • NORMAL ACCESS</span>
                                        )}
                                    </div>
                                    <h4 className="m-banner-title">
                                        {globalStats.isMaintenanceMode ? 'User Dashboards are currently Locked' : 'User Dashboards are currently Accessible'}
                                    </h4>
                                    <p className="m-banner-sub">
                                        {globalStats.isMaintenanceMode
                                            ? 'When ON: Every user navigating to the dashboard is blocked and presented with your custom maintenance notice. Only administrators retain access to the Admin Portal.'
                                            : 'When OFF: All registered traders can smoothly access their wallets, portfolio, and trade execution.'
                                        }
                                    </p>
                                </div>
                                <div className="m-banner-right">
                                    <button
                                        className={`m-toggle-switch-btn ${globalStats.isMaintenanceMode ? 'is-locked' : 'is-unlocked'}`}
                                        onClick={handleToggleMaintenance}
                                        disabled={maintenanceToggling}
                                    >
                                        <div className="m-toggle-icon-wrap">
                                            {globalStats.isMaintenanceMode ? <Lock size={22} /> : <Unlock size={22} />}
                                        </div>
                                        <div className="m-toggle-labels">
                                            <span className="m-toggle-main-label">
                                                {globalStats.isMaintenanceMode ? 'SWITCH TO UNLOCK' : 'SWITCH TO LOCK'}
                                            </span>
                                            <span className="m-toggle-sub-label">
                                                {globalStats.isMaintenanceMode ? 'Turn OFF Maintenance' : 'Turn ON Maintenance'}
                                            </span>
                                        </div>
                                    </button>
                                </div>
                            </div>

                            {/* CUSTOM MAINTENANCE NOTE CUSTOMIZER */}
                            <div className="m-notice-config-box">
                                <div className="m-notice-box-header">
                                    <div className="flex-align-center gap-8">
                                        <ShieldAlert size={16} className="text-accent" />
                                        <span className="m-notice-box-title">User Maintenance Screen Customizer</span>
                                    </div>
                                    <span className="m-notice-box-hint">This note appears on the user dashboard when access is locked</span>
                                </div>
                                <div className="m-notice-fields-grid">
                                    <div className="m-field-col">
                                        <label className="m-input-label">Headline / Banner Title</label>
                                        <input
                                            type="text"
                                            className="sys-text-input"
                                            value={globalStats.maintenanceTitle || ''}
                                            onChange={(e) => setGlobalStats(prev => ({ ...prev, maintenanceTitle: e.target.value }))}
                                            placeholder="e.g. System Maintenance Underway"
                                        />
                                    </div>
                                    <div className="m-field-col-wide">
                                        <label className="m-input-label">Maintenance Notice Message</label>
                                        <textarea
                                            rows={2}
                                            className="sys-textarea"
                                            value={globalStats.maintenanceMessage || ''}
                                            onChange={(e) => setGlobalStats(prev => ({ ...prev, maintenanceMessage: e.target.value }))}
                                            placeholder="e.g. Platform access is temporarily locked for scheduled security enhancements..."
                                        />
                                    </div>
                                </div>
                                <div className="m-notice-actions">
                                    <button className="sys-btn-save-notice" onClick={handleSaveGlobalStats} disabled={loading}>
                                        <Save size={14} /> Save Notice Message
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* 4. MULTI-CRYPTOCURRENCY DEPOSIT GATEWAYS */}
                        <div className="sys-panel-card">
                            <div className="sys-panel-header">
                                <div className="sys-panel-title-group">
                                    <div className="sys-panel-badge-icon yellow">
                                        <Coins size={18} />
                                    </div>
                                    <div>
                                        <h3>Cryptocurrency Deposit Gateways (All Currencies)</h3>
                                        <p>Set destination addresses for each supported asset. When traders select an asset to deposit, the corresponding address and QR code will be generated.</p>
                                    </div>
                                </div>
                                <button className="admin-save-btn sys-action-btn primary" onClick={handleSaveGlobalStats} disabled={loading}>
                                    {loading ? <RefreshCw size={14} className="spin" /> : <Save size={14} />}
                                    <span>Sync Gateways</span>
                                </button>
                            </div>

                            <div className="admin-crypto-gateways-grid">
                                {[
                                    { key: 'btcAddress', label: 'Bitcoin (BTC)', network: 'Bitcoin Native Network', badge: 'BTC', color: '#f7931a', placeholder: 'bc1q...', fallbackKey: 'cryptoAddress' },
                                    { key: 'ethAddress', label: 'Ethereum (ETH)', network: 'Ethereum (ERC-20)', badge: 'ETH', color: '#627eea', placeholder: '0x...' },
                                    { key: 'trcAddress', label: 'Tether USD (TRC-20)', network: 'Tron Network — Lowest Fees', badge: 'TRC-20', color: '#26a17b', placeholder: 'T...' },
                                    { key: 'usdtErc20Address', label: 'Tether USD (ERC-20)', network: 'Ethereum (ERC-20)', badge: 'ERC-20', color: '#009688', placeholder: '0x... (or leave blank to use ETH address)' },
                                    { key: 'solAddress', label: 'Solana (SOL)', network: 'Solana Native Network', badge: 'SOL', color: '#14f195', placeholder: 'So1...' },
                                    { key: 'bnbAddress', label: 'BNB (Binance Chain)', network: 'BNB Smart Chain (BEP-20)', badge: 'BNB', color: '#f3ba2f', placeholder: '0x...' },
                                    { key: 'dogeAddress', label: 'Dogecoin (DOGE)', network: 'Dogecoin Native Network', badge: 'DOGE', color: '#c2a633', placeholder: 'D...' },
                                    { key: 'ltcAddress', label: 'Litecoin (LTC)', network: 'Litecoin Native Network', badge: 'LTC', color: '#345d9d', placeholder: 'ltc1... or L...' },
                                    { key: 'xrpAddress', label: 'Ripple (XRP)', network: 'XRP Ledger', badge: 'XRP', color: '#008ce7', placeholder: 'r...' }
                                ].map((crypto) => {
                                    const val = globalStats[crypto.key] || (crypto.fallbackKey ? globalStats[crypto.fallbackKey] : '') || '';
                                    return (
                                        <div key={crypto.key} className="crypto-gateway-field-card">
                                            <div className="cg-header">
                                                <div className="cg-badge-icon" style={{ background: `${crypto.color}18`, color: crypto.color, border: `1px solid ${crypto.color}35` }}>
                                                    {crypto.badge}
                                                </div>
                                                <div className="cg-info">
                                                    <div className="cg-label">{crypto.label}</div>
                                                    <span className="cg-network">{crypto.network}</span>
                                                </div>
                                                <button
                                                    type="button"
                                                    className="cg-copy-btn"
                                                    onClick={() => {
                                                        if (!val) return;
                                                        navigator.clipboard.writeText(val);
                                                        setCopiedAddressKey(crypto.key);
                                                        setTimeout(() => setCopiedAddressKey(null), 2000);
                                                    }}
                                                    title="Copy Address"
                                                >
                                                    {copiedAddressKey === crypto.key ? (
                                                        <><Check size={13} color="#10b981" /> Copied</>
                                                    ) : (
                                                        <><Copy size={13} /> Copy</>
                                                    )}
                                                </button>
                                            </div>
                                            <div className="cg-input-wrap">
                                                <input
                                                    type="text"
                                                    value={val}
                                                    onChange={(e) => {
                                                        const newVal = e.target.value;
                                                        setGlobalStats(prev => {
                                                            const updated = { ...prev, [crypto.key]: newVal };
                                                            if (crypto.key === 'btcAddress') updated.cryptoAddress = newVal;
                                                            return updated;
                                                        });
                                                    }}
                                                    placeholder={crypto.placeholder}
                                                    className="cg-address-input"
                                                    spellCheck={false}
                                                />
                                            </div>
                                            <div className="cg-footer">
                                                <span className="cg-status-indicator">
                                                    {val ? (
                                                        <><span className="dot active"></span> Active & synced for deposit</>
                                                    ) : (
                                                        <><span className="dot inactive"></span> Address not configured</>
                                                    )}
                                                </span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            <div className="cg-save-bar">
                                <button className="admin-save-btn sys-action-btn primary" onClick={handleSaveGlobalStats} disabled={loading}>
                                    {loading ? <RefreshCw size={14} className="spin" /> : <Save size={14} />}
                                    Synchronize All 9 Deposit Gateways
                                </button>
                            </div>
                        </div>

                        {/* 5. TOP-NOTCH SYSTEM LOGS & TELEMETRY TERMINAL */}
                        <div className="sys-panel-card top-notch-terminal-card">
                            <div className="terminal-topbar">
                                <div className="terminal-dots">
                                    <span className="dot red"></span>
                                    <span className="dot yellow"></span>
                                    <span className="dot green"></span>
                                </div>
                                <div className="terminal-title">
                                    <Terminal size={15} />
                                    <span>BEx KERNEL TELEMETRY // SYSTEM AUDIT STREAM</span>
                                </div>
                                <div className="terminal-topbar-actions">
                                    <span className="terminal-live-badge">
                                        <span className="radar-blip"></span>
                                        LIVE TELEMETRY
                                    </span>
                                    <button
                                        className="terminal-action-btn"
                                        onClick={() => fetchSystemLogs()}
                                        title="Refresh System Logs"
                                    >
                                        <RefreshCw size={13} className={logsLoading ? 'spin' : ''} />
                                    </button>
                                    <button
                                        className="terminal-action-btn"
                                        onClick={handleClearSystemLogs}
                                        title="Clear Logs Buffer"
                                    >
                                        <Trash2 size={13} />
                                    </button>
                                </div>
                            </div>

                            {/* LOGS FILTER BAR */}
                            <div className="terminal-filter-bar">
                                <div className="terminal-filter-chips">
                                    {['ALL', 'SYSTEM', 'GATEWAY', 'MAINTENANCE', 'SECURITY', 'AUTH'].map(cat => (
                                        <button
                                            key={cat}
                                            type="button"
                                            className={`t-filter-chip ${logFilterCategory === cat ? 'active' : ''}`}
                                            onClick={() => setLogFilterCategory(cat)}
                                        >
                                            {cat}
                                            {cat === 'ALL' && <span className="t-count">{systemLogs.length}</span>}
                                        </button>
                                    ))}
                                </div>
                                <div className="terminal-search-wrap">
                                    <Search size={13} className="t-search-icon" />
                                    <input
                                        type="text"
                                        placeholder="Search audit stream..."
                                        value={logSearchQuery}
                                        onChange={(e) => setLogSearchQuery(e.target.value)}
                                        className="terminal-search-input"
                                    />
                                    {logSearchQuery && (
                                        <button className="t-clear-search" onClick={() => setLogSearchQuery('')}>
                                            <X size={12} />
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* TERMINAL LOG STREAM VIEWPORT */}
                            <div className="terminal-stream-viewport">
                                {logsLoading && systemLogs.length === 0 ? (
                                    <div className="terminal-loading-state">
                                        <RefreshCw size={22} className="spin" />
                                        <span>Reading kernel audit stream...</span>
                                    </div>
                                ) : (
                                    <div className="terminal-entries-list">
                                        {/* Status Header Ping */}
                                        <div className="t-entry sys-ping">
                                            <span className="t-time">[{new Date().toISOString().replace('T', ' ').slice(0, 19)}]</span>
                                            <span className="t-level info">[SYS-PING]</span>
                                            <span className="t-cat">[KERNEL]</span>
                                            <span className="t-msg">
                                                Platform engine active. Handshake: <span className="highlight green">SECURE</span> | Polling: <span className="highlight cyan">25s</span> | Maintenance Gate: <span className={`highlight ${globalStats.isMaintenanceMode ? 'red' : 'green'}`}>{globalStats.isMaintenanceMode ? 'LOCKED (ACTIVE)' : 'OPERATIONAL'}</span>
                                            </span>
                                        </div>

                                        {systemLogs
                                            .filter(log => {
                                                if (logFilterCategory !== 'ALL' && log.category !== logFilterCategory) return false;
                                                if (!logSearchQuery.trim()) return true;
                                                const q = logSearchQuery.toLowerCase();
                                                return (
                                                    (log.message || '').toLowerCase().includes(q) ||
                                                    (log.category || '').toLowerCase().includes(q) ||
                                                    (log.level || '').toLowerCase().includes(q) ||
                                                    (log.source || '').toLowerCase().includes(q)
                                                );
                                            })
                                            .map((log, idx) => {
                                                const levelClass = (log.level || 'INFO').toLowerCase();
                                                const dateStr = log.createdAt ? new Date(log.createdAt).toISOString().replace('T', ' ').slice(0, 19) : '--:--:--';
                                                return (
                                                    <div key={log._id || idx} className={`t-entry ${levelClass}`}>
                                                        <span className="t-line-num">{(idx + 1).toString().padStart(3, '0')}</span>
                                                        <span className="t-time">[{dateStr}]</span>
                                                        <span className={`t-level ${levelClass}`}>[{log.level || 'INFO'}]</span>
                                                        <span className="t-cat">[{log.category || 'SYSTEM'}]</span>
                                                        <span className="t-msg">{log.message}</span>
                                                    </div>
                                                );
                                            })}

                                        <div className="t-cursor-line">
                                            <span className="t-prompt">root@bex-core-engine:~#</span>
                                            <span className="t-cursor"></span>
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="terminal-footer-status">
                                <div className="tf-left">
                                    <span className="tf-badge">TLSv1.3 AES-256</span>
                                    <span>Stream Connected: ReplicaSet Primary</span>
                                    <span>•</span>
                                    <span>Buffer: {systemLogs.length}/100</span>
                                </div>
                                <div className="tf-right">
                                    <span>UTC: {new Date().toUTCString()}</span>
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

                        {!withdrawalsLoading && (
                            <div className="table-scroll-nav-container">
                                <div className="table-scroll-area" id="withdrawals-scroll-area">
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
                                                            {(() => {
                                                                const s = optimisticWithdrawalStatus[w._id] || w.status;
                                                                return <span className={`status-chip ${s === 'accepted' ? 'success' : s === 'rejected' ? 'danger' : 'warning'}`}>{s}</span>;
                                                            })()}
                                                        </td>
                                                        <td style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                                                            {new Date(w.createdAt).toLocaleDateString()}
                                                        </td>
                                                        <td>
                                                            {doneIds.has(w._id) ? (
                                                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 14px', background: 'rgba(16,185,129,0.15)', color: '#10b981', borderRadius: '8px', fontWeight: 700, fontSize: '0.82rem', border: '1px solid rgba(16,185,129,0.3)' }}>
                                                                    <CheckCircle2 size={14} /> Done
                                                                </span>
                                                            ) : (optimisticWithdrawalStatus[w._id] || w.status) === 'pending' ? (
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
                                                                        {(optimisticWithdrawalStatus[w._id] || w.status) === 'accepted' ? '✅ Accepted' : '❌ Rejected'}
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
                                </div>
                                {withdrawals.length > 3 && (
                                    <div className="scroll-nav-buttons">
                                        <button
                                            className="scroll-nav-btn"
                                            onClick={() => { const el = document.getElementById('withdrawals-scroll-area'); if (el) el.scrollBy({ top: -220, behavior: 'smooth' }); }}
                                        >
                                            ↑ Scroll Up
                                        </button>
                                        <span className="scroll-position-indicator">
                                            {withdrawals.length} Requests
                                        </span>
                                        <button
                                            className="scroll-nav-btn"
                                            onClick={() => { const el = document.getElementById('withdrawals-scroll-area'); if (el) el.scrollBy({ top: 220, behavior: 'smooth' }); }}
                                        >
                                            ↓ Scroll Down
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                )}

                {viewingProof && (
                    <div className="proof-modal-overlay" onClick={() => setViewingProof(null)}>
                        <div className="proof-modal-content" onClick={e => e.stopPropagation()}>
                            <div className="proof-modal-header">
                                <div>
                                    <h3>Transaction Proof of Payment</h3>
                                    <p style={{ fontSize: '0.78rem', color: '#94a3b8', margin: '4px 0 0 0' }}>
                                        Trader: <strong>{viewingProof.userName}</strong> {viewingProof.userEmail ? `(${viewingProof.userEmail})` : ''} | Volume: <strong style={{ color: '#10b981' }}>${Number(viewingProof.amount).toLocaleString()}</strong>
                                    </p>
                                </div>
                                <button onClick={() => setViewingProof(null)} aria-label="Close">×</button>
                            </div>
                            <div className="proof-modal-body">
                                {viewingProof.proofImage ? (
                                    <>
                                        <img src={viewingProof.proofImage} alt="Deposit Proof" />
                                        <div style={{ marginTop: '12px' }}>
                                            <button
                                                type="button"
                                                className="proof-open-external-btn"
                                                onClick={() => {
                                                    const w = window.open('');
                                                    if (w) {
                                                        w.document.write(`<title>Deposit Proof - ${viewingProof.userName}</title><body style="margin:0;background:#0b0e14;display:flex;align-items:center;justify-content:center;min-height:100vh;"><img src="${viewingProof.proofImage}" style="max-width:96%;max-height:96vh;object-fit:contain;border-radius:8px;box-shadow:0 10px 40px rgba(0,0,0,0.8);" alt="Proof" /></body>`);
                                                    }
                                                }}
                                                style={{
                                                    background: 'rgba(255,255,255,0.06)',
                                                    border: '1px solid rgba(255,255,255,0.15)',
                                                    color: '#e2e8f0',
                                                    padding: '6px 14px',
                                                    borderRadius: '8px',
                                                    fontSize: '0.78rem',
                                                    cursor: 'pointer',
                                                    fontWeight: 600
                                                }}
                                            >
                                                Open Full Resolution in New Window ↗
                                            </button>
                                        </div>
                                    </>
                                ) : (
                                    <div style={{ padding: '2rem', color: '#94a3b8' }}>No receipt screenshot uploaded</div>
                                )}

                                {viewingProof.txHash && (
                                    <div style={{ marginTop: '14px', padding: '10px 14px', borderRadius: '10px', background: 'rgba(245, 158, 11, 0.08)', border: '1px solid rgba(245, 158, 11, 0.25)', textAlign: 'left' }}>
                                        <span style={{ fontSize: '0.72rem', color: '#f59e0b', display: 'block', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Transaction Reference / TxID</span>
                                        <code style={{ fontSize: '0.82rem', color: 'var(--adm-text-main, #ffffff)', wordBreak: 'break-all', display: 'block', marginTop: '2px' }}>{viewingProof.txHash}</code>
                                    </div>
                                )}

                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginTop: '14px', textAlign: 'left', background: 'rgba(255,255,255,0.03)', padding: '10px', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.06)' }}>
                                    <div>
                                        <span style={{ fontSize: '0.7rem', color: '#94a3b8', display: 'block' }}>Gateway</span>
                                        <strong style={{ fontSize: '0.8rem', color: 'var(--adm-text-main, #fff)', textTransform: 'uppercase' }}>{viewingProof.method || 'crypto'}</strong>
                                    </div>
                                    <div>
                                        <span style={{ fontSize: '0.7rem', color: '#94a3b8', display: 'block' }}>Date &amp; Time</span>
                                        <span style={{ fontSize: '0.75rem', color: 'var(--adm-text-main, #fff)' }}>{viewingProof.createdAt ? new Date(viewingProof.createdAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }) : 'Recent'}</span>
                                    </div>
                                    <div>
                                        <span style={{ fontSize: '0.7rem', color: '#94a3b8', display: 'block' }}>State</span>
                                        <span className={`status-chip ${viewingProof.status === 'confirmed' ? 'success' : viewingProof.status === 'rejected' ? 'danger' : 'warning'}`} style={{ padding: '2px 8px', fontSize: '0.72rem' }}>
                                            {viewingProof.status}
                                        </span>
                                    </div>
                                </div>
                            </div>
                            <div className="proof-modal-footer">
                                {viewingProof.status === 'pending' ? (
                                    <>
                                        <button
                                            className="settle-btn approve"
                                            style={{ flex: 1, padding: '12px' }}
                                            onClick={() => {
                                                if (viewingProof.isP2p) {
                                                    handleP2pAction(viewingProof._id, 'approved');
                                                } else {
                                                    handleSettle(viewingProof._id, 'approve');
                                                }
                                                setViewingProof(null);
                                            }}
                                        >
                                            <CheckCircle2 size={16} /> {viewingProof.isP2p ? 'Accept Request' : 'Accept Deposit'}
                                        </button>
                                        <button
                                            className="settle-btn reject"
                                            style={{ padding: '12px' }}
                                            onClick={() => {
                                                if (viewingProof.isP2p) {
                                                    handleP2pAction(viewingProof._id, 'rejected');
                                                } else {
                                                    handleSettle(viewingProof._id, 'reject');
                                                }
                                                setViewingProof(null);
                                            }}
                                        >
                                            <XCircle size={16} /> Reject Deposit
                                        </button>
                                    </>
                                ) : (
                                    <div style={{ color: '#10b981', fontWeight: 700, fontSize: '0.9rem', width: '100%', textAlign: 'center' }}>
                                        ✅ Transaction already settled ({viewingProof.status}).
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}
                {isUserModalOpen && selectedUserData && (
                    <div className="admin-modal-overlay" onClick={() => setIsUserModalOpen(false)}>
                        <div className="admin-user-mgmt-modal" style={{ position: 'relative' }} onClick={e => e.stopPropagation()}>
                            <button
                                className="modal-close-mobile"
                                style={{ display: 'none' }}
                                onClick={() => setIsUserModalOpen(false)}
                            >×</button>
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
                                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                        <button
                                            type="button"
                                            className="admin-action-btn btn-danger compact-modal-delete-btn"
                                            onClick={() => handleDeleteUser(selectedUserData)}
                                            disabled={isDeletingUser}
                                            title="Permanently remove this account"
                                        >
                                            {isDeletingUser ? <RefreshCw size={13} className="spin" /> : <Trash2 size={13} />}
                                            {isDeletingUser ? 'Deleting...' : 'Delete Account'}
                                        </button>
                                        <button className="admin-save-btn compact" onClick={saveStats} disabled={loading}>
                                            {loading ? <RefreshCw size={14} className="spin" /> : <Save size={14} />}
                                            Update
                                        </button>
                                    </div>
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

                                            <div className="mgmt-section-title" style={{ marginTop: '1.5rem' }}>Give Profit</div>
                                            <div className="admin-field-group" style={{ padding: '16px', borderRadius: '16px', border: '1px solid var(--adm-border)', background: 'rgba(16, 185, 129, 0.04)' }}>
                                                <label style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                    <TrendingUp size={14} color="#10b981" /> Add Profit Amount (USD)
                                                </label>
                                                <div style={{ display: 'flex', gap: '10px' }}>
                                                    <input
                                                        type="number"
                                                        placeholder="e.g. 50"
                                                        id="admin-add-profit-input"
                                                        min="0"
                                                        step="any"
                                                        style={{ flex: 1, padding: '10px 14px', borderRadius: '12px', border: '1px solid var(--adm-border)', background: 'var(--adm-bg)', color: 'var(--adm-text-main)', outline: 'none', fontSize: '0.95rem' }}
                                                    />
                                                    <button
                                                        id="admin-add-profit-btn"
                                                        onClick={async (e) => {
                                                            e.preventDefault();
                                                            if (!selectedUser) {
                                                                alert('No user selected.');
                                                                return;
                                                            }
                                                            const input = document.getElementById('admin-add-profit-input');
                                                            const amount = parseFloat(input.value);
                                                            if (isNaN(amount) || amount <= 0) {
                                                                alert('Please enter a valid positive amount.');
                                                                return;
                                                            }

                                                            const cleanNote = profitNote.trim().slice(0, 240);
                                                            const btn = document.getElementById('admin-add-profit-btn');
                                                            if (btn) { btn.disabled = true; btn.textContent = 'Saving…'; }

                                                            try {
                                                                const currentBalance = parseCurrency(stats.accountBalance);
                                                                const currentProfits = parseCurrency(stats.profits);
                                                                const newBalance = formatCurrency(currentBalance + amount);
                                                                const newProfits = formatCurrency(currentProfits + amount);

                                                                const token = ensureAdminAccess(getActiveAdminToken());
                                                                const response = await fetch(`${API}/api/admin/update-user`, {
                                                                    method: 'POST',
                                                                    headers: { 'Content-Type': 'application/json', ...getAdminHeaders(token) },
                                                                    body: JSON.stringify({
                                                                        userId: selectedUser,
                                                                        updates: {
                                                                            accountBalance: newBalance,
                                                                            profits: newProfits,
                                                                            // Explicitly trigger bonus notification in DB with reason note
                                                                            bonusNotification: {
                                                                                active: true,
                                                                                amount: formatCurrency(amount),
                                                                                note: cleanNote,
                                                                                creditedAt: new Date().toISOString()
                                                                            }
                                                                        }
                                                                    })
                                                                });

                                                                const data = await response.json();
                                                                if (!response.ok) throw new Error(data.message || 'Failed to add profit.');

                                                                // Update local form state to reflect saved values
                                                                setStats(prev => ({ ...prev, accountBalance: newBalance, profits: newProfits }));
                                                                if (data.user) setSelectedUserData(data.user);
                                                                fetchAllUsers(token);
                                                                input.value = '';
                                                                setProfitNote('');
                                                                setStatus(`✅ $${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} profit credited${cleanNote ? ` ("${cleanNote}")` : ''} & notification email dispatched to user!`);
                                                                setTimeout(() => setStatus(null), 6000);
                                                            } catch (err) {
                                                                alert(err.message || 'Error adding profit.');
                                                            } finally {
                                                                if (btn) { btn.disabled = false; btn.textContent = 'Add Profit'; }
                                                            }
                                                        }}
                                                        style={{ background: '#10b981', color: 'white', padding: '0 20px', borderRadius: '12px', border: 'none', fontWeight: 700, cursor: 'pointer', transition: 'all 0.2s', whiteSpace: 'nowrap', fontSize: '0.88rem' }}
                                                        onMouseOver={e => { if (!e.target.disabled) e.target.style.background = '#059669'; }}
                                                        onMouseOut={e => { e.target.style.background = '#10b981'; }}
                                                    >
                                                        Add Profit
                                                    </button>
                                                </div>

                                                <div style={{ marginTop: '14px' }}>
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                                                        <label htmlFor="admin-profit-note-input" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', fontWeight: 600, color: 'var(--adm-text-main)' }}>
                                                            <Edit3 size={13} color="#10b981" /> Reason / Note <span style={{ color: '#94a3b8', fontWeight: 400 }}>(shown with profit)</span>
                                                        </label>
                                                        <span style={{ fontSize: '0.7rem', color: profitNote.length >= 220 ? '#f59e0b' : '#94a3b8', fontVariantNumeric: 'tabular-nums' }}>
                                                            {profitNote.length}/240
                                                        </span>
                                                    </div>
                                                    <textarea
                                                        id="admin-profit-note-input"
                                                        rows={2}
                                                        maxLength={240}
                                                        value={profitNote}
                                                        onChange={(e) => setProfitNote(e.target.value)}
                                                        placeholder="e.g. Monthly trading performance bonus, VIP loyalty reward, referral milestone..."
                                                        style={{ width: '100%', padding: '10px 14px', borderRadius: '12px', border: '1px solid var(--adm-border)', background: 'var(--adm-bg)', color: 'var(--adm-text-main)', outline: 'none', fontSize: '0.86rem', lineHeight: '1.45', resize: 'vertical', minHeight: '64px', boxSizing: 'border-box', fontFamily: 'inherit' }}
                                                    />
                                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
                                                        {[
                                                            'Performance Bonus',
                                                            'VIP Loyalty Reward',
                                                            'Referral Milestone',
                                                            'Trade Profit Adjustment'
                                                        ].map((preset) => (
                                                            <button
                                                                key={preset}
                                                                type="button"
                                                                onClick={() => setProfitNote(preset)}
                                                                style={{
                                                                    padding: '4px 10px',
                                                                    borderRadius: '999px',
                                                                    border: `1px solid ${profitNote === preset ? '#10b981' : 'var(--adm-border)'}`,
                                                                    background: profitNote === preset ? 'rgba(16, 185, 129, 0.16)' : 'transparent',
                                                                    color: profitNote === preset ? '#10b981' : '#94a3b8',
                                                                    fontSize: '0.7rem',
                                                                    fontWeight: 600,
                                                                    cursor: 'pointer',
                                                                    transition: 'all 0.15s'
                                                                }}
                                                            >
                                                                {preset}
                                                            </button>
                                                        ))}
                                                    </div>
                                                </div>

                                                <div style={{ fontSize: '0.72rem', color: '#94a3b8', marginTop: '10px', lineHeight: '1.5' }}>
                                                    Instantly credits the profit to the user's balance with your reason shown in their dashboard popup, notification bell, transaction ledger, and confirmation email.
                                                </div>
                                            </div>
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
            </main>
        </div>
    );
};

export default AdminDashboard;
