import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

// Supported languages
export const SUPPORTED_LANGUAGES = [
  { code: 'en', name: 'English', flag: '🇬🇧', nativeName: 'English' },
  { code: 'fr', name: 'French', flag: '🇫🇷', nativeName: 'Français' },
  { code: 'es', name: 'Spanish', flag: '🇪🇸', nativeName: 'Español' },
  { code: 'ar', name: 'Arabic', flag: '🇸🇦', nativeName: 'العربية' },
  { code: 'de', name: 'German', flag: '🇩🇪', nativeName: 'Deutsch' },
  { code: 'pt', name: 'Portuguese', flag: '🇧🇷', nativeName: 'Português' },
  { code: 'zh', name: 'Chinese', flag: '🇨🇳', nativeName: '中文' },
  { code: 'ja', name: 'Japanese', flag: '🇯🇵', nativeName: '日本語' },
  { code: 'ru', name: 'Russian', flag: '🇷🇺', nativeName: 'Русский' },
  { code: 'hi', name: 'Hindi', flag: '🇮🇳', nativeName: 'हिन्दी' },
  { code: 'tr', name: 'Turkish', flag: '🇹🇷', nativeName: 'Türkçe' },
  { code: 'ko', name: 'Korean', flag: '🇰🇷', nativeName: '한국어' },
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

    window.googleTranslateElementInit = () => {
      new window.google.translate.TranslateElement(
        {
          pageLanguage: 'en',
          autoDisplay: false,
          includedLanguages: SUPPORTED_LANGUAGES.map(l => l.code).join(','),
        },
        'google_translate_element'
      );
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
