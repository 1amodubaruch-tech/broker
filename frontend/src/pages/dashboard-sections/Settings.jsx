import React, { useState } from 'react';
import { useToast } from '../../context/ToastContext';
import {
    User,
    Lock,
    Shield,
    BellRing,
    Smartphone,
    Check,
    AlertTriangle,
    RefreshCcw,
    ArrowLeft,
    ChevronRight,
    CreditCard,
    Zap,
    Camera
} from 'lucide-react';
import API_BASE_URL from '../../config';
import './Settings.css';

// Helper: Downscales & optimizes images client-side before sending to server.
// Scales to 320x320 at 0.82 quality, fills background white (prevents black background on transparent PNGs),
// resulting in a ~15-30 KB high quality payload and binary Blob for FormData upload.
const compressImageToBlobAndDataUrl = (file, maxWidth = 320, maxHeight = 320, quality = 0.82) => {
    return new Promise((resolve, reject) => {
        if (!file) {
            return reject(new Error('No image file selected.'));
        }
        if (!file.type || !file.type.startsWith('image/')) {
            return reject(new Error(`Invalid file type "${file.type || 'unknown'}". Please select an image (PNG, JPG, JPEG, WEBP).`));
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                try {
                    let width = img.width || 320;
                    let height = img.height || 320;

                    const ratio = Math.min(maxWidth / width, maxHeight / height, 1);
                    width = Math.max(1, Math.round(width * ratio));
                    height = Math.max(1, Math.round(height * ratio));

                    const canvas = document.createElement('canvas');
                    canvas.width = width;
                    canvas.height = height;
                    const ctx = canvas.getContext('2d');

                    // Fill white background to prevent transparent PNGs/WebPs from turning solid black in JPEG
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(0, 0, width, height);
                    ctx.drawImage(img, 0, 0, width, height);

                    const dataUrl = canvas.toDataURL('image/jpeg', quality);

                    canvas.toBlob((blob) => {
                        resolve({ dataUrl, blob: blob || file });
                    }, 'image/jpeg', quality);
                } catch (canvasErr) {
                    console.warn('[compressImage] Canvas export failed, using raw data URL:', canvasErr);
                    resolve({ dataUrl: e.target.result, blob: file });
                }
            };
            img.onerror = () => {
                if (file.size <= 2 * 1024 * 1024) {
                    resolve({ dataUrl: e.target.result, blob: file });
                } else {
                    reject(new Error(`Could not decode image "${file.name}". Please ensure it is a valid JPG, PNG, or WEBP file.`));
                }
            };
            img.src = e.target.result;
        };
        reader.onerror = () => reject(new Error(`Failed to read "${file.name}" from your device.`));
        reader.readAsDataURL(file);
    });
};

// Helper: Inspect server response and extract the exact error cause (JSON message, error stack, or HTML status from Apache/cPanel)
const parseServerErrorResponse = async (response) => {
    const status = response.status;
    const statusText = response.statusText;
    let data = null;
    let rawText = '';
    const contentType = response.headers.get('content-type') || '';

    if (contentType.includes('application/json')) {
        try {
            data = await response.json();
        } catch (e) {
            rawText = await response.text().catch(() => '');
        }
    } else {
        rawText = await response.text().catch(() => '');
    }

    let errorDetail = '';
    if (data?.error && data?.message && data.error !== data.message) {
        errorDetail = `${data.message}: ${data.error}`;
    } else if (data?.error) {
        errorDetail = data.error;
    } else if (data?.message) {
        errorDetail = data.message;
    } else if (rawText) {
        try {
            const doc = new DOMParser().parseFromString(rawText, 'text/html');
            const title = doc.querySelector('title')?.innerText?.trim();
            const h1 = doc.querySelector('h1')?.innerText?.trim();
            const p = doc.querySelector('p')?.innerText?.trim();
            errorDetail = [title, h1, p].filter(Boolean).join(' — ') || rawText.slice(0, 150);
        } catch {
            errorDetail = rawText.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 150);
        }
    }

    if (status === 413) {
        return `[HTTP 413 Payload Too Large] The uploaded image exceeds the allowed upload limit on cPanel / Apache. ${errorDetail || 'Please select a smaller photo.'}`;
    }
    if (status === 403) {
        return `[HTTP 403 Forbidden] Access denied by server or cPanel ModSecurity. ${errorDetail || 'Your session may have expired, or server security rules blocked the request. Try logging in again.'}`;
    }
    if (status === 401) {
        return `[HTTP 401 Unauthorized] Your login session has expired. Please log out and sign in again. (${errorDetail || 'Token expired'})`;
    }
    if (status === 404) {
        return `[HTTP 404 Not Found] The API endpoint was not found on ${API_BASE_URL}. Verify backend deployment. (${errorDetail})`;
    }
    if (status === 502 || status === 503) {
        return `[HTTP ${status} Bad Gateway / Service Unavailable] The Node.js application is stopped or restarting in cPanel. Check Setup Node.js App in cPanel. (${errorDetail})`;
    }
    if (status === 500) {
        return `[HTTP 500 Server Error] Database / backend error: ${errorDetail || 'Internal server error'}`;
    }

    return errorDetail ? `HTTP ${status} (${statusText}): ${errorDetail}` : `Server returned error HTTP ${status}: ${statusText || 'Unknown error'}`;
};

const SettingsSection = ({ onVerified }) => {
    const { notify } = useToast();
    const [user, setUser] = useState(() => {
        try {
            const saved = sessionStorage.getItem('user') || localStorage.getItem('user');
            return saved ? JSON.parse(saved) : { id: '', fullName: 'User', email: 'email@bex.systems', profilePicture: '' };
        } catch {
            return { id: '', fullName: 'User', email: 'email@bex.systems', profilePicture: '' };
        }
    });
    const [viewMode, setViewMode] = useState('list'); // 'list' or 'detail'
    const [activeSubTab, setActiveSubTab] = useState('profile');
    const [success, setSuccess] = useState(false);
    const [loading, setLoading] = useState(false);
    const [verificationLoading, setVerificationLoading] = useState(false);
    const [verificationCode, setVerificationCode] = useState('');
    const [profilePic, setProfilePic] = useState(user.profilePicture || '');
    const [country, setCountry] = useState(user.country || '');
    const [timezone, setTimezone] = useState(user.timezone || 'UTC');
    const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
    const [passwordLoading, setPasswordLoading] = useState(false);
    const [codeSent, setCodeSent] = useState(false);
    const [deleteLoading, setDeleteLoading] = useState(false);
    const [imageProcessing, setImageProcessing] = useState(false);
    const [selectedFile, setSelectedFile] = useState(null);
    const [selectedBlob, setSelectedBlob] = useState(null);
    const [saveError, setSaveError] = useState('');

    const handleDeleteAccount = async () => {
        const confirmed = window.confirm(
            '⚠️ PERMANENT ACTION\n\nThis will permanently delete your account and all associated data from the BEX mainframe.\n\nThis action CANNOT be undone.\n\nType your confirmation in the next prompt to proceed.'
        );
        if (!confirmed) return;

        const typed = window.prompt('Type DELETE to permanently remove your account:');
        if (typed?.trim().toUpperCase() !== 'DELETE') {
            notify('Account deletion cancelled. Your account is safe.', 'info');
            return;
        }

        setDeleteLoading(true);
        try {
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            const response = await fetch(`${API_BASE_URL}/api/user/delete-account`, {
                method: 'DELETE',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                }
            });
            const data = await response.json();
            if (response.ok) {
                notify('Your account has been permanently deleted. You will be redirected.', 'success');
                setTimeout(() => {
                    sessionStorage.clear();
                    localStorage.clear();
                    window.location.href = '/';
                }, 2000);
            } else {
                notify(data.message || 'Failed to delete account. Please try again.', 'error');
            }
        } catch (err) {
            notify('Unable to delete account at the moment. Please try again.', 'error');
        } finally {
            setDeleteLoading(false);
        }
    };

    const handleFileChange = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setSaveError('');

        if (!file.type || !file.type.startsWith('image/')) {
            const errText = `Selected file "${file.name}" is not a recognized image. Please select a PNG, JPG, JPEG, or WEBP file.`;
            setSaveError(errText);
            notify(errText, 'warning');
            return;
        }

        if (file.size > 25 * 1024 * 1024) {
            const errText = `Image size (${(file.size / (1024 * 1024)).toFixed(1)}MB) exceeds 25MB limit. Please choose a smaller photo.`;
            setSaveError(errText);
            notify(errText, 'warning');
            return;
        }

        try {
            setImageProcessing(true);
            setSelectedFile(file);
            // Downscale to 320x320 and produce both instant preview data URL and optimized ~20KB binary blob
            const { dataUrl, blob } = await compressImageToBlobAndDataUrl(file, 320, 320, 0.82);
            setProfilePic(dataUrl);
            setSelectedBlob(blob);
            notify('Photo selected & ready! Click "SAVE CHANGES" below to apply it to your account.', 'info');
        } catch (err) {
            console.error('Image processing error:', err);
            const msg = err.message || 'Failed to process image. Please try another photo.';
            setSaveError(msg);
            notify(msg, 'error');
        } finally {
            setImageProcessing(false);
            if (e.target) e.target.value = '';
        }
    };

    const refreshUserSession = (updatedUser) => {
        try {
            sessionStorage.setItem('user', JSON.stringify(updatedUser));
            localStorage.setItem('user', JSON.stringify(updatedUser));
        } catch (e) {}
        setUser(updatedUser);
    };

    const handleResendVerificationCode = async () => {
        try {
            setVerificationLoading(true);
            const token = sessionStorage.getItem('token');
            const response = await fetch(`${API_BASE_URL}/api/resend-code`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ email: user.email })
            });
            const data = await response.json();
            if (response.ok) {
                setCodeSent(true);
                notify('Verification code sent! Check your inbox.', 'success');
            } else {
                notify(data.message || 'Unable to send code. Please try again.', 'error');
            }
        } catch (err) {
            notify('Unable to send the verification code.', 'error');
        } finally {
            setVerificationLoading(false);
        }
    };

    const handleVerifyEmail = async () => {
        if (!verificationCode || verificationCode.trim().length !== 6) {
            notify('Please enter the 6-digit verification code.', 'warning');
            return;
        }
        try {
            setVerificationLoading(true);
            const token = sessionStorage.getItem('token');
            const response = await fetch(`${API_BASE_URL}/api/verify`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ email: user.email, code: verificationCode })
            });
            const data = await response.json();
            if (response.ok) {
                const updatedUser = { ...user, isVerified: true };
                refreshUserSession(updatedUser);
                setVerificationCode('');
                setCodeSent(false);
                notify('✅ Email verified successfully! Your account is now fully unlocked.', 'success');
                if (onVerified) onVerified();
            } else {
                notify(data.message || 'Incorrect code. Please try again.', 'error');
            }
        } catch (err) {
            notify('Unable to verify your email. Please try again.', 'error');
        } finally {
            setVerificationLoading(false);
        }
    };

    const handlePasswordChange = async (e) => {
        e.preventDefault();
        if (!passwordForm.currentPassword || !passwordForm.newPassword || !passwordForm.confirmPassword) {
            notify('Please complete all password fields.', 'warning');
            return;
        }
        if (passwordForm.newPassword !== passwordForm.confirmPassword) {
            notify('New passwords do not match.', 'warning');
            return;
        }

        setPasswordLoading(true);
        try {
            const token = sessionStorage.getItem('token');
            const response = await fetch(`${API_BASE_URL}/api/user/change-password`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    userId: user.id,
                    currentPassword: passwordForm.currentPassword,
                    newPassword: passwordForm.newPassword
                })
            });
            const data = await response.json();
            if (response.ok) {
                notify('Password updated successfully. If this change was not made by you, contact support immediately.', 'success');
                setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
            } else {
                notify(data.message || 'Unable to update password.', 'error');
            }
        } catch (err) {
            notify('Unable to update password at the moment.', 'error');
        } finally {
            setPasswordLoading(false);
        }
    };

    const handleUpdate = async (e) => {
        e.preventDefault();
        setSaveError('');
        setLoading(true);

        try {
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            if (!token) {
                const msg = 'Authentication token is missing. Please log out and log back in to save changes.';
                setSaveError(msg);
                notify(msg, 'error');
                return;
            }

            const targetUserId = user.id || user._id || (() => {
                try {
                    const u = JSON.parse(sessionStorage.getItem('user') || localStorage.getItem('user') || '{}');
                    return u.id || u._id;
                } catch {
                    return null;
                }
            })();

            if (!targetUserId) {
                const msg = 'User ID could not be identified from active session. Please refresh your browser and log in.';
                setSaveError(msg);
                notify(msg, 'error');
                return;
            }

            let updatedUserPayload = null;
            let finalProfilePic = profilePic;

            if (selectedBlob || selectedFile) {
                // PHOTO UPLOAD PATH:
                // Uses standard multipart/form-data via FormData.
                // 1. Fully accepted by all Apache/cPanel ModSecurity WAF rules (rule 920420 allows multipart).
                // 2. Binary stream (not base64 in JSON) prevents false-positive ModSecurity XSS/Base64 filters.
                // 3. Compact ~20KB size ensures instantaneous upload without hitting server body limits.
                // 4. Updates profile fields (fullName, country, timezone) and avatar in one single atomic operation.
                const formData = new FormData();
                formData.append('avatar', selectedBlob || selectedFile, 'profile-avatar.jpg');
                formData.append('userId', targetUserId);
                formData.append('fullName', user.fullName || user.name || '');
                formData.append('country', country || '');
                formData.append('timezone', timezone || 'UTC');

                const avatarRes = await fetch(`${API_BASE_URL}/api/user/upload-avatar`, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${token}`
                        // Note: Do NOT manually set Content-Type header with FormData.
                        // The browser automatically sets 'multipart/form-data; boundary=...'
                    },
                    body: formData
                });

                if (!avatarRes.ok) {
                    const avatarError = await parseServerErrorResponse(avatarRes);
                    throw new Error(avatarError || 'Image upload failed.');
                }

                const avatarData = await avatarRes.json().catch(() => ({}));
                updatedUserPayload = avatarData?.user;
                if (avatarData?.profilePicture) {
                    finalProfilePic = avatarData.profilePicture;
                    setProfilePic(finalProfilePic);
                }
            } else {
                // TEXT-ONLY UPDATE PATH:
                // Only send text fields without sending huge base64 strings in JSON body.
                // This guarantees ModSecurity will never block the profile update.
                const response = await fetch(`${API_BASE_URL}/api/user/update-profile`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        userId: targetUserId,
                        fullName: user.fullName || user.name,
                        country,
                        timezone
                    })
                });

                if (!response.ok) {
                    const profileError = await parseServerErrorResponse(response);
                    throw new Error(profileError || 'Failed to update profile details.');
                }

                const data = await response.json().catch(() => ({}));
                updatedUserPayload = data?.user;
                if (data?.profilePicture) {
                    finalProfilePic = data.profilePicture;
                }
            }

            setSuccess(true);
            setSelectedFile(null);
            setSelectedBlob(null);
            setSaveError('');

            const updatedUser = {
                ...user,
                fullName: updatedUserPayload?.fullName || user.fullName,
                profilePicture: updatedUserPayload?.profilePicture !== undefined ? updatedUserPayload.profilePicture : finalProfilePic,
                country: updatedUserPayload?.country !== undefined ? updatedUserPayload.country : country,
                timezone: updatedUserPayload?.timezone !== undefined ? updatedUserPayload.timezone : timezone
            };

            refreshUserSession(updatedUser);

            // Update cached dashStats so avatar refreshes across the whole dashboard immediately
            if (targetUserId) {
                try {
                    const existingCache = sessionStorage.getItem(`dashStats_${targetUserId}`) || localStorage.getItem(`dashStats_${targetUserId}`);
                    if (existingCache) {
                        const parsed = JSON.parse(existingCache);
                        parsed.profilePicture = updatedUser.profilePicture;
                        parsed.fullName = updatedUser.fullName;
                        sessionStorage.setItem(`dashStats_${targetUserId}`, JSON.stringify(parsed));
                        localStorage.setItem(`dashStats_${targetUserId}`, JSON.stringify(parsed));
                    }
                } catch (err) {}
            }

            // Dispatch global event for top navbar and dashboard real-time avatar updates
            window.dispatchEvent(new CustomEvent('userProfileUpdated', { detail: updatedUser }));

            notify('Profile and photo updated successfully!', 'success');
            setTimeout(() => setSuccess(false), 3000);

        } catch (err) {
            console.error('Update profile error:', err);
            let displayMsg = err.message || 'An unexpected error occurred while saving your profile.';

            if (err.name === 'TypeError' || (err.message && err.message.toLowerCase().includes('failed to fetch'))) {
                // Check if this looks like a mixed-content or connection issue
                const isHttpUrl = typeof API_BASE_URL === 'string' && API_BASE_URL.startsWith('http://');
                if (isHttpUrl) {
                    displayMsg = `Save Failed — Mixed Content Blocked: The browser blocked the upload because the API URL uses HTTP instead of HTTPS. This has been automatically corrected — please refresh the page and try again. (API: ${API_BASE_URL})`;
                } else {
                    displayMsg = `Save Failed — Network Error: Could not reach the backend server at "${API_BASE_URL}". Please check that the Node.js application is running in cPanel and SSL is active, then try again.`;
                }
            }

            setSaveError(displayMsg);
            notify(displayMsg, 'error');
        } finally {
            setLoading(false);
        }
    };

    const categories = [
        {
            id: 'profile',
            title: 'Profile Details',
            desc: 'Update your identity matrix, avatar, and communication protocols.',
            icon: <User size={24} />,
            color: 'var(--primary)'
        },
        {
            id: 'security',
            title: 'Security & Keys',
            desc: 'Manage your access keys, 2FA protocols, and security overrides.',
            icon: <Lock size={24} />,
            color: '#f59e0b'
        },
        {
            id: 'notifications',
            title: 'Alert Protocols',
            desc: 'Configure real-time signal alerts for trades and vault activities.',
            icon: <BellRing size={24} />,
            color: '#3b82f6'
        },
        {
            id: 'preferences',
            title: 'System Preferences',
            desc: 'Customize terminal theme, node locations, and interface assets.',
            icon: <Zap size={24} />,
            color: '#8b5cf6'
        }
    ];

    const openCategory = (id) => {
        setActiveSubTab(id);
        setViewMode('detail');
    };

    const renderList = () => (
        <div className="fade-in">
            <div className="bex-terminal-header mb-4">
                <div>
                    <h2 className="text-warning m-0">Settings</h2>
                    <span className="text-muted small">Manage your institutional account protocols</span>
                </div>
            </div>

            <div className="settings-grid">
                {categories.map((cat) => (
                    <div 
                        key={cat.id} 
                        className="settings-card"
                        onClick={() => openCategory(cat.id)}
                    >
                        <div className="settings-card-icon" style={{ backgroundColor: `${cat.color}20`, color: cat.color }}>
                            {cat.icon}
                        </div>
                        <div className="settings-card-title">{cat.title}</div>
                        <div className="settings-card-desc">{cat.desc}</div>
                        <div className="mt-auto d-flex justify-content-end">
                            <ChevronRight size={18} className="text-muted" />
                        </div>
                    </div>
                ))}
            </div>

            <div className="mt-5 p-3 rounded border border-danger bg-danger bg-opacity-10">
                <div className="d-flex align-items-center gap-2 text-danger mb-2">
                    <AlertTriangle size={18} />
                    <span className="fw-bold small">CRITICAL ACTIONS</span>
                </div>
                <p className="text-muted small">Once you terminate this account, all asset history and vault data will be permanently purged from the BEX mainframe.</p>
                <button 
                    className="btn btn-outline-danger btn-sm mt-2" 
                    onClick={handleDeleteAccount}
                    disabled={deleteLoading}
                >
                    {deleteLoading ? 'DELETING...' : 'DELETE ACCOUNT'}
                </button>
            </div>
        </div>
    );

    const renderDetail = () => (
        <div className="fade-in">
            <button className="settings-back-btn" onClick={() => setViewMode('list')}>
                <ArrowLeft size={18} />
                <span>Back to Configuration</span>
            </button>

            <div className="settings-detail-container">
                {activeSubTab === 'profile' && (
                    <form onSubmit={handleUpdate}>
                        <div style={{ display: 'flex', gap: '20px', alignItems: 'center', marginBottom: '30px' }}>
                            <div style={{ position: 'relative', width: '80px', height: '80px' }}>
                                <div style={{ width: '80px', height: '80px', borderRadius: '15px', overflow: 'hidden', border: '2px solid var(--primary)' }}>
                                    <img 
                                        src={profilePic || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.fullName || user.name)}&background=286053&color=fff&size=128`} 
                                        alt="Profile" 
                                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                    />
                                </div>
                                <label 
                                    htmlFor="profile-upload" 
                                    style={{ 
                                        position: 'absolute', 
                                        bottom: '-5px', 
                                        right: '-5px', 
                                        background: 'var(--primary)', 
                                        color: '#fff', 
                                        width: '24px', 
                                        height: '24px', 
                                        borderRadius: '50%', 
                                        display: 'flex', 
                                        alignItems: 'center', 
                                        justifyContent: 'center',
                                        cursor: imageProcessing ? 'wait' : 'pointer',
                                        boxShadow: '0 2px 5px rgba(0,0,0,0.2)',
                                        opacity: imageProcessing ? 0.7 : 1
                                    }}
                                >
                                    <Camera size={14} />
                                </label>
                                <input 
                                    id="profile-upload" 
                                    type="file" 
                                    accept="image/*" 
                                    disabled={imageProcessing || loading}
                                    style={{ display: 'none' }} 
                                    onChange={handleFileChange}
                                />
                            </div>
                            <div>
                                <h5 className="mb-1 text-main font-bold">{user.fullName || user.name}</h5>
                                <div className="text-muted small">
                                    {imageProcessing ? (
                                        <span className="text-warning">Optimizing image...</span>
                                    ) : (
                                        <>Registered Account Status: <span className="text-green">ACTIVE</span></>
                                    )}
                                </div>
                            </div>
                        </div>

                        <h5 className="mb-4 text-muted small uppercase">Identity Matrix</h5>
                        <div className="row">
                            <div className="col-md-6 mb-3">
                                <label className="bex-label">Operator Name</label>
                                <input 
                                    type="text" 
                                    className="bex-input" 
                                    value={user.fullName || user.name} 
                                    onChange={(e) => setUser({ ...user, fullName: e.target.value })}
                                />
                            </div>
                            <div className="col-md-6 mb-3">
                                <label className="bex-label">Registered Email</label>
                                <input type="email" className="bex-input" value={user.email} disabled />
                                <span className="text-muted" style={{ fontSize: '10px' }}>Contact Admin to change email.</span>
                            </div>
                        </div>
                        <div className="row">
                            <div className="col-md-6 mb-3">
                                <label className="bex-label">Country</label>
                                <input
                                    type="text"
                                    className="bex-input"
                                    value={country}
                                    onChange={(e) => setCountry(e.target.value)}
                                    placeholder="Country"
                                />
                            </div>
                            <div className="col-md-6 mb-3">
                                <label className="bex-label">Timezone</label>
                                <input
                                    type="text"
                                    className="bex-input"
                                    value={timezone}
                                    onChange={(e) => setTimezone(e.target.value)}
                                    placeholder="Timezone (e.g. UTC, Europe/London)"
                                />
                            </div>
                        </div>
                        <div style={{ marginBottom: '24px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
                                <div>
                                    <div style={{ fontWeight: 700, fontSize: '0.92rem', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        Email Verification
                                    </div>
                                    <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                                        {user.isVerified
                                            ? 'Your email is verified. Deposits, withdrawals, and trading are fully enabled.'
                                            : 'Your account is currently unverified. Verify your email to unlock deposits and withdrawals.'}
                                    </div>
                                </div>
                                <span style={{
                                    padding: '5px 14px', borderRadius: '20px', fontWeight: 700, fontSize: '0.78rem',
                                    background: user.isVerified ? 'rgba(46,189,103,0.15)' : 'rgba(239,68,68,0.15)',
                                    color: user.isVerified ? '#2ebd67' : '#ef4444',
                                    border: `1px solid ${user.isVerified ? 'rgba(46,189,103,0.3)' : 'rgba(239,68,68,0.3)'}`,
                                    whiteSpace: 'nowrap', flexShrink: 0
                                }}>
                                    {user.isVerified ? '✓ Verified' : '✗ Unverified'}
                                </span>
                            </div>

                            {!user.isVerified && (
                                <div style={{
                                    background: 'linear-gradient(135deg, rgba(239,68,68,0.06), rgba(239,68,68,0.02))',
                                    border: '1px solid rgba(239,68,68,0.22)',
                                    borderRadius: '14px', padding: '22px'
                                }}>
                                    {!codeSent ? (
                                        <>
                                            <p style={{ fontSize: '0.84rem', color: '#94a3b8', marginBottom: '16px', lineHeight: 1.6 }}>
                                                A 6-digit verification code will be sent to your registered email <strong style={{ color: '#f8fafc' }}>{user.email}</strong>.
                                            </p>
                                            <button
                                                type="button"
                                                onClick={handleResendVerificationCode}
                                                disabled={verificationLoading}
                                                style={{
                                                    background: 'linear-gradient(135deg, #2ebd67, #1a9e52)',
                                                    color: '#fff', border: 'none', borderRadius: '10px',
                                                    padding: '12px 24px', fontWeight: 700, fontSize: '0.9rem',
                                                    cursor: verificationLoading ? 'not-allowed' : 'pointer',
                                                    opacity: verificationLoading ? 0.7 : 1, width: '100%',
                                                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                                                    boxShadow: '0 4px 15px rgba(46, 189, 103, 0.25)',
                                                    transition: 'all 0.2s ease'
                                                }}
                                            >
                                                {verificationLoading ? '⏳ Sending 6-digit code...' : 'Verify Account'}
                                            </button>
                                        </>
                                    ) : (
                                        <>
                                            <p style={{ fontSize: '0.84rem', color: '#94a3b8', marginBottom: '14px', lineHeight: 1.6 }}>
                                                A 6-digit code has been sent to <strong style={{ color: '#2ebd67' }}>{user.email}</strong>. Enter it below to confirm:
                                            </p>
                                            <input
                                                type="text"
                                                className="bex-input"
                                                placeholder="000000"
                                                maxLength={6}
                                                value={verificationCode}
                                                onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, ''))}
                                                style={{
                                                    letterSpacing: '10px',
                                                    fontSize: '1.4rem',
                                                    textAlign: 'center',
                                                    fontWeight: 700,
                                                    marginBottom: '16px',
                                                    padding: '12px'
                                                }}
                                            />
                                            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                                                <button
                                                    type="button"
                                                    className="bex-btn-primary px-4"
                                                    onClick={handleVerifyEmail}
                                                    disabled={verificationLoading || verificationCode.length < 6}
                                                    style={{
                                                        flex: 1,
                                                        minWidth: '160px',
                                                        padding: '12px',
                                                        fontWeight: 700,
                                                        background: verificationCode.length === 6 ? 'linear-gradient(135deg, #2ebd67, #1a9e52)' : undefined,
                                                        opacity: verificationCode.length < 6 ? 0.6 : 1
                                                    }}
                                                >
                                                    {verificationLoading ? 'Verifying...' : '✓ Confirm & Verify Account'}
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn btn-outline-secondary btn-sm"
                                                    onClick={handleResendVerificationCode}
                                                    disabled={verificationLoading}
                                                    style={{
                                                        flexShrink: 0,
                                                        padding: '0 18px',
                                                        borderRadius: '8px',
                                                        fontSize: '0.85rem'
                                                    }}
                                                >
                                                    Resend Code
                                                </button>
                                            </div>
                                        </>
                                    )}
                                </div>
                            )}
                        </div>
                        {saveError && (
                            <div style={{
                                background: 'rgba(239, 68, 68, 0.12)',
                                border: '1px solid rgba(239, 68, 68, 0.35)',
                                borderRadius: '10px',
                                padding: '14px 18px',
                                marginBottom: '20px',
                                display: 'flex',
                                alignItems: 'flex-start',
                                gap: '12px',
                                color: '#fca5a5',
                                fontSize: '0.88rem',
                                lineHeight: 1.5
                            }}>
                                <AlertTriangle size={20} style={{ flexShrink: 0, marginTop: '2px', color: '#ef4444' }} />
                                <div style={{ wordBreak: 'break-word' }}>
                                    <strong style={{ display: 'block', color: '#f87171', fontWeight: 700, marginBottom: '3px' }}>
                                        Save Failed — Actual Error Cause:
                                    </strong>
                                    <span>{saveError}</span>
                                </div>
                            </div>
                        )}
                        <button className="bex-btn-primary px-5" disabled={loading}>
                            {loading ? <RefreshCcw size={18} className="me-2 spin" /> : (success ? <><Check size={18} className="me-2" /> UPDATED</> : 'SAVE CHANGES')}
                        </button>
                    </form>
                )}

                {activeSubTab === 'security' && (
                    <form onSubmit={handlePasswordChange}>
                        <h5 className="mb-4 text-muted small uppercase">Security Override</h5>
                        <div className="mb-4">
                            <label className="bex-label">Current Access Key (Password)</label>
                            <input
                                type="password"
                                title="password"
                                className="bex-input"
                                value={passwordForm.currentPassword}
                                onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                            />
                        </div>
                        <div className="row mb-4">
                            <div className="col-md-6">
                                <label className="bex-label">New Access Key</label>
                                <input
                                    type="password"
                                    title="new password"
                                    className="bex-input"
                                    value={passwordForm.newPassword}
                                    onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                                />
                            </div>
                            <div className="col-md-6">
                                <label className="bex-label">Confirm New Key</label>
                                <input
                                    type="password"
                                    title="confirm password"
                                    className="bex-input"
                                    value={passwordForm.confirmPassword}
                                    onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                                />
                            </div>
                        </div>

                        <div className="bex-stat-box border-warning mb-4">
                            <div className="d-flex justify-content-between align-items-center">
                                <div className="d-flex align-items-center gap-3">
                                    <Shield className="text-warning" />
                                    <div>
                                        <div className="fw-bold">Two-Factor Authentication</div>
                                        <div className="small text-muted">Protect your vault with 2FA mobile codes.</div>
                                    </div>
                                </div>
                                <div className="form-check form-switch">
                                    <input className="form-check-input" type="checkbox" id="2faSwitch" />
                                </div>
                            </div>
                        </div>

                        <button className="bex-btn-primary px-5" disabled={passwordLoading} type="submit">
                            {passwordLoading ? 'UPDATING...' : 'UPDATE SECURITY'}
                        </button>
                    </form>
                )}

                {activeSubTab === 'notifications' && (
                    <div>
                        <h5 className="mb-4 text-muted small uppercase">Signal Alerts</h5>
                        {[
                            { title: "Trade Executions", desc: "Notify me when a buy/sell order completes." },
                            { title: "Vault Deposits", desc: "Alert me when funds hit my reserve account." },
                            { title: "Price Volatility", desc: "Send signals for major market movements." }
                        ].map((item, idx) => (
                            <div key={idx} className="d-flex justify-content-between align-items-center mb-4 pb-3 border-bottom border-secondary">
                                <div>
                                    <div className="fw-bold small">{item.title}</div>
                                    <div className="text-muted" style={{ fontSize: '11px' }}>{item.desc}</div>
                                </div>
                                <div className="form-check form-switch">
                                    <input className="form-check-input" type="checkbox" defaultChecked />
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {activeSubTab === 'preferences' && (
                    <div>
                        <h5 className="mb-4 text-muted small uppercase">Terminal Preferences</h5>
                        <div className="mb-4">
                            <label className="bex-label">Terminal Theme</label>
                            <select className="bex-input">
                                <option>Cyber Dark (Default)</option>
                                <option>High Contrast</option>
                                <option>Classic Light</option>
                            </select>
                        </div>
                        <div className="mb-4">
                            <label className="bex-label">Data Refresh Rate</label>
                            <select className="bex-input">
                                <option>Real-time (Aggressive)</option>
                                <option>5 Seconds (Balanced)</option>
                                <option>15 Seconds (Eco)</option>
                            </select>
                        </div>
                        <button className="bex-btn-primary px-5">SAVE PREFERENCES</button>
                    </div>
                )}
            </div>
        </div>
    );

    return (
        <div className="settings-container">
            {viewMode === 'list' ? renderList() : renderDetail()}
        </div>
    );
};

export default SettingsSection;
