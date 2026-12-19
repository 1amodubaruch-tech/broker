import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useToast } from './context/ToastContext';
import './App.css'; 

import Home from './pages/Home';
import AuthContainer from './pages/AuthContainer';
import Dashboard from './pages/Dashboard';
import AdminDashboard from './pages/AdminDashboard';
import AdminAccessPortal from './pages/AdminAccessPortal';
import PublicMarket from './pages/PublicMarket';
import Terms from './pages/Terms';
import Privacy from './pages/privacy';
import Features from './pages/Features';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ChatWidget from './components/ChatWidget';
import LogoLoader from './components/LogoLoader';

function AppContent({ isAuth, setIsAuth, isAdmin, setIsAdmin, handleSetAuth, handleSetAdmin }) {
  const location = useLocation();
  const hideHeaderFooter = location.pathname.startsWith('/dashboard') || location.pathname.startsWith('/admin-terminal');
  const isAdminRoute = location.pathname.startsWith('/admin-terminal') || location.pathname.startsWith('/bx-admin');

  let adminPortalGranted = sessionStorage.getItem('adminPortalAccess') === 'true';
  let storedUser = null;
  try {
    storedUser = JSON.parse(sessionStorage.getItem('user') || 'null');
  } catch {
    storedUser = null;
  }
  const isAdminSession = storedUser?.role === 'admin';

  return (
    <div className="app-container">
      {!hideHeaderFooter && <Navbar />}
      <div className="main-content">
        <Routes>
          {/* Public Routes */}
          <Route path="/" element={<Home />} />
          <Route path="/markets" element={<PublicMarket />} />
          <Route path="/features" element={<Features />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/privacy" element={<Privacy />} />

          {/* Auth Routes */}
          <Route
            path="/login"
            element={
              isAuth
                ? <Navigate to="/dashboard" replace />
                : <AuthContainer setAuth={handleSetAuth} setAdmin={handleSetAdmin} />
            }
          />
          <Route
            path="/register"
            element={
              isAuth
                ? <Navigate to="/dashboard" replace />
                : <AuthContainer setAuth={handleSetAuth} setAdmin={handleSetAdmin} />
            }
          />

          {/* Protected User Dashboard */}
          <Route
            path="/dashboard"
            element={
              isAuth
                ? <Dashboard setAuth={handleSetAuth} />
                : <Navigate to="/login" replace />
            }
          />

          {/* Hidden Admin Portal - Secret Access Gate */}
          <Route
            path="/bx-admin-secure-access-portal-v2024"
            element={<AdminAccessPortal />}
          />

          {/* Protected Admin Terminal Dashboard - Requires Portal Password Only */}
          <Route
            path="/admin-terminal-dashboard"
            element={
              adminPortalGranted || isAdminSession
                ? <AdminDashboard />
                : <Navigate to="/bx-admin-secure-access-portal-v2024" replace />
            }
          />

          {/* Fallback - hide old /admin route */}
          <Route path="/admin" element={<Navigate to="/" replace />} />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
      {!hideHeaderFooter && <Footer />}
      {!isAdminRoute && <ChatWidget />}
    </div>
  );
}

function App() {
  const [isAuth, setIsAuth] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const { notify } = useToast();

  useEffect(() => {
    const token = sessionStorage.getItem('token');
    const user = sessionStorage.getItem('user');
    if (token && user) {
      try {
        const parsed = JSON.parse(user);
        setIsAuth(true);
        setIsAdmin(parsed.role === 'admin');
      } catch {
        setIsAuth(false);
        setIsAdmin(false);
      }
    }
    setIsLoading(false);
  }, [notify]);

  // Inactivity timeout: 10 minutes
  useEffect(() => {
    let inactivityTimer;

    const handleLogout = () => {
      if (isAuth) {
        sessionStorage.removeItem('token');
        sessionStorage.removeItem('user');
        setIsAuth(false);
        setIsAdmin(false);
        notify('You have been signed out due to inactivity.', 'info');
      }
    };

    const resetTimer = () => {
      clearTimeout(inactivityTimer);
      if (isAuth) {
        // 10 minutes = 10 * 60 * 1000 ms
        inactivityTimer = setTimeout(handleLogout, 10 * 60 * 1000);
      }
    };

    if (isAuth) {
      window.addEventListener('mousemove', resetTimer);
      window.addEventListener('mousedown', resetTimer);
      window.addEventListener('keydown', resetTimer);
      window.addEventListener('touchstart', resetTimer);
      window.addEventListener('click', resetTimer);
      window.addEventListener('scroll', resetTimer);

      resetTimer(); // Start timer on login
    }

    return () => {
      clearTimeout(inactivityTimer);
      window.removeEventListener('mousemove', resetTimer);
      window.removeEventListener('mousedown', resetTimer);
      window.removeEventListener('keydown', resetTimer);
      window.removeEventListener('touchstart', resetTimer);
      window.removeEventListener('click', resetTimer);
      window.removeEventListener('scroll', resetTimer);
    };
  }, [isAuth]);

  const handleSetAuth = (val) => setIsAuth(val);
  const handleSetAdmin = (val) => setIsAdmin(val);

  if (isLoading) {
    return <LogoLoader fullScreen text="Initializing BEx Secure Terminal" subtext="Securing encrypted trading session..." />;
  }

  return (
    <Router>
      <AppContent 
        isAuth={isAuth} 
        setIsAuth={setIsAuth} 
        isAdmin={isAdmin} 
        setIsAdmin={setIsAdmin} 
        handleSetAuth={handleSetAuth} 
        handleSetAdmin={handleSetAdmin} 
      />
    </Router>
  );
}

export default App;