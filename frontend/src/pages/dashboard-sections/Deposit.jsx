import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import './Deposit.css';
import API_BASE_URL from '../../config';
import {
    Bitcoin,
    CreditCard,
    ArrowUpRight,
    Copy,
    CheckCircle2,
    AlertCircle,
    Clock,
    ArrowLeft,
    Loader2,
    UploadCloud,
    ShieldCheck,
    Check,
    Coins,
    Building2,
    QrCode,
    RefreshCw,
    Info,
    ExternalLink
} from 'lucide-react';

const COUNTDOWN_SECONDS = 15 * 60; // 15 minutes window
const P2P_COUNTDOWN_SECONDS = 20 * 60; // 20 minutes window

// ─── CLIENT-SIDE IMAGE COMPRESSION (2026 progressive downscale) ──────────────
// Compresses proof screenshots before sending to the API so they never exceed
// Apache/cPanel/ModSecurity limits. Revokes temporary object URLs to prevent
// memory leaks and keeps text/hashes crisp while staying well under ~350 KB.
const compressProofImage = (fileOrDataUrl, maxW = 850, maxH = 850, quality = 0.72) => {
    return new Promise((resolve) => {
        let objectUrl = null;
        const cleanup = () => {
            if (objectUrl) {
                try { URL.revokeObjectURL(objectUrl); } catch { }
                objectUrl = null;
            }
        };

        try {
            const img = new Image();
            img.onload = () => {
                try {
                    const renderScaled = (source, targetMaxW, targetMaxH, q) => {
                        let w = source.naturalWidth || source.width;
                        let h = source.naturalHeight || source.height;
                        const ratio = Math.min(targetMaxW / w, targetMaxH / h, 1);
                        w = Math.max(1, Math.round(w * ratio));
                        h = Math.max(1, Math.round(h * ratio));

                        const canvas = document.createElement('canvas');
                        canvas.width = w;
                        canvas.height = h;
                        const ctx = canvas.getContext('2d');
                        ctx.fillStyle = '#ffffff';
                        ctx.fillRect(0, 0, w, h);
                        ctx.drawImage(source, 0, 0, w, h);
                        return { dataUrl: canvas.toDataURL('image/jpeg', q), canvas };
                    };

                    let pass = renderScaled(img, maxW, maxH, quality);
                    // Progressive downscale if payload is still too large for flaky mobile / cPanel links
                    if (pass.dataUrl.length > 420 * 1024) {
                        pass = renderScaled(pass.canvas, 640, 640, 0.56);
                    }
                    if (pass.dataUrl.length > 350 * 1024) {
                        pass = renderScaled(pass.canvas, 480, 480, 0.44);
                    }
                    cleanup();
                    resolve(pass.dataUrl);
                } catch {
                    cleanup();
                    resolve(typeof fileOrDataUrl === 'string' ? fileOrDataUrl : null);
                }
            };
            img.onerror = () => {
                cleanup();
                resolve(typeof fileOrDataUrl === 'string' ? fileOrDataUrl : null);
            };

            if (typeof fileOrDataUrl === 'string') {
                img.src = fileOrDataUrl;
            } else if (fileOrDataUrl instanceof Blob || fileOrDataUrl instanceof File) {
                objectUrl = URL.createObjectURL(fileOrDataUrl);
                img.src = objectUrl;
            } else {
                resolve(null);
            }
        } catch {
            cleanup();
            resolve(null);
        }
    });
};

// ─── RESILIENT JSON POST WITH TIMEOUT & TRANSIENT RETRY ──────────────────────
const postJsonWithRetry = async (url, payload, token, { timeoutMs = 30000, retries = 1 } = {}) => {
    let lastError = null;
    for (let attempt = 0; attempt <= retries; attempt++) {
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
        try {
            const res = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    ...(token ? { Authorization: `Bearer ${token}` } : {})
                },
                body: JSON.stringify(payload),
                ...(controller ? { signal: controller.signal } : {})
            });
            if (timer) clearTimeout(timer);
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                const err = new Error(data.message || `Server returned error (${res.status}).`);
                err.status = res.status;
                throw err;
            }
            return data;
        } catch (err) {
            if (timer) clearTimeout(timer);
            lastError = err;
            // Don't retry HTTP 4xx validation/auth errors
            if (err && err.status && err.status >= 400 && err.status < 500) {
                throw err;
            }
            if (attempt < retries) {
                await new Promise(r => setTimeout(r, 900 * (attempt + 1)));
                continue;
            }
        }
    }

    if (lastError?.name === 'AbortError') {
        throw new Error('Upload timed out. Please check your internet connection and try again.');
    }
    const msg = lastError?.message || '';
    if (/failed to fetch|networkerror|load failed/i.test(msg)) {
        throw new Error('Could not reach the server to upload your proof. Please check your connection and try again.');
    }
    throw lastError || new Error('Payment submission failed. Please try again.');
};

const DEFAULT_GATEWAYS = {
    btcAddress: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
    ethAddress: '0x71C8363837918a71018282381284812839218201',
    trcAddress: 'TXj84j9284j2948294829482948294',
    usdtErc20Address: '0x71C8363837918a71018282381284812839218201',
    solAddress: 'So11111111111111111111111111111111111111112',
    bnbAddress: '0x71C8363837918a71018282381284812839218201',
    dogeAddress: 'DH5yaieqoZN36fDVciNyRueRGvGLR3mr7L',
    ltcAddress: 'LTC1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
    xrpAddress: 'rEb8TK3gBgk5auZyyb6328ndiiUMJ59EEg'
};

const CRYPTO_OPTIONS = [
    {
        id: 'BTC',
        name: 'Bitcoin',
        symbol: 'BTC',
        network: 'Bitcoin Native Network',
        badge: 'BTC',
        iconColor: '#f7931a',
        defaultPrice: 65000,
        minDeposit: 50,
        confirmations: '1 Confirmation (~10-15 mins)',
        addressKey: 'btcAddress'
    },
    {
        id: 'ETH',
        name: 'Ethereum',
        symbol: 'ETH',
        network: 'Ethereum (ERC-20)',
        badge: 'ERC-20',
        iconColor: '#627eea',
        defaultPrice: 3500,
        minDeposit: 50,
        confirmations: '12 Confirmations (~3-5 mins)',
        addressKey: 'ethAddress'
    },
    {
        id: 'USDT_TRC20',
        name: 'Tether USD',
        symbol: 'USDT',
        network: 'Tron (TRC-20) — Lowest Fee',
        badge: 'TRC-20',
        iconColor: '#26a17b',
        defaultPrice: 1,
        minDeposit: 30,
        confirmations: '19 Confirmations (~1-2 mins)',
        addressKey: 'trcAddress'
    },
    {
        id: 'USDT_ERC20',
        name: 'Tether USD',
        symbol: 'USDT',
        network: 'Ethereum (ERC-20)',
        badge: 'ERC-20',
        iconColor: '#26a17b',
        defaultPrice: 1,
        minDeposit: 50,
        confirmations: '12 Confirmations (~3-5 mins)',
        addressKey: 'usdtErc20Address'
    },
    {
        id: 'SOL',
        name: 'Solana',
        symbol: 'SOL',
        network: 'Solana Native',
        badge: 'SOL',
        iconColor: '#14f195',
        defaultPrice: 150,
        minDeposit: 30,
        confirmations: '32 Confirmations (~30 secs)',
        addressKey: 'solAddress'
    },
    {
        id: 'BNB',
        name: 'BNB',
        symbol: 'BNB',
        network: 'BNB Smart Chain (BEP-20)',
        badge: 'BEP-20',
        iconColor: '#f3ba2f',
        defaultPrice: 600,
        minDeposit: 30,
        confirmations: '15 Confirmations (~1 min)',
        addressKey: 'bnbAddress'
    },
    {
        id: 'DOGE',
        name: 'Dogecoin',
        symbol: 'DOGE',
        network: 'Dogecoin Network',
        badge: 'DOGE',
        iconColor: '#c2a633',
        defaultPrice: 0.15,
        minDeposit: 20,
        confirmations: '6 Confirmations (~5 mins)',
        addressKey: 'dogeAddress'
    },
    {
        id: 'LTC',
        name: 'Litecoin',
        symbol: 'LTC',
        network: 'Litecoin Network',
        badge: 'LTC',
        iconColor: '#345d9d',
        defaultPrice: 85,
        minDeposit: 30,
        confirmations: '6 Confirmations (~10 mins)',
        addressKey: 'ltcAddress'
    },
    {
        id: 'XRP',
        name: 'Ripple',
        symbol: 'XRP',
        network: 'XRP Ledger',
        badge: 'XRP',
        iconColor: '#23292f',
        defaultPrice: 0.60,
        minDeposit: 30,
        confirmations: '1 Confirmation (~5 secs)',
        addressKey: 'xrpAddress'
    }
];

const PRESET_AMOUNTS = [500, 1000, 2500, 5000, 10000, 25000];

const Deposit = ({ stats, isVerified = true, setActiveTab }) => {
    const navigate = useNavigate();

    // ─── PRIMARY STATE ───────────────────────────────────────────────────────
    const [method, setMethod] = useState('crypto'); // 'crypto' | 'p2p'
    const [selectedCrypto, setSelectedCrypto] = useState(CRYPTO_OPTIONS[0]);
    const [amount, setAmount] = useState('');
    const [txHash, setTxHash] = useState('');
    const [copiedField, setCopiedField] = useState(null);
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [depositId, setDepositId] = useState(null);

    // Crypto Multi-step view: 'configure' | 'payment' | 'proof' | 'confirmed' | 'expired'
    const [view, setView] = useState('configure');
    const [timeLeft, setTimeLeft] = useState(COUNTDOWN_SECONDS);
    const timerRef = useRef(null);

    // Proof file upload state
    const [proofFile, setProofFile] = useState(null);
    const [proofPreview, setProofPreview] = useState(null);
    const [proofLoading, setProofLoading] = useState(false);
    const [liveGateways, setLiveGateways] = useState(() => {
        try {
            const raw = localStorage.getItem('cachedGlobalGateways');
            return raw ? JSON.parse(raw) : null;
        } catch {
            return null;
        }
    });

    // ─── P2P MERCHANT STATE ──────────────────────────────────────────────────
    const [merchants, setMerchants] = useState([]);
    const [selectedMerchant, setSelectedMerchant] = useState(null);
    const [merchantRequestId, setMerchantRequestId] = useState(null);
    const [merchantRequestStatus, setMerchantRequestStatus] = useState('idle'); // idle | waiting | assigned | none
    const [merchantRequestTimer, setMerchantRequestTimer] = useState(30);
    const [merchantNotice, setMerchantNotice] = useState('');
    const [merchantError, setMerchantError] = useState('');
    const merchantTimerRef = useRef(null);

    const user = useMemo(() => {
        try {
            const raw = sessionStorage.getItem('user') || localStorage.getItem('user');
            return raw ? JSON.parse(raw) : null;
        }
        catch { return null; }
    }, []);

    const getAuthToken = () => {
        return sessionStorage.getItem('token') || localStorage.getItem('token') || '';
    };

    // ─── REFRESH STATS & FETCH LIVE GATEWAYS ON MOUNT ────────────────────────
    useEffect(() => {
        if (!isVerified) return;
        if (typeof stats?.refresh === 'function') {
            stats.refresh();
        }
        fetchMerchants();
        loadMerchantRequest();

        // Directly query latest synchronized gateways from backend to ensure immediate reflection
        const token = sessionStorage.getItem('token') || localStorage.getItem('token');
        const loggedInUser = user || (() => {
            try { return JSON.parse(sessionStorage.getItem('user') || localStorage.getItem('user') || '{}'); }
            catch { return {}; }
        })();
        const uid = loggedInUser?.id || loggedInUser?._id;
        const url = uid
            ? `${API_BASE_URL}/api/dashboard-stats?userId=${uid}&t=${Date.now()}`
            : `${API_BASE_URL}/api/dashboard-stats?t=${Date.now()}`;

        fetch(url, {
            headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) }
        })
            .then(res => res.ok ? res.json() : null)
            .then(data => {
                if (data) {
                    setLiveGateways(data);
                    try {
                        localStorage.setItem('cachedGlobalGateways', JSON.stringify(data));
                    } catch { }
                }
            })
            .catch(() => { });
    }, []);

    // ─── RESOLVE DYNAMIC CRYPTO WALLET ADDRESS ───────────────────────────────
    const resolvedCryptoAddress = useMemo(() => {
        let cached = {};
        try {
            const raw = localStorage.getItem('cachedGlobalGateways');
            if (raw) cached = JSON.parse(raw);
        } catch { }

        const key = selectedCrypto?.addressKey;
        if (!key) return DEFAULT_GATEWAYS.btcAddress;

        const getVal = (prop) => {
            const live = liveGateways && liveGateways[prop];
            if (live && typeof live === 'string' && live.trim() !== '') return live.trim();
            const s = stats && stats[prop];
            if (s && typeof s === 'string' && s.trim() !== '') return s.trim();
            const c = cached && cached[prop];
            if (c && typeof c === 'string' && c.trim() !== '') return c.trim();
            return null;
        };

        // Specific currency address resolution with distinct, per-currency fallbacks (never cross-pollute to BTC)
        if (key === 'btcAddress') {
            return getVal('btcAddress') || getVal('cryptoAddress') || DEFAULT_GATEWAYS.btcAddress;
        }
        if (key === 'ethAddress') {
            return getVal('ethAddress') || DEFAULT_GATEWAYS.ethAddress;
        }
        if (key === 'trcAddress') {
            return getVal('trcAddress') || DEFAULT_GATEWAYS.trcAddress;
        }
        if (key === 'usdtErc20Address') {
            return getVal('usdtErc20Address') || getVal('ethAddress') || DEFAULT_GATEWAYS.usdtErc20Address;
        }
        if (key === 'solAddress') {
            return getVal('solAddress') || DEFAULT_GATEWAYS.solAddress;
        }
        if (key === 'bnbAddress') {
            return getVal('bnbAddress') || DEFAULT_GATEWAYS.bnbAddress;
        }
        if (key === 'dogeAddress') {
            return getVal('dogeAddress') || DEFAULT_GATEWAYS.dogeAddress;
        }
        if (key === 'ltcAddress') {
            return getVal('ltcAddress') || DEFAULT_GATEWAYS.ltcAddress;
        }
        if (key === 'xrpAddress') {
            return getVal('xrpAddress') || DEFAULT_GATEWAYS.xrpAddress;
        }

        return getVal(key) || DEFAULT_GATEWAYS[key] || DEFAULT_GATEWAYS.btcAddress;
    }, [stats, liveGateways, selectedCrypto]);

    // ─── ESTIMATE CRYPTO CONVERSION ──────────────────────────────────────────
    const estimatedCryptoAmount = useMemo(() => {
        const parsed = parseFloat(amount);
        if (!parsed || isNaN(parsed) || parsed <= 0) return '0.00000000';
        const price = selectedCrypto.defaultPrice || 1;
        const converted = parsed / price;
        return converted > 1 ? converted.toFixed(4) : converted.toFixed(6);
    }, [amount, selectedCrypto]);

    // ─── TIMER LOGIC FOR PAYMENT WINDOW ──────────────────────────────────────
    useEffect(() => {
        if (view === 'payment') {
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

    const handleCopyText = (text, fieldName) => {
        if (!text) return;
        navigator.clipboard.writeText(text);
        setCopiedField(fieldName);
        setTimeout(() => setCopiedField(null), 2000);
    };

    // ─── P2P MERCHANT DATA & POLLING ─────────────────────────────────────────
    const fetchMerchants = async () => {
        const token = getAuthToken();
        try {
            const res = await fetch(`${API_BASE_URL}/api/p2p/merchants`, {
                headers: {
                    'Content-Type': 'application/json',
                    ...(token ? { Authorization: `Bearer ${token}` } : {})
                }
            });
            const data = await res.json();
            if (res.ok && Array.isArray(data)) {
                setMerchants(data);
                return data;
            }
            return [];
        } catch {
            return [];
        }
    };

    const loadMerchantRequest = async () => {
        const token = getAuthToken();
        if (!token) return;

        try {
            const res = await fetch(`${API_BASE_URL}/api/p2p/merchant-request`, {
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`
                }
            });
            const data = await res.json();
            if (!res.ok || !data) return;

            if (data.status === 'fulfilled' && data.merchantName) {
                setSelectedMerchant({
                    name: data.merchantName,
                    bankName: data.merchantBankName,
                    accountName: data.merchantAccountName,
                    accountNumber: data.merchantAccountNumber,
                    price: data.merchantPrice
                });
                setMerchantRequestStatus('assigned');
                setMerchantRequestId(data._id);
                if (data.amount && (!amount || Number(amount) <= 0)) {
                    setAmount(String(data.amount));
                }
                setMerchantNotice('A verified merchant has been assigned to your deposit.');
            } else if (data.status === 'pending') {
                setMerchantRequestStatus('waiting');
                setMerchantRequestId(data._id);
                if (data.amount && (!amount || Number(amount) <= 0)) {
                    setAmount(String(data.amount));
                }
                setMerchantNotice('Locating an available merchant matching your deposit amount...');
            }
        } catch (err) {
            console.error('Load merchant request failed', err);
        }
    };

    // Poll merchant request status if waiting
    useEffect(() => {
        if (!merchantRequestId || merchantRequestStatus !== 'waiting') return;

        let mounted = true;
        const pollRequest = async () => {
            try {
                const token = sessionStorage.getItem('token');
                const res = await fetch(`${API_BASE_URL}/api/p2p/merchant-request`, {
                    headers: {
                        'Content-Type': 'application/json',
                        ...(token ? { Authorization: `Bearer ${token}` } : {})
                    }
                });
                const data = await res.json();
                if (!mounted) return;

                if (!res.ok || !data || data.message === 'No merchant request found.') {
                    setSelectedMerchant(null);
                    setMerchantRequestStatus('idle');
                    setMerchantRequestId(null);
                    return;
                }

                if (data.status === 'fulfilled' && data.merchantName) {
                    setSelectedMerchant({
                        name: data.merchantName,
                        bankName: data.merchantBankName,
                        accountName: data.merchantAccountName,
                        accountNumber: data.merchantAccountNumber,
                        price: data.merchantPrice
                    });
                    setMerchantRequestStatus('assigned');
                    setMerchantNotice('Merchant assigned! Transfer to the account below.');
                }
            } catch (err) {
                console.error('Merchant request poll failed', err);
            }
        };

        const interval = setInterval(pollRequest, 3000);
        return () => {
            mounted = false;
            clearInterval(interval);
        };
    }, [merchantRequestId, merchantRequestStatus]);

    const handleRequestMerchant = async () => {
        const numAmount = Number(amount);
        if (!numAmount || isNaN(numAmount) || numAmount <= 0) {
            setMerchantError('Please enter a valid deposit amount first.');
            return;
        }

        setMerchantError('');
        setMerchantNotice('Transmitting request to P2P Management...');
        setMerchantRequestStatus('waiting');
        setSelectedMerchant(null);

        try {
            const token = getAuthToken();
            const res = await fetch(`${API_BASE_URL}/api/p2p/merchant-request`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...(token ? { Authorization: `Bearer ${token}` } : {})
                },
                body: JSON.stringify({ amount: numAmount, forceNew: true })
            });
            const data = await res.json();
            if (!res.ok) {
                setMerchantRequestStatus('idle');
                setMerchantError(data.message || 'Unable to allocate a merchant. Please try again.');
            } else {
                setMerchantRequestId(data.requestId || data._id);
                setMerchantRequestStatus('waiting');
                setMerchantNotice('Merchant request active in P2P Management. An admin will assign a merchant shortly.');
            }
        } catch {
            setMerchantRequestStatus('idle');
            setMerchantError('Network error while requesting merchant.');
        }
    };

    const handleCancelMerchantRequest = async () => {
        try {
            const token = getAuthToken();
            await fetch(`${API_BASE_URL}/api/p2p/merchant-request`, {
                method: 'DELETE',
                headers: {
                    'Content-Type': 'application/json',
                    ...(token ? { Authorization: `Bearer ${token}` } : {})
                }
            });
        } catch (err) {
            console.warn('Failed to delete pending request', err);
        }
        setMerchantRequestStatus('idle');
        setMerchantRequestId(null);
        setSelectedMerchant(null);
        setMerchantNotice('');
        setMerchantError('');
    };

    // ─── INITIATE CRYPTO DEPOSIT ─────────────────────────────────────────────
    const handleInitiateCryptoDeposit = async () => {
        const numAmount = parseFloat(amount);
        if (!numAmount || isNaN(numAmount) || numAmount < (selectedCrypto.minDeposit || 20)) {
            setError(`Minimum deposit for ${selectedCrypto.name} is $${selectedCrypto.minDeposit || 20}.`);
            return;
        }

        setError('');
        setSubmitting(true);
        try {
            const token = getAuthToken();
            const data = await postJsonWithRetry(
                `${API_BASE_URL}/api/deposit/initiate`,
                {
                    userId: user?.id || user?._id,
                    amount: numAmount,
                    method: 'crypto',
                    cryptoSymbol: selectedCrypto.symbol,
                    network: selectedCrypto.network
                },
                token,
                { timeoutMs: 25000, retries: 1 }
            );
            setDepositId(data.depositId);
            setTimeLeft(COUNTDOWN_SECONDS);
            setView('payment');
        } catch (err) {
            setError(err.message || 'Could not initiate deposit. Please try again.');
        } finally {
            setSubmitting(false);
        }
    };

    // ─── PROOF UPLOAD HANDLER ────────────────────────────────────────────────
    const handleProofFileChange = (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;

        const isImage = file.type && file.type.startsWith('image/');
        const maxSizeBytes = isImage ? 10 * 1024 * 1024 : 4 * 1024 * 1024;
        if (file.size > maxSizeBytes) {
            setError(isImage
                ? 'Image size exceeds 10MB. Please choose a smaller file.'
                : 'PDF size exceeds 4MB. Please upload a screenshot image or smaller PDF.');
            return;
        }

        if (proofPreview && proofPreview.startsWith('blob:')) {
            try { URL.revokeObjectURL(proofPreview); } catch { }
        }

        setProofFile(file);
        const previewUrl = URL.createObjectURL(file);
        setProofPreview(previewUrl);
        setError('');
    };

    const handleUploadAndSubmitProof = async () => {
        const cleanTxHash = (txHash || '').trim();
        if (!proofFile && !cleanTxHash) {
            setError(method === 'p2p'
                ? 'Please select and upload your bank transfer slip before submitting.'
                : 'Please upload a receipt screenshot or enter your transaction hash.'
            );
            return;
        }

        setProofLoading(true);
        setError('');

        const submitProofPayload = async (base64Image) => {
            const token = getAuthToken();
            const targetUserId = user?.id || user?._id || (() => {
                try {
                    const u = JSON.parse(sessionStorage.getItem('user') || localStorage.getItem('user') || '{}');
                    return u.id || u._id;
                } catch { return null; }
            })();

            try {
                // Single authoritative upload call — updates existing deposit OR creates a new one
                // with the proof image and full deposit metadata attached.
                const upData = await postJsonWithRetry(
                    `${API_BASE_URL}/api/deposit/upload-proof`,
                    {
                        depositId: depositId || undefined,
                        userId: targetUserId || undefined,
                        amount: Number(amount) || 0,
                        method: method === 'p2p' ? 'bank' : 'crypto',
                        proofImage: base64Image || undefined,
                        txHash: cleanTxHash || undefined,
                        merchantRequestId: merchantRequestId || undefined,
                        network: selectedCrypto?.network || undefined,
                        cryptoSymbol: selectedCrypto?.symbol || undefined
                    },
                    token,
                    { timeoutMs: 35000, retries: 1 }
                );

                const activeDepId = upData.depositId || upData.deposit?._id || depositId;
                if (activeDepId) {
                    setDepositId(activeDepId);
                    // Non-blocking confirmation signal for legacy listeners
                    fetch(`${API_BASE_URL}/api/deposit/confirm`, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            ...(token ? { Authorization: `Bearer ${token}` } : {})
                        },
                        body: JSON.stringify({ depositId: activeDepId })
                    }).catch(() => { });
                }

                // Transition to confirmation success view ONLY after server confirmed receipt
                clearInterval(timerRef.current);
                setProofLoading(false);
                setView('confirmed');
            } catch (err) {
                console.error('[Deposit] Submission error:', err);
                setError(err.message || 'Payment submission failed. Please try again.');
                setProofLoading(false);
            }
        };

        if (proofFile) {
            const isImage = !proofFile.type || proofFile.type.startsWith('image/');
            if (isImage) {
                // Compress directly from the File object for lowest memory usage and fastest mobile upload
                const compressed = await compressProofImage(proofFile);
                if (compressed) {
                    await submitProofPayload(compressed);
                    return;
                }
            }

            const reader = new FileReader();
            reader.onerror = () => {
                setError('Failed to read file from your device. Please try another screenshot or image.');
                setProofLoading(false);
            };
            reader.onload = async () => {
                const payload = isImage ? await compressProofImage(reader.result) : reader.result;
                await submitProofPayload(payload || reader.result);
            };
            reader.readAsDataURL(proofFile);
        } else {
            await submitProofPayload(null);
        }
    };

    const handleResetFlow = () => {
        clearInterval(timerRef.current);
        setView('configure');
        setError('');
        setDepositId(null);
        setAmount('');
        setTxHash('');
        setProofFile(null);
        setProofPreview(null);
        setTimeLeft(COUNTDOWN_SECONDS);
        setSubmitting(false);
        setProofLoading(false);
        if (typeof stats?.refresh === 'function') stats.refresh();
    };

    // QR Code URL generator using safe public QR API
    const qrCodeUrl = useMemo(() => {
        return `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(resolvedCryptoAddress)}&margin=10`;
    }, [resolvedCryptoAddress]);

    // ─── VERIFICATION WALL (placed after all hooks to satisfy Rules of Hooks) ─
    if (!isVerified) {
        return (
            <div className="deposit-locked-wrapper">
                <div className="deposit-locked-card">
                    <div className="deposit-locked-icon">🔒</div>
                    <h2>Email Verification Required</h2>
                    <p>
                        To protect your account security and comply with international financial regulations,
                        you must verify your email address before initiating deposits.
                    </p>
                    <button
                        className="deposit-verify-cta-btn"
                        onClick={() => setActiveTab && setActiveTab('Setting')}
                    >
                        Verify Email in Settings →
                    </button>
                </div>
            </div>
        );
    }

    // ─── RENDER: PAYMENT CONFIRMED / SUBMITTED SCREEN ────────────────────────
    if (view === 'confirmed') {
        return (
            <div className="deposit-page-fade">
                <div className="deposit-success-card">
                    <div className="deposit-success-glow"></div>
                    <div className="deposit-success-badge-circle">
                        <Check size={42} />
                    </div>
                    <h2 className="deposit-success-title">Deposit Submitted</h2>
                    <p className="deposit-success-subtitle">
                        Your deposit of <strong style={{ color: 'var(--text-main, #ffffff)' }}>${Number(amount).toLocaleString()} USD</strong> {method === 'crypto' ? `(${selectedCrypto.name})` : '(P2P Bank Wire)'} has been received and is queued for verification.
                    </p>

                    <div className="deposit-timeline-card">
                        <div className="timeline-step done">
                            <div className="timeline-dot"><Check size={14} /></div>
                            <div className="timeline-info">
                                <strong>Payment Initiated</strong>
                                <span>Request recorded on system ledger</span>
                            </div>
                        </div>
                        <div className="timeline-step active">
                            <div className="timeline-dot"><Loader2 size={14} className="spin" /></div>
                            <div className="timeline-info">
                                <strong>Verification in Progress</strong>
                                <span>{method === 'crypto' ? 'Awaiting blockchain confirmations' : 'Merchant verifying bank transaction'}</span>
                            </div>
                        </div>
                        <div className="timeline-step pending">
                            <div className="timeline-dot">3</div>
                            <div className="timeline-info">
                                <strong>Balance Credited</strong>
                                <span>Funds immediately accessible in trading account</span>
                            </div>
                        </div>
                    </div>

                    <div className="deposit-success-actions">
                        <button
                            className="deposit-primary-btn"
                            onClick={() => {
                                if (setActiveTab) setActiveTab('Dashboard');
                                else navigate('/dashboard');
                            }}
                        >
                            Return to Dashboard
                        </button>
                        <button className="deposit-secondary-btn" onClick={handleResetFlow}>
                            Initiate Another Deposit
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    // ─── RENDER: EXPIRED SCREEN ──────────────────────────────────────────────
    if (view === 'expired') {
        return (
            <div className="deposit-page-fade">
                <div className="deposit-expired-card">
                    <div className="deposit-expired-icon"><Clock size={40} /></div>
                    <h2>Deposit Window Expired</h2>
                    <p>
                        The 15-minute transaction window for this session has closed.
                        Please start a new deposit to receive a fresh rate and address lock.
                    </p>
                    <button className="deposit-primary-btn" onClick={handleResetFlow}>
                        Start New Deposit
                    </button>
                </div>
            </div>
        );
    }

    // ─── RENDER: PROOF UPLOAD SCREEN (FOR CRYPTO) ────────────────────────────
    if (view === 'proof') {
        return (
            <div className="deposit-page-fade">
                <div className="deposit-header-row">
                    <button className="deposit-back-btn" onClick={() => setView('payment')}>
                        <ArrowLeft size={18} /> Back
                    </button>
                    <div>
                        <h2 className="deposit-main-title">Step 2: Submit Payment Proof</h2>
                        <p className="deposit-main-desc">
                            Provide your transfer receipt screenshot or transaction hash for instant confirmation.
                        </p>
                    </div>
                </div>

                <div className="deposit-proof-container">
                    <div className="deposit-proof-card">
                        <div className="deposit-amount-pill-preview">
                            <span>Amount to Verify</span>
                            <strong>${Number(amount).toLocaleString()} USD ({estimatedCryptoAmount} {selectedCrypto.symbol})</strong>
                        </div>

                        {/* File Upload Box */}
                        <div className="deposit-dropzone-box">
                            <input
                                type="file"
                                id="crypto-proof-upload"
                                accept="image/*,.pdf"
                                onChange={handleProofFileChange}
                                style={{ display: 'none' }}
                            />
                            <label htmlFor="crypto-proof-upload" className="deposit-dropzone-label">
                                {proofPreview ? (
                                    <div className="deposit-preview-wrap">
                                        <img src={proofPreview} alt="Receipt Preview" className="deposit-proof-img" />
                                        <span className="deposit-change-photo-tag">Click to Change Receipt</span>
                                    </div>
                                ) : (
                                    <div className="deposit-dropzone-empty">
                                        <div className="dropzone-icon-bubble">
                                            <UploadCloud size={32} />
                                        </div>
                                        <strong>Click or Drag Transfer Receipt Here</strong>
                                        <span>Supports JPG, PNG, WEBP, PDF (Max 8MB)</span>
                                    </div>
                                )}
                            </label>
                        </div>

                        {/* Optional TxID Input */}
                        <div className="deposit-input-group mt-3">
                            <label className="deposit-field-label">Transaction Hash / TxID (Optional)</label>
                            <input
                                type="text"
                                className="deposit-text-input"
                                placeholder="e.g. 4a5e1e4baab89f3a32518a88c31bc87f618f76673e2cc77ab2127b7afdeda33b"
                                value={txHash}
                                onChange={(e) => setTxHash(e.target.value)}
                            />
                            <span className="deposit-input-hint">Providing a TxID accelerates on-chain validation speed.</span>
                        </div>

                        {error && <div className="deposit-error-banner"><AlertCircle size={16} /> {error}</div>}

                        <button
                            className="deposit-primary-btn w-100 mt-4"
                            onClick={handleUploadAndSubmitProof}
                            disabled={proofLoading || (!proofFile && !txHash)}
                        >
                            {proofLoading ? (
                                <><Loader2 size={18} className="spin" /> Verifying Payment...</>
                            ) : (
                                <><CheckCircle2 size={18} /> Confirm Payment & Submit Proof</>
                            )}
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    // ─── RENDER: PAYMENT / ADDRESS DISPLAY SCREEN (FOR CRYPTO) ───────────────
    if (view === 'payment') {
        const pct = (timeLeft / COUNTDOWN_SECONDS) * 100;
        const isUrgent = timeLeft < 180; // under 3 mins

        return (
            <div className="deposit-page-fade">
                <div className="deposit-header-row">
                    <button className="deposit-back-btn" onClick={() => setView('configure')}>
                        <ArrowLeft size={18} /> Back
                    </button>
                    <div>
                        <h2 className="deposit-main-title">Step 1: Send {selectedCrypto.name}</h2>
                        <p className="deposit-main-desc">
                            Transfer exact amount to the official wallet address within the security window.
                        </p>
                    </div>
                </div>

                <div className="deposit-payment-grid">
                    {/* Left Column: Address & QR Code */}
                    <div className="deposit-payment-left-card">
                        <div className="deposit-crypto-header-pill">
                            <div className="crypto-badge-icon" style={{ background: `${selectedCrypto.iconColor}20`, color: selectedCrypto.iconColor }}>
                                <Bitcoin size={24} />
                            </div>
                            <div>
                                <div className="crypto-pill-title">{selectedCrypto.name} ({selectedCrypto.symbol})</div>
                                <span className="crypto-pill-network">{selectedCrypto.network}</span>
                            </div>
                        </div>

                        {/* QR Code Container */}
                        <div className="deposit-qr-wrapper">
                            <img src={qrCodeUrl} alt="Deposit Address QR" className="deposit-qr-image" />
                            <div className="deposit-qr-scan-label">
                                <QrCode size={14} /> Scan with mobile wallet (Binance, Trust, MetaMask, etc.)
                            </div>
                        </div>

                        {/* Wallet Address Box */}
                        <div className="deposit-address-field-wrap">
                            <label className="deposit-field-label">Official Deposit Address ({selectedCrypto.badge})</label>
                            <div className="deposit-address-box">
                                <span className="address-hash-text">{resolvedCryptoAddress}</span>
                                <button
                                    className="deposit-copy-btn"
                                    onClick={() => handleCopyText(resolvedCryptoAddress, 'cryptoAddress')}
                                    title="Copy Address"
                                >
                                    {copiedField === 'cryptoAddress' ? (
                                        <><Check size={16} color="#10b981" /> Copied</>
                                    ) : (
                                        <><Copy size={16} /> Copy</>
                                    )}
                                </button>
                            </div>
                        </div>

                        {/* Safety Notice */}
                        <div className="deposit-safety-notice">
                            <AlertCircle size={18} />
                            <p>
                                Only send <strong>{selectedCrypto.name}</strong> on the <strong>{selectedCrypto.network}</strong>.
                                Sending any other asset or utilizing wrong networks will result in permanent loss.
                            </p>
                        </div>
                    </div>

                    {/* Right Column: Timer, Summary & Proceed Action */}
                    <div className="deposit-payment-right-col">
                        {/* Countdown Timer */}
                        <div className={`deposit-timer-card ${isUrgent ? 'urgent' : ''}`}>
                            <span className="timer-card-label">Time Remaining to Complete</span>
                            <div className="timer-digital-display">{formatTime(timeLeft)}</div>
                            <div className="timer-progress-track">
                                <div className="timer-progress-fill" style={{ width: `${pct}%` }}></div>
                            </div>
                            <p className="timer-sub-text">Rates and address allocation are locked for this session.</p>
                        </div>

                        {/* Transaction Summary Card */}
                        <div className="deposit-summary-card">
                            <h4 className="summary-title">Transaction Details</h4>
                            <div className="summary-row">
                                <span>Deposit Amount (USD)</span>
                                <strong>${Number(amount).toLocaleString()} USD</strong>
                            </div>
                            <div className="summary-row">
                                <span>Estimated Crypto</span>
                                <strong style={{ color: 'var(--primary, #2ebd67)' }}>
                                    {estimatedCryptoAmount} {selectedCrypto.symbol}
                                </strong>
                            </div>
                            <div className="summary-row">
                                <span>Network</span>
                                <span>{selectedCrypto.badge}</span>
                            </div>
                            <div className="summary-row">
                                <span>Required Confirmations</span>
                                <span>{selectedCrypto.confirmations}</span>
                            </div>
                            <div className="summary-row">
                                <span>Deposit Fee</span>
                                <span className="free-badge">0.00% FREE</span>
                            </div>
                        </div>

                        {error && <div className="deposit-error-banner">{error}</div>}

                        {/* Button to Proceed to Step 2 */}
                        <button
                            className="deposit-primary-btn w-100"
                            onClick={() => setView('proof')}
                        >
                            <CheckCircle2 size={18} /> I Have Transferred the Funds →
                        </button>
                        <p className="deposit-sub-hint-text">
                            Click above once your transfer is broadcasted to upload your screenshot receipt.
                        </p>
                    </div>
                </div>
            </div>
        );
    }

    // ─── RENDER: DEFAULT CONFIGURE VIEW (CRYPTO & P2P TABS) ──────────────────
    return (
        <div className="deposit-page-fade">
            {/* Top Page Header */}
            <div className="deposit-top-header">
                <div>
                    <h2 className="deposit-page-title">Deposit</h2>
                    <p className="deposit-page-subtitle">
                        Fast and institutional-grade account funding with 256-bit encryption and multi-tier escrow protection.
                    </p>
                </div>
                <div className="deposit-balance-chip">
                    <span className="balance-chip-label">Current Balance</span>
                    <span className="balance-chip-value">{stats?.accountBalance || '$0.00'}</span>
                </div>
            </div>

            {/* Method Switcher Navigation */}
            <div className="deposit-method-switcher">
                <button
                    type="button"
                    className={`method-tab-card ${method === 'crypto' ? 'active' : ''}`}
                    onClick={() => { setMethod('crypto'); setError(''); setMerchantError(''); }}
                >
                    <div className="method-tab-icon crypto-icon">
                        <Bitcoin size={24} />
                    </div>
                    <div className="method-tab-content">
                        <div className="method-tab-title-row">
                            <strong>Crypto Transfer</strong>
                            <span className="method-tag tag-instant">Instant • 0% Fee</span>
                        </div>
                        <p>Deposit BTC, ETH, USDT, SOL directly from any wallet or exchange.</p>
                    </div>
                </button>

                <button
                    type="button"
                    className={`method-tab-card ${method === 'p2p' ? 'active' : ''}`}
                    onClick={() => { setMethod('p2p'); setError(''); setMerchantError(''); }}
                >
                    <div className="method-tab-icon p2p-icon">
                        <Building2 size={24} />
                    </div>
                    <div className="method-tab-content">
                        <div className="method-tab-title-row">
                            <strong>P2P Merchant Deposit</strong>
                            <span className="method-tag tag-escrow">Escrow Protected</span>
                        </div>
                        <p>Bank wire / transfer directly via verified local and international merchants.</p>
                    </div>
                </button>
            </div>

            {/* ══════════════════════════════════════════════════════════════════
                TAB 1: CRYPTO TRANSFER CONFIGURATION
                ══════════════════════════════════════════════════════════════════ */}
            {method === 'crypto' && (
                <div className="deposit-grid-layout">
                    {/* Left: Configuration Form */}
                    <div className="deposit-form-card">
                        <div className="section-step-indicator">
                            <span className="step-num">01</span>
                            <span className="step-label">Select Cryptocurrency & Network</span>
                        </div>

                        {/* Crypto Coins Grid */}
                        <div className="crypto-options-grid">
                            {CRYPTO_OPTIONS.map((c) => {
                                const isSelected = selectedCrypto.id === c.id;
                                return (
                                    <div
                                        key={c.id}
                                        className={`crypto-option-item ${isSelected ? 'selected' : ''}`}
                                        onClick={() => setSelectedCrypto(c)}
                                    >
                                        <div className="crypto-option-icon" style={{ background: `${c.iconColor}18`, color: c.iconColor }}>
                                            <Coins size={20} />
                                        </div>
                                        <div className="crypto-option-meta">
                                            <div className="crypto-option-name">{c.name}</div>
                                            <span className="crypto-option-badge">{c.badge}</span>
                                        </div>
                                        {isSelected && (
                                            <div className="crypto-selected-check">
                                                <Check size={14} />
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>

                        <div className="section-step-indicator mt-4">
                            <span className="step-num">02</span>
                            <span className="step-label">Specify Deposit Amount</span>
                        </div>

                        {/* Amount Input */}
                        <div className="deposit-amount-input-box">
                            <span className="currency-prefix">$</span>
                            <input
                                type="number"
                                className="deposit-amount-input"
                                placeholder="0.00"
                                value={amount}
                                onChange={(e) => { setAmount(e.target.value); setError(''); }}
                                min={selectedCrypto.minDeposit || 20}
                            />
                            <span className="currency-suffix">USD</span>
                        </div>

                        {/* Quick Presets */}
                        <div className="preset-chips-row">
                            {PRESET_AMOUNTS.map((val) => (
                                <button
                                    key={val}
                                    type="button"
                                    className={`preset-chip ${Number(amount) === val ? 'active' : ''}`}
                                    onClick={() => { setAmount(String(val)); setError(''); }}
                                >
                                    +${val.toLocaleString()}
                                </button>
                            ))}
                        </div>

                        {/* Conversion Estimate Callout */}
                        {Number(amount) > 0 && (
                            <div className="deposit-conversion-callout">
                                <Info size={16} />
                                <span>
                                    You will receive approximately <strong style={{ color: 'var(--text-main, #fff)' }}>{estimatedCryptoAmount} {selectedCrypto.symbol}</strong> at the locked live rate.
                                </span>
                            </div>
                        )}

                        {error && <div className="deposit-error-banner"><AlertCircle size={16} /> {error}</div>}

                        <button
                            type="button"
                            className="deposit-primary-btn w-100 mt-4"
                            onClick={handleInitiateCryptoDeposit}
                            disabled={submitting || !amount || Number(amount) <= 0}
                        >
                            {submitting ? (
                                <><Loader2 size={18} className="spin" /> Generating Deposit Gateway...</>
                            ) : (
                                <>Generate Secure Deposit Address <ArrowUpRight size={18} /></>
                            )}
                        </button>
                    </div>

                    {/* Right: Info & Overview Card */}
                    <div className="deposit-info-card">
                        <h4 className="info-card-heading">
                            <ShieldCheck size={20} color="#2ebd67" /> Institutional Asset Security
                        </h4>

                        <div className="info-feature-list">
                            <div className="info-feature-item">
                                <div className="feature-icon-bubble">⚡</div>
                                <div>
                                    <strong>Instant On-Chain Credit</strong>
                                    <p>Funds are credited directly to your live portfolio immediately upon network confirmation.</p>
                                </div>
                            </div>
                            <div className="info-feature-item">
                                <div className="feature-icon-bubble">🛡️</div>
                                <div>
                                    <strong>Cold Storage Custody</strong>
                                    <p>98% of digital assets are held in segregated multi-signature cold vaults with 1:1 backing.</p>
                                </div>
                            </div>
                            <div className="info-feature-item">
                                <div className="feature-icon-bubble">💎</div>
                                <div>
                                    <strong>Zero Hidden Platform Surcharges</strong>
                                    <p>BEX Broker does not levy any deposit surcharges. You only pay standard native miner network gas.</p>
                                </div>
                            </div>
                        </div>

                        <div className="deposit-live-network-status">
                            <div className="status-ping-dot"></div>
                            <span>Blockchain Settlement Engine: <strong>Optimal Latency (14ms)</strong></span>
                        </div>
                    </div>
                </div>
            )}

            {/* ══════════════════════════════════════════════════════════════════
                TAB 2: P2P MERCHANT DEPOSIT WORKFLOW
                ══════════════════════════════════════════════════════════════════ */}
            {method === 'p2p' && (
                <div className="deposit-grid-layout">
                    {/* Left: P2P Deposit Form & Merchant Allocation */}
                    <div className="deposit-form-card">
                        <div className="section-step-indicator">
                            <span className="step-num">01</span>
                            <span className="step-label">Deposit Amount (Bank Wire / Fiat)</span>
                        </div>

                        <div className="deposit-amount-input-box">
                            <span className="currency-prefix">$</span>
                            <input
                                type="number"
                                className="deposit-amount-input"
                                placeholder="0.00"
                                value={amount}
                                onChange={(e) => { setAmount(e.target.value); setMerchantError(''); }}
                                min={100}
                            />
                            <span className="currency-suffix">USD</span>
                        </div>

                        <div className="preset-chips-row">
                            {PRESET_AMOUNTS.map((val) => (
                                <button
                                    key={val}
                                    type="button"
                                    className={`preset-chip ${Number(amount) === val ? 'active' : ''}`}
                                    onClick={() => { setAmount(String(val)); setMerchantError(''); }}
                                >
                                    +${val.toLocaleString()}
                                </button>
                            ))}
                        </div>

                        {/* Merchant Matching / Request Box */}
                        <div className="p2p-merchant-action-card mt-4">
                            <div className="p2p-merchant-action-header">
                                <div>
                                    <span className="p2p-badge-tag">Verified P2P Network</span>
                                    <h4 className="p2p-box-title">Merchant Allocation</h4>
                                </div>
                                {!selectedMerchant && (
                                    <button
                                        type="button"
                                        className="merchant-request-trigger-btn"
                                        onClick={handleRequestMerchant}
                                        disabled={merchantRequestStatus === 'waiting' || !amount || Number(amount) <= 0}
                                    >
                                        {merchantRequestStatus === 'waiting' ? (
                                            <><Loader2 size={16} className="spin" /> Matching...</>
                                        ) : (
                                            <>Match Merchant</>
                                        )}
                                    </button>
                                )}
                            </div>

                            {merchantNotice && (
                                <div className="merchant-notice-pill">
                                    <Info size={16} /> {merchantNotice}
                                </div>
                            )}

                            {merchantError && (
                                <div className="deposit-error-banner">
                                    <AlertCircle size={16} /> {merchantError}
                                </div>
                            )}

                            {/* Waiting for Merchant Assignment Card */}
                            {merchantRequestStatus === 'waiting' && !selectedMerchant && (
                                <div className="p2p-waiting-card">
                                    <div className="p2p-waiting-pulse-header">
                                        <div className="pulse-loader-ring">
                                            <Loader2 size={24} className="spin" />
                                        </div>
                                        <div>
                                            <span className="p2p-waiting-tag">Forwarded to P2P Management</span>
                                            <h4 className="p2p-waiting-title">Awaiting Merchant Assignment</h4>
                                        </div>
                                    </div>
                                    <div className="p2p-waiting-body">
                                        <div className="p2p-waiting-amount-row">
                                            <span>Requested Deposit Volume:</span>
                                            <strong>${Number(amount).toLocaleString()} USD</strong>
                                        </div>
                                        <p className="p2p-waiting-desc">
                                            Your request of <strong>${Number(amount).toLocaleString()} USD</strong> is now live in <strong>P2P Management</strong>.
                                            An administrator is currently assigning an authorized merchant to fulfill your deposit.
                                            This card will automatically refresh with bank payment instructions once assigned.
                                        </p>
                                        <div className="p2p-waiting-actions">
                                            <button
                                                type="button"
                                                className="p2p-cancel-btn"
                                                onClick={handleCancelMerchantRequest}
                                            >
                                                Cancel / Change Amount
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Assigned Merchant Banking Details Card */}
                            {selectedMerchant && (
                                <div className="assigned-merchant-details-box">
                                    <div className="merchant-header-badge-row">
                                        <div>
                                            <span className="merchant-verified-pill">✓ Verified Merchant</span>
                                            <strong className="merchant-name-large">{selectedMerchant.name}</strong>
                                        </div>
                                        <div className="merchant-header-badge-actions">
                                            <span className="escrow-active-badge">🔒 Escrow Active</span>
                                            <button
                                                type="button"
                                                className="p2p-reassign-btn"
                                                onClick={handleCancelMerchantRequest}
                                                title="Request a different merchant or change amount"
                                            >
                                                Change
                                            </button>
                                        </div>
                                    </div>

                                    <div className="merchant-amount-due-banner">
                                        <span>Amount to Transfer</span>
                                        <strong>${Number(amount).toLocaleString()} USD</strong>
                                    </div>

                                    <div className="merchant-bank-grid">
                                        <div className="bank-field-card">
                                            <span className="field-label">Bank Name</span>
                                            <strong>{selectedMerchant.bankName || 'BEX Reserve Commercial Bank'}</strong>
                                        </div>
                                        <div className="bank-field-card">
                                            <span className="field-label">Account Name</span>
                                            <strong>{selectedMerchant.accountName || selectedMerchant.name}</strong>
                                        </div>
                                        <div className="bank-field-card highlight-field">
                                            <span className="field-label">Account Number</span>
                                            <div className="copyable-value-row">
                                                <strong>{selectedMerchant.accountNumber || '0129384756'}</strong>
                                                <button
                                                    type="button"
                                                    className="copy-mini-btn"
                                                    onClick={() => handleCopyText(selectedMerchant.accountNumber || '0129384756', 'p2pAccount')}
                                                >
                                                    {copiedField === 'p2pAccount' ? <Check size={14} color="#10b981" /> : <Copy size={14} />}
                                                </button>
                                            </div>
                                        </div>
                                        <div className="bank-field-card highlight-field">
                                            <span className="field-label">Transfer Reference Code</span>
                                            <div className="copyable-value-row">
                                                <strong style={{ color: '#f59e0b' }}>BEX-P2P-{selectedMerchant.name ? selectedMerchant.name.slice(0, 3).toUpperCase() : 'DEP'}88</strong>
                                                <button
                                                    type="button"
                                                    className="copy-mini-btn"
                                                    onClick={() => handleCopyText(`BEX-P2P-${selectedMerchant.name ? selectedMerchant.name.slice(0, 3).toUpperCase() : 'DEP'}88`, 'p2pRef')}
                                                >
                                                    {copiedField === 'p2pRef' ? <Check size={14} color="#10b981" /> : <Copy size={14} />}
                                                </button>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Upload Transfer Proof for Merchant */}
                                    <div className="p2p-upload-action-wrap mt-3">
                                        <input
                                            type="file"
                                            id="p2p-proof-file"
                                            accept="image/*"
                                            onChange={handleProofFileChange}
                                            style={{ display: 'none' }}
                                        />
                                        <label htmlFor="p2p-proof-file" className="p2p-select-proof-btn">
                                            <UploadCloud size={16} />
                                            {proofFile ? `Change Slip (${proofFile.name})` : 'Upload Bank Transfer Slip / Screenshot'}
                                        </label>

                                        {proofPreview && (
                                            <div className="p2p-receipt-preview-box" style={{ marginTop: '10px', textAlign: 'center' }}>
                                                <img
                                                    src={proofPreview}
                                                    alt="Transfer Slip"
                                                    style={{ maxHeight: '140px', maxWidth: '100%', borderRadius: '10px', border: '1px solid rgba(46, 189, 103, 0.4)', objectFit: 'contain' }}
                                                />
                                                <div style={{ fontSize: '0.78rem', color: '#10b981', marginTop: '4px', fontWeight: 600 }}>
                                                    ✓ Slip attached ({proofFile ? `${(proofFile.size / 1024).toFixed(0)} KB` : ''})
                                                </div>
                                            </div>
                                        )}

                                        {error && (
                                            <div className="deposit-error-banner mt-2" style={{ width: '100%' }}>
                                                <AlertCircle size={16} /> {error}
                                            </div>
                                        )}

                                        <button
                                            type="button"
                                            className="deposit-primary-btn p2p-submit-proof-btn mt-2"
                                            onClick={handleUploadAndSubmitProof}
                                            disabled={proofLoading}
                                        >
                                            {proofLoading ? (
                                                <><Loader2 size={16} className="spin" /> Submitting Proof...</>
                                            ) : (
                                                <><CheckCircle2 size={16} /> I Have Made Transfer &amp; Upload Slip</>
                                            )}
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Right: P2P Guide & Protection Rules */}
                    <div className="deposit-info-card">
                        <h4 className="info-card-heading">
                            <Building2 size={20} color="#3b82f6" /> How P2P Merchant Deposit Works
                        </h4>

                        <div className="info-feature-list">
                            <div className="info-feature-item">
                                <div className="feature-icon-bubble">1</div>
                                <div>
                                    <strong>Request a Match</strong>
                                    <p>Enter your deposit amount. The platform automatically assigns an available certified merchant.</p>
                                </div>
                            </div>
                            <div className="info-feature-item">
                                <div className="feature-icon-bubble">2</div>
                                <div>
                                    <strong>Transfer via Bank Wire / Online App</strong>
                                    <p>Send the funds to the merchant's exact banking credentials and include the reference code in remarks.</p>
                                </div>
                            </div>
                            <div className="info-feature-item">
                                <div className="feature-icon-bubble">3</div>
                                <div>
                                    <strong>Upload Receipt & Escrow Release</strong>
                                    <p>Upload your transfer receipt. Once confirmed by the merchant, escrow immediately credits your trading vault.</p>
                                </div>
                            </div>
                        </div>

                        <div className="p2p-escrow-guarantee-box">
                            <strong>🔒 100% Escrow Guarantee</strong>
                            <p>
                                Merchant assets are pre-locked in the broker's smart escrow contract before any transaction is authorized.
                            </p>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Deposit;
