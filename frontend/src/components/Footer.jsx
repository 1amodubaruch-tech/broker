import React, { useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Twitter, Instagram, Linkedin, Mail, CheckCircle2, AlertCircle, Loader } from 'lucide-react';
import './Footer.css';

const Footer = () => {
  const [systemStatus, setSystemStatus] = useState(null); // null | 'checking' | 'online' | 'degraded' | 'offline'
  const [helpHovered, setHelpHovered] = useState(false);

  const checkSystemStatus = useCallback(async () => {
    if (systemStatus === 'checking') return;
    setSystemStatus('checking');
    try {
      const start = Date.now();
      await fetch(window.location.origin, { method: 'HEAD', cache: 'no-cache' });
      const latency = Date.now() - start;
      if (latency < 500) {
        setSystemStatus('online');
      } else {
        setSystemStatus('degraded');
      }
    } catch {
      setSystemStatus('offline');
    }
  }, [systemStatus]);

  const handleStatusLeave = () => {
    setTimeout(() => setSystemStatus(null), 300);
  };

  const getStatusDisplay = () => {
    switch (systemStatus) {
      case 'checking':
        return { icon: <Loader size={13} className="status-spinner" />, label: 'Checking...', color: '#f59e0b' };
      case 'online':
        return { icon: <CheckCircle2 size={13} />, label: 'All Systems Operational', color: '#2ebd67' };
      case 'degraded':
        return { icon: <AlertCircle size={13} />, label: 'Partial Degradation', color: '#f59e0b' };
      case 'offline':
        return { icon: <AlertCircle size={13} />, label: 'Service Disruption', color: '#f6465d' };
      default:
        return null;
    }
  };

  const statusDisplay = getStatusDisplay();

  return (
    <footer className="public-footer">
      <div className="footer-container">
        <div className="footer-grid">
          <div className="footer-brand-col">
            <Link to="/" className="footer-brand">
              <strong>BEx</strong> Broker
            </Link>
            <p className="footer-desc">
              Providing ultra-low latency execution, institutional-grade liquidity, and 24/7 security for professional traders worldwide.
            </p>
            <div className="footer-socials">
              <a href="#" className="social-icon"><Twitter size={20} /></a>
              <a href="#" className="social-icon"><Instagram size={20} /></a>
              <a href="#" className="social-icon"><Linkedin size={20} /></a>
            </div>
          </div>
          
          <div className="footer-links-col">
            <h4>Platform</h4>
            <Link to="/markets">Markets</Link>
            <Link to="/login">Trading Platform</Link>
            <Link to="/register">Open Account</Link>
          </div>

          <div className="footer-links-col">
            <h4>Support</h4>

            {/* Help Center with contact tooltip */}
            <div
              className="footer-tooltip-wrapper"
              onMouseEnter={() => setHelpHovered(true)}
              onMouseLeave={() => setHelpHovered(false)}
            >
              <a href={`mailto:bex@bexhangebroker.online`} className="footer-link-with-tooltip">
                Help Center
              </a>
              <div className={`footer-tooltip ${helpHovered ? 'visible' : ''}`}>
                <Mail size={13} />
                <span>bex@bexhangebroker.online</span>
              </div>
            </div>

            {/* System Status with real-time check */}
            <div
              className="footer-tooltip-wrapper"
              onMouseEnter={checkSystemStatus}
              onMouseLeave={handleStatusLeave}
            >
              <a href="#" className="footer-link-with-tooltip" onClick={(e) => e.preventDefault()}>
                <span className="status-dot-inline"></span>
                System Status
              </a>
              <div className={`footer-tooltip status-tooltip ${systemStatus ? 'visible' : ''}`}
                style={{ '--status-color': statusDisplay?.color }}>
                {systemStatus === 'checking' ? (
                  <span style={{ color: '#f59e0b', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Loader size={13} className="status-spinner" /> Checking...
                  </span>
                ) : statusDisplay ? (
                  <span style={{ color: statusDisplay.color, display: 'flex', alignItems: 'center', gap: 6 }}>
                    {statusDisplay.icon} {statusDisplay.label}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <div className="footer-links-col">
            <h4>Legal</h4>
            <Link to="/terms">Terms of Service</Link>
            <Link to="/privacy">Privacy Policy</Link>
            <a href="#">Risk Warning</a>
          </div>
        </div>
        
        <div className="footer-bottom">
          <p>&copy; 2021 - {new Date().getFullYear()} BExchange Broker. All rights reserved.</p>
          <div className="footer-contact">
            <Mail size={16} />
            <a href="mailto:bex@bexhangebroker.online" className="footer-email-link">
              bex@bexhangebroker.online
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
