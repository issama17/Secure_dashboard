import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import EventsExplorer from './components/EventsExplorer';
import AlertsManager from './components/AlertsManager';
import RuleBuilder from './components/RuleBuilder';
import { Shield, Lock, User, RefreshCw, KeyRound, ArrowRight } from 'lucide-react';

const API_BASE = 'http://127.0.0.1:8000';

function App() {
  const [token, setToken] = useState(localStorage.getItem('siem_token') || '');
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [loadingUser, setLoadingUser] = useState(!!token);
  
  // Auth Form State
  const [isLoginView, setIsLoginView] = useState(true);
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [submittingAuth, setSubmittingAuth] = useState(false);

  // Helper function to make authenticated fetch requests
  const fetchWithAuth = async (endpoint, options = {}) => {
    const url = `${API_BASE}${endpoint}`;
    
    // Set headers
    const headers = options.headers || {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    // Don't set Content-Type if we are uploading FormData (let browser set boundaries)
    if (!(options.body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
    }

    const mergedOptions = {
      ...options,
      headers
    };

    const response = await fetch(url, mergedOptions);
    
    if (!response.ok) {
      if (response.status === 401) {
        // Token expired or invalid
        handleLogout();
        throw new Error('Authentication expired. Please log in again.');
      }
      
      let errMsg = 'API Request Failed';
      try {
        const errorData = await response.json();
        errMsg = errorData.detail || errMsg;
      } catch (e) {}
      
      throw { status: response.status, detail: errMsg };
    }

    return response.json();
  };

  // Load User details on start or when token changes
  useEffect(() => {
    if (token) {
      setLoadingUser(true);
      fetchWithAuth('/api/auth/me')
        .then((userData) => {
          setUser(userData);
          setLoadingUser(false);
        })
        .catch((err) => {
          console.error(err);
          handleLogout();
          setLoadingUser(false);
        });
    } else {
      setUser(null);
    }
  }, [token]);

  const handleLogout = () => {
    setToken('');
    setUser(null);
    localStorage.removeItem('siem_token');
  };

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    setSubmittingAuth(true);

    const endpoint = isLoginView ? '/api/auth/login' : '/api/auth/signup';
    
    try {
      const response = await fetch(`${API_BASE}${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          username: usernameInput,
          password: passwordInput,
          role: 'admin' // By default sign up as admin for this learning/demo system
        })
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.detail || 'Authentication failed');
      }

      if (isLoginView) {
        const data = await response.json();
        setToken(data.access_token);
        localStorage.setItem('siem_token', data.access_token);
        setUsernameInput('');
        setPasswordInput('');
      } else {
        // Signup success, switch to login view
        setIsLoginView(true);
        setAuthError('Account created successfully! Please log in.');
      }
    } catch (err) {
      setAuthError(err.message || 'Connection to authentication service failed.');
    } finally {
      setSubmittingAuth(false);
    }
  };

  // If loading the user profile, show premium splash screen
  if (loadingUser) {
    return (
      <div style={styles.loadingScreen}>
        <div style={styles.loadingGlow} />
        <Shield size={64} color="#00f0ff" className="animate-pulse" style={{ filter: 'drop-shadow(0 0 15px rgba(0, 240, 255, 0.4))' }} />
        <h3 style={styles.loadingTitle}>SECURITY CRYPTOENGINE</h3>
        <p style={styles.loadingText}>Decrypting credential payloads...</p>
        <RefreshCw size={20} className="animate-spin" color="#64748b" style={{ marginTop: '20px' }} />
      </div>
    );
  }

  // If not logged in, show login/signup portal
  if (!token) {
    return (
      <div style={styles.authContainer}>
        {/* Cyber grid overlay */}
        <div className="cyber-grid-overlay" />
        <div className="cyber-grid-scanner" />
        
        {/* Glow circles */}
        <div style={{ ...styles.glowCircle, top: '10%', left: '10%', background: 'rgba(0, 240, 255, 0.08)' }} />
        <div style={{ ...styles.glowCircle, bottom: '15%', right: '10%', background: 'rgba(168, 85, 247, 0.08)' }} />
        
        <div style={styles.authCard} className="animate-slide-up">
          <div style={styles.authBrand}>
            <Shield size={36} color="#00f0ff" style={{ filter: 'drop-shadow(0 0 10px rgba(0, 240, 255, 0.3))' }} />
            <h1 style={styles.authTitle}>SIEM CONTROLLER</h1>
            <span style={styles.authSubtitle}>Security Information & Event Manager</span>
          </div>

          <div style={styles.tabHeader}>
            <button 
              onClick={() => { setIsLoginView(true); setAuthError(''); }}
              style={{ ...styles.tabBtn, ...(isLoginView ? styles.tabBtnActive : {}) }}
            >
              Sign In
            </button>
            <button 
              onClick={() => { setIsLoginView(false); setAuthError(''); }}
              style={{ ...styles.tabBtn, ...(!isLoginView ? styles.tabBtnActive : {}) }}
            >
              Initialize Key
            </button>
          </div>

          {authError && (
            <div style={{
              ...styles.errorBox,
              color: authError.includes('success') ? '#00ff88' : '#ff0055',
              borderColor: authError.includes('success') ? 'rgba(0, 255, 136, 0.2)' : 'rgba(255, 0, 85, 0.2)',
              background: authError.includes('success') ? 'rgba(0, 255, 136, 0.02)' : 'rgba(255, 0, 85, 0.02)'
            }}>
              {authError}
            </div>
          )}

          <form onSubmit={handleAuthSubmit} style={styles.authForm}>
            <div className="form-group">
              <label style={styles.label}>Username</label>
              <div style={styles.inputWrapper}>
                <User size={16} color="#64748b" style={styles.inputIcon} />
                <input 
                  type="text" 
                  required 
                  placeholder="e.g. admin"
                  value={usernameInput}
                  onChange={(e) => setUsernameInput(e.target.value)}
                  className="form-input"
                  style={{ paddingLeft: '38px' }}
                />
              </div>
            </div>

            <div className="form-group">
              <label style={styles.label}>Secure Code / Password</label>
              <div style={styles.inputWrapper}>
                <Lock size={16} color="#64748b" style={styles.inputIcon} />
                <input 
                  type="password" 
                  required 
                  placeholder="Password string"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  className="form-input"
                  style={{ paddingLeft: '38px' }}
                />
              </div>
            </div>

            <button type="submit" disabled={submittingAuth} className="btn-primary" style={styles.submitBtn}>
              {submittingAuth ? (
                <RefreshCw size={16} className="animate-spin" />
              ) : (
                <>
                  <span>{isLoginView ? "Authenticate SOC Access" : "Create Master Account"}</span>
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          {isLoginView && (
            <div style={styles.demoHelper}>
              <KeyRound size={12} color="#00f0ff" />
              <span>Demo Login: <strong style={{ color: '#00f0ff' }}>admin</strong> / <strong style={{ color: '#00f0ff' }}>admin123</strong></span>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Render workspace components
  const renderView = () => {
    switch (activeTab) {
      case 'dashboard':
        return <Dashboard fetchWithAuth={fetchWithAuth} />;
      case 'events':
        return <EventsExplorer fetchWithAuth={fetchWithAuth} />;
      case 'alerts':
        return <AlertsManager fetchWithAuth={fetchWithAuth} />;
      case 'rules':
        return <RuleBuilder fetchWithAuth={fetchWithAuth} isAdmin={user?.role === 'admin'} />;
      default:
        return <Dashboard fetchWithAuth={fetchWithAuth} />;
    }
  };

  return (
    <div className="soc-app-container">
      <Sidebar 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
        onLogout={handleLogout}
        user={user}
      />
      <main style={styles.mainContent}>
        {renderView()}
      </main>
    </div>
  );
}

const styles = {
  loadingScreen: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100vw',
    height: '100vh',
    position: 'relative',
    backgroundColor: '#080c14',
  },
  loadingGlow: {
    position: 'absolute',
    width: '300px',
    height: '300px',
    borderRadius: '50%',
    background: 'radial-gradient(circle, rgba(0, 240, 255, 0.05) 0%, transparent 70%)',
    filter: 'blur(30px)',
  },
  loadingTitle: {
    marginTop: '20px',
    fontSize: '1.2rem',
    fontWeight: '700',
    letterSpacing: '0.15em',
    color: '#ffffff',
  },
  loadingText: {
    marginTop: '6px',
    fontSize: '0.85rem',
    color: '#64748b',
    letterSpacing: '0.05em',
  },
  authContainer: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100vw',
    height: '100vh',
    position: 'relative',
    backgroundColor: '#080c14',
    overflow: 'hidden',
  },
  glowCircle: {
    position: 'absolute',
    width: '500px',
    height: '500px',
    borderRadius: '50%',
    filter: 'blur(100px)',
    pointerEvents: 'none',
  },
  authCard: {
    width: '420px',
    padding: '36px',
    backgroundColor: 'rgba(16, 23, 41, 0.7)',
    backdropFilter: 'blur(20px)',
    border: '1px solid rgba(255, 255, 255, 0.06)',
    borderRadius: '16px',
    boxShadow: '0 15px 40px rgba(0,0,0,0.6), 0 0 25px rgba(0,240,255,0.02)',
    display: 'flex',
    flexDirection: 'column',
    gap: '24px',
    position: 'relative',
    zIndex: 2,
  },
  authBrand: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '8px',
  },
  authTitle: {
    fontSize: '1.4rem',
    fontWeight: '700',
    letterSpacing: '0.1em',
    color: '#ffffff',
    marginTop: '6px',
  },
  authSubtitle: {
    fontSize: '0.75rem',
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
  },
  tabHeader: {
    display: 'flex',
    borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
    paddingBottom: '2px',
  },
  tabBtn: {
    flex: 1,
    padding: '10px 0',
    background: 'transparent',
    border: 'none',
    color: '#64748b',
    fontSize: '0.9rem',
    fontWeight: '600',
    cursor: 'pointer',
    position: 'relative',
    transition: 'color 0.2s ease',
  },
  tabBtnActive: {
    color: '#00f0ff',
    borderBottom: '2px solid #00f0ff',
  },
  errorBox: {
    padding: '10px 14px',
    borderRadius: '8px',
    border: '1px solid',
    fontSize: '0.8rem',
    fontWeight: '500',
    lineHeight: '1.4',
  },
  authForm: {
    display: 'flex',
    flexDirection: 'column',
    gap: '18px',
  },
  label: {
    display: 'block',
    fontSize: '0.75rem',
    color: '#64748b',
    fontWeight: '600',
    marginBottom: '6px',
    textTransform: 'uppercase',
  },
  inputWrapper: {
    position: 'relative',
  },
  inputIcon: {
    position: 'absolute',
    left: '12px',
    top: '50%',
    transform: 'translateY(-50%)',
  },
  submitBtn: {
    width: '100%',
    padding: '12px 0',
    justifyContent: 'center',
    marginTop: '10px',
  },
  demoHelper: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    padding: '8px 12px',
    backgroundColor: 'rgba(0, 240, 255, 0.05)',
    border: '1px solid rgba(0, 240, 255, 0.15)',
    borderRadius: '8px',
    fontSize: '0.8rem',
    color: '#94a3b8',
  },
  mainContent: {
    flexGrow: 1,
    height: '100%',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    backgroundColor: 'transparent',
  },
};

export default App;
