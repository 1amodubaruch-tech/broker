import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

// Supported languages
export const SUPPORTED_LANGUAGES = [
  { code: 'en', name: 'English', flag: '🇬🇧', nativeName: 'English' },
  { code: 'af', name: 'Afrikaans', flag: '🇿🇦', nativeName: 'Afrikaans' },
  { code: 'sq', name: 'Albanian', flag: '🇦🇱', nativeName: 'Shqip' },
  { code: 'am', name: 'Amharic', flag: '🇪🇹', nativeName: 'አማርኛ' },
  { code: 'ar', name: 'Arabic', flag: '🇸🇦', nativeName: 'العربية' },
  { code: 'hy', name: 'Armenian', flag: '🇦🇲', nativeName: 'Հայերեն' },
  { code: 'az', name: 'Azerbaijani', flag: '🇦🇿', nativeName: 'Azərbaycanca' },
  { code: 'eu', name: 'Basque', flag: '🇪🇸', nativeName: 'Euskara' },
  { code: 'be', name: 'Belarusian', flag: '🇧🇾', nativeName: 'Беларуская' },
  { code: 'bn', name: 'Bengali', flag: '🇧🇩', nativeName: 'বাংলা' },
  { code: 'bs', name: 'Bosnian', flag: '🇧🇦', nativeName: 'Bosanski' },
  { code: 'bg', name: 'Bulgarian', flag: '🇧🇬', nativeName: 'Български' },
  { code: 'ca', name: 'Catalan', flag: '🇪🇸', nativeName: 'Català' },
  { code: 'ceb', name: 'Cebuano', flag: '🇵🇭', nativeName: 'Cebuano' },
  { code: 'ny', name: 'Chichewa', flag: '🇲🇼', nativeName: 'ChiCheŵa' },
  { code: 'zh', name: 'Chinese', flag: '🇨🇳', nativeName: '中文' },
  { code: 'co', name: 'Corsican', flag: '🇫🇷', nativeName: 'Corsu' },
  { code: 'hr', name: 'Croatian', flag: '🇭🇷', nativeName: 'Hrvatski' },
  { code: 'cs', name: 'Czech', flag: '🇨🇿', nativeName: 'Čeština' },
  { code: 'da', name: 'Danish', flag: '🇩🇰', nativeName: 'Dansk' },
  { code: 'nl', name: 'Dutch', flag: '🇳🇱', nativeName: 'Nederlands' },
  { code: 'eo', name: 'Esperanto', flag: '🌍', nativeName: 'Esperanto' },
  { code: 'et', name: 'Estonian', flag: '🇪🇪', nativeName: 'Eesti' },
  { code: 'tl', name: 'Filipino', flag: '🇵🇭', nativeName: 'Filipino' },
  { code: 'fi', name: 'Finnish', flag: '🇫🇮', nativeName: 'Suomi' },
  { code: 'fr', name: 'French', flag: '🇫🇷', nativeName: 'Français' },
  { code: 'fy', name: 'Frisian', flag: '🇳🇱', nativeName: 'Frysk' },
  { code: 'gl', name: 'Galician', flag: '🇪🇸', nativeName: 'Galego' },
  { code: 'ka', name: 'Georgian', flag: '🇬🇪', nativeName: 'ქართული' },
  { code: 'de', name: 'German', flag: '🇩🇪', nativeName: 'Deutsch' },
  { code: 'el', name: 'Greek', flag: '🇬🇷', nativeName: 'Ελληνικά' },
  { code: 'gu', name: 'Gujarati', flag: '🇮🇳', nativeName: 'ગુજરાતી' },
  { code: 'ht', name: 'Haitian Creole', flag: '🇭🇹', nativeName: 'Kreyòl Ayisyen' },
  { code: 'ha', name: 'Hausa', flag: '🇳🇬', nativeName: 'Hausa' },
  { code: 'haw', name: 'Hawaiian', flag: '🇺🇸', nativeName: 'ʻŌlelo Hawaiʻi' },
  { code: 'iw', name: 'Hebrew', flag: '🇮🇱', nativeName: 'עברית' },
  { code: 'hi', name: 'Hindi', flag: '🇮🇳', nativeName: 'हिन्दी' },
  { code: 'hmn', name: 'Hmong', flag: '🇺🇸', nativeName: 'Hmoob' },
  { code: 'hu', name: 'Hungarian', flag: '🇭🇺', nativeName: 'Magyar' },
  { code: 'is', name: 'Icelandic', flag: '🇮🇸', nativeName: 'Íslenska' },
  { code: 'ig', name: 'Igbo', flag: '🇳🇬', nativeName: 'Igbo' },
  { code: 'id', name: 'Indonesian', flag: '🇮🇩', nativeName: 'Bahasa Indonesia' },
  { code: 'ga', name: 'Irish', flag: '🇮🇪', nativeName: 'Gaeilge' },
  { code: 'it', name: 'Italian', flag: '🇮🇹', nativeName: 'Italiano' },
  { code: 'ja', name: 'Japanese', flag: '🇯🇵', nativeName: '日本語' },
  { code: 'jw', name: 'Javanese', flag: '🇮🇩', nativeName: 'Basa Jawa' },
  { code: 'kn', name: 'Kannada', flag: '🇮🇳', nativeName: 'ಕನ್ನಡ' },
  { code: 'kk', name: 'Kazakh', flag: '🇰🇿', nativeName: 'Қазақша' },
  { code: 'km', name: 'Khmer', flag: '🇰🇭', nativeName: 'ខ្មែរ' },
  { code: 'ko', name: 'Korean', flag: '🇰🇷', nativeName: '한국어' },
  { code: 'ku', name: 'Kurdish', flag: '🇹🇷', nativeName: 'Kurdî' },
  { code: 'ky', name: 'Kyrgyz', flag: '🇰🇬', nativeName: 'Кыргызча' },
  { code: 'lo', name: 'Lao', flag: '🇱🇦', nativeName: 'ລາວ' },
  { code: 'la', name: 'Latin', flag: '🏛️', nativeName: 'Latina' },
  { code: 'lv', name: 'Latvian', flag: '🇱🇻', nativeName: 'Latviešu' },
  { code: 'lt', name: 'Lithuanian', flag: '🇱🇹', nativeName: 'Lietuvių' },
  { code: 'lb', name: 'Luxembourgish', flag: '🇱🇺', nativeName: 'Lëtzebuergesch' },
  { code: 'mk', name: 'Macedonian', flag: '🇲🇰', nativeName: 'Македонски' },
  { code: 'mg', name: 'Malagasy', flag: '🇲🇬', nativeName: 'Malagasy' },
  { code: 'ms', name: 'Malay', flag: '🇲🇾', nativeName: 'Bahasa Melayu' },
  { code: 'ml', name: 'Malayalam', flag: '🇮🇳', nativeName: 'മലയാളം' },
  { code: 'mt', name: 'Maltese', flag: '🇲🇹', nativeName: 'Malti' },
  { code: 'mi', name: 'Maori', flag: '🇳🇿', nativeName: 'Māori' },
  { code: 'mr', name: 'Marathi', flag: '🇮🇳', nativeName: 'मराठी' },
  { code: 'mn', name: 'Mongolian', flag: '🇲🇳', nativeName: 'Монгол' },
  { code: 'my', name: 'Myanmar', flag: '🇲🇲', nativeName: 'မြန်မာ' },
  { code: 'ne', name: 'Nepali', flag: '🇳🇵', nativeName: 'नेपाली' },
  { code: 'no', name: 'Norwegian', flag: '🇳🇴', nativeName: 'Norsk' },
  { code: 'ps', name: 'Pashto', flag: '🇦🇫', nativeName: 'پښتو' },
  { code: 'fa', name: 'Persian', flag: '🇮🇷', nativeName: 'فارسی' },
  { code: 'pl', name: 'Polish', flag: '🇵🇱', nativeName: 'Polski' },
  { code: 'pt', name: 'Portuguese', flag: '🇵🇹', nativeName: 'Português' },
  { code: 'pa', name: 'Punjabi', flag: '🇮🇳', nativeName: 'ਪੰਜਾਬੀ' },
  { code: 'ro', name: 'Romanian', flag: '🇷🇴', nativeName: 'Română' },
  { code: 'ru', name: 'Russian', flag: '🇷🇺', nativeName: 'Русский' },
  { code: 'sd', name: 'Sindhi', flag: '🇵🇰', nativeName: 'سنڌي' },
  { code: 'si', name: 'Sinhala', flag: '🇱🇰', nativeName: 'සිංහල' },
  { code: 'sk', name: 'Slovak', flag: '🇸🇰', nativeName: 'Slovenčina' },
  { code: 'sl', name: 'Slovenian', flag: '🇸🇮', nativeName: 'Slovenščina' },
  { code: 'so', name: 'Somali', flag: '🇸🇴', nativeName: 'Soomaali' },
  { code: 'es', name: 'Spanish', flag: '🇪🇸', nativeName: 'Español' },
  { code: 'su', name: 'Sundanese', flag: '🇮🇩', nativeName: 'Basa Sunda' },
  { code: 'sw', name: 'Swahili', flag: '🇰🇪', nativeName: 'Kiswahili' },
  { code: 'sv', name: 'Swedish', flag: '🇸🇪', nativeName: 'Svenska' },
  { code: 'tg', name: 'Tajik', flag: '🇹🇯', nativeName: 'Тоҷикӣ' },
  { code: 'ta', name: 'Tamil', flag: '🇮🇳', nativeName: 'தமிழ்' },
  { code: 'te', name: 'Telugu', flag: '🇮🇳', nativeName: 'తెలుగు' },
  { code: 'th', name: 'Thai', flag: '🇹🇭', nativeName: 'ไทย' },
  { code: 'tr', name: 'Turkish', flag: '🇹🇷', nativeName: 'Türkçe' },
  { code: 'uk', name: 'Ukrainian', flag: '🇺🇦', nativeName: 'Українська' },
  { code: 'ur', name: 'Urdu', flag: '🇵🇰', nativeName: 'اردو' },
  { code: 'ug', name: 'Uyghur', flag: '🇨🇳', nativeName: 'ئۇيغۇرچە' },
  { code: 'uz', name: 'Uzbek', flag: '🇺🇿', nativeName: 'Oʻzbek' },
  { code: 'vi', name: 'Vietnamese', flag: '🇻🇳', nativeName: 'Tiếng Việt' },
  { code: 'cy', name: 'Welsh', flag: '🇬🇧', nativeName: 'Cymraeg' },
  { code: 'xh', name: 'Xhosa', flag: '🇿🇦', nativeName: 'isiXhosa' },
  { code: 'yi', name: 'Yiddish', flag: '🇮🇱', nativeName: 'ייִדיש' },
  { code: 'yo', name: 'Yoruba', flag: '🇳🇬', nativeName: 'Yorùbá' },
  { code: 'zu', name: 'Zulu', flag: '🇿🇦', nativeName: 'isiZulu' },
];

const LanguageContext = createContext();

export const LanguageProvider = ({ children }) => {
  const [language, setLanguageState] = useState(
    localStorage.getItem('site-language') || 'en'
  );
  const [isTranslating, setIsTranslating] = useState(false);

  const applyGoogleTranslate = useCallback((langCode) => {
    if (langCode === 'en') {
      // Restore original - reload without translate cookie
      const iframe = document.querySelector('.goog-te-banner-frame');
      if (iframe) {
        const restoreBtn = iframe.contentDocument?.querySelector('.goog-te-banner-content button:last-child');
        if (restoreBtn) restoreBtn.click();
      }
      // Reset by removing translate element and reloading
      document.cookie = 'googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
      document.cookie = 'googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=' + window.location.hostname;
      window.location.reload();
      return;
    }
    // Set cookie for Google Translate
    document.cookie = `googtrans=/en/${langCode}; path=/`;
    document.cookie = `googtrans=/en/${langCode}; path=/; domain=${window.location.hostname}`;
    
    // Trigger Google Translate if loaded
    const select = document.querySelector('.goog-te-combo');
    if (select) {
      select.value = langCode;
      select.dispatchEvent(new Event('change'));
    } else {
      // Fallback: reload with translate
      window.location.reload();
    }
  }, []);

  const setLanguage = useCallback((code) => {
    setIsTranslating(true);
    setLanguageState(code);
    localStorage.setItem('site-language', code);
    setTimeout(() => {
      applyGoogleTranslate(code);
      setIsTranslating(false);
    }, 300);
  }, [applyGoogleTranslate]);

  // Inject Google Translate script
  useEffect(() => {
    if (document.getElementById('google-translate-script')) return;

    // Suppress the Chrome native-translate vs custom-widget conflict error.
    // Chrome's extension tries to find a context menu item 'translate-page' that
    // the Google Translate widget has removed, throwing an uncaught error.
    const handleUnhandledRejection = (event) => {
      const reason = event?.reason;
      const msg = (reason && (reason.message || reason.stack || reason)) + '';
      if (msg.includes('translate-page') || msg.includes('Cannot find menu item')) {
        event.preventDefault();
        if (event.stopImmediatePropagation) event.stopImmediatePropagation();
      }
    };
    window.addEventListener('unhandledrejection', handleUnhandledRejection, true);

    const prevOnError = window.onerror;
    window.onerror = (message, source, lineno, colno, error) => {
      const str = (message || '') + ' ' + (error ? (error.message || error.stack || error) : '');
      if (str.includes('translate-page') || str.includes('Cannot find menu item')) {
        return true; // suppress — safe to ignore
      }
      return prevOnError ? prevOnError(message, source, lineno, colno, error) : false;
    };

    window.googleTranslateElementInit = () => {
      try {
        new window.google.translate.TranslateElement(
          {
            pageLanguage: 'en',
            autoDisplay: false,
            includedLanguages: SUPPORTED_LANGUAGES.map(l => l.code).join(','),
          },
          'google_translate_element'
        );
      } catch (e) {
        // silently ignore widget init errors
      }
    };

    const script = document.createElement('script');
    script.id = 'google-translate-script';
    script.src = '//translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
    script.async = true;
    document.head.appendChild(script);

    // Apply saved language after script loads
    script.onload = () => {
      const savedLang = localStorage.getItem('site-language');
      if (savedLang && savedLang !== 'en') {
        setTimeout(() => applyGoogleTranslate(savedLang), 800);
      }
    };

    return () => {
      window.removeEventListener('unhandledrejection', handleUnhandledRejection, true);
    };
  }, [applyGoogleTranslate]);

  const currentLang = SUPPORTED_LANGUAGES.find(l => l.code === language) || SUPPORTED_LANGUAGES[0];

  return (
    <LanguageContext.Provider value={{ language, setLanguage, currentLang, isTranslating, SUPPORTED_LANGUAGES }}>
      {/* Hidden Google Translate Element */}
      <div id="google_translate_element" style={{ display: 'none' }}></div>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useLanguage must be within LanguageProvider');
  return context;
};
