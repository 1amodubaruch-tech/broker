import React, { useState, useEffect, useCallback, useRef } from 'react';
import API_BASE_URL from '../../config';
import LogoLoader from '../../components/LogoLoader';
import {
    ArrowUpRight,
    ArrowDownLeft,
    Search,
    Filter,
    Download,
    RefreshCw,
    CheckCircle2,
    Clock,
    XCircle,
    Calendar,
    ChevronDown,
    Zap,
    TrendingUp,
    TrendingDown,
    CreditCard,
    ArrowLeftRight,
    FileText,
    Package,
    Cpu,
    Sparkles,
    Gift,
    Wallet,
    X,
    ArrowRight
} from 'lucide-react';
import './Transactions.css';

const BONUS_POPUP_DURATION = 5; // seconds

const Transactions = ({ bonusNotification, onDismissBonus, onNavigate }) => {
    const [transactions, setTransactions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('All');
    const [dateFilter, setDateFilter] = useState('');
    const [searchQuery, setSearchQuery] = useState('');

    // Bonus popup is rendered globally in Dashboard.jsx (single source of truth — prevents duplicate popups)
    const [showBonusPopup, setShowBonusPopup] = useState(false);
    const [bonusCountdown, setBonusCountdown] = useState(BONUS_POPUP_DURATION);
    const bonusTimerRef = useRef(null);
    const bonusShownKey = `bonus_popup_shown_${bonusNotification?.amount || ''}_${bonusNotification?.creditedAt || ''}`;

    // Countdown timer for bonus popup
    useEffect(() => {
        if (!showBonusPopup) return;
        if (bonusCountdown <= 0) {
            handleDismissBonusPopup();
            return;
        }
        bonusTimerRef.current = setTimeout(() => {
            setBonusCountdown(prev => prev - 1);
        }, 1000);
        return () => clearTimeout(bonusTimerRef.current);
    }, [showBonusPopup, bonusCountdown]);

    const handleDismissBonusPopup = useCallback(() => {
        setShowBonusPopup(false);
        clearTimeout(bonusTimerRef.current);
        try { sessionStorage.setItem(bonusShownKey, '1'); } catch (e) { }
        if (onDismissBonus) onDismissBonus();
    }, [bonusShownKey, onDismissBonus]);

    const fetchTransactions = useCallback(async () => {
        try {
            setLoading(true);
            const userString = sessionStorage.getItem('user');
            if (!userString) return;
            const user = JSON.parse(userString);
            const token = sessionStorage.getItem('token');

            let url = `${API_BASE_URL}/api/user/transactions?userId=${user.id}`;
            if (dateFilter) url += `&date=${dateFilter}`;

            const response = await fetch(url, {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (response.ok) {
                const data = await response.json();
                setTransactions(data);
            }
        } catch (err) {
            console.error('Failed to fetch transactions:', err);
        } finally {
            setLoading(false);
        }
    }, [dateFilter]);

    useEffect(() => {
        fetchTransactions();
    }, [fetchTransactions]);

    const formatCurrency = (num) => {
        return '$' + Number(num).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    };

    const sanitizeTransactionDescription = (text) => {
        if (!text) return 'No description';
        const sanitized = text
            .replace(/approved by admin/gi, 'Processed successfully')
            .replace(/admin/gi, 'system')
            .replace(/approved by .*?/gi, 'Processed successfully');
        return sanitized.trim() || 'Processed successfully';
    };

    const getStatusStyle = (status) => {
        switch (status) {
            case 'Completed': return { color: '#00b69b', bg: 'rgba(0, 182, 155, 0.1)' };
            case 'Pending': return { color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.1)' };
            case 'Failed': return { color: '#f93c65', bg: 'rgba(249, 60, 101, 0.1)' };
            default: return { color: '#94a3b8', bg: 'rgba(148, 163, 184, 0.1)' };
        }
    };

    const getTypeIcon = (type) => {
        switch (type) {
            case 'Deposit': return <ArrowDownLeft size={16} />;
            case 'Withdrawal': return <ArrowUpRight size={16} />;
            case 'Trade_Margin': return <TrendingDown size={16} />;
            case 'Trade_Profit': return <TrendingUp size={16} />;
            case 'Adjustment': return <ArrowLeftRight size={16} />;
            case 'Conversion': return <RefreshCw size={16} />;
            case 'Referral_Bonus': return <Zap size={16} />;
            case 'Plan_Purchase': return <Package size={16} />;
            case 'Bot_Allocation': return <Cpu size={16} />;
            case 'Bot_Deallocation': return <RefreshCw size={16} />;
            case 'Bonus': return <Gift size={16} />;
            default: return <CreditCard size={16} />;
        }
    };

    // Grouping logic
    const groupTransactionsByDate = (trxs) => {
        const groups = {};
        trxs.forEach(t => {
            const date = new Date(t.createdAt).toLocaleDateString(undefined, {
                year: 'numeric', month: 'long', day: 'numeric'
            });
            const today = new Date().toLocaleDateString(undefined, {
                year: 'numeric', month: 'long', day: 'numeric'
            });
            const yesterday = new Date(Date.now() - 86400000).toLocaleDateString(undefined, {
                year: 'numeric', month: 'long', day: 'numeric'
            });

            let label = date;
            if (date === today) label = 'Today';
            else if (date === yesterday) label = 'Yesterday';

            if (!groups[label]) groups[label] = [];
            groups[label].push(t);
        });
        return groups;
    };

    const filtered = transactions.filter(t => {
        const matchesFilter = filter === 'All' || t.type === filter;
        const matchesSearch = !searchQuery ||
            t.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            t._id.toLowerCase().includes(searchQuery.toLowerCase());
        return matchesFilter && matchesSearch;
    });

    const groupedData = groupTransactionsByDate(filtered);

    return (
        <div className="history-container fade-in">

            {/* ══ BONUS CONGRATULATION POPUP ══ */}
            {showBonusPopup && (
                <div className="bonus-popup-overlay" role="dialog" aria-modal="true" aria-labelledby="bonus-popup-title">
                    <div className="bonus-popup-card">
                        {/* Glow effect */}
                        <div className="bonus-popup-glow" aria-hidden="true" />

                        {/* Close + Timer */}
                        <div className="bonus-popup-top-bar">
                            <div className="bonus-popup-timer">
                                <svg className="bonus-timer-ring" viewBox="0 0 36 36" aria-hidden="true">
                                    <circle cx="18" cy="18" r="15" fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="2.5" />
                                    <circle
                                        cx="18" cy="18" r="15" fill="none"
                                        stroke="#00e5c3"
                                        strokeWidth="2.5"
                                        strokeDasharray={`${(bonusCountdown / BONUS_POPUP_DURATION) * 94.25} 94.25`}
                                        strokeLinecap="round"
                                        transform="rotate(-90 18 18)"
                                        style={{ transition: 'stroke-dasharray 0.9s linear' }}
                                    />
                                </svg>
                                <span className="bonus-timer-count">{bonusCountdown}</span>
                            </div>
                            <button
                                className="bonus-popup-close"
                                onClick={handleDismissBonusPopup}
                                aria-label="Close bonus notification"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        {/* Icon + Badge */}
                        <div className="bonus-popup-icon-wrap">
                            <div className="bonus-popup-icon-ring">
                                <Gift size={28} className="bonus-popup-gift-icon" />
                            </div>
                            <span className="bonus-popup-badge">
                                <Sparkles size={11} /> Profit Credited
                            </span>
                        </div>

                        {/* Content */}
                        <div className="bonus-popup-body">
                            <h3 className="bonus-popup-title" id="bonus-popup-title">
                                🎉 Congratulations!
                            </h3>
                            <p className="bonus-popup-amount">
                                {bonusNotification?.amount || '$0.00'}
                            </p>
                            {bonusNotification?.note && (
                                <div className="bonus-popup-note">
                                    <span className="bonus-popup-note-label">Reason</span>
                                    <p className="bonus-popup-note-text">{bonusNotification.note}</p>
                                </div>
                            )}
                            <p className="bonus-popup-desc">
                                Your account has been credited with a bonus profit. Deposit and invest now to enjoy even more bonuses and an enhanced trading experience!
                            </p>
                        </div>

                        {/* Action Buttons */}
                        <div className="bonus-popup-actions">
                            <button
                                className="bonus-popup-btn-deposit"
                                onClick={() => { handleDismissBonusPopup(); if (onNavigate) onNavigate('Deposit'); }}
                            >
                                <Wallet size={15} />
                                <span>Deposit Now</span>
                                <ArrowRight size={14} />
                            </button>
                            <button
                                className="bonus-popup-btn-invest"
                                onClick={() => { handleDismissBonusPopup(); if (onNavigate) onNavigate('Packages'); }}
                            >
                                <Package size={15} />
                                <span>Invest &amp; Earn</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <div className="history-header">
                <div className="history-title-area">
                    <h2 className="history-main-title">Transactions</h2>
                    <p className="history-subtitle">Monitor and filter all your monetary activities</p>
                </div>
                <div className="history-actions">
                    <div className="backdate-filter">
                        <label htmlFor="date-picker" className="backdate-label">
                            <Calendar size={16} /> Backdate:
                        </label>
                        <input
                            type="date"
                            id="date-picker"
                            className="history-date-input"
                            value={dateFilter}
                            onChange={(e) => setDateFilter(e.target.value)}
                        />
                        {dateFilter && (
                            <button className="clear-date-btn" onClick={() => setDateFilter('')}>
                                <XCircle size={14} />
                            </button>
                        )}
                    </div>
                    <button className="sync-btn" onClick={fetchTransactions} disabled={loading}>
                        <RefreshCw size={16} className={loading ? 'spinning' : ''} />
                        {loading ? 'Syncing...' : 'Sync Now'}
                    </button>
                </div>
            </div>

            <div className="history-toolbar">
                <div className="type-filters">
                    {['All', 'Bonus', 'Deposit', 'Withdrawal', 'Trade_Margin', 'Trade_Profit', 'Plan_Purchase', 'Bot_Allocation', 'Referral_Bonus', 'Conversion'].map(f => (
                        <button
                            key={f}
                            className={`type-filter-btn ${filter === f ? 'active' : ''}`}
                            onClick={() => setFilter(f)}
                        >
                            {f.replace('_', ' ')}
                        </button>
                    ))}
                </div>
                <div className="search-box">
                    <Search size={18} className="search-icon" />
                    <input
                        type="text"
                        placeholder="Search ID or description..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                </div>
            </div>

            <div className="history-content">
                {loading ? (
                    <LogoLoader size="md" text="Loading Financial Records" subtext="Decrypting and verifying ledger entries..." />
                ) : Object.keys(groupedData).length > 0 ? (
                    Object.entries(groupedData).map(([day, trxs]) => (
                        <div key={day} className="day-group">
                            <h3 className="day-label">{day}</h3>
                            <div className="trx-list">
                                {trxs.map(trx => {
                                    const style = getStatusStyle(trx.status);
                                    const isDebit = trx.type === 'Trade_Margin' || trx.type === 'Withdrawal' || trx.type === 'Plan_Purchase' || trx.type === 'Bot_Allocation' || (trx.type === 'Adjustment' && trx.amount < 0) || (trx.type === 'Conversion' && trx.amount < 0);
                                    const rawDesc = String(trx.description || '');
                                    const dashSplitIdx = rawDesc.indexOf('—');
                                    const baseDesc = dashSplitIdx !== -1 ? rawDesc.slice(0, dashSplitIdx).trim() : rawDesc;
                                    const bonusNote = (trx.note || (dashSplitIdx !== -1 ? rawDesc.slice(dashSplitIdx + 1).trim() : '')).trim();
                                    return (
                                        <div key={trx._id} className="trx-card">
                                            <div className="trx-icon-wrapper" style={{ color: style.color, background: style.bg }}>
                                                {getTypeIcon(trx.type)}
                                            </div>
                                            <div className="trx-info">
                                                <div className="trx-main-row">
                                                    <span className="trx-type">{trx.type.replace('_', ' ')}</span>
                                                    <span className={`trx-amount ${isDebit ? 'debit' : 'credit'}`}>
                                                        {isDebit ? '-' : '+'}{formatCurrency(trx.amount)}
                                                    </span>
                                                </div>
                                                <div className="trx-meta-row">
                                                    <span className="trx-desc">{sanitizeTransactionDescription(baseDesc)}</span>
                                                    <span className="trx-status-badge" style={{ color: style.color, background: style.bg }}>
                                                        {trx.status}
                                                    </span>
                                                </div>
                                                {bonusNote && (
                                                    <div className="trx-note-pill">
                                                        <span className="trx-note-label">Reason:</span>
                                                        <span className="trx-note-text">{bonusNote}</span>
                                                    </div>
                                                )}
                                                <div className="trx-footer-row">
                                                    <div className="trx-id-group">
                                                        <span className="trx-id">ID: {trx._id}</span>
                                                        {trx.type === 'Withdrawal' && (trx.walletAddress || trx.destination) && (
                                                            <span className="trx-wallet"> • Wallet: {trx.walletAddress || trx.destination}</span>
                                                        )}
                                                    </div>
                                                    <span className="trx-time">
                                                        {new Date(trx.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    ))
                ) : (
                    <div className="history-empty">
                        <FileText size={48} className="empty-icon" />
                        <h3>No transactions found</h3>
                        <p>Try adjusting your filters or date range.</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Transactions;