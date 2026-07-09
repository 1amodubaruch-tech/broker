import React, { useState } from 'react';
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

const SettingsSection = () => {
    const [user, setUser] = useState(() => {
        const saved = sessionStorage.getItem('user');
        return saved ? JSON.parse(saved) : { id: '', fullName: 'User', email: 'email@bex.systems', profilePicture: '' };
    });
    const [viewMode, setViewMode] = useState('list'); // 'list' or 'detail'
    const [activeSubTab, setActiveSubTab] = useState('profile');
    const [success, setSuccess] = useState(false);
    const [loading, setLoading] = useState(false);
    const [profilePic, setProfilePic] = useState(user.profilePicture || '');

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                setProfilePic(reader.result);
            };
            reader.readAsDataURL(file);
        }
    };

    const handleUpdate = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            const token = sessionStorage.getItem('token');
            const response = await fetch(`${API_BASE_URL}/api/user/update-profile`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    userId: user.id,
                    fullName: user.fullName,
                    profilePicture: profilePic
                })
            });

            const data = await response.json();
            if (response.ok) {
                setSuccess(true);
                // Update local storage
                const updatedUser = { ...user, fullName: data.user.fullName, profilePicture: data.user.profilePicture };
                sessionStorage.setItem('user', JSON.stringify(updatedUser));
                setUser(updatedUser);
                setTimeout(() => setSuccess(false), 3000);
            } else {
                alert(data.message || 'Update failed');
            }
        } catch (err) {
            console.error('Update profile error:', err);
            alert('An error occurred. Please try again.');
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
                <button className="btn btn-outline-danger btn-sm mt-2">DELETE ACCOUNT</button>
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
                                        cursor: 'pointer',
                                        boxShadow: '0 2px 5px rgba(0,0,0,0.2)'
                                    }}
                                >
                                    <Camera size={14} />
                                </label>
                                <input 
                                    id="profile-upload" 
                                    type="file" 
                                    accept="image/*" 
                                    style={{ display: 'none' }} 
                                    onChange={handleFileChange}
                                />
                            </div>
                            <div>
                                <h5 className="mb-1 text-main font-bold">{user.fullName || user.name}</h5>
                                <div className="text-muted small">Registered Account Status: <span className="text-green">ACTIVE</span></div>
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
                        <div className="mb-4">
                            <label className="bex-label">Phone Protocol</label>
                            <input type="tel" className="bex-input" placeholder="+234 ..." />
                        </div>
                        <button className="bex-btn-primary px-5" disabled={loading}>
                            {loading ? <RefreshCcw size={18} className="me-2 spin" /> : (success ? <><Check size={18} className="me-2" /> UPDATED</> : 'SAVE CHANGES')}
                        </button>
                    </form>
                )}

                {activeSubTab === 'security' && (
                    <div>
                        <h5 className="mb-4 text-muted small uppercase">Security Override</h5>
                        <div className="mb-4">
                            <label className="bex-label">Current Access Key (Password)</label>
                            <input type="password" title="password" className="bex-input" />
                        </div>
                        <div className="row mb-4">
                            <div className="col-md-6">
                                <label className="bex-label">New Access Key</label>
                                <input type="password" title="new password" className="bex-input" />
                            </div>
                            <div className="col-md-6">
                                <label className="bex-label">Confirm New Key</label>
                                <input type="password" title="confirm password" className="bex-input" />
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

                        <button className="bex-btn-primary px-5">UPDATE SECURITY</button>
                    </div>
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
