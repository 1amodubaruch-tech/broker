import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Menu, X, Sun, Moon, Globe, ChevronDown } from 'lucide-react';
import './Navbar.css';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import logo from '../assets/logo.png';

const Navbar = () => {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const langMenuRef = useRef(null);

  const { theme, setTheme } = useTheme();
  const { currentLang, setLanguage, SUPPORTED_LANGUAGES, isTranslating } = useLanguage();
  const [mobileLangOpen, setMobileLangOpen] = useState(false);
  const isDark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);

  const toggleTheme = () => {
    setTheme(isDark ? 'light' : 'dark');
  };

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 50);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Close lang menu on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (langMenuRef.current && !langMenuRef.current.contains(e.target)) {
        setLangMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLangSelect = (code) => {
    setLanguage(code);
    setLangMenuOpen(false);
  };

  return (
    <nav className={`public-navbar ${scrolled ? 'scrolled' : ''}`}>
      <div className="navbar-container">
        <Link to="/" className="navbar-brand">
          <img src={logo} alt="BEX Broker" className="navbar-logo" />
        </Link>

        {/* Desktop Menu */}
        <div className="navbar-links">
          <Link to="/" className="nav-link">Home</Link>
          <Link to="/markets" className="nav-link">Markets</Link>
          <Link to="/features" className="nav-link">Features</Link>
          <a href="#about" className="nav-link">About Us</a>
        </div>

        <div className="navbar-actions">
          {/* Language Selector */}
          <div className="lang-selector" ref={langMenuRef}>
            <button
              className={`lang-toggle-btn ${langMenuOpen ? 'open' : ''}`}
              onClick={() => setLangMenuOpen(!langMenuOpen)}
              aria-label="Select Language"
              title="Change Language"
            >
              {isTranslating ? (
                <span className="lang-spinner"></span>
              ) : (
                <>
                  <Globe size={16} className="lang-globe-icon" />
                  <span className="lang-current-flag">{currentLang.flag}</span>
                  <span className="lang-current-code">{currentLang.code.toUpperCase()}</span>
                  <ChevronDown size={14} className={`lang-chevron ${langMenuOpen ? 'rotated' : ''}`} />
                </>
              )}
            </button>

            <div className={`lang-dropdown ${langMenuOpen ? 'open' : ''}`}>
              <div className="lang-dropdown-header">
                <Globe size={14} />
                Select Language
              </div>
              <div className="lang-dropdown-grid">
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <button
                    key={lang.code}
                    className={`lang-option ${currentLang.code === lang.code ? 'active' : ''}`}
                    onClick={() => handleLangSelect(lang.code)}
                  >
                    <span className="lang-flag">{lang.flag}</span>
                    <span className="lang-name">{lang.nativeName}</span>
                    {currentLang.code === lang.code && (
                      <span className="lang-check">✓</span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Theme Toggle */}
          <button className="theme-toggle-btn" onClick={toggleTheme} aria-label="Toggle Theme">
            {isDark ? <Sun size={20} /> : <Moon size={20} />}
          </button>

          <Link to="/login" className="btn-nav-login">Sign In</Link>
          <Link to="/register" className="btn-nav-register">Get Started</Link>
        </div>

        {/* Mobile Menu Toggle */}
        <button className="mobile-menu-btn" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
          {mobileMenuOpen ? <X size={28} /> : <Menu size={28} />}
        </button>
      </div>

      {/* Mobile Menu Dropdown */}
      <div className={`mobile-menu ${mobileMenuOpen ? 'open' : ''}`}>
        <Link to="/" className="mobile-link" onClick={() => setMobileMenuOpen(false)}>Home</Link>
        <Link to="/markets" className="mobile-link" onClick={() => setMobileMenuOpen(false)}>Markets</Link>
        <Link to="/features" className="mobile-link" onClick={() => setMobileMenuOpen(false)}>Features</Link>
        <a href="#about" className="mobile-link" onClick={() => setMobileMenuOpen(false)}>About Us</a>
        <div className="mobile-actions">
          <div className="mobile-theme-toggle">
            <span>{isDark ? 'Light Mode' : 'Dark Mode'}</span>
            <button className="theme-toggle-btn" onClick={toggleTheme} aria-label="Toggle Theme">
              {isDark ? <Sun size={20} /> : <Moon size={20} />}
            </button>
          </div>

          {/* Mobile Language Row */}
          <div className="mobile-lang-row">
            <button
              type="button"
              className={`mobile-lang-toggle ${mobileLangOpen ? 'open' : ''}`}
              onClick={() => setMobileLangOpen((prev) => !prev)}
              aria-expanded={mobileLangOpen}
            >
              <span className="mobile-lang-label"><Globe size={16} /> Language</span>
              <span className="mobile-lang-selected">{currentLang.nativeName}</span>
              <ChevronDown className={`mobile-lang-toggle-icon ${mobileLangOpen ? 'open' : ''}`} />
            </button>

            <div className={`mobile-lang-grid ${mobileLangOpen ? 'open' : ''}`}>
              {SUPPORTED_LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  className={`mobile-lang-btn ${currentLang.code === lang.code ? 'active' : ''}`}
                  onClick={() => { handleLangSelect(lang.code); setMobileMenuOpen(false); setMobileLangOpen(false); }}
                >
                  {lang.flag} {lang.nativeName}
                </button>
              ))}
            </div>
          </div>

          <Link to="/login" className="btn-nav-login mobile-full-btn" onClick={() => setMobileMenuOpen(false)}>Sign In</Link>
          <Link to="/register" className="btn-nav-register mobile-full-btn" onClick={() => setMobileMenuOpen(false)}>Get Started</Link>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
