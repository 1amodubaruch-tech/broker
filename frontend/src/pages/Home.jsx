import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  UserPlus, LogIn, Wallet, TrendingUp, CheckCircle,
  Bell, Globe, Star, ArrowRight, Mail,
  ShieldCheck, ChevronLeft, ChevronRight,
  Zap, Lock, Coins, Award, Gauge, Trophy, Clock
} from 'lucide-react';
import API_BASE_URL from '../config';
import './Home.css';

const API = API_BASE_URL;

const tickerData = [
  { name: "BTC/USD", price: "64,231.50", change: "+2.4%", isCrypto: true },
  { name: "ETH/USD", price: "3,452.12", change: "+1.8%", isCrypto: true },
  { name: "SOL/USD", price: "145.22", change: "-0.5%", isCrypto: true },
  { name: "BNB/USD", price: "582.10", change: "+0.3%", isCrypto: true },
  { name: "AAPL", price: "172.45", change: "+1.2%", isCrypto: true },
  { name: "TSLA", price: "168.30", change: "-2.1%", isCrypto: true },
  { name: "NVDA", price: "892.11", change: "+4.5%", isCrypto: true },
  { name: "GBP/USD", price: "1.2734", change: "+0.1%", isCrypto: false },
];

const awardsData = [
  {
    flag: '🇬🇧', country: 'United Kingdom', users: '12,400+', award: 'Best Forex Broker 2024',
    badge: '🏆', rating: 4.9, highlight: 'Most Trusted'
  },
  {
    flag: '🇺🇸', country: 'United States', users: '18,700+', award: 'Top Investment Platform',
    badge: '🥇', rating: 4.8, highlight: 'Highest Returns'
  },
  {
    flag: '🇨🇭', country: 'Switzerland', users: '16,400+', award: 'Best Digital Asset Custody & Security',
    badge: '🛡️', rating: 5.0, highlight: 'Swiss Banking Standard'
  },
  {
    flag: '🇸🇬', country: 'Singapore', users: '9,800+', award: 'Asia-Pacific Excellence Award',
    badge: '⭐', rating: 5.0, highlight: 'Perfect Score'
  },
  {
    flag: '🇦🇪', country: 'UAE', users: '7,300+', award: 'Middle East Fintech Award',
    badge: '💎', rating: 4.8, highlight: 'Elite Trader Choice'
  },
  {
    flag: '🇩🇪', country: 'Germany', users: '11,200+', award: 'European Trading Excellence',
    badge: '🎖️', rating: 4.7, highlight: 'Most Reliable'
  },
  {
    flag: '🇨🇦', country: 'Canada', users: '8,500+', award: 'Best Customer Service',
    badge: '🏆', rating: 4.9, highlight: '24/7 Support'
  },
  {
    flag: '🇦🇺', country: 'Australia', users: '6,900+', award: 'Asia-Pacific Growth Award',
    badge: '🥇', rating: 4.8, highlight: 'Fast Growing'
  },
];

const reviews = [
  { name: "James Anderson", country: "UK", comment: "The 0.01s execution is real. No slippage on high-volume news trades.", rating: 5 },
  { name: "Marc Oberholzer", country: "CH", comment: "The fastest settlement and withdrawal system I've tested. Institutional-grade execution for prop traders.", rating: 5 },
  { name: "Chen Wei", country: "SG", comment: "Institutional grade liquidity and very clean UI. Best for scalping.", rating: 5 },
  { name: "Elena Rodriguez", country: "ES", comment: "The security protocols give me peace of mind with large capital.", rating: 5 },
  { name: "Michael Chen", country: "US", comment: "Excellent customer support and very intuitive dashboard features.", rating: 5 },
  { name: "Felix Vance", country: "US", comment: "The customer care is top-notch and they respond in less than 5 minutes.", rating: 4 },
  { name: "Arlo Winters", country: "CH", comment: "I think i will be sticking around for a long time .", rating: 5 },
  { name: "Noah Sterling", country: "DE", comment: "Great platform for trading and investment.", rating: 4 },
  { name: "Ben Daniels", country: "FR", comment: "Didn't believe that this website was real but it was and i never regret using it", rating: 5 },
  { name: "Boris Stanley", country: "JP", comment: "I recommend it to everyone.", rating: 5 },
  { name: "Blake Johnson", country: "AO", comment: "I didn't expect this. I was wrong.", rating: 5 },
  { name: "Tim", country: "BE", comment: "i made 20% of my investment in a month", rating: 5 },
  { name: "Leo Thompson", country: "AR", comment: "All i can say is try it out.", rating: 5 },
  { name: "Reuben Damien", country: "AF", comment: "The connection problem in my country has made me lost a lot, can you help me get it back?.", rating: 3 },
  { name: "Fred Davis", country: "UK", comment: "Have some faith and you will see how perfectly it works", rating: 4 },
  { name: "Emma Kingston", country: "US", comment: "Thank you so much BEX. you are amazing.", rating: 5 },
  { name: "Liam Dennise", country: "CA", comment: "They encourage little investments with high yield income.", rating: 5 }
];

const traderTrades = [
  { name: "Alexander Wright", country: "United Kingdom", flag: "🇬🇧", amount: "$14,500", asset: "BTC/USD" },
  { name: "Sophia Briggs", country: "United States", flag: "🇺🇸", amount: "$100,000", asset: "NVDA" },
  { name: "Marc Oberholzer", country: "Switzerland", flag: "🇨🇭", amount: "$68,400", asset: "BTC/USD" },
  { name: "Kenji Takahashi", country: "Japan", flag: "🇯🇵", amount: "$24,500", asset: "ETH/USD" },
  { name: "Sarah Jenkins", country: "United Kingdom", flag: "🇬🇧", amount: "$12,400", asset: "ETH/USD" },
  { name: "Maximilian Richter", country: "Germany", flag: "🇩🇪", amount: "$38,200", asset: "EUR/USD" },
  { name: "Chen Wei", country: "Singapore", flag: "🇸🇬", amount: "$18,500", asset: "BTC/USD" },
  { name: "David Sterling", country: "United States", flag: "🇺🇸", amount: "$45,000", asset: "SOL/USD" },
  { name: "Zaid Al-Mansoor", country: "UAE", flag: "🇦🇪", amount: "$35,000", asset: "BTC/USD" },
  { name: "Elena Rodriguez", country: "Spain", flag: "🇪🇸", amount: "$50,000", asset: "BTC/USD" },
  { name: "Liam Dennise", country: "Canada", flag: "🇨🇦", amount: "$10,000", asset: "ETH/USD" },
  { name: "Beat Schneider", country: "Switzerland", flag: "🇨🇭", amount: "$85,000", asset: "XAU/USD" },
  { name: "Oliver Hayes", country: "Australia", flag: "🇦🇺", amount: "$6,000", asset: "TSLA" },
  { name: "Lars van Dijk", country: "Netherlands", flag: "🇳🇱", amount: "$28,700", asset: "BTC/USD" },
  { name: "Michael Chen", country: "United States", flag: "🇺🇸", amount: "$2,100", asset: "SOL/USD" },
  { name: "Antoine Laurent", country: "France", flag: "🇫🇷", amount: "$16,300", asset: "EUR/USD" },
  { name: "Min-Jun Park", country: "South Korea", flag: "🇰🇷", amount: "$42,000", asset: "ETH/USD" },
  { name: "Carlos Mendoza", country: "Spain", flag: "🇪🇸", amount: "$20,000", asset: "EUR/USD" },
  { name: "Matteo Rossi", country: "Italy", flag: "🇮🇹", amount: "$11,500", asset: "BTC/USD" },
  { name: "Charlotte Evans", country: "United Kingdom", flag: "🇬🇧", amount: "$32,800", asset: "GBP/USD" },
  { name: "Tariq Al-Hashimi", country: "UAE", flag: "🇦🇪", amount: "$94,000", asset: "BTC/USD" },
  { name: "Erik Lindqvist", country: "Sweden", flag: "🇸🇪", amount: "$15,200", asset: "SOL/USD" },
  { name: "Emma Kingston", country: "United States", flag: "🇺🇸", amount: "$15,800", asset: "AAPL" },
  { name: "Arlo Winters", country: "Switzerland", flag: "🇨🇭", amount: "$72,600", asset: "BTC/USD" },
  { name: "Lucas Silveira", country: "Brazil", flag: "🇧🇷", amount: "$8,500", asset: "SOL/USD" },
  { name: "Noah Sterling", country: "Germany", flag: "🇩🇪", amount: "$7,200", asset: "GBP/USD" },
  { name: "Doris Finch", country: "Ireland", flag: "🇮🇪", amount: "$4,900", asset: "BNB/USD" },
  { name: "Daiki Tanaka", country: "Japan", flag: "🇯🇵", amount: "$52,000", asset: "BTC/USD" },
  { name: "Liam Stan", country: "New Zealand", flag: "🇳🇿", amount: "$40,500", asset: "BTC/USD" },
  { name: "Mathieu Moreau", country: "France", flag: "🇫🇷", amount: "$22,400", asset: "ETH/USD" },
  { name: "Darryl Tan", country: "Singapore", flag: "🇸🇬", amount: "$64,000", asset: "NVDA" },
  { name: "Henrik Dahl", country: "Norway", flag: "🇳🇴", amount: "$19,600", asset: "BTC/USD" },
  { name: "Christopher Hayes", country: "United States", flag: "🇺🇸", amount: "$120,000", asset: "BTC/USD" },
  { name: "Mirabel Tim", country: "Canada", flag: "🇨🇦", amount: "$3,500", asset: "ETH/USD" },
  { name: "Florian Huber", country: "Austria", flag: "🇦🇹", amount: "$13,800", asset: "EUR/USD" },
  { name: "Christian Møller", country: "Denmark", flag: "🇩🇰", amount: "$31,500", asset: "ETH/USD" },
  { name: "Boris Stanley", country: "Japan", flag: "🇯🇵", amount: "$14,200", asset: "BTC/USD" },
  { name: "Chloe Bennett", country: "United States", flag: "🇺🇸", amount: "$18,900", asset: "TSLA" },
  { name: "Ben Daniels", country: "France", flag: "🇫🇷", amount: "$8,800", asset: "EUR/USD" },
  { name: "Connor O'Brien", country: "Ireland", flag: "🇮🇪", amount: "$27,400", asset: "BTC/USD" },
  { name: "Hamad Al-Nuaimi", country: "UAE", flag: "🇦🇪", amount: "$150,000", asset: "BTC/USD" },
  { name: "Lukas Weber", country: "Germany", flag: "🇩🇪", amount: "$9,300", asset: "SOL/USD" },
  { name: "Callum Smith", country: "Australia", flag: "🇦🇺", amount: "$36,200", asset: "NDX100" },
  { name: "Tiago Silva", country: "Portugal", flag: "🇵🇹", amount: "$12,800", asset: "ETH/USD" },
  { name: "Sven Bakker", country: "Netherlands", flag: "🇳🇱", amount: "$44,000", asset: "BTC/USD" },
  { name: "Ji-Hoon Kim", country: "South Korea", flag: "🇰🇷", amount: "$58,500", asset: "BTC/USD" },
  { name: "George Harrington", country: "United Kingdom", flag: "🇬🇧", amount: "$62,000", asset: "ETH/USD" },
  { name: "Jonathan Roy", country: "Canada", flag: "🇨🇦", amount: "$21,000", asset: "AAPL" },
  { name: "Lorenzo Bianchi", country: "Italy", flag: "🇮🇹", amount: "$17,500", asset: "EUR/USD" },
  { name: "Kelvin Cheng", country: "Hong Kong", flag: "🇭🇰", amount: "$82,000", asset: "BTC/USD" },
  { name: "Astrid Berg", country: "Sweden", flag: "🇸🇪", amount: "$26,300", asset: "AVAX/USD" },
  { name: "Ethan Ross", country: "United States", flag: "🇺🇸", amount: "$5,400", asset: "SOL/USD" },
  { name: "Beatriz Santos", country: "Brazil", flag: "🇧🇷", amount: "$14,700", asset: "BTC/USD" },
  { name: "Fabian Keller", country: "Switzerland", flag: "🇨🇭", amount: "$115,000", asset: "BTC/USD" },
  { name: "Finn Macleod", country: "New Zealand", flag: "🇳🇿", amount: "$33,100", asset: "ETH/USD" },
  { name: "Aaron Teo", country: "Singapore", flag: "🇸🇬", amount: "$29,000", asset: "BTC/USD" },
  { name: "Mathias Olsen", country: "Norway", flag: "🇳🇴", amount: "$11,200", asset: "ETH/USD" },
  { name: "Julien Mercier", country: "France", flag: "🇫🇷", amount: "$47,600", asset: "BTC/USD" },
  { name: "Hannah Schmidt", country: "Germany", flag: "🇩🇪", amount: "$19,800", asset: "EUR/USD" },
  { name: "Lucas Miller", country: "United States", flag: "🇺🇸", amount: "$37,500", asset: "BTC/USD" }
];

const SatisfiedCountries = () => {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % awardsData.length);
    }, 3200);
    return () => clearInterval(timer);
  }, []);

  const goTo = (i) => setActiveIndex(i);
  const prev = () => setActiveIndex((prev) => (prev - 1 + awardsData.length) % awardsData.length);
  const next = () => setActiveIndex((prev) => (prev + 1) % awardsData.length);

  const item = awardsData[activeIndex];

  return (
    <section className="awards-section">
      <div className="awards-header">
        <div className="awards-label">🌍 Global Recognition</div>
        <h2 className="awards-title">Trusted Across the World</h2>
        <p className="awards-subtitle">Award-winning performance recognized by traders in 30+ countries.</p>
      </div>

      <div className="awards-slideshow">
        <button className="awards-nav prev" onClick={prev} aria-label="Previous">&#8249;</button>

        <div className="awards-card">
          <div className="awards-flag">{item.flag}</div>
          <div className="awards-badge-pill">{item.badge} {item.highlight}</div>
          <h3 className="awards-country">{item.country}</h3>
          <p className="awards-award-title">{item.award}</p>
          <div className="awards-stars">
            {[...Array(5)].map((_, i) => (
              <span key={i} className={i < Math.floor(item.rating) ? 'star filled' : 'star'}>★</span>
            ))}
            <span className="awards-rating-num">{item.rating}</span>
          </div>
          <div className="awards-users">
            <span className="awards-users-count">{item.users}</span>
            <span className="awards-users-label"> satisfied traders</span>
          </div>
        </div>

        <button className="awards-nav next" onClick={next} aria-label="Next">&#8250;</button>
      </div>

      <div className="awards-dots">
        {awardsData.map((_, i) => (
          <button
            key={i}
            className={`awards-dot ${i === activeIndex ? 'active' : ''}`}
            onClick={() => goTo(i)}
            aria-label={`Go to slide ${i + 1}`}
          />
        ))}
      </div>

      <div className="awards-countries-strip">
        {awardsData.map((a, i) => (
          <button
            key={i}
            className={`strip-item ${i === activeIndex ? 'active' : ''}`}
            onClick={() => goTo(i)}
          >
            <span className="strip-flag">{a.flag}</span>
            <span className="strip-name">{a.country}</span>
          </button>
        ))}
      </div>
    </section>
  );
};

const Home = () => {
  const navigate = useNavigate();

  // Notification Logic
  const [showNotify, setShowNotify] = useState(false);
  const [currentTrade, setCurrentTrade] = useState({
    name: "Alexander Wright",
    country: "United Kingdom",
    flag: "🇬🇧",
    amount: "$14,500",
    asset: "BTC/USD",
    time: "Just now"
  });
  const [supportFullName, setSupportFullName] = useState('');
  const [supportEmail, setSupportEmail] = useState('');
  const [supportIssueType, setSupportIssueType] = useState('Crypto issue');
  const [supportDetails, setSupportDetails] = useState('');
  const [supportImageName, setSupportImageName] = useState('');
  const [supportImageData, setSupportImageData] = useState('');
  const [supportSubmitting, setSupportSubmitting] = useState(false);
  const [supportStatusMessage, setSupportStatusMessage] = useState('');

  // Review Slideshow Logic
  const [currentReviewIndex, setCurrentReviewIndex] = useState(0);

  const nextReview = () => {
    setCurrentReviewIndex((prev) => (prev + 1) % reviews.length);
  };

  const handleSupportImageChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) {
      setSupportImageName('');
      setSupportImageData('');
      return;
    }
    setSupportImageName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setSupportImageData(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleSupportSubmit = async (event) => {
    event.preventDefault();
    setSupportStatusMessage('');

    if (!supportFullName.trim() || !supportEmail.trim() || !supportDetails.trim()) {
      setSupportStatusMessage('Please provide your name, email, and exact issue details.');
      return;
    }

    setSupportSubmitting(true);
    try {
      const baseUrl = API.endsWith('/api') ? API : `${API}/api`;
      const supportEndpoint = `${baseUrl}/support/crypto-issue`;
      const res = await fetch(supportEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          fullName: supportFullName.trim(),
          email: supportEmail.trim(),
          issueType: supportIssueType,
          details: supportDetails.trim(),
          imageData: supportImageData
        })
      });

      const responseText = await res.text();
      let data = {};
      if (responseText) {
        try {
          data = JSON.parse(responseText);
        } catch {
          data = { message: responseText.includes('<!doctype html') || responseText.includes('<html')
            ? 'The support service returned an unexpected response. Please try again in a moment.'
            : 'The support service is temporarily unavailable. Please try again later.' };
        }
      }

      if (!res.ok) {
        throw new Error(data.message || 'Failed to send support request.');
      }

      setSupportStatusMessage(data.message || 'Thank you. Your support request has been submitted — you will receive assistance in less than 72 hours.');
      setSupportFullName('');
      setSupportEmail('');
      setSupportIssueType('Crypto issue');
      setSupportDetails('');
      setSupportImageName('');
      setSupportImageData('');
    } catch (err) {
      console.error('Support request failed:', err);
      setSupportStatusMessage(err.message || 'Unable to send your request right now. Please try again later.');
    } finally {
      setSupportSubmitting(false);
    }
  };

  const prevReview = () => {
    setCurrentReviewIndex((prev) => (prev - 1 + reviews.length) % reviews.length);
  };

  useEffect(() => {
    let notifyTimeout;
    let initialTimeout;
    const timeOptions = [
      'Just now', '12s ago', '25s ago', '40s ago',
      '1m ago', '2m ago', '3m ago', '4m ago', '5m ago',
      '7m ago', '9m ago', '12m ago', '15m ago'
    ];

    const displayRandomTrade = () => {
      const randomTrade = traderTrades[Math.floor(Math.random() * traderTrades.length)];
      const randomTime = timeOptions[Math.floor(Math.random() * timeOptions.length)];
      setCurrentTrade({ ...randomTrade, time: randomTime });
      setShowNotify(true);
      notifyTimeout = setTimeout(() => setShowNotify(false), 5200);
    };

    // Trigger initial notification smoothly shortly after landing
    initialTimeout = setTimeout(displayRandomTrade, 1800);

    // Continuous notification interval
    const notifyInterval = setInterval(displayRandomTrade, 9500);

    // Review Slideshow Interval
    const reviewInterval = setInterval(() => {
      setCurrentReviewIndex((prev) => (prev + 1) % reviews.length);
    }, 6000);

    return () => {
      if (initialTimeout) clearTimeout(initialTimeout);
      clearInterval(notifyInterval);
      clearInterval(reviewInterval);
      if (notifyTimeout) clearTimeout(notifyTimeout);
    };
  }, []);

  return (
    <div className="home-wrapper">

      {/* Live Trader Trade Notification */}
      <div className={`investment-notification ${showNotify ? 'slide-in' : 'slide-out'}`}>
        <div className="notify-icon">
          <TrendingUp size={18} color="#2ebd67" />
          <span className="notify-pulse-dot"></span>
        </div>
        <div className="notify-content">
          <div className="notify-top-row">
            <span className="notify-user">{currentTrade.name}</span>
            <span className="notify-country-badge" title={currentTrade.country}>
              <span className="notify-flag">{currentTrade.flag}</span>
              <span className="notify-country-name">{currentTrade.country}</span>
            </span>
          </div>
          <p className="notify-trade-details">
            just traded <strong className="notify-amount">{currentTrade.amount}</strong>
            {currentTrade.asset && <span className="notify-asset-tag">{currentTrade.asset}</span>}
          </p>
          <div className="notify-bottom-row">
            <span className="notify-time">
              <Clock size={11} /> {currentTrade.time || 'Just now'}
            </span>
            <span className="notify-status">
              <CheckCircle size={11} color="#2ebd67" /> Executed
            </span>
          </div>
        </div>
      </div>

      {/* Hero Section */}
      <section className="hero-container">
        <div className="hero-card">
          <div className="hero-card-bg"></div>
          <div className="hero-content">
            <h1>The Future of <br /><span className="text-gradient">Digital Asset Trading</span></h1>
            <p className="hero-subtitle">BExchange provides ultra-low latency execution, institutional-grade liquidity, and 24/7 security.</p>
            <div className="hero-btns">
              <Link to="/register" className="btn-main">Get Started</Link>
              <button className="btn-outline" onClick={() => navigate('/markets')}>View Markets</button>
            </div>
          </div>
        </div>
      </section>

      {/* Market Ticker */}
      <div className="ticker-wrap">
        <div className="ticker-move">
          {[...tickerData, ...tickerData].map((item, index) => (
            <div className="ticker-item" key={index}>
              <span className="ticker-name">{item.name}</span>
              <span className="ticker-price">{item.isCrypto ? '$' : ''}{item.price}</span>
              <span className={`ticker-change ${item.change.includes('+') ? 'up' : 'down'}`}>{item.change}</span>
            </div>
          ))}
        </div>
      </div>

      {/* About Section */}
      <section className="about-section">
        <div className="about-container">
          <div className="about-trust-box">
            <h2 className="trust-count">320,000+</h2>
            <p className="trust-text">Prop Firm Traders Trusted Us Worldwide</p>
          </div>
          <div className="about-bio">
            <h3 className="bio-title">Why Professionals Choose <span className="text-green">BExchange</span></h3>
            <p className="bio-description">Our infrastructure is specifically engineered for Prop Firm traders who demand precision. We are recognized globally for having the fastest payout system in the industry.</p>
            <ul className="bio-list">
              <li><CheckCircle size={18} color="#2ebd67" /> Instant Payout Processing</li>
              <li><CheckCircle size={18} color="#2ebd67" /> Deep Institutional Liquidity</li>
            </ul>
          </div>
        </div>
      </section>

      {/* Process Section */}
      <section className="process-section">
        <h2 className="process-main-title">Easy Account Creation Process</h2>
        <div className="process-grid">
          {['Register', 'Login', 'Deposit', 'Trade'].map((step, i) => (
            <div className="process-card" key={i}>
              <div className="step-number">{i + 1}</div>
              {i === 0 && <UserPlus size={40} color="#2ebd67" />}
              {i === 1 && <LogIn size={40} color="#2ebd67" />}
              {i === 2 && <Wallet size={40} color="#2ebd67" />}
              {i === 3 && <TrendingUp size={40} color="#2ebd67" />}
              <h3>{step}</h3>
              <p>Sign up and start trading your favorite pairs in minutes.</p>
            </div>
          ))}
        </div>
      </section>

      {/* Satisfied Countries & Awards */}
      <SatisfiedCountries />

      {/* Why We Stand Out Section */}
      <section className="standout-section">
        <div className="standout-container">
          <div className="standout-header">
            <h2>Why We Stand Out</h2>
            <p>Industry-leading advantages that set BExchange apart from the competition.</p>
          </div>

          <div className="standout-grid">
            <div className="standout-card">
              <div className="standout-icon">
                <Zap size={28} color="#2ebd67" />
              </div>
              <h3>Ultra-Fast Execution</h3>
              <p>0.01-second order execution ensures you never miss critical market movements. Our institutional-grade infrastructure prioritizes speed and reliability.</p>
            </div>

            <div className="standout-card">
              <div className="standout-icon">
                <Lock size={28} color="#2ebd67" />
              </div>
              <h3>24/7 Security Protocols</h3>
              <p>Military-grade encryption and real-time monitoring protect your capital. All accounts backed by institutional-level security audits and compliance standards.</p>
            </div>

            <div className="standout-card">
              <div className="standout-icon">
                <Coins size={28} color="#2ebd67" />
              </div>
              <h3>Deep Institutional Liquidity</h3>
              <p>Access to premium dark pools and multiple liquidity sources ensures minimal slippage. Trade major and exotic pairs with institutional-grade execution.</p>
            </div>

            <div className="standout-card">
              <div className="standout-icon">
                <Globe size={28} color="#2ebd67" />
              </div>
              <h3>Global Infrastructure</h3>
              <p>Redundant server clusters across 6 continents guarantee 99.99% uptime. Local latency optimization ensures fastest connections from every major trading hub worldwide.</p>
            </div>

            <div className="standout-card">
              <div className="standout-icon">
                <Award size={28} color="#2ebd67" />
              </div>
              <h3>Exclusive Token Rewards</h3>
              <p>Earn BEX tokens for a lasting partnership with BExchange. The longer you trade with us, the more tokens you accumulate—redeemable for fee discounts and exclusive perks.</p>
            </div>

            <div className="standout-card">
              <div className="standout-icon">
                <Gauge size={28} color="#2ebd67" />
              </div>
              <h3>Elite Risk Management</h3>
              <p>Advanced risk controls with real-time portfolio monitoring. AI-powered alerts and circuit breakers protect your account while maintaining trading flexibility.</p>
            </div>
          </div>
        </div>
      </section>

      {/* --- Trade with Professionals CTA --- */}
      <section className="cta-professional professional-bg">
        <div className="cta-overlay"></div>
        <div className="cta-content">
          <div className="cta-badge"><ShieldCheck size={16} /> Elite Trading Environment</div>
          <h2>Trade Side-by-Side With <span className="text-green">Industry Professionals</span></h2>
          <p>Join thousands of funded traders leveraging our institutional dark pools and high-frequency algorithms.</p>
          <Link to="/login" className="btn-pro-trade">
            Access Professional Terminal <ArrowRight size={20} />
          </Link>
        </div>
      </section>

      {/* --- Review Slideshow Section --- */}
      <section className="reviews-section">
        <div className="reviews-header">
          <h2>Trader Feedbacks</h2>
          <p>What the global community says about BExchange.</p>
        </div>

        <div className="reviews-slider-container">
          <button className="slider-btn prev" onClick={prevReview}><ChevronLeft size={30} /></button>

          <div className="review-slide">
            <div className="review-card active">
              <div className="rating">
                {[...Array(reviews[currentReviewIndex].rating)].map((_, j) => (
                  <Star key={j} size={18} fill="#2ebd67" color="#2ebd67" />
                ))}
              </div>
              <p className="review-text">"{reviews[currentReviewIndex].comment}"</p>
              <div className="review-author">
                <div className="author-avatar">{reviews[currentReviewIndex].name[0]}</div>
                <div>
                  <p className="author-name">{reviews[currentReviewIndex].name}</p>
                  <p className="author-country">Verified Trader • {reviews[currentReviewIndex].country}</p>
                </div>
              </div>
            </div>
          </div>

          <button className="slider-btn next" onClick={nextReview}><ChevronRight size={30} /></button>
        </div>

        <div className="slider-dots">
          {reviews.map((_, i) => (
            <span
              key={i}
              className={`dot ${i === currentReviewIndex ? 'active' : ''}`}
              onClick={() => setCurrentReviewIndex(i)}
            ></span>
          ))}
        </div>
      </section>

      <section className="support-section">
        <div className="support-card">
          <div className="support-header">
            <div>
              <p className="support-label">24/7 Crypto Recovery Support</p>
              <h2>Lost coins, wallet issues, or suspicious activity?</h2>
              <p className="support-description">Submit your exact details below and our recovery team will contact you. Assistance is provided within 72 hours.</p>
            </div>
            <div className="support-hero-icon">
              <Mail size={28} />
            </div>
          </div>

          <form className="support-form" onSubmit={handleSupportSubmit}>
            <div className="support-row">
              <label className="support-field">
                <span>Name</span>
                <input
                  type="text"
                  value={supportFullName}
                  onChange={(e) => setSupportFullName(e.target.value)}
                  placeholder="Full name"
                  required
                />
              </label>
              <label className="support-field">
                <span>Email</span>
                <input
                  type="email"
                  value={supportEmail}
                  onChange={(e) => setSupportEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                />
              </label>
            </div>

            <div className="support-row">
              <label className="support-field support-fullwidth">
                <span>Issue type</span>
                <select value={supportIssueType} onChange={(e) => setSupportIssueType(e.target.value)}>
                  <option>Crypto issue</option>
                  <option>Claim lost coins</option>
                  <option>Security concern</option>
                  <option>Other</option>
                </select>
              </label>
            </div>

            <label className="support-field support-fullwidth">
              <span>Exact details</span>
              <textarea
                value={supportDetails}
                onChange={(e) => setSupportDetails(e.target.value)}
                placeholder="Describe the issue with as much detail as possible, including transaction IDs, wallet addresses, and dates."
                rows={6}
                required
              />
            </label>

            <label className="support-field support-fullwidth support-file-field">
              <span>Upload screenshot or proof</span>
              <div className="support-file-input-wrapper">
                <input type="file" accept="image/*" onChange={handleSupportImageChange} />
                <span>{supportImageName || 'Attach an image file (optional)'}</span>
              </div>
            </label>

            <div className="support-actions">
              <button type="submit" className="support-submit" disabled={supportSubmitting}>
                {supportSubmitting ? 'Sending request…' : 'Submit support request'}
              </button>
              <p className="support-note">Our team will review your request and you will receive assistance within 72 hours.</p>
            </div>

            {supportStatusMessage && (
              <div className="support-status">{supportStatusMessage}</div>
            )}
          </form>
        </div>
      </section>
    </div>
  );
};

export default Home;
