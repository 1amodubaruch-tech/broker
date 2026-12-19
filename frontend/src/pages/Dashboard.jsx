
import React, { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Wallet, ShoppingCart, Package,
  BarChart3, FileText, HelpCircle, Settings,
  LogOut, Search, Bell, TrendingUp, TrendingDown,
  Cpu, CheckCheck, BellOff, Shield, ShieldAlert,
  Moon, Sun, Sunrise, Sunset, Eye, EyeOff, Zap, Clock, ArrowUpCircle, ArrowDownCircle, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, RefreshCw, X, Users, Menu,
  Sparkles, Gift, ArrowRight, Trash2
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
import P2PWithdrawal from './p2p withdrawal.jsx';

import { TRADE_ASSETS } from '../data/assets.js';
import { useTheme } from '../context/ThemeContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import logo from '../assets/logo.png';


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

// ─── Trades History Table Component ──────────────────────────────────────────
const TradesHistoryTable = ({
  activeTradeTab, setActiveTradeTab,
  dashStats, livePrices, btcPrice,
  calculatePnLResult, setSearchQuery,
  handleTradeChange, handleCloseTrade
}) => {
  const scrollRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const checkScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 8);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 8);
  };

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    checkScroll();
    el.addEventListener('scroll', checkScroll);
    const ro = new ResizeObserver(checkScroll);
    ro.observe(el);
    return () => { el.removeEventListener('scroll', checkScroll); ro.disconnect(); };
  }, [activeTradeTab, dashStats.recentTrades]);

  const scrollBy = (dir) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 220, behavior: 'smooth' });
  };

  return (
    <div className="new-table-card trade-tabs-card">
      <div className="new-table-header">
        <div className="trade-tabs">
          <button
            className={`trade-tab-btn ${activeTradeTab === 'Open' ? 'active' : ''}`}
            onClick={() => setActiveTradeTab('Open')}
          >Open Trades</button>
          <button
            className={`trade-tab-btn ${activeTradeTab === 'Closed' ? 'active' : ''}`}
            onClick={() => setActiveTradeTab('Closed')}
          >Closed Trades</button>
          <button
            className={`trade-tab-btn ${activeTradeTab === 'All' ? 'active' : ''}`}
            onClick={() => setActiveTradeTab('All')}
          >All Trades</button>
        </div>
      </div>

      {/* Scroll wrapper with fade shadows + nav buttons */}
      <div className="trades-scroll-outer">
        {canScrollLeft && (
          <button className="trades-scroll-btn trades-scroll-btn--left" onClick={() => scrollBy(-1)} aria-label="Scroll left">
            <ChevronLeft size={18} />
          </button>
        )}

        <div
          className="trades-scroll-container"
          ref={scrollRef}
        >
          {activeTradeTab === 'Open' ? (
            <table className="new-data-table">
              <thead>
                <tr>
                  <th>Pair</th><th>Side</th><th>Amount</th>
                  <th>Entry Price</th><th>Current</th><th>P/L</th><th>Action</th>
                </tr>
              </thead>
              <tbody>
                {(dashStats.recentTrades || []).filter(t => t.status !== 'Closed').map((trx, i) => (
                  <tr key={i} onClick={() => { setSearchQuery(trx.pair); handleTradeChange('pair', trx.pair); }} style={{ cursor: 'pointer' }}>
                    <td><strong>{trx.pair}</strong></td>
                    <td style={{ color: trx.side === 'BUY' ? '#00b69b' : '#f93c65', fontWeight: 600 }}>{trx.side}</td>
                    <td>{trx.amount}</td>
                    <td>{parseFloat(trx.entryPrice || 0).toLocaleString()}</td>
                    <td>{(livePrices[trx.pair] || btcPrice).toLocaleString()}</td>
                    <td style={{ color: calculatePnLResult(trx).isPositive ? '#00b69b' : '#f93c65', fontWeight: 700 }}>
                      <div className="live-pl-pulse" key={livePrices[trx.pair]}>{calculatePnLResult(trx).value}</div>
                    </td>
                    <td>
                      <button className="stop-trade-btn" onClick={(e) => { e.stopPropagation(); handleCloseTrade(trx.id); }}>Stop</button>
                    </td>
                  </tr>
                ))}
                {(dashStats.recentTrades || []).filter(t => t.status !== 'Closed').length === 0 && (
                  <tr><td colSpan="7" className="trades-empty-cell">No open trades</td></tr>
                )}
              </tbody>
            </table>
          ) : activeTradeTab === 'Closed' ? (
            <table className="new-data-table">
              <thead>
                <tr>
                  <th>Pair</th><th>Side</th><th>Amount</th>
                  <th>Entry Price</th><th>P/L</th><th>Status</th>
                </tr>
              </thead>
              <tbody>
                {(dashStats.recentTrades || []).filter(t => t.status === 'Closed').map((trx, i) => (
                  <tr key={i} onClick={() => { setSearchQuery(trx.pair); handleTradeChange('pair', trx.pair); }} style={{ cursor: 'pointer' }}>
                    <td><strong>{trx.pair}</strong></td>
                    <td style={{ color: trx.side === 'BUY' ? '#00b69b' : '#f93c65', fontWeight: 600 }}>{trx.side}</td>
                    <td>{trx.amount}</td>
                    <td>{parseFloat(trx.entryPrice || 0).toLocaleString()}</td>
                    <td style={{ color: calculatePnLResult(trx).isPositive ? '#00b69b' : '#f93c65', fontWeight: 700 }}>
                      {calculatePnLResult(trx).value}
                    </td>
                    <td>
                      <span className="trade-closed-badge">Closed</span>
                    </td>
                  </tr>
                ))}
                {(dashStats.recentTrades || []).filter(t => t.status === 'Closed').length === 0 && (
                  <tr><td colSpan="6" className="trades-empty-cell">No closed trades</td></tr>
                )}
              </tbody>
            </table>
          ) : (
            <table className="new-data-table">
              <thead>
                <tr>
                  <th>Pair</th><th>Side</th><th>Amount</th>
                  <th>Entry Price</th><th>P/L</th><th>Status / Action</th>
                </tr>
              </thead>
              <tbody>
                {(dashStats.recentTrades || []).map((trx, i) => (
                  <tr key={i} onClick={() => { setSearchQuery(trx.pair); handleTradeChange('pair', trx.pair); }} style={{ cursor: 'pointer' }}>
                    <td><strong>{trx.pair}</strong></td>
                    <td style={{ color: trx.side === 'BUY' ? '#00b69b' : '#f93c65', fontWeight: 600 }}>{trx.side}</td>
                    <td>{trx.amount}</td>
                    <td>{parseFloat(trx.entryPrice || 0).toLocaleString()}</td>
                    <td style={{ color: calculatePnLResult(trx).isPositive ? '#00b69b' : '#f93c65', fontWeight: 700 }}>
                      {trx.status !== 'Closed' ? (
                        <div className="live-pl-pulse" key={livePrices[trx.pair]}>{calculatePnLResult(trx).value}</div>
                      ) : calculatePnLResult(trx).value}
                    </td>
                    <td>
                      {trx.status !== 'Closed' ? (
                        <button className="stop-trade-btn" onClick={(e) => { e.stopPropagation(); handleCloseTrade(trx.id); }}>Stop</button>
                      ) : (
                        <span className="trade-closed-badge">Closed</span>
                      )}
                    </td>
                  </tr>
                ))}
                {(dashStats.recentTrades || []).length === 0 && (
                  <tr><td colSpan="6" className="trades-empty-cell">No trades found</td></tr>
                )}
              </tbody>
            </table>
          )}
        </div>

        {canScrollRight && (
          <button className="trades-scroll-btn trades-scroll-btn--right" onClick={() => scrollBy(1)} aria-label="Scroll right">
            <ChevronRight size={18} />
          </button>
        )}
      </div>

      {/* Bottom scroll track bar — always visible on mobile/tablet */}
      {(canScrollLeft || canScrollRight) && (
        <div className="trades-scroll-hint">
          <span className="trades-scroll-hint-label">
            <ChevronLeft size={13} style={{ opacity: canScrollLeft ? 1 : 0.3 }} />
            Scroll to view all columns
            <ChevronRight size={13} style={{ opacity: canScrollRight ? 1 : 0.3 }} />
          </span>
        </div>
      )}
    </div>
  );
};

const Dashboard = ({ setAuth }) => {
  const navigate = useNavigate();
  const { notify } = useToast();
  const [user, setUser] = useState(() => {
    try {
      const loggedInUserString = sessionStorage.getItem('user');
      return loggedInUserString ? JSON.parse(loggedInUserString) : null;
    } catch {
      return null;
    }
  });
  const [activeTab, setActiveTab] = useState('Dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [activeTradeTab, setActiveTradeTab] = useState('Open');
  const [cardCurrency, setCardCurrency] = useState('USD');
  const [searchQuery, setSearchQuery] = useState('');
  const [tempSearch, setTempSearch] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const { theme, setTheme } = useTheme();
  // Derive isDark and toggleTheme from the theme context
  const isDark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const toggleTheme = () => setTheme(isDark ? 'light' : 'dark');
  const [checkingMaintenance, setCheckingMaintenance] = useState(false);
  const [maintenanceNoticeFeedback, setMaintenanceNoticeFeedback] = useState(null);
  const [dashStats, setDashStats] = useState(() => {
    let loggedInUser = null;
    try {
      const loggedInUserString = sessionStorage.getItem('user') || localStorage.getItem('user');
      if (loggedInUserString) {
        loggedInUser = JSON.parse(loggedInUserString);
        const userId = loggedInUser.id || loggedInUser._id;
        const cached = sessionStorage.getItem(`dashStats_${userId}`) || localStorage.getItem(`dashStats_${userId}`);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (loggedInUser.isVerified) {
            parsed.isVerified = true;
          }
          return parsed;
        }
      }
    } catch (e) {
      console.error('Error reading cached dashboard stats:', e);
    }
    return {
      fullName: loggedInUser?.fullName || loggedInUser?.name || '',
      role: loggedInUser?.role || 'user',
      isVerified: Boolean(loggedInUser?.isVerified),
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

  // Authoritative verification check across state and session storage
  const isAccountVerified = Boolean(
    dashStats?.isVerified === true ||
    user?.isVerified === true ||
    (() => {
      try {
        const u = JSON.parse(sessionStorage.getItem('user') || '{}');
        return u?.isVerified === true;
      } catch {
        return false;
      }
    })()
  );

  // Sign-Up / Admin Profit Bonus State & Logic
  const [bonusDismissed, setBonusDismissed] = useState(false);
  // Only show bonus when admin explicitly set bonusNotification.active = true
  const bonusActive = dashStats.bonusNotification?.active === true;
  const bonusAmount = dashStats.bonusNotification?.amount || '$0.00';
  const resolvedBonusNote = useMemo(() => {
    const directNote = (dashStats.bonusNotification?.note || '').trim();
    if (directNote) return directNote;

    const activeAmt = parseCurrency(dashStats.bonusNotification?.amount);
    const activeTime = dashStats.bonusNotification?.creditedAt
      ? new Date(dashStats.bonusNotification.creditedAt).getTime()
      : null;

    if (Array.isArray(dashStats.recentBonuses) && dashStats.recentBonuses.length > 0) {
      // Find matching recent bonus transaction (same amount, closest in time)
      const match = dashStats.recentBonuses.find(b => {
        const bAmt = parseCurrency(b.amount);
        if (activeAmt > 0 && Math.abs(bAmt - activeAmt) > 0.01) return false;
        if (activeTime && b.createdAt) {
          const diffMs = Math.abs(new Date(b.createdAt).getTime() - activeTime);
          return diffMs < 10 * 60 * 1000; // within 10 minutes
        }
        return true;
      }) || dashStats.recentBonuses[0];

      if (match?.note && match.note.trim()) return match.note.trim();
      if (match?.description && match.description.includes('—')) {
        const extracted = match.description.split('—').slice(1).join('—').trim();
        if (extracted) return extracted;
      }
    }

    return '';
  }, [dashStats.bonusNotification?.note, dashStats.bonusNotification?.amount, dashStats.bonusNotification?.creditedAt, dashStats.recentBonuses]);
  const bonusStorageKey = `dismissed_bonus_${user?.id || user?._id || 'user'}_${dashStats.bonusNotification?.creditedAt || dashStats.bonusNotification?.amount || '0'}`;
  const isBonusDismissedInSession = typeof window !== 'undefined' && sessionStorage.getItem(bonusStorageKey) === '1';

  // The bonus only shows in Transactions tab now — this state is used to dismiss it from backend
  const showBonusBanner = false; // Disabled from Dashboard — shown in Transactions instead

  const handleDismissBonus = async () => {
    setBonusDismissed(true);
    try {
      sessionStorage.setItem(bonusStorageKey, '1');
      setDashStats(prev => ({
        ...prev,
        bonusNotification: { ...(prev.bonusNotification || {}), active: false }
      }));
      const token = sessionStorage.getItem('token');
      if (token) {
        fetch(`${API_BASE_URL}/api/user/dismiss-bonus`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}` }
        }).catch(() => {});
      }
    } catch (e) {}
  };

  // ── Global Bonus Popup State ──
  const BONUS_POPUP_DURATION = 5; // seconds
  const [showGlobalBonusPopup, setShowGlobalBonusPopup] = useState(false);
  const [bonusCountdown, setBonusCountdown] = useState(BONUS_POPUP_DURATION);
  const bonusTimerRef = useRef(null);

  // Show popup when bonus becomes active
  useEffect(() => {
    if (bonusActive && !isBonusDismissedInSession && !bonusDismissed) {
      setShowGlobalBonusPopup(true);
      setBonusCountdown(BONUS_POPUP_DURATION);
    }
  }, [bonusActive, isBonusDismissedInSession, bonusDismissed]);

  // Countdown timer
  useEffect(() => {
    if (!showGlobalBonusPopup) return;
    if (bonusCountdown <= 0) {
      handleDismissBonus();
      setShowGlobalBonusPopup(false);
      return;
    }
    bonusTimerRef.current = setTimeout(() => setBonusCountdown(prev => prev - 1), 1000);
    return () => clearTimeout(bonusTimerRef.current);
  }, [showGlobalBonusPopup, bonusCountdown]);

  const handleCloseBonusPopup = () => {
    setShowGlobalBonusPopup(false);
    clearTimeout(bonusTimerRef.current);
    handleDismissBonus();
  };

  const [showBalance, setShowBalance] = useState(true);
  const [showConvertModal, setShowConvertModal] = useState(false);
  const [displayCurrency, setDisplayCurrency] = useState('USD');
  const [convertForm, setConvertForm] = useState({ from: 'USD', to: 'BTC', amount: '' });
  const [btcPrice, setBtcPrice] = useState(() => {
    try {
      const cached = localStorage.getItem('lastBtcPrice');
      return cached ? parseFloat(cached) : 65000;
    } catch {
      return 65000;
    }
  });
  const [livePrices, setLivePrices] = useState(() => {
    try {
      const cached = localStorage.getItem('lastLivePrices');
      return cached ? JSON.parse(cached) : { 'BTC/USD': 65000 };
    } catch {
      return { 'BTC/USD': 65000 };
    }
  });

  const isAdmin = dashStats.role === 'admin';

  // Real-time synchronization when user updates profile details or avatar in Settings
  useEffect(() => {
    const handleProfileUpdate = (e) => {
      const updated = e.detail;
      if (updated) {
        setUser(prev => ({ ...(prev || {}), ...updated }));
        setDashStats(prev => ({
          ...(prev || {}),
          fullName: updated.fullName || prev?.fullName,
          profilePicture: updated.profilePicture !== undefined ? updated.profilePicture : prev?.profilePicture,
          country: updated.country || prev?.country,
          timezone: updated.timezone || prev?.timezone
        }));
      }
    };
    window.addEventListener('userProfileUpdated', handleProfileUpdate);
    return () => window.removeEventListener('userProfileUpdated', handleProfileUpdate);
  }, []);

  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState([]);

  // Helper to get active user ID
  const getActiveUserId = useCallback(() => {
    if (user?.id || user?._id) return user.id || user._id;
    try {
      const stored = JSON.parse(sessionStorage.getItem('user') || '{}');
      return stored.id || stored._id || 'user';
    } catch {
      return 'user';
    }
  }, [user]);

  // Load persistently read notification IDs for this user
  const [readNotifIds, setReadNotifIds] = useState(() => {
    try {
      const uId = JSON.parse(sessionStorage.getItem('user') || '{}').id || 'user';
      const stored = localStorage.getItem(`readNotifIds_${uId}`) || sessionStorage.getItem('readNotifIds');
      return stored ? new Set(JSON.parse(stored)) : new Set();
    } catch (e) {
      return new Set();
    }
  });

  // Persistently deleted notification IDs — notifications stay until user explicitly removes them
  const [deletedNotifIds, setDeletedNotifIds] = useState(() => {
    try {
      const uId = JSON.parse(sessionStorage.getItem('user') || '{}').id || 'user';
      const stored = localStorage.getItem(`deletedNotifIds_${uId}`);
      return stored ? new Set(JSON.parse(stored)) : new Set();
    } catch (e) {
      return new Set();
    }
  });

  const [bellCoords, setBellCoords] = useState({ top: 70, right: 16 });
  const notifWrapperRef = useRef(null);
  const nDropBodyRef = useRef(null);
  const [nCanScrollUp, setNCanScrollUp] = useState(false);
  const [nCanScrollDown, setNCanScrollDown] = useState(false);

  // Filter unread notifications deterministically (exclude deleted ones from badge count)
  const unreadNotifications = useMemo(() => {
    if (!notifications || notifications.length === 0) return [];
    return notifications.filter(n => !readNotifIds.has(n.id) && !deletedNotifIds.has(n.id));
  }, [notifications, readNotifIds, deletedNotifIds]);

  // Red beeping/badge indicator: TRUE only when there are unread notifications
  const hasUnread = unreadNotifications.length > 0;

  // Bell ring/shake state (animates once only when a brand new notification arrives)
  const [isBellRinging, setIsBellRinging] = useState(false);
  const prevUnreadCountRef = useRef(0);

  // Calculate bell coords for top-level portal positioning on desktop
  const updateBellCoords = useCallback(() => {
    if (notifWrapperRef.current) {
      const rect = notifWrapperRef.current.getBoundingClientRect();
      setBellCoords({
        top: Math.max(rect.bottom + 8, 64),
        right: Math.max(window.innerWidth - rect.right, 12),
      });
    }
  }, []);

  // Mark all notifications as read & save persistently
  const markAllNotificationsRead = useCallback(() => {
    const uId = getActiveUserId();
    const now = Date.now();
    try {
      localStorage.setItem(`lastNotifViewTime_${uId}`, String(now));
    } catch (e) {}

    setReadNotifIds(prev => {
      const updated = new Set(prev);
      if (notifications && notifications.length > 0) {
        notifications.forEach(n => updated.add(n.id));
      }
      try {
        localStorage.setItem(`readNotifIds_${uId}`, JSON.stringify(Array.from(updated)));
        sessionStorage.setItem('readNotifIds', JSON.stringify(Array.from(updated)));
      } catch (e) {}
      return updated;
    });
  }, [notifications, getActiveUserId]);

  // Mark a single notification as read
  const markSingleNotificationRead = useCallback((id) => {
    const uId = getActiveUserId();
    setReadNotifIds(prev => {
      if (prev.has(id)) return prev;
      const updated = new Set(prev).add(id);
      try {
        localStorage.setItem(`readNotifIds_${uId}`, JSON.stringify(Array.from(updated)));
        sessionStorage.setItem('readNotifIds', JSON.stringify(Array.from(updated)));
      } catch (e) {}
      return updated;
    });
  }, [getActiveUserId]);

  // Delete a single notification permanently (persisted in localStorage)
  const deleteNotification = useCallback((id, e) => {
    if (e) e.stopPropagation();
    const uId = getActiveUserId();
    setDeletedNotifIds(prev => {
      const updated = new Set(prev).add(id);
      try {
        localStorage.setItem(`deletedNotifIds_${uId}`, JSON.stringify(Array.from(updated)));
      } catch (err) {}
      return updated;
    });
    // Also mark as read when deleting
    markSingleNotificationRead(id);
  }, [getActiveUserId, markSingleNotificationRead]);

  // When dropdown is toggled open/closed: only mark as read visually, don't auto-delete
  const handleToggleNotifications = useCallback(() => {
    const nextState = !showNotifications;
    // Mark all as read (dismiss badge) but keep notifications visible until user deletes
    if (nextState) {
      markAllNotificationsRead();
      updateBellCoords();
    }
    setShowNotifications(nextState);
  }, [showNotifications, markAllNotificationsRead, updateBellCoords]);

  // Keep bell coords updated on scroll/resize when open
  useEffect(() => {
    if (!showNotifications) return;
    updateBellCoords();
    const handleRecalc = () => updateBellCoords();
    window.addEventListener('resize', handleRecalc);
    window.addEventListener('scroll', handleRecalc, true);
    return () => {
      window.removeEventListener('resize', handleRecalc);
      window.removeEventListener('scroll', handleRecalc, true);
    };
  }, [showNotifications, updateBellCoords]);

  // Close dropdown on click outside
  useEffect(() => {
    if (!showNotifications) return;
    const handleClickOutside = (e) => {
      const dropEl = document.querySelector('.notifications-dropdown');
      if (
        notifWrapperRef.current && 
        !notifWrapperRef.current.contains(e.target) &&
        dropEl && 
        !dropEl.contains(e.target)
      ) {
        setShowNotifications(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [showNotifications]);

  // If dropdown is open and new notifications arrive, mark them as read (badge dismissed) but keep them visible
  useEffect(() => {
    if (showNotifications && notifications.length > 0) {
      const anyUnread = notifications.some(n => !readNotifIds.has(n.id) && !deletedNotifIds.has(n.id));
      if (anyUnread) {
        markAllNotificationsRead();
      }
    }
  }, [showNotifications, notifications, readNotifIds, deletedNotifIds, markAllNotificationsRead]);

  // Bell ring animation: fires only when a brand new unread notification arrives
  useEffect(() => {
    const count = unreadNotifications.length;
    if (count > prevUnreadCountRef.current && !showNotifications && prevUnreadCountRef.current !== 0) {
      setIsBellRinging(true);
      const timer = setTimeout(() => setIsBellRinging(false), 800);
      return () => clearTimeout(timer);
    }
    prevUnreadCountRef.current = count;
  }, [unreadNotifications.length, showNotifications]);

  // Consolidate notification sources into deterministic, stable IDs
  useEffect(() => {
    const newNotifs = [];
    const uId = getActiveUserId();

    // 1. Trading & Profit Bonus Notifications (strictly ONE notification per bonus event)
    const bonusActiveAmt = parseCurrency(dashStats.bonusNotification?.amount);
    const bonusActiveTime = dashStats.bonusNotification?.creditedAt
      ? new Date(dashStats.bonusNotification.creditedAt).getTime()
      : null;

    const recentBonusList = Array.isArray(dashStats.recentBonuses) ? dashStats.recentBonuses : [];
    const seenBonusKeys = new Set();

    // Check if the current bonusNotification already corresponds to a recentBonuses transaction
    const bonusAlreadyInHistory = Boolean(
      bonusActiveAmt > 0 && recentBonusList.some(b => {
        const bAmt = parseCurrency(b.amount);
        if (Math.abs(bAmt - bonusActiveAmt) > 0.01) return false;
        if (bonusActiveTime && b.createdAt) {
          return Math.abs(new Date(b.createdAt).getTime() - bonusActiveTime) < 10 * 60 * 1000;
        }
        return true;
      })
    );

    if (dashStats.bonusNotification?.amount && dashStats.bonusNotification.amount !== '$0.00' && !bonusAlreadyInHistory) {
      const bonusNote = resolvedBonusNote;
      const key = `bonus-${bonusActiveAmt.toFixed(2)}-${bonusNote.toLowerCase()}`;
      seenBonusKeys.add(key);
      newNotifs.push({
        id: `bonus-${dashStats.bonusNotification.amount}-${dashStats.bonusNotification.creditedAt || 'latest'}`,
        type: 'bonus',
        title: 'Trading Bonus Credited',
        message: bonusNote
          ? `Trading bonus of ${dashStats.bonusNotification.amount} awarded — ${bonusNote}`
          : `Trading bonus of ${dashStats.bonusNotification.amount} awarded. Put it to work with an investment plan!`,
        time: dashStats.bonusNotification.creditedAt ? new Date(dashStats.bonusNotification.creditedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'Recently',
        actionTab: 'Packages'
      });
    }

    recentBonusList.forEach(b => {
      const bAmt = parseCurrency(b.amount);
      const bNote = (b.note || (b.description?.includes('—') ? b.description.split('—').slice(1).join('—') : '')).trim();
      const bDate = b.createdAt ? new Date(b.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'Recent';
      const dedupeKey = `bonus-${bAmt.toFixed(2)}-${bNote.toLowerCase()}-${bDate}`;
      if (seenBonusKeys.has(dedupeKey)) return;
      seenBonusKeys.add(dedupeKey);

      newNotifs.push({
        id: `bonus-trx-${b.id}`,
        type: 'bonus',
        title: 'Trading Bonus Credited',
        message: bNote
          ? `Trading bonus of ${b.amount} awarded — ${bNote}`
          : `${b.description || 'Bonus reward credited'}: ${b.amount}. Click to invest and compound daily returns!`,
        time: bDate,
        actionTab: 'Packages'
      });
    });

    // 2. Recent trades (stable IDs without random Date.now())
    if (dashStats.recentTrades && Array.isArray(dashStats.recentTrades) && dashStats.recentTrades.length > 0) {
      dashStats.recentTrades.slice(0, 5).forEach((t, i) => {
        const tradeIdentifier = t.id || t._id || `${t.pair || 'trade'}-${t.amount || ''}-${t.date || t.time || ''}-${i}`;
        newNotifs.push({
          id: `trade-${tradeIdentifier}`,
          type: 'trade',
          title: `Trade ${t.status || 'Executed'}`,
          message: `${(t.side || 'BUY').toUpperCase()} ${t.amount || ''} ${t.pair || ''}`,
          time: t.time || t.date || 'Recent',
        });
      });
    }

    // 3. Deposits (single consolidated notification — never duplicate totalSales & totalDepositedUSD)
    if (dashStats.totalSales && dashStats.totalSales !== '$0.00') {
      newNotifs.push({
        id: `dep-${dashStats.totalSales}`,
        type: 'deposit',
        title: 'Deposit Recorded',
        message: `Total Deposited: ${dashStats.totalSales}`,
        time: 'Confirmed',
      });
    } else if (dashStats.totalDepositedUSD && Number(dashStats.totalDepositedUSD) > 0) {
      newNotifs.push({
        id: `dep-usd-${dashStats.totalDepositedUSD}`,
        type: 'deposit',
        title: 'Deposit Recorded',
        message: `Total Deposited: $${Number(dashStats.totalDepositedUSD).toLocaleString()}`,
        time: 'Confirmed',
      });
    }

    // 4. Withdrawals (ID updates if status changes)
    if (dashStats.withdrawalStatus && dashStats.withdrawalStatus !== 'None') {
      newNotifs.push({
        id: `wd-${dashStats.withdrawalStatus}`,
        type: 'withdrawal',
        title: 'Withdrawal Update',
        message: `Status: ${dashStats.withdrawalStatus}`,
        time: 'Recent',
      });
    }

    // 5. Investment packages / active package notification
    if (Array.isArray(dashStats.packagesChanged) && dashStats.packagesChanged.length > 0) {
      dashStats.packagesChanged.slice(0, 5).forEach((p, i) => {
        newNotifs.push({
          id: `pkg-${p.id || i}-${p.name || ''}-${p.action || ''}`,
          type: 'investment',
          title: `Investment ${p.action || 'Updated'}`,
          message: `${p.name || 'Package'} — ${p.action || 'status updated'}`,
          time: p.time || 'Recent',
        });
      });
    }

    // 5b. Active investment package notification
    if (dashStats.activePackage?.name && dashStats.activePackage?.status === 'Active') {
      newNotifs.push({
        id: `active-pkg-${dashStats.activePackage.name}-${dashStats.activePackage.amount || ''}`,
        type: 'investment',
        title: 'Investment Active',
        message: `${dashStats.activePackage.name} — Est. profit: ${dashStats.activePackage.profit || 'N/A'}`,
        time: 'Running',
      });
    }

    // 6. Help & Support quick count
    if (dashStats.supportNewMessages && Number(dashStats.supportNewMessages) > 0) {
      newNotifs.push({
        id: `support-${dashStats.supportNewMessages}`,
        type: 'support',
        title: 'New Support Message',
        message: `${dashStats.supportNewMessages} unread message${Number(dashStats.supportNewMessages) > 1 ? 's' : ''}`,
        time: 'Support',
      });
    }

    // 7. Settings changes
    if (dashStats.settingsUpdatedAt) {
      newNotifs.push({
        id: `settings-${dashStats.settingsUpdatedAt}`,
        type: 'settings',
        title: 'Settings Updated',
        message: `Security settings updated at ${dashStats.settingsUpdatedAt}`,
        time: 'Security',
      });
    }

    // 8. Session login notice (shown once per login session)
    try {
      const loginFlag = sessionStorage.getItem('loginNotifShown');
      const secureMessage = sessionStorage.getItem('securityAlert');
      const userName = dashStats.fullName || (JSON.parse(sessionStorage.getItem('user') || '{}').fullName) || 'User';
      if (!loginFlag) {
        newNotifs.unshift({
          id: `login-session-${uId}`,
          type: 'login',
          title: 'Login Successful',
          message: `Signed in as ${userName}`,
          time: 'Session active',
        });
        sessionStorage.setItem('loginNotifShown', '1');
      }
      if (secureMessage) {
        const parsedAlert = JSON.parse(secureMessage);
        newNotifs.unshift({
          id: `security-alert-${parsedAlert.title || 'notice'}`,
          type: 'settings',
          title: parsedAlert.title || 'Security notice',
          message: parsedAlert.message || 'If this was not you, change your password immediately.',
          time: 'Just now',
        });
        sessionStorage.removeItem('securityAlert');
      }
    } catch (e) {}

    // Deduplicate strictly by both id AND semantic signature (type + title + message)
    const seenIds = new Set();
    const seenSignatures = new Set();
    const deduped = [];
    for (const n of newNotifs) {
      const signature = `${(n.type || '').toLowerCase()}|${(n.title || '').trim().toLowerCase()}|${(n.message || '').trim().toLowerCase()}`;
      if (!seenIds.has(n.id) && !seenSignatures.has(signature)) {
        seenIds.add(n.id);
        seenSignatures.add(signature);
        deduped.push(n);
      }
    }

    setNotifications(deduped);
  }, [dashStats, getActiveUserId, resolvedBonusNote]);

  // Notifications dropdown scrolling helpers
  const checkNotifScroll = useCallback(() => {
    const el = nDropBodyRef.current;
    if (!el) return;
    setNCanScrollUp(el.scrollTop > 8);
    setNCanScrollDown(el.scrollTop < el.scrollHeight - el.clientHeight - 8);
  }, []);

  useEffect(() => {
    if (!showNotifications) return;
    checkNotifScroll();
    const el = nDropBodyRef.current;
    if (el) el.addEventListener('scroll', checkNotifScroll);
    window.addEventListener('resize', checkNotifScroll);
    return () => {
      if (el) el.removeEventListener('scroll', checkNotifScroll);
      window.removeEventListener('resize', checkNotifScroll);
    };
  }, [showNotifications, notifications.length, checkNotifScroll]);

  const scrollNotif = (dir = 1) => {
    const el = nDropBodyRef.current;
    if (!el) return;
    el.scrollBy({ top: dir * 180, behavior: 'smooth' });
  };

  const renderNotifIcon = (type) => {
    switch (type) {
      case 'trade':
        return <TrendingUp size={15} />;
      case 'deposit':
        return <ArrowDownCircle size={15} />;
      case 'withdrawal':
        return <ArrowUpCircle size={15} />;
      case 'bonus':
        return <Gift size={15} />;
      case 'investment':
      case 'packages':
        return <Package size={15} />;
      case 'support':
        return <HelpCircle size={15} />;
      case 'settings':
        return <Settings size={15} />;
      case 'login':
        return <Shield size={15} />;
      default:
        return <Bell size={15} />;
    }
  };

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
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);

      try {
        const res = await fetch(`https://api.binance.com/api/v3/ticker/price`, {
          signal: controller.signal
        });
        clearTimeout(timeoutId);
        if (!res.ok) throw new Error('Binance API response error');
        
        const data = await res.json();
        const newPrices = { ...livePrices };
        let newBtc = btcPrice;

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
            if (asset === 'BTC') {
              newBtc = price;
              setBtcPrice(price);
            }
          }
        });

        setLivePrices(newPrices);
        try {
          localStorage.setItem('lastLivePrices', JSON.stringify(newPrices));
          localStorage.setItem('lastBtcPrice', String(newBtc));
        } catch (e) {}
      } catch (err) {
        clearTimeout(timeoutId);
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

  // Real-time today's portfolio change: compare live portfolio value vs total deposited
  const totalDeposited = dashStats.totalDepositedUSD > 0 ? dashStats.totalDepositedUSD : null;
  const currentPortfolioValue = calculateTotalPortfolioValue();
  const todayChangePercent = totalDeposited && totalDeposited > 0
    ? ((currentPortfolioValue - totalDeposited) / totalDeposited) * 100
    : null;
  const todayChangeIsPositive = todayChangePercent === null ? true : todayChangePercent >= 0;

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

  const totalDisplayProfit = parseCurrency(dashStats.profits);
  const totalDisplayLosses = grossClosedLosses + grossOpenLosses;

  const filteredAssets = TRADE_ASSETS.filter(a => 
    a.name.toLowerCase().includes(assetSearch.toLowerCase())
  );

  const fetchData = useCallback(() => {
    const loggedInUserString = sessionStorage.getItem('user') || localStorage.getItem('user');
    if (!loggedInUserString) return;
    const loggedInUser = JSON.parse(loggedInUserString);
    const userId = loggedInUser.id || loggedInUser._id;
    const token = sessionStorage.getItem('token') || localStorage.getItem('token');

    const url = userId
      ? `${API_BASE_URL}/api/dashboard-stats?userId=${userId}&t=${new Date().getTime()}`
      : `${API_BASE_URL}/api/dashboard-stats?t=${new Date().getTime()}`;

    fetch(url, {
      headers: { 'Authorization': `Bearer ${token}` }
    })
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(data => {
        const resolvedVerified = data.isVerified !== undefined ? Boolean(data.isVerified) : Boolean(loggedInUser.isVerified);
        const mergedData = { ...data, isVerified: resolvedVerified };
        setDashStats(prev => ({ ...prev, ...mergedData }));
        if (userId) {
          try {
            sessionStorage.setItem(`dashStats_${userId}`, JSON.stringify(mergedData));
            localStorage.setItem(`dashStats_${userId}`, JSON.stringify(mergedData));
          } catch (e) {}
        }

        // Seamlessly update global deposit gateways cache across tabs and reloads
        try {
          const rawExisting = localStorage.getItem('cachedGlobalGateways');
          const existing = rawExisting ? JSON.parse(rawExisting) : {};
          const gatewayUpdates = {};
          if (mergedData.btcAddress || mergedData.cryptoAddress) {
            gatewayUpdates.btcAddress = mergedData.btcAddress || mergedData.cryptoAddress;
            gatewayUpdates.cryptoAddress = mergedData.cryptoAddress || mergedData.btcAddress;
          }
          if (mergedData.ethAddress) gatewayUpdates.ethAddress = mergedData.ethAddress;
          if (mergedData.trcAddress) gatewayUpdates.trcAddress = mergedData.trcAddress;
          if (mergedData.usdtErc20Address) gatewayUpdates.usdtErc20Address = mergedData.usdtErc20Address;
          if (mergedData.solAddress) gatewayUpdates.solAddress = mergedData.solAddress;
          if (mergedData.bnbAddress) gatewayUpdates.bnbAddress = mergedData.bnbAddress;
          if (mergedData.dogeAddress) gatewayUpdates.dogeAddress = mergedData.dogeAddress;
          if (mergedData.ltcAddress) gatewayUpdates.ltcAddress = mergedData.ltcAddress;
          if (mergedData.xrpAddress) gatewayUpdates.xrpAddress = mergedData.xrpAddress;
          if (Object.keys(gatewayUpdates).length > 0) {
            localStorage.setItem('cachedGlobalGateways', JSON.stringify({ ...existing, ...gatewayUpdates }));
          }
        } catch (gwErr) {}

        if (data.isVerified !== undefined && Boolean(data.isVerified) !== Boolean(loggedInUser.isVerified)) {
          const updatedUser = { ...loggedInUser, isVerified: Boolean(data.isVerified) };
          sessionStorage.setItem('user', JSON.stringify(updatedUser));
          localStorage.setItem('user', JSON.stringify(updatedUser));
          setUser(updatedUser);
        }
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
      const shouldOpenSettings = sessionStorage.getItem('openSettingsAfterLogin');
      if (shouldOpenSettings === '1') {
        setActiveTab('Setting');
        sessionStorage.removeItem('openSettingsAfterLogin');
      }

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

          {/* UNVERIFIED ACCOUNT ALERT BANNER */}
          {!isAccountVerified && (
            <div className="unverified-account-banner">
              <div className="unverified-banner-left">
                <div className="unverified-banner-icon">
                  <ShieldAlert size={22} />
                </div>
                <div className="unverified-banner-text">
                  <h4 className="unverified-banner-title">Account Verification Required</h4>
                  <p className="unverified-banner-desc">
                    Verify your account from the settings to unlock deposits, withdrawals, and live trading capabilities.
                  </p>
                </div>
              </div>
              <button 
                className="unverified-banner-btn"
                onClick={() => setActiveTab('Setting')}
              >
                Verify in Settings →
              </button>
            </div>
          )}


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
                <div className={`balance-trend-indicator ${todayChangeIsPositive ? 'positive' : 'negative'}`}>
                  {todayChangeIsPositive ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                  {todayChangePercent !== null
                    ? `${todayChangeIsPositive ? '+' : ''}${todayChangePercent.toFixed(2)}%`
                    : <span style={{ fontSize: '0.7rem', opacity: 0.7 }}>—</span>
                  }
                  {!totalDeposited && <span className="trend-label">No Deposits</span>}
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
                  <span className="new-stat-val" style={{ color: parseCurrency(dashStats.profits) > 0 ? '#00b69b' : 'var(--text-main)' }}>
                    {showBalance ? (dashStats.profits || '$0.00') : '••••••••'}
                  </span>
                  <span className="new-stat-desc">
                    <span>{parseCurrency(dashStats.profits) > 0 ? 'Profit credited' : 'No profit credited yet'}</span>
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
          <TradesHistoryTable
            activeTradeTab={activeTradeTab}
            setActiveTradeTab={setActiveTradeTab}
            dashStats={dashStats}
            livePrices={livePrices}
            btcPrice={btcPrice}
            calculatePnLResult={calculatePnLResult}
            setSearchQuery={setSearchQuery}
            handleTradeChange={handleTradeChange}
            handleCloseTrade={handleCloseTrade}
          />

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
                        const res = await fetch(`${API_BASE_URL}/api/user/convert`, {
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
        {(activeTab === 'Finance' || activeTab === 'Transactions') && <Transactions
          onNavigate={setActiveTab}
          bonusNotification={dashStats.bonusNotification}
          onDismissBonus={handleDismissBonus}
        />}

        {activeTab === 'Deposit' && <Deposit stats={{ ...dashStats, refresh: fetchData }} isVerified={isAccountVerified} setActiveTab={setActiveTab} />}
        {activeTab === 'Withdrawal' && <Withdrawal stats={{ ...dashStats, liveEthPrice: livePrices['ETH/USD'] }} isVerified={isAccountVerified} setActiveTab={setActiveTab} />}
        {activeTab === 'P2PWithdrawal' && <P2PWithdrawal stats={dashStats} setActiveTab={setActiveTab} />}
        {activeTab === 'Help & Support' && <Service />}
        {activeTab === 'Setting' && <SettingsSection onVerified={() => fetchData()} />}


        {activeTab === 'Bots' && <TradingBots stats={dashStats} fetchData={fetchData} />}
        {activeTab === 'Packages' && (
          <Packages 
            user={user} 
            stats={dashStats} 
            setDashStats={setDashStats}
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

  const isMaintenanceLocked = Boolean(dashStats?.isMaintenanceMode) && user?.role !== 'admin' && !sessionStorage.getItem('adminPortalAccess') && !sessionStorage.getItem('adminToken');

  const handleCheckMaintenance = async () => {
    setCheckingMaintenance(true);
    setMaintenanceNoticeFeedback(null);
    try {
      const res = await fetch(`${API_BASE_URL}/api/system-status?t=${Date.now()}`);
      const data = await res.json();
      if (data && !data.isMaintenanceMode) {
        setDashStats(prev => ({ ...prev, isMaintenanceMode: false }));
        fetchData();
        setMaintenanceNoticeFeedback({ type: 'success', text: 'Maintenance concluded! Restoring your trading session...' });
      } else {
        setMaintenanceNoticeFeedback({ type: 'info', text: 'System maintenance is still active. Please standby while our engineers complete updates.' });
      }
    } catch {
      fetchData();
    } finally {
      setTimeout(() => setCheckingMaintenance(false), 700);
    }
  };

  if (isMaintenanceLocked) {
    return (
      <div className="maintenance-lockout-backdrop">
        <div className="maintenance-lockout-glow"></div>
        <div className="maintenance-lockout-card">
          <div className="maintenance-lockout-brand">
            <img src={logo} alt="BEX Broker" className="m-brand-logo" />
          </div>

          <div className="maintenance-pulse-badge">
            <span className="m-live-ping"></span>
            <span>PLATFORM MAINTENANCE ACTIVE</span>
          </div>

          <div className="maintenance-visual-core">
            <div className="m-shield-ring">
              <ShieldAlert size={50} className="m-shield-icon" />
            </div>
          </div>

          <h1 className="maintenance-lockout-title">
            {dashStats?.maintenanceTitle || 'System Maintenance Underway'}
          </h1>

          <p className="maintenance-lockout-message">
            {dashStats?.maintenanceMessage || 'Platform access is temporarily locked for scheduled security enhancements and core engine upgrades. Your funds, wallet balances, and open trades remain 100% secure. Please check back shortly.'}
          </p>

          <div className="maintenance-guarantee-grid">
            <div className="m-guarantee-item">
              <Shield size={18} className="m-g-icon" />
              <div className="m-g-text">
                <span className="m-g-title">Asset Holdings</span>
                <span className="m-g-desc">100% Cold-Storage Secure</span>
              </div>
            </div>
            <div className="m-guarantee-item">
              <Zap size={18} className="m-g-icon" />
              <div className="m-g-text">
                <span className="m-g-title">Engine Upgrade</span>
                <span className="m-g-desc">Core Telemetry Synchronizing</span>
              </div>
            </div>
            <div className="m-guarantee-item">
              <Cpu size={18} className="m-g-icon" />
              <div className="m-g-text">
                <span className="m-g-title">Trader Accounts</span>
                <span className="m-g-desc">Ledgers Intact & Protected</span>
              </div>
            </div>
          </div>

          {maintenanceNoticeFeedback && (
            <div className={`maintenance-feedback-pill ${maintenanceNoticeFeedback.type}`}>
              {maintenanceNoticeFeedback.text}
            </div>
          )}

          <div className="maintenance-lockout-actions">
            <button 
              className="m-btn-refresh-status" 
              onClick={handleCheckMaintenance}
              disabled={checkingMaintenance}
            >
              <RefreshCw size={16} className={checkingMaintenance ? 'spin' : ''} />
              {checkingMaintenance ? 'Validating Live Status...' : 'Check Maintenance Status'}
            </button>
            <button className="m-btn-logout-session" onClick={handleLogout}>
              <LogOut size={16} /> Logout Session
            </button>
          </div>


        </div>
      </div>
    );
  }

  return (
    <>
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

          {/* Scrollable nav area */}
          <nav className="new-nav">
            <div className={`new-nav-item ${activeTab === 'Dashboard' ? 'active' : ''}`} onClick={() => { setActiveTab('Dashboard'); setIsSidebarOpen(false); }}>
              <LayoutDashboard size={18} /> Trade Dashboard
            </div>

            <div className={`new-nav-item ${activeTab === 'Market' ? 'active' : ''}`} onClick={() => { setActiveTab('Market'); setIsSidebarOpen(false); }}>
              <BarChart3 size={18} /> Market
            </div>

            <div className={`new-nav-item ${activeTab === 'Deposit' ? 'active' : ''}`} onClick={() => { setActiveTab('Deposit'); setIsSidebarOpen(false); }}>
              <ArrowDownCircle size={18} /> Deposit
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
              {!isAccountVerified && (
                <span className="unverified-nav-badge" title="Verification required">Action Required</span>
              )}
            </div>
          </nav>

          {/* Pinned Logout Button — always visible at the bottom of sidebar */}
          <div className="sidebar-logout-section">
            <button className="sidebar-logout-btn" onClick={handleLogout}>
              <LogOut size={18} />
              <span>Logout Session</span>
            </button>
          </div>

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
            <div className="mobile-header-actions">
              <button 
                className="mobile-header-logout-btn" 
                onClick={handleLogout} 
                aria-label="Logout Session" 
                title="Logout Session"
              >
                <LogOut size={16} />
                <span>Logout</span>
              </button>
              <button 
                className="mobile-menu-toggle" 
                onClick={() => setIsSidebarOpen(!isSidebarOpen)} 
                aria-label="Toggle navigation menu"
              >
                {isSidebarOpen ? <X size={24} /> : <Menu size={24} />}
              </button>
            </div>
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
                <div 
                  ref={notifWrapperRef}
                  id="dashboard-notification-bell"
                  className={`glass-icon-btn notification-wrapper ${hasUnread ? 'has-notifs' : ''} ${isBellRinging ? 'shake' : ''}`} 
                  onClick={handleToggleNotifications}
                  aria-live="polite"
                  aria-label={hasUnread ? `${unreadNotifications.length} unread notifications` : 'Notifications'}
                  title="Notifications"
                >
                  <Bell size={18} />
                  {hasUnread && <span className="n-badge" aria-label="Unread notifications"></span>}
                </div>

                {showNotifications && createPortal(
                  <>
                    <div 
                      className="n-backdrop" 
                      onClick={(e) => { e.stopPropagation(); setShowNotifications(false); }}
                      aria-hidden="true"
                    />

                    <div
                      className="notifications-dropdown"
                      role="dialog"
                      aria-label="Notifications"
                      style={{
                        top: `${bellCoords.top}px`,
                        right: `${bellCoords.right}px`,
                      }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="n-drop-header">
                        <div className="n-header-title-group">
                          <h4>Notifications</h4>
                          <span className={`n-count-pill ${hasUnread ? 'has-unread' : ''}`}>
                            {unreadNotifications.length > 0 
                              ? `${unreadNotifications.length} new` 
                              : 'All read'}
                          </span>
                        </div>
                        <div className="n-header-actions">
                          {notifications.filter(n => !deletedNotifIds.has(n.id)).length > 0 && (
                            <>
                              <button 
                                className="n-mark-read-btn"
                                onClick={(e) => { e.stopPropagation(); markAllNotificationsRead(); }}
                                title="Mark all as read"
                              >
                                <CheckCheck size={14} />
                                <span>Mark read</span>
                              </button>
                              <button 
                                className="n-mark-read-btn n-clear-all-btn"
                                onClick={(e) => { 
                                  e.stopPropagation(); 
                                  const uId = getActiveUserId();
                                  const allIds = notifications.map(n => n.id);
                                  setDeletedNotifIds(prev => {
                                    const updated = new Set([...prev, ...allIds]);
                                    try { localStorage.setItem(`deletedNotifIds_${uId}`, JSON.stringify(Array.from(updated))); } catch {}
                                    return updated;
                                  });
                                }}
                                title="Clear all notifications"
                              >
                                <Trash2 size={14} />
                                <span>Clear all</span>
                              </button>
                            </>
                          )}
                          <button 
                            className="n-close-btn"
                            onClick={(e) => { e.stopPropagation(); setShowNotifications(false); }}
                            aria-label="Close notifications"
                          >
                            <X size={16} />
                          </button>
                        </div>
                      </div>

                      {nCanScrollUp && (
                        <button
                          className="n-scroll-btn n-scroll-up"
                          onClick={(e) => { e.stopPropagation(); scrollNotif(-1); }}
                          aria-label="Scroll notifications up"
                        >
                          <ChevronUp size={14} />
                        </button>
                      )}

                      <div className="n-drop-body" ref={nDropBodyRef}>
                        {notifications.filter(n => !deletedNotifIds.has(n.id)).length === 0 ? (
                          <div className="n-empty">
                            <div className="n-empty-icon">
                              <BellOff size={28} />
                            </div>
                            <h5>No activity yet</h5>
                            <p>You're all caught up! Account and trade updates will appear here.</p>
                          </div>
                        ) : (
                          notifications.filter(n => !deletedNotifIds.has(n.id)).map(n => {
                            const isUnread = !readNotifIds.has(n.id);
                            return (
                              <div 
                                key={n.id} 
                                className={`n-item ${isUnread ? 'is-unread' : 'is-read'}`}
                                onClick={() => {
                                  markSingleNotificationRead(n.id);
                                  if (n.actionTab) {
                                    setActiveTab(n.actionTab);
                                    setShowNotifications(false);
                                  }
                                }}
                                style={{ cursor: 'pointer' }}
                              >
                                <div className={`n-item-icon type-${n.type || 'default'}`}>
                                  {renderNotifIcon(n.type)}
                                </div>
                                <div className="n-item-content">
                                  <div className="n-item-top">
                                    <h5>{n.title}</h5>
                                    {isUnread && <span className="n-unread-dot" title="Unread"></span>}
                                  </div>
                                  <p>{n.message}</p>
                                  <span className="n-time">{n.time}</span>
                                </div>
                                <button
                                  className="n-item-delete-btn"
                                  onClick={(e) => deleteNotification(n.id, e)}
                                  title="Delete notification"
                                  aria-label="Delete notification"
                                >
                                  <X size={13} />
                                </button>
                              </div>
                            );
                          })
                        )}
                      </div>

                      {nCanScrollDown && (
                        <button
                          className="n-scroll-btn n-scroll-down"
                          onClick={(e) => { e.stopPropagation(); scrollNotif(1); }}
                          aria-label="Scroll notifications down"
                        >
                          <ChevronDown size={14} />
                        </button>
                      )}
                    </div>
                  </>,
                  document.body
                )}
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

              <button 
                className="desktop-header-logout-btn" 
                onClick={handleLogout}
                title="Logout Session"
                aria-label="Logout Session"
              >
                <LogOut size={16} />
                <span>Logout</span>
              </button>
            </div>
          </header>

          {/* SCROLLABLE INNER CONTENT */}
          {renderContent()}

        </main>
      </div>
    </div>

      {/* ══ GLOBAL BONUS CONGRATULATION POPUP (Portal — shows on any tab) ══ */}
      {showGlobalBonusPopup && createPortal(
        <div className="bonus-popup-overlay" role="dialog" aria-modal="true" aria-labelledby="global-bonus-title">
          <div className="bonus-popup-card">
            <div className="bonus-popup-glow" aria-hidden="true" />

            {/* Timer + Close */}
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
                onClick={handleCloseBonusPopup}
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
              <h3 className="bonus-popup-title" id="global-bonus-title">
                🎉 Congratulations!
              </h3>
              <p className="bonus-popup-amount">
                {dashStats.bonusNotification?.amount || '$0.00'}
              </p>
              {resolvedBonusNote && (
                <div className="bonus-popup-note">
                  <span className="bonus-popup-note-label">Reason for Bonus</span>
                  <p className="bonus-popup-note-text">{resolvedBonusNote}</p>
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
                onClick={() => { handleCloseBonusPopup(); setActiveTab('Deposit'); }}
              >
                <Wallet size={15} />
                <span>Deposit Now</span>
                <ArrowRight size={14} />
              </button>
              <button
                className="bonus-popup-btn-invest"
                onClick={() => { handleCloseBonusPopup(); setActiveTab('Packages'); }}
              >
                <Package size={15} />
                <span>Invest &amp; Earn</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
};

export default Dashboard;
