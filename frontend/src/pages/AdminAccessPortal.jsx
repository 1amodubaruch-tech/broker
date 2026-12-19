import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, ArrowLeft, Eye, EyeOff } from 'lucide-react';
import API_BASE_URL from '../config';
import './AdminAccessPortal.css';

const AdminAccessPortal = () => {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Read admin password from environment variable
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const enteredPassword = password.trim();
    if (!enteredPassword) {
      setError('Please enter the admin password.');
      setLoading(false);
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/portal-verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ password: enteredPassword })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || 'Incorrect password. Access denied.');
      }

      sessionStorage.setItem('adminPortalAccess', 'true');
      localStorage.setItem('adminPortalAccess', 'true');
      sessionStorage.setItem('adminAccessTime', String(Date.now()));
      localStorage.setItem('adminAccessTime', String(Date.now()));
      sessionStorage.setItem('adminPortalSecret', enteredPassword);
      localStorage.setItem('adminPortalSecret', enteredPassword);
      if (data.adminToken) {
        sessionStorage.setItem('adminToken', data.adminToken);
        localStorage.setItem('adminToken', data.adminToken);
      }
      window.location.replace('/admin-terminal-dashboard');
    } catch (err) {
      setError(err.message || 'Incorrect password. Access denied.');
      setPassword('');
    } finally {
      setLoading(false);
    }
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
