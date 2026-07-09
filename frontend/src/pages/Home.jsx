import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  UserPlus, LogIn, Wallet, TrendingUp, CheckCircle,
  Bell, Globe, Star, ArrowRight,
  ShieldCheck, ChevronLeft, ChevronRight,
  Zap, Lock, Coins, Award, Gauge, Trophy
} from 'lucide-react';
import './Home.css';

const Home = () => {
  const navigate = useNavigate();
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

  const regions = [
    { country: "United Kingdom", city: "London Hub", status: "Active" },
    { country: "United States", city: "New York Node", status: "Active" },
    { country: "Nigeria", city: "Lagos Gateway", status: "Active" },
    { country: "Singapore", city: "Asia-Pacific", status: "Active" },
    { country: "United Arab Emirates", city: "Dubai Office", status: "Active" },
    { country: "Germany", city: "Frankfurt Data", status: "Active" }
  ];

  const reviews = [
    { name: "James Anderson", country: "UK", comment: "The 0.01s execution is real. No slippage on high-volume news trades.", rating: 5 },
    { name: "Oluwaseun Ariyo", country: "NG", comment: "Fastest withdrawal system I've used in Nigeria. Highly recommended for prop traders.", rating: 5 },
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

  // Notification Logic
  const [showNotify, setShowNotify] = useState(false);
  const [currentInvestor, setCurrentInvestor] = useState({ name: "", amount: "" });

  // Review Slideshow Logic
  const [currentReviewIndex, setCurrentReviewIndex] = useState(0);

  const nextReview = () => {
    setCurrentReviewIndex((prev) => (prev + 1) % reviews.length);
  };

  const prevReview = () => {
    setCurrentReviewIndex((prev) => (prev - 1 + reviews.length) % reviews.length);
  };

  const investors = [
    { name: "Adebayo Samuel", amount: "$5,000" },
    { name: "Sarah Jenkins", amount: "$12,400" },
    { name: "Michael Chen", amount: "$2,100" },
    { name: "Chidi Okafor", amount: "$7,500" },
    { name: "Mirabel Tim", amount: "$2,500" },
    { name: "Carlos Mendoza", amount: "$20,000" },
    { name: "Maximilliano Fernandes", amount: "$1,500" },
    { name: "Liam Stan", amount: "$40,500" },
    { name: "Doris Finch", amount: "$900" },
    { name: "Noah Sterling", amount: "$700" },
    { name: "Oliver Hayes", amount: "$6,000" },
    { name: "Sophia Briggs", amount: "$100,000" },
    { name: "Emma Kingston", amount: "$15,800" },
    { name: "Liam Dennise", amount: "$10,000" },
    { name: "Iris Gable", amount: "$22,000" },
    { name: "Arlo Winters", amount: "$72,600" },
    { name: "Elena Rodriguez", amount: "$50,000" }
  ];

  useEffect(() => {
    // Investment Notification Interval
    const notifyInterval = setInterval(() => {
      const randomInvestor = investors[Math.floor(Math.random() * investors.length)];
      setCurrentInvestor(randomInvestor);
      setShowNotify(true);
      setTimeout(() => setShowNotify(false), 5000);
    }, 10000);

    // Review Slideshow Interval
    const reviewInterval = setInterval(() => {
      setCurrentReviewIndex((prev) => (prev + 1) % reviews.length);
    }, 6000);

    return () => {
      clearInterval(notifyInterval);
      clearInterval(reviewInterval);
    };
  }, []);

  return (
    <div className="home-wrapper">

      {/* Live Investment Notification */}
      <div className={`investment-notification ${showNotify ? 'slide-in' : 'slide-out'}`}>
        <div className="notify-icon"><Bell size={20} color="#000" /></div>
        <div className="notify-content">
          <p className="notify-user"><strong>{currentInvestor.name}</strong></p>
          <p className="notify-text">just invested <strong>{currentInvestor.amount}</strong></p>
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

      {/* Global Nodes */}
      <section className="global-presence">
        <div className="global-header">
          <h2 className="global-title">Global Connectivity Nodes</h2>
          <p className="global-subtitle">Institutional infrastructure across 6 major financial hubs.</p>
        </div>
        <div className="country-grid">
          {regions.map((item, index) => (
            <div className="country-badge" key={index}>
              <div className="badge-icon"><Globe size={20} color="#2ebd67" /></div>
              <div className="badge-info">
                <span className="country-name">{item.country}</span>
                <span className="city-name">{item.city}</span>
              </div>
              <div className="status-indicator">
                <div className="status-dot"></div>
                <span>{item.status}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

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
    </div>
  );
};

export default Home;
