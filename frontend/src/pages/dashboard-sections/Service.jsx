import React, { useState } from 'react';
import {
    MessageSquare,
    LifeBuoy,
    ShieldCheck,
    ExternalLink,
    Send,
    Clock,
    ChevronDown,
    Globe
} from 'lucide-react';

const Service = () => {
    const [formData, setFormData] = useState({ subject: '', message: '' });
    const [activeFaq, setActiveFaq] = useState(null);

    const faqs = [
        { q: "How long do withdrawals take?", a: "Standard withdrawals are processed within 1-3 hours. High-volume transfers may require Protocol 9.1 verification." },
        { q: "What is Protocol 9.1 encryption?", a: "It is our proprietary end-to-end encryption layer ensuring all asset transfers remain invisible to third-party tracking." },
        { q: "Can I change my vault currency?", a: "Currently, all internal accounting is settled in NGN, but you can deposit/withdraw in BTC, ETH, or USDT." }
    ];

    return (
        <div className="fade-in">
            <div className="bex-terminal-header mb-4">
                <div>
                    <h2 className="text-warning m-0">SUPPORT TERMINAL</h2>
                    <span className="bex-live-tag">OPERATIONAL 24/7</span>
                </div>
                <div className="status-badge bg-dark p-2 rounded border border-secondary">
                    <Clock size={14} className="me-2 text-warning" />
                    <span className="small">Avg. Response: <b className="text-white">12 Mins</b></span>
                </div>
            </div>

            <div className="row g-4">
                {/* LEFT: Contact Form */}
                <div className="col-lg-7">
                    <div className="bex-main-terminal">
                        <div className="d-flex align-items-center gap-2 mb-4">
                            <MessageSquare className="text-warning" size={20} />
                            <h5 className="m-0 small uppercase">Direct Admin Link</h5>
                        </div>

                        <form onSubmit={(e) => e.preventDefault()}>
                            <div className="mb-3">
                                <label className="bex-label">Inquiry Subject</label>
                                <select
                                    className="bex-input"
                                    onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                                >
                                    <option>Deposit/Withdrawal Issue</option>
                                    <option>Technical Glitch</option>
                                    <option>Account Verification</option>
                                    <option>Partnership Inquiry</option>
                                </select>
                            </div>

                            <div className="mb-4">
                                <label className="bex-label">Transmission Message</label>
                                <textarea
                                    className="bex-input"
                                    rows="5"
                                    placeholder="Describe the protocol error or request..."
                                    onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                                ></textarea>
                            </div>

                            <button className="bex-btn-primary w-100 d-flex align-items-center justify-content-center gap-2">
                                SEND SIGNAL <Send size={18} />
                            </button>
                        </form>
                    </div>
                </div>

                {/* RIGHT: Resources & FAQ */}
                <div className="col-lg-5">
                    <div className="bex-stat-box mb-4 border-warning">
                        <div className="d-flex align-items-center gap-3">
                            <div className="p-2 bg-warning rounded-circle">
                                <ShieldCheck color="#000" size={20} />
                            </div>
                            <div>
                                <div className="fw-bold">BEX Security Center</div>
                                <div className="small text-muted">Manage 2FA and encryption keys.</div>
                            </div>
                        </div>
                    </div>

                    <div className="bex-main-terminal">
                        <h5 className="mb-4 text-muted small uppercase">Knowledge Base</h5>

                        <div className="bex-faq-list">
                            {faqs.map((faq, index) => (
                                <div
                                    key={index}
                                    className="mb-3 border-bottom border-secondary pb-2 cursor-pointer"
                                    onClick={() => setActiveFaq(activeFaq === index ? null : index)}
                                    style={{ cursor: 'pointer' }}
                                >
                                    <div className="d-flex justify-content-between align-items-center">
                                        <span className="small fw-bold">{faq.q}</span>
                                        <ChevronDown
                                            size={16}
                                            className={`transition-transform ${activeFaq === index ? 'rotate-180' : ''}`}
                                        />
                                    </div>
                                    {activeFaq === index && (
                                        <div className="mt-2 small text-muted fade-in">
                                            {faq.a}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>

                        <div className="mt-4 pt-3">
                            <a href="#" className="text-warning text-decoration-none small d-flex align-items-center gap-2">
                                <Globe size={14} /> View Global API Documentation <ExternalLink size={12} />
                            </a>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Service;
