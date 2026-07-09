import React, { useState, useEffect, useCallback } from 'react';
import API_BASE_URL from '../../config';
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
    Cpu
} from 'lucide-react';
import './Transactions.css';

const Transactions = ({ stats }) => {
    const [transactions, setTransactions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('All');
    const [dateFilter, setDateFilter] = useState('');
    const [searchQuery, setSearchQuery] = useState('');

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
                    {['All', 'Deposit', 'Withdrawal', 'Trade_Margin', 'Trade_Profit', 'Plan_Purchase', 'Bot_Allocation', 'Referral_Bonus', 'Conversion'].map(f => (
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
                    <div className="history-loading">
                        <div className="loader"></div>
                        <p>Loading your financial records...</p>
                    </div>
                ) : Object.keys(groupedData).length > 0 ? (
                    Object.entries(groupedData).map(([day, trxs]) => (
                        <div key={day} className="day-group">
                            <h3 className="day-label">{day}</h3>
                            <div className="trx-list">
                                {trxs.map(trx => {
                                    const style = getStatusStyle(trx.status);
                                    const isDebit = trx.type === 'Trade_Margin' || trx.type === 'Withdrawal' || trx.type === 'Plan_Purchase' || trx.type === 'Bot_Allocation' || (trx.type === 'Adjustment' && trx.amount < 0) || (trx.type === 'Conversion' && trx.amount < 0);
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
                                                    <span className="trx-desc">{sanitizeTransactionDescription(trx.description)}</span>
                                                    <span className="trx-status-badge" style={{ color: style.color, background: style.bg }}>
                                                        {trx.status}
                                                    </span>
                                                </div>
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