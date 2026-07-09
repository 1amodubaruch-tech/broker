import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, ArrowLeft, Eye, EyeOff } from 'lucide-react';
import './AdminAccessPortal.css';

const AdminAccessPortal = () => {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Read admin password from environment variable
  const ADMIN_PASSWORD = import.meta.env.VITE_ADMIN_PASSWORD;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    // Verify password
    if (password === ADMIN_PASSWORD) {
      // Store admin auth token in sessionStorage
      sessionStorage.setItem('adminPortalAccess', 'true');
      sessionStorage.setItem('adminAccessTime', new Date().getTime());
      navigate('/admin-terminal-dashboard');
    } else {
      setError('Incorrect password. Access denied.');
      setPassword('');
    }

    setLoading(false);
  };

  return (
    <div className="admin-access-wrapper">
      <div className="admin-access-container">
        <div className="access-header">
          <button className="back-btn" onClick={() => navigate('/')}>
            <ArrowLeft size={20} /> Back to Home
          </button>
        </div>

        <div className="access-card">
          <div className="access-icon">
            <Lock size={48} color="#2ebd67" />
          </div>

          <h1 className="access-title">Admin Portal</h1>
          <p className="access-subtitle">Secure Access Required</p>

          <form onSubmit={handleSubmit} className="access-form">
            <div className="password-field">
              <label>Portal Password</label>
              <div className="password-input-wrapper">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter secure password"
                  disabled={loading}
                  autoFocus
                />
                <button
                  type="button"
                  className="toggle-password"
                  onClick={() => setShowPassword(!showPassword)}
                  disabled={loading}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {error && <div className="access-error">{error}</div>}

            <button
              type="submit"
              className="access-submit"
              disabled={loading || !password}
            >
              {loading ? 'Verifying...' : 'Unlock Admin Panel'}
            </button>
          </form>

          <div className="access-footer">
            <p>🔒 This portal is protected. Unauthorized access attempts are monitored.</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminAccessPortal;
