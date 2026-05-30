import React from 'react';
import { 
  ShieldAlert, 
  LayoutDashboard, 
  Terminal, 
  AlertTriangle, 
  Settings, 
  LogOut,
  Sliders
} from 'lucide-react';

const Sidebar = ({ activeTab, setActiveTab, onLogout, user }) => {
  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'events', label: 'Events Explorer', icon: Terminal },
    { id: 'alerts', label: 'Alerts Manager', icon: AlertTriangle },
    { id: 'rules', label: 'Correlation Rules', icon: Sliders },
  ];

  return (
    <aside style={styles.sidebar}>
      {/* Brand Header */}
      <div style={styles.brand}>
        <ShieldAlert size={28} color="#00f0ff" style={styles.brandIcon} />
        <div>
          <h1 style={styles.brandTitle}>SECURE</h1>
          <span style={styles.brandSubtitle}>SECURE SIEM v1.0</span>
        </div>
      </div>

      {/* User Info */}
      <div style={styles.userSection}>
        <div style={styles.avatar}>
          {user ? user.username[0].toUpperCase() : 'A'}
        </div>
        <div style={styles.userDetails}>
          <div style={styles.username}>{user ? user.username : 'Guest Analyst'}</div>
          <div style={styles.role}>{user ? user.role.toUpperCase() : 'ANALYST'}</div>
        </div>
      </div>

      {/* Navigation Links */}
      <nav style={styles.nav}>
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              style={{
                ...styles.navItem,
                ...(isActive ? styles.navItemActive : {}),
              }}
            >
              <Icon size={20} color={isActive ? "#00f0ff" : "#94a3b8"} />
              <span style={{
                ...styles.navLabel,
                color: isActive ? "#f8fafc" : "#94a3b8"
              }}>{item.label}</span>
              {isActive && <div style={styles.activeIndicator} />}
            </button>
          );
        })}
      </nav>

      {/* Footer / Logout */}
      <div style={styles.footer}>
        <button onClick={onLogout} style={styles.logoutButton}>
          <LogOut size={18} color="#ef4444" />
          <span>Logout System</span>
        </button>
      </div>
    </aside>
  );
};

const styles = {
  sidebar: {
    width: '260px',
    height: '100%',
    backgroundColor: '#0a0f1d',
    borderRight: '1px solid rgba(255, 255, 255, 0.05)',
    display: 'flex',
    flexDirection: 'column',
    flexShrink: 0,
    zIndex: 10,
  },
  brand: {
    display: 'flex',
    alignItems: 'center',
    padding: '24px 20px',
    gap: '12px',
    borderBottom: '1px solid rgba(255, 255, 255, 0.03)',
  },
  brandIcon: {
    filter: 'drop-shadow(0 0 8px rgba(0, 240, 255, 0.4))',
  },
  brandTitle: {
    fontSize: '1.2rem',
    fontWeight: '700',
    letterSpacing: '0.15em',
    color: '#f8fafc',
    lineHeight: '1.1',
  },
  brandSubtitle: {
    fontSize: '0.65rem',
    color: '#00f0ff',
    fontWeight: '600',
    letterSpacing: '0.05em',
    textTransform: 'uppercase',
  },
  userSection: {
    display: 'flex',
    alignItems: 'center',
    padding: '20px',
    gap: '12px',
    margin: '10px 15px',
    background: 'rgba(255, 255, 255, 0.02)',
    borderRadius: '10px',
    border: '1px solid rgba(255, 255, 255, 0.03)',
  },
  avatar: {
    width: '38px',
    height: '38px',
    borderRadius: '50%',
    backgroundColor: '#3b82f6',
    color: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: '600',
    fontSize: '1rem',
    boxShadow: '0 0 10px rgba(59, 130, 246, 0.3)',
  },
  userDetails: {
    display: 'flex',
    flexDirection: 'column',
  },
  username: {
    fontSize: '0.9rem',
    fontWeight: '600',
    color: '#f8fafc',
  },
  role: {
    fontSize: '0.7rem',
    color: '#00ff88',
    fontWeight: '700',
    letterSpacing: '0.05em',
  },
  nav: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
    padding: '20px 15px',
    flexGrow: 1,
  },
  navItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '12px 16px',
    borderRadius: '8px',
    border: 'none',
    background: 'transparent',
    cursor: 'pointer',
    textAlign: 'left',
    width: '100%',
    position: 'relative',
    transition: 'all 0.2s ease',
  },
  navItemActive: {
    background: 'rgba(0, 240, 255, 0.05)',
  },
  navLabel: {
    fontSize: '0.9rem',
    fontWeight: '500',
  },
  activeIndicator: {
    position: 'absolute',
    left: '0',
    top: '25%',
    height: '50%',
    width: '3px',
    backgroundColor: '#00f0ff',
    borderRadius: '0 4px 4px 0',
    boxShadow: '0 0 10px #00f0ff',
  },
  footer: {
    padding: '20px 15px',
    borderTop: '1px solid rgba(255, 255, 255, 0.03)',
  },
  logoutButton: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    width: '100%',
    padding: '12px 16px',
    borderRadius: '8px',
    border: '1px solid rgba(239, 68, 68, 0.2)',
    background: 'rgba(239, 68, 68, 0.02)',
    color: '#ef4444',
    fontSize: '0.9rem',
    fontWeight: '500',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
  },
};

export default Sidebar;
