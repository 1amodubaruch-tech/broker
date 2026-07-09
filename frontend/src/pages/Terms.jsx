import React, { useState, useEffect, useRef } from 'react';
import {
  FileText, Shield, AlertTriangle, Scale, Globe,
  Lock, Ban, RefreshCw, Mail, ChevronDown, ChevronUp,
  BookOpen, Gavel, UserCheck, CreditCard
} from 'lucide-react';
import './Terms.css';

const sections = [
  {
    id: 'acceptance',
    icon: <UserCheck size={22} />,
    title: '1. Acceptance of Terms',
    content: `By accessing or using the BExchange Broker platform ("Platform"), you confirm that you are at least 18 years of age, have the legal capacity to enter into binding agreements, and fully accept these Terms of Service ("Terms"). Your continued use of the Platform constitutes irrevocable acceptance of these Terms and any future amendments.

If you do not agree with any part of these Terms, you must immediately discontinue use of the Platform. BExchange Broker reserves the right to deny access to any user at its sole discretion.`
  },
  {
    id: 'services',
    icon: <Globe size={22} />,
    title: '2. Description of Services',
    content: `BExchange Broker provides a digital trading platform that enables users to access global financial markets including but not limited to:

• Cryptocurrency Pairs (BTC, ETH, SOL, BNB, and 50+ more)
• Global Equity & Stock Instruments (AAPL, TSLA, NVDA, AMZN, and 30+ more)
• Forex Currency Pairs (GBP/USD, EUR/USD, USD/JPY, and 20+ more)

All services are provided on an "as-is" and "as-available" basis. BExchange Broker does not guarantee uninterrupted access to the Platform and reserves the right to modify, suspend, or discontinue any feature at any time without prior notice.`
  },
  {
    id: 'eligibility',
    icon: <UserCheck size={22} />,
    title: '3. Eligibility & Account Registration',
    content: `To use the Platform, you must:

• Be at least 18 years of age (or the age of majority in your jurisdiction)
• Not reside in a jurisdiction where financial trading is prohibited
• Provide accurate, current, and complete information during registration
• Maintain the security of your login credentials at all times

You are solely responsible for all activity that occurs under your account. BExchange Broker will not be liable for any loss resulting from unauthorized use of your account. You agree to notify us immediately at bex@bexhangebroker.online if you suspect any breach of security.

We reserve the right to refuse registration or suspend accounts that violate our eligibility requirements or these Terms.`
  },
  {
    id: 'risk',
    icon: <AlertTriangle size={22} />,
    title: '4. Risk Disclosure & Warning',
    content: `IMPORTANT RISK WARNING: Trading financial instruments involves substantial risk of loss and is not suitable for all investors. You should carefully consider your investment objectives, level of experience, and risk appetite before trading.

The following risks are inherent to financial trading:

• Market Volatility: Asset prices can move rapidly and unpredictably, resulting in significant losses
• Leverage Risk: Trading with leverage magnifies both profits and losses
• Liquidity Risk: Certain markets may have limited liquidity, making it difficult to exit positions
• Technology Risk: System failures, network issues, or cyber attacks may affect trading
• Regulatory Risk: Changes in regulation may affect the availability of certain instruments

Past performance is not indicative of future results. You may lose more than your initial investment. BExchange Broker does not provide investment advice. Nothing on this Platform constitutes a recommendation or solicitation to buy or sell any financial instrument.`
  },
  {
    id: 'prohibited',
    icon: <Ban size={22} />,
    title: '5. Prohibited Activities',
    content: `You agree NOT to engage in any of the following activities on or through the Platform:

• Market Manipulation: Any attempt to artificially influence market prices or trading volume
• Fraud & Deception: Providing false information, impersonating another person, or engaging in any deceptive practice
• Money Laundering: Using the Platform for any illegal financial activity
• System Abuse: Unauthorized access, hacking, introducing malware, or attempting to interfere with Platform operations
• Spamming: Sending unsolicited communications to other users
• Reverse Engineering: Attempting to decompile, disassemble, or reverse-engineer any software on the Platform
• Multiple Accounts: Creating multiple accounts to circumvent restrictions or obtain unfair advantages
• Bot Abuse: Automated trading bots that violate our rate limits or Terms

Violation of these prohibitions may result in immediate account suspension, termination, and/or legal action. BExchange Broker reserves the right to report suspicious activity to relevant authorities.`
  },
  {
    id: 'funds',
    icon: <CreditCard size={22} />,
    title: '6. Deposits, Withdrawals & Fees',
    content: `All deposits and withdrawals are subject to the following conditions:

Deposits:
• Minimum deposit requirements may apply and are subject to change
• Deposits are processed via approved payment methods only
• BExchange Broker is not responsible for delays caused by third-party payment providers

Withdrawals:
• Withdrawal requests are processed within 1–5 business days
• Verification (KYC/AML) may be required before withdrawal is approved
• Withdrawal fees may apply depending on the method and amount

Fees:
• Trading fees, spreads, and commissions are disclosed on the Platform and may change with notice
• BExchange Broker reserves the right to modify its fee structure at any time
• All fees are non-refundable unless otherwise stated

If you have any questions regarding fees, contact us at bex@bexhangebroker.online.`
  },
  {
    id: 'security',
    icon: <Lock size={22} />,
    title: '7. Security & Account Protection',
    content: `BExchange Broker employs industry-standard security measures including:

• AES-256 encryption for data at rest and in transit
• Two-Factor Authentication (2FA) availability
• Multi-signature cold storage for cryptocurrency assets
• Continuous monitoring for suspicious account activity
• DDoS protection and enterprise-grade firewall infrastructure

However, no system is completely secure. You are responsible for:

• Keeping your login credentials confidential
• Using strong, unique passwords
• Enabling 2FA on your account
• Logging out after each session, especially on shared devices
• Immediately reporting suspected security breaches to bex@bexhangebroker.online

BExchange Broker will never ask for your password via email, chat, or phone.`
  },
  {
    id: 'privacy',
    icon: <Shield size={22} />,
    title: '8. Privacy & Data Protection',
    content: `Your privacy is important to us. By using the Platform, you consent to our collection and use of personal data as described in our Privacy Policy, which is incorporated into these Terms by reference.

We collect data including but not limited to: name, email address, device information, trading activity, and identity verification documents.

Your data is used for:
• Account management and verification
• Processing transactions
• Compliance with legal obligations (KYC/AML)
• Improving Platform performance and features
• Communicating important updates and security alerts

We do not sell your personal data to third parties. Data may be shared with regulatory authorities as required by law. For data requests or concerns, contact bex@bexhangebroker.online.`
  },
  {
    id: 'ip',
    icon: <BookOpen size={22} />,
    title: '9. Intellectual Property',
    content: `All content, features, and functionality on the Platform — including but not limited to text, graphics, logos, software, algorithms, and trading infrastructure — are the exclusive property of BExchange Broker and are protected by international copyright, trademark, and other intellectual property laws.

You are granted a limited, non-exclusive, non-transferable, revocable license to access and use the Platform for personal, non-commercial trading purposes only.

You may NOT:
• Copy, reproduce, distribute, or create derivative works of Platform content
• Use BExchange Broker's trademarks without prior written permission
• Frame or mirror any part of the Platform without written consent

Unauthorized use of our intellectual property may result in legal action.`
  },
  {
    id: 'liability',
    icon: <Scale size={22} />,
    title: '10. Limitation of Liability',
    content: `TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, BEXCHANGE BROKER AND ITS OFFICERS, DIRECTORS, EMPLOYEES, AND AGENTS SHALL NOT BE LIABLE FOR:

• Any indirect, incidental, special, consequential, or punitive damages
• Loss of profits, revenue, data, or business opportunities
• Losses arising from market volatility, system downtime, or third-party failures
• Any unauthorized access to your account resulting from your negligence
• Errors, inaccuracies, or delays in market data provided on the Platform

In no event shall BExchange Broker's total liability to you exceed the amount of fees paid by you in the 3 months preceding the claim. Some jurisdictions do not allow limitation of liability, so these limitations may not apply to you.`
  },
  {
    id: 'governing',
    icon: <Gavel size={22} />,
    title: '11. Governing Law & Dispute Resolution',
    content: `These Terms shall be governed by and construed in accordance with applicable financial regulations and the laws of the jurisdiction in which BExchange Broker is registered, without regard to conflict of law principles.

Dispute Resolution Process:
1. Informal Resolution: We encourage you to contact us at bex@bexhangebroker.online first. We will make good-faith efforts to resolve disputes within 30 days.
2. Mediation: If informal resolution fails, parties agree to attempt mediation before pursuing arbitration.
3. Arbitration: Any unresolved disputes shall be submitted to binding arbitration in accordance with applicable arbitration rules.

You waive any right to participate in class-action lawsuits against BExchange Broker. Notwithstanding the above, either party may seek emergency equitable relief in a court of competent jurisdiction.`
  },
  {
    id: 'amendments',
    icon: <RefreshCw size={22} />,
    title: '12. Amendments & Updates',
    content: `BExchange Broker reserves the right to modify these Terms at any time. We will provide notice of material changes by:

• Posting the updated Terms on the Platform with a revised "Last Updated" date
• Sending an email notification to the address associated with your account
• Displaying an in-platform notification

Your continued use of the Platform after the effective date of any amendments constitutes your acceptance of the revised Terms. If you disagree with any changes, you must discontinue use of the Platform and close your account. It is your responsibility to review these Terms periodically.`
  },
  {
    id: 'contact',
    icon: <Mail size={22} />,
    title: '13. Contact Information',
    content: `For any questions, concerns, or legal notices regarding these Terms of Service, please contact us:

BExchange Broker — Legal & Compliance Department

Email: bex@bexhangebroker.online

We aim to respond to all inquiries within 2–3 business days. For urgent security matters, please include "URGENT" in the subject line of your email.

Our support team is available 24/7 to assist with account-related queries. Please include your registered email address in all correspondence for faster resolution.`
  }
];

const Terms = () => {
  const [expandedSection, setExpandedSection] = useState(null);
  const [activeNav, setActiveNav] = useState(null);
  const sectionRefs = useRef({});

  const toggleSection = (id) => {
    setExpandedSection(prev => prev === id ? null : id);
  };

  const scrollToSection = (id) => {
    setExpandedSection(id);
    setTimeout(() => {
      sectionRefs.current[id]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            setActiveNav(entry.target.dataset.id);
          }
        });
      },
      { threshold: 0.3, rootMargin: '-100px 0px -50% 0px' }
    );

    Object.values(sectionRefs.current).forEach(ref => {
      if (ref) observer.observe(ref);
    });

    return () => observer.disconnect();
  }, []);

  return (
    <div className="terms-page">
      {/* Hero Banner */}
      <section className="terms-hero">
        <div className="terms-hero-glow"></div>
        <div className="terms-hero-content">
          <div className="terms-badge">
            <FileText size={16} />
            Legal Documentation
          </div>
          <h1>Terms of <span className="terms-gradient-text">Service</span></h1>
          <p className="terms-hero-subtitle">
            Please read these terms carefully before using the BExchange Broker platform. These terms govern your access to and use of our services.
          </p>
          <div className="terms-meta">
            <span className="terms-meta-item">
              <RefreshCw size={14} />
              Last Updated: July 6, 2026
            </span>
            <span className="terms-meta-divider">•</span>
            <span className="terms-meta-item">
              <FileText size={14} />
              {sections.length} Sections
            </span>
          </div>
        </div>
      </section>

      <div className="terms-layout">
        {/* Sidebar Navigation */}
        <aside className="terms-sidebar">
          <div className="terms-sidebar-inner">
            <p className="sidebar-label">Quick Navigation</p>
            <nav className="terms-nav">
              {sections.map(section => (
                <button
                  key={section.id}
                  className={`terms-nav-item ${activeNav === section.id ? 'active' : ''}`}
                  onClick={() => scrollToSection(section.id)}
                >
                  <span className="nav-icon">{section.icon}</span>
                  <span className="nav-title">{section.title.replace(/^\d+\.\s/, '')}</span>
                </button>
              ))}
            </nav>
            <div className="terms-contact-card">
              <Mail size={18} />
              <div>
                <p className="contact-label">Legal Inquiries</p>
                <a
                  href="mailto:bex@bexhangebroker.online"
                  className="contact-email"
                >
                  bex@bexhangebroker.online
                </a>
              </div>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="terms-main">
          <div className="terms-intro-box">
            <Shield size={20} className="intro-icon" />
            <p>
              These Terms of Service ("Terms") constitute a legally binding agreement between you and BExchange Broker. By using our platform, you agree to be bound by these Terms. Questions? Contact us at{' '}
              <a href="mailto:bex@bexhangebroker.online" className="inline-email">bex@bexhangebroker.online</a>
            </p>
          </div>

          <div className="terms-sections">
            {sections.map((section) => {
              const isOpen = expandedSection === section.id;
              return (
                <div
                  key={section.id}
                  className={`terms-section-card ${isOpen ? 'open' : ''}`}
                  ref={el => sectionRefs.current[section.id] = el}
                  data-id={section.id}
                >
                  <button
                    className="terms-section-header"
                    onClick={() => toggleSection(section.id)}
                    aria-expanded={isOpen}
                  >
                    <span className="section-header-left">
                      <span className="section-icon-wrap">{section.icon}</span>
                      <span className="section-title">{section.title}</span>
                    </span>
                    <span className={`section-chevron ${isOpen ? 'rotated' : ''}`}>
                      <ChevronDown size={20} />
                    </span>
                  </button>
                  <div className={`terms-section-body ${isOpen ? 'expanded' : ''}`}>
                    <div className="terms-section-content">
                      {section.content.split('\n\n').map((para, i) => (
                        <p key={i} className="terms-paragraph">
                          {para.includes('\n•') ? (
                            <>
                              {para.split('\n').map((line, j) => (
                                <span key={j} className={line.startsWith('•') ? 'bullet-line' : 'para-lead'}>
                                  {line}<br />
                                </span>
                              ))}
                            </>
                          ) : para.startsWith('•') ? (
                            <span className="bullet-line">{para}</span>
                          ) : (
                            para
                          )}
                        </p>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Bottom Contact CTA */}
          <div className="terms-footer-cta">
            <div className="cta-icon-wrap">
              <Mail size={28} />
            </div>
            <h3>Have Questions About These Terms?</h3>
            <p>Our legal and compliance team is available to answer any questions you may have.</p>
            <a href="mailto:bex@bexhangebroker.online" className="terms-cta-btn">
              Contact Legal Team
            </a>
            <p className="cta-email">bex@bexhangebroker.online</p>
          </div>
        </main>
      </div>
    </div>
  );
};

export default Terms;
