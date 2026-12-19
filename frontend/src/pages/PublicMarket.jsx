import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { TrendingUp, Shield, Zap, Globe, ArrowRight, CheckCircle2 } from 'lucide-react';
import { TRADE_ASSETS } from '../data/assets';
import './PublicMarket.css';

// Helper for generating deterministic sparkline data based on asset name
const getSparklineData = (name) => {
  const safeName = typeof name === 'string' && name.trim() ? name : 'DEFAULT/USD';

  let hash = 0;
  for (let i = 0; i < safeName.length; i++) {
    hash = safeName.charCodeAt(i) + ((hash << 5) - hash);
  }

  const points = [];
  let currentVal = 50 + (Math.abs(hash) % 30);
  const isUp = hash % 2 === 0;

  for (let i = 0; i < 10; i++) {
    const change = ((hash + i) % 15) - (isUp ? 6 : 8);
    currentVal += change;
    points.push(currentVal);
  }

  return { points, isUp };
};

const Sparkline = ({ values, isUp }) => {
  const width = 80;
  const height = 30;
  const padding = 2;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const points = values.map((val, index) => {
    const x = padding + (index / (values.length - 1)) * (width - padding * 2);
    const y = padding + (1 - (val - min) / (max - min || 1)) * (height - padding * 2);
    return `${x},${y}`;
  }).join(' ');

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="sparkline-svg">
      <polyline
        fill="none"
        stroke={isUp ? '#10b981' : '#f43f5e'}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
};

const getAssetIcon = (asset) => {
  const safeType = typeof asset?.type === 'string' ? asset.type : 'crypto';
  const safeName = typeof asset?.name === 'string' && asset.name.trim() ? asset.name : 'DEFAULT/USD';

  if (safeType === 'crypto') {
    const coin = safeName.split('/')[0];
    switch (coin) {
      case 'BTC': return '₿';
      case 'ETH': return 'Ξ';
      case 'SOL': return 'S';
      case 'BNB': return 'B';
      case 'XRP': return 'X';
      case 'ADA': return 'A';
      default: return 'C';
    }
  }

  return safeType === 'stock' ? 'S' : 'F';
};

const PublicMarket = () => {
  const [activeCategory, setActiveCategory] = useState('all');

  const categories = [
    { id: 'all', name: 'All Markets' },
    { id: 'crypto', name: 'Cryptocurrencies' },
    { id: 'stock', name: 'Global Stocks' },
    { id: 'forex', name: 'Forex Pairs' }
  ];

  const safeTradeAssets = Array.isArray(TRADE_ASSETS)
    ? TRADE_ASSETS.filter((asset) => asset && typeof asset === 'object')
    : [];

  const filteredAssets = safeTradeAssets
    .filter((asset) => {
      const safeType = typeof asset?.type === 'string' ? asset.type : 'crypto';
      return activeCategory === 'all' || safeType === activeCategory;
    })
    .slice(0, 12);

  return (
    <div className="public-market-page">
      {/* Hero Section */}
      <section className="market-hero">
        <div className="hero-glow"></div>
        <div className="container">
          <div className="hero-content market-hero-content">
            <div className="market-badge">Live Market Data 2026</div>
            <h1>Trade the Global <span className="text-gradient">Financial Markets</span></h1>
            <p className="market-hero-subtitle">Access 100+ assets across Crypto, Stocks, and Forex with lightning-fast execution and zero hidden fees.</p>
            <div className="hero-actions">
              <Link to="/register" className="btn-primary">Start Trading <ArrowRight size={18} /></Link>
              <Link to="/login" className="btn-secondary">View Terminal</Link>
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="market-features">
        <div className="container">
          <div className="features-grid">
            <div className="feature-card">
              <div className="feature-icon"><Zap size={24} /></div>
              <h3>Ultra-Low Latency</h3>
              <p>Execute trades in under 30ms with our proprietary 2026 matching engine.</p>
            </div>
            <div className="feature-card">
              <div className="feature-icon"><Shield size={24} /></div>
              <h3>Deep Liquidity</h3>
              <p>Access institutional-grade liquidity pools for tighter spreads on every pair.</p>
            </div>
            <div className="feature-card">
              <div className="feature-icon"><Globe size={24} /></div>
              <h3>Global Access</h3>
              <p>Trade 24/7 across major global exchanges and decentralized networks.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Assets Explorer */}
      <section className="assets-explorer">
        <div className="container">
          <div className="section-header">
            <h2>Explore <span className="text-gradient">Instruments</span></h2>
            <p>Select a category to view our featured assets and their real-time performance.</p>
          </div>

          <div className="category-tabs">
            {categories.map(cat => (
              <button 
                key={cat.id}
                className={`category-tab ${activeCategory === cat.id ? 'active' : ''}`}
                onClick={() => setActiveCategory(cat.id)}
              >
                {cat.name}
              </button>
            ))}
          </div>

          <div className="assets-display-grid">
            {filteredAssets.length > 0 ? (
              filteredAssets.map((asset, index) => {
                const assetName = typeof asset?.name === 'string' && asset.name.trim() ? asset.name : 'DEFAULT/USD';
                const assetType = typeof asset?.type === 'string' ? asset.type : 'crypto';
                const chartData = getSparklineData(assetName);

                return (
                  <div key={assetName} className="public-asset-card" style={{ animationDelay: `${index * 0.05}s` }}>
                    <div className="asset-main">
                      <div className={`asset-icon ${assetType} icon-${assetName.split('/')[0].toLowerCase()}`}>
                        {getAssetIcon(asset)}
                      </div>
                      <div className="asset-info">
                        <h4>{assetName}</h4>
                        <span>{assetType.toUpperCase()}</span>
                      </div>
                    </div>
                    <div className="asset-meta">
                      <div className="sparkline-container">
                        <Sparkline values={chartData.points} isUp={chartData.isUp} />
                      </div>
                      <TrendingUp size={16} className={`trend-icon ${chartData.isUp ? 'up' : 'down'}`} style={{ color: chartData.isUp ? '#10b981' : '#f43f5e' }} />
                    </div>
                    <Link to="/login" className="trade-link">Trade <ArrowRight size={14} /></Link>
                  </div>
                );
              })
            ) : (
              <div className="public-asset-card" style={{ gridColumn: '1 / -1' }}>
                <div className="asset-info">
                  <h4>No markets available</h4>
                  <span>Please check your market data source.</span>
                </div>
              </div>
            )}
          </div>

          <div className="view-more-container">
            <Link to="/register" className="btn-outline">Open Account to See All 100+ Pairs</Link>
          </div>
        </div>
      </section>

      {/* Why Us Section */}
      <section className="why-us">
        <div className="container">
          <div className="why-us-grid">
            <div className="why-us-image">
              <div className="glass-stats">
                <div className="glass-item">
                  <span>Success Rate</span>
                  <h4>98.4%</h4>
                </div>
                <div className="glass-item">
                  <span>Users</span>
                  <h4>2M+</h4>
                </div>
              </div>
            </div>
            <div className="why-us-content">
              <h2>Why Professional Traders Choose <span className="text-green">BExchange</span></h2>
              <ul className="benefits-list">
                <li><CheckCircle2 size={20} className="check-icon" /> Institutional grade security and multi-sig wallets</li>
                <li><CheckCircle2 size={20} className="check-icon" /> 0.0% Commissions on all crypto-to-crypto pairs</li>
                <li><CheckCircle2 size={20} className="check-icon" /> Advanced API for automated trading bots</li>
                <li><CheckCircle2 size={20} className="check-icon" /> 24/7 Priority support in 15+ languages</li>
              </ul>
              <Link to="/register" className="btn-primary">Create Your Account Today</Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default PublicMarket;
