import React from 'react';
import './LogoLoader.css';
import logo from '../assets/logo.png';

const LogoLoader = ({
  size = 'md', // 'sm' | 'md' | 'lg' | 'xl'
  text = 'Loading...',
  subtext = '',
  fullScreen = false,
  className = ''
}) => {
  return (
    <div className={`bex-loader-container ${fullScreen ? 'fullscreen' : ''} ${className}`}>
      <div className={`bex-loader-core size-${size}`}>
        {/* Ambient atmospheric glow */}
        <div className="bex-loader-ambient-glow"></div>

        {/* Outer pulsing beacon ring */}
        <div className="bex-loader-pulse-ring"></div>

        {/* Primary gradient spinner ring */}
        <div className="bex-loader-spin-ring"></div>

        {/* Secondary counter-rotating accent ring */}
        <div className="bex-loader-spin-ring-reverse"></div>

        {/* Center floating logo badge */}
        <div className="bex-loader-logo-badge">
          <img src={logo} alt="BEx Logo" className="bex-loader-logo-img" />
        </div>
      </div>

      {text && (
        <div className="bex-loader-meta">
          <div className="bex-loader-text">
            <span>{text}</span>
            <span className="bex-loader-dots">
              <span>.</span><span>.</span><span>.</span>
            </span>
          </div>
          {subtext && <div className="bex-loader-subtext">{subtext}</div>}
          <div className="bex-loader-progress-track">
            <div className="bex-loader-progress-bar"></div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LogoLoader;
