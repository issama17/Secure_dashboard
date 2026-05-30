import React, { useState, useEffect } from 'react';
import { 
  Activity, 
  AlertOctagon, 
  Database, 
  RefreshCw, 
  TrendingUp, 
  ShieldAlert, 
  Globe, 
  Zap, 
  Clock 
} from 'lucide-react';

const Dashboard = ({ fetchWithAuth }) => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  const loadStats = async () => {
    try {
      setLoading(true);
      const data = await fetchWithAuth('/api/dashboard/stats');
      setStats(data);
      setError(null);
    } catch (err) {
      setError('Failed to fetch SIEM dashboard stats.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
    // Poll stats every 10 seconds for live updates
    const interval = setInterval(loadStats, 10000);
    return () => clearInterval(interval);
  }, []);

  const triggerMockData = async () => {
    try {
      setGenerating(true);
      setStatusMessage('Simulating multi-stage attacks and generating logs...');
      const response = await fetchWithAuth('/api/dashboard/generate-mock', {
        method: 'POST'
      });
      setStatusMessage(response.message || 'Mock logs generated!');
      await loadStats();
      setTimeout(() => setStatusMessage(''), 5000);
    } catch (err) {
      setStatusMessage('Error generating simulated attacks.');
    } finally {
      setGenerating(false);
    }
  };

  if (loading && !stats) {
    return (
      <div style={styles.centered}>
        <RefreshCw className="animate-spin" size={40} color="#00f0ff" />
        <p style={{ marginTop: '16px', color: '#94a3b8' }}>Establishing secure connection to SOC backend...</p>
      </div>
    );
  }

  // Fallbacks for data structures
  const totalEvents = stats?.total_events ?? 0;
  const totalAlerts = stats?.total_alerts ?? 0;
  const alertsBySev = stats?.alerts_by_severity ?? { INFO: 0, LOW: 0, MEDIUM: 0, HIGH: 0, CRITICAL: 0 };
  const eventsBySev = stats?.events_by_severity ?? { INFO: 0, LOW: 0, MEDIUM: 0, HIGH: 0, CRITICAL: 0 };
  const eventsBySrc = stats?.events_by_source ?? {};
  const recentAlerts = stats?.recent_alerts ?? [];
  const eventsOverTime = stats?.events_over_time ?? [];

  // ==========================================
  // CUSTOM PREMIUM SVG TIMELINE CHART GENERATION
  // ==========================================
  const renderTimelineSVG = () => {
    if (eventsOverTime.length === 0) return null;

    const width = 600;
    const height = 180;
    const paddingLeft = 40;
    const paddingRight = 20;
    const paddingTop = 20;
    const paddingBottom = 30;

    const chartWidth = width - paddingLeft - paddingRight;
    const chartHeight = height - paddingTop - paddingBottom;

    const maxCount = Math.max(...eventsOverTime.map(d => d.count), 5); // Avoid division by zero, default to min height of 5

    // Generate points
    const points = eventsOverTime.map((d, index) => {
      const x = paddingLeft + (index / (eventsOverTime.length - 1)) * chartWidth;
      const y = paddingTop + chartHeight - (d.count / maxCount) * chartHeight;
      return { x, y, ...d };
    });

    // Create SVG Path strings
    const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
    const areaPath = points.length > 0 
      ? `${linePath} L ${points[points.length - 1].x} ${paddingTop + chartHeight} L ${points[0].x} ${paddingTop + chartHeight} Z`
      : '';

    return (
      <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} style={{ overflow: 'visible' }}>
        <defs>
          <linearGradient id="cyanGlowGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#00f0ff" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#00f0ff" stopOpacity="0.0" />
          </linearGradient>
          <linearGradient id="lineGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#3b82f6" />
            <stop offset="100%" stopColor="#00f0ff" />
          </linearGradient>
          <filter id="glow">
            <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
            <feMerge>
              <feMergeNode in="coloredBlur"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>
        </defs>

        {/* Gridlines */}
        {[0, 0.25, 0.5, 0.75, 1].map((ratio, i) => {
          const y = paddingTop + chartHeight * ratio;
          const val = Math.round(maxCount * (1 - ratio));
          return (
            <g key={i}>
              <line 
                x1={paddingLeft} 
                y1={y} 
                x2={width - paddingRight} 
                y2={y} 
                stroke="rgba(255,255,255,0.05)" 
                strokeWidth="1" 
                strokeDasharray="4 4" 
              />
              <text 
                x={paddingLeft - 10} 
                y={y + 4} 
                fill="#64748b" 
                fontSize="10" 
                textAnchor="end" 
                fontFamily="JetBrains Mono"
              >
                {val}
              </text>
            </g>
          );
        })}

        {/* X Axis Labels */}
        {points.map((p, i) => {
          if (i % 2 !== 0 && i !== points.length - 1) return null; // Show every alternate label
          return (
            <text
              key={i}
              x={p.x}
              y={height - 8}
              fill="#64748b"
              fontSize="9"
              textAnchor="middle"
              fontFamily="JetBrains Mono"
            >
              {p.label}
            </text>
          );
        })}

        {/* Glow Area */}
        <path d={areaPath} fill="url(#cyanGlowGrad)" />

        {/* Line */}
        <path d={linePath} fill="none" stroke="url(#lineGrad)" strokeWidth="2.5" filter="url(#glow)" />

        {/* Data points circles */}
        {points.map((p, i) => (
          <g key={i}>
            <circle 
              cx={p.x} 
              cy={p.y} 
              r="4" 
              fill="#080c14" 
              stroke="#00f0ff" 
              strokeWidth="2" 
              style={{ cursor: 'pointer' }}
            />
            {p.count > 0 && (
              <text
                x={p.x}
                y={p.y - 8}
                fill="#f8fafc"
                fontSize="9"
                fontWeight="bold"
                textAnchor="middle"
                fontFamily="JetBrains Mono"
                style={{ filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.8))' }}
              >
                {p.count}
              </text>
            )}
          </g>
        ))}
      </svg>
    );
  };

  // ==========================================
  // CUSTOM PREMIUM SVG DOUGHNUT CHART GENERATION
  // ==========================================
  const renderSourcesDoughnut = () => {
    const entries = Object.entries(eventsBySrc);
    if (entries.length === 0) {
      return <div style={{ color: '#64748b', fontSize: '0.9rem', textAlign: 'center', padding: '20px' }}>No source data parsed yet.</div>;
    }

    const total = entries.reduce((sum, [_, count]) => sum + count, 0);
    const size = 180;
    const center = size / 2;
    const radius = 60;
    const strokeWidth = 14;
    const circumference = 2 * Math.PI * radius;

    // Colors mapping
    const srcColors = {
      firewall: '#a855f7', // Purple
      auth: '#00f0ff',     // Cyan
      ids: '#ff0055',      // Neon Red
      web: '#00ff88',      // Neon Green
      syslog: '#3b82f6',   // Blue
    };
    
    let accumulatedAngle = 0;

    return (
      <div style={styles.doughnutWrapper}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          {entries.map(([src, count], i) => {
            const percentage = count / total;
            const strokeLength = percentage * circumference;
            const strokeOffset = circumference - strokeLength + accumulatedAngle;
            accumulatedAngle -= strokeLength;

            const color = srcColors[src] || '#64748b';

            return (
              <circle
                key={src}
                cx={center}
                cy={center}
                r={radius}
                fill="transparent"
                stroke={color}
                strokeWidth={strokeWidth}
                strokeDasharray={circumference}
                strokeDashoffset={strokeOffset}
                transform={`rotate(-90 ${center} ${center})`}
                style={{
                  transition: 'stroke-dashoffset 0.5s ease',
                  cursor: 'pointer',
                  filter: 'drop-shadow(0 0 4px ' + color + '33)',
                }}
              />
            );
          })}
          {/* Inner Text info */}
          <text x={center} y={center - 5} textAnchor="middle" fill="#94a3b8" fontSize="10" fontWeight="600" letterSpacing="0.05em">TOTAL EVENTS</text>
          <text x={center} y={center + 15} textAnchor="middle" fill="#ffffff" fontSize="20" fontWeight="700" fontFamily="JetBrains Mono">{total}</text>
        </svg>

        <div style={styles.legendContainer}>
          {entries.map(([src, count]) => {
            const color = srcColors[src] || '#64748b';
            const pct = Math.round((count / total) * 100);
            return (
              <div key={src} style={styles.legendItem}>
                <span style={{ ...styles.legendDot, backgroundColor: color }} />
                <span style={styles.legendText}>{src.toUpperCase()}</span>
                <span style={styles.legendPct}>{pct}% ({count})</span>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div style={styles.container}>
      {/* Top Banner Header */}
      <header style={styles.header}>
        <div>
          <h2 style={styles.title}>SECURITY OPERATIONS COMMAND</h2>
          <p style={styles.subtitle}>SIEM Analytics and Incident Triage Control System</p>
        </div>
        <div style={styles.headerActions}>
          <button 
            onClick={triggerMockData} 
            disabled={generating} 
            style={{
              ...styles.simButton,
              border: generating ? '1px solid rgba(255, 170, 0, 0.3)' : '1px solid rgba(0, 240, 255, 0.4)'
            }}
          >
            <Zap size={16} color={generating ? "#ffaa00" : "#00f0ff"} className={generating ? "animate-pulse" : ""} />
            <span>{generating ? "Injecting Attacks..." : "Simulate Cyber Incident"}</span>
          </button>
          <button onClick={loadStats} style={styles.refreshButton}>
            <RefreshCw size={16} color="#94a3b8" />
          </button>
        </div>
      </header>

      {/* Alert Feed Message Banner */}
      {statusMessage && (
        <div style={styles.statusBanner}>
          <Activity size={18} color="#00ff88" className="animate-pulse" />
          <span style={styles.statusText}>{statusMessage}</span>
        </div>
      )}

      {/* Main KPI Stats Row */}
      <section style={styles.kpiGrid}>
        <div style={styles.kpiCard} className="premium-hover-card animate-slide-up">
          <div style={styles.kpiIconBox}>
            <Database size={24} color="#00f0ff" />
          </div>
          <div>
            <div style={styles.kpiLabel}>TOTAL EVENTS AGGREGATED</div>
            <div style={{ ...styles.kpiValue, color: '#00f0ff' }}>{totalEvents.toLocaleString()}</div>
          </div>
        </div>

        <div style={{ ...styles.kpiCard, borderLeft: '4px solid ' + (totalAlerts > 0 ? 'var(--color-critical)' : 'rgba(255,255,255,0.06)') }} className="premium-hover-card animate-slide-up">
          <div style={styles.kpiIconBox}>
            <AlertOctagon size={24} color={totalAlerts > 0 ? "var(--color-critical)" : "var(--color-info)"} className={totalAlerts > 0 ? "pulse-critical" : ""} />
          </div>
          <div>
            <div style={styles.kpiLabel}>ACTIVE ALERTS TRIGGERED</div>
            <div style={{ ...styles.kpiValue, color: totalAlerts > 0 ? 'var(--color-critical)' : 'var(--text-primary)' }}>
              {totalAlerts}
            </div>
          </div>
        </div>

        <div style={styles.kpiCard} className="premium-hover-card animate-slide-up">
          <div style={styles.kpiIconBox}>
            <TrendingUp size={24} color="#00ff88" />
          </div>
          <div>
            <div style={styles.kpiLabel}>SYSTEM STATUS / INTEGRITY</div>
            <div style={{ ...styles.kpiValue, color: '#00ff88', fontSize: '1.2rem', paddingTop: '8px' }}>
              ONLINE (SECURE)
            </div>
          </div>
        </div>
      </section>

      {/* Charts Grid */}
      <section style={styles.chartsGrid}>
        {/* Timeline Chart */}
        <div style={{ ...styles.chartCard, gridColumn: 'span 2' }} className="premium-hover-card animate-slide-up">
          <div style={styles.chartHeader}>
            <h3 style={styles.chartTitle}><Activity size={16} color="#00f0ff" /> LOG INGESTION RATE (EVENTS PER 10 MIN)</h3>
            <span style={styles.chartDetails}>Live Updates</span>
          </div>
          <div style={styles.chartBody}>
            {renderTimelineSVG()}
          </div>
        </div>

        {/* Sources Ring Chart */}
        <div style={styles.chartCard} className="premium-hover-card animate-slide-up">
          <div style={styles.chartHeader}>
            <h3 style={styles.chartTitle}><Globe size={16} color="#a855f7" /> LOG INGESTION SOURCES</h3>
          </div>
          <div style={styles.chartBody}>
            {renderSourcesDoughnut()}
          </div>
        </div>
      </section>

      {/* Bottom Row - Alerts Ticker & Severity Breakdown */}
      <section style={styles.bottomGrid}>
        {/* Alerts distribution bar list */}
        <div style={styles.chartCard} className="premium-hover-card animate-slide-up">
          <div style={styles.chartHeader}>
            <h3 style={styles.chartTitle}><ShieldAlert size={16} color="#ffaa00" /> ALERTS SEVERITY DISTRIBUTION</h3>
          </div>
          <div style={styles.severityContainer}>
            {Object.entries(alertsBySev).reverse().map(([sev, count]) => {
              const maxVal = Math.max(...Object.values(alertsBySev), 1);
              const pct = (count / maxVal) * 100;
              const sevColors = {
                CRITICAL: 'var(--color-critical)',
                HIGH: 'var(--color-high)',
                MEDIUM: 'var(--color-medium)',
                LOW: 'var(--color-low)',
                INFO: 'var(--color-info)'
              };
              const color = sevColors[sev] || '#64748b';

              return (
                <div key={sev} style={styles.sevRow}>
                  <span style={styles.sevLabel}>{sev}</span>
                  <div style={styles.progressTrack}>
                    <div style={{ 
                      ...styles.progressBar, 
                      width: `${pct}%`, 
                      backgroundColor: color,
                      boxShadow: count > 0 ? `0 0 10px ${color}aa` : 'none'
                    }} />
                  </div>
                  <span style={{ ...styles.sevCount, color: count > 0 ? color : 'var(--text-secondary)' }}>{count}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Live Alerts Stream */}
        <div style={{ ...styles.chartCard, gridColumn: 'span 2' }} className="premium-hover-card animate-slide-up">
          <div style={styles.chartHeader}>
            <h3 style={styles.chartTitle}><Clock size={16} color="#ef4444" /> RECENTLY DETECTED SECURITY INCIDENTS</h3>
          </div>
          <div style={styles.recentAlertsBox}>
            {recentAlerts.length === 0 ? (
              <div style={styles.emptyAlerts}>
                <p>No security alerts generated yet.</p>
                <p style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '4px' }}>Click "Simulate Cyber Incident" at the top to trigger test alerts.</p>
              </div>
            ) : (
              recentAlerts.map((alert) => (
                <div key={alert.id} style={styles.alertRow}>
                  <span className={`severity-badge ${alert.severity.toLowerCase()}`}>
                    {alert.severity}
                  </span>
                  <div style={styles.alertMeta}>
                    <div style={styles.alertDesc}>{alert.description}</div>
                    <div style={styles.alertTarget}>
                      <span>Affected entity: <strong style={{ color: '#00f0ff', fontFamily: 'JetBrains Mono' }}>{alert.affected_entity}</strong></span>
                      <span style={styles.alertTime}>• {new Date(alert.timestamp + 'Z').toLocaleTimeString()}</span>
                    </div>
                  </div>
                  <div style={{ ...styles.riskScoreBox, borderColor: alert.risk_score >= 7.0 ? 'var(--color-critical)' : 'var(--color-medium)' }}>
                    <div style={styles.riskLabel}>RISK</div>
                    <div style={styles.riskVal}>{alert.risk_score.toFixed(1)}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
};

const styles = {
  container: {
    padding: '24px',
    height: '100%',
    overflowY: 'auto',
    flexGrow: 1,
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
  },
  centered: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
    flexGrow: 1,
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
    paddingBottom: '16px',
  },
  title: {
    fontSize: '1.4rem',
    fontWeight: '700',
    letterSpacing: '0.08em',
    color: '#ffffff',
  },
  subtitle: {
    fontSize: '0.85rem',
    color: '#94a3b8',
    marginTop: '2px',
  },
  headerActions: {
    display: 'flex',
    gap: '12px',
  },
  simButton: {
    backgroundColor: 'rgba(0, 240, 255, 0.05)',
    color: '#ffffff',
    padding: '10px 18px',
    borderRadius: '8px',
    fontWeight: '600',
    fontSize: '0.85rem',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    transition: 'all 0.2s ease',
  },
  refreshButton: {
    background: 'rgba(255, 255, 255, 0.03)',
    border: '1px solid var(--border-color)',
    borderRadius: '8px',
    padding: '10px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
  },
  statusBanner: {
    backgroundColor: 'rgba(0, 255, 136, 0.08)',
    border: '1px solid rgba(0, 255, 136, 0.25)',
    borderRadius: '8px',
    padding: '12px 16px',
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    boxShadow: '0 0 10px rgba(0, 255, 136, 0.05)',
  },
  statusText: {
    fontSize: '0.9rem',
    fontWeight: '500',
    color: '#00ff88',
  },
  kpiGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '20px',
  },
  kpiCard: {
    backgroundColor: 'var(--bg-card)',
    backdropFilter: 'blur(16px)',
    border: '1px solid var(--border-color)',
    borderRadius: '12px',
    padding: '20px',
    display: 'flex',
    alignItems: 'center',
    gap: '18px',
  },
  kpiIconBox: {
    width: '48px',
    height: '48px',
    borderRadius: '10px',
    background: 'rgba(255, 255, 255, 0.03)',
    border: '1px solid rgba(255, 255, 255, 0.05)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiLabel: {
    fontSize: '0.75rem',
    fontWeight: '600',
    color: '#64748b',
    letterSpacing: '0.05em',
  },
  kpiValue: {
    fontSize: '1.6rem',
    fontWeight: '700',
    marginTop: '4px',
    fontFamily: 'JetBrains Mono',
  },
  chartsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '20px',
  },
  chartCard: {
    backgroundColor: 'var(--bg-card)',
    backdropFilter: 'blur(16px)',
    border: '1px solid var(--border-color)',
    borderRadius: '12px',
    padding: '20px',
    display: 'flex',
    flexDirection: 'column',
  },
  chartHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '16px',
    borderBottom: '1px solid rgba(255, 255, 255, 0.03)',
    paddingBottom: '10px',
  },
  chartTitle: {
    fontSize: '0.85rem',
    fontWeight: '700',
    color: '#f8fafc',
    letterSpacing: '0.05em',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  chartDetails: {
    fontSize: '0.75rem',
    color: '#64748b',
  },
  chartBody: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexGrow: 1,
  },
  doughnutWrapper: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-around',
    width: '100%',
    gap: '10px',
  },
  legendContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  legendItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '0.8rem',
  },
  legendDot: {
    width: '10px',
    height: '10px',
    borderRadius: '2px',
  },
  legendText: {
    color: '#94a3b8',
    fontWeight: '500',
  },
  legendPct: {
    color: '#f8fafc',
    fontWeight: '600',
    marginLeft: '4px',
  },
  bottomGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '20px',
  },
  severityContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: '14px',
    justifyContent: 'center',
    flexGrow: 1,
  },
  sevRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    fontSize: '0.85rem',
  },
  sevLabel: {
    width: '80px',
    color: '#94a3b8',
    fontWeight: '600',
    fontSize: '0.75rem',
  },
  progressTrack: {
    flexGrow: 1,
    height: '8px',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: '4px',
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    borderRadius: '4px',
    transition: 'width 0.4s ease-out',
  },
  sevCount: {
    width: '30px',
    textAlign: 'right',
    fontFamily: 'JetBrains Mono',
    fontWeight: '700',
  },
  recentAlertsBox: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    overflowY: 'auto',
    maxHeight: '220px',
    flexGrow: 1,
  },
  emptyAlerts: {
    textAlign: 'center',
    padding: '40px 20px',
    color: '#64748b',
    fontSize: '0.9rem',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    flexGrow: 1,
  },
  alertRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '12px',
    background: 'rgba(255, 255, 255, 0.01)',
    border: '1px solid rgba(255, 255, 255, 0.03)',
    borderRadius: '8px',
    gap: '14px',
    transition: 'all 0.2s ease',
  },
  alertMeta: {
    flexGrow: 1,
  },
  alertDesc: {
    fontSize: '0.85rem',
    fontWeight: '600',
    color: '#f8fafc',
    lineHeight: '1.3',
  },
  alertTarget: {
    fontSize: '0.75rem',
    color: '#64748b',
    marginTop: '4px',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  alertTime: {
    color: '#475569',
  },
  riskScoreBox: {
    padding: '4px 10px',
    borderRadius: '6px',
    border: '1px solid',
    textAlign: 'center',
    minWidth: '50px',
  },
  riskLabel: {
    fontSize: '0.55rem',
    color: '#64748b',
    fontWeight: '700',
    letterSpacing: '0.05em',
  },
  riskVal: {
    fontSize: '0.95rem',
    fontWeight: '700',
    fontFamily: 'JetBrains Mono',
    color: '#ffffff',
  },
};

export default Dashboard;
