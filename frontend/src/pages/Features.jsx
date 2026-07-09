import React from 'react';
import { Link } from 'react-router-dom';
import { 
  Zap, Shield, Globe, Cpu, Headphones, 
  BarChart3, Lock, Rocket, ArrowRight,
  CheckCircle2, Clock, Smartphone
} from 'lucide-react';
import './Features.css';

const Features = () => {
  const featureList = [
    {
      icon: <Zap size={40} color="#2ebd67" />,
      title: "Ultra-Low Latency",
      description: "Experience execution speeds as fast as 0.01s. Our infrastructure is co-located with major exchanges to minimize slippage."
    },
    {
      icon: <Cpu size={40} color="#2ebd67" />,
      title: "Institutional Liquidity",
      description: "Access deep liquidity pools usually reserved for hedge funds. Execute large orders with minimal impact on market price."
    },
    {
      icon: <Shield size={40} color="#2ebd67" />,
      title: "Advanced Security",
      description: "Your assets are protected by multi-signature cold storage and advanced encryption protocols. We prioritize safety above all."
    },
    {
      icon: <Globe size={40} color="#2ebd67" />,
      title: "Global Connectivity",
      description: "Our proprietary network of servers spans 6 major financial hubs, ensuring stable access regardless of your location."
    },
    {
      icon: <BarChart3 size={40} color="#2ebd67" />,
      title: "Professional Terminals",
      description: "Fully customizable trading interfaces equipped with real-time TradingView charts and advanced technical indicators."
    },
    {
      icon: <Headphones size={40} color="#2ebd67" />,
      title: "24/7 Expert Support",
      description: "Our team of dedicated professionals is available around the clock to assist you with any technical or account queries."
    }
  ];

  return (
    <div className="features-page">
      {/* Hero Section */}
      <section className="features-hero">
        <div className="container">
          <span className="badge">Elite Infrastructure</span>
          <h1>Engineered for <span className="text-green">Professional Traders</span></h1>
          <p className="subtitle">Discover why high-volume traders and prop firms choose BExchange for their daily operations.</p>
        </div>
      </section>

      {/* Grid Features */}
      <section className="features-grid-section">
        <div className="container">
          <div className="features-grid">
            {featureList.map((f, i) => (
              <div className="feature-card" key={i}>
                <div className="feature-icon">{f.icon}</div>
                <h3>{f.title}</h3>
                <p>{f.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Detailed Highlights */}
      <section className="highlights-section">
        <div className="container">
          <div className="highlight-row">
            <div className="highlight-content">
              <h2>High-Frequency Trading <span className="text-green">Optimized</span></h2>
              <p>Our matching engine handles over 100,000 orders per second, making it one of the fastest in the retail market. Whether you're scalping or swing trading, our precision is unmatched.</p>
              <ul className="highlight-list">
                <li><CheckCircle2 size={20} color="#2ebd67" /> 99.9% System Uptime Guarantee</li>
                <li><CheckCircle2 size={20} color="#2ebd67" /> Zero-latency API for Algo-Traders</li>
                <li><CheckCircle2 size={20} color="#2ebd67" /> Smart Order Routing (SOR) technology</li>
              </ul>
            </div>
            <div className="highlight-visual">
              <div className="visual-box">
                <Clock size={80} className="floating-icon" />
                <div className="stat-pop">0.01s</div>
                <p>Avg. Execution Speed</p>
              </div>
            </div>
          </div>

          <div className="highlight-row reverse">
            <div className="highlight-content">
              <h2>Multi-Platform <span className="text-green">Accessibility</span></h2>
              <p>Trade from anywhere, at any time. Our platform is fully responsive and optimized for desktop, tablet, and mobile devices without compromising on features.</p>
              <ul className="highlight-list">
                <li><CheckCircle2 size={20} color="#2ebd67" /> Dedicated Progressive Web App</li>
                <li><CheckCircle2 size={20} color="#2ebd67" /> One-click trading on all devices</li>
                <li><CheckCircle2 size={20} color="#2ebd67" /> Real-time sync across all sessions</li>
              </ul>
            </div>
            <div className="highlight-visual">
              <div className="visual-box">
                <Smartphone size={80} className="floating-icon" />
                <div className="stat-pop">Mobile</div>
                <p>Ready for Action</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="features-cta">
        <div className="container">
          <div className="cta-card">
            <h2>Ready to Upgrade Your Trading?</h2>
            <p>Join over 320,000 traders who have already made the switch to the industry's most reliable platform.</p>
            <div className="cta-btns">
              <Link to="/register" className="btn-primary">Create Account <ArrowRight size={20} /></Link>
              <Link to="/markets" className="btn-secondary">Explore Markets</Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Features;
