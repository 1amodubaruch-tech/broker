import React, { useState, useEffect, useCallback } from 'react';
import './p2p withdrawal.css';
import API_BASE_URL from '../config';
import LogoLoader from '../components/LogoLoader';
import {
    ArrowLeft, Star, Clock, CheckCircle2, Shield,
    Building2, Copy, Check, Upload, RefreshCw, Users,
    ChevronRight, AlertTriangle, X, Zap
} from 'lucide-react';

const API = API_BASE_URL;

const P2PWithdrawal = ({ stats, setActiveTab }) => {
    const [step, setStep] = useState(1); // 1=Market, 2=Details, 3=Payment, 4=Done
    const [merchants, setMerchants] = useState([]);
    const [loadingMerchants, setLoadingMerchants] = useState(true);
    const [selectedMerchant, setSelectedMerchant] = useState(null);
    const [amount, setAmount] = useState('');
    const [proofFile, setProofFile] = useState(null);
    const [proofPreview, setProofPreview] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState('');
    const [copied, setCopied] = useState('');
    const [refId, setRefId] = useState('');

    const availableBalance = parseFloat(
        (stats?.accountBalance || '0').toString().replace(/[^0-9.-]+/g, '')
    ) || 0;

    const amountNum = parseFloat(amount) || 0;
    const isAmountValid = amountNum > 0 && amountNum <= availableBalance;

    const fetchMerchants = useCallback(async () => {
        setLoadingMerchants(true);
        try {
            const token = sessionStorage.getItem('token');
            const res = await fetch(`${API}/api/p2p/merchants`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            const data = await res.json();
            setMerchants(Array.isArray(data) ? data : []);
        } catch (err) {
            console.error('Failed to fetch P2P merchants:', err);
            setMerchants([]);
        } finally {
            setLoadingMerchants(false);
        }
    }, []);

    useEffect(() => {
        fetchMerchants();
    }, [fetchMerchants]);

    const handleSelectMerchant = (merchant) => {
        setSelectedMerchant(merchant);
        setStep(2);
    };

    const handleAmountConfirm = () => {
        if (!isAmountValid) return;
        setStep(3);
    };

    const handleCopy = (text, key) => {
        navigator.clipboard.writeText(text);
        setCopied(key);
        setTimeout(() => setCopied(''), 2000);
    };

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onloadend = () => {
            setProofFile(reader.result);
            setProofPreview(reader.result);
        };
        reader.readAsDataURL(file);
    };

    const handleSubmit = async () => {
        if (!proofFile) return setSubmitError('Please upload proof of payment.');
        setSubmitting(true);
        setSubmitError('');
        try {
            const token = sessionStorage.getItem('token');
            const user = JSON.parse(sessionStorage.getItem('user') || '{}');
            const res = await fetch(`${API}/api/p2p/request`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    merchantId: selectedMerchant._id,
                    merchantName: selectedMerchant.name,
                    amount: amountNum,
                    proofImage: proofFile,
                    userId: user.id,
                    userName: user.fullName,
                    userEmail: user.email
                })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.message || 'Submission failed');
            setRefId(data.refId || '#P2P-' + Math.random().toString(36).substring(2, 8).toUpperCase());
            setStep(4);
        } catch (err) {
            setSubmitError(err.message);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="p2p-container">
            {/* Header */}
            <div className="p2p-header">
                <button className="p2p-back-btn" onClick={() => step === 1 ? setActiveTab('Withdrawal') : setStep(s => s - 1)}>
                    <ArrowLeft size={18} />
                    {step === 1 ? 'Back to Withdrawal' : 'Back'}
                </button>
                <div className="p2p-header-info">
                    <h1>P2P Market</h1>
                    <p>Secure peer-to-peer withdrawals via verified merchants</p>
                </div>
                <div className="p2p-balance-chip">
                    Balance: <strong>${availableBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong>
                </div>
            </div>

            {/* Step Indicator */}
            <div className="p2p-steps">
                {['Select Merchant', 'Enter Amount', 'Pay & Upload', 'Confirmed'].map((label, i) => (
                    <div key={i} className={`p2p-step ${step > i + 1 ? 'done' : ''} ${step === i + 1 ? 'active' : ''}`}>
                        <div className="p2p-step-dot">{step > i + 1 ? <Check size={14} /> : i + 1}</div>
                        <span>{label}</span>
                    </div>
                ))}
            </div>

            {/* STEP 1: Merchant Market */}
            {step === 1 && (
                <div className="p2p-market">
                    <div className="p2p-market-header">
                        <div className="p2p-badge"><Users size={14} /> {merchants.length} Active Merchants</div>
                        <button className="p2p-refresh-btn" onClick={fetchMerchants}>
                            <RefreshCw size={15} className={loadingMerchants ? 'spin' : ''} />
                        </button>
                    </div>

                    {loadingMerchants ? (
                        <LogoLoader size="md" text="Locating Verified Merchants" subtext="Connecting to peer-to-peer liquidity network..." />
                    ) : merchants.length === 0 ? (
                        <div className="p2p-empty">
                            <Users size={40} />
                            <h3>No Merchants Available</h3>
                            <p>Check back later or contact support.</p>
                        </div>
                    ) : (
                        <div className="p2p-merchant-list">
                            {merchants.map(m => (
                                <div key={m._id} className="p2p-merchant-card" onClick={() => handleSelectMerchant(m)}>
                                    <div className="p2p-merchant-avatar">
                                        {m.name?.charAt(0).toUpperCase()}
                                    </div>
                                    <div className="p2p-merchant-info">
                                        <div className="p2p-merchant-name">{m.name}</div>
                                        <div className="p2p-merchant-meta">
                                            <span><Star size={12} /> {m.rating || '5.0'}</span>
                                            <span><CheckCircle2 size={12} /> {m.completionRate || '100%'}</span>
                                            <span><Clock size={12} /> {m.time || 'under 15m'}</span>
                                        </div>
                                        <div className="p2p-merchant-bank">
                                            <Building2 size={12} /> {m.bankName}
                                        </div>
                                    </div>
                                    <div className="p2p-merchant-price">
                                        <div className="price-label">Exchange Rate</div>
                                        <div className="price-value">/{Number(m.price).toLocaleString()}$</div>
                                        <button className="p2p-select-btn">Sell <ChevronRight size={14} /></button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* STEP 2: Enter Amount */}
            {step === 2 && selectedMerchant && (
                <div className="p2p-form-card">
                    <div className="p2p-selected-merchant">
                        <div className="p2p-merchant-avatar large">{selectedMerchant.name?.charAt(0)}</div>
                        <div>
                            <div className="p2p-merchant-name">{selectedMerchant.name}</div>
                            <div className="p2p-merchant-meta">
                                <span><Shield size={12} /> Verified Merchant</span>
                                <span><Star size={12} /> {selectedMerchant.rating || '5.0'}</span>
                            </div>
                        </div>
                    </div>

                    <div className="p2p-field-group">
                        <label>Amount to Withdraw (USD)</label>
                        <div className="p2p-amount-wrapper">
                            <span className="p2p-currency-prefix">$</span>
                            <input
                                type="number"
                                placeholder="0.00"
                                value={amount}
                                onChange={e => setAmount(e.target.value)}
                                min="1"
                                max={availableBalance}
                            />
                            <button className="p2p-max-btn" onClick={() => setAmount(availableBalance.toString())}>MAX</button>
                        </div>
                        <div className="p2p-balance-hint">
                            Available: <strong>${availableBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong>
                        </div>
                        {amountNum > availableBalance && (
                            <div className="p2p-error-msg"><AlertTriangle size={14} /> Amount exceeds available balance</div>
                        )}
                    </div>

                    {amountNum > 0 && (
                        <div className="p2p-summary-box">
                            <div className="p2p-summary-row">
                                <span>You send</span>
                                <strong>${amountNum.toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong>
                            </div>
                            <div className="p2p-summary-row">
                                <span>Exchange rate</span>
                                <strong>/{Number(selectedMerchant.price).toLocaleString()}$</strong>
                            </div>
                            <div className="p2p-summary-row total">
                                <span>Merchant pays you</span>
                                <strong className="green">~${(amountNum * 0.985).toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong>
                            </div>
                        </div>
                    )}

                    <div className="p2p-notice">
                        <Zap size={14} />
                        <span>The merchant will send cash to your bank account after you confirm payment.</span>
                    </div>

                    <button className="p2p-continue-btn" disabled={!isAmountValid} onClick={handleAmountConfirm}>
                        Proceed to Payment Details
                    </button>
                </div>
            )}

            {/* STEP 3: Bank Details & Proof Upload */}
            {step === 3 && selectedMerchant && (
                <div className="p2p-form-card">
                    <h3 className="p2p-section-title">Merchant Payment Details</h3>
                    <p className="p2p-section-sub">Transfer <strong>${amountNum.toLocaleString()}</strong> to this account, then upload proof below.</p>

                    <div className="p2p-bank-details">
                        {[
                            { label: 'Bank Name', value: selectedMerchant.bankName, key: 'bank' },
                            { label: 'Account Number', value: selectedMerchant.accountNumber, key: 'accnum' },
                            { label: 'Account Name', value: selectedMerchant.accountName, key: 'accname' },
                        ].map(item => (
                            <div key={item.key} className="p2p-bank-row">
                                <div className="p2p-bank-label">{item.label}</div>
                                <div className="p2p-bank-value">
                                    <span>{item.value}</span>
                                    <button className="p2p-copy-btn" onClick={() => handleCopy(item.value, item.key)}>
                                        {copied === item.key ? <Check size={14} className="copied" /> : <Copy size={14} />}
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="p2p-upload-area">
                        <label className="p2p-upload-label">Upload Proof of Payment</label>
                        <label className="p2p-upload-zone" htmlFor="p2p-proof-upload">
                            {proofPreview ? (
                                <div className="p2p-proof-preview">
                                    <img src={proofPreview} alt="Proof" />
                                    <button className="p2p-remove-proof" onClick={(e) => { e.preventDefault(); setProofFile(null); setProofPreview(null); }}>
                                        <X size={16} /> Remove
                                    </button>
                                </div>
                            ) : (
                                <>
                                    <Upload size={28} />
                                    <span>Click to upload screenshot or receipt</span>
                                    <small>PNG, JPG, JPEG (max 5MB)</small>
                                </>
                            )}
                        </label>
                        <input
                            id="p2p-proof-upload"
                            type="file"
                            accept="image/*"
                            hidden
                            onChange={handleFileChange}
                        />
                    </div>

                    {submitError && (
                        <div className="p2p-error-msg full">
                            <AlertTriangle size={15} /> {submitError}
                        </div>
                    )}

                    <button
                        className="p2p-continue-btn"
                        disabled={!proofFile || submitting}
                        onClick={handleSubmit}
                    >
                        {submitting ? <><RefreshCw size={16} className="spin" /> Submitting...</> : 'Submit P2P Request'}
                    </button>
                </div>
            )}

            {/* STEP 4: Confirmation */}
            {step === 4 && (
                <div className="p2p-success-card">
                    <div className="p2p-success-icon">
                        <CheckCircle2 size={50} />
                    </div>
                    <h2>Request Submitted!</h2>
                    <p>Your P2P withdrawal request has been sent. The admin will verify your payment and process the withdrawal.</p>

                    <div className="p2p-success-details">
                        <div className="p2p-success-row">
                            <span>Reference ID</span>
                            <strong>{refId}</strong>
                        </div>
                        <div className="p2p-success-row">
                            <span>Amount</span>
                            <strong>${amountNum.toLocaleString()}</strong>
                        </div>
                        <div className="p2p-success-row">
                            <span>Merchant</span>
                            <strong>{selectedMerchant?.name}</strong>
                        </div>
                        <div className="p2p-success-row">
                            <span>Status</span>
                            <strong className="pending">⏳ Pending Admin Review</strong>
                        </div>
                    </div>

                    <button className="p2p-continue-btn" onClick={() => setActiveTab('Finance')}>
                        View Transaction History
                    </button>
                    <button className="p2p-back-btn outline" onClick={() => setActiveTab('Withdrawal')}>
                        Back to Withdrawal
                    </button>
                </div>
            )}
        </div>
    );
};

export default P2PWithdrawal;
