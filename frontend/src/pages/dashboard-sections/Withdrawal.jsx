import React, { useState, useEffect } from 'react';
import './Withdrawal.css';
import API_BASE_URL from '../../config';
import LogoLoader from '../../components/LogoLoader';
import {
    ArrowUpRight, ShieldCheck, Info,
    Bitcoin, Building2, ChevronRight, AlertTriangle,
    Copy, CheckCircle, Zap, Wallet, RefreshCw, Users, ChevronDown
} from 'lucide-react';

const CRYPTO_OPTIONS = [
    { id: 'BTC', label: 'Bitcoin', symbol: 'BTC', network: 'Bitcoin Network', icon: '₿', color: '#f7931a' },
    { id: 'ETH', label: 'Ethereum', symbol: 'ETH', network: 'ERC-20', icon: 'Ξ', color: '#627eea' },
    { id: 'USDT', label: 'Tether USD', symbol: 'USDT', network: 'TRC-20 / ERC-20', icon: '₮', color: '#26a17b' },
    { id: 'BNB', label: 'BNB', symbol: 'BNB', network: 'BEP-20', icon: 'B', color: '#f3ba2f' },
];

const Withdrawal = ({ stats, setActiveTab, isVerified = true }) => {
    const [method, setMethod] = useState('crypto');
    const [isMethodDropdownOpen, setIsMethodDropdownOpen] = useState(false);
    const [selectedCrypto, setSelectedCrypto] = useState('USDT');
    const [amount, setAmount] = useState('');
    const [address, setAddress] = useState('');
    const [bankName, setBankName] = useState('');
    const [accountNumber, setAccountNumber] = useState('');
    const [accountName, setAccountName] = useState('');
    const [routingNumber, setRoutingNumber] = useState('');
    const [step, setStep] = useState(1);
    const [submitted, setSubmitted] = useState(false);
    const [copied, setCopied] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState('');
    const [history, setHistory] = useState([]);
    const [historyLoading, setHistoryLoading] = useState(false);
    const [refId, setRefId] = useState('');

    const handleMethodSelect = (newMethod) => {
        if (newMethod === 'p2p' && setActiveTab) {
            setActiveTab('P2PWithdrawal');
        } else {
            setMethod(newMethod);
            setIsMethodDropdownOpen(false);
        }
    };

    // Use actual account balance as available balance
    const availableBalance = parseFloat(
        (stats?.accountBalance || '0').toString().replace(/[^0-9.-]+/g, '')
    ) || 0;
    const amountNum = parseFloat(amount) || 0;
    const fee = amountNum * 0.015;
    const netAmount = amountNum - fee;
    const isAmountValid = amountNum > 0 && amountNum <= availableBalance;
    const isAddressValid = method === 'crypto' ? address.length > 10 : (bankName && accountNumber && accountName);
    const canProceed = isAmountValid && isAddressValid;

    const selectedCryptoObj = CRYPTO_OPTIONS.find(c => c.id === selectedCrypto);

    // Fetch withdrawal history on mount
    useEffect(() => {
        if (!isVerified) return;
        const fetchHistory = async () => {
            try {
                setHistoryLoading(true);
                const token = sessionStorage.getItem('token');
                const user = JSON.parse(sessionStorage.getItem('user') || '{}');
                if (!user.id) return;
                const res = await fetch(`${API_BASE_URL}/api/withdraw/my-requests?userId=${user.id}`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                if (res.ok) {
                    const data = await res.json();
                    setHistory(data);
                }
            } catch {
                console.error('Failed to fetch withdrawal history');
            } finally {
                setHistoryLoading(false);
            }
        };
        fetchHistory();
    }, [submitted, isVerified]);

    // Verification wall — unverified users cannot withdraw (placed after hooks to satisfy Rules of Hooks)
    if (!isVerified) {
        return (
            <div style={{
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                minHeight: '60vh', padding: '40px 20px', textAlign: 'center'
            }}>
                <div style={{
                    background: 'linear-gradient(135deg, rgba(239,68,68,0.1), rgba(239,68,68,0.05))',
                    border: '1px solid rgba(239,68,68,0.3)',
                    borderRadius: '20px', padding: '48px 40px', maxWidth: '460px', width: '100%'
                }}>
                    <div style={{
                        width: '72px', height: '72px', borderRadius: '50%',
                        background: 'rgba(239,68,68,0.15)', border: '2px solid rgba(239,68,68,0.4)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        margin: '0 auto 24px', fontSize: '2rem'
                    }}>🔒</div>
                    <h2 style={{ color: '#ef4444', fontWeight: 700, fontSize: '1.4rem', marginBottom: '12px' }}>
                        Email Verification Required
                    </h2>
                    <p style={{ color: '#94a3b8', lineHeight: 1.7, marginBottom: '28px', fontSize: '0.95rem' }}>
                        To protect your funds and comply with our security policy, you must verify your email address before making any withdrawals.
                    </p>
                    <button
                        onClick={() => setActiveTab && setActiveTab('Setting')}
                        style={{
                            background: 'linear-gradient(135deg, #2ebd67, #1a9e52)',
                            color: '#fff', border: 'none', borderRadius: '12px',
                            padding: '14px 32px', fontWeight: 700, fontSize: '0.95rem',
                            cursor: 'pointer', width: '100%', transition: 'opacity 0.2s'
                        }}
                        onMouseOver={e => e.target.style.opacity = '0.85'}
                        onMouseOut={e => e.target.style.opacity = '1'}
                    >
                        Verify Email in Settings →
                    </button>
                </div>
            </div>
        );
    }


    const handleMaxAmount = () => {
        const maxAfterFee = availableBalance / 1.015;
        setAmount(maxAfterFee.toFixed(2));
    };

    const handleCopyRef = (id) => {
        const ref = id || refId;
        navigator.clipboard.writeText(ref).catch(() => {});
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleSubmit = async () => {
        setSubmitting(true);
        setSubmitError('');
        try {
            const token = sessionStorage.getItem('token');
            const user = JSON.parse(sessionStorage.getItem('user') || '{}');

            const destination = method === 'crypto'
                ? address
                : `Bank: ${bankName} | Acc: ${accountNumber} | SWIFT: ${routingNumber} | Name: ${accountName}`;

            const response = await fetch(`${API_BASE_URL}/api/withdraw/request`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    userId: user.id,
                    amount: amountNum,
                    method,
                    asset: method === 'crypto' ? selectedCrypto : 'USD',
                    destination,
                })
            });

            const data = await response.json();
            if (!response.ok) {
                setSubmitError(data.message || 'Submission failed. Please try again.');
                return;
            }

            setRefId(data.requestId || 'WD-' + Math.random().toString(36).substring(2, 10).toUpperCase());
            setSubmitted(true);
        } catch {
            setSubmitError('Network error. Please check your connection.');
        } finally {
            setSubmitting(false);
        }
    };

    // --- SUCCESS STATE ---
    if (submitted) {
        return (
            <div style={styles.pageWrapper}>
                <div style={styles.successCard}>
                    <div style={styles.successIconWrapper}>
                        <CheckCircle size={48} color="#10b981" strokeWidth={1.5} />
                    </div>
                    <h2 style={styles.successTitle}>Withdrawal Submitted</h2>
                    <p style={styles.successSub}>Your withdrawal request is under review. Our compliance team will process it within the standard timeframe.</p>

                    <div style={styles.successDetails}>
                        <div style={styles.successRow}>
                            <span style={styles.successLabel}>Amount Requested</span>
                            <span style={styles.successVal}>${amountNum.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                        </div>
                        <div style={styles.successRow}>
                            <span style={styles.successLabel}>Processing Fee (1.5%)</span>
                            <span style={styles.successVal}>-${fee.toFixed(2)}</span>
                        </div>
                        <div style={{ ...styles.successRow, borderTop: '1px solid var(--border-color)', paddingTop: '12px' }}>
                            <span style={{ ...styles.successLabel, fontWeight: 700, color: 'var(--text-main)' }}>Net Amount</span>
                            <span style={{ ...styles.successVal, color: '#10b981', fontWeight: 700, fontSize: '1.1rem' }}>${netAmount.toFixed(2)}</span>
                        </div>
                        <div style={{ ...styles.successRow, borderTop: '1px dotted var(--border-color)', marginTop: '10px', paddingTop: '10px' }}>
                            <span style={styles.successLabel}>Destination</span>
                            <span style={{ ...styles.successVal, fontSize: '0.8rem', wordBreak: 'break-all', maxWidth: '200px', textAlign: 'right', fontFamily: 'monospace' }}>
                                {method === 'crypto' ? address : bankName + ' (' + accountNumber + ')'}
                            </span>
                        </div>
                    </div>

                    <div style={styles.refBox} onClick={() => handleCopyRef(refId)}>
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Reference ID</span>
                        <span style={{ fontWeight: 700, fontFamily: 'monospace', fontSize: '1rem', color: 'var(--text-main)' }}>
                            {refId}
                        </span>
                        {copied ? <CheckCircle size={14} color="#10b981" /> : <Copy size={14} color="var(--text-muted)" />}
                    </div>

                    <button style={styles.backBtn} onClick={() => { setSubmitted(false); setStep(1); setAmount(''); setAddress(''); }}>
                        New Withdrawal Request
                    </button>
                </div>
            </div>
        );
    }

    // --- REVIEW STATE ---
    if (step === 2) {
        return (
            <div style={styles.pageWrapper}>
                <div style={styles.reviewCard}>
                    <div style={styles.reviewHeader}>
                        <div style={styles.reviewIconWrap}>
                            <ShieldCheck size={22} color="#fff" />
                        </div>
                        <div>
                            <h3 style={{ margin: 0, fontWeight: 800, fontSize: '1.1rem', color: 'var(--text-main)' }}>Review & Confirm</h3>
                            <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-muted)' }}>Please verify all details before submitting</p>
                        </div>
                    </div>

                    <div style={styles.reviewBody}>
                        {/* Amount Row */}
                        <div style={styles.reviewRow}>
                            <span style={styles.reviewLabel}>Withdrawal Amount</span>
                            <span style={{ ...styles.reviewVal, fontSize: '1.3rem', fontWeight: 800, color: 'var(--text-main)' }}>
                                ${amountNum.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </span>
                        </div>
                        <div style={styles.reviewRow}>
                            <span style={styles.reviewLabel}>Processing Fee (1.5%)</span>
                            <span style={{ ...styles.reviewVal, color: '#f93c65' }}>-${fee.toFixed(2)}</span>
                        </div>
                        <div style={{ ...styles.reviewRow, background: 'var(--bg-success-soft)', borderRadius: '10px', padding: '14px 16px' }}>
                            <span style={{ ...styles.reviewLabel, color: 'var(--text-success)', fontWeight: 700 }}>You Will Receive</span>
                            <span style={{ ...styles.reviewVal, color: 'var(--text-success)', fontWeight: 800, fontSize: '1.15rem' }}>${netAmount.toFixed(2)}</span>
                        </div>

                        <div style={styles.divider} />

                        <div style={styles.reviewRow}>
                            <span style={styles.reviewLabel}>Method</span>
                            <span style={styles.reviewVal}>{method === 'crypto' ? `${selectedCrypto} (Crypto)` : 'Bank Transfer'}</span>
                        </div>
                        {method === 'crypto' ? (
                            <div style={styles.reviewRow}>
                                <span style={styles.reviewLabel}>Destination Address</span>
                                <span style={{ ...styles.reviewVal, fontFamily: 'monospace', fontSize: '0.8rem', wordBreak: 'break-all' }}>{address}</span>
                            </div>
                        ) : (
                            <>
                                <div style={styles.reviewRow}>
                                    <span style={styles.reviewLabel}>Bank</span>
                                    <span style={styles.reviewVal}>{bankName}</span>
                                </div>
                                <div style={styles.reviewRow}>
                                    <span style={styles.reviewLabel}>Account</span>
                                    <span style={styles.reviewVal}>{accountName} — {accountNumber}</span>
                                </div>
                            </>
                        )}
                        <div style={styles.reviewRow}>
                            <span style={styles.reviewLabel}>Processing Time</span>
                            <span style={{ ...styles.reviewVal, color: '#f59e0b', fontWeight: 600 }}>
                                {method === 'crypto' ? '15 – 60 minutes' : '1 – 3 business days'}
                            </span>
                        </div>
                    </div>

                    <div style={styles.reviewWarning}>
                        <AlertTriangle size={14} color="#92400e" />
                        <span>Withdrawals are irreversible once processed. Ensure destination details are correct.</span>
                    </div>

                    <div style={{ display: 'flex', gap: '12px' }}>
                        <button style={styles.backBtn2} onClick={() => setStep(1)} disabled={submitting}>
                            ← Edit
                        </button>
                        <button style={{ ...styles.confirmBtn, ...(submitting ? { opacity: 0.7 } : {}) }} onClick={handleSubmit} disabled={submitting}>
                            {submitting ? <RefreshCw size={18} style={{ animation: 'spin 1s linear infinite' }} /> : <ShieldCheck size={18} />}
                            {submitting ? 'Submitting...' : 'Confirm Withdrawal'}
                        </button>
                    </div>
                    {submitError && (
                        <div style={{ marginTop: '12px', display: 'flex', alignItems: 'center', gap: '8px', color: '#f93c65', fontSize: '0.83rem', background: '#fff5f5', border: '1px solid #fecaca', borderRadius: '8px', padding: '10px 14px' }}>
                            <AlertTriangle size={14} /> {submitError}
                        </div>
                    )}
                </div>
            </div>
        );
    }

    // --- MAIN FORM STATE ---
    return (
        <div style={styles.pageWrapper}>
            {/* Page Title */}
            <div style={styles.pageTitle}>
                <div style={styles.pageTitleIcon}>
                    <ArrowUpRight size={20} color="#fff" />
                </div>
                <div>
                    <h2 style={{ margin: 0, fontWeight: 800, fontSize: '1.4rem', color: 'var(--text-main)' }}>Withdraw Funds</h2>
                    <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>Transfer your balance to your preferred destination</p>
                </div>
            </div>

            <div style={styles.mainGrid} className="withdrawal-main-grid">
                {/* ===== LEFT PANEL ===== */}
                <div style={styles.leftPanel}>

                    {/* Available Balance Banner */}
                    <div style={styles.balanceBanner}>
                        <div>
                            <div style={styles.balanceLabel}>Available Balance</div>
                            <div style={styles.balanceAmount}>
                                ${availableBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </div>
                        </div>
                        <div style={styles.balanceIcon}>
                            <Wallet size={28} color="#10b981" />
                        </div>
                    </div>

                    {/* Step 1: Withdrawal Method */}
                    <div style={styles.section}>
                        <div style={styles.sectionLabel}>
                            <span style={styles.stepBadge}>1</span>
                            Select Withdrawal Method
                        </div>
                        <div style={{ position: 'relative' }}>
                            <button 
                                className="method-dropdown-btn"
                                onClick={() => setIsMethodDropdownOpen(!isMethodDropdownOpen)}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                    {method === 'crypto' && <Bitcoin size={20} color="#10b981" />}
                                    {method === 'bank' && <Building2 size={20} color="#10b981" />}
                                    <span style={{ fontWeight: 600 }}>
                                        {method === 'crypto' ? 'Cryptocurrency' : 'Bank Transfer'}
                                    </span>
                                </div>
                                <ChevronDown size={18} style={{ transform: isMethodDropdownOpen ? 'rotate(180deg)' : 'rotate(0)', transition: '0.2s' }} />
                            </button>
                            
                            {isMethodDropdownOpen && (
                                <div className="method-dropdown-menu">
                                    <div className="method-dropdown-item" onClick={() => handleMethodSelect('crypto')}>
                                        <Bitcoin size={18} color="#10b981" />
                                        <div>
                                            <div className="method-dropdown-title">Cryptocurrency</div>
                                            <div className="method-dropdown-sub">BTC, ETH, USDT, BNB</div>
                                        </div>
                                    </div>
                                    <div className="method-dropdown-item" onClick={() => handleMethodSelect('bank')}>
                                        <Building2 size={18} color="#10b981" />
                                        <div>
                                            <div className="method-dropdown-title">Bank Transfer</div>
                                            <div className="method-dropdown-sub">Wire / Local ACH</div>
                                        </div>
                                    </div>
                                    <div className="method-dropdown-item" onClick={() => handleMethodSelect('p2p')}>
                                        <Users size={18} color="#3b82f6" />
                                        <div>
                                            <div className="method-dropdown-title">P2P Transfer</div>
                                            <div className="method-dropdown-sub">Withdraw to local bank via merchant</div>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Step 2: Asset (crypto only) */}
                    {method === 'crypto' && (
                        <div style={styles.section}>
                            <div style={styles.sectionLabel}>
                                <span style={styles.stepBadge}>2</span>
                                Select Asset
                            </div>
                            <div style={styles.cryptoGrid}>
                                {CRYPTO_OPTIONS.map(c => (
                                    <div
                                        key={c.id}
                                        style={{
                                            ...styles.cryptoOption,
                                            ...(selectedCrypto === c.id ? { ...styles.cryptoOptionActive, borderColor: c.color } : {})
                                        }}
                                        onClick={() => setSelectedCrypto(c.id)}
                                    >
                                        <div style={{ ...styles.cryptoIcon, color: c.color, background: c.color + '20' }}>
                                            {c.icon}
                                        </div>
                                        <div>
                                            <div style={styles.cryptoSymbol}>{c.symbol}</div>
                                            <div style={styles.cryptoNetwork}>{c.network}</div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Step 3: Amount */}
                    <div style={styles.section}>
                        <div style={styles.sectionLabel}>
                            <span style={styles.stepBadge}>{method === 'bank' ? '2' : '3'}</span>
                            Withdrawal Amount
                        </div>
                        <div style={styles.amountWrapper}>
                            <span style={styles.currencySymbol}>$</span>
                            <input
                                type="number"
                                placeholder="0.00"
                                value={amount}
                                onChange={e => setAmount(e.target.value)}
                                style={{ ...styles.amountInput, color: 'var(--text-main)' }}
                            />
                            <button style={styles.maxBtn} onClick={handleMaxAmount}>MAX</button>
                        </div>
                        {amount && (
                            <div style={styles.amountBreakdown}>
                                <div style={styles.breakdownRow}>
                                    <span>Processing Fee (1.5%)</span>
                                    <span style={{ color: '#f93c65' }}>-${fee.toFixed(2)}</span>
                                </div>
                                <div style={{ ...styles.breakdownRow, fontWeight: 700, color: 'var(--text-main)' }}>
                                    <span>You Receive</span>
                                    <span style={{ color: 'var(--text-success)' }}>${netAmount.toFixed(2)}</span>
                                </div>
                            </div>
                        )}
                        {amountNum > availableBalance && (
                            <div style={styles.errorHint}>
                                <AlertTriangle size={13} /> Insufficient balance
                            </div>
                        )}
                    </div>

                    {/* Step 4: Destination */}
                    <div style={styles.section}>
                        <div style={styles.sectionLabel}>
                            <span style={styles.stepBadge}>{method === 'bank' ? '3' : '4'}</span>
                            Destination Details
                        </div>

                        {method === 'crypto' ? (
                            <div>
                                <label style={styles.inputLabel}>{selectedCryptoObj?.label} Wallet Address ({selectedCryptoObj?.network})</label>
                                <input
                                    type="text"
                                    placeholder={`Enter your ${selectedCrypto} wallet address`}
                                    value={address}
                                    onChange={e => setAddress(e.target.value)}
                                    style={styles.textInput}
                                />
                                {address && address.length < 10 && (
                                    <div style={styles.errorHint}><AlertTriangle size={13} /> Invalid address format</div>
                                )}
                            </div>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                                <div>
                                    <label style={styles.inputLabel}>Bank Name</label>
                                    <input type="text" placeholder="e.g. Chase Bank, Wells Fargo" value={bankName} onChange={e => setBankName(e.target.value)} style={styles.textInput} />
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                                    <div>
                                        <label style={styles.inputLabel}>Account Number / IBAN</label>
                                        <input type="text" placeholder="Account number" value={accountNumber} onChange={e => setAccountNumber(e.target.value)} style={styles.textInput} />
                                    </div>
                                    <div>
                                        <label style={styles.inputLabel}>Routing / SWIFT Code</label>
                                        <input type="text" placeholder="Routing or SWIFT" value={routingNumber} onChange={e => setRoutingNumber(e.target.value)} style={styles.textInput} />
                                    </div>
                                </div>
                                <div>
                                    <label style={styles.inputLabel}>Account Holder Name</label>
                                    <input type="text" placeholder="Full name on bank account" value={accountName} onChange={e => setAccountName(e.target.value)} style={styles.textInput} />
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Submit */}
                    <button
                        style={{ ...styles.submitBtn, ...(canProceed ? {} : styles.submitBtnDisabled) }}
                        disabled={!canProceed}
                        onClick={() => setStep(2)}
                    >
                        Review Withdrawal <ChevronRight size={18} />
                    </button>

                    {/* Withdrawal History */}
                    {(history.length > 0 || historyLoading) && (
                        <div style={styles.section}>
                            <div style={styles.sectionLabel}>
                                <span style={styles.stepBadge}>📋</span>
                                My Withdrawal Requests
                            </div>
                            {historyLoading ? (
                                <LogoLoader size="sm" text="Syncing withdrawal records..." />
                            ) : (
                                <div style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '10px',
                                    maxHeight: '320px',
                                    overflowY: 'auto',
                                    paddingRight: '4px',
                                    scrollbarWidth: 'thin',
                                    scrollbarColor: 'var(--success-green) transparent',
                                }}>
                                    {history.map((h, i) => (
                                        <div key={i} style={styles.historyRow}>
                                            <div>
                                                <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-main)' }}>
                                                    ${Number(h.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                                </div>
                                                <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '2px' }}>
                                                    {h.method === 'crypto' ? `${h.asset} Crypto` : 'Bank Transfer'} · {new Date(h.createdAt).toLocaleDateString()}
                                                </div>
                                            </div>
                                            <span style={{
                                                padding: '4px 10px',
                                                borderRadius: '20px',
                                                fontSize: '0.75rem',
                                                fontWeight: 700,
                                                background: h.status === 'accepted' ? 'var(--bg-success-soft)' : h.status === 'rejected' ? 'var(--bg-danger-soft)' : 'var(--bg-warning-soft)',
                                                color: h.status === 'accepted' ? 'var(--text-success)' : h.status === 'rejected' ? 'var(--text-danger)' : 'var(--text-warning)',
                                            }}>
                                                {h.status.toUpperCase()}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* ===== RIGHT PANEL ===== */}
                <div style={styles.rightPanel}>
                    <div style={styles.infoCard}>
                        <div style={styles.infoCardTitle}>
                            <Zap size={16} color="#f59e0b" fill="#f59e0b" />
                            Processing Times
                        </div>
                        <div style={styles.infoItem}>
                            <div style={styles.infoItemIcon}>₿</div>
                            <div>
                                <div style={styles.infoItemLabel}>Crypto Transfers</div>
                                <div style={styles.infoItemVal}>15 – 60 minutes</div>
                            </div>
                        </div>
                        <div style={styles.infoItem}>
                            <div style={styles.infoItemIcon}>🏦</div>
                            <div>
                                <div style={styles.infoItemLabel}>Bank Wire</div>
                                <div style={styles.infoItemVal}>1 – 3 business days</div>
                            </div>
                        </div>
                    </div>

                    <div style={styles.infoCard}>
                        <div style={styles.infoCardTitle}>
                            <ShieldCheck size={16} color="#10b981" />
                            Limits & Fees
                        </div>
                        <div style={styles.feeRow}>
                            <span>Processing Fee</span>
                            <span style={{ fontWeight: 700 }}>1.5%</span>
                        </div>
                        <div style={styles.feeRow}>
                            <span>Minimum Withdrawal</span>
                            <span style={{ fontWeight: 700 }}>$100</span>
                        </div>
                        <div style={styles.feeRow}>
                            <span>Daily Limit</span>
                            <span style={{ fontWeight: 700 }}>$500,000</span>
                        </div>
                    </div>

                    <div style={styles.infoCard}>
                        <div style={styles.infoCardTitle}>
                            <Info size={16} color="#3b82f6" />
                            Important Notice
                        </div>
                        <p style={styles.noticeText}>
                            All withdrawals are reviewed by our compliance team. Ensure your account is fully verified (KYC) before initiating large transfers.
                        </p>
                        <p style={styles.noticeText}>
                            Double-check wallet addresses — transactions sent to incorrect addresses cannot be reversed.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};

const styles = {
    pageWrapper: {
        padding: '0 1rem 2rem',
        maxWidth: '1100px',
    },
    pageTitle: {
        display: 'flex',
        alignItems: 'center',
        gap: '14px',
        marginBottom: '28px',
    },
    pageTitleIcon: {
        width: '44px',
        height: '44px',
        borderRadius: '12px',
        background: 'linear-gradient(135deg, #10b981, #059669)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
    },
    mainGrid: {
        display: 'grid',
        gridTemplateColumns: '1fr 320px',
        gap: '24px',
        alignItems: 'start',
    },
    leftPanel: {
        display: 'flex',
        flexDirection: 'column',
        gap: '20px',
    },
    rightPanel: {
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        position: 'sticky',
        top: '20px',
    },
    balanceBanner: {
        background: 'var(--sidebar-bg)',
        borderRadius: '16px',
        padding: '22px 24px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        border: '1px solid var(--border-color)',
    },
    balanceLabel: {
        fontSize: '0.8rem',
        color: 'var(--sidebar-text)',
        textTransform: 'uppercase',
        letterSpacing: '0.05em',
        marginBottom: '6px',
    },
    balanceAmount: {
        fontSize: '1.9rem',
        fontWeight: 800,
        color: 'var(--sidebar-text)',
        letterSpacing: '-0.02em',
    },
    balanceIcon: {
        width: '52px',
        height: '52px',
        borderRadius: '14px',
        background: 'rgba(16, 185, 129, 0.15)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
    },
    section: {
        background: 'var(--card-bg)',
        borderRadius: '16px',
        padding: '22px 24px',
        border: '1px solid var(--border-color)',
        boxShadow: 'var(--shadow-sm)',
    },
    sectionLabel: {
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        fontWeight: 700,
        fontSize: '0.9rem',
        color: 'var(--text-main)',
        marginBottom: '16px',
    },
    stepBadge: {
        width: '24px',
        height: '24px',
        borderRadius: '8px',
        background: 'var(--bg-elevated)',
        color: 'var(--text-muted)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: '0.75rem',
        fontWeight: 800,
        flexShrink: 0,
    },
    methodGrid: {
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: '12px',
    },
    methodCard: {
        border: '2px solid var(--border-color)',
        borderRadius: '14px',
        padding: '18px',
        cursor: 'pointer',
        transition: 'all 0.2s ease',
        display: 'flex',
        flexDirection: 'column',
        gap: '6px',
    },
    methodCardActive: {
        borderColor: '#10b981',
        background: 'var(--sidebar-active-bg)',
    },
    methodLabel: {
        fontWeight: 700,
        fontSize: '0.9rem',
        color: 'var(--text-main)',
        marginTop: '4px',
    },
    methodSub: {
        fontSize: '0.75rem',
        color: '#94a3b8',
    },
    cryptoGrid: {
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: '10px',
    },
    cryptoOption: {
        border: '2px solid var(--border-color)',
        borderRadius: '12px',
        padding: '12px 14px',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        transition: 'all 0.2s ease',
    },
    cryptoOptionActive: {
        background: 'var(--bg-elevated)',
    },
    cryptoIcon: {
        width: '36px',
        height: '36px',
        borderRadius: '10px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontWeight: 900,
        fontSize: '1rem',
        flexShrink: 0,
    },
    cryptoSymbol: {
        fontWeight: 800,
        fontSize: '0.85rem',
        color: 'var(--text-main)',
    },
    cryptoNetwork: {
        fontSize: '0.7rem',
        color: '#94a3b8',
    },
    amountWrapper: {
        display: 'flex',
        alignItems: 'center',
        border: '2px solid var(--border-color)',
        borderRadius: '12px',
        padding: '4px 12px',
        background: 'var(--bg-elevated)',
        gap: '8px',
        transition: 'border-color 0.2s',
    },
    currencySymbol: {
        fontSize: '1.3rem',
        fontWeight: 700,
        color: '#94a3b8',
        flexShrink: 0,
    },
    amountInput: {
        flex: 1,
        border: 'none',
        background: 'transparent',
        fontSize: '1.4rem',
        fontWeight: 700,
        color: 'var(--text-main)',
        outline: 'none',
        width: '100%',
    },
    maxBtn: {
        padding: '6px 14px',
        background: '#f1f5f9',
        border: 'none',
        borderRadius: '8px',
        fontSize: '0.75rem',
        fontWeight: 800,
        color: '#10b981',
        cursor: 'pointer',
        flexShrink: 0,
    },
    amountBreakdown: {
        background: 'var(--bg-elevated)',
        borderRadius: '10px',
        padding: '12px 16px',
        marginTop: '12px',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        fontSize: '0.85rem',
    },
    breakdownRow: {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        color: 'var(--text-muted)',
    },
    errorHint: {
        display: 'flex',
        alignItems: 'center',
        gap: '5px',
        fontSize: '0.78rem',
        color: '#f93c65',
        marginTop: '8px',
    },
    inputLabel: {
        display: 'block',
        fontSize: '0.8rem',
        fontWeight: 600,
        color: 'var(--text-muted)',
        marginBottom: '8px',
    },
    textInput: {
        width: '100%',
        padding: '12px 16px',
        border: '2px solid var(--border-color)',
        borderRadius: '12px',
        fontSize: '0.9rem',
        background: 'var(--bg-elevated)',
        outline: 'none',
        color: 'var(--text-main)',
        boxSizing: 'border-box',
        transition: 'border-color 0.2s',
    },
    submitBtn: {
        width: '100%',
        padding: '16px',
        background: 'linear-gradient(135deg, #10b981, #059669)',
        color: '#fff',
        border: 'none',
        borderRadius: '14px',
        fontSize: '1rem',
        fontWeight: 800,
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '8px',
        transition: 'all 0.2s ease',
        boxShadow: '0 4px 20px rgba(16, 185, 129, 0.3)',
    },
    submitBtnDisabled: {
        background: 'var(--bg-elevated)',
        color: 'var(--text-muted)',
        cursor: 'not-allowed',
        boxShadow: 'none',
    },
    infoCard: {
        background: 'var(--card-bg)',
        borderRadius: '16px',
        padding: '18px 20px',
        border: '1px solid var(--border-color)',
        boxShadow: 'var(--shadow-sm)',
    },
    infoCardTitle: {
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        fontWeight: 700,
        fontSize: '0.85rem',
        color: 'var(--text-main)',
        marginBottom: '14px',
        paddingBottom: '10px',
        borderBottom: '1px solid var(--border-color)',
    },
    infoItem: {
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        padding: '10px 0',
        borderBottom: '1px solid #f8fafc',
    },
    infoItemIcon: {
        width: '36px',
        height: '36px',
        background: 'var(--bg-elevated)',
        borderRadius: '10px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: '1rem',
    },
    infoItemLabel: {
        fontSize: '0.8rem',
        color: '#64748b',
        marginBottom: '2px',
    },
    infoItemVal: {
        fontWeight: 700,
        fontSize: '0.9rem',
        color: 'var(--text-main)',
    },
    feeRow: {
        display: 'flex',
        justifyContent: 'space-between',
        fontSize: '0.85rem',
        color: 'var(--text-muted)',
        padding: '8px 0',
        borderBottom: '1px solid var(--border-color)',
    },
    noticeText: {
        fontSize: '0.8rem',
        color: '#64748b',
        lineHeight: 1.6,
        margin: '0 0 8px',
    },
    // Review state styles
    reviewCard: {
        background: 'var(--card-bg)',
        borderRadius: '20px',
        border: '1px solid var(--border-color)',
        boxShadow: 'var(--shadow-md)',
        padding: '28px',
        maxWidth: '560px',
    },
    reviewHeader: {
        display: 'flex',
        alignItems: 'center',
        gap: '14px',
        marginBottom: '24px',
        paddingBottom: '20px',
        borderBottom: '1px solid #f1f5f9',
    },
    reviewIconWrap: {
        width: '44px',
        height: '44px',
        borderRadius: '12px',
        background: 'linear-gradient(135deg, #0f172a, #1e293b)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
    },
    reviewBody: {
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        marginBottom: '20px',
    },
    reviewRow: {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    reviewLabel: {
        fontSize: '0.85rem',
        color: '#64748b',
    },
    reviewVal: {
        fontSize: '0.9rem',
        fontWeight: 600,
        color: 'var(--text-main)',
    },
    divider: {
        height: '1px',
        background: '#f1f5f9',
        margin: '4px 0',
    },
    reviewWarning: {
        display: 'flex',
        alignItems: 'flex-start',
        gap: '8px',
        background: 'var(--bg-warning-soft)',
        border: '1px solid var(--border-warning)',
        borderRadius: '10px',
        padding: '12px 14px',
        fontSize: '0.8rem',
        color: 'var(--text-warning)',
        marginBottom: '20px',
        lineHeight: 1.5,
    },
    backBtn2: {
        padding: '13px 20px',
        background: 'var(--bg-elevated)',
        border: 'none',
        borderRadius: '12px',
        fontSize: '0.9rem',
        fontWeight: 700,
        color: 'var(--text-muted)',
        cursor: 'pointer',
        flexShrink: 0,
    },
    confirmBtn: {
        flex: 1,
        padding: '13px',
        background: 'linear-gradient(135deg, #10b981, #059669)',
        color: '#fff',
        border: 'none',
        borderRadius: '12px',
        fontSize: '0.95rem',
        fontWeight: 800,
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '8px',
        boxShadow: '0 4px 16px rgba(16, 185, 129, 0.3)',
    },
    // Success state styles
    successCard: {
        background: 'var(--card-bg)',
        borderRadius: '20px',
        border: '1px solid var(--border-color)',
        boxShadow: 'var(--shadow-md)',
        padding: '36px',
        maxWidth: '480px',
        textAlign: 'center',
    },
    successIconWrapper: {
        width: '72px',
        height: '72px',
        borderRadius: '50%',
        background: 'var(--bg-success-soft)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        margin: '0 auto 20px',
    },
    successTitle: {
        fontWeight: 800,
        fontSize: '1.4rem',
        color: 'var(--text-main)',
        margin: '0 0 10px',
    },
    successSub: {
        fontSize: '0.88rem',
        color: '#64748b',
        lineHeight: 1.6,
        margin: '0 0 24px',
    },
    successDetails: {
        background: 'var(--bg-elevated)',
        borderRadius: '14px',
        padding: '20px',
        marginBottom: '16px',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
    },
    successRow: {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    successLabel: {
        fontSize: '0.85rem',
        color: '#64748b',
    },
    successVal: {
        fontSize: '0.9rem',
        fontWeight: 600,
        color: 'var(--text-main)',
    },
    refBox: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        background: 'var(--bg-elevated)',
        borderRadius: '10px',
        padding: '12px 16px',
        marginBottom: '24px',
        cursor: 'pointer',
        gap: '8px',
    },
    backBtn: {
        width: '100%',
        padding: '14px',
        background: 'linear-gradient(135deg, #10b981, #059669)',
        color: '#fff',
        border: 'none',
        borderRadius: '12px',
        fontSize: '0.9rem',
        fontWeight: 700,
        cursor: 'pointer',
    },
    historyRow: {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '12px 14px',
        background: 'var(--bg-elevated)',
        borderRadius: '10px',
        border: '1px solid var(--border-color)',
    },
};

export default Withdrawal;
