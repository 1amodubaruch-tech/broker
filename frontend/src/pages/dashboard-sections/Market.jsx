import React, { useState, useMemo, useEffect } from 'react';
import { Search, TrendingUp, TrendingDown, ChevronRight, Activity, Globe, BarChart3 } from 'lucide-react';
import { TRADE_ASSETS } from '../../data/assets';
import './Market.css';

const MarketTicker = () => {
    useEffect(() => {
        const container = document.getElementById('tv-ticker-tape-container');
        if (container && !container.querySelector('script')) {
            const script = document.createElement('script');
            script.src = "https://s3.tradingview.com/external-embedding/embed-widget-ticker-tape.js";
            script.async = true;
            script.innerHTML = JSON.stringify({
                "symbols": [
                    { "proName": "FOREXCOM:SPX500", "title": "S&P 500" },
                    { "proName": "FOREXCOM:NSXUSD", "title": "Nasdaq 100" },
                    { "proName": "FX_IDC:EURUSD", "title": "EUR/USD" },
                    { "proName": "BITSTAMP:BTCUSD", "title": "BTC/USD" },
                    { "proName": "BITSTAMP:ETHUSD", "title": "ETH/USD" },
                    { "proName": "NASDAQ:AAPL", "title": "Apple Inc." },
                    { "proName": "NASDAQ:TSLA", "title": "Tesla, Inc." },
                    { "proName": "NASDAQ:NVDA", "title": "NVIDIA" }
                ],
                "showSymbolLogo": true,
                "colorTheme": "light",
                "isTransparent": true,
                "displayMode": "adaptive",
                "locale": "en"
            });
            container.appendChild(script);
        }
        return () => { if (container) container.innerHTML = ''; };
    }, []);
    return <div id="tv-ticker-tape-container" className="market-ticker-tape-container"></div>;
};

// Helper for generating deterministic sparkline data based on asset name
const getSparklineData = (name) => {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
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

const Market = ({ onSelectPair, livePrices }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');

  // Filtered Assets
  const filteredAssets = useMemo(() => {
    return TRADE_ASSETS.filter(asset => {
      const matchesSearch = asset.name.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesCategory = activeCategory === 'all' || asset.type === activeCategory;
      return matchesSearch && matchesCategory;
    });
  }, [searchTerm, activeCategory]);

  // Helper to get price and 24h change (mocked for assets not in livePrices)
  const getAssetData = (assetName) => {
    // Check if it's in livePrices
    const livePrice = livePrices[assetName];
    const spark = getSparklineData(assetName);
    if (livePrice) {
      return {
        price: livePrice,
        change: '+2.45%', // mock change for live prices for now
        isUp: true,
        points: spark.points
      };
    }

    // Mock stable prices for others based on asset name hash or just random-ish stable values
    let hash = 0;
    for (let i = 0; i < assetName.length; i++) {
      hash = assetName.charCodeAt(i) + ((hash << 5) - hash);
    }
    const basePrice = Math.abs(hash % 1000) + 50;
    const change = (hash % 500) / 100;
    const isUp = hash % 2 === 0;

    return {
      price: basePrice.toFixed(2),
      change: `${isUp ? '+' : ''}${change.toFixed(2)}%`,
      isUp: isUp,
      points: spark.points
    };
  };

  return (
    <div className="dashboard-market-container">
      <MarketTicker />
      <div className="market-list-header">
        <div className="market-list-info">
          <h2>Market Explorer</h2>
          <p>Real-time data for all active trading pairs and indexes.</p>
        </div>

        <div className="market-list-actions">
          <div className="list-search-wrapper">
            <Search size={18} />
            <input 
              type="text" 
              placeholder="Search market pairs..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          
          <div className="category-pill-selector">
            {['all', 'crypto', 'stock', 'forex'].map(cat => (
              <button 
                key={cat}
                className={`category-pill ${activeCategory === cat ? 'active' : ''}`}
                onClick={() => setActiveCategory(cat)}
              >
                {cat.charAt(0).toUpperCase() + cat.slice(1)}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="market-table-wrapper">
        <table className="market-table">
          <thead>
            <tr>
              <th>Asset Name</th>
              <th>Category</th>
              <th>Current Price</th>
              <th>24h Change</th>
              <th>Trend</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {filteredAssets.length > 0 ? (
              filteredAssets.map(asset => {
                const data = getAssetData(asset.name);
                const coinName = asset.name.split('/')[0].toLowerCase();
                return (
                  <tr key={asset.name} onClick={() => onSelectPair(asset.name)}>
                    <td>
                      <div className="asset-cell">
                        <div className={`asset-mini-icon ${asset.type} icon-${coinName}`}>
                          {asset.type === 'crypto' ? <Activity size={16} /> : asset.type === 'stock' ? <BarChart3 size={16} /> : <Globe size={16} />}
                        </div>
                        <div className="asset-names">
                          <span className="asset-symbol">{asset.name}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className={`asset-table-tag ${asset.type}`}>{asset.type}</span>
                    </td>
                    <td>
                      <span className="asset-table-price">${data.price}</span>
                    </td>
                    <td>
                      <span className={`asset-table-change ${data.isUp ? 'up' : 'down'}`}>
                        {data.isUp ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                        {data.change}
                      </span>
                    </td>
                    <td>
                      <div className="table-sparkline-wrapper">
                        <Sparkline values={data.points} isUp={data.isUp} />
                      </div>
                    </td>
                    <td>
                      <div className="market-status-badge">
                        <span className="dot"></span> Active
                      </div>
                    </td>
                    <td>
                      <button className="market-trade-btn">
                        Trade <ChevronRight size={14} />
                      </button>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan="7" className="table-no-results">
                  <Search size={32} />
                  <p>No pairs found matching "{searchTerm}"</p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default Market;
