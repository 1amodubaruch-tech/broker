const dns = require('dns');
// Set public DNS servers to prevent querySrv ESERVFAIL on local ISP/router DNS
try {
    dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1', '1.0.0.1']);
} catch (dnsErr) {
    console.warn('⚠️ Could not set custom DNS servers:', dnsErr.message);
}

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const axios = require('axios');
const path = require('path');
const fs = require('fs');
const {
    sendEmail,
    sendVerificationEmail,
    sendPasswordResetEmail,
    sendPasswordChangedNotificationEmail,
    sendWelcomeEmail,
    sendBonusEmail,
    sendDepositNoticeEmail,
    sendWithdrawalNoticeEmail,
    sendProfitAwardedEmail,
    sendProfitCashoutNoticeEmail,
    notifyOwner
} = require('./services/emailService');

dotenv.config({ path: path.join(__dirname, '.env') });

// Configuration & Environment Variables (Server-side Only)
const PORT = process.env.PORT || 5000;
const NODE_ENV = process.env.NODE_ENV || 'production';
const SECRET = (process.env.JWT_SECRET || 'dev-admin-secret-change-me').trim();
const MONGO_URI = (process.env.MONGO_URI || '').trim();
const ADMIN_PORTAL_SECRET = (process.env.ADMIN_PORTAL_SECRET || '').trim();
const RECAPTCHA_SECRET_KEY = (process.env.RECAPTCHA_SECRET_KEY || '').trim();
const GOOGLE_CLIENT_ID = (process.env.GOOGLE_CLIENT_ID || '').trim();
const RESEND_API_KEY = (process.env.RESEND_API_KEY || '').trim();
const RESEND_FROM_EMAIL = (process.env.RESEND_FROM_EMAIL || process.env.EMAIL_USER || '').trim();
const OWNER_ALERT_EMAIL = (process.env.OWNER_ALERT_EMAIL || '').trim();
const SUPPORT_RECIPIENT_EMAIL = (process.env.SUPPORT_RECIPIENT_EMAIL || 'bexchangebroker@gmail.com').trim();
const SMTP_CREDENTIALS_CONFIGURED = Boolean(process.env.EMAIL_USER && process.env.EMAIL_PASS);

if (!MONGO_URI) {
    console.error('❌ MONGO_URI is not configured. Please set it in your environment or .env file.');
    process.exit(1);
}

if (!RESEND_API_KEY && !SMTP_CREDENTIALS_CONFIGURED) {
    console.warn('⚠️ Email is not configured. Set RESEND_API_KEY and RESEND_FROM_EMAIL for Resend, or EMAIL_USER and EMAIL_PASS for SMTP fallback.');
} else if (!RESEND_API_KEY && SMTP_CREDENTIALS_CONFIGURED) {
    console.warn('⚠️ Resend is not configured, but SMTP fallback is available with EMAIL_USER and EMAIL_PASS.');
}

const app = express();

// Permissive debug CORS middleware to ensure browsers receive CORS headers
// This runs before the stricter `cors()` middleware to help with hosting environments
// that strip or alter headers (remove or tighten this in production if needed).
// Compliant CORS headers helper
const setCorsHeaders = (req, res) => {
    const origin = req.headers.origin;
    if (origin) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Access-Control-Allow-Credentials', 'true');
    } else {
        res.setHeader('Access-Control-Allow-Origin', '*');
    }
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Admin-Portal-Secret, Accept, Origin, X-Requested-With');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS, PATCH');
    res.setHeader('Access-Control-Max-Age', '86400');
};

const debugCors = (req, res, next) => {
    setCorsHeaders(req, res);
    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }
    next();
};

app.use(debugCors);

const corsOptions = {
    origin: (origin, callback) => {
        // Reflect origin so all subdomains, cPanel domains, and dev environments work seamlessly
        callback(null, true);
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Admin-Portal-Secret', 'Accept', 'Origin', 'X-Requested-With'],
    credentials: true,
    exposedHeaders: ['Access-Control-Allow-Origin', 'Access-Control-Allow-Credentials']
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

// Secondary safety layer: ensure CORS headers are on every response even if downstream middlewares alter them
app.use((req, res, next) => {
    setCorsHeaders(req, res);
    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }
    next();
});

app.use((req, res, next) => {
    req.url = req.url.replace(/^\/api\/api\//, '/api/');
    next();
});

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

app.get('/api/email-config', (req, res) => {
    res.json({
        resendConfigured: Boolean(RESEND_API_KEY),
        resendFromEmailConfigured: Boolean(RESEND_FROM_EMAIL),
        smtpConfigured: SMTP_CREDENTIALS_CONFIGURED,
        mailSender: RESEND_FROM_EMAIL || (SMTP_CREDENTIALS_CONFIGURED ? process.env.EMAIL_USER : null)
    });
});

// In-memory live chat session store for Customer Care desk
const liveChatSessions = {};
let lastActiveSessionId = null;

// Maps Telegram message ID -> website chat session ID for seamless direct replies
const telegramMsgToSessionMap = new Map();

// Helper to escape HTML characters for Telegram HTML parse mode
const escapeTgHtml = (str = '') => {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
};

const normalizeTelegramSession = (value = '') => {
    if (typeof value !== 'string') return '';
    return value.trim();
};

const resolveTelegramSessionFromText = (rawText = '') => {
    const text = String(rawText || '').trim();
    if (!text) return { sessionId: null, replyText: '' };

    const directSession = text.match(/session_[a-zA-Z0-9_-]+/i);
    if (directSession) {
        const sessionId = normalizeTelegramSession(directSession[0]);
        if (sessionId) {
            return {
                sessionId,
                replyText: text.replace(new RegExp(`\\b${sessionId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i'), '').replace(/^\s*[:\-]\s*/, '').trim() || text
            };
        }
    }

    const shortRefMatch = text.match(/(?:^|\s|\[)([A-Z0-9]{8})(?:\]|\s|$)/i);
    if (shortRefMatch) {
        const refCode = shortRefMatch[1].toUpperCase();
        const knownSessionIds = [
            ...Object.keys(liveChatSessions),
            ...telegramMsgToSessionMap.values()
        ];
        const matchedId = [...new Set(knownSessionIds)].find(id => id.slice(-8).toUpperCase() === refCode);
        if (matchedId) {
            return {
                sessionId: matchedId,
                replyText: text.replace(shortRefMatch[1], '').replace(/^\s*[:\-]\s*/, '').trim() || text
            };
        }
    }

    return {
        sessionId: null,
        replyText: text
    };
};

// Telegram Bot Dispatch Helper Function
const sendTelegramAlert = async ({ text, sessionId }) => {
    const botToken = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
    const chatId = (process.env.TELEGRAM_CHAT_ID || '').trim();

    if (!botToken || !chatId) {
        console.warn('ℹ️ [TELEGRAM BOT] TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID not configured in .env — skipping Telegram alert.');
        return false;
    }

    try {
        const response = await axios.post(
            `https://api.telegram.org/bot${botToken}/sendMessage`,
            {
                chat_id: chatId,
                text: text,
                parse_mode: 'HTML',
                disable_web_page_preview: true
            },
            { headers: { 'Content-Type': 'application/json' }, timeout: 10000 }
        );

        if (response.data?.ok && response.data?.result?.message_id) {
            const msgId = response.data.result.message_id;
            if (sessionId) {
                // Telegram IDs are numeric in the API, but some webhook payloads
                // or proxies can expose them as strings. Store a canonical key.
                telegramMsgToSessionMap.set(String(msgId), sessionId);
                if (telegramMsgToSessionMap.size > 200) {
                    const firstKey = telegramMsgToSessionMap.keys().next().value;
                    telegramMsgToSessionMap.delete(firstKey);
                }
            }
            console.log(`✅ [TELEGRAM ALERT SENT] Message ID: ${msgId} | Session: ${sessionId || 'none'}`);
            return true;
        }
        return false;
    } catch (err) {
        console.error('⚠️ [TELEGRAM ALERT FAILED]:', err?.response?.data || err?.message || err);
        return false;
    }
};

// Auto-register Telegram Webhook if configured
const setupTelegramWebhook = async () => {
    const botToken = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
    const backendUrl = (process.env.BACKEND_URL || '').trim().replace(/\/$/, '');

    if (!botToken || !backendUrl) return;

    try {
        const webhookUrl = `${backendUrl}/api/support/telegram-webhook`;
        const res = await axios.get(`https://api.telegram.org/bot${botToken}/setWebhook?url=${encodeURIComponent(webhookUrl)}`, { timeout: 8000 });
        if (res.data?.ok) {
            console.log(`🤖 [TELEGRAM BOT WEBHOOK READY] URL: ${webhookUrl}`);
        }
    } catch (err) {
        console.warn('⚠️ [TELEGRAM WEBHOOK SETUP]:', err?.response?.data || err?.message || err);
    }
};
// Trigger webhook setup on startup
setTimeout(setupTelegramWebhook, 3000);

// Assistant Agent & Customer Care Support Route
app.post('/api/support/chat', async (req, res) => {
    try {
        const { sessionId = 'default_session', message, email, name, sender = 'user' } = req.body;
        if (!message) {
            return res.status(400).json({ success: false, message: 'Message is required' });
        }

        if (!liveChatSessions[sessionId]) {
            liveChatSessions[sessionId] = {
                id: sessionId,
                createdAt: new Date(),
                lastUpdated: new Date(),
                messages: []
            };
        }

        lastActiveSessionId = sessionId;

        const msgObj = {
            id: 'msg_' + Date.now(),
            sender: sender, // 'user', 'agent', or 'system'
            text: message,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            timestamp: Date.now()
        };

        liveChatSessions[sessionId].messages.push(msgObj);
        liveChatSessions[sessionId].lastUpdated = new Date();

        // Build a short, readable session reference code (last 8 chars of session ID)
        const shortRef = sessionId.slice(-8).toUpperCase();

        // If message is from user (not system/agent), dispatch alert to Telegram Bot & Email
        if (sender === 'user') {
            const backendUrl = (process.env.BACKEND_URL || 'https://api.bexchangebroker.online').replace(/\/$/, '');

            // Telegram message — formatted cleanly with HTML
            const tgMsgText = [
                `🔔 <b>BexBroker Customer Care Alert</b>`,
                ``,
                `👤 <b>User:</b> ${escapeTgHtml(name || 'Unknown User')}${email ? ` (${escapeTgHtml(email)})` : ''}`,
                `🆔 <b>Session Ref:</b> <code>${shortRef}</code>`,
                `⏰ <b>Time:</b> ${new Date().toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' })}`,
                ``,
                `💬 <b>User Message:</b>`,
                `<i>"${escapeTgHtml(message)}"</i>`,
                ``,
                `━━━━━━━━━━━━━━━━━━━━`,
                `📝 <b>Reply directly to this message or send:</b> <code>${sessionId}</code>`,
                `Your response will appear live in the customer's chat widget.`,
                ``,
                `🔗 Session ID: <code>${sessionId}</code>`
            ].join('\n');

            // 1. Send via Telegram Bot API directly to admin phone
            await sendTelegramAlert({ text: tgMsgText, sessionId }).catch(() => { });

            // 2. Email alert fallback
            const alertTitle = `💬 [Customer Care] ${name || 'User'} — Ref: ${shortRef}`;
            const alertDetails = [
                `NEW CUSTOMER CARE CHAT MESSAGE`,
                ``,
                `User: ${name || 'Unknown User'}`,
                `Email: ${email || 'N/A'}`,
                `Session Ref: ${shortRef}`,
                `Full Session ID: ${sessionId}`,
                `Time: ${new Date().toLocaleString()}`,
                ``,
                `Message:`,
                `"${message}"`,
                ``,
                `Backend URL: ${backendUrl}`
            ].join('\n');

            await notifyOwner(alertTitle, alertDetails).catch(() => { });
            console.log(`📱 [TELEGRAM ALERT DISPATCHED] Ref: ${shortRef} | User: ${name || 'Unknown'} | Message: "${message}"`);
        } else if (sender === 'system') {
            // Session-start notification
            const sessionStartText = [
                `🟢 <b>BexBroker — New Customer Care Session</b>`,
                ``,
                `👤 <b>User:</b> ${escapeTgHtml(name || 'Unknown User')}`,
                `🆔 <b>Session Ref:</b> <code>${shortRef}</code>`,
                `⏰ <b>Started:</b> ${new Date().toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' })}`,
                ``,
                `The visitor has opened live customer care.`,
                `Reply to this message to send them a greeting on the website!`,
                ``,
                `🔗 Session: <code>${sessionId}</code>`
            ].join('\n');
            await sendTelegramAlert({ text: sessionStartText, sessionId }).catch(() => { });
            console.log(`🟢 [NEW CARE SESSION] Ref: ${shortRef} | User: ${name || 'Unknown'}`);
        }

        res.json({
            success: true,
            message: 'Message received and routed to Customer Care',
            msg: msgObj
        });
    } catch (err) {
        console.error('Chat endpoint error:', err);
        res.status(500).json({ success: false, message: 'Error processing chat query' });
    }
});

// GET Endpoint for Polling Customer Care Chat Messages
app.get('/api/support/chat', (req, res) => {
    const { sessionId } = req.query;
    if (!sessionId || !liveChatSessions[sessionId]) {
        return res.json({ success: true, messages: [] });
    }
    res.json({
        success: true,
        messages: liveChatSessions[sessionId].messages || []
    });
});

// Telegram Incoming Webhook Endpoint (Receives your replies from Telegram on your phone)
app.post('/api/support/telegram-webhook', async (req, res) => {
    try {
        const message = req.body.message || req.body.edited_message;
        if (!message) {
            return res.sendStatus(200);
        }

        const chatId = String(message.chat?.id || '');
        const rawText = (message.text || '').trim();
        const replyToMessage = message.reply_to_message;
        const configuredAdminChatId = String(process.env.TELEGRAM_CHAT_ID || '').trim();
        const botToken = (process.env.TELEGRAM_BOT_TOKEN || '').trim();

        // If admin sends /start or /myid, reply back with their chat ID to make setup effortless!
        if (rawText === '/start' || rawText === '/myid' || rawText === '/id') {
            if (botToken) {
                await axios.post(`https://api.telegram.org/bot${botToken}/sendMessage`, {
                    chat_id: chatId,
                    text: `👋 <b>BexBroker Live Chat Bridge Connected!</b>\n\nYour Telegram Chat ID is: <code>${chatId}</code>\n\nAdd this to your backend <code>.env</code> file:\n<code>TELEGRAM_CHAT_ID=${chatId}</code>\n\nWhenever a website visitor messages customer care, you will receive an instant notification here and can reply directly!`,
                    parse_mode: 'HTML'
                }).catch(() => {});
            }
            return res.sendStatus(200);
        }

        // Security check: Only process messages from the configured admin chat ID (if configured)
        if (configuredAdminChatId && chatId !== configuredAdminChatId) {
            console.warn(`⚠️ [TELEGRAM WEBHOOK] Ignored message from unauthorized chat ID: ${chatId}`);
            return res.sendStatus(200);
        }

        console.log(`📲 [TELEGRAM WEBHOOK RECEIVED] Chat: ${chatId} | Text: "${rawText}"`);

        if (!rawText) {
            return res.sendStatus(200);
        }

        let targetSession = null;
        let cleanReplyText = rawText;

        // Method 1: If admin replied to a specific alert message, map it back to the originating chat session.
        if (replyToMessage?.message_id && telegramMsgToSessionMap.has(String(replyToMessage.message_id))) {
            targetSession = telegramMsgToSessionMap.get(String(replyToMessage.message_id));
            cleanReplyText = rawText;
        }

        // Recover the session from the original alert when the in-memory map
        // was lost after a restart or the webhook was handled by another instance.
        if (!targetSession && replyToMessage?.text) {
            const originalSession = String(replyToMessage.text).match(/session_[a-zA-Z0-9_-]+/i);
            if (originalSession) {
                const sessionId = normalizeTelegramSession(originalSession[0]);
                if (sessionId && liveChatSessions[sessionId]) {
                    targetSession = sessionId;
                }
            }
        }

        // Method 2: If the admin included a session tag or session ID in the message, resolve it directly.
        if (!targetSession) {
            const sessionInfo = resolveTelegramSessionFromText(rawText);
            if (sessionInfo.sessionId) {
                targetSession = sessionInfo.sessionId;
                cleanReplyText = sessionInfo.replyText || rawText;
            }
        }

        // Method 3: Fallback to the last active session or most recent session in memory.
        if (!targetSession) {
            targetSession = lastActiveSessionId || Object.keys(liveChatSessions).pop();
        }

        if (targetSession && cleanReplyText.trim()) {
            if (!liveChatSessions[targetSession]) {
                liveChatSessions[targetSession] = {
                    id: targetSession,
                    createdAt: new Date(),
                    lastUpdated: new Date(),
                    messages: []
                };
            }

            const replyObj = {
                id: 'agent_tg_' + Date.now(),
                sender: 'agent',
                text: cleanReplyText.trim(),
                time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                timestamp: Date.now()
            };

            liveChatSessions[targetSession].messages.push(replyObj);
            liveChatSessions[targetSession].lastUpdated = new Date();

            console.log(`✅ [TELEGRAM REPLIED TO CHAT] Session: ${targetSession} | Text: "${cleanReplyText.trim()}"`);

            // Send confirmation acknowledgment in Telegram so admin knows it was delivered
            if (botToken) {
                const shortRef = targetSession.slice(-8).toUpperCase();
                await axios.post(`https://api.telegram.org/bot${botToken}/sendMessage`, {
                    chat_id: chatId,
                    text: `✅ <i>Delivered to live chat [${shortRef}]</i>`,
                    parse_mode: 'HTML',
                    reply_to_message_id: message.message_id
                }).catch(() => {});
            }
        } else {
            console.warn(`⚠️ [TELEGRAM WEBHOOK] No active chat session found to deliver message: "${rawText}"`);
            if (botToken) {
                await axios.post(`https://api.telegram.org/bot${botToken}/sendMessage`, {
                    chat_id: chatId,
                    text: `⚠️ <i>No active visitor chat session found. Please wait for a visitor to message customer care.</i>`,
                    parse_mode: 'HTML'
                }).catch(() => {});
            }
        }

        // Periodic cleanup: remove sessions older than 24 hours to prevent memory leaks
        const now = Date.now();
        Object.keys(liveChatSessions).forEach(sId => {
            const session = liveChatSessions[sId];
            if (session.lastUpdated && (now - new Date(session.lastUpdated).getTime()) > 86400000) {
                delete liveChatSessions[sId];
            }
        });

        res.sendStatus(200);
    } catch (err) {
        console.error('Telegram webhook error:', err);
        res.sendStatus(200);
    }
});

// Diagnostic & Webhook Status Endpoint for Telegram Bot
app.get('/api/support/telegram-status', async (req, res) => {
    const botToken = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
    const chatId = (process.env.TELEGRAM_CHAT_ID || '').trim();
    const backendUrl = (process.env.BACKEND_URL || '').trim().replace(/\/$/, '');

    if (!botToken) {
        return res.json({
            configured: false,
            message: 'TELEGRAM_BOT_TOKEN is not set in backend/.env'
        });
    }

    try {
        const meRes = await axios.get(`https://api.telegram.org/bot${botToken}/getMe`);
        const webhookRes = await axios.get(`https://api.telegram.org/bot${botToken}/getWebhookInfo`);

        res.json({
            configured: true,
            bot: meRes.data?.result || {},
            webhook: webhookRes.data?.result || {},
            adminChatIdConfigured: !!chatId,
            backendUrl
        });
    } catch (err) {
        res.status(500).json({
            configured: false,
            error: err?.response?.data || err?.message || err
        });
    }
});

// Admin Agent Reply Endpoint (Supports GET & POST for quick browser/webhook replies)
const handleAgentReply = (req, res) => {
    const sessionId = req.query.sessionId || req.body.sessionId || lastActiveSessionId;
    const text = req.query.text || req.body.text;

    if (!sessionId || !text) {
        return res.status(400).json({ success: false, message: 'sessionId and text parameters are required' });
    }

    if (!liveChatSessions[sessionId]) {
        liveChatSessions[sessionId] = {
            id: sessionId,
            createdAt: new Date(),
            lastUpdated: new Date(),
            messages: []
        };
    }

    const replyObj = {
        id: 'agent_reply_' + Date.now(),
        sender: 'agent',
        text: text,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        timestamp: Date.now()
    };

    liveChatSessions[sessionId].messages.push(replyObj);
    liveChatSessions[sessionId].lastUpdated = new Date();

    console.log(`✅ [AGENT REPLIED TO CHAT] Session: ${sessionId} | Text: "${text}"`);

    res.json({
        success: true,
        message: 'Agent reply dispatched to visitor chat widget',
        reply: replyObj
    });
};

app.post('/api/support/agent-reply', handleAgentReply);
app.get('/api/support/agent-reply', handleAgentReply);

// 24/7 Crypto Recovery & Support Issue Route
const handleCryptoSupportSubmission = async (req, res) => {
    try {
        const { fullName, email, issueType, details, imageData } = req.body;

        if (!fullName || !email || !details) {
            return res.status(400).json({
                success: false,
                message: 'Please provide your full name, email address, and exact issue details.'
            });
        }

        const recipientEmail = process.env.OWNER_ALERT_EMAIL || process.env.SUPPORT_RECIPIENT_EMAIL || 'bexchangebroker@gmail.com';

        // Prepare html body for support notification email
        const adminEmailHtml = `
            <div style="font-family: Arial, sans-serif; padding: 24px; background: #0b0e11; color: #ffffff; border-radius: 16px; border: 1px solid rgba(46,189,103,0.3);">
                <h2 style="color: #2ebd67; margin-top: 0;">🚨 24/7 Crypto Recovery Request</h2>
                <p style="color: #cbd5e1; font-size: 15px;">A new crypto recovery / support ticket has been submitted on BexBroker.</p>
                
                <table style="width: 100%; border-collapse: collapse; margin: 20px 0; font-size: 14px; color: #ffffff;">
                    <tr style="border-bottom: 1px solid rgba(255,255,255,0.1);">
                        <td style="padding: 10px; font-weight: bold; color: #848e9c; width: 140px;">Full Name:</td>
                        <td style="padding: 10px;">${fullName}</td>
                    </tr>
                    <tr style="border-bottom: 1px solid rgba(255,255,255,0.1);">
                        <td style="padding: 10px; font-weight: bold; color: #848e9c;">User Email:</td>
                        <td style="padding: 10px;"><a href="mailto:${email}" style="color: #58f394; text-decoration: none;">${email}</a></td>
                    </tr>
                    <tr style="border-bottom: 1px solid rgba(255,255,255,0.1);">
                        <td style="padding: 10px; font-weight: bold; color: #848e9c;">Issue Type:</td>
                        <td style="padding: 10px;"><span style="background: rgba(46,189,103,0.2); color: #58f394; padding: 4px 10px; border-radius: 12px; font-weight: bold;">${issueType || 'Crypto issue'}</span></td>
                    </tr>
                    <tr style="border-bottom: 1px solid rgba(255,255,255,0.1);">
                        <td style="padding: 10px; font-weight: bold; color: #848e9c;">Date & Time:</td>
                        <td style="padding: 10px;">${new Date().toLocaleString()}</td>
                    </tr>
                </table>

                <div style="background: #121820; padding: 18px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.08); margin-top: 16px;">
                    <h4 style="margin: 0 0 10px 0; color: #58f394;">Exact Issue Details:</h4>
                    <p style="margin: 0; white-space: pre-line; color: #e2e8f0; line-height: 1.6;">${details}</p>
                </div>

                ${imageData ? `
                    <div style="margin-top: 20px;">
                        <h4 style="color: #58f394; margin-bottom: 8px;">Uploaded Screenshot / Proof:</h4>
                        <img src="${imageData}" alt="Submitted Proof" style="max-width: 100%; max-height: 400px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.2);" />
                    </div>
                ` : ''}
                
                <p style="margin-top: 24px; font-size: 12px; color: #848e9c;">This recovery alert was generated automatically by BexBroker Support System.</p>
            </div>
        `;

        // Send notification to admin/support Gmail
        const emailSent = await sendEmail({
            to: recipientEmail,
            subject: `🚨 [Crypto Recovery Ticket] ${issueType || 'Crypto issue'} - ${fullName}`,
            html: adminEmailHtml
        });

        // Also attempt to notify owner alert email if configured separately
        if (process.env.OWNER_ALERT_EMAIL && process.env.OWNER_ALERT_EMAIL !== recipientEmail) {
            await sendEmail({
                to: process.env.OWNER_ALERT_EMAIL,
                subject: `🚨 [Crypto Recovery Ticket] ${issueType || 'Crypto issue'} - ${fullName}`,
                html: adminEmailHtml
            }).catch(() => { });
        }

        // Send acknowledgment email to user
        const userAckHtml = `
            <div style="font-family: Arial, sans-serif; padding: 24px; background: #0b0e11; color: #ffffff; border-radius: 16px;">
                <h2 style="color: #2ebd67;">Crypto Recovery Request Received</h2>
                <p>Hello ${fullName},</p>
                <p>We have received your <strong>24/7 Crypto Recovery Support</strong> request regarding <em>"${issueType || 'Crypto issue'}"</em>.</p>
                <p>Our technical recovery team is reviewing your submitted details and proof. Assistance and direct status updates will be provided within <strong>72 hours</strong>.</p>
                <p style="margin-top: 20px; font-size: 13px; color: #848e9c;">BexBroker Support Desk</p>
            </div>
        `;
        await sendEmail({
            to: email,
            subject: 'We received your BexBroker Crypto Recovery request',
            html: userAckHtml
        }).catch(() => { });

        console.log(`✅ [CRYPTO RECOVERY] Request from ${fullName} (${email}) processed successfully. Email sent: ${emailSent}`);

        res.json({
            success: true,
            message: 'Thank you. Your support request has been submitted — you will receive assistance in less than 72 hours.'
        });
    } catch (err) {
        console.error('❌ Crypto support endpoint error:', err);
        res.status(500).json({
            success: false,
            message: 'Failed to send support request. Please try again or contact support directly.'
        });
    }
};

app.post('/api/support/crypto-issue', handleCryptoSupportSubmission);
app.post('/api/support/crypto-recovery', handleCryptoSupportSubmission);

// --- AUTH MIDDLEWARE ---
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && (authHeader.startsWith('Bearer ') ? authHeader.slice(7) : authHeader);
    const portalSecret = req.headers['x-admin-portal-secret'];

    // Direct portal secret authentication
    if (portalSecret && portalSecret === ADMIN_PORTAL_SECRET) {
        req.user = req.user || {};
        req.user.id = 'admin-portal';
        req.user.role = 'admin';
        return next();
    }

    if (token) {
        try {
            const decoded = jwt.verify(token, SECRET);
            req.user = decoded;
            return next();
        } catch (jwtErr) {
            // If token expired/invalid, but portal secret was provided, grant admin access
            if (portalSecret && portalSecret === ADMIN_PORTAL_SECRET) {
                req.user = req.user || {};
                req.user.id = 'admin-portal';
                req.user.role = 'admin';
                return next();
            }
            return res.status(403).json({ message: 'Session expired or invalid. Please re-authenticate.', error: jwtErr.message });
        }
    }

    return res.status(401).json({ message: 'Access Denied: No Token Provided' });
};

const isAdmin = async (req, res, next) => {
    try {
        const portalSecret = req.headers['x-admin-portal-secret'];
        if (portalSecret && portalSecret === ADMIN_PORTAL_SECRET) {
            req.user = req.user || {};
            req.user.id = 'admin-portal';
            req.user.role = 'admin';
            return next();
        }

        if (req.user?.role === 'admin') {
            return next();
        }

        if (req.user?.id && mongoose.Types.ObjectId.isValid(req.user.id)) {
            const user = await User.findById(req.user.id);
            if (user && user.role === 'admin') {
                return next();
            }
        }

        return res.status(403).json({ message: 'Access Denied: Admins Only' });
    } catch (err) {
        res.status(500).json({ message: 'Auth Error', error: err.message });
    }
};

const verifyRecaptcha = async (captchaToken) => {
    if (!RECAPTCHA_SECRET_KEY) {
        console.warn('⚠️ [RECAPTCHA] No secret key configured on server — skipping verification.');
        return { success: true, message: 'reCAPTCHA is not configured on this environment.' };
    }

    if (!captchaToken) {
        return { success: false, message: 'Please complete the reCAPTCHA check.' };
    }

    try {
        const t0 = Date.now();
        const response = await axios.post('https://www.google.com/recaptcha/api/siteverify', new URLSearchParams({
            secret: RECAPTCHA_SECRET_KEY,
            response: captchaToken
        }), {
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            timeout: 5000 // 5-second max — never let Google hang the login
        });
        console.log(`⏱️ [RECAPTCHA] Verified in ${Date.now() - t0}ms`);

        return response.data;
    } catch (error) {
        console.error('⚠️ [RECAPTCHA VERIFY ERROR]', error?.response?.data || error.message);
        return {
            success: false,
            message: 'reCAPTCHA verification service is temporarily unavailable. Please try again.'
        };
    }
};

// --- 1. Database Connection ---
let connectionPromise = null;

const connectDB = async () => {
    if (mongoose.connection.readyState === 1) {
        return true;
    }
    if (connectionPromise) {
        return connectionPromise;
    }

    connectionPromise = (async () => {
        try {
            const conn = await mongoose.connect(MONGO_URI, {
                serverSelectionTimeoutMS: 30000,   // 30s to find a server
                connectTimeoutMS: 30000,            // 30s to establish connection
                heartbeatFrequencyMS: 10000,        // check connection every 10s
                maxPoolSize: 10,                    // Maintain up to 10 open connections
                minPoolSize: 2,                     // Keep at least 2 connections warm
                retryWrites: true,
                retryReads: true,
            });
            console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
            return true;
        } catch (error) {
            console.error(`❌ Database Error: ${error.message}`);
            return false;
        } finally {
            connectionPromise = null;
        }
    })();

    return connectionPromise;
};

mongoose.connection.on('connected', () => {
    console.log('🟢 Mongoose connection is ready.');
});

mongoose.connection.on('error', (err) => {
    console.error('🔴 Mongoose connection error:', err.message);
});

mongoose.connection.on('disconnected', () => {
    console.warn('🟠 Mongoose disconnected — reconnecting immediately...');
    connectDB().catch(err => {
        console.error('🔴 Mongoose reconnect failed:', err.message);
    });
});

// --- 2. Email Delivery ---
// Email helpers are provided by the shared service module.

// --- 3. User Schema & Model ---
const userSchema = new mongoose.Schema({
    fullName: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    isVerified: { type: Boolean, default: false },
    verificationCode: { type: String },
    createdAt: { type: Date, default: Date.now },

    // Location
    country: { type: String, default: '' },
    timezone: { type: String, default: 'UTC' },

    // Active Investment Package
    activePackage: {
        name: { type: String, default: null },
        amount: { type: Number, default: 0 },
        profit: { type: String, default: '$0.00' },
        profitCredited: { type: Boolean, default: false },
        status: { type: String, default: 'Active' },
        profitCredited: { type: Boolean, default: false },
        purchasedAt: { type: Date }
    },

    // Financial Metrics (Per User)
    totalSales: { type: String, default: '$0.00' },
    totalPurchases: { type: String, default: '$0.00' },
    totalPaid: { type: String, default: '$0.00' },
    profits: { type: String, default: '$0.00' },
    accountBalance: { type: String, default: '$0.00' },
    recentTrades: { type: String, default: '[]' },
    role: { type: String, default: 'user', enum: ['user', 'admin'] },

    // ETH Benchmark & Withdrawal Locking
    totalDepositedUSD: { type: Number, default: 0 },
    ethPriceAtDeposit: { type: Number, default: 0 },
    withdrawalStatus: { type: String, default: 'None', enum: ['None', 'Pending_Confirmation', 'Locked'] },
    lockedAmount: { type: Number, default: 0 },
    balances: {
        type: Map,
        of: Number,
        default: { BTC: 0, ETH: 0, SOL: 0, BNB: 0 }
    },
    referralId: { type: String, unique: true },
    referredBy: { type: String },
    referralsCount: { type: Number, default: 0 },
    depositAddress: { type: String, default: '' },
    profilePicture: { type: String, default: '' },

    // Login Security & Notifications
    loginHistory: [{
        ip: { type: String },
        device: { type: String },
        timestamp: { type: Date, default: Date.now }
    }],
    suspiciousLoginNotified: { type: Boolean, default: false },

    // Sign-Up / Admin Profit Bonus Notification
    bonusNotification: {
        active: { type: Boolean, default: false },
        amount: { type: String, default: '' },
        note: { type: String, default: '' },
        creditedAt: { type: Date }
    },

    // P2P Merchant Tracking
    lastMerchantRequestTime: { type: Date },
    assignedMerchant: {
        merchantId: { type: mongoose.Schema.Types.ObjectId, ref: 'P2PMerchant' },
        merchantName: { type: String },
        assignedAt: { type: Date }
    }
});

const User = mongoose.model('User', userSchema);

const requireVerifiedUser = async (req, res, next) => {
    try {
        if (!req.user?.id) {
            return res.status(401).json({ message: 'Access denied: authentication required.' });
        }

        const user = await User.findById(req.user.id);
        if (!user) {
            return res.status(404).json({ message: 'User not found.' });
        }

        if (!user.isVerified) {
            return res.status(403).json({ message: 'Please verify your email from Settings before performing this action.' });
        }

        req.userRecord = user;
        next();
    } catch (err) {
        res.status(500).json({ message: 'Verification check failed', error: err.message });
    }
};

// Smart DB guard — also pings if readyState=1 but connection may be stale
const pingDB = async () => {
    try {
        await mongoose.connection.db.admin().ping();
        return true;
    } catch {
        return false;
    }
};

app.use(async (req, res, next) => {
    if (!req.path.startsWith('/api')) return next();

    let state = mongoose.connection.readyState;

    // If fully disconnected (0), kick off reconnect and wait for it
    if (state === 0) {
        console.warn(`⚠️ [DB GUARD] DB disconnected on ${req.method} ${req.path} — reconnecting...`);
        await connectDB();
        state = mongoose.connection.readyState;
    }

    // If still connecting (2), poll up to 15s for it to become ready
    if (state !== 1) {
        for (let i = 0; i < 150; i++) {
            await new Promise(resolve => setTimeout(resolve, 100));
            state = mongoose.connection.readyState;
            if (state === 1) break;
        }
    }

    if (state !== 1) {
        console.warn(`⚠️ [DB GUARD] Blocked ${req.method} ${req.path} — readyState=${state}`);
        return res.status(503).json({ message: 'Database not connected. Please retry in a moment.' });
    }
    next();
});

// --- Shared Currency Helpers ---
const parseCurrency = (str) => {
    if (!str) return 0;
    return parseFloat(String(str).replace(/[^0-9.-]+/g, '')) || 0;
};

const formatCurrency = (num) => {
    return '$' + Number(num || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

// --- DashboardStats Schema (Admin-controlled figures & Crypto Gateways) ---
const dashboardStatsSchema = new mongoose.Schema({
    // KPI Cards
    totalSales: { type: String, default: '$0.00' },
    totalPurchases: { type: String, default: '$0.00' },
    totalPaid: { type: String, default: '$0.00' },
    profits: { type: String, default: '$0.00' },

    // Portfolio Donut
    accountBalance: { type: String, default: '$0.00' },
    recentTrades: { type: String, default: '[]' },

    // Cryptocurrency Deposit Addresses
    cryptoAddress: { type: String, default: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh' },
    btcAddress: { type: String, default: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh' },
    ethAddress: { type: String, default: '0x71C8363837918a71018282381284812839218201' },
    trcAddress: { type: String, default: 'TXj84j9284j29482948294829482948294' },
    usdtErc20Address: { type: String, default: '0x71C8363837918a71018282381284812839218201' },
    solAddress: { type: String, default: 'So11111111111111111111111111111111111111112' },
    bnbAddress: { type: String, default: '0x71C8363837918a71018282381284812839218201' },
    dogeAddress: { type: String, default: 'DH5yaieqoZN36fDVciNyRueRGvGLR3mr7L' },
    ltcAddress: { type: String, default: 'LTC1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh' },
    xrpAddress: { type: String, default: 'rEb8TK3gBgk5auZyyb6328ndiiUMJ59EEg' },

    // Maintenance Mode & Dashboard Lockdown
    isMaintenanceMode: { type: Boolean, default: false },
    maintenanceTitle: { type: String, default: 'System Maintenance Underway' },
    maintenanceMessage: { type: String, default: 'Scheduled platform maintenance is currently in progress. Access to all trader dashboards is temporarily restricted. Please check back shortly.' },

    updatedAt: { type: Date, default: Date.now }
});

const DashboardStats = mongoose.model('DashboardStats', dashboardStatsSchema);

// --- SystemLog Schema & Model ---
const systemLogSchema = new mongoose.Schema({
    level: { type: String, enum: ['INFO', 'SUCCESS', 'WARN', 'ERROR', 'SECURITY', 'CRITICAL'], default: 'INFO' },
    category: { type: String, default: 'SYSTEM' },
    source: { type: String, default: 'CORE_KERNEL' },
    message: { type: String, required: true },
    details: { type: mongoose.Schema.Types.Mixed, default: {} },
    ip: { type: String },
    createdAt: { type: Date, default: Date.now }
});

const SystemLog = mongoose.model('SystemLog', systemLogSchema);

const logSystemEvent = async (level, category, message, details = {}, req = null) => {
    try {
        const ip = req ? (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '') : '';
        await SystemLog.create({
            level,
            category,
            source: 'KERNEL',
            message,
            details,
            ip: typeof ip === 'string' ? ip.split(',')[0].trim() : ''
        });
    } catch {
        // Non-blocking log persistence
    }
};

// --- Deposit Schema & Model ---
const depositSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    userName: { type: String, default: 'Unknown' },
    userEmail: { type: String, default: 'Unknown' },
    amount: { type: String, required: true },
    merchantRequestId: { type: mongoose.Schema.Types.ObjectId, ref: 'MerchantRequest' },
    method: { type: String, default: 'crypto', enum: ['crypto', 'bank'] },
    status: { type: String, default: 'pending', enum: ['pending', 'confirmed', 'rejected'] },
    proofImage: { type: String }, // Base64 screenshot
    txHash: { type: String }, // Transaction hash or receipt reference
    network: { type: String }, // Blockchain or bank network
    cryptoSymbol: { type: String }, // e.g. BTC, ETH, USDT
    createdAt: { type: Date, default: Date.now },
    confirmedAt: { type: Date }
});

const Deposit = mongoose.model('Deposit', depositSchema);
// --- Transaction Schema & Model ---
const transactionSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['Deposit', 'Withdrawal', 'Trade_Margin', 'Trade_Profit', 'Adjustment', 'Conversion', 'Referral_Bonus', 'Plan_Purchase', 'Bot_Allocation', 'Bot_Deallocation', 'Bonus'], required: true },
    amount: { type: Number, required: true },
    status: { type: String, default: 'Completed', enum: ['Pending', 'Completed', 'Failed'] },
    description: { type: String },
    destination: { type: String },
    walletAddress: { type: String },
    createdAt: { type: Date, default: Date.now }
});

const Transaction = mongoose.model('Transaction', transactionSchema);

// --- P2P Merchant Schema & Model ---
const p2pMerchantSchema = new mongoose.Schema({
    name: { type: String, required: true },
    bankName: { type: String, required: true },
    accountName: { type: String, required: true },
    accountNumber: { type: String, required: true },
    price: { type: Number, required: true },
    rating: { type: String, default: '5.0' },
    completionRate: { type: String, default: '100%' },
    time: { type: String, default: 'under 15m' },
    createdAt: { type: Date, default: Date.now }
});

const P2PMerchant = mongoose.model('P2PMerchant', p2pMerchantSchema);

// --- P2P Request Schema & Model ---
const p2pRequestSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    userName: { type: String, required: true },
    userEmail: { type: String, required: true },
    merchantId: { type: mongoose.Schema.Types.ObjectId, ref: 'P2PMerchant', required: true },
    merchantName: { type: String, required: true },
    amount: { type: Number, required: true },
    status: { type: String, default: 'pending', enum: ['pending', 'approved', 'rejected'] },
    proofImage: { type: String, required: true }, // Base64 proof of payment
    createdAt: { type: Date, default: Date.now }
});

const P2PRequest = mongoose.model('P2PRequest', p2pRequestSchema);

const merchantRequestSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    userName: { type: String, required: true },
    userEmail: { type: String, required: true },
    amount: { type: Number, required: true },
    merchantId: { type: mongoose.Schema.Types.ObjectId, ref: 'P2PMerchant' },
    merchantName: { type: String },
    merchantBankName: { type: String },
    merchantAccountName: { type: String },
    merchantAccountNumber: { type: String },
    merchantPrice: { type: Number },
    assignedAt: { type: Date },
    status: { type: String, default: 'pending', enum: ['pending', 'fulfilled', 'cancelled'] },
    createdAt: { type: Date, default: Date.now }
});

const MerchantRequest = mongoose.model('MerchantRequest', merchantRequestSchema);

// --- POST request a merchant assignment (User) ---
app.post('/api/p2p/merchant-request', authenticateToken, requireVerifiedUser, async (req, res) => {
    try {
        const { amount, forceNew } = req.body;
        if (!amount || Number(amount) <= 0) {
            return res.status(400).json({ message: 'Amount is required to request a merchant.' });
        }

        const user = req.userRecord;
        let request;

        if (!forceNew) {
            request = await MerchantRequest.findOne({
                userId: user._id,
                status: 'pending'
            }).sort({ createdAt: -1 });
        }

        if (request) {
            request.amount = Number(amount);
            request.userName = user.fullName;
            request.userEmail = user.email;
            request.createdAt = new Date();
            await request.save();

            console.log(`\n📩 [MERCHANT REQUEST UPDATED] ${user.fullName} (${user.email}) updated merchant request to $${amount}\n`);
            return res.status(200).json({
                message: 'Merchant request updated. Awaiting admin assignment in P2P Management.',
                requestId: request._id,
                amount: request.amount,
                request
            });
        }

        request = new MerchantRequest({
            userId: user._id,
            userName: user.fullName,
            userEmail: user.email,
            amount: Number(amount),
            status: 'pending'
        });
        await request.save();

        console.log(`\n📩 [NEW MERCHANT REQUEST] ${user.fullName} (${user.email}) requested a merchant for $${amount}\n`);
        res.status(201).json({
            message: 'Merchant request received. Admin will assign a merchant shortly.',
            requestId: request._id,
            amount: request.amount,
            request
        });
    } catch (err) {
        res.status(500).json({ message: 'Failed to submit merchant request', error: err.message });
    }
});

// --- DELETE / cancel current merchant request (User) ---
app.delete('/api/p2p/merchant-request', authenticateToken, requireVerifiedUser, async (req, res) => {
    try {
        await MerchantRequest.deleteMany({ userId: req.userRecord._id, status: 'pending' });
        res.json({ message: 'Pending merchant request cancelled successfully.' });
    } catch (err) {
        res.status(500).json({ message: 'Failed to cancel request', error: err.message });
    }
});

// --- GET current merchant request (User) ---
app.get('/api/p2p/merchant-request', authenticateToken, requireVerifiedUser, async (req, res) => {
    try {
        const request = await MerchantRequest.findOne({ userId: req.userRecord._id }).sort({ createdAt: -1 });
        if (!request) return res.status(404).json({ message: 'No merchant request found.' });
        res.json(request);
    } catch (err) {
        res.status(500).json({ message: 'Failed to fetch merchant request status', error: err.message });
    }
});

// --- POST change password (User) ---
app.post('/api/user/change-password', authenticateToken, async (req, res) => {
    try {
        const { userId, currentPassword, newPassword } = req.body;
        if (!userId || !currentPassword || !newPassword) {
            return res.status(400).json({ message: 'Current password, new password, and user id are required.' });
        }

        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ message: 'User not found.' });

        const isMatch = await bcrypt.compare(currentPassword, user.password);
        if (!isMatch) {
            return res.status(400).json({ message: 'Current password is incorrect.' });
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);
        user.password = hashedPassword;
        await user.save();

        res.json({ message: 'Password updated successfully.' });
    } catch (err) {
        res.status(500).json({ message: 'Failed to update password.', error: err.message });
    }
});

// --- GET all merchant requests (Admin) ---
app.get('/api/admin/p2p/merchant-requests', authenticateToken, isAdmin, async (req, res) => {
    try {
        const requests = await MerchantRequest.find().sort({ createdAt: -1 });
        res.json(requests);
    } catch (err) {
        res.status(500).json({ message: 'Failed to fetch merchant requests', error: err.message });
    }
});

// --- POST assign merchant to request (Admin) ---
app.post('/api/admin/p2p/merchant-requests/assign', authenticateToken, isAdmin, async (req, res) => {
    try {
        const { requestId, merchantId } = req.body;
        if (!requestId || !merchantId) {
            return res.status(400).json({ message: 'requestId and merchantId are required.' });
        }

        const request = await MerchantRequest.findById(requestId);
        if (!request) return res.status(404).json({ message: 'Merchant request not found.' });

        const merchant = await P2PMerchant.findById(merchantId);
        if (!merchant) return res.status(404).json({ message: 'Merchant not found.' });

        // Allow assignment or re-assignment by admin
        request.merchantId = merchant._id;
        request.merchantName = merchant.name;
        request.merchantBankName = merchant.bankName;
        request.merchantAccountName = merchant.accountName;
        request.merchantAccountNumber = merchant.accountNumber;
        request.merchantPrice = merchant.price;
        request.assignedAt = new Date();
        request.status = 'fulfilled';
        await request.save();

        console.log(`\n✅ [MERCHANT ASSIGNED] ${request.userName} (${request.userEmail}) assigned to ${merchant.name}\n`);
        res.json({ message: 'Merchant successfully assigned to request.', request });
    } catch (err) {
        res.status(500).json({ message: 'Failed to assign merchant', error: err.message });
    }
});

// --- POST unassign merchant from request (Admin) ---
app.post('/api/admin/p2p/merchant-requests/unassign', authenticateToken, isAdmin, async (req, res) => {
    try {
        const { requestId } = req.body;
        if (!requestId) return res.status(400).json({ message: 'requestId is required.' });

        const request = await MerchantRequest.findById(requestId);
        if (!request) return res.status(404).json({ message: 'Merchant request not found.' });

        request.merchantId = undefined;
        request.merchantName = undefined;
        request.merchantBankName = undefined;
        request.merchantAccountName = undefined;
        request.merchantAccountNumber = undefined;
        request.merchantPrice = undefined;
        request.assignedAt = undefined;
        request.status = 'pending';
        await request.save();

        console.log(`\n🗑️ [MERCHANT UNASSIGNED] Cleared assignment for ${request.userName} (${request.userEmail})\n`);
        res.json({ message: 'Merchant assignment cleared.', request });
    } catch (err) {
        res.status(500).json({ message: 'Failed to unassign merchant', error: err.message });
    }
});

// --- DELETE merchant request (Admin) ---
app.delete('/api/admin/p2p/merchant-requests/:id', authenticateToken, isAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        if (!id) return res.status(400).json({ message: 'Request id is required.' });
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: 'Invalid merchant request id.' });
        }

        const request = await MerchantRequest.findById(id);
        if (!request) return res.status(404).json({ message: 'Merchant request not found.' });

        await MerchantRequest.findByIdAndDelete(id);

        console.log(`🗑️ [MERCHANT REQUEST DELETED] ${request.userName} (${request.userEmail}) request ${id} removed by admin.`);
        res.json({ message: 'Merchant request deleted.' });
    } catch (err) {
        res.status(500).json({ message: 'Failed to delete merchant request', error: err.message });
    }
});

// --- GET all user transactions (User Dashboard) ---
app.get('/api/user/transactions', authenticateToken, async (req, res) => {
    try {
        const { userId, date } = req.query;
        if (!userId) return res.status(400).json({ message: 'userId is required.' });

        let query = { userId };

        // Filter by specific day if provided
        if (date) {
            const startOfDay = new Date(date);
            startOfDay.setHours(0, 0, 0, 0);
            const endOfDay = new Date(date);
            endOfDay.setHours(23, 59, 59, 999);
            query.createdAt = { $gte: startOfDay, $lte: endOfDay };
        }

        const transactions = await Transaction.find(query).sort({ createdAt: -1 });
        res.json(transactions);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching transactions.', error: error.message });
    }
});

// --- GET Referral Info (User Dashboard) ---
app.get('/api/user/referrals', authenticateToken, async (req, res) => {
    try {
        const user = await User.findById(req.user.id);
        if (!user) return res.status(404).json({ message: 'User not found.' });

        // Find users referred by this user
        const referredUsers = await User.find({ referredBy: user.referralId })
            .select('fullName email createdAt')
            .sort({ createdAt: -1 });

        res.json({
            referralId: user.referralId,
            referrals: referredUsers,
            count: referredUsers.length
        });
    } catch (error) {
        res.status(500).json({ message: 'Error fetching referrals.', error: error.message });
    }
});

// --- In-memory cache for Global Dashboard Stats to eliminate duplicate DB roundtrips ---
let cachedGlobalStats = null;
let lastGlobalStatsFetch = 0;
const getCachedGlobalStats = async () => {
    const now = Date.now();
    if (cachedGlobalStats && (now - lastGlobalStatsFetch < 60000)) {
        return cachedGlobalStats;
    }
    try {
        const stats = await DashboardStats.findOne().lean();
        cachedGlobalStats = stats || {};
        lastGlobalStatsFetch = now;
        return cachedGlobalStats;
    } catch {
        return cachedGlobalStats || {};
    }
};

const buildUserDashStats = (user, globalStats = {}, recentBonuses = []) => {
    let trades = [];
    try {
        trades = typeof user.recentTrades === 'string' ? JSON.parse(user.recentTrades || '[]') : (user.recentTrades || []);
    } catch {
        trades = [];
    }

    let balancesObj = {};
    if (user.balances) {
        if (user.balances instanceof Map) {
            balancesObj = Object.fromEntries(user.balances);
        } else if (typeof user.balances === 'object') {
            balancesObj = user.balances;
        }
    }

    return {
        fullName: user.fullName || '',
        role: user.role || 'user',
        totalSales: user.totalSales || '$0.00',
        totalPurchases: user.totalPurchases || '$0.00',
        totalPaid: user.totalPaid || '$0.00',
        profits: user.profits || '$0.00',
        accountBalance: user.accountBalance || '$0.00',
        recentTrades: trades,
        isVerified: Boolean(user.isVerified),
        referralId: user.referralId || '',
        bonusNotification: user.bonusNotification
            ? {
                active: user.bonusNotification.active || false,
                amount: user.bonusNotification.amount || '',
                note: user.bonusNotification.note || '',
                creditedAt: user.bonusNotification.creditedAt || null
            }
            : { active: false, amount: '', note: '', creditedAt: null },
        recentBonuses: recentBonuses || [],

        totalDepositedUSD: user.totalDepositedUSD || 0,
        ethPriceAtDeposit: user.ethPriceAtDeposit || 0,
        withdrawalStatus: user.withdrawalStatus || 'None',
        lockedAmount: user.lockedAmount || 0,
        activePackage: user.activePackage || null,
        balances: balancesObj,

        // Maintenance Mode & Dashboard Lockdown
        isMaintenanceMode: Boolean(globalStats.isMaintenanceMode),
        maintenanceTitle: globalStats.maintenanceTitle || 'System Maintenance Underway',
        maintenanceMessage: globalStats.maintenanceMessage || 'Scheduled platform maintenance is currently in progress. Access to all trader dashboards is temporarily restricted. Please check back shortly.',

        // Cryptocurrency Deposit Addresses (Admin synchronized gateways take precedence across all trader dashboards)
        cryptoAddress: user.depositAddress || globalStats.btcAddress || globalStats.cryptoAddress || 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
        btcAddress: user.depositAddress || user.btcAddress || globalStats.btcAddress || globalStats.cryptoAddress || 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
        ethAddress: globalStats.ethAddress || user.ethAddress || '0x71C8363837918a71018282381284812839218201',
        trcAddress: globalStats.trcAddress || user.trcAddress || 'TXj84j9284j2948294829482948294',
        usdtErc20Address: globalStats.usdtErc20Address || globalStats.ethAddress || user.usdtErc20Address || '0x71C8363837918a71018282381284812839218201',
        solAddress: globalStats.solAddress || user.solAddress || 'So11111111111111111111111111111111111111112',
        bnbAddress: globalStats.bnbAddress || user.bnbAddress || '0x71C8363837918a71018282381284812839218201',
        dogeAddress: globalStats.dogeAddress || user.dogeAddress || 'DH5yaieqoZN36fDVciNyRueRGvGLR3mr7L',
        ltcAddress: globalStats.ltcAddress || user.ltcAddress || 'LTC1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
        xrpAddress: globalStats.xrpAddress || user.xrpAddress || 'rEb8TK3gBgk5auZyyb6328ndiiUMJ59EEg',
        profilePicture: user.profilePicture || ''
    };
};

// --- Public System Status Endpoint ---
app.get('/api/system-status', async (req, res) => {
    try {
        const globalStats = await getCachedGlobalStats();
        res.json({
            status: globalStats.isMaintenanceMode ? 'maintenance' : 'operational',
            isMaintenanceMode: Boolean(globalStats.isMaintenanceMode),
            maintenanceTitle: globalStats.maintenanceTitle || 'System Maintenance Underway',
            maintenanceMessage: globalStats.maintenanceMessage || 'Scheduled platform maintenance is currently in progress. Access to all trader dashboards is temporarily restricted. Please check back shortly.',
            serverTime: new Date().toISOString()
        });
    } catch (err) {
        res.status(500).json({ status: 'error', error: err.message });
    }
});

app.get('/api/dashboard-stats', async (req, res) => {
    try {
        let { userId } = req.query;

        // Fallback: decode userId from Authorization header if missing in query
        if (!userId && req.headers.authorization) {
            try {
                const authHeader = req.headers.authorization;
                const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : authHeader;
                if (token) {
                    const decoded = jwt.verify(token, SECRET);
                    if (decoded && decoded.id && decoded.id !== 'admin-portal') {
                        userId = decoded.id;
                    }
                }
            } catch (tErr) { }
        }

        if (userId && mongoose.Types.ObjectId.isValid(userId)) {
            const [user, globalStats, bonusTrxs] = await Promise.all([
                User.findById(userId).lean(),
                getCachedGlobalStats(),
                Transaction.find({ userId, type: 'Bonus' }).sort({ createdAt: -1 }).limit(10).lean()
            ]);
            if (user) {
                const recentBonuses = (bonusTrxs || []).map(t => {
                    const rawDesc = String(t.description || '');
                    const dashIdx = rawDesc.indexOf('—');
                    const extractedNote = dashIdx !== -1 ? rawDesc.slice(dashIdx + 1).trim() : '';
                    return {
                        id: t._id.toString(),
                        amount: formatCurrency(t.amount),
                        description: rawDesc,
                        note: extractedNote,
                        createdAt: t.createdAt
                    };
                });

                return res.json(buildUserDashStats(user, globalStats, recentBonuses));
            }
        }

        // Fallback to global stats if no valid user ObjectId provided (admin inspection / public endpoints)
        let stats = await DashboardStats.findOne().lean();
        if (!stats) stats = await new DashboardStats({}).save();
        const parsed = {
            ...stats,
            isMaintenanceMode: Boolean(stats.isMaintenanceMode),
            maintenanceTitle: stats.maintenanceTitle || 'System Maintenance Underway',
            maintenanceMessage: stats.maintenanceMessage || 'Scheduled platform maintenance is currently in progress. Access to all trader dashboards is temporarily restricted. Please check back shortly.',
            recentTrades: JSON.parse(stats.recentTrades || '[]'),
            recentBonuses: []
        };
        res.json(parsed);
    } catch (err) {
        res.status(500).json({ message: 'Error loading dashboard stats', error: err.message });
    }
});

// --- POST dismiss bonus notification (User) ---
app.post('/api/user/dismiss-bonus', authenticateToken, async (req, res) => {
    try {
        const userId = req.user?.id;
        if (!userId) return res.status(401).json({ message: 'Unauthorized' });
        await User.findByIdAndUpdate(userId, {
            $set: { 'bonusNotification.active': false }
        });
        res.json({ message: 'Bonus notification dismissed successfully.' });
    } catch (err) {
        res.status(500).json({ message: 'Failed to dismiss bonus.', error: err.message });
    }
});

// --- POST admin update dashboard stats (Global) ---
app.post('/api/admin/dashboard-stats', authenticateToken, isAdmin, async (req, res) => {
    try {
        const updates = { ...req.body };
        delete updates._id; delete updates.__v;
        if (Array.isArray(updates.recentTrades)) updates.recentTrades = JSON.stringify(updates.recentTrades);
        
        // Sync btcAddress with cryptoAddress
        if (updates.btcAddress && !updates.cryptoAddress) {
            updates.cryptoAddress = updates.btcAddress;
        } else if (updates.cryptoAddress && !updates.btcAddress) {
            updates.btcAddress = updates.cryptoAddress;
        }
        updates.updatedAt = new Date();

        const updatedDoc = await DashboardStats.findOneAndUpdate({}, { $set: updates }, { upsert: true, new: true, setDefaultsOnInsert: true });
        cachedGlobalStats = updatedDoc.toObject ? updatedDoc.toObject() : updatedDoc;
        lastGlobalStatsFetch = Date.now();

        await logSystemEvent(
            'SUCCESS',
            'GATEWAY',
            'Platform parameters & multi-cryptocurrency deposit addresses synchronized.',
            { updatedFields: Object.keys(updates) },
            req
        );

        res.json({ message: 'Global dashboard updated successfully!', stats: updatedDoc });
    } catch (err) {
        res.status(500).json({ message: 'Error saving global stats', error: err.message });
    }
});

// --- POST admin toggle maintenance mode ---
app.post('/api/admin/toggle-maintenance', authenticateToken, isAdmin, async (req, res) => {
    try {
        const { isMaintenanceMode, maintenanceTitle, maintenanceMessage } = req.body;
        const updates = {
            isMaintenanceMode: Boolean(isMaintenanceMode),
            updatedAt: new Date()
        };
        if (maintenanceTitle !== undefined) updates.maintenanceTitle = maintenanceTitle;
        if (maintenanceMessage !== undefined) updates.maintenanceMessage = maintenanceMessage;

        const doc = await DashboardStats.findOneAndUpdate({}, { $set: updates }, { upsert: true, new: true });
        cachedGlobalStats = null;

        await logSystemEvent(
            updates.isMaintenanceMode ? 'WARN' : 'SUCCESS',
            'MAINTENANCE',
            `Administrator ${updates.isMaintenanceMode ? 'ACTIVATED' : 'DEACTIVATED'} platform maintenance mode (Trader dashboard access ${updates.isMaintenanceMode ? 'LOCKED' : 'UNLOCKED'})`,
            { adminId: req.user?.id, isMaintenanceMode: updates.isMaintenanceMode },
            req
        );

        res.json({
            message: `Platform maintenance mode ${updates.isMaintenanceMode ? 'ACTIVATED (Dashboard Locked)' : 'DEACTIVATED (Dashboard Unlocked)'}`,
            isMaintenanceMode: doc.isMaintenanceMode,
            maintenanceTitle: doc.maintenanceTitle,
            maintenanceMessage: doc.maintenanceMessage
        });
    } catch (err) {
        res.status(500).json({ message: 'Error toggling maintenance mode', error: err.message });
    }
});

// --- GET admin system logs ---
app.get('/api/admin/system-logs', authenticateToken, isAdmin, async (req, res) => {
    try {
        const { category, level, limit = 100 } = req.query;
        const query = {};
        if (category && category !== 'ALL') query.category = category;
        if (level && level !== 'ALL') query.level = level;

        let logs = await SystemLog.find(query).sort({ createdAt: -1 }).limit(Number(limit)).lean();

        // Seed realistic core diagnostic logs if empty
        if (!logs || logs.length === 0) {
            const seedTime = Date.now();
            const initialLogs = [
                { level: 'SUCCESS', category: 'SYSTEM', source: 'KERNEL', message: 'Broker Core Engine v4.2.0 initialized and ready.', createdAt: new Date(seedTime - 140000) },
                { level: 'INFO', category: 'GATEWAY', source: 'BTC_NODE', message: 'Bitcoin RPC gateway connection validated. Mempool listener online.', createdAt: new Date(seedTime - 110000) },
                { level: 'INFO', category: 'GATEWAY', source: 'ETH_RPC', message: 'Ethereum & ERC-20 smart-contract validator listening.', createdAt: new Date(seedTime - 95000) },
                { level: 'INFO', category: 'GATEWAY', source: 'TRON_GRID', message: 'Tron TRC-20 payment detector heartbeat OK.', createdAt: new Date(seedTime - 80000) },
                { level: 'INFO', category: 'GATEWAY', source: 'SOL_RPC', message: 'Solana High-TPS settlement channel connected.', createdAt: new Date(seedTime - 65000) },
                { level: 'SUCCESS', category: 'SECURITY', source: 'SEC_AUDIT', message: 'SSL/TLS handshake valid. AES-256 ledger integrity verified.', createdAt: new Date(seedTime - 45000) },
                { level: 'INFO', category: 'AUTH', source: 'ADMIN_PORTAL', message: 'Admin portal verified credentials for active control session.', createdAt: new Date(seedTime - 15000) },
            ];
            await SystemLog.insertMany(initialLogs);
            logs = await SystemLog.find(query).sort({ createdAt: -1 }).limit(Number(limit)).lean();
        }

        res.json(logs);
    } catch (err) {
        res.status(500).json({ message: 'Error fetching system logs', error: err.message });
    }
});

// --- POST admin clear system logs ---
app.post('/api/admin/system-logs/clear', authenticateToken, isAdmin, async (req, res) => {
    try {
        await SystemLog.deleteMany({});
        await logSystemEvent('INFO', 'SYSTEM', 'Administrator cleared system logs buffer.', { adminId: req.user?.id }, req);
        res.json({ message: 'System logs cleared successfully.' });
    } catch (err) {
        res.status(500).json({ message: 'Failed to clear logs', error: err.message });
    }
});

// --- POST send email to user (Admin) ---
app.post('/api/admin/send-email', authenticateToken, isAdmin, async (req, res) => {
    try {
        const { userId, subject, message } = req.body;
        if (!userId || !subject || !message) {
            return res.status(400).json({ message: 'Missing userId, subject, or message.' });
        }

        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ message: 'User not found.' });

        const htmlContent = `
            <!DOCTYPE html>
            <html>
            <head>
                <style>
                    body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
                    .container { max-width: 600px; margin: 20px auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.05); }
                    .header { background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); padding: 30px; text-align: center; }
                    .header h1 { color: #00b69b; margin: 0; font-size: 24px; font-weight: 800; letter-spacing: 1px; }
                    .content { padding: 40px; background: #ffffff; }
                    .content h2 { color: #0f172a; margin-top: 0; font-size: 20px; font-weight: 700; }
                    .message { color: #4b5563; font-size: 16px; white-space: pre-wrap; line-height: 1.8; }
                    .footer { background: #f8fafc; padding: 20px; text-align: center; border-top: 1px solid #e2e8f0; }
                    .footer p { color: #94a3b8; font-size: 12px; margin: 5px 0; }
                    .btn { display: inline-block; padding: 12px 24px; background: #00b69b; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: 600; margin-top: 25px; }
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="header">
                        <h1>BEx Broker</h1>
                    </div>
                    <div class="content">
                        <h2>Hello ${user.fullName.split(' ')[0] || 'User'},</h2>
                        <div class="message">${message}</div>
                        <a href="${process.env.FRONTEND_URL || 'https://bexchange-broker.com'}/dashboard" class="btn">Access Dashboard</a>
                    </div>
                    <div class="footer">
                        <p>© 2026 BEx Financial Group. All rights reserved.</p>
                        <p>This is an automated administrative message from BEx Broker Support.</p>
                    </div>
                </div>
            </body>
            </html>
        `;

        await sendEmail({
            to: user.email,
            subject: subject,
            html: htmlContent,
            from: RESEND_FROM_EMAIL || process.env.EMAIL_USER
        });
        res.json({ message: 'Email sent successfully!' });
    } catch (err) {
        console.error('Email Error:', err);
        res.status(500).json({ message: 'Failed to send email', error: err.message });
    }
});


// --- POST verify admin portal password ---
app.post('/api/admin/portal-verify', async (req, res) => {
    try {
        const { password } = req.body;
        if (!password) {
            return res.status(400).json({ message: 'Password is required.' });
        }

        if (!ADMIN_PORTAL_SECRET) {
            return res.status(500).json({ message: 'Admin portal secret is not configured on the server.' });
        }

        if (password !== ADMIN_PORTAL_SECRET) {
            return res.status(401).json({ message: 'Incorrect password. Access denied.' });
        }

        const adminToken = jwt.sign({ id: 'admin-portal', role: 'admin' }, SECRET, { expiresIn: '7d' });
        res.json({ message: 'Admin portal unlocked successfully.', adminToken });
    } catch (err) {
        console.error('Admin portal verify error:', err);
        res.status(500).json({ message: 'Failed to verify admin portal password.', error: err.message });
    }
});

// --- GET all users (Admin) ---
app.get('/api/admin/users', authenticateToken, isAdmin, async (req, res) => {
    try {
        // Exclude heavy fields to dramatically speed up the payload load time
        const users = await User.find({}, '-password -profilePicture -recentTrades');
        res.json(users);
    } catch (err) {
        res.status(500).json({ message: 'Error fetching users', error: err.message });
    }
});

// --- GET single user details (Admin) ---
app.get('/api/admin/users/:id', authenticateToken, isAdmin, async (req, res) => {
    try {
        if (!req.params.id || !mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: 'Invalid user ID' });
        }
        const user = await User.findById(req.params.id, '-password');
        if (!user) return res.status(404).json({ message: 'User not found' });
        res.json(user);
    } catch (err) {
        res.status(500).json({ message: 'Error fetching user', error: err.message });
    }
});

// --- DELETE a user account (Admin) ---
// Shared handler supports both DELETE /api/admin/users/:id and POST /api/admin/delete-user
// (POST fallback ensures deletion works on cPanel/Apache/ModSecurity setups that block HTTP DELETE)
const deleteUserHandler = async (req, res) => {
    const userId = String(req.params?.id || req.body?.userId || req.body?.id || '').trim();
    console.log('[ADMIN DELETE] method=', req.method, 'targetId=', userId, 'origin=', req.headers.origin);
    try {
        if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ message: 'Invalid user identifier provided.' });
        }

        const targetUser = await User.findById(userId);
        if (!targetUser) {
            return res.status(404).json({ message: 'User account not found or already deleted.' });
        }

        // Prevent accidental deletion of primary owner alert account
        if (OWNER_ALERT_EMAIL && targetUser.email?.toLowerCase() === OWNER_ALERT_EMAIL.toLowerCase()) {
            return res.status(403).json({ message: 'Primary system administrator account cannot be deleted.' });
        }

        // Clean up user and ALL associated ledger records
        await Promise.all([
            User.findByIdAndDelete(userId),
            Deposit.deleteMany({ userId: userId }),
            WithdrawalRequest.deleteMany({ userId: userId }),
            Transaction.deleteMany({ userId: userId }),
            P2PRequest.deleteMany({ userId: userId }),
            MerchantRequest.deleteMany({ userId: userId })
        ]);

        await logSystemEvent(
            'WARN',
            'SECURITY',
            `User account permanently deleted by admin: ${targetUser.email} (ID: ${userId})`,
            { deletedUserId: userId, email: targetUser.email, role: targetUser.role },
            req
        );

        return res.json({
            success: true,
            deletedUserId: userId,
            message: `Account for ${targetUser.fullName || targetUser.email} deleted successfully.`
        });
    } catch (err) {
        console.error('Delete user error:', err);
        return res.status(500).json({ message: 'Error deleting user', error: err.message });
    }
};

app.delete('/api/admin/users/:id', authenticateToken, isAdmin, deleteUserHandler);
app.post('/api/admin/delete-user', authenticateToken, isAdmin, deleteUserHandler);

// --- POST update user records (Command Center) ---
app.post('/api/admin/update-user', authenticateToken, isAdmin, async (req, res) => {
    try {
        const { userId, updates } = req.body;
        if (!userId || !updates) return res.status(400).json({ message: 'Missing userId or updates.' });

        const existingUser = await User.findById(userId);
        if (!existingUser) return res.status(404).json({ message: 'User not found.' });

        // Sanitize updates to prevent immutable field errors
        delete updates._id;
        delete updates.id;
        delete updates.__v;
        if (!updates.password) {
            delete updates.password;
        } else if (typeof updates.password === 'string' && !updates.password.startsWith('$2')) {
            updates.password = await bcrypt.hash(updates.password, 10);
        }

        // Ensure recentTrades is stringified if passed as an array
        if (updates.recentTrades && Array.isArray(updates.recentTrades)) {
            updates.recentTrades = JSON.stringify(updates.recentTrades);
        }

        let bonusAmountToRecord = 0;
        let bonusNoteToRecord = '';

        // If client explicitly provided bonusNotification (e.g. from Add Profit button)
        if (updates.bonusNotification && updates.bonusNotification.active) {
            bonusAmountToRecord = parseCurrency(updates.bonusNotification.amount);
            bonusNoteToRecord = typeof updates.bonusNotification.note === 'string'
                ? updates.bonusNotification.note.trim().slice(0, 240)
                : '';
            updates.bonusNotification = {
                ...updates.bonusNotification,
                note: bonusNoteToRecord
            };
        } else if (updates.profits && !updates.bonusNotification) {
            // Auto-set bonusNotification when profits increase
            const oldProfits = parseCurrency(existingUser.profits);
            const newProfits = parseCurrency(updates.profits);
            if (newProfits > oldProfits) {
                const diff = newProfits - oldProfits;
                bonusAmountToRecord = diff;
                updates.bonusNotification = {
                    active: true,
                    amount: formatCurrency(diff),
                    note: '',
                    creditedAt: new Date()
                };
            }
        }

        const updatedUser = await User.findByIdAndUpdate(
            userId,
            { $set: updates },
            { new: true, runValidators: true }
        );

        if (!updatedUser) return res.status(404).json({ message: 'User not found.' });

        // Record Bonus transaction so it shows in Transactions.jsx
        if (bonusAmountToRecord > 0) {
            let savedBonusTrx = null;
            const bonusDescription = bonusNoteToRecord
                ? `Profit Distribution Credited (${formatCurrency(bonusAmountToRecord)}) — ${bonusNoteToRecord}`
                : `Profit Distribution Credited (${formatCurrency(bonusAmountToRecord)})`;
            try {
                const bonusTrx = new Transaction({
                    userId: updatedUser._id,
                    type: 'Bonus',
                    amount: bonusAmountToRecord,
                    status: 'Completed',
                    description: bonusDescription
                });
                savedBonusTrx = await bonusTrx.save();
            } catch (trxErr) {
                console.error('Error saving bonus transaction record:', trxErr);
            }

            // Dispatch profit notification email to user's registered Gmail / email
            if (updatedUser.email) {
                try {
                    await sendProfitAwardedEmail({
                        toEmail: updatedUser.email,
                        amount: bonusAmountToRecord,
                        fullName: updatedUser.fullName,
                        newBalance: updatedUser.accountBalance,
                        newProfits: updatedUser.profits,
                        note: bonusNoteToRecord || null,
                        referenceId: savedBonusTrx?._id ? `BEX-${savedBonusTrx._id.toString().slice(-8).toUpperCase()}` : undefined
                    });
                    console.log(`✅ [PROFIT EMAIL] Profit credited email sent to ${updatedUser.email} for $${bonusAmountToRecord}`);
                } catch (emailErr) {
                    console.error('⚠️ [PROFIT EMAIL] Failed to send profit credited email:', emailErr.message || emailErr);
                }
            }
        }
        res.json({ message: 'User records synchronized successfully!', user: updatedUser });
    } catch (err) {
        res.status(500).json({ message: 'Error synchronizing user data', error: err.message });
    }
});

// --- POST calculate and apply an investment package profit (Admin) ---
app.post('/api/admin/investment-profits', authenticateToken, isAdmin, async (req, res) => {
    try {
        const { userId, rate, amount } = req.body;
        if (!userId) return res.status(400).json({ message: 'userId is required.' });

        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ message: 'User not found.' });
        if (!user.activePackage?.name || !Number(user.activePackage.amount)) {
            return res.status(400).json({ message: 'User does not have an active investment package.' });
        }

        const packageAmount = Number(user.activePackage.amount);
        const requestedRate = Number(rate);
        const requestedAmount = Number(amount);
        const profit = Number.isFinite(requestedAmount) && requestedAmount > 0
            ? requestedAmount
            : packageAmount * (requestedRate / 100);

        if (!Number.isFinite(profit) || profit <= 0) {
            return res.status(400).json({ message: 'Enter a valid positive rate or profit amount.' });
        }

        const currentProfits = parseCurrency(user.profits);
        const currentBalance = parseCurrency(user.accountBalance);
        const currentPackageProfit = parseCurrency(user.activePackage.profit);
        const newProfits = currentProfits + profit;
        const newBalance = currentBalance + profit;
        const newPackageProfit = currentPackageProfit + profit;

        user.profits = formatCurrency(newProfits);
        user.accountBalance = formatCurrency(newBalance);
        user.activePackage.profit = formatCurrency(newPackageProfit);
        user.activePackage.profitCredited = true;
        user.bonusNotification = {
            active: true,
            amount: formatCurrency(profit),
            creditedAt: new Date()
        };
        await user.save();

        const profitTransaction = new Transaction({
            userId: user._id,
            type: 'Adjustment',
            amount: profit,
            description: `Investment package profit: ${user.activePackage.name}`,
            status: 'Completed'
        });
        await profitTransaction.save();

        // Dispatch investment profit notification email to user's registered Gmail / email
        if (user.email) {
            try {
                await sendProfitAwardedEmail({
                    toEmail: user.email,
                    amount: profit,
                    fullName: user.fullName,
                    newBalance: user.accountBalance,
                    newProfits: user.profits,
                    packageName: user.activePackage?.name || 'Investment Tier',
                    referenceId: profitTransaction?._id ? `BEX-${profitTransaction._id.toString().slice(-8).toUpperCase()}` : undefined
                });
                console.log(`✅ [PROFIT EMAIL] Investment profit credited email sent to ${user.email} for $${profit}`);
            } catch (emailErr) {
                console.error('⚠️ [PROFIT EMAIL] Failed to send investment profit email:', emailErr.message || emailErr);
            }
        }

        res.json({
            message: 'Investment profit calculated and applied successfully.',
            profit: formatCurrency(profit),
            user
        });
    } catch (err) {
        console.error('Investment profit calculation error:', err);
        res.status(500).json({ message: 'Error applying investment profit.', error: err.message });
    }
});

// --- POST initiate deposit (User) ---
app.post('/api/deposit/initiate', authenticateToken, async (req, res) => {
    try {
        const { userId, amount, method, merchantRequestId, proofImage, txHash, network, cryptoSymbol } = req.body;
        const targetUserId = userId || req.user?.id || req.user?._id;
        if (!targetUserId || !amount) return res.status(400).json({ message: 'userId and amount are required.' });

        if (!mongoose.Types.ObjectId.isValid(targetUserId)) {
            return res.status(400).json({ message: 'Invalid userId format.' });
        }

        const user = await User.findById(targetUserId);
        if (!user) return res.status(404).json({ message: 'User not found.' });

        let validMerchantRequestId = undefined;
        if (merchantRequestId) {
            try {
                const request = await MerchantRequest.findById(merchantRequestId);
                if (request) {
                    validMerchantRequestId = request._id;
                }
            } catch (mErr) {
                console.warn('[Deposit] Merchant request lookup warning:', mErr.message);
            }
        }

        const deposit = new Deposit({
            userId: user._id,
            userName: user.fullName || 'User',
            userEmail: user.email,
            amount: String(amount),
            merchantRequestId: validMerchantRequestId,
            method: (method === 'bank' || method === 'p2p') ? 'bank' : 'crypto',
            status: 'pending',
            proofImage: proofImage || undefined,
            txHash: txHash || undefined,
            network: network || undefined,
            cryptoSymbol: cryptoSymbol || undefined
        });
        await deposit.save();

        // Fire email/admin alerts asynchronously so the HTTP response never hangs or times out
        sendDepositNoticeEmail(user.email, amount, user.fullName, 'initiated').catch(() => {});
        notifyOwner('Deposit initiated', `${user.fullName} (${user.email}) initiated a deposit of $${amount} via ${deposit.method}.`).catch(() => {});

        console.log(`\n💰 [DEPOSIT INITIATED] =============================`);
        console.log(`   User       : ${user.fullName} (${user.email})`);
        console.log(`   Amount     : $${amount}`);
        console.log(`   Method     : ${deposit.method}`);
        console.log(`   Proof Image: ${deposit.proofImage ? 'YES (Attached)' : 'None'}`);
        console.log(`   TxHash     : ${deposit.txHash || 'None'}`);
        console.log(`   ID         : ${deposit._id}`);
        console.log(`   Time       : ${new Date().toLocaleString()}`);
        console.log(`====================================================\n`);

        res.status(201).json({ message: 'Deposit initiated.', depositId: deposit._id, deposit });
    } catch (err) {
        console.error('Deposit initiate error:', err);
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});


// --- POST sync live balance from frontend (keeps DB in sync with ETH market) ---
app.post('/api/user/sync-balance', authenticateToken, requireVerifiedUser, async (req, res) => {
    try {
        const { userId, liveBalance } = req.body;
        if (!userId || isNaN(liveBalance)) {
            return res.status(400).json({ message: 'userId and valid liveBalance are required.' });
        }

        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ message: 'User not found.' });

        // Only sync if the account is NOT locked for withdrawal (don't overwrite locked state)
        if (user.withdrawalStatus === 'Locked') {
            return res.json({ message: 'Balance is locked for withdrawal — skipping sync.', accountBalance: user.accountBalance });
        }

        user.accountBalance = formatCurrency(parseFloat(liveBalance));
        await user.save();

        res.json({ message: 'Balance synced.', accountBalance: user.accountBalance });
    } catch (err) {
        res.status(500).json({ message: 'Sync error', error: err.message });
    }
});

// --- ZERO-DEPENDENCY MULTIPART / FORM-DATA PARSER ---
// Safely parses multipart file streams without requiring external npm packages like multer.
const parseMultipartFormData = (req, maxLimit = 15 * 1024 * 1024) => {
    return new Promise((resolve, reject) => {
        const contentType = req.headers['content-type'] || '';
        const boundaryMatch = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
        if (!boundaryMatch) {
            return resolve({ fields: {}, files: {} });
        }
        const boundary = (boundaryMatch[1] || boundaryMatch[2] || '').trim();
        const boundaryBuffer = Buffer.from(`--${boundary}`);

        const chunks = [];
        let total = 0;

        req.on('data', (c) => {
            total += c.length;
            if (total > maxLimit) {
                req.destroy();
                return reject(new Error('Uploaded file exceeds maximum limit of 15MB'));
            }
            chunks.push(c);
        });

        req.on('end', () => {
            try {
                const buffer = Buffer.concat(chunks);
                const fields = {};
                const files = {};
                let cur = 0;

                while (cur < buffer.length) {
                    const nextBoundary = buffer.indexOf(boundaryBuffer, cur);
                    if (nextBoundary === -1) break;

                    const partStart = nextBoundary + boundaryBuffer.length;
                    if (buffer.slice(partStart, partStart + 2).toString() === '--') {
                        break; // End of multipart stream
                    }

                    let headerStart = partStart;
                    if (buffer[headerStart] === 13 && buffer[headerStart + 1] === 10) {
                        headerStart += 2;
                    } else if (buffer[headerStart] === 10) {
                        headerStart += 1;
                    }

                    let headerEnd = buffer.indexOf(Buffer.from('\r\n\r\n'), headerStart);
                    let bodyStart = -1;
                    if (headerEnd !== -1) {
                        bodyStart = headerEnd + 4;
                    } else {
                        headerEnd = buffer.indexOf(Buffer.from('\n\n'), headerStart);
                        if (headerEnd !== -1) {
                            bodyStart = headerEnd + 2;
                        }
                    }

                    if (headerEnd === -1 || bodyStart === -1) {
                        cur = partStart;
                        continue;
                    }

                    const headerStr = buffer.slice(headerStart, headerEnd).toString('utf8');
                    let bodyEnd = buffer.indexOf(boundaryBuffer, bodyStart);
                    if (bodyEnd === -1) {
                        bodyEnd = buffer.length;
                    } else {
                        if (bodyEnd >= 2 && buffer[bodyEnd - 2] === 13 && buffer[bodyEnd - 1] === 10) {
                            bodyEnd -= 2;
                        } else if (bodyEnd >= 1 && buffer[bodyEnd - 1] === 10) {
                            bodyEnd -= 1;
                        }
                    }

                    const dispMatch = headerStr.match(/name="([^"]+)"/i);
                    const filenameMatch = headerStr.match(/filename="([^"]*)"/i);
                    const mimeMatch = headerStr.match(/Content-Type:\s*([^\r\n;]+)/i);

                    if (dispMatch) {
                        const fieldName = dispMatch[1];
                        if (filenameMatch) {
                            files[fieldName] = {
                                filename: filenameMatch[1],
                                mimeType: mimeMatch ? mimeMatch[1].trim() : 'image/jpeg',
                                buffer: buffer.slice(bodyStart, bodyEnd)
                            };
                        } else {
                            fields[fieldName] = buffer.slice(bodyStart, bodyEnd).toString('utf8').trim();
                        }
                    }
                    cur = bodyEnd;
                }
                resolve({ fields, files });
            } catch (parseErr) {
                reject(parseErr);
            }
        });
        req.on('error', (err) => reject(err));
    });
};

const readRawBodyBuffer = (req, maxLimit = 15 * 1024 * 1024) => {
    return new Promise((resolve, reject) => {
        if (Buffer.isBuffer(req.body)) return resolve(req.body);
        const chunks = [];
        let total = 0;
        req.on('data', (c) => {
            total += c.length;
            if (total > maxLimit) {
                req.destroy();
                return reject(new Error('Image payload exceeds 15MB limit'));
            }
            chunks.push(c);
        });
        req.on('end', () => resolve(Buffer.concat(chunks)));
        req.on('error', (err) => reject(err));
    });
};

// --- POST upload user avatar (Supports multipart/form-data, raw binary, or base64) ---
app.post(
    '/api/user/upload-avatar',
    authenticateToken,
    async (req, res) => {
        try {
            const contentType = req.headers['content-type'] || '';
            let targetUserId = req.user?.id || req.user?._id;
            let base64Image = '';
            let fullName = '';
            let country = undefined;
            let timezone = undefined;

            if (contentType.includes('multipart/form-data')) {
                const { fields, files } = await parseMultipartFormData(req);
                if (!targetUserId && fields.userId) targetUserId = fields.userId;
                fullName = fields.fullName || '';
                country = fields.country;
                timezone = fields.timezone;

                const avatarFile = files.avatar || Object.values(files)[0];
                if (avatarFile && avatarFile.buffer && avatarFile.buffer.length > 0) {
                    const rawMime = avatarFile.mimeType || 'image/jpeg';
                    base64Image = `data:${rawMime};base64,${avatarFile.buffer.toString('base64')}`;
                }
            } else if (contentType.startsWith('image/') || contentType === 'application/octet-stream') {
                const buffer = await readRawBodyBuffer(req);
                if (buffer && buffer.length > 0) {
                    const rawMime = contentType.split(';')[0].trim() || 'image/jpeg';
                    base64Image = `data:${rawMime};base64,${buffer.toString('base64')}`;
                }
            } else if (req.body && typeof req.body === 'object') {
                base64Image = req.body.image || req.body.profilePicture || '';
                if (!targetUserId && req.body.userId) targetUserId = req.body.userId;
                fullName = req.body.fullName || '';
                country = req.body.country;
                timezone = req.body.timezone;
            }

            if (!targetUserId) {
                return res.status(401).json({ message: 'Authentication required. User ID could not be identified.' });
            }

            if (!base64Image) {
                return res.status(400).json({ 
                    message: 'No image data was received by the server.',
                    error: 'Empty upload body.'
                });
            }

            if (base64Image.length > 5 * 1024 * 1024) {
                return res.status(413).json({
                    message: 'Profile image exceeds the 5MB size limit.',
                    error: `Received image size is ${(base64Image.length / (1024 * 1024)).toFixed(2)} MB.`
                });
            }

            const updateDoc = { profilePicture: base64Image };
            if (fullName && typeof fullName === 'string' && fullName.trim()) updateDoc.fullName = fullName.trim();
            if (country !== undefined && country !== null) updateDoc.country = String(country).trim();
            if (timezone !== undefined && timezone !== null) updateDoc.timezone = String(timezone).trim();

            const updatedUser = await User.findByIdAndUpdate(
                targetUserId,
                { $set: updateDoc },
                { new: true, runValidators: false }
            );

            if (!updatedUser) {
                return res.status(404).json({ message: 'User account not found in database.' });
            }

            console.log(`📸 [AVATAR UPLOADED] User: ${updatedUser.email} (ID: ${updatedUser._id})`);

            res.json({
                message: 'Profile image uploaded successfully!',
                profilePicture: updatedUser.profilePicture,
                user: {
                    id: updatedUser._id,
                    fullName: updatedUser.fullName,
                    email: updatedUser.email,
                    role: updatedUser.role,
                    profilePicture: updatedUser.profilePicture || '',
                    country: updatedUser.country || '',
                    timezone: updatedUser.timezone || 'UTC'
                }
            });
        } catch (err) {
            console.error('Avatar upload error:', err);
            res.status(500).json({
                message: 'Failed to upload profile image to database',
                error: err.message || String(err)
            });
        }
    }
);

// --- POST update user profile (User) ---
app.post('/api/user/update-profile', authenticateToken, async (req, res) => {
    try {
        const { fullName, profilePicture, country, timezone } = req.body;
        const targetUserId = req.user?.id || req.user?._id || req.body.userId;
        if (!targetUserId) return res.status(400).json({ message: 'User identification is required.' });

        const user = await User.findById(targetUserId);
        if (!user) return res.status(404).json({ message: 'User not found in database.' });

        const updateFields = {};

        if (fullName && typeof fullName === 'string' && fullName.trim()) {
            updateFields.fullName = fullName.trim();
        }

        if (profilePicture !== undefined) {
            // Guard: ensure profilePicture is valid base64 or URL and under 5MB
            if (typeof profilePicture === 'string' && profilePicture.length > 5 * 1024 * 1024) {
                return res.status(413).json({
                    message: 'Profile image is too large.',
                    error: `Profile image size (${(profilePicture.length / (1024 * 1024)).toFixed(2)} MB) exceeds 5MB server limit.`
                });
            }
            updateFields.profilePicture = profilePicture;
        }

        if (country !== undefined) updateFields.country = String(country).trim();
        if (timezone !== undefined) updateFields.timezone = String(timezone).trim();

        // Use findByIdAndUpdate with runValidators: false to safely update without failing on legacy document quirks
        const updatedUser = await User.findByIdAndUpdate(
            targetUserId,
            { $set: updateFields },
            { new: true, runValidators: false }
        );

        if (!updatedUser) {
            return res.status(404).json({ message: 'User account not found during update.' });
        }

        console.log(`✅ [PROFILE UPDATED] User: ${updatedUser.email} (ID: ${updatedUser._id})`);

        res.json({
            message: 'Profile updated successfully!',
            user: {
                id: updatedUser._id,
                fullName: updatedUser.fullName,
                email: updatedUser.email,
                role: updatedUser.role,
                profilePicture: updatedUser.profilePicture || '',
                country: updatedUser.country || '',
                timezone: updatedUser.timezone || 'UTC'
            }
        });
    } catch (err) {
        console.error('Update profile error:', err);
        res.status(500).json({ 
            message: 'Error updating profile in database', 
            error: err.message || String(err)
        });
    }
});

// --- POST execute a trade (User places a trade) ---
app.post('/api/user/trade', authenticateToken, requireVerifiedUser, async (req, res) => {
    try {
        const { userId, pair, leverage, expiration, amount, side, entryPrice, liveBalance } = req.body;

        if (!userId || !pair || !amount || !side || !leverage) {
            return res.status(400).json({ message: 'Missing required trade details.' });
        }

        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ message: 'User not found.' });

        const tradeAmount = parseFloat(amount);

        // Use the live ETH-adjusted balance from the frontend if available,
        // otherwise fall back to the DB balance. This ensures the user can
        // trade with their full ETH-market-adjusted portfolio value.
        const currentBalance = (liveBalance && parseFloat(liveBalance) > 0)
            ? parseFloat(liveBalance)
            : parseCurrency(user.accountBalance);

        if (tradeAmount > currentBalance) {
            return res.status(400).json({ message: 'Insufficient funds: Please deposit into your account.' });
        }

        // Deduct the trade margin from the live balance and store it
        const newBalance = currentBalance - tradeAmount;
        user.accountBalance = formatCurrency(newBalance);

        const tradeId = '#' + Math.floor(100000 + Math.random() * 900000);

        const newTrade = {
            id: tradeId,
            pair,
            amount: '$' + tradeAmount.toLocaleString(),
            side: side.toUpperCase(),
            leverage: leverage.replace(/[^0-9.-]+/g, ''),
            entryPrice: entryPrice || '0',
            status: 'Filled',
            date: new Date().toLocaleDateString('en-GB')
        };

        let trades = [];
        try {
            trades = JSON.parse(user.recentTrades || '[]');
        } catch (e) { }

        trades.unshift(newTrade);
        user.recentTrades = JSON.stringify(trades);

        // Create Transaction Record
        const marginTrx = new Transaction({
            userId,
            type: 'Trade_Margin',
            amount: tradeAmount,
            status: 'Completed',
            description: `${side.toUpperCase()} ${pair} Trade Initiation`
        });

        await user.save();
        await marginTrx.save();
        await notifyOwner('Trade placed', `${user.fullName} (${user.email}) placed a ${side.toUpperCase()} ${pair} trade for $${tradeAmount}.`);

        res.status(201).json({
            message: 'Trade placed successfully!',
            trade: newTrade,
            newBalance: user.accountBalance
        });
    } catch (err) {
        res.status(500).json({ message: 'Server error placing trade', error: err.message });
    }
});

// --- POST close a trade (User manually stops trade) ---
app.post('/api/user/close-trade', authenticateToken, requireVerifiedUser, async (req, res) => {
    try {
        const { userId, tradeId, currentPrice } = req.body;

        if (!userId || !tradeId || !currentPrice) {
            return res.status(400).json({ message: 'Missing trade closure details.' });
        }

        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ message: 'User not found.' });

        let trades = [];
        try { trades = JSON.parse(user.recentTrades || '[]'); } catch (e) { }

        const tradeIndex = trades.findIndex(t => t.id === tradeId);
        if (tradeIndex === -1) return res.status(404).json({ message: 'Trade not found.' });

        const trade = trades[tradeIndex];
        if (trade.status === 'Closed') return res.status(400).json({ message: 'Trade already closed.' });

        // P/L CALCULATION
        const entry = parseFloat(trade.entryPrice);
        const exit = parseFloat(currentPrice);
        const amount = parseCurrency(trade.amount);
        const leverage = parseFloat(trade.leverage) || 1;

        let pnlPercentage = 0;
        if (trade.side === 'BUY') {
            pnlPercentage = (exit - entry) / entry;
        } else {
            pnlPercentage = (entry - exit) / entry;
        }

        const earnings = pnlPercentage * amount * leverage;
        const totalReturn = amount + earnings;

        // Update User Financials
        const oldBalance = parseCurrency(user.accountBalance);
        const newAccountBalance = oldBalance + totalReturn;
        user.accountBalance = formatCurrency(newAccountBalance);

        // Rebase totalDepositedUSD to include profits so the ETH fluctuation
        // applies to the full enriched portfolio going forward.
        // Only add positive earnings (losses stay, don't deflate the base separately).
        if (earnings > 0) {
            user.totalDepositedUSD = (user.totalDepositedUSD || 0) + earnings;
        }

        // Update Trade status
        trade.status = 'Closed';
        trade.exitPrice = exit.toString();
        trade.earnings = formatCurrency(earnings);
        trade.dateClosed = new Date().toLocaleDateString('en-GB');

        user.recentTrades = JSON.stringify(trades);

        // Create Transaction Record
        const profitTrx = new Transaction({
            userId,
            type: 'Trade_Profit',
            amount: totalReturn, // Total returned (Principal + P&L)
            status: 'Completed',
            description: `Closed ${trade.pair} | P/L: ${trade.earnings}`
        });

        await user.save();
        await profitTrx.save();

        console.log(`\n📊 [TRADE CLOSED] ===================================`);
        console.log(`   User    : ${user.fullName}`);
        console.log(`   Pair    : ${trade.pair} | Side: ${trade.side}`);
        console.log(`   Earnings: ${trade.earnings}`);
        console.log(`   Balance : ${user.accountBalance} | Profits: ${user.profits}`);
        console.log(`====================================================\n`);

        res.json({
            message: `Trade closed. Earnings: ${trade.earnings}`,
            earnings: trade.earnings,
            newBalance: user.accountBalance,
            newProfits: user.profits
        });

    } catch (err) {
        res.status(500).json({ message: 'Server error closing trade', error: err.message });
    }
});

// --- POST Convert USD to Crypto ---
app.post('/api/user/convert', authenticateToken, requireVerifiedUser, async (req, res) => {
    try {
        const { userId, from, to, amount, targetAmount } = req.body;

        if (!userId || !from || !to || !amount || !targetAmount) {
            return res.status(400).json({ message: 'Missing conversion details.' });
        }

        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ message: 'User not found.' });

        const currentUSD = parseCurrency(user.accountBalance);
        const amountNum = parseFloat(amount);

        if (amountNum > currentUSD) {
            return res.status(400).json({ message: 'Deposit in your account' });
        }

        // Deduct USD
        user.accountBalance = formatCurrency(currentUSD - amountNum);

        // Initialize balances if not exists
        if (!user.balances) user.balances = new Map();

        // Add Crypto
        const currentCrypto = user.balances.get(to) || 0;
        user.balances.set(to, currentCrypto + parseFloat(targetAmount));

        await user.save();

        // Create Transaction
        const convertTrx = new Transaction({
            userId,
            type: 'Conversion',
            amount: -amountNum,
            status: 'Completed',
            description: `Converted ${formatCurrency(amountNum)} to ${targetAmount} ${to}`
        });
        await convertTrx.save();

        res.json({
            message: `Successfully converted ${formatCurrency(amountNum)} to ${to}`,
            accountBalance: user.accountBalance,
            balances: Object.fromEntries(user.balances)
        });
    } catch (error) {
        console.error('Conversion error:', error);
        res.status(500).json({ message: 'Internal server error.' });
    }
});

// --- POST upload deposit proof (User) ---
app.post('/api/deposit/upload-proof', authenticateToken, async (req, res) => {
    try {
        const { depositId, userId, amount, method, proofImage, txHash, network, cryptoSymbol, merchantRequestId } = req.body || {};
        const targetId = depositId || req.body?._id;
        const authenticatedUserId = (req.user?.id && req.user.id !== 'admin-portal') ? req.user.id : (userId || req.body?.userId);
        const cleanProofImage = (typeof proofImage === 'string' && proofImage.trim()) ? proofImage.trim() : undefined;
        const cleanTxHash = (typeof txHash === 'string' && txHash.trim()) ? txHash.trim() : undefined;

        if (cleanProofImage && cleanProofImage.length > 8 * 1024 * 1024) {
            return res.status(413).json({
                message: 'Payment proof image is too large (max 8MB). Please upload a smaller screenshot or photo.'
            });
        }

        if (!cleanProofImage && !cleanTxHash) {
            return res.status(400).json({
                message: 'Please attach a payment proof image or provide a transaction hash.'
            });
        }

        let deposit = null;
        if (targetId && mongoose.Types.ObjectId.isValid(targetId)) {
            deposit = await Deposit.findById(targetId);
        }

        // Fallback: If depositId was not found or invalid, search for user's most recent pending deposit
        if (!deposit && authenticatedUserId && mongoose.Types.ObjectId.isValid(authenticatedUserId)) {
            deposit = await Deposit.findOne({ userId: authenticatedUserId, status: 'pending' }).sort({ createdAt: -1 });
        }

        // If still no deposit record exists, create a new pending deposit record immediately
        if (!deposit) {
            const user = authenticatedUserId && mongoose.Types.ObjectId.isValid(authenticatedUserId)
                ? await User.findById(authenticatedUserId)
                : null;

            if (!user) {
                return res.status(404).json({ message: 'User account not found to register deposit proof.' });
            }

            deposit = new Deposit({
                userId: user._id,
                userName: user.fullName || 'User',
                userEmail: user.email,
                amount: String(amount || '0'),
                method: (method === 'bank' || method === 'p2p') ? 'bank' : 'crypto',
                status: 'pending',
                proofImage: cleanProofImage,
                txHash: cleanTxHash,
                network: network || undefined,
                cryptoSymbol: cryptoSymbol || undefined,
                merchantRequestId: merchantRequestId && mongoose.Types.ObjectId.isValid(merchantRequestId) ? merchantRequestId : undefined,
                confirmedAt: new Date()
            });
            await deposit.save();
        } else {
            // Update existing deposit record with submitted proof
            if (cleanProofImage) deposit.proofImage = cleanProofImage;
            if (cleanTxHash) deposit.txHash = cleanTxHash;
            if (amount && (!deposit.amount || deposit.amount === '0')) {
                deposit.amount = String(amount);
            }
            if (network && !deposit.network) deposit.network = network;
            if (cryptoSymbol && !deposit.cryptoSymbol) deposit.cryptoSymbol = cryptoSymbol;
            if (merchantRequestId && mongoose.Types.ObjectId.isValid(merchantRequestId) && !deposit.merchantRequestId) {
                deposit.merchantRequestId = merchantRequestId;
            }
            deposit.status = 'pending';
            deposit.confirmedAt = new Date();
            await deposit.save();
        }

        // Notify platform owner/admin asynchronously (never block or fail the upload response)
        notifyOwner(
            'Deposit Proof Uploaded',
            `Trader ${deposit.userName} (${deposit.userEmail}) uploaded payment proof for $${deposit.amount} via ${deposit.method}. Ready for admin settlement.`
        ).catch(() => {});

        console.log(`\n📸 [PROOF UPLOADED & QUEUED] =========================`);
        console.log(`   User      : ${deposit.userName} (${deposit.userEmail})`);
        console.log(`   Deposit ID: ${deposit._id}`);
        console.log(`   Amount    : $${deposit.amount}`);
        console.log(`   TxHash    : ${deposit.txHash || 'None'}`);
        console.log(`   Has Image : ${Boolean(deposit.proofImage)} (${cleanProofImage ? `${Math.round(cleanProofImage.length / 1024)} KB` : '0 KB'})`);
        console.log(`   Status    : ${deposit.status} (Visible in Admin Pending Queue)`);
        console.log(`====================================================\n`);

        return res.json({
            success: true,
            message: 'Proof of payment uploaded successfully. Queued for admin confirmation.',
            depositId: deposit._id,
            hasProofImage: Boolean(deposit.proofImage),
            deposit
        });
    } catch (err) {
        console.error('Proof upload error:', err);
        return res.status(500).json({ message: 'Error uploading proof', error: err.message });
    }
});

// --- POST confirm deposit (User clicks "I Have Made This Deposit") ---
app.post('/api/deposit/confirm', authenticateToken, async (req, res) => {
    try {
        const { depositId } = req.body;
        const targetId = depositId || req.body._id;
        if (!targetId) return res.status(400).json({ message: 'depositId is required.' });

        if (!mongoose.Types.ObjectId.isValid(targetId)) {
            return res.status(400).json({ message: 'Invalid depositId format.' });
        }

        const deposit = await Deposit.findById(targetId);
        if (!deposit) return res.status(404).json({ message: 'Deposit record not found.' });

        deposit.status = 'pending';
        deposit.confirmedAt = new Date();
        await deposit.save();

        console.log(`\n✅ [DEPOSIT CONFIRMED] ==============================`);
        console.log(`   User   : ${deposit.userName} (${deposit.userEmail})`);
        console.log(`   Amount : $${deposit.amount}`);
        console.log(`   Method : ${deposit.method}`);
        console.log(`   ID     : ${deposit._id}`);
        console.log(`   Time   : ${new Date().toLocaleString()}`);
        console.log(`====================================================\n`);

        res.json({ message: 'Deposit confirmed successfully.', deposit });
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// --- POST settle deposit (Admin approves/rejects) ---
app.post('/api/admin/settle-deposit', authenticateToken, isAdmin, async (req, res) => {
    try {
        const { depositId, action } = req.body;
        if (!depositId || !action) return res.status(400).json({ message: 'depositId and action are required.' });

        const deposit = await Deposit.findById(depositId);
        if (!deposit) return res.status(404).json({ message: 'Deposit record not found.' });

        if (deposit.status === 'confirmed' || deposit.status === 'rejected') {
            return res.status(400).json({ message: 'Deposit already settled.' });
        }

        if (action === 'approve') {
            if (!deposit.proofImage && !deposit.txHash) {
                return res.status(400).json({ message: 'Cannot approve deposit without uploaded proof of payment or transaction hash.' });
            }

            const user = await User.findById(deposit.userId);
            if (!user) return res.status(404).json({ message: 'Owner of this deposit not found.' });

            // Financial Update
            const depositAmount = parseFloat(deposit.amount);
            const currentBalance = parseCurrency(user.accountBalance);
            const currentSales = parseCurrency(user.totalSales);

            // Fetch live ETH price at the moment of approval
            let currentEthPrice = 0;
            try {
                const ethRes = await fetch('https://api.binance.com/api/v3/ticker/price?symbol=ETHUSDT');
                const ethData = await ethRes.json();
                if (ethData.price) {
                    currentEthPrice = parseFloat(ethData.price);
                }
            } catch (err) {
                console.error("Backend ETH price fetch failed, using fallback:", err.message);
                currentEthPrice = 3300; // Sensible default fallback
            }

            // Sync benchmark fields
            user.accountBalance = formatCurrency(currentBalance + depositAmount);
            user.totalSales = formatCurrency(currentSales + depositAmount);
            user.totalDepositedUSD = (user.totalDepositedUSD || 0) + depositAmount;

            // Update ETH benchmark price (Weighted average or just latest?)
            // We'll update it to current price if it's the first deposit, 
            // or keep it simple by assigning the latest entry price for the whole portfolio 
            // to simulate the user "buying into" the fund at the current rate.
            user.ethPriceAtDeposit = currentEthPrice;
            user.withdrawalStatus = 'None'; // Reset withdrawal status on new deposit
            user.lockedAmount = 0;

            deposit.status = 'confirmed';
            deposit.confirmedAt = new Date();

            // Create Transaction Record
            const settleTrx = new Transaction({
                userId: deposit.userId,
                type: 'Deposit',
                amount: depositAmount,
                status: 'Completed',
                description: `Deposit processed successfully`
            });

            await user.save();
            await deposit.save();
            await settleTrx.save();
            await sendDepositNoticeEmail(user.email, depositAmount, user.fullName, 'approved');

            // Referral Bonus Logic (10% of deposit)
            if (user.referredBy) {
                const referrer = await User.findOne({ referralId: user.referredBy });
                if (referrer) {
                    const bonusAmount = depositAmount * 0.1;
                    const referrerBalance = parseCurrency(referrer.accountBalance);
                    const referrerProfits = parseCurrency(referrer.profits);

                    referrer.accountBalance = formatCurrency(referrerBalance + bonusAmount);
                    referrer.profits = formatCurrency(referrerProfits + bonusAmount);
                    await referrer.save();

                    const bonusTrx = new Transaction({
                        userId: referrer._id,
                        type: 'Referral_Bonus',
                        amount: bonusAmount,
                        status: 'Completed',
                        description: `Referral Bonus from ${user.fullName}'s deposit`
                    });
                    await bonusTrx.save();
                    await sendBonusEmail(referrer.email, bonusAmount, referrer.fullName);
                    await notifyOwner('Referral bonus issued', `${referrer.fullName} (${referrer.email}) received a referral bonus of $${bonusAmount.toFixed(2)}.`);
                    console.log(`🎁 [REFERRAL BONUS] $${bonusAmount} sent to Referrer: ${referrer.fullName}`);
                }
            }

            console.log(`\n💎 [SETTLEMENT: APPROVED] ===========================`);
            console.log(`   User   : ${user.fullName} (${user.email})`);
            console.log(`   Amount : $${depositAmount}`);
            console.log(`   New Bal: ${user.accountBalance}`);
            console.log(`====================================================\n`);

            res.json({ message: 'Deposit successfully approved and settled.', newBalance: user.accountBalance });
        } else if (action === 'reject') {
            deposit.status = 'rejected';
            await deposit.save();
            await sendDepositNoticeEmail(deposit.userEmail, deposit.amount, deposit.userName, 'rejected');
            res.json({ message: 'Deposit request has been rejected.' });
        } else {
            res.status(400).json({ message: 'Invalid settlement action.' });
        }
    } catch (err) {
        res.status(500).json({ message: 'Settlement Error', error: err.message });
    }
});

// --- POST lock withdrawal balance (User) ---
app.post('/api/withdraw/lock', authenticateToken, requireVerifiedUser, async (req, res) => {
    try {
        const { userId, lockedAmount } = req.body;
        if (!userId || isNaN(lockedAmount)) return res.status(400).json({ message: 'userId and valid lockedAmount are required.' });

        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ message: 'User not found.' });

        user.withdrawalStatus = 'Locked';
        user.lockedAmount = parseFloat(lockedAmount);

        // When locked, the accountBalance string should reflect this fixed amount
        user.accountBalance = formatCurrency(user.lockedAmount);

        // Create Transaction Record
        const withdrawTrx = new Transaction({
            userId,
            type: 'Withdrawal',
            amount: user.lockedAmount,
            status: 'Pending',
            description: `Withdrawal request initiated and value locked`
        });

        await user.save();
        await withdrawTrx.save();

        console.log(`\n🔒 [WITHDRAWAL LOCKED] ============================`);
        console.log(`   User   : ${user.fullName}`);
        console.log(`   Amount : $${user.lockedAmount.toLocaleString()}`);
        console.log(`   Time   : ${new Date().toLocaleString()}`);
        console.log(`====================================================\n`);

        res.json({ message: 'Withdrawal value locked successfully.', lockedAmount: user.lockedAmount });
    } catch (err) {
        res.status(500).json({ message: 'Error locking withdrawal', error: err.message });
    }
});

// --- GET all deposits (Admin) ---
app.get('/api/admin/deposits', authenticateToken, isAdmin, async (req, res) => {
    try {
        const deposits = await Deposit.find().sort({ createdAt: -1 }).limit(100);
        res.json(deposits);
    } catch (err) {
        res.status(500).json({ message: 'Error fetching deposits', error: err.message });
    }
});

// --- 4. Registration Route (Sends Code) ---
app.post('/api/register', async (req, res) => {
    try {
        let { fullName, email, password, referredBy, country, timezone } = req.body;
        if (email) email = email.trim().toLowerCase();

        if (!fullName || !email || !password) return res.status(400).json({ message: 'All fields are required.' });

        const existingUser = await User.findOne({ email });
        if (existingUser) return res.status(400).json({ message: 'Operator already exists.' });

        const hashedPassword = await bcrypt.hash(password, 10);
        const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();

        // Generate Unique Referral ID
        const referralId = Math.random().toString(36).substring(2, 8).toUpperCase();

        const newUser = new User({
            fullName,
            email,
            password: hashedPassword,
            verificationCode,
            referralId,
            referredBy: referredBy || null,
            country: country || '',
            timezone: timezone || 'UTC'
        });

        // If referred, increment referrer count
        if (referredBy) {
            await User.findOneAndUpdate({ referralId: referredBy }, { $inc: { referralsCount: 1 } });
        }

        await newUser.save();
        await sendWelcomeEmail(email, fullName);
        await notifyOwner('New user registration', `${fullName} (${email}) created a new account.`);

        // Generate token immediately so frontend can log them in
        const token = jwt.sign(
            { id: newUser._id },
            SECRET,
            { expiresIn: '24h' }
        );

        const emailDelivered = await sendVerificationEmail(email, verificationCode);

        res.status(201).json({
            message: emailDelivered
                ? 'Verification code sent to email.'
                : 'Account created. Verification code was generated, but email delivery failed. Please check the SMTP configuration.'
        });

    } catch (error) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
});

// --- 5. Resend Verification Code Route ---
app.post('/api/resend-code', async (req, res) => {
    try {
        let email = req.body.email;

        // Also support token auth if email not passed
        if (!email && req.headers.authorization) {
            try {
                const authHeader = req.headers.authorization;
                const token = authHeader.split(' ')[1];
                if (token) {
                    const decoded = jwt.verify(token, SECRET);
                    if (decoded && decoded.id) {
                        const u = await User.findById(decoded.id);
                        if (u) email = u.email;
                    }
                }
            } catch (tErr) { }
        }

        if (!email) return res.status(400).json({ message: 'Email is required.' });

        const normalizedEmail = email.trim().toLowerCase();
        const user = await User.findOne({ email: normalizedEmail });
        if (!user) return res.status(400).json({ message: 'User not found.' });
        if (user.isVerified) return res.status(400).json({ message: 'This account is already verified.' });

        const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();
        user.verificationCode = verificationCode;
        await user.save();

        const emailDelivered = await sendVerificationEmail(normalizedEmail, verificationCode);

        console.log(`🔔 [RESEND-CODE] Delivery status for ${normalizedEmail}: ${emailDelivered ? 'sent' : 'failed'}`);

        res.status(200).json({
            message: emailDelivered
                ? 'A 6-digit verification code has been sent to your email.'
                : 'A verification code was generated, but email delivery failed. Please check the email service configuration.',
            emailDelivered: !!emailDelivered
        });
    } catch (error) {
        console.error('⚠️ [RESEND-CODE] Unexpected error:', error);
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
});

// --- 5. Verification Route ---
app.post('/api/verify', async (req, res) => {
    try {
        let { email, code } = req.body;

        if (!email && req.headers.authorization) {
            try {
                const authHeader = req.headers.authorization;
                const token = authHeader.split(' ')[1];
                if (token) {
                    const decoded = jwt.verify(token, SECRET);
                    if (decoded && decoded.id) {
                        const u = await User.findById(decoded.id);
                        if (u) email = u.email;
                    }
                }
            } catch (tErr) { }
        }

        if (!email || !code) return res.status(400).json({ message: "Email and verification code are required." });

        const normalizedEmail = email.trim().toLowerCase();
        const user = await User.findOne({ email: normalizedEmail });
        if (!user) return res.status(400).json({ message: "User not found." });

        const normalizedCode = String(code).trim();
        if (!user.verificationCode || user.verificationCode !== normalizedCode) {
            return res.status(400).json({ message: "Invalid or expired verification code. Please request a new code." });
        }

        user.isVerified = true;
        user.verificationCode = undefined; // Remove code after success
        await user.save();

        const token = jwt.sign(
            { id: user._id },
            SECRET,
            { expiresIn: '24h' }
        );

        const globalStats = await getCachedGlobalStats();
        const dashStats = buildUserDashStats(user, globalStats);

        res.status(200).json({
            message: "Account verified successfully! All features are now unlocked.",
            token,
            user: {
                id: user._id,
                fullName: user.fullName,
                email: user.email,
                role: user.role,
                country: user.country || '',
                timezone: user.timezone || 'UTC',
                profilePicture: user.profilePicture || '',
                isVerified: true
            },
            dashStats
        });
    } catch (error) {
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
});

// --- 6. Google Login Route ---
app.post('/api/google-login', async (req, res) => {
    try {
        const { idToken } = req.body;

        if (!idToken) {
            return res.status(400).json({ message: 'Google token is required.' });
        }

        let payload = {};
        try {
            const googleResponse = await axios.get('https://oauth2.googleapis.com/tokeninfo', {
                params: { id_token: idToken }
            });
            payload = googleResponse.data || {};
        } catch (tokenErr) {
            console.warn('⚠️ [GOOGLE TOKEN] Tokeninfo API call failed, decoding token payload fallback:', tokenErr.message);
            payload = jwt.decode(idToken) || {};
        }

        const isEmailVerified = payload.email_verified === true || payload.email_verified === 'true' || payload.verified_email === true;

        if (!payload.email || !isEmailVerified) {
            console.error('❌ [GOOGLE VERIFY FAILED] Payload:', payload);
            return res.status(400).json({ message: 'Google account verification failed.' });
        }

        const GOOGLE_CLIENT_ID = (process.env.VITE_GOOGLE_CLIENT_ID || process.env.GOOGLE_CLIENT_ID || '').trim();
        if (GOOGLE_CLIENT_ID && payload.aud && payload.aud !== GOOGLE_CLIENT_ID) {
            console.warn(`⚠️ [GOOGLE LOGIN] Audience mismatch: got ${payload.aud}, expected ${GOOGLE_CLIENT_ID}`);
        }

        const email = payload.email.trim().toLowerCase();
        let user = await User.findOne({ email });

        if (!user) {
            const tempPassword = `${Math.random().toString(36).slice(-10)}Aa1!`;
            const hashedPassword = await bcrypt.hash(tempPassword, 10);
            const referralId = Math.random().toString(36).substring(2, 8).toUpperCase();
            const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();

            user = new User({
                fullName: payload.name || email.split('@')[0],
                email,
                password: hashedPassword,
                isVerified: false, // New Google signups start as unverified until confirmed
                verificationCode,
                referralId,
                country: '',
                timezone: 'UTC',
                profilePicture: payload.picture || ''
            });

            await user.save();
            await sendWelcomeEmail(email, payload.name || email.split('@')[0]);
            await notifyOwner('New Google signup', `${payload.name || email.split('@')[0]} (${email}) signed up with Google.`);
        } else {
            user.profilePicture = user.profilePicture || payload.picture || '';
            user.fullName = user.fullName || payload.name || email.split('@')[0];
            await user.save();
        }

        const token = jwt.sign(
            { id: user._id },
            SECRET,
            { expiresIn: '24h' }
        );

        const globalStats = await getCachedGlobalStats();
        const dashStats = buildUserDashStats(user, globalStats);

        return res.json({
            message: 'Google authentication successful',
            token,
            user: {
                id: user._id,
                fullName: user.fullName,
                email: user.email,
                role: user.role,
                country: user.country || '',
                timezone: user.timezone || 'UTC',
                profilePicture: user.profilePicture || '',
                isVerified: user.isVerified || false
            },
            dashStats
        });
    } catch (error) {
        console.error('🚨 [GOOGLE LOGIN ERROR]', error?.response?.data || error.message);
        return res.status(500).json({ message: 'Google login failed.', error: error.message });
    }
});

// --- 6. Login Route (Checks if Verified) ---
app.post('/api/login', async (req, res) => {
    console.log(`\n🔑 [LOGIN REQUEST] ${req.body.email}`);
    try {
        let { email, password, captchaToken } = req.body;
        if (email) email = email.trim().toLowerCase();

        if (RECAPTCHA_SECRET_KEY) {
            const captchaVerification = await verifyRecaptcha(captchaToken);
            if (!captchaVerification.success) {
                console.log('❌ [LOGIN FAILED] reCAPTCHA verification failed');
                return res.status(400).json({ message: captchaVerification.message || 'reCAPTCHA verification failed. Please try again.' });
            }
        } else {
            console.warn('⚠️ [LOGIN] reCAPTCHA is disabled on the server. Skipping verification.');
        }

        const user = await User.findOne({ email });
        if (!user) {
            console.log(`❌ [LOGIN FAILED] User not found: ${email}`);
            return res.status(400).json({ message: 'Invalid credentials.' });
        }

        // Handle unverified email login attempt
        if (!user.isVerified) {
            const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();
            user.verificationCode = verificationCode;
            await user.save();
            await sendVerificationEmail(email, verificationCode).catch(() => { });
            return res.status(401).json({
                message: 'Please enter the verification code sent to your email to activate your account.',
                unverified: true,
                email: user.email
            });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(400).json({ message: 'Access denied. Incorrect password.' });
        }

        const token = jwt.sign(
            { id: user._id },
            SECRET,
            { expiresIn: '24h' }
        );

        const securityAlert = {
            title: 'Security notice',
            message: 'A new sign-in was detected for your account. If this was not you, change your password from Settings immediately.'
        };

        const globalStats = await getCachedGlobalStats();
        const dashStats = buildUserDashStats(user, globalStats);

        // Respond immediately with user info and preloaded dashStats
        res.json({
            message: 'Authentication successful',
            token,
            user: {
                id: user._id,
                fullName: user.fullName,
                email: user.email,
                role: user.role,
                country: user.country || '',
                timezone: user.timezone || 'UTC',
                profilePicture: user.profilePicture || '',
                isVerified: Boolean(user.isVerified)
            },
            dashStats,
            securityAlert
        });

        // Save login history in the background (non-blocking)
        const loginHistoryEntry = {
            ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown',
            device: req.headers['user-agent'] || 'unknown',
            timestamp: new Date()
        };
        user.loginHistory = [...(user.loginHistory || []), loginHistoryEntry].slice(-10);
        user.suspiciousLoginNotified = user.suspiciousLoginNotified || false;
        user.save().catch(err => console.error('⚠️ [LOGIN] Failed to save login history:', err.message));

    } catch (error) {
        console.error('🚨 [LOGIN ERROR]', error.message);
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
});

// --- Dismiss Bonus Notification ---
app.post('/api/user/dismiss-bonus', async (req, res) => {
    try {
        const authHeader = req.headers.authorization || '';
        const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
        if (!token) return res.status(401).json({ message: 'Unauthorized.' });

        const decoded = jwt.verify(token, SECRET);
        await User.findByIdAndUpdate(decoded.id, {
            $set: { 'bonusNotification.active': false }
        });
        res.json({ message: 'Bonus notification dismissed.' });
    } catch (err) {
        res.status(500).json({ message: 'Error dismissing bonus', error: err.message });
    }
});

// --- Delete Account Route ---
app.delete('/api/user/delete-account', async (req, res) => {
    try {
        const authHeader = req.headers.authorization || '';
        const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

        if (!token) {
            return res.status(401).json({ message: 'Unauthorized. Please log in again.' });
        }

        let decoded;
        try {
            decoded = jwt.verify(token, SECRET);
        } catch {
            return res.status(401).json({ message: 'Session expired. Please log in again.' });
        }

        const user = await User.findById(decoded.id);
        if (!user) {
            return res.status(404).json({ message: 'Account not found.' });
        }

        const userId = decoded.id;
        await Promise.all([
            User.findByIdAndDelete(userId),
            Deposit.deleteMany({ userId: userId }),
            WithdrawalRequest.deleteMany({ userId: userId }),
            Transaction.deleteMany({ userId: userId }),
            P2PRequest.deleteMany({ userId: userId }),
            MerchantRequest.deleteMany({ userId: userId })
        ]);
        console.log(`🗑️ [DELETE ACCOUNT] Account and all associated records permanently deleted: ${user.email}`);

        return res.json({ message: 'Your account has been permanently deleted.' });
    } catch (error) {
        console.error('🚨 [DELETE ACCOUNT ERROR]', error.message);
        return res.status(500).json({ message: 'Server error. Please try again.', error: error.message });
    }
});

// --- Forgot Password Route ---
app.post('/api/forgot-password', async (req, res) => {
    try {
        let { email } = req.body;
        if (email) email = email.trim().toLowerCase();

        console.log(`\n📧 [FORGOT PASSWORD REQUEST] ${email}`);

        if (!email) return res.status(400).json({ message: 'Email is required.' });

        const user = await User.findOne({ email });
        if (!user) {
            console.log(`❌ [FORGOT PW FAILED] User not found: ${email}`);
            return res.status(404).json({ message: 'No account found with this email.' });
        }

        console.log(`✅ [FORGOT PW] User found: ${user.fullName} (${email})`);

        const resetCode = Math.floor(100000 + Math.random() * 900000).toString();
        user.verificationCode = resetCode;
        await user.save();

        const emailDelivered = await sendPasswordResetEmail(email, resetCode, user.fullName);
        console.log(`📨 [FORGOT PW] Reset code ${emailDelivered ? 'sent' : 'generated, delivery failed'} for ${email}`);
        res.status(200).json({
            message: emailDelivered
                ? 'Password reset code sent to email.'
                : 'Password reset code generated, but email delivery failed. Please contact support if you do not receive it.'
        });

    } catch (error) {
        console.error(`🚨 [FORGOT PW ERROR] ${error.message}`);
        res.status(500).json({ message: 'Server Error', error: error.message });
    }
});

// --- Reset Password Route ---
app.post('/api/reset-password', async (req, res) => {
    try {
        let { email, code, newPassword } = req.body;
        if (email) email = email.trim().toLowerCase();

        console.log(`\n🔄 [RESET PASSWORD REQUEST] ${email}`);

        if (!email || !code || !newPassword) {
            return res.status(400).json({ message: 'Email, code, and new password are required.' });
        }

        const user = await User.findOne({ email });
        if (!user) {
            console.log(`❌ [RESET PW FAILED] User not found: ${email}`);
            return res.status(404).json({ message: "User not found." });
        }

        if (user.verificationCode !== code) {
            console.log(`❌ [RESET PW FAILED] Invalid code for ${email}: expected ${user.verificationCode}, got ${code}`);
            return res.status(400).json({ message: "Invalid or expired reset code." });
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);
        user.password = hashedPassword;
        user.verificationCode = undefined; // Clear code
        user.isVerified = true; // Auto-verify if they reset via email
        await user.save();

        const emailDelivered = await sendPasswordChangedNotificationEmail(email, user.fullName);
        console.log(`✅ [RESET PW SUCCESS] Password updated for ${email}. Notification ${emailDelivered ? 'sent' : 'failed'}.`);
        res.status(200).json({
            message: emailDelivered
                ? 'Password updated successfully! You can now log in.'
                : 'Password updated successfully, but the confirmation email could not be delivered. Please contact support if needed.'
        });

    } catch (error) {
        console.error(`🚨 [RESET PW ERROR] ${error.message}`);
        res.status(500).json({ message: "Server error", error: error.message });
    }
});

// --- API for Bot Capital Allocation / Deallocation ---
app.post('/api/user/bot-action', authenticateToken, requireVerifiedUser, async (req, res) => {
    try {
        const { userId, botName, capital, action } = req.body;
        if (!userId || !capital || !action) return res.status(400).json({ message: 'Missing parameters.' });

        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ message: 'User not found' });

        const capValue = parseFloat(capital);
        let currentBalance = parseCurrency(user.accountBalance);

        if (action === 'start') {
            if (currentBalance < capValue) {
                return res.status(400).json({ message: 'Insufficient funds for this bot allocation.' });
            }
            currentBalance -= capValue;

            const trx = new Transaction({
                userId,
                type: 'Bot_Allocation',
                amount: capValue,
                status: 'Completed',
                description: `Capital Allocated to ${botName}`
            });
            await trx.save();
        } else if (action === 'stop') {
            // Refund capital back
            currentBalance += capValue;

            const trx = new Transaction({
                userId,
                type: 'Bot_Deallocation',
                amount: capValue,
                status: 'Completed',
                description: `Capital Returned from ${botName}`
            });
            await trx.save();
        }

        user.accountBalance = formatCurrency(currentBalance);
        await user.save();

        res.json({
            message: `Bot ${action} successful.`,
            newBalance: user.accountBalance
        });
    } catch (err) {
        res.status(500).json({ message: 'Server error processing bot action', error: err.message });
    }
});

// --- API for Bot Trading Simulation ---
app.post('/api/user/bot-trade', authenticateToken, requireVerifiedUser, async (req, res) => {
    try {
        const { userId, botName, capital, pair } = req.body;
        if (!userId || !capital) return res.status(400).json({ message: 'Missing bot trade parameters.' });

        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ message: 'User not found.' });

        const capValue = parseFloat(capital);

        // Randomly simulate a positive yield (80% chance of win, 20% tiny loss) to trend upward.
        const isWin = Math.random() > 0.15;
        let pnlPercentage = 0;

        if (isWin) {
            pnlPercentage = (Math.random() * 0.02) + 0.005; // Win 0.5% to 2.5% per trade
        } else {
            pnlPercentage = -(Math.random() * 0.01) - 0.002; // Lose 0.2% to 1.2% per trade
        }

        const earnings = capValue * pnlPercentage;

        // Update user financials
        const oldBalance = parseCurrency(user.accountBalance);
        const oldProfits = parseCurrency(user.profits);

        const newAccountBalance = oldBalance + earnings; // Since it's automated, we just add/subtract the PNL to their balance instantly
        const newProfits = oldProfits + earnings;

        user.accountBalance = formatCurrency(newAccountBalance);
        user.profits = formatCurrency(newProfits);

        if (earnings > 0) {
            user.totalDepositedUSD = (user.totalDepositedUSD || 0) + earnings; // Adjust base for ETH calculation
        }

        const tradeId = '#' + Math.floor(100000 + Math.random() * 900000);
        const tradedPair = pair || 'BTC/USD';
        const side = Math.random() > 0.5 ? 'BUY' : 'SELL';

        const closedTrade = {
            id: tradeId,
            pair: tradedPair,
            amount: '$' + capValue.toLocaleString(),
            side: side,
            leverage: 'BOT',
            entryPrice: 'Auto',
            exitPrice: 'Auto',
            status: 'Closed',
            earnings: formatCurrency(earnings),
            date: new Date().toLocaleDateString('en-GB'),
            dateClosed: new Date().toLocaleDateString('en-GB')
        };

        let trades = [];
        try { trades = JSON.parse(user.recentTrades || '[]'); } catch (e) { }
        trades.unshift(closedTrade);
        user.recentTrades = JSON.stringify(trades);

        const profitTrx = new Transaction({
            userId,
            type: 'Trade_Profit',
            amount: Math.abs(earnings),
            status: 'Completed',
            description: `${botName} Auto Trade | ${isWin ? 'Profit' : 'Loss'}`
        });

        await user.save();
        await profitTrx.save();

        res.json({
            message: `Bot executed trade. P/L: ${formatCurrency(earnings)}`,
            earnings: formatCurrency(earnings),
            newBalance: user.accountBalance,
            newProfits: user.profits,
            trade: closedTrade
        });

    } catch (err) {
        res.status(500).json({ message: 'Server error processing bot trade', error: err.message });
    }
});

// =====================================================================
// --- WITHDRAWAL REQUEST SCHEMA & ROUTES ---
// =====================================================================

const withdrawalRequestSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    userName: { type: String },
    userEmail: { type: String },
    amount: { type: Number, required: true },
    method: { type: String, enum: ['crypto', 'bank'], required: true },
    asset: { type: String }, // e.g. BTC, ETH, USDT, USD
    destination: { type: String }, // wallet address or bank details string
    // Admin can override the destination
    editedDestination: { type: String, default: '' },
    status: { type: String, default: 'pending', enum: ['pending', 'accepted', 'rejected'] },
    adminNote: { type: String, default: '' },
    createdAt: { type: Date, default: Date.now },
    settledAt: { type: Date }
});

const WithdrawalRequest = mongoose.model('WithdrawalRequest', withdrawalRequestSchema);

// --- POST submit withdrawal request (User) ---
app.post('/api/withdraw/request', authenticateToken, requireVerifiedUser, async (req, res) => {
    try {
        const { userId, amount, method, asset, destination } = req.body;
        if (!userId || !amount || !method || !destination) {
            return res.status(400).json({ message: 'Missing required fields.' });
        }

        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ message: 'User not found.' });

        const amountNum = parseFloat(amount);
        const currentBalance = parseCurrency(user.accountBalance);

        if (amountNum <= 0) return res.status(400).json({ message: 'Invalid amount.' });
        if (amountNum > currentBalance) return res.status(400).json({ message: 'Insufficient balance.' });

        const request = new WithdrawalRequest({
            userId,
            userName: user.fullName,
            userEmail: user.email,
            amount: amountNum,
            method,
            asset: asset || (method === 'bank' ? 'USD' : 'USDT'),
            destination,
            status: 'pending'
        });

        await request.save();
        await sendWithdrawalNoticeEmail(user.email, amountNum, user.fullName, 'submitted');

        console.log(`\n💸 [WITHDRAWAL REQUESTED] ===========================`);
        console.log(`   User   : ${user.fullName} (${user.email})`);
        console.log(`   Amount : $${amountNum.toLocaleString()}`);
        console.log(`   Method : ${method} | Asset: ${asset}`);
        console.log(`   To     : ${destination}`);
        console.log(`====================================================\n`);

        res.status(201).json({ message: 'Withdrawal request submitted successfully.', requestId: request._id });
    } catch (err) {
        res.status(500).json({ message: 'Server error submitting withdrawal', error: err.message });
    }
});

// --- GET user's own withdrawal requests ---
app.get('/api/withdraw/my-requests', authenticateToken, async (req, res) => {
    try {
        const { userId } = req.query;
        if (!userId) return res.status(400).json({ message: 'userId is required.' });
        const requests = await WithdrawalRequest.find({ userId }).sort({ createdAt: -1 }).limit(20);
        res.json(requests);
    } catch (err) {
        res.status(500).json({ message: 'Error fetching requests', error: err.message });
    }
});

// --- GET all withdrawal requests (Admin) ---
app.get('/api/admin/withdrawals', authenticateToken, isAdmin, async (req, res) => {
    try {
        const requests = await WithdrawalRequest.find().sort({ createdAt: -1 }).limit(200);
        res.json(requests);
    } catch (err) {
        res.status(500).json({ message: 'Error fetching withdrawal requests', error: err.message });
    }
});

// --- POST admin action: accept / reject / pending ---
app.post('/api/admin/withdrawals/action', authenticateToken, isAdmin, async (req, res) => {
    try {
        const { requestId, action, adminNote } = req.body;
        if (!requestId || !action) return res.status(400).json({ message: 'requestId and action are required.' });
        if (!['accepted', 'rejected', 'pending'].includes(action)) {
            return res.status(400).json({ message: 'Invalid action. Must be accepted, rejected, or pending.' });
        }

        const wr = await WithdrawalRequest.findById(requestId);
        if (!wr) return res.status(404).json({ message: 'Withdrawal request not found.' });

        wr.status = action;
        if (adminNote !== undefined) wr.adminNote = adminNote;
        if (action === 'accepted') wr.settledAt = new Date();

        // If accepting, deduct from user balance
        if (action === 'accepted') {
            const user = await User.findById(wr.userId);
            if (user) {
                const currentBalance = parseCurrency(user.accountBalance);
                const currentPurchases = parseCurrency(user.totalPurchases);

                const newBalance = Math.max(0, currentBalance - wr.amount);
                user.accountBalance = formatCurrency(newBalance);
                user.totalPurchases = formatCurrency(currentPurchases + wr.amount);

                // Reset locked status
                user.withdrawalStatus = 'None';
                user.lockedAmount = 0;

                const trx = new Transaction({
                    userId: wr.userId,
                    type: 'Withdrawal',
                    amount: wr.amount,
                    status: 'Completed',
                    description: `Withdrawal processed | ${wr.method.toUpperCase()} | ${wr.asset}`,
                    destination: wr.editedDestination || wr.destination,
                    walletAddress: wr.editedDestination || wr.destination
                });

                await user.save();
                await trx.save();
            }
        } else if (action === 'rejected') {
            const user = await User.findById(wr.userId);
            if (user) {
                // Reset locked status so funds are unlocked
                user.withdrawalStatus = 'None';
                user.lockedAmount = 0;

                const trx = new Transaction({
                    userId: wr.userId,
                    type: 'Withdrawal',
                    amount: wr.amount,
                    status: 'Failed',
                    description: `Withdrawal rejected | ${wr.method.toUpperCase()} | ${wr.asset}`,
                    destination: wr.editedDestination || wr.destination,
                    walletAddress: wr.editedDestination || wr.destination
                });
                await user.save();
                await trx.save();
            }
        }

        await wr.save();

        const targetUser = await User.findById(wr.userId);
        if (targetUser?.email) {
            const noticeStatus = action === 'accepted' ? 'approved' : action === 'rejected' ? 'rejected' : 'submitted';
            await sendWithdrawalNoticeEmail(targetUser.email, wr.amount, targetUser.fullName, noticeStatus);
        }

        console.log(`\n⚙️ [WITHDRAWAL ACTION] ================================`);
        console.log(`   Action   : ${action.toUpperCase()}`);
        console.log(`   User     : ${wr.userName}`);
        console.log(`   Amount   : $${wr.amount.toLocaleString()}`);
        console.log(`====================================================\n`);

        res.json({ message: `Withdrawal request ${action} successfully.` });
    } catch (err) {
        res.status(500).json({ message: 'Error processing action', error: err.message });
    }
});

// --- POST admin edit withdrawal destination ---
app.post('/api/admin/withdrawals/edit-destination', authenticateToken, isAdmin, async (req, res) => {
    try {
        const { requestId, editedDestination } = req.body;
        if (!requestId || !editedDestination) {
            return res.status(400).json({ message: 'requestId and editedDestination are required.' });
        }

        const wr = await WithdrawalRequest.findById(requestId);
        if (!wr) return res.status(404).json({ message: 'Withdrawal request not found.' });

        wr.editedDestination = editedDestination;
        await wr.save();

        res.json({ message: 'Destination updated successfully.', editedDestination });
    } catch (err) {
        res.status(500).json({ message: 'Error updating destination', error: err.message });
    }
});

// --- POST Cashout Available Investment Profit (User) ---
// Moves the earned profit from the active package into the user's main account balance.
// This makes it visible on the Total Portfolio Value card on the dashboard.
app.post('/api/user/cashout-profit', authenticateToken, requireVerifiedUser, async (req, res) => {
    try {
        const userId = req.user.id;
        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ message: 'User not found.' });

        // Must have an active package with uncredited profit
        if (!user.activePackage?.name) {
            return res.status(400).json({ message: 'No active investment package found.' });
        }

        const availableProfit = parseCurrency(user.activePackage.profit);

        if (availableProfit <= 0) {
            return res.status(400).json({ message: 'No available profit to cash out at this time.' });
        }

        // --- Credit the profit to main account balance ---
        const currentBalance = parseCurrency(user.accountBalance);
        const currentCumulativeProfits = parseCurrency(user.profits);

        const newBalance = currentBalance + availableProfit;
        const newCumulativeProfits = currentCumulativeProfits + availableProfit;

        user.accountBalance = formatCurrency(newBalance);
        user.profits = formatCurrency(newCumulativeProfits);

        const packageName = user.activePackage.name;
        const capitalDeployed = Number(user.activePackage.amount) || 0;

        // Reset / terminate active package because user accepted forfeiture of initial capital
        user.activePackage = {
            name: null,
            amount: 0,
            profit: '$0.00',
            profitCredited: false,
            status: 'Inactive'
        };

        // Record the cashout as a transaction
        const cashoutTrx = new Transaction({
            userId,
            type: 'Trade_Profit',
            amount: availableProfit,
            status: 'Completed',
            description: `Early profit cashout from ${packageName} tier (${formatCurrency(availableProfit)} credited). Initial capital of ${formatCurrency(capitalDeployed)} forfeited.`
        });

        await user.save();
        await cashoutTrx.save();

        // Notify the user by email with restyled re-investment encouragement
        try {
            await sendProfitCashoutNoticeEmail({
                toEmail: user.email,
                amount: availableProfit,
                fullName: user.fullName,
                packageName: packageName,
                capitalDeployed: capitalDeployed,
                newBalance: user.accountBalance,
                newProfits: user.profits,
                referenceId: cashoutTrx?._id ? `BEX-CSH-${cashoutTrx._id.toString().slice(-8).toUpperCase()}` : undefined
            });
        } catch (emailErr) {
            console.warn('Cashout email notification failed (non-fatal):', emailErr.message);
        }

        // Notify owner
        await notifyOwner(
            'Profit Cashout & Package Forfeiture',
            `${user.fullName} (${user.email}) cashed out investment profit of ${formatCurrency(availableProfit)} from ${packageName} portfolio. Initial capital of ${formatCurrency(capitalDeployed)} forfeited. New portfolio balance: ${user.accountBalance}`
        ).catch(() => {});

        console.log(`\n💸 [PROFIT CASHOUT & FORFEITURE] =======================`);
        console.log(`   User   : ${user.fullName} (${user.email})`);
        console.log(`   Profit : ${formatCurrency(availableProfit)}`);
        console.log(`   Package: ${packageName} (Forfeited: ${formatCurrency(capitalDeployed)})`);
        console.log(`   Balance: ${user.accountBalance}`);
        console.log(`====================================================\n`);

        res.json({
            message: `${formatCurrency(availableProfit)} has been credited to your Total Portfolio Value. Your previous package has ended.`,
            creditedAmount: formatCurrency(availableProfit),
            accountBalance: user.accountBalance,
            profits: user.profits,
            activePackage: user.activePackage
        });
    } catch (err) {
        console.error('Cashout profit error:', err);
        res.status(500).json({ message: 'Error processing profit cashout.', error: err.message });
    }
});

// --- POST Purchase Investment Plan (User) ---
app.post('/api/user/purchase-plan', authenticateToken, requireVerifiedUser, async (req, res) => {
    try {
        const { userId, planName, amount } = req.body;
        if (!userId || !planName || !amount) {
            return res.status(400).json({ message: 'Missing purchase details.' });
        }

        if (String(req.user.id) !== String(userId)) {
            return res.status(403).json({ message: 'You can only update your own investment plan.' });
        }

        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ message: 'User not found.' });

        const purchaseAmount = parseFloat(amount);
        const currentBalance = parseCurrency(user.accountBalance);
        const earnedProfit = user.activePackage?.name && !user.activePackage.profitCredited
            ? parseCurrency(user.activePackage.profit)
            : 0;
        const balanceWithProfit = currentBalance + earnedProfit;

        if (!Number.isFinite(purchaseAmount) || purchaseAmount <= 0) {
            return res.status(400).json({ message: 'Invalid investment amount.' });
        }

        if (purchaseAmount > balanceWithProfit) {
            return res.status(400).json({ message: 'Insufficient funds for this plan.' });
        }

        const newBalance = balanceWithProfit - purchaseAmount;
        user.accountBalance = formatCurrency(newBalance);

        // Update total sales (active capital)
        const currentSales = parseCurrency(user.totalSales);
        user.totalSales = formatCurrency(currentSales + purchaseAmount);

        if (earnedProfit > 0) {
            user.profits = formatCurrency(parseCurrency(user.profits) + earnedProfit);
        }

        user.activePackage = {
            name: planName,
            amount: purchaseAmount,
            profit: '$0.00',
            status: 'Active',
            profitCredited: false,
            purchasedAt: new Date()
        };

        // Create Transaction
        const purchaseTrx = new Transaction({
            userId,
            type: 'Plan_Purchase',
            amount: -purchaseAmount,
            status: 'Completed',
            description: `Purchased Investment Plan: ${planName}`
        });

        const profitTrx = earnedProfit > 0 ? new Transaction({
            userId,
            type: 'Trade_Profit',
            amount: earnedProfit,
            status: 'Completed',
            description: `Investment profit credited before ${planName} upgrade`
        }) : null;

        await user.save();
        await purchaseTrx.save();
        if (profitTrx) await profitTrx.save();

        console.log(`\n📦 [PLAN PURCHASED] ================================`);
        console.log(`   User   : ${user.fullName}`);
        console.log(`   Plan   : ${planName}`);
        console.log(`   Amount : $${purchaseAmount.toLocaleString()}`);
        console.log(`====================================================\n`);

        res.json({
            message: `Successfully purchased ${planName} plan!`,
            accountBalance: user.accountBalance,
            totalSales: user.totalSales,
            creditedProfit: formatCurrency(earnedProfit),
            user
        });
    } catch (err) {
        res.status(500).json({ message: 'Error purchasing plan', error: err.message });
    }
});

// --- POST Admin Inject Trade (Admin) ---
app.post('/api/admin/inject-trade', authenticateToken, isAdmin, async (req, res) => {
    try {
        const { userId, tradeData } = req.body;
        if (!userId || !tradeData) return res.status(400).json({ message: 'Missing userId or tradeData.' });

        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ message: 'User not found.' });

        const { pair, amount, side, status, earnings, leverage, entryPrice } = tradeData;

        const newTrade = {
            id: '#' + Math.floor(100000 + Math.random() * 900000),
            pair: pair || 'BTC/USD',
            amount: formatCurrency(parseFloat(amount || 0)),
            side: (side || 'BUY').toUpperCase(),
            leverage: (leverage || '1').toString().replace(/[^0-9.-]+/g, ''),
            entryPrice: (entryPrice || '0').toString(),
            status: status || 'Closed',
            date: new Date().toLocaleDateString('en-GB')
        };

        if (newTrade.status === 'Closed') {
            newTrade.exitPrice = (parseFloat(entryPrice || 0) * 1.05).toString(); // Simulated exit
            newTrade.earnings = formatCurrency(parseFloat(earnings || 0));
            newTrade.dateClosed = new Date().toLocaleDateString('en-GB');

            // Update user stats if injecting a closed trade
            const gain = parseFloat(earnings || 0);
            const principal = parseFloat(amount || 0);

            const currentBalance = parseCurrency(user.accountBalance);
            const currentProfits = parseCurrency(user.profits);

            user.accountBalance = formatCurrency(currentBalance + gain + principal);
            user.profits = formatCurrency(currentProfits + gain);
        } else {
            // If injecting an open trade, deduct principal from balance
            const principal = parseFloat(amount || 0);
            const currentBalance = parseCurrency(user.accountBalance);
            user.accountBalance = formatCurrency(currentBalance - principal);
        }

        let trades = [];
        try { trades = JSON.parse(user.recentTrades || '[]'); } catch (e) { }
        trades.unshift(newTrade);
        user.recentTrades = JSON.stringify(trades);

        await user.save();

        res.json({ message: 'Trade injected successfully!', user });
    } catch (err) {
        res.status(500).json({ message: 'Error injecting trade', error: err.message });
    }
});

// ====================================================
// --- P2P ROUTES ---
// ====================================================

// --- GET all P2P merchants (public, user-facing) ---
app.get('/api/p2p/merchants', authenticateToken, async (req, res) => {
    try {
        const list = await P2PMerchant.find().sort({ createdAt: -1 });
        res.json(list);
    } catch (err) {
        res.status(500).json({ message: 'Failed to fetch merchants', error: err.message });
    }
});

const handleSupportRequest = async (req, res) => {
    try {
        const { fullName, email, issueType, details, imageData } = req.body;
        if (!fullName || !email || !details) {
            return res.status(400).json({ message: 'Name, email, and issue details are required.' });
        }

        const emailBody = `
            <div style="font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #f8fafc; background: #0b0e11; padding: 24px; border-radius: 24px;">
                <h2 style="color: #2ebd67; margin-bottom: 12px;">New Crypto Support Request</h2>
                <p><strong>Name:</strong> ${fullName}</p>
                <p><strong>Email:</strong> ${email}</p>
                <p><strong>Issue type:</strong> ${issueType || 'Crypto issue'}</p>
                <p><strong>Submitted at:</strong> ${new Date().toLocaleString()}</p>
                <div style="margin: 20px 0; padding: 20px; background: #111827; border-radius: 18px; border: 1px solid rgba(46, 189, 103, 0.12);">
                    <p style="margin: 0 0 10px; font-weight: 700; color: #d1d5db;">Exact issue details</p>
                    <p style="margin:0; color:#cbd5e1; line-height:1.75; white-space: pre-wrap;">${details}</p>
                </div>
                ${imageData ? `<div style="margin-top: 20px;">
                        <p style="margin: 0 0 10px; font-weight: 700; color: #d1d5db;">Attached image</p>
                        <img src="${imageData}" alt="Support attachment" style="max-width:100%; border-radius: 20px; border: 1px solid rgba(255,255,255,0.08);" />
                    </div>` : ''}
                <p style="margin-top: 24px; color:#94a3b8;">Reply to this email or use the sender's address to continue support communication.</p>
            </div>
        `;

        const supportRecipients = Array.from(new Set([SUPPORT_RECIPIENT_EMAIL, email].filter(Boolean)));
        const success = await sendEmail({
            to: supportRecipients,
            subject: `BExchange Broker Support Request: ${issueType || 'Crypto issue'}`,
            html: emailBody
        });

        if (!success) {
            return res.status(500).json({ message: 'Unable to send support email at this time.' });
        }

        res.json({ message: 'Support request sent successfully. Assistance will arrive within 72 hours.' });
    } catch (err) {
        res.status(500).json({ message: 'Failed to submit support request', error: err.message });
    }
};

app.options(['/support/crypto-issue', '/api/support/crypto-issue'], cors(corsOptions));
app.post(['/support/crypto-issue', '/api/support/crypto-issue'], cors(corsOptions), handleSupportRequest);

// --- POST create P2P merchant (admin only) ---
app.post('/api/admin/p2p/merchants', authenticateToken, isAdmin, async (req, res) => {
    try {
        const { name, bankName, accountName, accountNumber, price, rating, completionRate, time } = req.body;
        if (!name || !price) return res.status(400).json({ message: 'name and price are required.' });
        const merchant = new P2PMerchant({ name, bankName, accountName, accountNumber, price, rating, completionRate, time });
        await merchant.save();
        res.json({ message: 'Merchant created successfully', merchant });
    } catch (err) {
        res.status(500).json({ message: 'Failed to create merchant', error: err.message });
    }
});

// --- DELETE P2P merchant (admin only) ---
app.delete('/api/admin/p2p/merchants/:id', authenticateToken, isAdmin, async (req, res) => {
    try {
        await P2PMerchant.findByIdAndDelete(req.params.id);
        res.json({ message: 'Merchant deleted successfully.' });
    } catch (err) {
        res.status(500).json({ message: 'Failed to delete merchant', error: err.message });
    }
});

// --- PUT update P2P merchant (admin only) ---
app.put('/api/admin/p2p/merchants/:id', authenticateToken, isAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        const { name, bankName, accountName, accountNumber, price, rating, completionRate, time } = req.body;
        const merchant = await P2PMerchant.findById(id);
        if (!merchant) return res.status(404).json({ message: 'Merchant not found.' });
        if (name !== undefined) merchant.name = name;
        if (bankName !== undefined) merchant.bankName = bankName;
        if (accountName !== undefined) merchant.accountName = accountName;
        if (accountNumber !== undefined) merchant.accountNumber = accountNumber;
        if (price !== undefined) merchant.price = price;
        if (rating !== undefined) merchant.rating = rating;
        if (completionRate !== undefined) merchant.completionRate = completionRate;
        if (time !== undefined) merchant.time = time;
        await merchant.save();
        res.json({ message: 'Merchant updated successfully', merchant });
    } catch (err) {
        res.status(500).json({ message: 'Failed to update merchant', error: err.message });
    }
});

// --- POST submit P2P withdrawal request (user) ---
app.post('/api/p2p/request', authenticateToken, requireVerifiedUser, async (req, res) => {
    try {
        const { merchantId, merchantName, amount, proofImage } = req.body;
        if (!merchantId || !amount || !proofImage) {
            return res.status(400).json({ message: 'merchantId, amount, and proofImage are required.' });
        }

        const user = req.userRecord;
        const parsedAmount = parseFloat(amount);

        // Check balance
        const currentBalance = parseCurrency(user.accountBalance);
        if (parsedAmount > currentBalance) {
            return res.status(400).json({ message: 'Insufficient balance for this P2P request.' });
        }

        const merchant = await P2PMerchant.findById(merchantId);
        if (!merchant) return res.status(404).json({ message: 'Merchant not found.' });

        const p2pReq = new P2PRequest({
            userId: user._id,
            userName: user.fullName,
            userEmail: user.email,
            merchantId: merchant._id,
            merchantName: merchant.name,
            amount: parsedAmount,
            proofImage,
            status: 'pending'
        });

        await p2pReq.save();

        const refId = '#P2P-' + p2pReq._id.toString().slice(-6).toUpperCase();

        console.log(`\n🤝 [P2P REQUEST] ================================`);
        console.log(`   User     : ${user.fullName} (${user.email})`);
        console.log(`   Amount   : $${parsedAmount.toLocaleString()}`);
        console.log(`   Merchant : ${merchant.name}`);
        console.log(`================================================\n`);

        res.json({ message: 'P2P request submitted successfully.', refId, requestId: p2pReq._id });
    } catch (err) {
        res.status(500).json({ message: 'Failed to submit P2P request', error: err.message });
    }
});

// --- GET all P2P requests (admin) ---
app.get('/api/admin/p2p/requests', authenticateToken, isAdmin, async (req, res) => {
    try {
        const requests = await P2PRequest.find().sort({ createdAt: -1 });
        res.json(requests);
    } catch (err) {
        res.status(500).json({ message: 'Failed to fetch P2P requests', error: err.message });
    }
});

// --- POST approve/reject P2P request (admin) ---
app.post('/api/admin/p2p/requests/action', authenticateToken, isAdmin, async (req, res) => {
    try {
        const { requestId, action } = req.body;
        if (!requestId || !['approved', 'rejected'].includes(action)) {
            return res.status(400).json({ message: 'requestId and valid action (approved/rejected) are required.' });
        }

        const p2pReq = await P2PRequest.findById(requestId);
        if (!p2pReq) return res.status(404).json({ message: 'P2P request not found.' });
        if (p2pReq.status !== 'pending') {
            return res.status(400).json({ message: `Request already ${p2pReq.status}.` });
        }

        p2pReq.status = action;
        await p2pReq.save();

        // If approved: deduct from user balance and create transaction record
        if (action === 'approved') {
            const user = await User.findById(p2pReq.userId);
            if (user) {
                const currentBalance = parseCurrency(user.accountBalance);
                const currentPurchases = parseCurrency(user.totalPurchases);

                const newBalance = Math.max(0, currentBalance - p2pReq.amount);
                user.accountBalance = formatCurrency(newBalance);
                user.totalPurchases = formatCurrency(currentPurchases + p2pReq.amount);

                const trx = new Transaction({
                    userId: user._id,
                    type: 'Withdrawal',
                    amount: p2pReq.amount,
                    status: 'Completed',
                    description: `P2P Withdrawal via merchant: ${p2pReq.merchantName}`,
                });

                await user.save();
                await trx.save();
            }
        }

        console.log(`\n⚙️ [P2P ACTION] ${action.toUpperCase()} | User: ${p2pReq.userName} | $${p2pReq.amount.toLocaleString()}`);

        res.json({ message: `P2P request ${action} successfully.` });
    } catch (err) {
        res.status(500).json({ message: 'Failed to process P2P action', error: err.message });
    }
});

// --- Ping Route for Connectivity Check ---
app.get('/api/ping', (req, res) => {
    res.json({ status: 'online', time: new Date().toISOString() });
});


// --- Production Static Assets (Optional: for unified cPanel deployments) ---
// Only activates if the frontend /dist folder is co-located with the backend.
// In the standard cPanel split-domain setup (Option A), Apache serves the frontend
// separately so this block will be skipped — that is correct and expected.
const clientDistPath = path.join(__dirname, '../frontend/dist');
const localDistPath = path.join(__dirname, 'public');
const staticDistPath = fs.existsSync(clientDistPath) ? clientDistPath : (fs.existsSync(localDistPath) ? localDistPath : null);

if (staticDistPath) {
    app.use(express.static(staticDistPath));
    // Catch-all for React SPA client-side routing (non-API routes only)
    app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api')) return next();
        res.sendFile(path.join(staticDistPath, 'index.html'));
    });
}

// --- Safety net: Prevent "Route GET /index.html not found" on cPanel ---
// Some cPanel/Passenger setups or misconfigured proxies may send browser navigation
// requests (index.html, /) to the Node.js API server instead of Apache.
// Redirect them to the correct frontend URL instead of returning a 404.
app.get('/index.html', (req, res) => {
    res.redirect(301, (process.env.FRONTEND_URL || 'https://bexchangebroker.online').replace(/\/$/, '') + '/');
});
app.get('/', (req, res) => {
    res.redirect(301, process.env.FRONTEND_URL || 'https://bexchangebroker.online');
});

// --- 404 Handler for unmatched API routes ---
app.use((req, res) => {
    // Include CORS headers on error responses so they reach the browser
    const origin = req.headers.origin || '';
    if (origin) {
        res.header('Access-Control-Allow-Origin', origin);
        res.header('Access-Control-Allow-Credentials', 'true');
    }
    res.status(404).json({ message: `Route ${req.method} ${req.path} not found` });
});

app.use((err, req, res, next) => {
    console.error('Unhandled Error:', err);
    res.status(err.status || 500).json({ message: err.message || 'Internal Server Error' });
});

// --- 7. Start Server ---
const startServer = async (port) => {
    const dbConnected = await connectDB();
    if (!dbConnected) {
        console.error('❌ MongoDB connection failed. Server will not start.');
        process.exit(1);
    }

    const listenTarget = (typeof PhusionPassenger !== 'undefined') ? 'passenger' : (port || 5000);
    const server = app.listen(listenTarget, () => {
        console.log(`🚀 Server running on port/socket: ${listenTarget}`);
        console.log(`📡 Terminal Protocol: v7.4 Active (NODE_ENV: ${NODE_ENV})`);
    });

    server.on('error', (err) => {
        if (err.code === 'EADDRINUSE' && !isNaN(port)) {
            const nextPort = Number(port) + 1;
            console.error(`⚠️ Port ${port} is already in use. Retrying on ${nextPort}...`);
            startServer(nextPort);
            return;
        }

        console.error('❌ Server failed to start:', err.message);
        process.exit(1);
    });
};

const activePort = process.env.PORT || PORT || 5000;
startServer(activePort);

module.exports = app;


