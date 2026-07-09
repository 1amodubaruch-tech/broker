import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Wallet, ShoppingCart, Package,
  BarChart3, FileText, HelpCircle, Settings,
  LogOut, Search, Bell, TrendingUp, TrendingDown,
  Cpu,
  Moon, Sun, Sunrise, Sunset, Eye, EyeOff, Zap, Clock, ArrowUpCircle, ArrowDownCircle, ChevronDown, RefreshCw, X, Users, Menu
} from 'lucide-react';
import './Dashboard.css';
import API_BASE_URL from '../config';

// IMPORT SECTIONS
import Deposit from './dashboard-sections/Deposit.jsx';
import Withdrawal from './dashboard-sections/Withdrawal.jsx';
import Transactions from './dashboard-sections/Transactions.jsx';
import Service from './dashboard-sections/Service.jsx';
import SettingsSection from './dashboard-sections/Settings.jsx';
import CryptoChart from './dashboard-sections/CryptoChart.jsx';
import TradingBots from './dashboard-sections/TradingBots.jsx';
import Market from './dashboard-sections/Market.jsx';
import Packages from './dashboard-sections/Packages.jsx';
import Referrals from './dashboard-sections/Referrals.jsx';

import { TRADE_ASSETS } from '../data/assets.js';
import { useTheme } from '../context/ThemeContext.jsx';
import logo from '../assets/logo.jpg';


const SUGGESTIONS = TRADE_ASSETS.map(a => a.name);

const parseCurrency = (str) => {
  if (!str) return 0;
  return Number(str.toString().replace(/[$,]/g, '')) || 0;
};

const formatCurrency = (num) => {
  return '$' + Number(num).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

// ─── Time-of-day greeting helper ─────────────────────────────────────────
const getTimeGreeting = (timezone) => {
  try {
    const tz = timezone && timezone !== '' ? timezone : Intl.DateTimeFormat().resolvedOptions().timeZone;
    const now = new Date();
    const hour = parseInt(
      new Intl.DateTimeFormat('en-US', { hour: 'numeric', hour12: false, timeZone: tz }).format(now),
      10
    );
    if (hour >= 5 && hour < 12)  return { icon: <Sunrise size={32} color="#f59e0b" />, label: 'Good Morning' };
    if (hour >= 12 && hour < 17) return { icon: <Sun size={32} color="#fbbf24" />,  label: 'Good Afternoon' };
    if (hour >= 17 && hour < 21) return { icon: <Sunset size={32} color="#f97316" />, label: 'Good Evening' };
    return { icon: <Moon size={32} color="#94a3b8" />, label: 'Good Night' };
  } catch {
    return { icon: <Sun size={32} color="#fbbf24" />, label: 'Welcome back' };
  }
};

const Dashboard = ({ setAuth }) => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('Dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [activeTradeTab, setActiveTradeTab] = useState('Open');
  const [cardCurrency, setCardCurrency] = useState('USD');
  const [searchQuery, setSearchQuery] = useState('');
  const [tempSearch, setTempSearch] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const { theme, setTheme } = useTheme();
  const isDark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const [dashStats, setDashStats] = useState(() => {
    try {
      const loggedInUserString = sessionStorage.getItem('user');
      if (loggedInUserString) {
        const loggedInUser = JSON.parse(loggedInUserString);
        const cached = sessionStorage.getItem(`dashStats_${loggedInUser.id}`);
        if (cached) {
          return JSON.parse(cached);
        }
      }
    } catch (e) {
      console.error('Error reading cached dashboard stats:', e);
    }
    return {
      fullName: '', role: 'user',
      totalSales: '$0.00', totalPurchases: '$0.00',
      totalPaid: '$0.00', profits: '$0.00',
      accountBalance: '$0.00',
      recentTrades: [],
      // New fields
      totalDepositedUSD: 0,
      ethPriceAtDeposit: 0,
      withdrawalStatus: 'None',
      lockedAmount: 0,
      balances: {}
    };
  });
  const [showBalance, setShowBalance] = useState(true);
  const [showConvertModal, setShowConvertModal] = useState(false);
  const [displayCurrency, setDisplayCurrency] = useState('USD');
  const [convertForm, setConvertForm] = useState({ from: 'USD', to: 'BTC', amount: '' });
  const [btcPrice, setBtcPrice] = useState(65000); // Default fallback
  const [livePrices, setLivePrices] = useState({ 'BTC/USD': 65000 });

  const isAdmin = dashStats.role === 'admin';

  const [tradeForm, setTradeForm] = useState({
    pair: 'BTC/USD',
    leverage: '10x',
    expiration: '5 Mins',
    amount: ''
  });
  const [isTrading, setIsTrading] = useState(false);
  const [assetSearch, setAssetSearch] = useState('');
  const [showAssetList, setShowAssetList] = useState(false);

  const ASSET_ID_MAP = {
    'BTC': 'bitcoin', 'ETH': 'ethereum', 'SOL': 'solana', 'BNB': 'binancecoin',
    'XRP': 'ripple', 'ADA': 'cardano', 'DOGE': 'dogecoin', 'MATIC': 'matic-network',
    'DOT': 'polkadot', 'TRX': 'tron', 'LTC': 'litecoin', 'AVAX': 'avalanche-2',
    'LINK': 'chainlink', 'ATOM': 'cosmos', 'UNI': 'uniswap', 'XLM': 'stellar',
    'BCH': 'bitcoin-cash', 'NEAR': 'near', 'FIL': 'filecoin', 'ICP': 'internet-computer'
  };

  useEffect(() => {
    const fetchLivePrices = async () => {
      try {
        // Binance API is much more reliable for frontend calls and has high rate limits
        const res = await fetch(`https://api.binance.com/api/v3/ticker/price`);
        if (!res.ok) throw new Error('Binance API response error');
        
        const data = await res.json();
        const newPrices = { ...livePrices };

        // We map the symbols we care about from the Binance response
        // Binance uses symbols like BTCUSDT, ETHUSDT
        const relevantSymbols = [
          'BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT', 'ADAUSDT', 
          'DOGEUSDT', 'MATICUSDT', 'DOTUSDT', 'TRXUSDT', 'LTCUSDT', 'AVAXUSDT',
          'LINKUSDT', 'ATOMUSDT', 'UNIUSDT', 'XLMUSDT', 'BCHUSDT', 'NEARUSDT',
          'FILUSDT', 'ICPUSDT'
        ];

        data.forEach(item => {
          if (relevantSymbols.includes(item.symbol)) {
            const asset = item.symbol.replace('USDT', '');
            const price = parseFloat(item.price);
            newPrices[`${asset}/USD`] = price;
            newPrices[`${asset}/USDT`] = price;
            if (asset === 'BTC') setBtcPrice(price);
          }
        });

        setLivePrices(newPrices);
      } catch (err) {
        // Silent fallback to simulation to avoid console spamming
        simulatePrices();
      }
    };

    // SIMULATION FALLBACK ENGINE
    const simulatePrices = () => {
      setLivePrices(prev => {
        const next = { ...prev };
        Object.keys(next).forEach(pair => {
          // Add a tiny random fluctuation (+/- 0.05%) to keep UI alive
          const fluctuation = 1 + (Math.random() * 0.001 - 0.0005);
          next[pair] = next[pair] * fluctuation;
        });
        return next;
      });
    };

    fetchLivePrices();
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchLivePrices();
      }
    }, 45000); // 45s interval + visibility check for max performance
    return () => clearInterval(interval);
  }, []);

  const formatToBtc = (usdString) => {
    if (!usdString) return '0.00000000';
    const usd = typeof usdString === 'number' ? usdString : parseFloat(usdString.replace(/[^0-9.-]+/g, ""));
    if (isNaN(usd)) return '0.00000000';
    return (usd / btcPrice).toFixed(8);
  };

  // Always display the authoritative balance from the server (never local calculations)
  const calculateLiveBalance = useCallback((currency = 'USD') => {
    if (currency === 'USD') return parseCurrency(dashStats.accountBalance);
    return (dashStats.balances && dashStats.balances[currency]) || 0;
  }, [dashStats.accountBalance, dashStats.balances]);

  const calculateTotalPortfolioValue = useCallback(() => {
    let total = parseCurrency(dashStats.accountBalance); // Start with USD
    if (dashStats.balances) {
      Object.keys(dashStats.balances).forEach(asset => {
        const balance = dashStats.balances[asset];
        const price = livePrices[`${asset}/USD`] || (asset === 'BTC' ? btcPrice : 0);
        if (asset !== 'USD' && balance > 0) {
            total += balance * price;
        }
      });
    }
    return total;
  }, [dashStats.accountBalance, dashStats.balances, livePrices, btcPrice]);

  // Helper for P/L calculation in tables (handles both closed and live trades)
  const calculatePnLResult = useCallback((trx) => {
    if (trx.status === 'Closed') {
      return {
        value: trx.earnings,
        isPositive: parseFloat(trx.earnings?.replace(/[^0-9.-]+/g, "") || 0) >= 0
      };
    }
    const currentPrice = livePrices[trx.pair] || btcPrice;
    const entry = parseFloat(trx.entryPrice) || 0;
    const amountStr = trx.amount?.replace(/[^0-9.-]+/g, "") || "0";
    const amount = parseFloat(amountStr);
    const leverage = parseFloat((trx.leverage || '1x').replace('x','')) || 1;
    const sideMultiplier = trx.side === 'BUY' ? 1 : -1;

    if (entry === 0 || isNaN(amount)) return { value: '$0.00', isPositive: true };

    const pnl = ((currentPrice - entry) / entry) * amount * leverage * sideMultiplier;
    return {
      value: formatCurrency(pnl),
      isPositive: pnl >= 0
    };
  }, [livePrices, btcPrice]);

  const livePortfolioBalance = calculateLiveBalance();
  const portfolioGrowth = dashStats.totalDepositedUSD > 0
    ? (parseCurrency(dashStats.profits) / dashStats.totalDepositedUSD) * 100
    : 0;

  // --- GROSS PROFIT & LOSS CALCULATION ---
  let grossClosedProfits = 0;
  let grossClosedLosses = 0;
  let grossOpenProfits = 0;
  let grossOpenLosses = 0;

  (dashStats.recentTrades || []).forEach(trx => {
    if (trx.status === 'Closed') {
      // If the trade was a loss, earnings string is negative e.g. "-$50.00"
      // parseCurrency handles negatives if we don't strip the minus sign.
      // Wait, let's do a safe parse:
      let isNegative = false;
      if (typeof trx.earnings === 'string' && trx.earnings.includes('-')) isNegative = true;
      const pnl = parseFloat(trx.earnings?.replace(/[^0-9.-]+/g, "") || 0);
      
      if (pnl >= 0 && !isNegative) grossClosedProfits += pnl;
      else grossClosedLosses += Math.abs(pnl);
    } else {
      const currentPrice = livePrices[trx.pair] || btcPrice;
      const entry = parseFloat(trx.entryPrice) || 0;
      const amount = parseCurrency(trx.amount);
      const leverage = parseFloat((trx.leverage || '1').replace('x', '')) || 1;
      const sideMultiplier = trx.side === 'BUY' ? 1 : -1;
      if (entry > 0 && amount > 0) {
        const pnl = ((currentPrice - entry) / entry) * amount * leverage * sideMultiplier;
        if (pnl >= 0) grossOpenProfits += pnl;
        else grossOpenLosses += Math.abs(pnl);
      }
    }
  });

  const realizedProfitOverride = parseCurrency(dashStats.profits);
  if ((dashStats.recentTrades || []).length === 0 && realizedProfitOverride !== 0) {
    if (realizedProfitOverride >= 0) grossClosedProfits = realizedProfitOverride;
    else grossClosedLosses = Math.abs(realizedProfitOverride);
  }

  const totalDisplayProfit = grossClosedProfits + grossOpenProfits;
  const totalDisplayLosses = grossClosedLosses + grossOpenLosses;

  const filteredAssets = TRADE_ASSETS.filter(a => 
    a.name.toLowerCase().includes(assetSearch.toLowerCase())
  );

  const fetchData = useCallback(() => {
    const loggedInUserString = sessionStorage.getItem('user');
    if (!loggedInUserString) return;
    const loggedInUser = JSON.parse(loggedInUserString);
    if (!loggedInUser.id) return;
    const token = sessionStorage.getItem('token');

    fetch(`${API_BASE_URL}/api/dashboard-stats?userId=${loggedInUser.id}&t=${new Date().getTime()}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    })
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(data => {
        setDashStats(prev => ({ ...prev, ...data }));
        sessionStorage.setItem(`dashStats_${loggedInUser.id}`, JSON.stringify(data));
      })
      .catch(err => console.error('❌ Sync failed', err));
  }, []);

  const handleTradeChange = (name, val) => {
    setTradeForm(prev => ({ ...prev, [name]: val }));
  };

  const handlePlaceTrade = async (side) => {
    if (!tradeForm.amount || parseFloat(tradeForm.amount) <= 0) {
      if (!isAdmin) alert("Please enter a valid amount.");
      return;
    }

    try {
      setIsTrading(true);
      const token = sessionStorage.getItem('token');
      const loggedInUser = JSON.parse(sessionStorage.getItem('user') || '{}');
      const response = await fetch(`${API_BASE_URL}/api/user/trade`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          ...tradeForm,
          userId: loggedInUser.id,
          liveBalance: livePortfolioBalance,  // Send the ETH-adjusted balance for backend validation
          side,
          entryPrice: livePrices[tradeForm.pair] || btcPrice
        })
      });

      const data = await response.json();
      if (response.ok) {
        // Show success message
        if (!isAdmin) alert(data.message);
        
        // Optimistically update the balance and recent trades in state immediately
        setDashStats(prev => ({ 
          ...prev, 
          accountBalance: data.newBalance || prev.accountBalance,
          recentTrades: data.trade ? [data.trade, ...(prev.recentTrades || [])] : prev.recentTrades
        }));
        
        // Refresh recent trades
        fetchData();

        setTradeForm(prev => ({ ...prev, amount: '' }));
      } else {
        if (!isAdmin) alert(data.message || "Trade failed");
      }
    } catch (err) {
      console.error("Trading error:", err);
    } finally {
      setIsTrading(false);
    }
  };

   const handleCloseTrade = async (tradeId) => {
    try {
      const trade = dashStats.recentTrades.find(t => t.id === tradeId);
      const tradePair = trade ? trade.pair : 'BTC/USD';
      
      const token = sessionStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/user/close-trade`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          userId: user?.id || JSON.parse(sessionStorage.getItem('user') || '{}').id,
          tradeId,
          currentPrice: livePrices[tradePair] || btcPrice 
        })
      });

      const data = await response.json();
      if (response.ok) {
        if (!isAdmin) alert(data.message);
        // Refresh stats
        setDashStats(prev => ({
          ...prev,
          accountBalance: data.newBalance,
          profits: data.newProfits
        }));
        // Update local trades list to avoid full refresh
        setDashStats(prev => ({
          ...prev,
          recentTrades: prev.recentTrades.map(t => 
            t.id === tradeId ? { ...t, status: 'Closed', earnings: data.earnings } : t
          )
        }));
      } else {
        if (!isAdmin) alert(data.message || "Closure failed");
      }
    } catch (err) {
      console.error("Closure error:", err);
    }
  };


  useEffect(() => {
      const loggedInUserString = sessionStorage.getItem('user');
      if (!loggedInUserString) {
        navigate('/login', { replace: true });
        return;
      }

      const loggedInUser = JSON.parse(loggedInUserString);
      setUser(loggedInUser);

      // Fetch immediately on mount so database figures display instantly
      fetchData();

      const interval = setInterval(() => {
        if (document.visibilityState === 'visible') {
          fetchData();
        }
      }, 25000); // Increased to 25s for stability

      return () => clearInterval(interval);
    }, [navigate, fetchData]);

  // Compute greeting from stored user timezone
  const userTimezone = user?.timezone || '';
  const userCountry = user?.country || '';
  const greeting = getTimeGreeting(userTimezone);
  const firstName = (dashStats.fullName || user?.name || 'Operator').split(' ')[0];

  const toggleTheme = () => {
    setTheme(isDark ? 'light' : 'dark');
  };

  const handleLogout = () => {
    try {
      const loggedInUserString = sessionStorage.getItem('user');
      if (loggedInUserString) {
        const loggedInUser = JSON.parse(loggedInUserString);
        sessionStorage.removeItem(`dashStats_${loggedInUser.id}`);
      }
    } catch (e) {}
    sessionStorage.removeItem('user');
    sessionStorage.removeItem('token');
    if (setAuth) setAuth(false);
    navigate('/login', { replace: true });
  };

  const renderContent = () => {
    if (activeTab === 'Dashboard') {
      return (
        <div className="new-content">
          <h2 className="new-page-title">Dashboard</h2>

          {/* TOP KPI CARDS & SUMMARY */}
          <div className="dashboard-summary-wrapper">
            <div className="total-balance-summary-card portfolio-focus-card">
              <div className="card-header-minimal">
                <span className="summary-card-label" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  Total Portfolio Value
                  <span style={{ cursor: 'pointer', opacity: 0.7 }} onClick={() => setShowBalance(!showBalance)}>
                    {showBalance ? <Eye size={14} /> : <EyeOff size={14} />}
                  </span>
                </span>
                
                <div className="currency-selector-wrapper">
                  <select 
                    className="currency-dropdown-pro"
                    value={cardCurrency}
                    onChange={(e) => setCardCurrency(e.target.value)}
                  >
                    <option value="USD">🇺🇸 USD</option>
                    <option value="BTC">₿ BTC</option>
                    <option value="ETH">Ξ ETH</option>
                  </select>
                  <ChevronDown size={14} className="dropdown-arrow-icon" />
                </div>
              </div>
              
              <div className="portfolio-balance-display">
                <div className="main-balance-val">
                  {!showBalance ? '••••••••' : cardCurrency === 'USD' ? (
                    formatCurrency(calculateTotalPortfolioValue())
                  ) : (
                    <>
                      {(calculateTotalPortfolioValue() / (cardCurrency === 'BTC' ? btcPrice : livePrices['ETH/USD'] || 3000)).toFixed(8)} 
                      <span className="curr-symbol-label"> {cardCurrency}</span>
                    </>
                  )}
                </div>
                <div className="balance-trend-indicator positive">
                  <TrendingUp size={12} /> +2.4% <span className="trend-label">Today</span>
                </div>
              </div>

              {/* Action Buttons (Keep for usability but make more subtle) */}
              <div className="balance-card-actions compact">
                <button className="balance-action-btn deposit" onClick={() => setActiveTab('Deposit')}>
                  <ArrowDownCircle size={14} /> <span>Deposit</span>
                </button>
                <button className="balance-action-btn withdraw" onClick={() => setActiveTab('Withdrawal')}>
                  <ArrowUpCircle size={14} /> <span>Withdraw</span>
                </button>
                <button className="balance-action-btn swap" onClick={() => setShowConvertModal(true)}>
                  <RefreshCw size={14} /> <span>Convert</span>
                </button>
              </div>
            </div>

            <div className="new-stats-grid">
              <div className="new-stat-card stat-sales">
                <div className="new-stat-icon"><Wallet size={24} /></div>
                <div className="new-stat-details">
                  <span className="new-stat-title">Total Deposit</span>
                  <span className="new-stat-val">{showBalance ? dashStats.totalSales : '••••••••'}</span>
                  <span className="new-stat-desc">
                    <span>Updated real-time</span>
                  </span>
                </div>
              </div>

              <div className="new-stat-card stat-profits">
                <div className="new-stat-icon"><BarChart3 size={24} /></div>
                <div className="new-stat-details">
                  <span className="new-stat-title">Total Profit</span>
                  <span className="new-stat-val" style={{ color: totalDisplayProfit > 0 ? '#00b69b' : 'var(--text-main)' }}>
                    {showBalance ? formatCurrency(totalDisplayProfit) : '••••••••'}
                  </span>
                  <span className="new-stat-desc">
                    <span>Closed: {showBalance ? formatCurrency(grossClosedProfits) : '••••••••'}</span>
                    {grossOpenProfits > 0 && (
                      <span style={{ color: '#00b69b', fontWeight: 600 }}>
                        Open: +{showBalance ? formatCurrency(grossOpenProfits) : '••••••••'}
                      </span>
                    )}
                  </span>
                </div>
              </div>

              <div className="new-stat-card stat-purchases">
                <div className="new-stat-icon"><ArrowUpCircle size={24} /></div>
                <div className="new-stat-details">
                  <span className="new-stat-title">Total Withdrawals</span>
                  <span className="new-stat-val">{showBalance ? (dashStats.totalPurchases || '$0.00') : '••••••••'}</span>
                  <span className="new-stat-desc">Approved payouts</span>
                </div>
              </div>

              <div className="new-stat-card stat-paid">
                <div className="new-stat-icon"><TrendingDown size={24} /></div>
                <div className="new-stat-details">
                  <span className="new-stat-title">Total Losses</span>
                  <span className="new-stat-val" style={{ color: '#f93c65' }}>
                    {showBalance ? formatCurrency(totalDisplayLosses) : '••••••••'}
                  </span>
                  <span className="new-stat-desc">
                    <span>Closed: {showBalance ? formatCurrency(grossClosedLosses) : '••••••••'}</span>
                    {grossOpenLosses > 0 && (
                      <span style={{ color: '#f93c65', fontWeight: 600 }}>
                        Open: -{showBalance ? formatCurrency(grossOpenLosses) : '••••••••'}
                      </span>
                    )}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="new-charts-wrapper">
            <div className="new-chart-card" style={{ flex: 2.5 }}>
              <div className="new-card-header" style={{ marginBottom: '10px' }}>
                <span className="new-card-title">Live Market Chart</span>
                <span className="new-dropdown" style={{ fontSize: '0.75rem', color: 'var(--primary)', fontWeight: 600 }}>Powered by TradingView</span>
              </div>
              <CryptoChart 
                searchQuery={searchQuery} 
                onPairSelect={p => handleTradeChange('pair', p)} 
              />
            </div>

            {/* PLACE A TRADE WIDGET */}
            <div className="new-pie-card trade-widget-card">
              <div className="new-card-header">
                <span className="new-card-title">Place a Trade</span>
                <span className="new-dropdown">Fast Match <Zap size={14} color="#f59e0b" fill="#f59e0b" /></span>
              </div>
              
              <div className="trade-form-container">
                <div className="trade-input-row compact">
                  <div className="trade-input-group asset-picker-group">
                    <label>Select Asset</label>
                    <div className="searchable-asset-input">
                      <Search size={14} className="asset-search-icon" />
                      <input 
                        type="text" 
                        placeholder="Search or type custom asset (e.g. BTC/USD)..." 
                        value={showAssetList ? assetSearch : tradeForm.pair}
                        onFocus={() => { setShowAssetList(true); setAssetSearch(''); }}
                        onChange={(e) => setAssetSearch(e.target.value)}
                        onBlur={() => setTimeout(() => setShowAssetList(false), 200)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && assetSearch) {
                            handleTradeChange('pair', assetSearch.toUpperCase());
                            setSearchQuery(assetSearch.toUpperCase());
                            setShowAssetList(false);
                          }
                        }}
                      />
                      {showAssetList && (
                        <div className="asset-dropdown-list">
                          {assetSearch === '' ? (
                            // Render categorized popular assets when search is empty
                            ['crypto', 'stock', 'forex'].map(category => (
                              <React.Fragment key={category}>
                                <div className="asset-category-header">{category}</div>
                                {TRADE_ASSETS.filter(a => a.type === category).slice(0, 10).map(a => (
                                  <div 
                                    key={a.name} 
                                    className="asset-option"
                                    onClick={() => {
                                      handleTradeChange('pair', a.name);
                                      setSearchQuery(a.name);
                                      setShowAssetList(false);
                                      setAssetSearch(a.name);
                                    }}
                                  >
                                    <span className="asset-name">{a.name}</span>
                                    <span className={`asset-tag ${a.type}`}>{a.type}</span>
                                  </div>
                                ))}
                              </React.Fragment>
                            ))
                          ) : filteredAssets.length > 0 ? (
                            filteredAssets.map(a => (
                              <div 
                                key={a.name} 
                                className="asset-option"
                                onClick={() => {
                                  handleTradeChange('pair', a.name);
                                  setSearchQuery(a.name); // Sync chart!
                                  setShowAssetList(false);
                                  setAssetSearch(a.name);
                                }}
                              >
                                <span className="asset-name">{a.name}</span>
                                <span className={`asset-tag ${a.type}`}>{a.type}</span>
                              </div>
                            ))
                          ) : (
                            assetSearch && (
                              <div 
                                className="asset-option custom-trade"
                                onClick={() => {
                                  let custom = assetSearch.toUpperCase();
                                  handleTradeChange('pair', custom);
                                  setSearchQuery(custom);
                                  setShowAssetList(false);
                                }}
                              >
                                <span className="asset-name">Trade "{assetSearch.toUpperCase()}"</span>
                                <span className="asset-tag crypto">custom</span>
                              </div>
                            )
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="trade-input-row compact">
                  <div className="trade-input-group">
                    <label>Leverage</label>
                    <select value={tradeForm.leverage} onChange={(e) => handleTradeChange('leverage', e.target.value)}>
                      <option>1x</option>
                      <option>5x</option>
                      <option>10x</option>
                      <option>25x</option>
                      <option>50x</option>
                      <option>100x</option>
                    </select>
                  </div>
                  <div className="trade-input-group">
                    <label>Expiration</label>
                    <select value={tradeForm.expiration} onChange={(e) => handleTradeChange('expiration', e.target.value)}>
                      <option>1 Min</option>
                      <option>5 Mins</option>
                      <option>15 Mins</option>
                      <option>1 Hour</option>
                      <option>1 Day</option>
                    </select>
                  </div>
                </div>

                <div className="trade-input-row compact">
                  <div className="trade-input-group">
                    <label>Margin Amount ($)</label>
                    <input 
                      type="number" 
                      placeholder="0.00" 
                      value={tradeForm.amount}
                      onChange={(e) => handleTradeChange('amount', e.target.value)}
                    />
                  </div>
                </div>

                <div className="trade-actions professional">
                  <button 
                    className="trade-btn-pro buy" 
                    disabled={isTrading}
                    onClick={() => handlePlaceTrade('BUY')}
                  >
                    <TrendingUp size={18} />
                    <span>BUY</span>
                  </button>
                  <button 
                    className="trade-btn-pro sell" 
                    disabled={isTrading}
                    onClick={() => handlePlaceTrade('SELL')}
                  >
                    <TrendingDown size={18} />
                    <span>SELL</span>
                  </button>
                </div>
              </div>
            </div>

          </div>

          {/* RECENT TRADES TABBED VIEW */}
          <div className="new-table-card trade-tabs-card">
            <div className="new-table-header">
              <div className="trade-tabs">
                <button 
                  className={`trade-tab-btn ${activeTradeTab === 'Open' ? 'active' : ''}`}
                  onClick={() => setActiveTradeTab('Open')}
                >
                  Open Trades
                </button>
                <button 
                  className={`trade-tab-btn ${activeTradeTab === 'Closed' ? 'active' : ''}`}
                  onClick={() => setActiveTradeTab('Closed')}
                >
                  Closed Trades
                </button>
              </div>
              <button className="new-add-btn">View All</button>
            </div>
            
            <div style={{ overflowX: 'auto' }}>
              {activeTradeTab === 'Open' ? (
                <table className="new-data-table">
                  <thead>
                    <tr>
                      <th>Pair</th>
                      <th>Side</th>
                      <th>Amount</th>
                      <th>Entry Price</th>
                      <th>Current</th>
                      <th>P/L</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(dashStats.recentTrades || []).filter(t => t.status !== 'Closed').map((trx, i) => (
                      <tr 
                        key={i} 
                        onClick={() => {
                          setSearchQuery(trx.pair);
                          handleTradeChange('pair', trx.pair);
                        }}
                        style={{ cursor: 'pointer' }}
                      >
                        <td><strong>{trx.pair}</strong></td>
                        <td style={{ color: trx.side === 'BUY' ? '#00b69b' : '#f93c65', fontWeight: 600 }}>{trx.side}</td>
                        <td>{trx.amount}</td>
                        <td>{parseFloat(trx.entryPrice || 0).toLocaleString()}</td>
                        <td>{ (livePrices[trx.pair] || btcPrice).toLocaleString() }</td>
                        <td style={{ 
                          color: calculatePnLResult(trx).isPositive ? '#00b69b' : '#f93c65',
                          fontWeight: 700 
                        }}>
                          <div className="live-pl-pulse" key={livePrices[trx.pair]}>
                            {calculatePnLResult(trx).value}
                          </div>
                        </td>
                        <td>
                          <button 
                            className="stop-trade-btn" 
                            onClick={(e) => { e.stopPropagation(); handleCloseTrade(trx.id); }}
                          >
                            Stop
                          </button>
                        </td>
                      </tr>
                    ))}
                    {(dashStats.recentTrades || []).filter(t => t.status !== 'Closed').length === 0 && (
                      <tr>
                        <td colSpan="7" style={{ textAlign: 'center', padding: '30px', color: '#64748b' }}>No open trades</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              ) : (
                <table className="new-data-table">
                  <thead>
                    <tr>
                      <th>Pair</th>
                      <th>Side</th>
                      <th>Amount</th>
                      <th>Entry Price</th>
                      <th>P/L</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(dashStats.recentTrades || []).filter(t => t.status === 'Closed').map((trx, i) => (
                      <tr 
                        key={i} 
                        onClick={() => {
                          setSearchQuery(trx.pair);
                          handleTradeChange('pair', trx.pair);
                        }}
                        style={{ cursor: 'pointer' }}
                      >
                        <td><strong>{trx.pair}</strong></td>
                        <td style={{ color: trx.side === 'BUY' ? '#00b69b' : '#f93c65', fontWeight: 600 }}>{trx.side}</td>
                        <td>{trx.amount}</td>
                        <td>{parseFloat(trx.entryPrice || 0).toLocaleString()}</td>
                        <td style={{ 
                          color: calculatePnLResult(trx).isPositive ? '#00b69b' : '#f93c65',
                          fontWeight: 700 
                        }}>
                          {calculatePnLResult(trx).value}
                        </td>
                        <td>
                          <span style={{
                            background: '#f1f5f9',
                            color: '#64748b',
                            padding: '4px 10px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 600
                          }}>Closed</span>
                        </td>
                      </tr>
                    ))}
                    {(dashStats.recentTrades || []).filter(t => t.status === 'Closed').length === 0 && (
                      <tr>
                        <td colSpan="6" style={{ textAlign: 'center', padding: '30px', color: '#64748b' }}>No closed trades</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          {/* CONVERT MODAL */}
          {showConvertModal && (
            <div className="premium-modal-overlay" onClick={() => setShowConvertModal(false)}>
              <div className="premium-modal-content convert-modal" onClick={e => e.stopPropagation()}>
                <div className="modal-header">
                  <h3 className="modal-title">Convert Assets</h3>
                  <button className="modal-close-btn" onClick={() => setShowConvertModal(false)}>
                    <X size={20} />
                  </button>
                </div>
                
                <div className="modal-body">
                  <div className="convert-input-group">
                    <label>From</label>
                    <div className="convert-input-wrapper">
                      <input 
                        type="number" 
                        placeholder="0.00" 
                        value={convertForm.amount}
                        onChange={(e) => setConvertForm(prev => ({ ...prev, amount: e.target.value }))}
                      />
                      <div className="currency-selector disabled">
                        USD
                      </div>
                    </div>
                    <div style={{ fontSize: '0.7rem', color: '#64748b', marginTop: '4px' }}>
                      Available: {formatCurrency(parseCurrency(dashStats.accountBalance))}
                    </div>
                  </div>

                  <div className="convert-divider">
                    <div className="divider-line"></div>
                    <div className="swap-icon-circle">
                      <RefreshCw size={18} />
                    </div>
                    <div className="divider-line"></div>
                  </div>

                  <div className="convert-input-group">
                    <label>To</label>
                    <div className="convert-input-wrapper">
                      <input 
                        type="text" 
                        readOnly 
                        value={convertForm.amount ? (parseFloat(convertForm.amount) / (convertForm.to === 'USD' ? 1 : (convertForm.to === 'BTC' ? btcPrice : livePrices[`${convertForm.to}/USD`] || 3000))).toFixed(8) : '0.00000000'}
                      />
                      <select 
                        className="currency-selector"
                        value={convertForm.to}
                        onChange={(e) => setConvertForm(prev => ({ ...prev, to: e.target.value }))}
                      >
                        <option value="BTC">BTC</option>
                        <option value="ETH">ETH</option>
                        <option value="SOL">SOL</option>
                        <option value="BNB">BNB</option>
                      </select>
                    </div>
                  </div>

                  <div className="conversion-rate-box">
                    <span>Rate: 1 {convertForm.to} ≈ {formatCurrency(convertForm.to === 'BTC' ? btcPrice : livePrices[`${convertForm.to}/USD`] || 3000)}</span>
                  </div>

                  <button 
                    className="modal-action-btn primary"
                    onClick={async () => {
                      const amountNum = parseFloat(convertForm.amount);
                      const availableUSD = parseCurrency(dashStats.accountBalance);
                      
                      if (!amountNum || amountNum <= 0) {
                        if (!isAdmin) alert("Please enter a valid amount.");
                        return;
                      }

                      if (amountNum > availableUSD) {
                        if (!isAdmin) alert("Deposit in your account");
                        return;
                      }

                      const targetAmountValue = (amountNum / (convertForm.to === 'BTC' ? btcPrice : livePrices[`${convertForm.to}/USD`] || 3000)).toFixed(8);

                      try {
                        const res = await fetch('http://localhost:5000/api/user/convert', {
                          method: 'POST',
                          headers: { 
                            'Content-Type': 'application/json',
                            'Authorization': `Bearer ${sessionStorage.getItem('token')}`
                          },
                          body: JSON.stringify({ 
                            userId: user?.id, 
                            from: 'USD', 
                            to: convertForm.to, 
                            amount: amountNum,
                            targetAmount: targetAmountValue
                          })
                        });

                        const data = await res.json();
                        if (res.ok) {
                          if (!isAdmin) alert(`Successfully converted ${formatCurrency(amountNum)} to ${targetAmountValue} ${convertForm.to}!`);
                          setDashStats(prev => ({
                            ...prev,
                            accountBalance: data.accountBalance,
                            balances: data.balances
                          }));
                          setShowConvertModal(false);
                          setConvertForm(prev => ({ ...prev, amount: '' }));
                        } else {
                          if (!isAdmin) alert(data.message || 'Conversion failed.');
                        }
                      } catch (err) {
                        if (!isAdmin) alert('Error during conversion. Please try again.');
                      }
                    }}
                  >
                    Confirm Conversion
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      );
    }

    // MAP USER'S EXISTING TABS SO THEY STILL WORK
    return (
      <div className="user-legacy-content">
        {activeTab === 'Finance' && <Transactions stats={dashStats} />}
        {activeTab === 'Deposit' && <Deposit stats={{ ...dashStats, refresh: fetchData }} />}
        {activeTab === 'Withdrawal' && <Withdrawal stats={{ ...dashStats, liveEthPrice: livePrices['ETH/USD'] }} />}
        {activeTab === 'Help & Support' && <Service />}
        {activeTab === 'Setting' && <SettingsSection />}


        {activeTab === 'Bots' && <TradingBots stats={dashStats} fetchData={fetchData} />}
        {activeTab === 'Packages' && (
          <Packages 
            user={user} 
            stats={dashStats} 
            setActiveTab={setActiveTab} 
            fetchData={fetchData} 
          />
        )}
        {activeTab === 'Referrals' && <Referrals />}
        {activeTab === 'Market' && (
          <Market 
            livePrices={livePrices}
            onSelectPair={(pair) => { 
              setActiveTab('Dashboard'); 
              setTradeForm(prev => ({ ...prev, pair })); 
              setSearchQuery(pair);
              setAssetSearch(pair);
            }} 
          />
        )}
      </div>
    );
  };

  return (
    <div className={`new-dash-container ${isSidebarOpen ? 'sidebar-open' : ''}`}>
      <div className="new-dash-wrapper">

        {/* MOBILE OVERLAY */}
        {isSidebarOpen && (
          <div className="sidebar-mobile-overlay" onClick={() => setIsSidebarOpen(false)}></div>
        )}

        {/* SIDEBAR */}
        <aside className={`new-sidebar ${isSidebarOpen ? 'open' : ''}`}>
          <div className="new-sidebar-brand">
            <img src={logo} alt="BEX Broker" className="sidebar-logo" />
          </div>
          <nav className="new-nav">
            <div className={`new-nav-item ${activeTab === 'Dashboard' ? 'active' : ''}`} onClick={() => { setActiveTab('Dashboard'); setIsSidebarOpen(false); }}>
              <LayoutDashboard size={18} /> Trade Dashboard
            </div>
            
            <div className={`new-nav-item ${activeTab === 'Market' ? 'active' : ''}`} onClick={() => { setActiveTab('Market'); setIsSidebarOpen(false); }}>
              <BarChart3 size={18} /> Market
            </div>

            <div className={`new-nav-item ${activeTab === 'Deposit' ? 'active' : ''}`} onClick={() => { setActiveTab('Deposit'); setIsSidebarOpen(false); }}>
              <ArrowDownCircle size={18} /> Deposit Funds
            </div>

            <div className={`new-nav-item ${activeTab === 'Withdrawal' ? 'active' : ''}`} onClick={() => { setActiveTab('Withdrawal'); setIsSidebarOpen(false); }}>
              <ArrowUpCircle size={18} /> Withdrawal
            </div>

            <div className={`new-nav-item ${activeTab === 'Finance' ? 'active' : ''}`} onClick={() => { setActiveTab('Finance'); setIsSidebarOpen(false); }}>
              <FileText size={18} /> Transactions
            </div>

            <div className={`new-nav-item ${activeTab === 'Packages' ? 'active' : ''}`} onClick={() => { setActiveTab('Packages'); setIsSidebarOpen(false); }}>
              <Package size={18} /> Investment Packages
            </div>

            <div className={`new-nav-item ${activeTab === 'Bots' ? 'active' : ''}`} onClick={() => { setActiveTab('Bots'); setIsSidebarOpen(false); }}>
              <Cpu size={18} /> AI Bots Trading
            </div>

            <div className={`new-nav-item ${activeTab === 'Referrals' ? 'active' : ''}`} onClick={() => { setActiveTab('Referrals'); setIsSidebarOpen(false); }}>
              <Users size={18} /> Affiliates & Referrals
            </div>







            <hr style={{ borderColor: 'rgba(255,255,255,0.1)', margin: '15px 0' }} />

            <div className={`new-nav-item ${activeTab === 'Help & Support' ? 'active' : ''}`} onClick={() => { setActiveTab('Help & Support'); setIsSidebarOpen(false); }}>
              <HelpCircle size={18} /> Help & Support
            </div>

            <div className={`new-nav-item ${activeTab === 'Setting' ? 'active' : ''}`} onClick={() => { setActiveTab('Setting'); setIsSidebarOpen(false); }}>
              <Settings size={18} /> Setting
            </div>

            <div className="new-nav-item logout-nav-item" onClick={handleLogout} style={{ color: '#ff708a' }}>
              <LogOut size={18} /> Logout Session
            </div>

          </nav>

        </aside>

        {/* MAIN VIEWPORT */}
        <main className="new-viewport">



          {/* GREETING BANNER — sits above the sticky toolbar */}
          <div className="greeting-banner">
            <div className="greeting-info">
              <span className="greeting-icon">{greeting.icon}</span>
              <span className="greeting-text">
                {greeting.label}, <span className="greeting-name">{firstName}</span>
              </span>
            </div>
            <button className="mobile-menu-toggle" onClick={() => setIsSidebarOpen(!isSidebarOpen)}>
              {isSidebarOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>

          <header className="premium-header">
            <div className="premium-header-center">
              <div className="modern-search-container">
                <Search size={16} className="m-search-icon" />
                <input
                  type="text"
                  placeholder="search asset"
                  value={tempSearch}
                  onFocus={() => setShowSuggestions(true)}
                  onChange={(e) => {
                    setTempSearch(e.target.value);
                    setShowSuggestions(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      setSearchQuery(tempSearch);
                      setShowSuggestions(false);
                    }
                  }}
                />
                <div className="search-shortcut">⌘K</div>
                {showSuggestions && tempSearch.length > 0 && (
                  <div className="search-suggestions-v2">
                    {SUGGESTIONS.filter(s => s.toLowerCase().includes(tempSearch.toLowerCase())).map(s => (
                      <div
                        key={s}
                        className="suggestion-item-v2"
                        onClick={() => {
                          setTempSearch(s);
                          setSearchQuery(s);
                          handleTradeChange('pair', s);
                          setShowSuggestions(false);
                        }}
                      >
                        <div className="s-icon"><BarChart3 size={14} /></div>
                        <div className="s-info">
                          <span className="s-name">{s}</span>
                          <span className="s-desc">Trade Asset</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="premium-header-right">
              <div className="portfolio-minimal-card" onClick={() => setShowBalance(!showBalance)}>
                <div className="p-mini-label">Total Portfolio</div>
                <div className="p-mini-value">
                  {showBalance ? formatCurrency(calculateTotalPortfolioValue()) : '••••••••'}
                </div>
                <div className="p-mini-toggle">
                  {showBalance ? <Eye size={14} /> : <EyeOff size={14} />}
                </div>
              </div>

              <div className="header-action-group">
                <button className="glass-icon-btn" onClick={toggleTheme}>
                  {isDark ? <Sun size={18} /> : <Moon size={18} />}
                </button>
                <div className="glass-icon-btn notification-wrapper">
                  <Bell size={18} />
                  <span className="n-badge"></span>
                </div>
              </div>

              <div className="user-profile-v2">
                <div className="u-avatar-wrapper">
                  <img src={dashStats.profilePicture || `https://ui-avatars.com/api/?name=${encodeURIComponent(dashStats.fullName || user?.name || "User")}&background=00b69b&color=fff`} alt="Avatar" />
                  <div className="u-online-indicator"></div>
                </div>
                <div className="u-info">
                  <span className="u-name">{dashStats.fullName || user?.name || "User"}</span>
                  <span className="u-role">{isAdmin ? 'Member' : (dashStats.role || 'Member')}</span>
                </div>
              </div>
            </div>
          </header>

          {/* SCROLLABLE INNER CONTENT */}
          {renderContent()}

        </main>
      </div>
    </div>
  );
};

export default Dashboard;
