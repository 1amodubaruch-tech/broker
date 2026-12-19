const dotenv = require('dotenv');
const path = require('path');
const { Resend } = require('resend');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const normalizeEnv = (value = '') => {
    return value.toString().trim().replace(/^['"]|['"]$/g, '').trim();
};

const RESEND_API_KEY = normalizeEnv(process.env.RESEND_API_KEY);
const RESEND_FROM_EMAIL = normalizeEnv(process.env.RESEND_FROM_EMAIL || process.env.EMAIL_USER);
const OWNER_ALERT_EMAIL = normalizeEnv(process.env.OWNER_ALERT_EMAIL);
const resend = RESEND_API_KEY ? new Resend(RESEND_API_KEY) : null;

if (!RESEND_API_KEY) {
    console.warn('⚠️ [RESEND] RESEND_API_KEY is not configured. Resend email sending is disabled.');
}
if (!RESEND_FROM_EMAIL) {
    console.warn('⚠️ [RESEND] RESEND_FROM_EMAIL is not configured. Set a verified sender email in Resend or EMAIL_USER.');
}
if (!RESEND_API_KEY && !(process.env.EMAIL_USER && process.env.EMAIL_PASS)) {
    console.warn('⚠️ [EMAIL SERVICE] No Resend API key and no SMTP credentials are available. Email delivery will not work.');
} else if (!RESEND_API_KEY && process.env.EMAIL_USER && process.env.EMAIL_PASS) {
    console.log('ℹ️ [EMAIL SERVICE] Resend disabled; SMTP fallback is available with EMAIL_USER and EMAIL_PASS.');
}

const normalizeFromAddress = (from) => {
    if (!from) return from;
    return from.toString().trim().replace(/^"+|"+$/g, '').trim();
};

const createEmailHtml = ({ title, intro, bodyHtml, footerText, preheader }) => {
    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
  <style>
    body { margin: 0; padding: 0; background: #0b0e11; color: #e2e8f0; font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
    .wrapper { width: 100%; background: #0b0e11; padding: 24px 16px; }
    .container { max-width: 680px; margin: 0 auto; background: #11151b; border: 1px solid rgba(255, 255, 255, 0.07); border-radius: 28px; overflow: hidden; }
    .header { padding: 28px 32px 0; display: flex; align-items: center; gap: 14px; }
    .brand-mark { width: 48px; height: 48px; border-radius: 16px; background: #15212b; display: flex; align-items: center; justify-content: center; color: #2ebd67; font-size: 22px; font-weight: 800; }
    .brand-title { margin: 0; font-size: 15px; letter-spacing: 1px; color: #94a3b8; text-transform: uppercase; }
    .title { margin: 10px 0 0; font-size: 28px; line-height: 1.1; color: #ffffff; }
    .intro { padding: 0 32px 24px; color: #cbd5e1; font-size: 15px; line-height: 1.8; }
    .body-card { margin: 0 32px 24px; background: #0f1720; border: 1px solid rgba(46, 189, 103, 0.14); border-radius: 22px; padding: 24px; }
    .body-card h2 { margin: 0 0 12px; color: #ffffff; font-size: 18px; }
    .body-copy { margin: 0; color: #cbd5e1; font-size: 15px; line-height: 1.75; }
    .code-box { display: inline-flex; width: 100%; justify-content: center; background: #111b22; border: 1px solid rgba(46, 189, 103, 0.16); border-radius: 18px; padding: 18px 0; margin: 14px 0; font-size: 34px; letter-spacing: 14px; font-weight: 800; color: #2ebd67; }
    .status-pill { display: inline-flex; align-items: center; gap: 8px; padding: 10px 14px; border-radius: 999px; font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px; }
    .status-approved { background: rgba(46, 189, 103, 0.12); color: #2ebd67; border: 1px solid rgba(46, 189, 103, 0.2); }
    .status-pending { background: rgba(249, 115, 22, 0.12); color: #f97316; border: 1px solid rgba(249, 115, 22, 0.2); }
    .status-rejected { background: rgba(248, 113, 113, 0.12); color: #f87171; border: 1px solid rgba(248, 113, 113, 0.2); }
    .section-label { margin: 0 0 6px; font-size: 13px; color: #94a3b8; text-transform: uppercase; letter-spacing: 1px; }
    .transaction-row { display: grid; grid-template-columns: 1fr auto; gap: 14px; margin-top: 16px; }
    .transaction-field { color: #cbd5e1; }
    .transaction-value { color: #ffffff; font-weight: 700; text-align: right; }
    .footer { padding: 24px 32px 32px; color: #94a3b8; font-size: 13px; line-height: 1.8; }
    .footer strong { color: #cbd5e1; }
    .button { display: inline-block; margin-top: 20px; text-decoration: none; background: #2ebd67; color: #0b0e11; padding: 14px 24px; border-radius: 14px; font-weight: 700; }
    .preheader { display:none; font-size:1px; line-height:1px; max-height:0; max-width:0; opacity:0; overflow:hidden; }
    @media (max-width: 600px) {
      .header, .intro, .body-card, .footer { padding-left: 20px; padding-right: 20px; }
      .title { font-size: 24px; }
      .code-box { font-size: 28px; letter-spacing: 10px; }
    }
  </style>
</head>
<body>
  <span class="preheader">${preheader || title}</span>
  <div class="wrapper">
    <div class="container">
      <div class="header">
        <div class="brand-mark">B</div>
        <div>
          <p class="brand-title">BEX Broker</p>
          <h1 class="title">${title}</h1>
        </div>
      </div>
      <div class="intro">${intro}</div>
      <div class="body-card">${bodyHtml}</div>
      <div class="footer">${footerText || 'If you need help, reply to this email or contact support through your BEX Broker dashboard.'}</div>
    </div>
  </div>
</body>
</html>`;
};

const sendEmail = async ({ to, subject, html, from = RESEND_FROM_EMAIL }) => {
    const recipients = Array.isArray(to) ? to : [to];
    if (!recipients.length) return false;
    from = normalizeFromAddress(from);

    if (resend && from) {
        try {
            const response = await resend.emails.send({
                from,
                to: recipients,
                subject,
                html,
                text: html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
            });
            console.log(`✅ [RESEND] Email queued to ${recipients.join(', ')}. Resend ID: ${response.id || 'unknown'}`);
            return true;
        } catch (err) {
            const details = err?.response?.data || err?.message || JSON.stringify(err);
            console.error('⚠️ [RESEND] Email send failed:', details);
            if (err?.response?.status) {
                console.error(`   status: ${err.response.status}`);
            }
        }
    } else if (resend && !from) {
        console.error('⚠️ [RESEND] Cannot send email via Resend because sender email is missing. Set RESEND_FROM_EMAIL or EMAIL_USER.');
    }

    if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
        try {
            const nodemailer = require('nodemailer');
            const transporter = nodemailer.createTransport({
                service: 'gmail',
                auth: {
                    user: process.env.EMAIL_USER,
                    pass: process.env.EMAIL_PASS
                }
            });
            await transporter.sendMail({
                from: `"BEX Broker" <${process.env.EMAIL_USER}>`,
                to: recipients.join(', '),
                subject,
                html
            });
            console.log(`✅ [SMTP FALLBACK] Email sent to ${recipients.join(', ')}`);
            return true;
        } catch (err) {
            console.error('⚠️ [SMTP FALLBACK] Email send failed:', err.message || err);
        }
    }

    console.warn('⚠️ [EMAIL SERVICE] No email provider configured or all providers failed.');
    return false;
};

const sendVerificationEmail = async (toEmail, verificationCode) => {
    const bodyHtml = `
        <div>
            <p class="section-label">Verification code</p>
            <p class="body-copy">Use the unique code below to confirm your BEX Broker account and unlock full access.</p>
            <div class="code-box">${verificationCode}</div>
            <p class="body-copy">This code is valid for the next 10 minutes. Do not share it with anyone.</p>
        </div>
    `;

    return sendEmail({
        to: toEmail,
        subject: 'Your verification code from BEX Broker',
        html: createEmailHtml({
            title: 'Verify your email address',
            intro: 'Welcome to BEX Broker. To complete your sign up, enter the verification code below in the app.',
            bodyHtml,
            footerText: 'If you did not request this verification code, ignore this email or contact support immediately.',
            preheader: 'Your BEX Broker verification code is inside.'
        })
    });
};

const sendPasswordResetEmail = async (toEmail, resetCode, fullName = 'Trader') => {
    const bodyHtml = `
        <div>
            <p class="section-label">Password reset request</p>
            <p class="body-copy">We received a request to reset your BEX Broker password. Use the code below to continue.</p>
            <div class="code-box">${resetCode}</div>
            <p class="body-copy">This code will expire in 10 minutes. If you did not request a reset, ignore this email or contact support immediately.</p>
        </div>
    `;

    return sendEmail({
        to: toEmail,
        subject: 'Reset your BEX Broker password',
        html: createEmailHtml({
            title: 'Password Reset Code',
            intro: `Hi ${fullName}, please enter the code below to reset your password.`,
            bodyHtml,
            footerText: 'If you did not request this reset, do not share this code with anyone.',
            preheader: 'Your BEX Broker password reset code is inside.'
        })
    });
};

const sendPasswordChangedNotificationEmail = async (toEmail, fullName = 'Trader') => {
    const bodyHtml = `
        <div>
            <p class="section-label">Security notification</p>
            <p class="body-copy">Your password was changed successfully.</p>
            <div class="transaction-row">
                <div class="transaction-field">Updated at</div>
                <div class="transaction-value">${new Date().toLocaleString()}</div>
            </div>
            <p class="body-copy" style="margin-top:18px;">If you did not authorize this change, contact support immediately and reset your password again.</p>
        </div>
    `;

    return sendEmail({
        to: toEmail,
        subject: 'Your BEX Broker password was changed',
        html: createEmailHtml({
            title: 'Password Changed',
            intro: `Hi ${fullName}, your BEX Broker password was updated successfully.`,
            bodyHtml,
            footerText: 'If this was not you, please contact support right away.',
            preheader: 'Your password has been changed.'
        })
    });
};

const sendWelcomeEmail = async (toEmail, fullName) => sendEmail({
    to: toEmail,
    subject: 'Welcome to BEX Broker',
    html: `
        <div style="font-family: sans-serif; padding: 20px; background: #0b0e11; color: #ffffff; border-radius: 10px;">
            <h2 style="color: #2ebd67;">Welcome to BEX Broker</h2>
            <p>Hi ${fullName || 'Trader'},</p>
            <p>Your BEX Broker account has been created successfully.</p>
            <p>Please verify your email from the dashboard Settings panel to unlock deposits, withdrawals, trading and other financial actions.</p>
            <p>Thanks for joining the BEX Broker network.</p>
        </div>
    `
});

const sendBonusEmail = async (toEmail, bonusAmount, referrerName) => sendEmail({
    to: toEmail,
    subject: 'Referral Bonus Received',
    html: `
        <div style="font-family: sans-serif; padding: 20px; background: #0b0e11; color: #ffffff; border-radius: 10px;">
            <h2 style="color: #2ebd67;">Referral Bonus Alert</h2>
            <p>Hello ${referrerName || 'Trader'},</p>
            <p>You have received a referral bonus of $${Number(bonusAmount).toFixed(2)} from your referred user activity.</p>
            <p>Your bonus has been added to your account balance.</p>
        </div>
    `
});

const sendDepositNoticeEmail = async (toEmail, amount, fullName, status = 'initiated') => {
    const statusKey = status === 'approved' ? 'approved' : status === 'rejected' ? 'rejected' : 'pending';
    const statusLabel = status === 'approved' ? 'Approved' : status === 'rejected' ? 'Rejected' : 'Received';
    const statusClass = statusKey === 'approved' ? 'status-approved' : statusKey === 'rejected' ? 'status-rejected' : 'status-pending';

    const bodyHtml = `
        <div>
            <p class="section-label">Deposit update</p>
            <div class="status-pill ${statusClass}">${statusLabel}</div>
            <div class="transaction-row">
                <div class="transaction-field">Account holder</div>
                <div class="transaction-value">${fullName || 'Trader'}</div>
            </div>
            <div class="transaction-row">
                <div class="transaction-field">Amount</div>
                <div class="transaction-value">$${Number(amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
            </div>
            <div class="transaction-row">
                <div class="transaction-field">Status</div>
                <div class="transaction-value">${statusLabel}</div>
            </div>
            <p class="body-copy" style="margin-top:18px;">Your deposit has been ${status === 'approved' ? 'approved and credited to your account.' : status === 'rejected' ? 'reviewed and rejected. Please contact support for details.' : 'received and is currently under review.'}</p>
        </div>
    `;

    return sendEmail({
        to: toEmail,
        subject: `BEX Broker Deposit ${statusLabel}`,
        html: createEmailHtml({
            title: 'Deposit Notification',
            intro: 'Your deposit status has been updated. See the details below for the latest information on your transaction.',
            bodyHtml,
            footerText: 'If you did not initiate this deposit, contact BEX Broker support immediately.',
            preheader: `Deposit ${statusLabel} - BEX Broker.`
        })
    });
};

const sendWithdrawalNoticeEmail = async (toEmail, amount, fullName, status = 'submitted') => {
    const statusKey = status === 'approved' ? 'approved' : status === 'rejected' ? 'rejected' : 'pending';
    const statusLabel = status === 'approved' ? 'Approved' : status === 'rejected' ? 'Rejected' : 'Received';
    const statusClass = statusKey === 'approved' ? 'status-approved' : statusKey === 'rejected' ? 'status-rejected' : 'status-pending';

    const bodyHtml = `
        <div>
            <p class="section-label">Withdrawal update</p>
            <div class="status-pill ${statusClass}">${statusLabel}</div>
            <div class="transaction-row">
                <div class="transaction-field">Account holder</div>
                <div class="transaction-value">${fullName || 'Trader'}</div>
            </div>
            <div class="transaction-row">
                <div class="transaction-field">Amount</div>
                <div class="transaction-value">$${Number(amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
            </div>
            <div class="transaction-row">
                <div class="transaction-field">Status</div>
                <div class="transaction-value">${statusLabel}</div>
            </div>
            <p class="body-copy" style="margin-top:18px;">Your withdrawal has been ${status === 'approved' ? 'approved and processed.' : status === 'rejected' ? 'reviewed and rejected. Please contact support for assistance.' : 'received and is currently being processed.'}</p>
        </div>
    `;

    return sendEmail({
        to: toEmail,
        subject: `BEX Broker Withdrawal ${statusLabel}`,
        html: createEmailHtml({
            title: 'Withdrawal Notification',
            intro: 'Your withdrawal request status has been updated. Below are the latest details for your transaction.',
            bodyHtml,
            footerText: 'If you did not request this withdrawal, please contact support immediately.',
            preheader: `Withdrawal ${statusLabel} - BEX Broker.`
        })
    });
};

const sendProfitAwardedEmail = async ({
    toEmail,
    amount,
    fullName = 'Trader',
    newBalance = null,
    newProfits = null,
    packageName = null,
    note = null,
    referenceId = null
}) => {
    if (!toEmail) return false;

    const cleanAmount = typeof amount === 'number'
        ? amount
        : parseFloat(String(amount).replace(/[^0-9.-]+/g, '')) || 0;

    if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) {
        console.warn('⚠️ [EMAIL SERVICE] Skipping bonus email: invalid amount:', amount);
        return false;
    }

    const formattedAmount = cleanAmount.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

    const escapeHtml = (value = '') => String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    const safeNote = typeof note === 'string' && note.trim() ? escapeHtml(note.trim().slice(0, 240)) : null;

    const refId = referenceId || `BEX-BNS-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    const dateFormatted = new Date().toUTCString().replace('GMT', 'UTC');
    const frontendUrl = normalizeEnv(process.env.FRONTEND_URL || 'https://bexchangebroker.online');

    const bodyHtml = `
        <div style="font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
            <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; flex-wrap: wrap; gap: 8px;">
                <span style="font-size: 11px; letter-spacing: 1.2px; color: #94a3b8; text-transform: uppercase; font-weight: 700;">Reward Notice</span>
                <span style="display: inline-block; background: rgba(46, 189, 103, 0.16); color: #2ebd67; border: 1px solid rgba(46, 189, 103, 0.35); padding: 5px 12px; border-radius: 999px; font-weight: 700; font-size: 11px; letter-spacing: 0.8px; text-transform: uppercase;">
                    ● BONUS CREDITED
                </span>
            </div>

            <!-- Hero Amount Box -->
            <div style="background: linear-gradient(135deg, rgba(46, 189, 103, 0.16) 0%, rgba(15, 27, 24, 0.95) 100%); border: 1px solid rgba(46, 189, 103, 0.35); border-radius: 20px; padding: 26px 20px; text-align: center; margin: 12px 0 20px;">
                <div style="font-size: 12px; text-transform: uppercase; letter-spacing: 1.5px; color: #94a3b8; font-weight: 700; margin-bottom: 8px;">Trading &amp; Profit Bonus Awarded</div>
                <div style="font-size: 40px; font-weight: 800; color: #2ebd67; letter-spacing: -0.5px; line-height: 1.1; margin: 4px 0 6px;">
                    +$${formattedAmount} <span style="font-size: 22px; font-weight: 700; color: #2ebd67;">USD</span>
                </div>
                <div style="font-size: 13px; color: #cbd5e1; font-weight: 500;">
                    ✓ Credited directly to your available trading balance (Bonus reward)
                </div>
            </div>

            <!-- Financial Details Table -->
            <table style="width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 14px;">
                <tr>
                    <td style="padding: 11px 0; color: #94a3b8; border-bottom: 1px solid rgba(255, 255, 255, 0.07);">Account Beneficiary</td>
                    <td style="padding: 11px 0; color: #ffffff; font-weight: 600; text-align: right; border-bottom: 1px solid rgba(255, 255, 255, 0.07);">${fullName || 'Trader'}</td>
                </tr>
                <tr>
                    <td style="padding: 11px 0; color: #94a3b8; border-bottom: 1px solid rgba(255, 255, 255, 0.07);">Transaction Type</td>
                    <td style="padding: 11px 0; color: #2ebd67; font-weight: 700; text-align: right; border-bottom: 1px solid rgba(255, 255, 255, 0.07);">Trading Bonus (Awarded)</td>
                </tr>
                <tr>
                    <td style="padding: 11px 0; color: #94a3b8; border-bottom: 1px solid rgba(255, 255, 255, 0.07);">Reward Source</td>
                    <td style="padding: 11px 0; color: #ffffff; font-weight: 600; text-align: right; border-bottom: 1px solid rgba(255, 255, 255, 0.07);">${packageName ? `Investment Yield Bonus (${packageName})` : 'Portfolio Profit Bonus Distribution'}</td>
                </tr>
                ${safeNote ? `
                <tr>
                    <td style="padding: 11px 0; color: #94a3b8; vertical-align: top; border-bottom: 1px solid rgba(255, 255, 255, 0.07);">Reason / Note</td>
                    <td style="padding: 11px 0 11px 16px; color: #d1fae5; font-weight: 600; text-align: right; line-height: 1.5; border-bottom: 1px solid rgba(255, 255, 255, 0.07);">${safeNote}</td>
                </tr>
                ` : ''}
                <tr>
                    <td style="padding: 11px 0; color: #94a3b8; border-bottom: 1px solid rgba(255, 255, 255, 0.07);">Transaction Reference</td>
                    <td style="padding: 11px 0; color: #cbd5e1; font-family: 'Courier New', Courier, monospace; font-size: 13px; font-weight: 700; text-align: right; border-bottom: 1px solid rgba(255, 255, 255, 0.07);">${refId}</td>
                </tr>
                ${newBalance ? `
                <tr>
                    <td style="padding: 11px 0; color: #94a3b8; border-bottom: 1px solid rgba(255, 255, 255, 0.07);">New Portfolio Balance</td>
                    <td style="padding: 11px 0; color: #ffffff; font-weight: 700; text-align: right; border-bottom: 1px solid rgba(255, 255, 255, 0.07);">${newBalance}</td>
                </tr>
                ` : ''}
                ${newProfits ? `
                <tr>
                    <td style="padding: 11px 0; color: #94a3b8; border-bottom: 1px solid rgba(255, 255, 255, 0.07);">Total Profits &amp; Rewards</td>
                    <td style="padding: 11px 0; color: #2ebd67; font-weight: 700; text-align: right; border-bottom: 1px solid rgba(255, 255, 255, 0.07);">${newProfits}</td>
                </tr>
                ` : ''}
                <tr>
                    <td style="padding: 11px 0; color: #94a3b8;">Credited Date</td>
                    <td style="padding: 11px 0; color: #cbd5e1; text-align: right; font-size: 13px;">${dateFormatted}</td>
                </tr>
            </table>

            <!-- Professional Investment Incentive Callout -->
            <div style="background: rgba(46, 189, 103, 0.08); border: 1px solid rgba(46, 189, 103, 0.28); border-radius: 16px; padding: 20px; margin: 24px 0 12px;">
                <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px;">
                    <span style="font-size: 16px;">📈</span>
                    <span style="color: #2ebd67; font-size: 13.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px;">Put Your Bonus To Work &bull; Earn Higher Returns</span>
                </div>
                <p style="margin: 0; color: #e2e8f0; font-size: 13.5px; line-height: 1.75;">
                    Your bonus funds are fully unlocked and ready to generate more wealth. By allocating into our curated <strong>Investment Packages</strong> or activating automated trading strategies, you can compound your balance and secure steady daily returns. Invest now to elevate your portfolio and earn higher recurring profits.
                </p>
            </div>

            <!-- Action Buttons -->
            <div style="text-align: center; margin-top: 26px; margin-bottom: 6px;">
                <a href="${frontendUrl}/dashboard" style="display: inline-block; background: #2ebd67; color: #0b0e11; font-weight: 800; font-size: 15px; padding: 14px 30px; border-radius: 12px; text-decoration: none; box-shadow: 0 4px 18px rgba(46, 189, 103, 0.35);">
                    Invest &amp; Grow Portfolio &rarr;
                </a>
            </div>
        </div>
    `;

    return sendEmail({
        to: toEmail,
        subject: `Trading Bonus Credited: +$${formattedAmount} USD`,
        html: createEmailHtml({
            title: 'Trading Bonus Credited',
            intro: `Hi ${fullName || 'Trader'}, congratulations! A trading bonus of <strong>$${formattedAmount} USD</strong> has been credited to your account balance.`,
            bodyHtml,
            footerText: 'This is an automated reward confirmation from BEX Broker Financial Operations. To manage your account preferences or speak with our 24/7 institutional desk, visit your dashboard.',
            preheader: `+$${formattedAmount} USD trading bonus credited to your account balance.`
        })
    });
};

const sendProfitCashoutNoticeEmail = async ({
    toEmail,
    amount,
    fullName = 'Trader',
    packageName = 'Investment Tier',
    capitalDeployed = 0,
    newBalance = null,
    newProfits = null,
    referenceId = null
}) => {
    if (!toEmail) return false;

    const cleanAmount = typeof amount === 'number'
        ? amount
        : parseFloat(String(amount).replace(/[^0-9.-]+/g, '')) || 0;

    if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) {
        console.warn('⚠️ [EMAIL SERVICE] Skipping cashout email: invalid amount:', amount);
        return false;
    }

    const formattedAmount = cleanAmount.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

    const refId = referenceId || `BEX-CSH-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    const dateFormatted = new Date().toUTCString().replace('GMT', 'UTC');
    const frontendUrl = normalizeEnv(process.env.FRONTEND_URL || 'https://bexchangebroker.online');

    const bodyHtml = `
        <div style="font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
            <!-- Header Badges -->
            <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; flex-wrap: wrap; gap: 8px;">
                <span style="font-size: 11px; letter-spacing: 1.2px; color: #94a3b8; text-transform: uppercase; font-weight: 700;">Payout Confirmation</span>
                <span style="display: inline-block; background: rgba(46, 189, 103, 0.16); color: #2ebd67; border: 1px solid rgba(46, 189, 103, 0.35); padding: 5px 12px; border-radius: 999px; font-weight: 700; font-size: 11px; letter-spacing: 0.8px; text-transform: uppercase;">
                    ● PROFIT CASHOUT COMPLETED
                </span>
            </div>

            <!-- Hero Amount Box -->
            <div style="background: linear-gradient(135deg, rgba(46, 189, 103, 0.18) 0%, rgba(13, 27, 24, 0.98) 100%); border: 1px solid rgba(46, 189, 103, 0.4); border-radius: 22px; padding: 28px 22px; text-align: center; margin: 12px 0 22px; box-shadow: 0 8px 30px rgba(0, 0, 0, 0.4);">
                <div style="font-size: 12px; text-transform: uppercase; letter-spacing: 1.8px; color: #94a3b8; font-weight: 700; margin-bottom: 8px;">Available Profit Cashed Out</div>
                <div style="font-size: 42px; font-weight: 900; color: #2ebd67; letter-spacing: -0.5px; line-height: 1.1; margin: 4px 0 8px;">
                    +$${formattedAmount} <span style="font-size: 22px; font-weight: 700; color: #2ebd67;">USD</span>
                </div>
                <div style="font-size: 13.5px; color: #d1fae5; font-weight: 500;">
                    ✓ Successfully credited to your <strong>Total Portfolio Value</strong>
                </div>
            </div>

            <!-- Transaction Details Table -->
            <table style="width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 14px;">
                <tr>
                    <td style="padding: 12px 0; color: #94a3b8; border-bottom: 1px solid rgba(255, 255, 255, 0.07);">Account Holder</td>
                    <td style="padding: 12px 0; color: #ffffff; font-weight: 600; text-align: right; border-bottom: 1px solid rgba(255, 255, 255, 0.07);">${fullName || 'Trader'}</td>
                </tr>
                <tr>
                    <td style="padding: 12px 0; color: #94a3b8; border-bottom: 1px solid rgba(255, 255, 255, 0.07);">Transaction Type</td>
                    <td style="padding: 12px 0; color: #2ebd67; font-weight: 700; text-align: right; border-bottom: 1px solid rgba(255, 255, 255, 0.07);">Profit Cashout</td>
                </tr>
                <tr>
                    <td style="padding: 12px 0; color: #94a3b8; border-bottom: 1px solid rgba(255, 255, 255, 0.07);">Investment Package</td>
                    <td style="padding: 12px 0; color: #ffffff; font-weight: 600; text-align: right; border-bottom: 1px solid rgba(255, 255, 255, 0.07);">${packageName || 'Quantum Tier'}</td>
                </tr>
                ${capitalDeployed > 0 ? `
                <tr>
                    <td style="padding: 12px 0; color: #94a3b8; border-bottom: 1px solid rgba(255, 255, 255, 0.07);">Initial Capital Forfeited</td>
                    <td style="padding: 12px 0; color: #f87171; font-weight: 600; text-align: right; border-bottom: 1px solid rgba(255, 255, 255, 0.07);">$${Number(capitalDeployed).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                </tr>
                ` : ''}
                <tr>
                    <td style="padding: 12px 0; color: #94a3b8; border-bottom: 1px solid rgba(255, 255, 255, 0.07);">Transaction Reference</td>
                    <td style="padding: 12px 0; color: #cbd5e1; font-family: 'Courier New', Courier, monospace; font-size: 13px; font-weight: 700; text-align: right; border-bottom: 1px solid rgba(255, 255, 255, 0.07);">${refId}</td>
                </tr>
                ${newBalance ? `
                <tr>
                    <td style="padding: 12px 0; color: #94a3b8; border-bottom: 1px solid rgba(255, 255, 255, 0.07);">Updated Portfolio Value</td>
                    <td style="padding: 12px 0; color: #38bdf8; font-weight: 800; font-size: 15px; text-align: right; border-bottom: 1px solid rgba(255, 255, 255, 0.07);">${newBalance}</td>
                </tr>
                ` : ''}
                <tr>
                    <td style="padding: 12px 0; color: #94a3b8;">Processed Date</td>
                    <td style="padding: 12px 0; color: #cbd5e1; text-align: right; font-size: 13px;">${dateFormatted}</td>
                </tr>
            </table>

            <!-- High-Impact Re-Investment Incentive Section -->
            <div style="background: linear-gradient(135deg, rgba(251, 191, 36, 0.12) 0%, rgba(16, 185, 129, 0.08) 100%); border: 1px solid rgba(251, 191, 36, 0.35); border-radius: 20px; padding: 22px; margin: 26px 0 16px;">
                <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 10px;">
                    <span style="font-size: 20px;">🚀</span>
                    <span style="color: #fbbf24; font-size: 13.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.9px;">
                        Multiply Your Wealth &bull; Reinvest to Earn Even More
                    </span>
                </div>
                <p style="margin: 0 0 14px 0; color: #e2e8f0; font-size: 14px; line-height: 1.75;">
                    Congratulations on claiming your profit! The smartest investors don't let their capital sit idle—they keep momentum going to achieve exponential returns.
                </p>
                <p style="margin: 0 0 16px 0; color: #cbd5e1; font-size: 13.5px; line-height: 1.7;">
                    Ready for your next milestone? Pick a new <strong>Investment Package</strong> today to lock in compounding weekly returns, automated quantitative execution, and enhanced tier privileges:
                </p>

                <!-- Tier Return Highlight Badges -->
                <table style="width: 100%; border-collapse: separate; border-spacing: 8px; margin-bottom: 14px;">
                    <tr>
                        <td style="background: rgba(0, 0, 0, 0.4); border: 1px solid rgba(251, 191, 36, 0.25); border-radius: 12px; padding: 12px; text-align: center; width: 50%;">
                            <div style="font-size: 11px; color: #94a3b8; text-transform: uppercase; font-weight: 700;">Gold Tier</div>
                            <div style="font-size: 18px; font-weight: 900; color: #fbbf24; margin: 3px 0 1px;">8.5% Weekly</div>
                            <div style="font-size: 10.5px; color: #94a3b8;">★ Most Popular</div>
                        </td>
                        <td style="background: rgba(0, 0, 0, 0.4); border: 1px solid rgba(56, 189, 248, 0.25); border-radius: 12px; padding: 12px; text-align: center; width: 50%;">
                            <div style="font-size: 11px; color: #94a3b8; text-transform: uppercase; font-weight: 700;">Diamond Tier</div>
                            <div style="font-size: 18px; font-weight: 900; color: #38bdf8; margin: 3px 0 1px;">12.0% Weekly</div>
                            <div style="font-size: 10.5px; color: #94a3b8;">⚡ Instant Payouts</div>
                        </td>
                    </tr>
                    <tr>
                        <td style="background: rgba(0, 0, 0, 0.4); border: 1px solid rgba(244, 63, 94, 0.25); border-radius: 12px; padding: 12px; text-align: center; width: 50%;">
                            <div style="font-size: 11px; color: #94a3b8; text-transform: uppercase; font-weight: 700;">Elite Tier</div>
                            <div style="font-size: 18px; font-weight: 900; color: #f43f5e; margin: 3px 0 1px;">15.5% Weekly</div>
                            <div style="font-size: 10.5px; color: #94a3b8;">👑 VIP Concierge</div>
                        </td>
                        <td style="background: rgba(0, 0, 0, 0.4); border: 1px solid rgba(148, 163, 184, 0.25); border-radius: 12px; padding: 12px; text-align: center; width: 50%;">
                            <div style="font-size: 11px; color: #94a3b8; text-transform: uppercase; font-weight: 700;">Silver Tier</div>
                            <div style="font-size: 18px; font-weight: 900; color: #94a3b8; margin: 3px 0 1px;">5.0% Weekly</div>
                            <div style="font-size: 10.5px; color: #94a3b8;">🛡️ Standard Support</div>
                        </td>
                    </tr>
                </table>

                <p style="margin: 0; color: #94a3b8; font-size: 12.5px; line-height: 1.6; font-style: italic;">
                    Pro Tip: Upgrading your tier or deploying higher capital compounds your earnings exponentially.
                </p>
            </div>

            <!-- Call to Action Button -->
            <div style="text-align: center; margin-top: 26px; margin-bottom: 10px;">
                <a href="${frontendUrl}/dashboard" style="display: inline-block; background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: #ffffff; font-weight: 800; font-size: 15px; padding: 15px 34px; border-radius: 12px; text-decoration: none; box-shadow: 0 6px 22px rgba(16, 185, 129, 0.45); letter-spacing: 0.3px;">
                    Pick a New Package &amp; Invest Now &rarr;
                </a>
            </div>
        </div>
    `;

    return sendEmail({
        to: toEmail,
        subject: `🎉 Profit Cashed Out: +$${formattedAmount} USD Credited | Reinvest to Earn More`,
        html: createEmailHtml({
            title: 'Profit Cashout Successful',
            intro: `Hi ${fullName || 'Trader'}, your profit cashout of <strong>$${formattedAmount} USD</strong> from your <strong>${packageName}</strong> package has been successfully processed and credited to your Total Portfolio Value.`,
            bodyHtml,
            footerText: 'This is an automated confirmation from BEX Broker Financial Operations. To allocate into a new package or manage your portfolio, log in to your dashboard.',
            preheader: `+$${formattedAmount} USD profit cashed out to your Total Portfolio Value. Reinvest now in higher tiers to compound your earnings!`
        })
    });
};

const notifyOwner = async (activity, details = '') => {
    if (!OWNER_ALERT_EMAIL) return false;
    return sendEmail({
        to: OWNER_ALERT_EMAIL,
        subject: `BEX Broker Alert: ${activity}`,
        html: `
            <div style="font-family: sans-serif; padding: 20px; background: #0b0e11; color: #ffffff; border-radius: 10px;">
                <h2 style="color: #2ebd67;">BEX Broker Activity Alert</h2>
                <p><strong>Activity:</strong> ${activity}</p>
                <p><strong>Details:</strong> ${details}</p>
                <p style="font-size: 0.8rem; color: #848e9c;">This alert was sent privately for account monitoring.</p>
            </div>
        `
    });
};

module.exports = {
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
};
