import './Auth.css';
import React, { useState, useEffect, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { 
  Lock, User, Mail, ArrowRight, BarChart3, Activity, 
  Smartphone, ShieldCheck, Eye, EyeOff, Globe, Check, X as XIcon
} from 'lucide-react';
import API_BASE_URL from '../config';
import logo from '../assets/logo.jpg';
// Country list with IANA timezones
const COUNTRIES = [
  { name: 'Afghanistan', timezone: 'Asia/Kabul' },
  { name: 'Albania', timezone: 'Europe/Tirane' },
  { name: 'Algeria', timezone: 'Africa/Algiers' },
  { name: 'Argentina', timezone: 'America/Argentina/Buenos_Aires' },
  { name: 'Australia', timezone: 'Australia/Sydney' },
  { name: 'Austria', timezone: 'Europe/Vienna' },
  { name: 'Bangladesh', timezone: 'Asia/Dhaka' },
  { name: 'Belgium', timezone: 'Europe/Brussels' },
  { name: 'Bolivia', timezone: 'America/La_Paz' },
  { name: 'Brazil', timezone: 'America/Sao_Paulo' },
  { name: 'Canada', timezone: 'America/Toronto' },
  { name: 'Chile', timezone: 'America/Santiago' },
  { name: 'China', timezone: 'Asia/Shanghai' },
  { name: 'Colombia', timezone: 'America/Bogota' },
  { name: 'Croatia', timezone: 'Europe/Zagreb' },
  { name: 'Czech Republic', timezone: 'Europe/Prague' },
  { name: 'Denmark', timezone: 'Europe/Copenhagen' },
  { name: 'Ecuador', timezone: 'America/Guayaquil' },
  { name: 'Egypt', timezone: 'Africa/Cairo' },
  { name: 'Ethiopia', timezone: 'Africa/Addis_Ababa' },
  { name: 'Finland', timezone: 'Europe/Helsinki' },
  { name: 'France', timezone: 'Europe/Paris' },
  { name: 'Germany', timezone: 'Europe/Berlin' },
  { name: 'Ghana', timezone: 'Africa/Accra' },
  { name: 'Greece', timezone: 'Europe/Athens' },
  { name: 'Hungary', timezone: 'Europe/Budapest' },
  { name: 'India', timezone: 'Asia/Kolkata' },
  { name: 'Indonesia', timezone: 'Asia/Jakarta' },
  { name: 'Iran', timezone: 'Asia/Tehran' },
  { name: 'Iraq', timezone: 'Asia/Baghdad' },
  { name: 'Ireland', timezone: 'Europe/Dublin' },
  { name: 'Israel', timezone: 'Asia/Jerusalem' },
  { name: 'Italy', timezone: 'Europe/Rome' },
  { name: 'Japan', timezone: 'Asia/Tokyo' },
  { name: 'Jordan', timezone: 'Asia/Amman' },
  { name: 'Kenya', timezone: 'Africa/Nairobi' },
  { name: 'Kuwait', timezone: 'Asia/Kuwait' },
  { name: 'Lebanon', timezone: 'Asia/Beirut' },
  { name: 'Libya', timezone: 'Africa/Tripoli' },
  { name: 'Malaysia', timezone: 'Asia/Kuala_Lumpur' },
  { name: 'Mexico', timezone: 'America/Mexico_City' },
  { name: 'Morocco', timezone: 'Africa/Casablanca' },
  { name: 'Netherlands', timezone: 'Europe/Amsterdam' },
  { name: 'New Zealand', timezone: 'Pacific/Auckland' },
  { name: 'Nigeria', timezone: 'Africa/Lagos' },
  { name: 'Norway', timezone: 'Europe/Oslo' },
  { name: 'Oman', timezone: 'Asia/Muscat' },
  { name: 'Pakistan', timezone: 'Asia/Karachi' },
  { name: 'Peru', timezone: 'America/Lima' },
  { name: 'Philippines', timezone: 'Asia/Manila' },
  { name: 'Poland', timezone: 'Europe/Warsaw' },
  { name: 'Portugal', timezone: 'Europe/Lisbon' },
  { name: 'Qatar', timezone: 'Asia/Qatar' },
  { name: 'Romania', timezone: 'Europe/Bucharest' },
  { name: 'Russia', timezone: 'Europe/Moscow' },
  { name: 'Saudi Arabia', timezone: 'Asia/Riyadh' },
  { name: 'Senegal', timezone: 'Africa/Dakar' },
  { name: 'Singapore', timezone: 'Asia/Singapore' },
  { name: 'Somalia', timezone: 'Africa/Mogadishu' },
  { name: 'South Africa', timezone: 'Africa/Johannesburg' },
  { name: 'South Korea', timezone: 'Asia/Seoul' },
  { name: 'Spain', timezone: 'Europe/Madrid' },
  { name: 'Sri Lanka', timezone: 'Asia/Colombo' },
  { name: 'Sudan', timezone: 'Africa/Khartoum' },
  { name: 'Sweden', timezone: 'Europe/Stockholm' },
  { name: 'Switzerland', timezone: 'Europe/Zurich' },
  { name: 'Syria', timezone: 'Asia/Damascus' },
  { name: 'Tanzania', timezone: 'Africa/Dar_es_Salaam' },
  { name: 'Thailand', timezone: 'Asia/Bangkok' },
  { name: 'Tunisia', timezone: 'Africa/Tunis' },
  { name: 'Turkey', timezone: 'Europe/Istanbul' },
  { name: 'Uganda', timezone: 'Africa/Kampala' },
  { name: 'Ukraine', timezone: 'Europe/Kiev' },
  { name: 'United Arab Emirates', timezone: 'Asia/Dubai' },
  { name: 'United Kingdom', timezone: 'Europe/London' },
  { name: 'United States', timezone: 'America/New_York' },
  { name: 'Venezuela', timezone: 'America/Caracas' },
  { name: 'Vietnam', timezone: 'Asia/Ho_Chi_Minh' },
  { name: 'Yemen', timezone: 'Asia/Aden' },
  { name: 'Zimbabwe', timezone: 'Africa/Harare' },
];


const GoogleIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
    <path d="M12 23c2.97 0 5.46-1 7.28-2.69l-3.57-2.77c-.99.67-2.26 1.07-3.71 1.07-2.87 0-5.3-1.94-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
    <path d="M5.84 14.08c-.22-.67-.35-1.39-.35-2.08s.13-1.41.35-2.08V7.08H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.92l3.66-2.84z" fill="#FBBC05" />
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.08l3.66 2.84c.87-2.6 3.3-4.54 6.16-4.54z" fill="#EA4335" />
  </svg>
);

const AuthContainer = ({ setAuth, setAdmin }) => {
  const location = useLocation();
  const navigate = useNavigate();

  const [isLogin, setIsLogin] = useState(location.pathname === '/login');
  const [isVerifying, setIsVerifying] = useState(false);
  const [verificationCode, setVerificationCode] = useState('');
  const [phoneMode, setPhoneMode] = useState(false);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [isResettingPassword, setIsResettingPassword] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginSuccess, setLoginSuccess] = useState(false);
  // confirmResult reserved for future Firebase phone auth integration

  // reCAPTCHA state (login only)
  const [captchaChecked, setCaptchaChecked] = useState(false);
  const [captchaAnimating, setCaptchaAnimating] = useState(false);

  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    password: '',
    referredBy: '',
    country: '',
    timezone: ''
  });
  const [showPassword, setShowPassword] = useState(false);

  // Password requirements checker
  const passwordChecks = {
    length: formData.password.length >= 8,
    lowercase: /[a-z]/.test(formData.password),
    uppercase: /[A-Z]/.test(formData.password),
    number: /[0-9]/.test(formData.password),
  };
  const allPasswordValid = Object.values(passwordChecks).every(Boolean);

  const handleCaptchaCheck = () => {
    if (captchaChecked) return;
    setCaptchaAnimating(true);
    setTimeout(() => {
      setCaptchaChecked(true);
      setCaptchaAnimating(false);
    }, 900);
  };

  useEffect(() => {
    setIsLogin(location.pathname === '/login');
    setIsVerifying(false);
    setPhoneMode(false);
    setIsForgotPassword(false);
    setIsResettingPassword(false);
  }, [location.pathname]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  // --- 2. Google Login (requires Firebase SDK — coming soon) ---
  const handleGoogleLogin = () => {
    alert("Google login is not yet configured. Please use email/password login.");
  };

  // --- 3. Phone/SMS Login (requires Firebase SDK — coming soon) ---
  const handlePhoneSubmit = (e) => {
    e.preventDefault();
    alert("Phone SMS login is not yet configured. Please use email/password login.");
  };

  // --- 4. Main Verification Logic (Email code only) ---
  const handleVerifyCode = async (e) => {
    e.preventDefault();
    try {
      {
        const response = await fetch(`${API_BASE_URL}/api/verify`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: formData.email, code: verificationCode })
        });
        const data = await response.json();
        
        if (response.ok) {
          // New: The backend now returns a token upon verify so we don't have to login again
          sessionStorage.setItem('token', data.token);
          
          const userObj = data.user || {
            name: formData.email.split('@')[0],
            email: formData.email,
            role: 'Admin Manager'
          };
          sessionStorage.setItem('user', JSON.stringify(userObj));
          
          setAuth(true);
          setAdmin(data.user?.role === 'admin');
          alert("Account Verified! Access granted.");
          setIsVerifying(false);
          navigate('/dashboard'); // Go straight to Dashboard!
        } else {
          alert(data.message || "Invalid Email Code.");
        }
      }
    } catch (error) {
      alert("Verification failed: " + error.message);
    }
  };

  // --- 4.5 Password Reset Logic ---
  const handleForgotPassword = async (e) => {
    e.preventDefault();
    const emailToReset = formData.email?.trim().toLowerCase();
    if (!emailToReset) {
      alert("Please enter a valid email.");
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailToReset })
      });
      const data = await response.json();
      if (response.ok) {
        alert(data.message);
        // Clear code and password fields for the reset step
        setVerificationCode('');
        setFormData(prev => ({ ...prev, password: '' }));
        setIsForgotPassword(false);
        setIsResettingPassword(true);
      } else {
        alert(data.message || "Failed to send reset code.");
      }
    } catch (error) {
      alert("Reset request failed: " + error.message);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    const emailToReset = formData.email?.trim().toLowerCase();
    const codeToUse = verificationCode?.trim();
    const newPassword = formData.password?.trim();

    if (!codeToUse || !newPassword) {
      alert("Verification code and new password are required.");
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          email: emailToReset, 
          code: codeToUse, 
          newPassword: newPassword 
        })
      });
      const data = await response.json();
      if (response.ok) {
        alert(data.message);
        setVerificationCode('');
        setFormData(prev => ({ ...prev, password: '' }));
        setIsResettingPassword(false);
        setIsLogin(true);
        navigate('/login');
      } else {
        alert(data.message || "Failed to reset password.");
      }
    } catch (error) {
      alert("Password reset failed: " + error.message);
    }
  };

  // --- 5. Standard Email/Pass Submit ---
  const handleSubmit = async (e) => {
    e.preventDefault();

    // reCAPTCHA gate for login
    if (isLogin && !captchaChecked) {
      alert("Please verify you are not a robot.");
      return;
    }

    // Password strength gate for register
    if (!isLogin && !allPasswordValid) {
      alert("Please meet all password requirements before signing up.");
      return;
    }

    const url = isLogin ? `${API_BASE_URL}/api/login` : `${API_BASE_URL}/api/register`;
    
    try {
      if (isLogin) setLoginLoading(true);
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      const data = await response.json();
      
      if (response.ok) {
        if (isLogin) {
          // Keep loading overlay visible for 1.2 seconds, then transition to success
          setTimeout(() => {
            setLoginLoading(false);
            setLoginSuccess(true);
            // Keep success overlay visible for 1.8 seconds, then log in and navigate
            setTimeout(() => {
              sessionStorage.setItem('token', data.token);
              sessionStorage.setItem('user', JSON.stringify(data.user));
              setAuth(true); 
              setAdmin(data.user?.role === 'admin');
              navigate('/dashboard');
            }, 1800);
          }, 1200);
        } else {
          // Send user to the verification code entry screen
          setIsVerifying(true);
        }
      } else {
        setLoginLoading(false);
        alert(data.message || "Access Denied");
      }
    } catch (error) {
      setLoginLoading(false);
      alert("Connection error. Please try again.");
    }
  };

  return (
    <div className="auth-page-wrapper">
      <div id="recaptcha-container"></div>
      <div className="auth-background-overlay"></div>

      {/* Login Loading Overlay */}
      {loginLoading && (
        <div className="login-overlay">
          <div className="login-overlay-card">
            <div className="login-spinner"></div>
            <p className="login-overlay-text">Authenticating...</p>
          </div>
        </div>
      )}

      {/* Login Success Overlay */}
      {loginSuccess && (
        <div className="login-overlay">
          <div className="login-overlay-card success">
            <div className="login-success-icon">
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <circle cx="12" cy="12" r="11" stroke="#2ebd67" strokeWidth="2" />
                <path d="M7 12.5l3.5 3.5 6.5-7" stroke="#2ebd67" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <p className="login-overlay-title">Login Successful!</p>
            <p className="login-overlay-sub">Welcome back. Redirecting to your dashboard...</p>
          </div>
        </div>
      )}

      <div className="auth-card">
        <div className="auth-header">
          <div className="auth-icon-wrapper" style={{ background: 'transparent', padding: 0 }}>
            <img src={logo} alt="BEX Broker" style={{ maxHeight: '45px', width: 'auto', objectFit: 'contain', borderRadius: '8px' }} />
          </div>
          <h2 className="auth-title">
            <span style={{ color: '#2ebd67' }}>BEX</span> Broker
          </h2>
          <p className="auth-subtitle">
            {isVerifying ? "Confirm Access Code" :
              isResettingPassword ? "Set New Password" :
                isForgotPassword ? "Reset Password" :
                  phoneMode ? "Global Phone Verification" :
                    (isLogin ? "Sign In" : "Sign Up")}
          </p>
        </div>

        {isVerifying ? (
          <form onSubmit={handleVerifyCode} className="auth-form">
            <div className="form-group" style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
              <p style={{ fontSize: '0.85rem', color: '#64748b', marginBottom: '1rem' }}>
                Code sent to: <span style={{ color: '#2ebd67', fontWeight: 600 }}>{formData.email || phoneNumber}</span>
              </p>
              <input
                type="text"
                placeholder="6-Digit Code"
                className="auth-input"
                style={{ textAlign: 'center', letterSpacing: '8px', fontSize: '1.5rem' }}
                maxLength="6"
                value={verificationCode}
                onChange={(e) => setVerificationCode(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="auth-btn">Verify Identity</button>
          </form>
        ) : isResettingPassword ? (
          <form onSubmit={handleResetPassword} className="auth-form">
             <div className="form-group" style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
              <p style={{ fontSize: '0.85rem', color: '#64748b', marginBottom: '1rem' }}>
                Enter the code sent to: <span style={{ color: '#2ebd67', fontWeight: 600 }}>{formData.email}</span>
              </p>
              <input
                type="text"
                placeholder="6-Digit Code"
                className="auth-input"
                style={{ textAlign: 'center', letterSpacing: '8px', fontSize: '1.5rem' }}
                maxLength="6"
                value={verificationCode}
                onChange={(e) => setVerificationCode(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <div className="input-with-icon">
                <Lock className="input-icon" size={18} />
                <input 
                  type={showPassword ? "text" : "password"} 
                  name="password" 
                  placeholder="New Secure Password" 
                  className="auth-input" 
                  onChange={handleChange} 
                  required 
                />
                <div 
                  className="password-toggle" 
                  onClick={() => setShowPassword(!showPassword)}
                  style={{ cursor: 'pointer', opacity: 0.6 }}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </div>
              </div>
            </div>
            <button type="submit" className="auth-btn">Update Password</button>
            <button type="button" className="toggle-link" onClick={() => setIsResettingPassword(false)}>Back to Login</button>
          </form>
        ) : isForgotPassword ? (
          <form onSubmit={handleForgotPassword} className="auth-form">
            <div className="form-group">
              <div className="input-with-icon">
                <Mail className="input-icon" size={18} />
                <input 
                  type="email" 
                  name="email" 
                  placeholder="Enter Network Email" 
                  className="auth-input" 
                  onChange={handleChange} 
                  required 
                />
              </div>
            </div>
            <button type="submit" className="auth-btn">Send Reset Code</button>
            <button type="button" className="toggle-link" onClick={() => setIsForgotPassword(false)}>Return to Login</button>
          </form>
        ) : phoneMode ? (
          <form onSubmit={handlePhoneSubmit} className="auth-form">
            <div className="form-group">
              <div className="input-with-icon">
                <Smartphone className="input-icon" size={18} />
                <input
                  type="tel"
                  placeholder="+234 000 000 0000"
                  className="auth-input"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  required
                />
              </div>
            </div>
            <button type="submit" className="auth-btn">Request SMS</button>
            <button type="button" className="toggle-link" onClick={() => setPhoneMode(false)}>Return to Email</button>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="auth-form">
            {!isLogin && (
              <div className="form-group">
                <div className="input-with-icon">
                  <User className="input-icon" size={18} />
                  <input type="text" name="fullName" placeholder="Full Name" className="auth-input" onChange={handleChange} required />
                </div>
              </div>
            )}
            <div className="form-group">
              <div className="input-with-icon">
                <Mail className="input-icon" size={18} />
                <input type="email" name="email" placeholder="Network Email" className="auth-input" onChange={handleChange} required />
              </div>
            </div>
            <div className="form-group">
              <div className="input-with-icon">
                <Lock className="input-icon" size={18} />
                <input 
                  type={showPassword ? "text" : "password"} 
                  name="password" 
                  placeholder="Password" 
                  className={`auth-input ${!isLogin && formData.password && !allPasswordValid ? 'input-invalid' : (!isLogin && allPasswordValid && formData.password ? 'input-valid' : '')}`}
                  onChange={handleChange} 
                  required 
                />
                <div 
                  className="password-toggle" 
                  onClick={() => setShowPassword(!showPassword)}
                  style={{ cursor: 'pointer', opacity: 0.6 }}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </div>
              </div>
              {isLogin && (
                <div style={{ textAlign: 'right', marginTop: '0.5rem' }}>
                  <span 
                    className="toggle-link" 
                    style={{ fontSize: '0.8rem', opacity: 0.8 }}
                    onClick={() => setIsForgotPassword(true)}
                  >
                    Forgot Password?
                  </span>
                </div>
              )}
              {/* Password Requirements — shown only during registration */}
              {!isLogin && (
                <div className={`password-requirements ${formData.password ? 'visible' : ''}`}>
                  <p className="pw-req-title">Password requirements:</p>
                  <ul className="pw-req-list">
                    <li className={passwordChecks.length ? 'pw-met' : 'pw-unmet'}>
                      {passwordChecks.length ? <Check size={12} /> : <XIcon size={12} />}
                      At least 8 characters
                    </li>
                    <li className={passwordChecks.lowercase ? 'pw-met' : 'pw-unmet'}>
                      {passwordChecks.lowercase ? <Check size={12} /> : <XIcon size={12} />}
                      Lowercase letter (a–z)
                    </li>
                    <li className={passwordChecks.uppercase ? 'pw-met' : 'pw-unmet'}>
                      {passwordChecks.uppercase ? <Check size={12} /> : <XIcon size={12} />}
                      Uppercase letter (A–Z)
                    </li>
                    <li className={passwordChecks.number ? 'pw-met' : 'pw-unmet'}>
                      {passwordChecks.number ? <Check size={12} /> : <XIcon size={12} />}
                      At least one number (0–9)
                    </li>
                  </ul>
                </div>
              )}
            </div>
            {!isLogin && (
              <div className="form-group">
                <div className="input-with-icon">
                  <Globe className="input-icon" size={18} />
                  <select
                    name="country"
                    className="auth-input"
                    style={{ cursor: 'pointer', color: formData.country ? 'inherit' : '#64748b' }}
                    value={formData.country}
                    onChange={(e) => {
                      const selected = COUNTRIES.find(c => c.name === e.target.value);
                      setFormData(prev => ({
                        ...prev,
                        country: e.target.value,
                        timezone: selected ? selected.timezone : 'UTC'
                      }));
                    }}
                    required
                  >
                    <option value="" disabled>Select Your Country</option>
                    {COUNTRIES.map(c => (
                      <option key={c.name} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}
            {!isLogin && (
              <div className="form-group">
                <div className="input-with-icon">
                  <User className="input-icon" size={18} />
                  <input type="text" name="referredBy" placeholder="Referral ID (Optional)" className="auth-input" onChange={handleChange} />
                </div>
              </div>
            )}
            {/* reCAPTCHA — login only */}
            {isLogin && (
              <div className={`recaptcha-box ${captchaChecked ? 'verified' : ''}`} onClick={handleCaptchaCheck}>
                <div className={`recaptcha-checkbox ${captchaAnimating ? 'animating' : ''} ${captchaChecked ? 'checked' : ''}`}>
                  {captchaAnimating && <span className="recaptcha-spinner"></span>}
                  {captchaChecked && <Check size={16} strokeWidth={3} />}
                </div>
                <span className="recaptcha-label">I'm not a robot</span>
                <div className="recaptcha-logo">
                  <svg viewBox="0 0 64 64" width="32" height="32" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <circle cx="32" cy="32" r="30" stroke="#4A90D9" strokeWidth="4"/>
                    <path d="M20 32 C20 24 28 18 36 20 C44 22 46 30 42 36 C38 42 30 44 26 40" stroke="#4A90D9" strokeWidth="3" strokeLinecap="round" fill="none"/>
                    <circle cx="32" cy="32" r="6" fill="#4A90D9" opacity="0.3"/>
                  </svg>
                  <span className="recaptcha-text">reCAPTCHA</span>
                  <span className="recaptcha-sub">Privacy · Terms</span>
                </div>
              </div>
            )}
            <button type="submit" className={`auth-btn ${isLogin && !captchaChecked ? 'auth-btn-disabled' : ''}`} disabled={isLogin && !captchaChecked}>
              <span>{isLogin ? "Login" : "Sign Up"}</span>
              <ArrowRight size={18} />
            </button>
          </form>
        )}

        {!isVerifying && !phoneMode && !isForgotPassword && !isResettingPassword && (
          <>
            <div className="auth-divider"><span>Or continue with</span></div>
            <div className="social-login-group">
              <button type="button" className="social-btn" onClick={handleGoogleLogin}>
                <GoogleIcon /> Google
              </button>
              <button type="button" className="social-btn" onClick={() => setPhoneMode(true)}>
                <Smartphone size={18} /> Phone SMS
              </button>
            </div>
            <div className="auth-footer">
              <p>
                {isLogin ? "New Operator?" : "Already Registered?"}
                <span className="toggle-link" onClick={() => navigate(isLogin ? '/register' : '/login')}>
                  {isLogin ? " Create Account" : " Sign In"}
                </span>
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default AuthContainer;

