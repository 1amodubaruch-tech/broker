import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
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

function AppContent({ isAuth, setIsAuth, isAdmin, setIsAdmin, handleSetAuth, handleSetAdmin }) {
  const location = useLocation();
  const hideHeaderFooter = location.pathname.startsWith('/dashboard') || location.pathname.startsWith('/admin-terminal');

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

          {/* Protected Admin Terminal Dashboard - Requires Password */}
          <Route
            path="/admin-terminal-dashboard"
            element={
              isAuth && isAdmin && sessionStorage.getItem('adminPortalAccess') === 'true'
                ? <AdminDashboard />
                : isAuth && isAdmin
                  ? <Navigate to="/bx-admin-secure-access-portal-v2024" replace />
                  : <Navigate to="/login" replace />
            }
          />

          {/* Fallback - hide old /admin route */}
          <Route path="/admin" element={<Navigate to="/" replace />} />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
      {!hideHeaderFooter && <Footer />}
    </div>
  );
}

function App() {
  const [isAuth, setIsAuth] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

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
  }, []);

  // Inactivity timeout: 15 minutes
  useEffect(() => {
    let inactivityTimer;

    const handleLogout = () => {
      if (isAuth) {
        sessionStorage.removeItem('token');
        sessionStorage.removeItem('user');
        setIsAuth(false);
        setIsAdmin(false);
        alert("You have been signed out due to inactivity.");
      }
    };

    const resetTimer = () => {
      clearTimeout(inactivityTimer);
      if (isAuth) {
        // 15 minutes = 15 * 60 * 1000 ms
        inactivityTimer = setTimeout(handleLogout, 15 * 60 * 1000);
      }
    };

    if (isAuth) {
      window.addEventListener('mousemove', resetTimer);
      window.addEventListener('keypress', resetTimer);
      window.addEventListener('click', resetTimer);
      window.addEventListener('scroll', resetTimer);
      
      resetTimer(); // Start timer
    }

    return () => {
      clearTimeout(inactivityTimer);
      window.removeEventListener('mousemove', resetTimer);
      window.removeEventListener('keypress', resetTimer);
      window.removeEventListener('click', resetTimer);
      window.removeEventListener('scroll', resetTimer);
    };
  }, [isAuth]);

  const handleSetAuth = (val) => setIsAuth(val);
  const handleSetAdmin = (val) => setIsAdmin(val);

  if (isLoading) {
    return <div style={{ display: 'flex', height: '100vh', justifyContent: 'center', alignItems: 'center' }}>Loading...</div>;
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