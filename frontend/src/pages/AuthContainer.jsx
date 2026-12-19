import './Auth.css';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import ReCAPTCHA from 'react-google-recaptcha';
import { 
  Lock, User, Mail, ArrowRight, BarChart3, Activity, 
  Smartphone, ShieldCheck, Eye, EyeOff, Globe, Check, X as XIcon
} from 'lucide-react';
import API_BASE_URL from '../config';
import { useToast, showAppMessage } from '../context/ToastContext';
import logo from '../assets/logo.png';
// Country list with IANA timezones — Complete UN-recognized list
const COUNTRIES = [
  { name: 'Afghanistan', timezone: 'Asia/Kabul' },
  { name: 'Albania', timezone: 'Europe/Tirane' },
  { name: 'Algeria', timezone: 'Africa/Algiers' },
  { name: 'Andorra', timezone: 'Europe/Andorra' },
  { name: 'Angola', timezone: 'Africa/Luanda' },
  { name: 'Antigua and Barbuda', timezone: 'America/Antigua' },
  { name: 'Argentina', timezone: 'America/Argentina/Buenos_Aires' },
  { name: 'Armenia', timezone: 'Asia/Yerevan' },
  { name: 'Australia', timezone: 'Australia/Sydney' },
  { name: 'Austria', timezone: 'Europe/Vienna' },
  { name: 'Azerbaijan', timezone: 'Asia/Baku' },
  { name: 'Bahamas', timezone: 'America/Nassau' },
  { name: 'Bahrain', timezone: 'Asia/Bahrain' },
  { name: 'Bangladesh', timezone: 'Asia/Dhaka' },
  { name: 'Barbados', timezone: 'America/Barbados' },
  { name: 'Belarus', timezone: 'Europe/Minsk' },
  { name: 'Belgium', timezone: 'Europe/Brussels' },
  { name: 'Belize', timezone: 'America/Belize' },
  { name: 'Benin', timezone: 'Africa/Porto-Novo' },
  { name: 'Bhutan', timezone: 'Asia/Thimphu' },
  { name: 'Bolivia', timezone: 'America/La_Paz' },
  { name: 'Bosnia and Herzegovina', timezone: 'Europe/Sarajevo' },
  { name: 'Botswana', timezone: 'Africa/Gaborone' },
  { name: 'Brazil', timezone: 'America/Sao_Paulo' },
  { name: 'Brunei', timezone: 'Asia/Brunei' },
  { name: 'Bulgaria', timezone: 'Europe/Sofia' },
  { name: 'Burkina Faso', timezone: 'Africa/Ouagadougou' },
  { name: 'Burundi', timezone: 'Africa/Bujumbura' },
  { name: 'Cabo Verde', timezone: 'Atlantic/Cape_Verde' },
  { name: 'Cambodia', timezone: 'Asia/Phnom_Penh' },
  { name: 'Cameroon', timezone: 'Africa/Douala' },
  { name: 'Canada', timezone: 'America/Toronto' },
  { name: 'Central African Republic', timezone: 'Africa/Bangui' },
  { name: 'Chad', timezone: 'Africa/Ndjamena' },
  { name: 'Chile', timezone: 'America/Santiago' },
  { name: 'China', timezone: 'Asia/Shanghai' },
  { name: 'Colombia', timezone: 'America/Bogota' },
  { name: 'Comoros', timezone: 'Indian/Comoro' },
  { name: 'Congo (Democratic Republic)', timezone: 'Africa/Kinshasa' },
  { name: 'Congo (Republic)', timezone: 'Africa/Brazzaville' },
  { name: 'Costa Rica', timezone: 'America/Costa_Rica' },
  { name: "Côte d'Ivoire", timezone: 'Africa/Abidjan' },
  { name: 'Croatia', timezone: 'Europe/Zagreb' },
  { name: 'Cuba', timezone: 'America/Havana' },
  { name: 'Cyprus', timezone: 'Asia/Nicosia' },
  { name: 'Czech Republic', timezone: 'Europe/Prague' },
  { name: 'Denmark', timezone: 'Europe/Copenhagen' },
  { name: 'Djibouti', timezone: 'Africa/Djibouti' },
  { name: 'Dominica', timezone: 'America/Dominica' },
  { name: 'Dominican Republic', timezone: 'America/Santo_Domingo' },
  { name: 'Ecuador', timezone: 'America/Guayaquil' },
  { name: 'Egypt', timezone: 'Africa/Cairo' },
  { name: 'El Salvador', timezone: 'America/El_Salvador' },
  { name: 'Equatorial Guinea', timezone: 'Africa/Malabo' },
  { name: 'Eritrea', timezone: 'Africa/Asmara' },
  { name: 'Estonia', timezone: 'Europe/Tallinn' },
  { name: 'Eswatini', timezone: 'Africa/Mbabane' },
  { name: 'Ethiopia', timezone: 'Africa/Addis_Ababa' },
  { name: 'Fiji', timezone: 'Pacific/Fiji' },
  { name: 'Finland', timezone: 'Europe/Helsinki' },
  { name: 'France', timezone: 'Europe/Paris' },
  { name: 'Gabon', timezone: 'Africa/Libreville' },
  { name: 'Gambia', timezone: 'Africa/Banjul' },
  { name: 'Georgia', timezone: 'Asia/Tbilisi' },
  { name: 'Germany', timezone: 'Europe/Berlin' },
  { name: 'Ghana', timezone: 'Africa/Accra' },
  { name: 'Greece', timezone: 'Europe/Athens' },
  { name: 'Grenada', timezone: 'America/Grenada' },
  { name: 'Guatemala', timezone: 'America/Guatemala' },
  { name: 'Guinea', timezone: 'Africa/Conakry' },
  { name: 'Guinea-Bissau', timezone: 'Africa/Bissau' },
  { name: 'Guyana', timezone: 'America/Guyana' },
  { name: 'Haiti', timezone: 'America/Port-au-Prince' },
  { name: 'Honduras', timezone: 'America/Tegucigalpa' },
  { name: 'Hungary', timezone: 'Europe/Budapest' },
  { name: 'Iceland', timezone: 'Atlantic/Reykjavik' },
  { name: 'India', timezone: 'Asia/Kolkata' },
  { name: 'Indonesia', timezone: 'Asia/Jakarta' },
  { name: 'Iran', timezone: 'Asia/Tehran' },
  { name: 'Iraq', timezone: 'Asia/Baghdad' },
  { name: 'Ireland', timezone: 'Europe/Dublin' },
  { name: 'Israel', timezone: 'Asia/Jerusalem' },
  { name: 'Italy', timezone: 'Europe/Rome' },
  { name: 'Jamaica', timezone: 'America/Jamaica' },
  { name: 'Japan', timezone: 'Asia/Tokyo' },
  { name: 'Jordan', timezone: 'Asia/Amman' },
  { name: 'Kazakhstan', timezone: 'Asia/Almaty' },
  { name: 'Kenya', timezone: 'Africa/Nairobi' },
  { name: 'Kiribati', timezone: 'Pacific/Tarawa' },
  { name: 'Kuwait', timezone: 'Asia/Kuwait' },
  { name: 'Kyrgyzstan', timezone: 'Asia/Bishkek' },
  { name: 'Laos', timezone: 'Asia/Vientiane' },
  { name: 'Latvia', timezone: 'Europe/Riga' },
  { name: 'Lebanon', timezone: 'Asia/Beirut' },
  { name: 'Lesotho', timezone: 'Africa/Maseru' },
  { name: 'Liberia', timezone: 'Africa/Monrovia' },
  { name: 'Libya', timezone: 'Africa/Tripoli' },
  { name: 'Liechtenstein', timezone: 'Europe/Vaduz' },
  { name: 'Lithuania', timezone: 'Europe/Vilnius' },
  { name: 'Luxembourg', timezone: 'Europe/Luxembourg' },
  { name: 'Madagascar', timezone: 'Indian/Antananarivo' },
  { name: 'Malawi', timezone: 'Africa/Blantyre' },
  { name: 'Malaysia', timezone: 'Asia/Kuala_Lumpur' },
  { name: 'Maldives', timezone: 'Indian/Maldives' },
  { name: 'Mali', timezone: 'Africa/Bamako' },
  { name: 'Malta', timezone: 'Europe/Malta' },
  { name: 'Marshall Islands', timezone: 'Pacific/Majuro' },
  { name: 'Mauritania', timezone: 'Africa/Nouakchott' },
  { name: 'Mauritius', timezone: 'Indian/Mauritius' },
  { name: 'Mexico', timezone: 'America/Mexico_City' },
  { name: 'Micronesia', timezone: 'Pacific/Pohnpei' },
  { name: 'Moldova', timezone: 'Europe/Chisinau' },
  { name: 'Monaco', timezone: 'Europe/Monaco' },
  { name: 'Mongolia', timezone: 'Asia/Ulaanbaatar' },
  { name: 'Montenegro', timezone: 'Europe/Podgorica' },
  { name: 'Morocco', timezone: 'Africa/Casablanca' },
  { name: 'Mozambique', timezone: 'Africa/Maputo' },
  { name: 'Myanmar', timezone: 'Asia/Rangoon' },
  { name: 'Namibia', timezone: 'Africa/Windhoek' },
  { name: 'Nauru', timezone: 'Pacific/Nauru' },
  { name: 'Nepal', timezone: 'Asia/Kathmandu' },
  { name: 'Netherlands', timezone: 'Europe/Amsterdam' },
  { name: 'New Zealand', timezone: 'Pacific/Auckland' },
  { name: 'Nicaragua', timezone: 'America/Managua' },
  { name: 'Niger', timezone: 'Africa/Niamey' },
  { name: 'Nigeria', timezone: 'Africa/Lagos' },
  { name: 'North Korea', timezone: 'Asia/Pyongyang' },
  { name: 'North Macedonia', timezone: 'Europe/Skopje' },
  { name: 'Norway', timezone: 'Europe/Oslo' },
  { name: 'Oman', timezone: 'Asia/Muscat' },
  { name: 'Pakistan', timezone: 'Asia/Karachi' },
  { name: 'Palau', timezone: 'Pacific/Palau' },
  { name: 'Palestine', timezone: 'Asia/Gaza' },
  { name: 'Panama', timezone: 'America/Panama' },
  { name: 'Papua New Guinea', timezone: 'Pacific/Port_Moresby' },
  { name: 'Paraguay', timezone: 'America/Asuncion' },
  { name: 'Peru', timezone: 'America/Lima' },
  { name: 'Philippines', timezone: 'Asia/Manila' },
  { name: 'Poland', timezone: 'Europe/Warsaw' },
  { name: 'Portugal', timezone: 'Europe/Lisbon' },
  { name: 'Qatar', timezone: 'Asia/Qatar' },
  { name: 'Romania', timezone: 'Europe/Bucharest' },
  { name: 'Russia', timezone: 'Europe/Moscow' },
  { name: 'Rwanda', timezone: 'Africa/Kigali' },
  { name: 'Saint Kitts and Nevis', timezone: 'America/St_Kitts' },
  { name: 'Saint Lucia', timezone: 'America/St_Lucia' },
  { name: 'Saint Vincent and the Grenadines', timezone: 'America/St_Vincent' },
  { name: 'Samoa', timezone: 'Pacific/Apia' },
  { name: 'San Marino', timezone: 'Europe/San_Marino' },
  { name: 'São Tomé and Príncipe', timezone: 'Africa/Sao_Tome' },
  { name: 'Saudi Arabia', timezone: 'Asia/Riyadh' },
  { name: 'Senegal', timezone: 'Africa/Dakar' },
  { name: 'Serbia', timezone: 'Europe/Belgrade' },
  { name: 'Seychelles', timezone: 'Indian/Mahe' },
  { name: 'Sierra Leone', timezone: 'Africa/Freetown' },
  { name: 'Singapore', timezone: 'Asia/Singapore' },
  { name: 'Slovakia', timezone: 'Europe/Bratislava' },
  { name: 'Slovenia', timezone: 'Europe/Ljubljana' },
  { name: 'Solomon Islands', timezone: 'Pacific/Guadalcanal' },
  { name: 'Somalia', timezone: 'Africa/Mogadishu' },
  { name: 'South Africa', timezone: 'Africa/Johannesburg' },
  { name: 'South Korea', timezone: 'Asia/Seoul' },
  { name: 'South Sudan', timezone: 'Africa/Juba' },
  { name: 'Spain', timezone: 'Europe/Madrid' },
  { name: 'Sri Lanka', timezone: 'Asia/Colombo' },
  { name: 'Sudan', timezone: 'Africa/Khartoum' },
  { name: 'Suriname', timezone: 'America/Paramaribo' },
  { name: 'Sweden', timezone: 'Europe/Stockholm' },
  { name: 'Switzerland', timezone: 'Europe/Zurich' },
  { name: 'Syria', timezone: 'Asia/Damascus' },
  { name: 'Taiwan', timezone: 'Asia/Taipei' },
  { name: 'Tajikistan', timezone: 'Asia/Dushanbe' },
  { name: 'Tanzania', timezone: 'Africa/Dar_es_Salaam' },
  { name: 'Thailand', timezone: 'Asia/Bangkok' },
  { name: 'Timor-Leste', timezone: 'Asia/Dili' },
  { name: 'Togo', timezone: 'Africa/Lome' },
  { name: 'Tonga', timezone: 'Pacific/Tongatapu' },
  { name: 'Trinidad and Tobago', timezone: 'America/Port_of_Spain' },
  { name: 'Tunisia', timezone: 'Africa/Tunis' },
  { name: 'Turkey', timezone: 'Europe/Istanbul' },
  { name: 'Turkmenistan', timezone: 'Asia/Ashgabat' },
  { name: 'Tuvalu', timezone: 'Pacific/Funafuti' },
  { name: 'Uganda', timezone: 'Africa/Kampala' },
  { name: 'Ukraine', timezone: 'Europe/Kiev' },
  { name: 'United Arab Emirates', timezone: 'Asia/Dubai' },
  { name: 'United Kingdom', timezone: 'Europe/London' },
  { name: 'United States', timezone: 'America/New_York' },
  { name: 'Uruguay', timezone: 'America/Montevideo' },
  { name: 'Uzbekistan', timezone: 'Asia/Tashkent' },
  { name: 'Vanuatu', timezone: 'Pacific/Efate' },
  { name: 'Vatican City', timezone: 'Europe/Vatican' },
  { name: 'Venezuela', timezone: 'America/Caracas' },
  { name: 'Vietnam', timezone: 'Asia/Ho_Chi_Minh' },
  { name: 'Yemen', timezone: 'Asia/Aden' },
  { name: 'Zambia', timezone: 'Africa/Lusaka' },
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

const GOOGLE_GSI_INITIALIZED_KEY = '__bex_google_gsi_initialized__';
const GOOGLE_GSI_SCRIPT_LISTENER_BOUND_KEY = '__bex_google_gsi_script_listener_bound__';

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
  const [formLoading, setFormLoading] = useState(false);
  const [loginSuccess, setLoginSuccess] = useState(false);
  const recaptchaRef = useRef(null);
  const formRef = useRef(null);
  const [googleAuthReady, setGoogleAuthReady] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleLoadError, setGoogleLoadError] = useState(false);
  const { notify } = useToast();
  // confirmResult reserved for future Firebase phone auth integration

  // reCAPTCHA state (login only)
  const [captchaToken, setCaptchaToken] = useState('');
  const [captchaLoading, setCaptchaLoading] = useState(false);
  const [captchaError, setCaptchaError] = useState('');
  const reCaptchaSiteKey = import.meta.env.VITE_RECAPTCHA_SITE_KEY || '';
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
  const isRecaptchaConfigured = Boolean(reCaptchaSiteKey);
  const isGoogleConfigured = Boolean(googleClientId);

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

  useEffect(() => {
    setIsLogin(location.pathname === '/login');
    setIsVerifying(false);
    setPhoneMode(false);
    setIsForgotPassword(false);
    setIsResettingPassword(false);
    return () => {
      if (recaptchaRef.current?.reset) {
        recaptchaRef.current.reset();
      }
    };
  }, [location.pathname]);

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const googleBtnRef = useRef(null);

  // --- 2. Google Login ---
  const renderGoogleButton = useCallback(() => {
    if (!googleClientId || !window.google?.accounts?.id || !googleBtnRef.current) {
      return;
    }

    try {
      googleBtnRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: 'filled_black',
        size: 'large',
        type: 'standard',
        shape: 'rectangular',
        text: isLogin ? 'signin_with' : 'signup_with',
        logo_alignment: 'left',
        width: 380
      });
      setGoogleAuthReady(true);
    } catch (err) {
      console.error('Error rendering Google button:', err);
    }
  }, [googleClientId, isLogin]);

  const handleGoogleCredentialResponse = useCallback(async (response) => {
    setGoogleLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/google-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: response.credential })
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || 'Google login failed');
      }

      sessionStorage.setItem('token', data.token);
      sessionStorage.setItem('user', JSON.stringify(data.user));
      const userId = data.user?.id || data.user?._id;
      if (userId && data.dashStats) {
        try {
          sessionStorage.setItem(`dashStats_${userId}`, JSON.stringify(data.dashStats));
          localStorage.setItem(`dashStats_${userId}`, JSON.stringify(data.dashStats));
        } catch (e) {}
      }
      setAuth(true);
      setAdmin(data.user?.role === 'admin');
      notify('Signed in with Google successfully. Welcome to your dashboard.', 'success');
      navigate('/dashboard');
    } catch (error) {
      notify(error.message || 'Google login failed. Please try again.', 'error');
    } finally {
      setGoogleLoading(false);
    }
  }, [navigate, setAdmin, setAuth, notify]);

  const googleCallbackRef = useRef(handleGoogleCredentialResponse);
  useEffect(() => {
    googleCallbackRef.current = handleGoogleCredentialResponse;
  }, [handleGoogleCredentialResponse]);

  const initializeGoogleLogin = useCallback(() => {
    if (!googleClientId || !window.google?.accounts?.id) {
      return;
    }

    if (!window[GOOGLE_GSI_INITIALIZED_KEY]) {
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: (response) => {
          if (googleCallbackRef.current) {
            googleCallbackRef.current(response);
          }
        },
        auto_select: false,
        cancel_on_tap_outside: true
      });
      window[GOOGLE_GSI_INITIALIZED_KEY] = true;
    }

    renderGoogleButton();
  }, [googleClientId, renderGoogleButton]);

  const loadGoogleGsiScript = useCallback(() => {
    return new Promise((resolve, reject) => {
      const existingScript = document.getElementById('google-gsi-script');
      if (existingScript) {
        if (existingScript.dataset.loaded === 'true') {
          resolve();
          return;
        }

        if (existingScript.dataset.loadError === 'true') {
          reject(new Error('Google sign-in script failed to load previously.'));
          return;
        }

        existingScript.addEventListener('load', () => resolve(), { once: true });
        existingScript.addEventListener('error', () => reject(new Error('Failed to load Google sign-in script.')), { once: true });
        return;
      }

      const script = document.createElement('script');
      script.id = 'google-gsi-script';
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = () => {
        script.dataset.loaded = 'true';
        resolve();
      };
      script.onerror = () => {
        script.dataset.loadError = 'true';
        reject(new Error('Failed to load Google sign-in script.'));
      };
      document.body.appendChild(script);
    });
  }, []);

  useEffect(() => {
    if (!isGoogleConfigured) {
      return;
    }

    if (window.google?.accounts?.id) {
      initializeGoogleLogin();
    } else {
      loadGoogleGsiScript()
        .then(() => {
          if (window.google?.accounts?.id) {
            initializeGoogleLogin();
          }
        })
        .catch(err => {
          console.warn('Google GSI script load deferred:', err.message);
        });
    }
  }, [isGoogleConfigured, initializeGoogleLogin, loadGoogleGsiScript]);

  useEffect(() => {
    if (googleAuthReady) {
      renderGoogleButton();
    }
  }, [isLogin, googleAuthReady, renderGoogleButton]);

  const handleGoogleLogin = async () => {
    if (!googleClientId) {
      notify('Google login is not configured yet. Add VITE_GOOGLE_CLIENT_ID to frontend/.env.local.', 'error');
      return;
    }

    if (!window.google?.accounts?.id) {
      try {
        await loadGoogleGsiScript();
        initializeGoogleLogin();
      } catch (err) {
        setGoogleLoadError(true);
        notify('Google sign-in cannot load at this time. Please try again later.', 'error');
        return;
      }
    }

    if (googleBtnRef.current?.querySelector('div[role="button"], iframe')) {
      const btn = googleBtnRef.current.querySelector('div[role="button"], iframe');
      if (btn) {
        btn.click();
        return;
      }
    }

    setGoogleLoading(true);
    window.google.accounts.id.prompt((notification) => {
      setGoogleLoading(false);
      if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
        notify('Please click the Google Sign-In button directly or allow popups.', 'info');
      }
    });
  };

  // --- 3. Phone/SMS Login (requires Firebase SDK — coming soon) ---
  const handlePhoneSubmit = (e) => {
    e.preventDefault();
    notify('Phone SMS login is not yet configured. Please use email/password login.', 'info');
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
          
          const userObj = {
            ...(data.user || {}),
            name: data.user?.fullName || formData.email.split('@')[0],
            email: data.user?.email || formData.email,
            role: data.user?.role || 'user',
            isVerified: true
          };
          sessionStorage.setItem('user', JSON.stringify(userObj));
          const userId = userObj.id || userObj._id;
          if (userId && data.dashStats) {
            try {
              sessionStorage.setItem(`dashStats_${userId}`, JSON.stringify(data.dashStats));
              localStorage.setItem(`dashStats_${userId}`, JSON.stringify(data.dashStats));
            } catch (e) {}
          } else if (userId) {
            try {
              const existingCache = sessionStorage.getItem(`dashStats_${userId}`) || localStorage.getItem(`dashStats_${userId}`);
              const cachedStats = existingCache ? JSON.parse(existingCache) : {};
              const updated = { ...cachedStats, isVerified: true };
              sessionStorage.setItem(`dashStats_${userId}`, JSON.stringify(updated));
              localStorage.setItem(`dashStats_${userId}`, JSON.stringify(updated));
            } catch (e) {}
          }
          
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

  const handleResendCode = async () => {
    const emailToVerify = formData.email?.trim().toLowerCase();

    if (!emailToVerify) {
      alert('Please provide your email address before requesting another code.');
      return;
    }

    try {
      setFormLoading(true);
      const response = await fetch(`${API_BASE_URL}/api/resend-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailToVerify })
      });
      const data = await response.json();

      if (response.ok) {
        setVerificationCode('');
        alert(data.message || 'A fresh verification code has been sent.');
      } else {
        alert(data.message || 'Unable to resend the verification code.');
      }
    } catch (error) {
      alert('Unable to request another code: ' + error.message);
    } finally {
      setFormLoading(false);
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
      setFormLoading(true);
      const response = await fetch(`${API_BASE_URL}/api/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailToReset })
      });
      const data = await response.json();
      if (response.ok) {
        alert(data.message);
        setVerificationCode('');
        setFormData(prev => ({ ...prev, password: '' }));
        setIsForgotPassword(false);
        setIsResettingPassword(true);
      } else {
        alert(data.message || "Failed to send reset code.");
      }
    } catch (error) {
      alert("Reset request failed: " + error.message);
    } finally {
      setFormLoading(false);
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
      setFormLoading(true);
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
    } finally {
      setFormLoading(false);
    }
  };

  const submitAuthRequest = async (resolvedCaptchaToken = captchaToken) => {
    const url = isLogin ? `${API_BASE_URL}/api/login` : `${API_BASE_URL}/api/register`;

    try {
      if (isLogin) {
        setLoginLoading(true);
      } else {
        setFormLoading(true);
      }

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(isLogin ? { ...formData, captchaToken: resolvedCaptchaToken } : formData)
      });
      const data = await response.json();

      if (response.ok) {
        if (isLogin) {
          // Store session data immediately — no artificial delays
          sessionStorage.setItem('token', data.token);
          sessionStorage.setItem('user', JSON.stringify(data.user));
          const userId = data.user?.id || data.user?._id;
          if (userId && data.dashStats) {
            try {
              sessionStorage.setItem(`dashStats_${userId}`, JSON.stringify(data.dashStats));
              localStorage.setItem(`dashStats_${userId}`, JSON.stringify(data.dashStats));
            } catch (e) {}
          } else if (userId && data.user?.isVerified) {
            try {
              const existingCache = sessionStorage.getItem(`dashStats_${userId}`) || localStorage.getItem(`dashStats_${userId}`);
              if (existingCache) {
                const parsed = JSON.parse(existingCache);
                parsed.isVerified = true;
                sessionStorage.setItem(`dashStats_${userId}`, JSON.stringify(parsed));
                localStorage.setItem(`dashStats_${userId}`, JSON.stringify(parsed));
              }
            } catch (e) {}
          }
          setLoginLoading(false);
          setLoginSuccess(true);
          setAuth(true);
          setAdmin(data.user?.role === 'admin');
          if (data.securityAlert) {
            sessionStorage.setItem('securityAlert', JSON.stringify(data.securityAlert));
            showAppMessage(data.securityAlert.message, {
              title: data.securityAlert.title,
              type: 'security',
              duration: 10000,
              actionText: 'Open Settings',
              onAction: () => {
                sessionStorage.setItem('openSettingsAfterLogin', '1');
                navigate('/dashboard');
              }
            });
          }
          navigate('/dashboard');
        } else {
          setIsVerifying(true);
          setFormLoading(false);
        }
      } else if (data.unverified) {
        setLoginLoading(false);
        setFormLoading(false);
        if (data.email) {
          setFormData(prev => ({ ...prev, email: data.email }));
        }
        setIsVerifying(true);
        notify(data.message || 'Please enter the verification code sent to your email to activate your account.', 'info');
      } else {
        setLoginLoading(false);
        setFormLoading(false);
        alert(data.message || 'Access Denied');
      }
    } catch (error) {
      setLoginLoading(false);
      setFormLoading(false);
      alert(error?.message || 'Connection error. Please try again.');
    }
  };

  const handleCaptchaChange = (value) => {
    const token = value || '';
    setCaptchaToken(token);
    setCaptchaError('');
    setCaptchaLoading(false);
  };

  const handleCaptchaError = (err) => {
    console.error('reCAPTCHA error:', err || 'unknown error');
    setCaptchaError('reCAPTCHA could not verify you right now. Please refresh and try again.');
    setCaptchaLoading(false);
    setCaptchaToken('');
    if (recaptchaRef.current?.reset) recaptchaRef.current.reset();
  };

  const handleCaptchaExpired = () => {
    setCaptchaToken('');
    setCaptchaError('reCAPTCHA expired. Please try again.');
    setCaptchaLoading(false);
    if (recaptchaRef.current?.reset) recaptchaRef.current.reset();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (isLogin && isRecaptchaConfigured) {
      if (!recaptchaRef.current?.executeAsync) {
        setCaptchaError('reCAPTCHA is not ready. Refresh the page and try again.');
        alert('reCAPTCHA is not ready. Please refresh and retry.');
        return;
      }

      // Show the loading overlay immediately so users get instant feedback
      // while reCAPTCHA resolves in the background (can take 1-3 seconds)
      setLoginLoading(true);
      setCaptchaLoading(true);
      setCaptchaError('');
      setCaptchaToken('');

      // Do NOT reset the widget before every attempt — only reset on failure.
      // Resetting forces a new Google challenge round-trip every single login click.

      try {
        const token = await recaptchaRef.current.executeAsync();
        if (!token) {
          throw new Error('No reCAPTCHA token returned');
        }
        setCaptchaToken(token);
        await submitAuthRequest(token);
      } catch (err) {
        console.error('reCAPTCHA execute failed:', err);
        setLoginLoading(false);
        setCaptchaLoading(false);
        setCaptchaToken('');
        setCaptchaError('reCAPTCHA failed or timed out. Please try again.');
        // Reset the widget only after a real failure
        if (recaptchaRef.current?.reset) recaptchaRef.current.reset();
        alert('reCAPTCHA is unavailable right now. Please try again.');
      }
      return;
    }

    if (!isLogin && !allPasswordValid) {
      alert('Please meet all password requirements before signing up.');
      return;
    }

    await submitAuthRequest();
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

      {/* Generic Form Loading Overlay */}
      {formLoading && !loginLoading && (
        <div className="login-overlay">
          <div className="login-overlay-card">
            <div className="login-spinner"></div>
            <p className="login-overlay-text">Please wait...</p>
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
            <button type="submit" className="auth-btn" disabled={formLoading}>
              {formLoading ? 'Verifying...' : 'Verify Identity'}
            </button>
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'space-between', marginTop: '0.75rem' }}>
              <button
                type="button"
                className="toggle-link"
                onClick={() => {
                  setIsVerifying(false);
                  setVerificationCode('');
                }}
                disabled={formLoading}
                style={{ opacity: formLoading ? 0.5 : 1, pointerEvents: formLoading ? 'none' : 'auto' }}
              >
                Back
              </button>
              <button type="button" className="toggle-link" onClick={handleResendCode} disabled={formLoading}>
                {formLoading ? 'Requesting...' : 'Request Another Code'}
              </button>
            </div>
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
            <button type="submit" className="auth-btn" disabled={formLoading}>
              {formLoading ? 'Updating...' : 'Update Password'}
            </button>
            <button type="button" className="toggle-link" onClick={() => setIsResettingPassword(false)} disabled={formLoading} style={{ opacity: formLoading ? 0.5 : 1, pointerEvents: formLoading ? 'none' : 'auto' }}>
              Back to Login
            </button>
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
            <button type="submit" className="auth-btn" disabled={formLoading}>
              {formLoading ? 'Sending...' : 'Send Reset Code'}
            </button>
            <button type="button" className="toggle-link" onClick={() => setIsForgotPassword(false)} disabled={formLoading} style={{ opacity: formLoading ? 0.5 : 1, pointerEvents: formLoading ? 'none' : 'auto' }}>
              Return to Login
            </button>
          </form>
        ) : phoneMode ? (
          <form onSubmit={handlePhoneSubmit} className="auth-form">
            <div className="form-group">
              <div className="input-with-icon">
                <Smartphone className="input-icon" size={18} />
                <input
                  type="tel"
                  placeholder="+1 000 000 0000"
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
          <form ref={formRef} onSubmit={handleSubmit} className="auth-form">
            {!isLogin && (
              <div className="form-group">
                <div className="input-with-icon">
                  <User className="input-icon" size={18} />
                  <input
                    type="text"
                    name="fullName"
                    autoComplete="name"
                    placeholder="Full Name"
                    className="auth-input"
                    onChange={handleChange}
                    required
                  />
                </div>
              </div>
            )}
            <div className="form-group">
              <div className="input-with-icon">
                <Mail className="input-icon" size={18} />
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  inputMode="email"
                  placeholder="Network Email"
                  className="auth-input"
                  onChange={handleChange}
                  required
                />
              </div>
            </div>
            <div className="form-group">
              <div className="input-with-icon">
                <Lock className="input-icon" size={18} />
                <input 
                  type={showPassword ? "text" : "password"} 
                  name="password" 
                  autoComplete={isLogin ? "current-password" : "new-password"}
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
            {/* reCAPTCHA v3 — login only */}
            {isLogin && isRecaptchaConfigured && (
              <div className={`recaptcha-box ${captchaLoading ? 'loading' : ''}`}>
                <div className="recaptcha-inline-copy">
                  <span className="recaptcha-label">Security verification</span>
                  <span className="recaptcha-sub">Protected by Google reCAPTCHA</span>
                </div>
                <ReCAPTCHA
                  ref={recaptchaRef}
                  sitekey={reCaptchaSiteKey}
                  size="invisible"
                  badge="bottomright"
                  theme="dark"
                  onChange={handleCaptchaChange}
                  onExpired={handleCaptchaExpired}
                  onErrored={handleCaptchaError}
                />
                {captchaError && <p className="recaptcha-error">{captchaError}</p>}
              </div>
            )}
            {isLogin && !isRecaptchaConfigured && (
              <div className="recaptcha-box recaptcha-disabled">
                <div className="recaptcha-inline-copy">
                  <span className="recaptcha-label">Security verification</span>
                  <span className="recaptcha-sub">reCAPTCHA is not configured. Login will proceed without CAPTCHA.</span>
                </div>
              </div>
            )}
            <button type="submit" className="auth-btn" disabled={loginLoading || formLoading}>
              <span>{isLogin ? (loginLoading ? 'Logging In...' : 'Login') : (formLoading ? 'Signing Up...' : 'Sign Up')}</span>
              <ArrowRight size={18} />
            </button>
          </form>
        )}

        {!isVerifying && !phoneMode && !isForgotPassword && !isResettingPassword && (
          <>
            <div className="auth-divider"><span>Or continue with</span></div>
            <div className="social-login-group" style={{ flexDirection: 'column', gap: '10px' }}>
              {isGoogleConfigured ? (
                <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <div
                    ref={googleBtnRef}
                    id="google-signin-btn-container"
                    style={{ width: '100%', minHeight: '44px', display: 'flex', justifyContent: 'center', marginBottom: '2px' }}
                  />
                  {!googleAuthReady && (
                    <button type="button" className="social-btn" onClick={handleGoogleLogin} disabled={googleLoading}>
                      <GoogleIcon /> {googleLoading ? (isLogin ? 'Signing in...' : 'Signing up...') : (isLogin ? 'Sign in with Google' : 'Sign up with Google')}
                    </button>
                  )}
                </div>
              ) : (
                <button type="button" className="social-btn disabled" disabled>
                  <GoogleIcon /> Google (Not configured)
                </button>
              )}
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

