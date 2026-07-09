import React, { useState, useEffect, useRef } from 'react';
import './Deposit.css';
import API_BASE_URL from '../../config';
import {
    CreditCard,
    Bitcoin,
    ArrowUpRight,
    Copy,
    CheckCircle2,
    AlertCircle,
    Clock,
    ArrowLeft,
    Loader2,
    Plus
} from 'lucide-react';

// WALLET_ADDRESS is now fetched dynamically from the admin stats
const COUNTDOWN_SECONDS = 15 * 60; // 15 minutes

const Deposit = ({ stats }) => {
    const [amount, setAmount]     = useState('');
    const [method]     = useState('crypto');
    const [copied, setCopied]     = useState(false);
    const [view, setView]         = useState('form');      // 'form' | 'countdown' | 'upload' | 'confirmed' | 'expired'
    const [timeLeft, setTimeLeft] = useState(COUNTDOWN_SECONDS);
    const [submitting, setSubmitting] = useState(false);
    const [depositId, setDepositId]   = useState(null);
    const [error, setError]           = useState('');
    const [proofLoading, setProofLoading] = useState(false);
    const [proofUploaded, setProofUploaded] = useState(false);
    const [showToast, setShowToast] = useState(false);
    const timerRef = useRef(null);

    const user = (() => {
        try { return JSON.parse(sessionStorage.getItem('user')); }
        catch { return null; }
    })();

    // Refresh stats on mount to ensure "immediate" reflection of admin changes
    useEffect(() => {
        if (typeof stats?.refresh === 'function') {
            stats.refresh();
        }
    }, []);

    // Countdown logic
    useEffect(() => {
        if (view === 'countdown') {
            timerRef.current = setInterval(() => {
                setTimeLeft(prev => {
                    if (prev <= 1) {
                        clearInterval(timerRef.current);
                        setView('expired');
                        return 0;
                    }
                    return prev - 1;
                });
            }, 1000);
        }
        return () => clearInterval(timerRef.current);
    }, [view]);

    const formatTime = (secs) => {
        const m = String(Math.floor(secs / 60)).padStart(2, '0');
        const s = String(secs % 60).padStart(2, '0');
        return `${m}:${s}`;
    };

    const handleCopy = () => {
        const addr = stats?.cryptoAddress || "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh";
        navigator.clipboard.writeText(addr);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleInitiate = async () => {
        if (!amount || Number(amount) <= 0) {
            setError('Please enter a valid amount before continuing.');
            return;
        }
        setError('');
        setSubmitting(true);
        try {
            const res = await fetch(`${API_BASE_URL}/api/deposit/initiate`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId: user?.id, amount, method })
            });
            const data = await res.json();
            if (res.ok) {
                setDepositId(data.depositId);
                setTimeLeft(COUNTDOWN_SECONDS);
                setView('countdown');
            } else {
                setError(data.message || 'Could not initiate deposit. Please try again.');
            }
        } catch {
            setError('Network error. Please check your connection.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleConfirm = async () => {
        setSubmitting(true);
        try {
            const res = await fetch(`${API_BASE_URL}/api/deposit/confirm`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ depositId })
            });
            if (res.ok) {
                clearInterval(timerRef.current);
                setView('upload');
            } else {
                const data = await res.json();
                setError(data.message || 'Could not confirm deposit.');
            }
        } catch {
            setError('Network error. Please try again.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleReset = () => {
        clearInterval(timerRef.current);
        setAmount('');
        setView('form');
        setError('');
        setDepositId(null);
        setProofUploaded(false);
        setTimeLeft(COUNTDOWN_SECONDS);
    };

    const handleProofUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        setProofLoading(true);
        try {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = async () => {
                const base64 = reader.result;
                const res = await fetch(`${API_BASE_URL}/api/deposit/upload-proof`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ depositId, proofImage: base64 })
                });

                if (res.ok) {
                    setProofUploaded(true);
                    setShowToast(true);
                    setTimeout(() => setShowToast(false), 5000);
                    setView('confirmed');
                } else {
                    setError('Failed to upload proof. Please try again.');
                }
                setProofLoading(false);
            };
        } catch {
            setError('Error reading file.');
            setProofLoading(false);
        }
    };

    // ─── UPLOAD PROOF VIEW ──────────────────────────────────────────────────
    if (view === 'upload') {
        return (
            <div className="fade-in">
                <div style={{
                    display: 'flex', flexDirection: 'column', alignItems: 'center',
                    justifyContent: 'center', minHeight: '60vh', textAlign: 'center', gap: '20px'
                }}>
                    <div style={{
                        width: '90px', height: '90px', borderRadius: '50%',
                        background: 'rgba(243,186,47,0.1)', display: 'flex',
                        alignItems: 'center', justifyContent: 'center',
                        boxShadow: '0 0 30px rgba(243,186,47,0.15)'
                    }}>
                        <ArrowUpRight size={48} color="var(--primary)" />
                    </div>
                    <h2 style={{ color: 'var(--text-main)', fontWeight: 900, fontSize: '1.8rem', margin: 0 }}>
                        Step 3: Verification
                    </h2>
                    <p style={{ color: 'var(--text-muted)', maxWidth: '420px', lineHeight: 1.7, fontSize: '1.05rem' }}>
                        To finalize your deposit of <strong style={{ color: 'var(--text-main)' }}>${Number(amount).toLocaleString()}</strong>, 
                        please upload a screenshot of your transaction confirmation.
                    </p>

                    <div style={{
                        width: '100%', maxWidth: '400px', background: 'var(--card-bg)', border: '2px dashed var(--border-color)',
                        borderRadius: '16px', padding: '32px', textAlign: 'center', transition: 'all 0.2s'
                    }}>
                        <input
                            type="file"
                            id="deposit-proof"
                            hidden
                            accept="image/*"
                            onChange={handleProofUpload}
                        />
                        <label
                            htmlFor="deposit-proof"
                            style={{
                                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px',
                                padding: '24px', background: 'var(--bg-elevated)', color: 'var(--text-main)',
                                borderRadius: '12px', fontWeight: 700, fontSize: '0.9rem',
                                cursor: proofLoading ? 'not-allowed' : 'pointer',
                                border: '1px solid var(--border-color)'
                            }}
                        >
                            {proofLoading ? <Loader2 size={32} className="spin" /> : <div style={{ background: 'var(--primary)', color: 'var(--text-dark)', padding: '8px', borderRadius: '50%' }}><Plus size={24} /></div>}
                            <span>{proofLoading ? 'Uploading Asset...' : 'Click to Upload Screenshot'}</span>
                        </label>
                        <p style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '16px', marginBottom: 0 }}>
                            JPG, PNG or PDF (Max 5MB)
                        </p>
                    </div>

                    <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                        This is a required step for institutional verification.
                    </p>
                </div>
                <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
            </div>
        );
    }

    // ─── CONFIRMED VIEW ──────────────────────────────────────────────────────
    if (view === 'confirmed') {
        return (
            <div className="fade-in">
                {showToast && (
                    <div className="deposit-toast-success">
                        <div className="toast-icon">✅</div>
                        <div className="toast-content">
                            <strong>Verification Asset Accepted</strong>
                            <span style={{ color: 'var(--text-muted)' }}>Your proof has been successfully transmitted to our settlement nodes.</span>
                        </div>
                    </div>
                )}
                <div style={{
                    display: 'flex', flexDirection: 'column', alignItems: 'center',
                    justifyContent: 'center', minHeight: '60vh', textAlign: 'center', gap: '20px'
                }}>
                    <div style={{
                        width: '90px', height: '90px', borderRadius: '50%',
                        background: 'rgba(16,185,129,0.12)', display: 'flex',
                        alignItems: 'center', justifyContent: 'center',
                        boxShadow: '0 0 30px rgba(16,185,129,0.25)'
                    }}>
                        <CheckCircle2 size={48} color="#10b981" />
                    </div>
                    <h2 style={{ color: 'var(--text-main)', fontWeight: 900, fontSize: '1.8rem', margin: 0 }}>
                        Deposit Received!
                    </h2>
                    <div style={{
                        background: 'var(--bg-success-soft)', border: '1px solid var(--border-success)', borderRadius: '12px',
                        padding: '14px 24px', color: 'var(--text-success)', fontWeight: 600, fontSize: '0.9rem',
                        display: 'flex', alignItems: 'center', gap: '8px'
                    }}>
                        <CheckCircle2 size={18} /> ✅ Transaction assets verified and uploaded.
                    </div>
                    <p style={{ color: 'var(--text-muted)', maxWidth: '420px', lineHeight: 1.7, fontSize: '1rem' }}>
                        Your deposit of <strong style={{ color: 'var(--text-main)' }}>${Number(amount).toLocaleString()}</strong> is
                        now being processed. It will be credited to your vault once confirmed on the network.
                    </p>

                    <div style={{
                        background: 'var(--bg-elevated)', border: '1px solid var(--border-color)', borderRadius: '12px',
                        padding: '14px 24px', color: 'var(--text-muted)', fontWeight: 600, fontSize: '0.9rem'
                    }}>
                        ℹ️ Our admin team will verify your assets shortly.
                    </div>
                    <button
                        onClick={handleReset}
                        style={{
                            marginTop: '10px', padding: '12px 32px', borderRadius: '12px',
                            border: 'none', background: 'var(--primary)', color: 'var(--text-dark)',
                            fontWeight: 700, fontSize: '1rem', cursor: 'pointer'
                        }}
                    >
                        Make Another Deposit
                    </button>
                </div>
            </div>
        );
    }

    // ─── EXPIRED VIEW ────────────────────────────────────────────────────────
    if (view === 'expired') {
        return (
            <div className="fade-in">
                <div style={{
                    display: 'flex', flexDirection: 'column', alignItems: 'center',
                    justifyContent: 'center', minHeight: '60vh', textAlign: 'center', gap: '20px'
                }}>
                    <div style={{
                        width: '90px', height: '90px', borderRadius: '50%',
                        background: 'rgba(239,68,68,0.1)', display: 'flex',
                        alignItems: 'center', justifyContent: 'center'
                    }}>
                        <Clock size={48} color="#ef4444" />
                    </div>
                    <h2 style={{ color: 'var(--text-main)', fontWeight: 900, fontSize: '1.8rem', margin: 0 }}>
                        Deposit Failed
                    </h2>
                    <p style={{ color: 'var(--text-muted)', maxWidth: '380px', lineHeight: 1.7 }}>
                        The 15-minute deposit window has closed and no verification was uploaded. Your deposit failed. Please initiate a new request.
                    </p>
                    <button
                        onClick={handleReset}
                        style={{
                            padding: '12px 32px', borderRadius: '12px', border: 'none',
                            background: 'var(--primary)', color: 'var(--text-dark)', fontWeight: 700,
                            fontSize: '1rem', cursor: 'pointer'
                        }}
                    >
                        Start Again
                    </button>
                </div>
            </div>
        );
    }

    // ─── COUNTDOWN VIEW ──────────────────────────────────────────────────────
    if (view === 'countdown') {
        const pct = (timeLeft / COUNTDOWN_SECONDS) * 100;
        const urgency = timeLeft < 120; // last 2 min

        return (
            <div className="fade-in">
                {/* Header */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '28px' }}>
                    <button
                        onClick={handleReset}
                        style={{ background: 'none', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '6px 10px', cursor: 'pointer', color: 'var(--text-muted)' }}
                    >
                        <ArrowLeft size={18} />
                    </button>
                    <div>
                        <h2 style={{ color: 'var(--text-main)', fontWeight: 900, margin: 0, fontSize: '1.5rem' }}>
                            Complete Your Deposit
                        </h2>
                        <p style={{ color: 'var(--text-muted)', margin: 0, fontSize: '0.875rem' }}>
                            Send <strong style={{ color: 'var(--text-main)' }}>${Number(amount).toLocaleString()}</strong> using the details below within the countdown window
                        </p>
                    </div>
                </div>

                <div className="countdown-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
                    {/* Left – Payment Details */}
                    <div className="deposit-payment-details" style={{
                        background: 'var(--card-bg)', border: '1px solid var(--border-color)', borderRadius: '20px',
                        padding: '2rem', boxShadow: 'var(--shadow-sm)'
                    }}>
                        <h5 style={{ color: 'var(--text-muted)', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '20px' }}>
                            Payment Details
                        </h5>

                        {method === 'crypto' ? (
                            <>
                                <div style={{ textAlign: 'center', marginBottom: '20px' }}>
                                    <div style={{ background: 'var(--bg-body)', display: 'inline-block', padding: '16px', borderRadius: '12px' }}>
                                        <Bitcoin color="var(--primary)" size={64} />
                                    </div>
                                </div>
                                <div style={{ marginBottom: '16px' }}>
                                    <label style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block', marginBottom: '8px' }}>
                                        BTC Deposit Address
                                    </label>
                                    <div style={{
                                        background: 'var(--bg-elevated)', border: '1px solid var(--border-color)',
                                        padding: '12px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px'
                                    }}>
                                        <div style={{ color: 'var(--text-main)', fontSize: '0.8rem', fontWeight: 700, wordBreak: 'break-all', fontFamily: 'monospace', flex: 1 }}>
                                            {stats?.cryptoAddress || "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh"}
                                        </div>
                                        <button onClick={handleCopy} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#f3ba2f', flexShrink: 0 }}>
                                            {copied ? <CheckCircle2 size={18} color="#10b981" /> : <Copy size={18} />}
                                        </button>
                                    </div>
                                </div>
                                <div style={{ background: 'var(--bg-warning-soft)', border: '1px solid var(--border-warning)', borderRadius: '10px', padding: '12px 16px', display: 'flex', gap: '10px' }}>
                                    <AlertCircle size={18} color="var(--text-warning)" style={{ flexShrink: 0, marginTop: '2px' }} />
                                    <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-warning)', lineHeight: 1.5 }}>
                                        Only send <strong>Bitcoin (BTC)</strong> to this address. Other assets will be permanently lost.
                                    </p>
                                </div>
                            </>
                        ) : (
                            <>
                                <div style={{ marginBottom: '16px' }}>
                                    <label style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>Bank Name</label>
                                    <div style={{ fontWeight: 700, color: 'var(--text-main)', fontSize: '1rem' }}>BEX PROTOCOL RESERVE BANK</div>
                                </div>
                                <div style={{ marginBottom: '16px' }}>
                                    <label style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>Account Number</label>
                                    <div style={{ fontWeight: 800, color: '#f3ba2f', fontSize: '1.4rem' }}>0123456789</div>
                                </div>
                                <div style={{ marginBottom: '16px' }}>
                                    <label style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>Reference Code</label>
                                    <div style={{ fontWeight: 800, color: '#10b981', fontSize: '1rem' }}>BEX-{Math.floor(Math.random() * 90000) + 10000}</div>
                                </div>
                                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.6, marginBottom: 0 }}>
                                    Include the reference code in your transfer remarks. Funds are credited once the transfer is confirmed.
                                </p>
                            </>
                        )}
                    </div>

                    {/* Right – Timer + Action */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                        {/* Countdown Card */}
                        <div style={{
                            background: urgency ? '#fef2f2' : 'var(--card-bg)', border: `2px solid ${urgency ? '#fca5a5' : 'var(--border-color)'}`,
                            borderRadius: '20px', padding: '2rem', textAlign: 'center',
                            boxShadow: 'var(--shadow-sm)'
                        }}>
                            <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '12px' }}>
                                Time Remaining
                            </div>
                            <div className="countdown-time-display" style={{
                                fontSize: '3.5rem', fontWeight: 900, letterSpacing: '4px',
                                color: urgency ? '#dc2626' : 'var(--text-main)', lineHeight: 1,
                                fontVariantNumeric: 'tabular-nums'
                            }}>
                                {formatTime(timeLeft)}
                            </div>
                            {/* Progress bar */}
                            <div className="countdown-progress-bar" style={{ marginTop: '16px', background: '#e2e8f0', borderRadius: '10px', height: '6px', overflow: 'hidden' }}>
                                <div style={{
                                    height: '100%', borderRadius: '10px',
                                    width: `${pct}%`,
                                    background: urgency ? '#ef4444' : '#286053',
                                    transition: 'width 1s linear, background 0.3s'
                                }} />
                            </div>
                            <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginTop: '12px', marginBottom: 0 }}>
                                Complete your payment before the window closes
                            </p>
                        </div>

                        {/* Amount Summary */}
                        <div className="deposit-amount-summary" style={{
                            background: 'var(--bg-elevated)', border: '1px solid var(--border-color)', borderRadius: '16px', padding: '1.2rem 1.5rem'
                        }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ color: 'var(--text-muted)', fontWeight: 600, fontSize: '0.9rem' }}>Amount to Send</span>
                                <span style={{ color: 'var(--text-main)', fontWeight: 900, fontSize: '1.4rem' }}>${Number(amount).toLocaleString()}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '8px' }}>
                                <span style={{ color: 'var(--text-muted)', fontWeight: 600, fontSize: '0.9rem' }}>Method</span>
                                <span style={{ color: 'var(--text-main)', fontWeight: 700, fontSize: '0.9rem', textTransform: 'capitalize' }}>{method === 'crypto' ? 'Crypto (BTC)' : 'Bank Wire'}</span>
                            </div>
                        </div>

                        {error && (
                            <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: '10px', padding: '12px 16px', color: '#991b1b', fontSize: '0.85rem', fontWeight: 600 }}>
                                {error}
                            </div>
                        )}

                        {/* Confirm Button */}
                        <button
                            className="countdown-confirm-btn"
                            onClick={handleConfirm}
                            disabled={submitting}
                            style={{
                                padding: '16px', borderRadius: '14px', border: 'none',
                                  background: 'var(--sidebar-active-bg)',
                                  color: 'var(--sidebar-active-text)', fontWeight: 800, fontSize: '1.05rem',
                                cursor: submitting ? 'not-allowed' : 'pointer',
                                opacity: submitting ? 0.7 : 1,
                                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px',
                                boxShadow: '0 8px 20px rgba(40,96,83,0.3)',
                                transition: 'all 0.2s ease'
                            }}
                        >
                            {submitting ? <Loader2 size={20} style={{ animation: 'spin 1s linear infinite' }} /> : <CheckCircle2 size={20} />}
                            {submitting ? 'Processing...' : 'I Have Made This Deposit'}
                        </button>

                        <p style={{ textAlign: 'center', fontSize: '0.78rem', color: '#94a3b8', margin: 0 }}>
                            Only click after you have completed the transfer. Our team will verify your payment.
                        </p>
                    </div>
                </div>

                <style>{`
                    @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
                `}</style>
            </div>
        );
    }

    // ─── FORM VIEW (default) ─────────────────────────────────────────────────
    return (
        <div className="fade-in">
            <div className="bex-terminal-header mb-4">
                <div>
                    <h2 style={{ color: '#f3ba2f', fontWeight: 900, margin: 0 }}>REPLENISH VAULT</h2>
                    <span className="bex-live-tag" style={{ background: 'var(--primary)', color: 'var(--text-dark)' }}>SECURE GATEWAY</span>
                </div>
            </div>

            <div className="row g-4">
                {/* LEFT – Input Section */}
                <div className="col-lg-7">
                    <div className="bex-main-terminal h-100">
                        <h5 style={{ color: 'var(--text-muted)', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '20px' }}>
                            01. Protocol Selection
                        </h5>

                        <div className="d-flex gap-3 mb-4">
                            <div
                                style={{
                                    flex: 1, padding: '16px', borderRadius: '12px',
                                    border: '2px solid #f3ba2f',
                                    background: 'var(--bg-elevated)',
                                    transition: 'all 0.2s'
                                }}
                            >
                                <Bitcoin size={20} color="#f3ba2f" />
                                <div style={{ marginTop: '8px', fontWeight: 700, color: 'var(--text-main)' }}>Crypto Transfer</div>
                                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Bitcoin (BTC) Only</div>
                            </div>
                        </div>

                        <h5 style={{ color: 'var(--text-muted)', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '16px' }}>
                            02. Asset Configuration
                        </h5>

                        <div className="mb-4">
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '8px' }}>
                                Amount (USD)
                            </label>
                            <div className="position-relative">
                                <span style={{ position: 'absolute', top: '50%', left: '14px', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontWeight: 700 }}>$</span>
                                <input
                                    type="number"
                                    className="bex-input ps-5"
                                    placeholder="0.00"
                                    value={amount}
                                    onChange={(e) => { setAmount(e.target.value); setError(''); }}
                                    style={{ color: 'var(--text-main)', background: 'var(--bg-elevated)', border: '1px solid var(--border-color)' }}
                                />
                            </div>
                            <div className="d-flex gap-2 mt-2">
                                {[50000, 100000, 500000].map((val) => (
                                    <button
                                        key={val}
                                        className="btn btn-sm"
                                        onClick={() => setAmount(val)}
                                        style={{
                                            border: '1px solid var(--border-color)', background: 'var(--bg-elevated)',
                                            color: 'var(--text-muted)', fontWeight: 600, fontSize: '0.75rem'
                                        }}
                                    >
                                        +${val.toLocaleString()}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {error && (
                            <div style={{
                                background: '#fef2f2', border: '1px solid #fca5a5',
                                borderRadius: '10px', padding: '10px 14px',
                                color: '#991b1b', fontSize: '0.85rem', fontWeight: 600, marginBottom: '16px'
                            }}>
                                {error}
                            </div>
                        )}

                        <button
                            onClick={handleInitiate}
                            disabled={submitting}
                            className="bex-btn-primary w-100 mt-3 d-flex align-items-center justify-content-center gap-2"
                            style={{ opacity: submitting ? 0.7 : 1, cursor: submitting ? 'not-allowed' : 'pointer' }}
                        >
                            {submitting
                                ? <><Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} /> Processing...</>
                                : <>INITIATE DEPOSIT <ArrowUpRight size={18} /></>
                            }
                        </button>
                    </div>
                </div>

                {/* RIGHT – Instructions */}
                <div className="col-lg-5">
                    <div className="bex-main-terminal h-100">
                        <h5 style={{ color: 'var(--text-muted)', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '20px' }}>
                            System Instructions
                        </h5>

                        <div className="text-center py-3">
                            <div className="mb-4 p-3 d-inline-block rounded-3" style={{ background: '#000' }}>
                                <div style={{ width: '130px', height: '130px', background: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    <Bitcoin color="#f3ba2f" size={60} />
                                </div>
                            </div>

                            <div className="text-start mb-4">
                                <label style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block', marginBottom: '8px' }}>
                                    Deposit Address (BTC)
                                </label>
                                <div style={{
                                    background: 'var(--bg-elevated)', border: '1px solid var(--border-color)', borderRadius: '10px',
                                    padding: '10px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px'
                                }}>
                                    <span style={{ fontSize: '0.78rem', color: 'var(--text-main)', wordBreak: 'break-all' }}>
                                        {stats?.cryptoAddress || "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh"}
                                    </span>
                                    <button onClick={handleCopy} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--primary)', flexShrink: 0 }}>
                                        {copied ? <CheckCircle2 size={18} color="var(--success-green)" /> : <Copy size={18} />}
                                    </button>
                                </div>
                            </div>

                            <div style={{ background: 'var(--bg-warning-soft)', border: '1px solid var(--border-warning)', borderRadius: '10px', padding: '12px 16px', display: 'flex', gap: '10px', textAlign: 'left' }}>
                                <AlertCircle size={18} color="var(--text-warning)" style={{ flexShrink: 0, marginTop: '2px' }} />
                                <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-warning)', lineHeight: 1.5 }}>
                                    Only send <strong>Bitcoin</strong> to this address. Other assets will result in permanent loss of funds.
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <style>{`
                @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
                @keyframes toast-pop-in {
                    0% { transform: translateY(-20px) scale(0.9); opacity: 0; }
                    50% { transform: translateY(10px) scale(1.02); }
                    100% { transform: translateY(0) scale(1); opacity: 1; }
                }
                .deposit-toast-success {
                    position: fixed;
                    top: 24px;
                    right: 24px;
                    background: var(--card-bg);
                    border-left: 4px solid #10b981;
                    padding: 16px 20px;
                    border-radius: 12px;
                    box-shadow: var(--shadow-md);
                    display: flex;
                    align-items: center;
                    gap: 16px;
                    z-index: 9999;
                    animation: toast-pop-in 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
                    min-width: 320px;
                }
                .toast-icon {
                    font-size: 1.5rem;
                    background: var(--bg-elevated);
                    width: 40px;
                    height: 40px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    border-radius: 50%;
                }
                .toast-content {
                    display: flex;
                    flex-direction: column;
                }
                .toast-content strong {
                    color: var(--text-main);
                    font-size: 0.95rem;
                    font-weight: 800;
                }
                .toast-content span {
                    color: var(--text-muted);
                    font-size: 0.8rem;
                }
            `}</style>
        </div>
    );
};

export default Deposit;
