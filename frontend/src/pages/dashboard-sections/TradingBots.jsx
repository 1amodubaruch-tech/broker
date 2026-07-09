import React, { useState, useEffect, useRef, useCallback } from 'react';
import API_BASE_URL from '../../config';
import { Play, Square, Settings, Cpu, Activity, Zap, Shield, TrendingUp, TrendingDown, Clock, AlertCircle } from 'lucide-react';
import './TradingBots.css';

const BOTS = [
  { id: 'alpha', name: 'Alpha Crypto Scalper', type: 'High Frequency', risk: 'High', apy: '15.5%', icon: <Zap size={24} /> },
  { id: 'quantum', name: 'Quantum Forex AI', type: 'Trend Follower', risk: 'Medium', apy: '8.2%', icon: <Cpu size={24} /> },
  { id: 'vault', name: 'Blue-Chip Arbitrage', type: 'Conservative', risk: 'Low', apy: '4.1%', icon: <Shield size={24} /> }
];

const CURRENCIES = [
  'BTC/USD', 'ETH/USD', 'SOL/USD', 
  'EUR/USD', 'GBP/USD', 'USD/JPY',
  'AAPL/USD', 'TSLA/USD', 'GOLD/USD'
];

const TradingBots = ({ stats, fetchData }) => {
  const [activeBot, setActiveBot] = useState(() => JSON.parse(localStorage.getItem('activeBot')) || null);
  const [selectedBot, setSelectedBot] = useState(BOTS[0]);
  const [capital, setCapital] = useState('');
  const [duration, setDuration] = useState('60'); // Minutes
  const [tradePair, setTradePair] = useState('BTC/USD');
  
  // Running state
  const [timeRemaining, setTimeRemaining] = useState(() => parseInt(localStorage.getItem('botTime')) || 0); // in seconds
  const [nextTradeIn, setNextTradeIn] = useState(() => parseInt(localStorage.getItem('botNextTrade')) || 0); // in seconds
  const [logs, setLogs] = useState([]);
  
  const timerRef = useRef(null);
  const TRADE_INTERVAL_SECONDS = 300; // 5 minutes

  // Persist State to safeguard against refreshes
  useEffect(() => {
    if (activeBot) {
      localStorage.setItem('activeBot', JSON.stringify(activeBot));
      localStorage.setItem('botTime', timeRemaining);
      localStorage.setItem('botNextTrade', nextTradeIn);
    } else {
      localStorage.removeItem('activeBot');
      localStorage.removeItem('botTime');
      localStorage.removeItem('botNextTrade');
    }
  }, [activeBot, timeRemaining, nextTradeIn]);

  const addLog = useCallback((msg, type = 'info') => {
    setLogs(prev => {
      const updated = [{ time: new Date().toLocaleTimeString(), msg, type }, ...prev];
      return updated.slice(0, 50); // keep last 50
    });
  }, []);

  const executeTrade = useCallback(async () => {
    if (!activeBot) return;
    
    addLog(`[${activeBot.name}] Analyzing ${activeBot.tradePair} market conditions...`, 'processing');
    
    try {
      const user = JSON.parse(sessionStorage.getItem('user'));
      const token = sessionStorage.getItem('token');
      
      const res = await fetch(`${API_BASE_URL}/api/user/bot-trade`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          userId: user.id,
          botName: activeBot.name,
          capital: activeBot.capitalAllocated,
          pair: activeBot.tradePair
        })
      });
      
      const data = await res.json();
      if (res.ok) {
        const isProfit = parseFloat(data.earnings.replace(/[^0-9.-]+/g, "")) > 0;
        addLog(`[${activeBot.name}] Position closed. P/L: ${data.earnings}`, isProfit ? 'success' : 'error');
        if (fetchData) fetchData(); // Update top level stats instantly
      } else {
        addLog(`Error executing trade: ${data.message}`, 'error');
      }
    } catch {
      addLog(`Network error during execution.`, 'error');
    }
  }, [activeBot, fetchData, addLog]);

  const stopBot = useCallback(async (reason = "Stopped by user.") => {
    // Refund the initial capital
    setLogs(prev => [{ time: new Date().toLocaleTimeString(), msg: `Syncing with ledger... Unlocking Capital...`, type: 'processing'}, ...prev]);
    
    try {
      const user = JSON.parse(sessionStorage.getItem('user'));
      const token = sessionStorage.getItem('token');
      
      await fetch(`${API_BASE_URL}/api/user/bot-action`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          userId: user.id,
          botName: activeBot.name,
          capital: activeBot.capitalAllocated,
          action: 'stop'
        })
      });

      if (fetchData) fetchData(); // Re-sync balance
    } catch {
      console.error("Refund failed, contact admin.");
    }
    
    addLog(`🛑 Bot Terminated: ${reason}`, 'warning');
    addLog(`💰 Initial Allocation Refunded to Balance.`, 'success');
    setActiveBot(null);
  }, [activeBot, fetchData, addLog]);

  // Main Loop
  useEffect(() => {
    if (activeBot) {
      // Setup Timers
      timerRef.current = setInterval(() => {
        setTimeRemaining(prev => {
          if (prev <= 1) {
            stopBot("Duration completed.");
            return 0;
          }
          return prev - 1;
        });
        
        setNextTradeIn(prev => {
          if (prev <= 1) {
            executeTrade();
            return TRADE_INTERVAL_SECONDS;
          }
          return prev - 1;
        });
      }, 1000);
      
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    
    return () => clearInterval(timerRef.current);
  }, [activeBot, stopBot, executeTrade, TRADE_INTERVAL_SECONDS]);

  const startBot = async () => {
    const capNum = parseFloat(capital);
    if (!capNum || capNum <= 0) {
      alert("Please allocate a valid capital amount.");
      return;
    }
    
    const maxBalance = parseFloat(stats.accountBalance?.replace(/[^0-9.-]+/g, "") || 0);
    if (capNum > maxBalance) {
      alert("Insufficient funds in Dashboard Balance to allocate to this bot.");
      return;
    }

    // Debit the balance securely
    const user = JSON.parse(sessionStorage.getItem('user'));
    const token = sessionStorage.getItem('token');

    try {
      const res = await fetch(`${API_BASE_URL}/api/user/bot-action`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          userId: user.id,
          botName: selectedBot.name,
          capital: capNum,
          action: 'start'
        })
      });

      const data = await res.json();
      if (!res.ok) {
        alert(data.message || "Failed to allocate funds to bot.");
        return;
      }
    } catch {
      alert("Network err. Cannot reach server.");
      return;
    }

    if (fetchData) fetchData(); // Update main dashboard balance instantly

    const durationSeconds = parseInt(duration) * 60;
    
    const botConfig = {
      ...selectedBot,
      capitalAllocated: capNum,
      durationTotal: durationSeconds,
      tradePair: tradePair
    };
    
    setActiveBot(botConfig);
    setTimeRemaining(durationSeconds);
    setNextTradeIn(TRADE_INTERVAL_SECONDS);
    setLogs([]);
    addLog(`🚀 System Armed. ${botConfig.name} initialized.`, 'success');
    addLog(`Capital Allocated & Debited: $${capNum.toLocaleString()}`, 'warning');
    addLog(`Locked Pair: ${tradePair}`, 'info');
    
    // Execute first trade immediately for instant feedback
    executeTrade();
  };

  const formatTime = (seconds) => {
    if (!seconds) return '--:--';
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="bot-container fade-in">
      <div className="bot-header">
        <div>
          <h2 className="bot-main-title">Autonomous Trading</h2>
          <p className="bot-subtitle">Deploy AI-driven algorithms to scale your portfolio automatically.</p>
        </div>
        
        {activeBot && (
          <div className="bot-global-status pulsing">
            <div className="status-sphere online"></div>
            <span>SYSTEM ACTIVE</span>
          </div>
        )}
      </div>

      <div className="bot-grid-layout">
        {/* LEFT COLUMN: SETUP & SELECTION */}
        <div className="bot-left-col">
          <div className="bot-selection-card" style={{ opacity: activeBot ? 0.5 : 1, pointerEvents: activeBot ? 'none' : 'auto'}}>
            <h3 className="section-heading">Available Algorithms</h3>
            <div className="bot-list">
              {BOTS.map(bot => (
                <div 
                  key={bot.id} 
                  className={`bot-profile-card ${selectedBot.id === bot.id || activeBot?.id === bot.id ? 'selected' : ''}`}
                  onClick={() => setSelectedBot(bot)}
                >
                  <div className="bot-icon-wrap" style={{ background: activeBot?.id === bot.id ? 'linear-gradient(135deg, #00b69b, #008f7a)' : '' }}>
                    {bot.icon}
                  </div>
                  <div className="bot-info">
                    <h4>{bot.name}</h4>
                    <span className="bot-type">{bot.type}</span>
                  </div>
                  <div className="bot-stats">
                    <div className="bot-stat-pill risk"><Shield size={12}/> {bot.risk} Risk</div>
                    <div className="bot-stat-pill apy"><TrendingUp size={12}/> {bot.apy} APY</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bot-config-card">
            <div className="config-header">
              <Settings size={18} />
              <h3>Deployment Configuration</h3>
            </div>
            
            <div className="config-form">
              <div className="form-group">
                <label>Target Market (Currency)</label>
                <select value={activeBot ? activeBot.tradePair : tradePair} onChange={(e) => setTradePair(e.target.value)} disabled={activeBot !== null}>
                  {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              <div className="form-group">
                <label>Capital Allocation ($)</label>
                <input 
                  type="number" 
                  placeholder={activeBot ? activeBot.capitalAllocated : "e.g. 5000"} 
                  value={activeBot ? activeBot.capitalAllocated : capital}
                  onChange={(e) => setCapital(e.target.value)}
                  disabled={activeBot !== null}
                />
              </div>
              <div className="form-group">
                <label>Operational Duration (Minutes)</label>
                <select value={activeBot ? (activeBot.durationTotal/60) : duration} onChange={(e) => setDuration(e.target.value)} disabled={activeBot !== null}>
                  <option value="15">15 Minutes</option>
                  <option value="30">30 Minutes</option>
                  <option value="60">1 Hour</option>
                  <option value="120">2 Hours</option>
                  <option value="360">6 Hours</option>
                  <option value="1440">24 Hours</option>
                </select>
              </div>

              {!activeBot ? (
                <button className="btn-deploy" onClick={startBot}>
                  <Play size={18} /> ALLOCATE & DEPLOY ALGORITHM
                </button>
              ) : (
                <button className="btn-terminate" onClick={() => stopBot()}>
                  <Square size={18} /> REFUND & TERMINATE ALGORITHM
                </button>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: LIVE MONITORING */}
        <div className="bot-right-col">
          <div className="bot-monitor-card">
            <div className="monitor-header">
              <Activity size={20} className={activeBot ? 'pulse-icon' : ''} />
              <h3>Live Operations Terminal</h3>
            </div>
            
            <div className="monitor-kpis">
              <div className="m-kpi-box">
                <span className="m-label">Session Time Remaining</span>
                <span className="m-value time">{activeBot ? formatTime(timeRemaining) : '--:--'}</span>
              </div>
              <div className="m-kpi-box highlight">
                <span className="m-label">Next Execution In</span>
                <span className="m-value countdown">
                  {activeBot ? (
                    <><Clock size={16}/> {formatTime(nextTradeIn)}</>
                  ) : 'Standby'}
                </span>
              </div>
            </div>

            <div className="bot-console">
              {!activeBot && logs.length === 0 ? (
                <div className="console-empty">
                  <AlertCircle size={32} />
                  <p>Awaiting deployment instructions...</p>
                </div>
              ) : (
                <div className="console-logs">
                  {logs.map((log, i) => (
                    <div key={i} className={`log-line ${log.type}`}>
                      <span className="log-time">[{log.time}]</span>
                      <span className="log-msg">{log.msg}</span>
                    </div>
                  ))}
                  <div className="log-cursor">_</div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TradingBots;
