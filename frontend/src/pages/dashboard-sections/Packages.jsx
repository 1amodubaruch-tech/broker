import React, { useState } from 'react';
import { Shield, Star, Diamond, Zap, ArrowRight, Award, Crown, Flame, CheckCircle2, X, AlertCircle, Loader2, TrendingUp, Activity, ArrowUpCircle, DollarSign, Sparkles } from 'lucide-react';
import './Packages.css';
import API_BASE_URL from '../../config';

const Packages = ({ user, stats, setDashStats, setActiveTab, fetchData }) => {
  const [showModal, setShowModal] = useState(false);
  const [selectedPkg, setSelectedPkg] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isUpgrading, setIsUpgrading] = useState(false);
  const [isCashingOut, setIsCashingOut] = useState(false);
  const [showCashoutModal, setShowCashoutModal] = useState(false);
  const [cashoutSuccess, setCashoutSuccess] = useState('');
  const [cashoutError, setCashoutError] = useState('');

  const packages = [
    {
      name: 'Silver',
      icon: <Award size={28} />,
      color: '#94a3b8',
      bg: 'rgba(148, 163, 184, 0.1)',
      shadow: 'rgba(148, 163, 184, 0.4)',
      range: '$1,000 - $4,999',
      min: 1000,
      interest: '5.0%',
      features: ['Weekly Payouts', '10.0% Commission', '5% Ref Bonus', 'Standard Support'],
      isPopular: false
    },
    {
      name: 'Gold',
      icon: <Crown size={28} />,
      color: '#fbbf24',
      bg: 'rgba(251, 191, 36, 0.1)',
      shadow: 'rgba(251, 191, 36, 0.4)',
      range: '$5,000 - $14,999',
      min: 5000,
      interest: '8.5%',
      features: ['Priority Payouts', '7.5% Commission', '8% Ref Bonus', '24/7 Support'],
      isPopular: true
    },
    {
      name: 'Diamond',
      icon: <Diamond size={28} />,
      color: '#38bdf8',
      bg: 'rgba(56, 189, 248, 0.1)',
      shadow: 'rgba(56, 189, 248, 0.4)',
      range: '$15,000 - $49,999',
      min: 15000,
      interest: '12.0%',
      features: ['Instant Payouts', '5.0% Commission', '10% Ref Bonus', 'Account Manager'],
      isPopular: false
    },
    {
      name: 'Elite',
      icon: <Flame size={28} />,
      color: '#f43f5e',
      bg: 'rgba(244, 63, 94, 0.1)',
      shadow: 'rgba(244, 63, 94, 0.4)',
      range: '$50,000+',
      min: 50000,
      interest: '15.5%',
      features: ['VIP Payouts', '3.0% Commission', '15% Ref Bonus', 'Full Concierge'],
      isPopular: false
    }
  ];

  const parseCurrency = (str) => {
    if (!str) return 0;
    if (typeof str === 'number') return str;
    return parseFloat(String(str).replace(/[^0-9.-]+/g, "")) || 0;
  };

  const getPendingProfit = () => {
    const packageData = stats?.activePackage;
    if (!packageData?.name) return 0;
    const profitNum = parseCurrency(packageData.profit);
    return profitNum > 0 ? profitNum : 0;
  };

  const handleInitialize = (pkg) => {
    setSelectedPkg(pkg);
    setShowModal(true);
  };

  const handleCashoutProfit = async () => {
    if (isCashingOut) return;
    setCashoutError('');
    setCashoutSuccess('');
    setIsCashingOut(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/user/cashout-profit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${sessionStorage.getItem('token')}`
        }
      });
      const data = await res.json();
      if (res.ok) {
        setShowCashoutModal(false);
        setIsUpgrading(false);
        if (setDashStats) {
          setDashStats(prev => ({
            ...prev,
            accountBalance: data.accountBalance || prev.accountBalance,
            profits: data.profits || prev.profits,
            activePackage: {
              name: null,
              amount: 0,
              profit: '$0.00',
              status: 'Inactive',
              profitCredited: false
            }
          }));
        }
        setCashoutSuccess(data.message || 'Profit cashed out and credited to your Total Portfolio Value! Your previous package has ended. Please choose a new package.');
        if (fetchData) fetchData(); // Refresh dashboard stats
        setTimeout(() => setCashoutSuccess(''), 10000);
      } else {
        setCashoutError(data.message || 'Could not process cashout. Please try again.');
        setTimeout(() => setCashoutError(''), 6000);
      }
    } catch {
      setCashoutError('Network error. Please check your connection.');
      setTimeout(() => setCashoutError(''), 6000);
    } finally {
      setIsCashingOut(false);
    }
  };

  const handleConfirmPurchase = async () => {
    if (!selectedPkg || isProcessing) return;

    const currentBalance = parseCurrency(stats.accountBalance);
    const availableBalance = currentBalance + getPendingProfit();
    
    if (availableBalance < selectedPkg.min) {
      alert("Insufficient balance to initialize this plan. Please transfer funds to your account.");
      setShowModal(false);
      setActiveTab('Deposit');
      return;
    }

    setIsProcessing(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/user/purchase-plan`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${sessionStorage.getItem('token')}`
        },
        body: JSON.stringify({
          userId: user.id || JSON.parse(sessionStorage.getItem('user') || '{}').id,
          planName: selectedPkg.name,
          amount: selectedPkg.min
        })
      });

      const data = await res.json();
      if (res.ok) {
        alert(`Successfully initialized ${selectedPkg.name} plan!`);
        setShowModal(false);
        setIsUpgrading(false);
        if (fetchData) fetchData(); // Refresh stats to show active package
      } else {
        alert(data.message || 'Purchase failed');
      }
    } catch {
      alert('Error connecting to system terminal.');
    } finally {
      setIsProcessing(false);
    }
  };

  const activePackage = stats?.activePackage?.name ? stats.activePackage : null;
  const currentBalance = parseCurrency(stats?.accountBalance);
  const pendingProfit = getPendingProfit();
  const availableBalance = currentBalance + pendingProfit;

  // --- ACTIVE PACKAGE DASHBOARD VIEW ---
  if (activePackage && !isUpgrading) {
    const activePkgDetails = packages.find(p => p.name === activePackage.name) || packages[0];
    return (
      <div className="dashboard-packages-container">
        <div className="packages-header">
          <span className="packages-eyebrow"><Activity size={14} /> Portfolio command center</span>
          <h2>Active Quantum Portfolio</h2>
          <p>Your capital is actively deployed in the {activePackage.name} investment tier.</p>
        </div>

        <div className="active-package-dashboard">
          <div className="ap-main-card" style={{ '--pkg-color': activePkgDetails.color }}>
            <div className="ap-card-header">
              <div className="ap-icon-wrap" style={{ background: activePkgDetails.bg, color: activePkgDetails.color }}>
                {activePkgDetails.icon}
              </div>
              <div className="ap-title-wrap">
                <h3>{activePackage.name} Tier</h3>
                <span className={`ap-status ${activePackage.status.toLowerCase()}`}>{activePackage.status}</span>
                <span className="ap-live-label"><span className="ap-live-dot" /> Yield tracking active</span>
              </div>
            </div>

            <div className="ap-stats-grid">
              <div className="ap-stat-box">
                <span className="ap-label">Total Capital Deployed</span>
                <span className="ap-value">${activePackage.amount.toLocaleString()}</span>
              </div>
              <div className="ap-stat-box highlight" style={{ borderColor: activePkgDetails.color }}>
                <span className="ap-label">Available Profit</span>
                <span className="ap-value profit" style={{ color: activePkgDetails.color }}>
                  {activePackage.profit}
                </span>
              </div>
            </div>

            <div className="ap-credit-notice">
              <TrendingUp size={16} />
              <span>{pendingProfit > 0 ? `${activePackage.profit} will be credited to your balance when you upgrade.` : 'Your next tier upgrade will use your current available balance.'}</span>
            </div>

            <div className="ap-actions">
              <button className="ap-btn primary" onClick={() => setIsUpgrading(true)} style={{ background: activePkgDetails.color, color: '#fff' }}>
                <ArrowUpCircle size={18} /> Upgrade Portfolio Tier
              </button>

              {/* ── CASHOUT PROFIT BUTTON & WARNING NOTE ────────────────── */}
              <div className="cashout-button-wrapper">
                <button
                  className={`ap-btn cashout-profit-btn ${pendingProfit > 0 ? 'has-profit' : ''}`}
                  onClick={() => setShowCashoutModal(true)}
                  disabled={isCashingOut || pendingProfit <= 0}
                  title={pendingProfit <= 0 ? 'No profit available to cash out' : `Cash out ${activePackage.profit} to your portfolio balance`}
                >
                  <DollarSign size={18} /> <span>Cashout Profit ({activePackage.profit})</span>
                </button>

                <div className="cashout-warning-card-note">
                  <AlertCircle size={14} className="warning-note-icon" />
                  <span>
                    <strong>Please Note:</strong> Cashing out profit early forfeits your initial money invested (<strong>${activePackage.amount.toLocaleString()} Total Capital Deployed</strong>). Leave it active until full maturity to preserve your capital.
                  </span>
                </div>
              </div>

              {/* Success / Error feedback */}
              {cashoutSuccess && (
                <div className="cashout-feedback cashout-success">
                  <Sparkles size={15} /> {cashoutSuccess}
                </div>
              )}
              {cashoutError && (
                <div className="cashout-feedback cashout-error">
                  <AlertCircle size={15} /> {cashoutError}
                </div>
              )}
            </div>
          </div>

          <div className="ap-info-card">
             <div className="ap-info-header">
               <Activity size={20} color="#00b69b" />
               <h4>Live Network Status</h4>
             </div>
             <p>Your assets are currently managed by our automated quantitative models. Yield generated will update here directly based on market execution.</p>
             <ul className="ap-features-list">
                {activePkgDetails.features.map((feature, i) => (
                  <li key={i}><CheckCircle2 size={16} color="#00b69b" /> {feature}</li>
                ))}
             </ul>
          </div>
        </div>

        {/* ── CASHOUT CONFIRMATION & FORFEITURE WARNING MODAL ─────────────── */}
        {showCashoutModal && (
          <div className="premium-modal-overlay" onClick={() => !isCashingOut && setShowCashoutModal(false)}>
            <div className="premium-modal-content pkg-modal cashout-warning-modal" onClick={e => e.stopPropagation()}>
              <div className="modal-header">
                <div className="modal-title-with-icon">
                  <AlertCircle size={22} color="#f59e0b" />
                  <h3 className="modal-title">Early Profit Cashout Notice</h3>
                </div>
                <button className="modal-close-btn" onClick={() => setShowCashoutModal(false)} disabled={isCashingOut}>
                  <X size={20} />
                </button>
              </div>

              <div className="modal-body">
                <div className="cashout-modal-warning-card">
                  <p className="warning-text-primary">
                    Please note that after cashing out your profit now, <strong>you will lose the initial money invested (${activePackage.amount.toLocaleString()} Total Capital Deployed)</strong> in this package.
                  </p>
                  <p className="warning-text-secondary">
                    If you want to keep your initial invested capital, you should <strong>leave it running until it fully matures</strong>.
                  </p>
                </div>

                <div className="pkg-confirm-info">
                  <div className="pkg-confirm-row">
                    <span>Available Profit to Cash Out</span>
                    <span className="confirm-val" style={{ color: '#10b981', fontWeight: 800 }}>
                      +{activePackage.profit}
                    </span>
                  </div>
                  <div className="pkg-confirm-row">
                    <span>Total Capital Deployed</span>
                    <span className="confirm-val" style={{ color: '#f43f5e', fontWeight: 800 }}>
                      -${activePackage.amount.toLocaleString()} (Forfeited)
                    </span>
                  </div>
                  <div className="pkg-confirm-row">
                    <span>Updated Total Portfolio Value</span>
                    <span className="confirm-val" style={{ color: '#38bdf8', fontWeight: 800 }}>
                      ${(currentBalance + pendingProfit).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>

                <p className="cashout-terms-notice">
                  By accepting, your profit of <strong>{activePackage.profit}</strong> will be credited to your <strong>Total Portfolio Value</strong> immediately, and you will be taken to the investment packages to pick a new one.
                </p>

                {cashoutError && (
                  <div className="cashout-feedback cashout-error" style={{ marginBottom: '16px' }}>
                    <AlertCircle size={15} /> {cashoutError}
                  </div>
                )}

                <div className="cashout-modal-actions">
                  <button
                    type="button"
                    className="modal-action-btn secondary"
                    onClick={() => setShowCashoutModal(false)}
                    disabled={isCashingOut}
                  >
                    Leave & Wait for Full Maturity
                  </button>
                  <button
                    type="button"
                    className="modal-action-btn cashout-confirm-btn"
                    onClick={handleCashoutProfit}
                    disabled={isCashingOut}
                  >
                    {isCashingOut ? (
                      <><Loader2 size={18} className="spin" /> <span>Processing Cashout...</span></>
                    ) : (
                      <><DollarSign size={18} /> <span>Accept Loss & Cashout Profit</span></>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // --- PACKAGE SELECTION VIEW ---
  return (
    <div className="dashboard-packages-container">
      {/* Post-cashout success banner */}
      {cashoutSuccess && (
        <div className="packages-cashout-banner">
          <div className="pcb-icon"><Sparkles size={20} /></div>
          <div className="pcb-text">
            <strong>Profit Cashed Out Successfully</strong>
            <p>{cashoutSuccess}</p>
          </div>
          <button className="pcb-close" onClick={() => setCashoutSuccess('')}><X size={16} /></button>
        </div>
      )}

      {/* Portfolio Value summary bar */}
      <div className="packages-portfolio-strip">
        <div className="pps-item">
          <span className="pps-label">Total Portfolio Value</span>
          <span className="pps-value">
            ${currentBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </div>
        <div className="pps-badge">
          <CheckCircle2 size={14} /> Ready to Deploy into New Package
        </div>
      </div>

      <div className="packages-header">
          <span className="packages-eyebrow"><ArrowUpCircle size={14} /> Tier selection</span>
        {isUpgrading ? (
          <>
            <button className="back-btn" onClick={() => setIsUpgrading(false)} style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', marginBottom: '15px' }}>
               <ArrowRight style={{ transform: 'rotate(180deg)' }} size={16} /> Back to Active Portfolio
            </button>
            <h2>Upgrade Quantum Tier</h2>
            <p>Deploy additional capital to unlock higher target yields and premium features.</p>
          </>
        ) : (
          <>
            <h2>Quantum Tiers</h2>
            <p>Deploy capital into high-yield liquidity pools with automated portfolio rebalancing.</p>
          </>
        )}
      </div>

      <div className="packages-grid">
        {packages.map((pkg) => (
          <div 
            key={pkg.name} 
            className="package-card"
            onClick={() => handleInitialize(pkg)}
            style={{ 
              '--pkg-color': pkg.color, 
              '--pkg-bg': pkg.bg,
              '--pkg-shadow': pkg.shadow
            }}
          >
            {pkg.isPopular && <div className="package-badge">MOST OPTIMAL</div>}
            
            <div className="card-left">
              <div className="package-icon-box">
                {pkg.icon}
              </div>
              <h3 className="package-name">{pkg.name}</h3>
              <p className="package-price-range">{pkg.range}</p>
            </div>

            <div className="card-right">
              <div className="package-weekly-return">
                <span className="weekly-label">Target return</span>
                <span className="weekly-value">{pkg.interest}</span>
              </div>
              
              <ul className="package-features">
                {pkg.features.map((feature, i) => (
                  <li key={i}>
                    <CheckCircle2 size={12} className="feature-check" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              <button className="package-select-btn" onClick={(event) => { event.stopPropagation(); handleInitialize(pkg); }}>
                Initialize <ArrowRight size={16} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* PURCHASE MODAL */}
      {showModal && selectedPkg && (
        <div className="premium-modal-overlay" onClick={() => !isProcessing && setShowModal(false)}>
          <div className="premium-modal-content pkg-modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Initialize {selectedPkg.name} Plan</h3>
              <button className="modal-close-btn" onClick={() => setShowModal(false)} disabled={isProcessing}>
                <X size={20} />
              </button>
            </div>
            
            <div className="modal-body">
              <div className="pkg-confirm-info">
                <div className="pkg-confirm-row">
                  <span>Minimum Allocation</span>
                  <span className="confirm-val">${selectedPkg.min.toLocaleString()}</span>
                </div>
                <div className="pkg-confirm-row">
                  <span>Target Yield</span>
                  <span className="confirm-val" style={{ color: '#00b69b' }}>{selectedPkg.interest}</span>
                </div>
                <div className="pkg-confirm-row">
                    <span>Balance after profit credit</span>
                    <span className={`confirm-val ${availableBalance < selectedPkg.min ? 'insufficient' : 'sufficient'}`}>
                      ${availableBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
              </div>

                {availableBalance < selectedPkg.min ? (
                <div className="pkg-warning-box">
                  <AlertCircle size={20} />
                  <div>
                    <strong>Insufficient Funds</strong>
                    <p>Your current balance is below the minimum required for this tier. Please deposit or transfer funds.</p>
                  </div>
                </div>
              ) : (
                <div className="pkg-notice-box">
                  <Shield size={20} />
                  <p>{pendingProfit > 0 && <><strong>{activePackage?.profit}</strong> in earned profit will be credited first. </>}Then <strong>${selectedPkg.min.toLocaleString()}</strong> will be deployed into the {selectedPkg.name} investment tier.</p>
                </div>
              )}

              <div className="pkg-modal-actions">
                {availableBalance < selectedPkg.min ? (
                  <button 
                    className="modal-action-btn primary" 
                    onClick={() => {
                      setShowModal(false);
                      setActiveTab('Deposit');
                    }}
                  >
                    Transfer Funds to Balance
                  </button>
                ) : (
                  <button 
                    className="modal-action-btn primary" 
                    onClick={handleConfirmPurchase}
                    disabled={isProcessing}
                  >
                    {isProcessing ? <><Loader2 size={18} className="spin" /> Processing...</> : 'Confirm & Deploy Capital'}
                  </button>
                )}
                <button 
                  className="modal-action-btn secondary" 
                  onClick={() => setShowModal(false)}
                  disabled={isProcessing}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Packages;
