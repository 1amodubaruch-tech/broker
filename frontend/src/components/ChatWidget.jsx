import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  MessageSquare,
  X,
  Send,
  Sparkles,
  ShieldCheck,
  TrendingUp,
  Coins,
  UserCheck,
  Headphones,
  RefreshCw,
  Volume2,
  VolumeX,
  CheckCircle2,
  ArrowRight,
  ChevronDown,
} from 'lucide-react';
import API_BASE_URL from '../config';
import logo from '../assets/logo.png';
import './ChatWidget.css';

const DEFAULT_WELCOME_MSG = {
  id: 'welcome_msg',
  sender: 'bot',
  time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  text: "Hello! 👋 I'm **Bex**, your virtual assistant agent at **BexBroker**. How can I assist your trading journey today?",
  bullets: [
    "🚀 Account Setup & Registration",
    "💰 Investment Plans & ROI Options",
    "💳 Crypto & Fiat Deposit/Withdrawal Info",
    "📈 Automated Copy Trading System",
    "🔒 Security & Verification (KYC)",
    "🎧 Speak with Assigned Customer Care"
  ],
  action: {
    label: "Explore Markets",
    url: "/markets"
  }
};

// Knowledge base responses for BexBroker
const BOT_KNOWLEDGE = [
  {
    keywords: ['register', 'sign up', 'account', 'create', 'start', 'join', 'open account'],
    title: "Creating Your BexBroker Account",
    text: "Getting started on BexBroker takes less than 2 minutes! Follow these quick steps:",
    bullets: [
      "Click the 'Register' button in the top right or tap below.",
      "Fill in your full name, email, phone number, and a strong password.",
      "Verify your email address to unlock trading features.",
      "Navigate to Deposit to fund your wallet and start trading or copying strategies."
    ],
    action: {
      label: "Register Now",
      url: "/register"
    }
  },
  {
    keywords: ['plan', 'investment', 'roi', 'return', 'packages', 'profit', 'yield', 'tier'],
    title: "BexBroker Investment & Trading Plans",
    text: "We offer tailored investment tiers to maximize capital growth:",
    bullets: [
      "🟢 Starter Tier: Minimum $100 — Steady daily ROI with automated payout.",
      "🔵 Growth Tier: Minimum $1,000 — Enhanced return yield + dedicated manager.",
      "🟣 VIP Tier: Minimum $10,000 — Maximum yield, institutional leverage & zero-fee withdrawals.",
      "📊 Compound growth tools & instant profit tracking on your dashboard."
    ],
    action: {
      label: "View Account Features",
      url: "/features"
    }
  },
  {
    keywords: ['deposit', 'withdraw', 'pay', 'fund', 'usdt', 'bitcoin', 'crypto', 'p2p', 'money', 'payment'],
    title: "Deposits & Withdrawal System",
    text: "BexBroker supports fast, ultra-secure transaction gateways:",
    bullets: [
      "⚡ Supported Assets: USDT (TRC20 / ERC20), Bitcoin (BTC), Ethereum (ETH) & P2P Wire.",
      "🚀 Instant Funding: Crypto deposits automatically credit after network confirmation.",
      "🔒 P2P Withdrawals: Direct payouts to local bank accounts or crypto wallets.",
      "🛡️ Zero hidden deposit fees on all standard tiers."
    ],
    action: {
      label: "Go to Login & Fund",
      url: "/login"
    }
  },
  {
    keywords: ['copy', 'copy trading', 'master', 'trader', 'mirror', 'signals', 'autotrade'],
    title: "BexBroker Copy Trading Feature",
    text: "Multiply your capital by automatically mirroring elite institutional traders:",
    bullets: [
      "Automated execution: Orders mirror master traders in real time.",
      "Custom risk parameters: Set stop-loss and allocation per trade.",
      "Transparent statistics: Inspect win rates, drawdown, and historical ROI of every trader before copying.",
      "Stop or adjust copied strategies at any time with 1-click control."
    ],
    action: {
      label: "Explore Live Markets",
      url: "/markets"
    }
  },
  {
    keywords: ['security', 'kyc', 'safe', 'hack', 'legit', 'verify', '2fa', 'protection'],
    title: "Security & Asset Safety",
    text: "Your funds and privacy are safeguarded with bank-grade protocols:",
    bullets: [
      "🔐 Cold Storage Custody: Over 90% of digital assets stored offline.",
      "🛡️ SSL 256-bit Encryption for all user data and trade traffic.",
      "🔑 Two-Factor Authentication (2FA) for login and withdrawal approvals.",
      "✅ KYC Compliance: Quick identity verification to protect against fraud."
    ],
    action: {
      label: "Read Privacy & Policy",
      url: "/privacy"
    }
  }
];

export default function ChatWidget() {
  const navigate = useNavigate();
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const [showTeaser, setShowTeaser] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [inputVal, setInputVal] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [chatMode, setChatMode] = useState('ai'); // 'ai' or 'human' (Customer Care)

  const isDashboard = location.pathname.startsWith('/dashboard');
  const storedUserToken = sessionStorage.getItem('token');
  const canAccessCustomerCare = isDashboard || Boolean(storedUserToken);

  // Get the logged-in user's real name for support messages
  const getLoggedInUserName = () => {
    try {
      const storedUser = JSON.parse(sessionStorage.getItem('user') || 'null');
      if (storedUser?.name) return storedUser.name;
      if (storedUser?.fullName) return storedUser.fullName;
      if (storedUser?.email) return storedUser.email;
    } catch { /* ignore */ }
    return 'Customer';
  };

  // Unique session ID for visitor chat
  const [sessionId] = useState(() => {
    const existing = sessionStorage.getItem('bex_chat_session_id');
    if (existing) return existing;
    const newId = 'session_' + Math.random().toString(36).substring(2, 9) + '_' + Date.now();
    sessionStorage.setItem('bex_chat_session_id', newId);
    return newId;
  });

  const [messages, setMessages] = useState([DEFAULT_WELCOME_MSG]);
  const messagesEndRef = useRef(null);

  // Inactivity Timer Ref (10 Minutes = 600,000 ms)
  const inactivityTimerRef = useRef(null);
  const pollingIntervalRef = useRef(null);
  const pendingAgentMessageIdsRef = useRef(new Set());
  const agentReplyTimersRef = useRef(new Map());

  // Auto-scroll to bottom of chat when messages change
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isTyping, isOpen]);

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
      if (pollingIntervalRef.current) clearInterval(pollingIntervalRef.current);
      agentReplyTimersRef.current.forEach(timerId => clearTimeout(timerId));
      agentReplyTimersRef.current.clear();
      pendingAgentMessageIdsRef.current.clear();
    };
  }, []);

  // Poll server for live Customer Care agent replies when in 'human' mode
  useEffect(() => {
    if (chatMode === 'human') {
      const pollAgentMessages = async () => {
        try {
          const baseUrl = API_BASE_URL.endsWith('/api') ? API_BASE_URL : `${API_BASE_URL}/api`;
          const res = await fetch(`${baseUrl}/support/chat?sessionId=${sessionId}`);
          if (!res.ok) return;
          const data = await res.json();
          if (data.success && Array.isArray(data.messages)) {
            // Find agent messages not yet in our messages state
            data.messages.forEach(serverMsg => {
              if (serverMsg.sender === 'agent' && !pendingAgentMessageIdsRef.current.has(serverMsg.id)) {
                pendingAgentMessageIdsRef.current.add(serverMsg.id);

                const timerId = setTimeout(() => {
                  setMessages(prev => {
                    if (prev.some(m => m.id === serverMsg.id)) return prev;
                    playPopSound();
                    return [
                      ...prev,
                      {
                        id: serverMsg.id,
                        sender: 'bot',
                        agentName: 'Customer Care Representative',
                        time: serverMsg.time || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                        text: `**Customer Care Representative**\n\n${serverMsg.text}`
                      }
                    ];
                  });
                  pendingAgentMessageIdsRef.current.delete(serverMsg.id);
                  agentReplyTimersRef.current.delete(serverMsg.id);
                }, 2000);

                agentReplyTimersRef.current.set(serverMsg.id, timerId);
              }
            });
          }
        } catch {
          // Ignore network errors during background poll
        }
      };

      pollingIntervalRef.current = setInterval(pollAgentMessages, 3000);
    } else {
      if (pollingIntervalRef.current) clearInterval(pollingIntervalRef.current);
    }

    return () => {
      if (pollingIntervalRef.current) clearInterval(pollingIntervalRef.current);
    };
  }, [chatMode, sessionId]);

  // Reset 10-minute inactivity timer whenever user sends a message in Customer Care mode
  const resetInactivityTimer = () => {
    if (inactivityTimerRef.current) {
      clearTimeout(inactivityTimerRef.current);
    }

    // 10 minutes timeout = 10 * 60 * 1000 ms
    inactivityTimerRef.current = setTimeout(() => {
      handleInactivityTimeout();
    }, 10 * 60 * 1000);
  };

  // Called when 10 minutes of inactivity passes in Customer Care mode
  const handleInactivityTimeout = () => {
    setChatMode('ai');
    setMessages(prev => [
      ...prev,
      {
        id: 'system_timeout_' + Date.now(),
        sender: 'system',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        text: "⏰ Customer Care session ended due to 10 minutes of inactivity. Reconnected to Bex AI Assistant."
      }
    ]);
  };

  // Switch to Customer Care Mode (Only available inside user dashboard or authenticated session)
  const assignCustomerCare = (userInitialMsg = '') => {
    if (!canAccessCustomerCare) {
      setIsOpen(false);
      navigate('/login');
      return;
    }

    setChatMode('human');
    resetInactivityTimer();

    const userName = getLoggedInUserName();
    const shortSession = sessionId.split('_').slice(1, 3).join('_');

    const careAssignMsg = {
      id: 'care_assign_' + Date.now(),
      sender: 'bot',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      text: `🟢 **You have been assigned a Customer Care Agent**\n\nWelcome **${userName}**. A dedicated BexBroker Customer Care Specialist has been assigned to your live chat session.`,
      bullets: [
        "💬 Type your inquiry below to chat directly with your assigned agent.",
        "🔒 Encrypted & confidential account support.",
        "⏰ If no messages are sent for 10 minutes, session will return to Bex AI."
      ]
    };

    // Notify backend/Telegram that a new care session has started
    postMessageToSupportApi(`[CARE SESSION STARTED] ${userName} has initiated a live support session. Session ref: ${shortSession}`, 'system');

    setMessages(prev => [...prev, careAssignMsg]);
    playPopSound();
  };

  // Audio effect generator using Web Audio API
  const playPopSound = () => {
    if (!soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(600, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1200, ctx.currentTime + 0.08);

      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.08);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.08);
    } catch {
      // Ignore audio autoplay restrictions
    }
  };

  const handleToggleOpen = () => {
    setIsOpen(!isOpen);
    if (!isOpen) {
      setShowTeaser(false);
    }
  };

  const handleClearChat = () => {
    if (inactivityTimerRef.current) {
      clearTimeout(inactivityTimerRef.current);
    }
    setChatMode('ai');
    setMessages([
      {
        ...DEFAULT_WELCOME_MSG,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }
    ]);
  };

  const generateBotReply = (userQuery) => {
    const queryLower = userQuery.toLowerCase().trim();

    // Check if user specifically requests customer care or human agent
    if (queryLower.includes('human') || queryLower.includes('agent') || queryLower.includes('care') || queryLower.includes('person') || queryLower.includes('talk to') || queryLower.includes('representative')) {
      if (!canAccessCustomerCare) {
        setIsOpen(false);
        navigate('/login');
        return null;
      }
      assignCustomerCare(userQuery);
      return null;
    }

    // Find matching knowledge base entry
    const match = BOT_KNOWLEDGE.find(item =>
      item.keywords.some(kw => queryLower.includes(kw))
    );

    if (match) {
      return {
        id: 'bot_' + Date.now(),
        sender: 'bot',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        text: `**${match.title}**\n${match.text}`,
        bullets: match.bullets,
        action: match.action
      };
    }

    // Default intelligent fallback reply
    return {
      id: 'bot_' + Date.now(),
      sender: 'bot',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      text: "Thank you for asking! I'm here to help with all BexBroker trading, deposit, account, and security questions.",
      bullets: [
        "Need help getting registered? Select 'Account Setup'.",
        "Looking to invest? Select 'Investment Plans'.",
        "Need funding info? Select 'Deposits & Withdrawals'.",
        "Want to speak to a agent? Select 'Customer Care'."
      ],
      action: {
        label: "Contact Support Desk",
        url: "/login"
      }
    };
  };

  // Dispatch message to backend API support/chat route
  const postMessageToSupportApi = async (msgText, senderOverride = 'user') => {
    try {
      const baseUrl = API_BASE_URL.endsWith('/api') ? API_BASE_URL : `${API_BASE_URL}/api`;
      const userName = getLoggedInUserName();
      await fetch(`${baseUrl}/support/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          message: msgText,
          sender: senderOverride,
          name: userName
        })
      });
    } catch {
      // Ignore network log error
    }
  };

  const handleSendMessage = (textToSend) => {
    const text = textToSend || inputVal;
    if (!text.trim()) return;

    const userMsg = {
      id: 'user_' + Date.now(),
      sender: 'user',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      text: text
    };

    setMessages(prev => [...prev, userMsg]);
    if (!textToSend) setInputVal('');

    // If currently in CUSTOMER CARE mode:
    if (chatMode === 'human') {
      resetInactivityTimer(); // Reset 10-minute timer on every sent message
      postMessageToSupportApi(text);
      return;
    }

    // Standard AI Mode processing:
    setIsTyping(true);
    setTimeout(() => {
      const botResponse = generateBotReply(text);
      if (botResponse) {
        setMessages(prev => [...prev, botResponse]);
        playPopSound();
      }
      setIsTyping(false);
    }, 800);
  };

  const handleChipClick = (label) => {
    if (label === 'Customer Care') {
      if (!canAccessCustomerCare) {
        setIsOpen(false);
        navigate('/login');
        return;
      }
      assignCustomerCare();
    } else {
      handleSendMessage(label);
    }
  };

  const handleActionNavigate = (url) => {
    if (url) {
      navigate(url);
      setIsOpen(false);
    }
  };

  return (
    <>
      {/* Floating Trigger Launcher & Teaser */}
      <div className="bex-chat-launcher">
        {showTeaser && !isOpen && (
          <div className="bex-chat-teaser">
            <Sparkles size={16} color="#58f394" />
            <span>👋 Need help with trading or deposits? Chat with Bex!</span>
            <button
              className="bex-chat-teaser-close"
              onClick={(e) => {
                e.stopPropagation();
                setShowTeaser(false);
              }}
              title="Close notification"
            >
              <X size={14} />
            </button>
          </div>
        )}

        <button
          className="bex-chat-btn"
          onClick={handleToggleOpen}
          aria-label="Open BexBroker Assistant Chat"
          title="Chat with BexBroker Assistant"
        >
          {isOpen ? <X size={26} /> : <MessageSquare size={26} />}
          <div className="bex-chat-btn-pulse"></div>
        </button>
      </div>

      {/* Main Chat Window */}
      {isOpen && (
        <div className="bex-chat-window">
          {/* Header */}
          <div className={`bex-chat-header ${chatMode === 'human' ? 'human-mode' : ''}`}>
            <div className="bex-chat-header-info">
              <div className="bex-chat-avatar-wrapper">
                <div className={`bex-chat-avatar ${chatMode === 'human' ? 'human' : 'logo-mode'}`}>
                  <img src={logo} alt="BEX" style={{ width: '30px', height: '30px', objectFit: 'contain', borderRadius: '50%' }} />
                </div>
                <div className={`bex-chat-status-dot ${chatMode === 'human' ? 'human' : ''}`} title="Agent Online"></div>
              </div>
              <div className="bex-chat-title-group">
                <h4>
                  {chatMode === 'human' ? 'Bex Customer Care' : 'Bex Assistant'}
                  <span className={chatMode === 'human' ? 'bex-chat-badge-human' : 'bex-chat-badge-verified'}>
                    {chatMode === 'human' ? 'Assigned Agent' : 'AI Agent'}
                  </span>
                </h4>
                <p>
                  <span style={{ color: chatMode === 'human' ? '#58f394' : '#2ebd67' }}>● Online</span> | {chatMode === 'human' ? 'Live Agent (10m idle)' : 'BexBroker Instant Desk'}
                </p>
              </div>
            </div>

            <div className="bex-chat-header-actions">
              <button
                className="bex-chat-action-icon"
                onClick={() => setSoundEnabled(!soundEnabled)}
                title={soundEnabled ? "Mute audio notification" : "Unmute audio notification"}
              >
                {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
              </button>
              <button
                className="bex-chat-action-icon"
                onClick={handleClearChat}
                title="Restart Chat Conversation"
              >
                <RefreshCw size={15} />
              </button>
              <button
                className="bex-chat-action-icon"
                onClick={() => setIsOpen(false)}
                title="Minimize Chat Window"
              >
                <ChevronDown size={18} />
              </button>
            </div>
          </div>

          {/* Mode Notification Banner */}
          {chatMode === 'human' && (
            <div className="bex-chat-mode-banner">
              <span>🟢 Assigned Customer Care (10m idle timeout)</span>
              <button
                className="bex-chat-mode-switch-btn"
                onClick={() => {
                  if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
                  setChatMode('ai');
                }}
              >
                Return to AI
              </button>
            </div>
          )}

          {/* Chat Body */}
          <div className="bex-chat-body">
            <div className="bex-chat-notice">
              <span>
                <ShieldCheck size={14} color="#2ebd67" />
                End-to-End Encrypted | 24/7 BexBroker Support Desk
              </span>
            </div>

            {messages.map((msg) => (
              <div key={msg.id} className={`bex-chat-msg-row ${msg.sender}`}>
                <div className="bex-chat-msg-bubble">
                  {/* Formatted Text */}
                  <div style={{ whiteSpace: 'pre-line' }}>
                    {msg.text.split('**').map((part, i) =>
                      i % 2 === 1 ? <strong key={i} style={{ color: msg.sender === 'system' ? '#fbbf24' : '#58f394' }}>{part}</strong> : part
                    )}
                  </div>

                  {/* Bullet points if any */}
                  {msg.bullets && msg.bullets.length > 0 && (
                    <ul className="bex-chat-bullet-list">
                      {msg.bullets.map((b, idx) => (
                        <li key={idx} className="bex-chat-bullet-item">
                          {b}
                        </li>
                      ))}
                    </ul>
                  )}

                  {/* Direct Action Link if provided */}
                  {msg.action && (
                    <button
                      className="bex-chat-action-btn-link"
                      onClick={() => handleActionNavigate(msg.action.url)}
                    >
                      {msg.action.label}
                      <ArrowRight size={14} />
                    </button>
                  )}
                </div>
                <div className="bex-chat-msg-time">
                  {msg.sender === 'bot' && <CheckCircle2 size={12} color="#2ebd67" />}
                  {msg.time}
                </div>
              </div>
            ))}

            {/* Quick Action Suggestion Chips */}
            {!isTyping && chatMode === 'ai' && (
              <div className="bex-chat-quick-suggestions">
                <button
                  className="bex-chat-chip"
                  onClick={() => handleChipClick('Account Setup')}
                >
                  <UserCheck size={14} color="#58f394" /> Account Setup
                </button>
                <button
                  className="bex-chat-chip"
                  onClick={() => handleChipClick('Investment Plans')}
                >
                  <TrendingUp size={14} color="#58f394" /> Investment Plans
                </button>
                <button
                  className="bex-chat-chip"
                  onClick={() => handleChipClick('Deposits & Withdrawals')}
                >
                  <Coins size={14} color="#58f394" /> Deposits & Methods
                </button>
                <button
                  className="bex-chat-chip"
                  onClick={() => handleChipClick('Copy Trading')}
                >
                  <Sparkles size={14} color="#58f394" /> Copy Trading
                </button>
                <button
                  className="bex-chat-chip"
                  onClick={() => handleChipClick('Customer Care')}
                >
                  <Headphones size={14} color="#58f394" /> Customer Care
                </button>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Footer Input Bar */}
          <div className="bex-chat-footer">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className={`bex-chat-input-wrapper ${chatMode === 'human' ? 'human-focus' : ''}`}
            >
              <input
                type="text"
                className="bex-chat-input"
                placeholder={chatMode === 'human' ? "Type message to Customer Care Representative..." : "Ask Bex about trading, deposits, plans..."}
                value={inputVal}
                onChange={(e) => setInputVal(e.target.value)}
              />
              <button
                type="submit"
                className={`bex-chat-send-btn ${chatMode === 'human' ? 'human-send' : ''}`}
                disabled={!inputVal.trim() || isTyping}
                title="Send Message"
              >
                <Send size={16} />
              </button>
            </form>
            <div className="bex-chat-footer-branding">
              {chatMode === 'human' ? (
                <span>🟢 Customer Care Assigned • Live Support Active</span>
              ) : (
                <span>Powered by <strong>BexBroker AI Engine</strong> • Secure & Confidential</span>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
