import React, { useState, useEffect } from 'react';
import API_BASE_URL from '../../config';
import { Users, Copy, Check, UserPlus, Award, TrendingUp } from 'lucide-react';
import LogoLoader from '../../components/LogoLoader';
import './Referrals.css';

const Referrals = () => {
  const [referralData, setReferralData] = useState({
    referralId: '',
    referrals: [],
    count: 0
  });
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [showNetwork, setShowNetwork] = useState(false);

  useEffect(() => {
    const fetchReferrals = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/api/user/referrals`, {
          headers: {
            'Authorization': `Bearer ${sessionStorage.getItem('token')}`
          }
        });
        const data = await response.json();
        if (response.ok) {
          setReferralData(data);
        }
      } catch (error) {
        console.error("Error fetching referrals:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchReferrals();
  }, []);

  const handleCopyLink = () => {
    const link = `${window.location.origin}/register?ref=${referralData.referralId}`;
    navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCopyId = () => {
    navigator.clipboard.writeText(referralData.referralId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return <LogoLoader size="md" text="Scanning Affiliate Network" subtext="Fetching tier structures and referral commissions..." />;
  }

  return (
    <div className="referral-container">
      <div className="referral-header">
        <div className="header-info">
          <h2>Affiliate Network</h2>
          <p>Earn 10% instant bonus on every deposit made by your referrals.</p>
        </div>
        <div className="referral-stats-mini">
          <div className="mini-stat">
            <Users size={20} />
            <span>{referralData.count} Referrals</span>
          </div>
        </div>
      </div>

      <div className="referral-cards">
        <div className="referral-id-card">
          <div className="card-top">
            <Award size={24} className="icon-green" />
            <h3>Your Referral ID</h3>
          </div>
          <div className="id-display">
            <code>{referralData.referralId || 'NOT_READY'}</code>
            <button className="copy-btn" onClick={handleCopyId}>
              {copied ? <Check size={18} /> : <Copy size={18} />}
            </button>
          </div>
          <p className="card-note">Share this ID with new users during registration.</p>
        </div>

        <div className="referral-link-card">
          <div className="card-top">
            <UserPlus size={24} className="icon-blue" />
            <h3>Direct Invite Link</h3>
          </div>
          <div className="link-display">
            <span className="link-text">{window.location.origin}/register?ref={referralData.referralId}</span>
            <button className="copy-btn" onClick={handleCopyLink}>
              {copied ? <Check size={18} /> : <Copy size={18} />}
            </button>
          </div>
          <button className="invite-btn" onClick={handleCopyLink}>Copy Affiliate Link</button>
        </div>
      </div>

      <div className="toggle-network-container">
        <button className="toggle-network-btn" onClick={() => setShowNetwork(!showNetwork)}>
          {showNetwork ? 'Hide Network' : 'View My Network'}
        </button>
      </div>

      {showNetwork && (
        <div className="referrals-list-section">
          <h3>Network Directory</h3>
          <div className="referral-table-wrapper">
            <table className="referral-table">
              <thead>
                <tr>
                  <th>Operator Name</th>
                  <th>Email Address</th>
                  <th>Registration Date</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {referralData.referrals.length > 0 ? (
                  referralData.referrals.map((ref, idx) => (
                    <tr key={idx}>
                      <td data-label="Operator Name">
                        <div className="user-cell">
                          <div className="user-avatar">{ref.fullName.charAt(0)}</div>
                          <span>{ref.fullName}</span>
                        </div>
                      </td>
                      <td data-label="Email Address">{ref.email}</td>
                      <td data-label="Registration Date">{new Date(ref.createdAt).toLocaleDateString()}</td>
                      <td data-label="Status">
                        <span className="status-tag active">Active</span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="4" className="no-referrals" data-label="Status">
                      <TrendingUp size={32} />
                      <p>Your network is empty. Start inviting to earn bonuses!</p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default Referrals;
