import React, { useState, useEffect } from 'react';
import { 
  AlertTriangle, 
  CheckCircle, 
  Play, 
  MessageSquare, 
  ChevronRight,
  ChevronLeft,
  RefreshCw,
  Clock,
  User,
  Shield,
  Eye
} from 'lucide-react';

const AlertsManager = ({ fetchWithAuth }) => {
  const [alerts, setAlerts] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [selectedAlert, setSelectedAlert] = useState(null);
  const [associatedEvents, setAssociatedEvents] = useState([]);
  const [eventsLoading, setEventsLoading] = useState(false);
  
  // Filtering
  const [statusFilter, setStatusFilter] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize] = useState(15);
  
  // Alert Action State
  const [actionStatus, setActionStatus] = useState('');
  const [actionNotes, setActionNotes] = useState('');
  const [savingAction, setSavingAction] = useState(false);

  const loadAlerts = async () => {
    try {
      setLoading(true);
      let queryParams = `page=${page}&page_size=${pageSize}`;
      if (statusFilter) queryParams += `&status=${statusFilter}`;
      if (severityFilter) queryParams += `&severity=${severityFilter}`;
      
      const data = await fetchWithAuth(`/api/alerts/?${queryParams}`);
      setAlerts(data.alerts);
      setTotal(data.total);
    } catch (err) {
      console.error('Failed to load alerts', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAlerts();
  }, [page, statusFilter, severityFilter]);

  // Load events linked to selected alert
  const loadAlertEvents = async (alert) => {
    setSelectedAlert(alert);
    setActionStatus(alert.status);
    setActionNotes(alert.notes || '');
    
    try {
      setEventsLoading(true);
      const eventsData = await fetchWithAuth(`/api/alerts/${alert.id}/events`);
      setAssociatedEvents(eventsData);
    } catch (err) {
      console.error('Failed to load alert events', err);
    } finally {
      setEventsLoading(false);
    }
  };

  // Submit status update / notes
  const handleUpdateAlert = async (e) => {
    e.preventDefault();
    if (!selectedAlert) return;
    
    try {
      setSavingAction(true);
      const updated = await fetchWithAuth(`/api/alerts/${selectedAlert.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          status: actionStatus,
          notes: actionNotes
        })
      });
      
      // Update local alerts list
      setAlerts(alerts.map(a => a.id === updated.id ? { ...a, status: updated.status, notes: updated.notes } : a));
      setSelectedAlert({ ...selectedAlert, status: updated.status, notes: updated.notes });
      
      // Flash reload of stats and alert items
      loadAlerts();
    } catch (err) {
      console.error('Failed to update alert', err);
    } finally {
      setSavingAction(false);
    }
  };

  const totalPages = Math.ceil(total / pageSize) || 1;

  return (
    <div style={styles.container}>
      {/* Title */}
      <header style={styles.header}>
        <div>
          <h2 style={styles.title}>ALERTS TRIAGE & INCIDENT RESPONSE</h2>
          <p style={styles.subtitle}>Triage generated alerts, analyze security signals, and document mitigations</p>
        </div>
        <button onClick={loadAlerts} style={styles.refreshButton}>
          <RefreshCw size={16} />
        </button>
      </header>

      {/* Filters Bar */}
      <div style={styles.filtersBar}>
        <div style={styles.selectsWrapper}>
          <select 
            value={statusFilter} 
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} 
            style={styles.filterSelect}
          >
            <option value="">All Statuses</option>
            <option value="OPEN">Open</option>
            <option value="INVESTIGATING">Investigating</option>
            <option value="RESOLVED">Resolved</option>
            <option value="DISMISSED">Dismissed</option>
          </select>

          <select 
            value={severityFilter} 
            onChange={(e) => { setSeverityFilter(e.target.value); setPage(1); }} 
            style={styles.filterSelect}
          >
            <option value="">All Severities</option>
            <option value="CRITICAL">Critical</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>
        </div>
        
        <span style={styles.tickerCount}>
          Active Queue: <b>{total}</b> Alerts
        </span>
      </div>

      {/* Layout Grid */}
      <div style={styles.contentGrid}>
        {/* Alerts List Pane */}
        <div style={{ ...styles.listCard, gridColumn: selectedAlert ? 'span 1' : 'span 3' }}>
          {loading ? (
            <div style={styles.loadingBox}>
              <RefreshCw size={24} className="animate-spin" color="#00f0ff" />
              <span style={{ color: '#64748b' }}>Refreshing alert queue...</span>
            </div>
          ) : alerts.length === 0 ? (
            <div style={styles.emptyQueue}>
              <CheckCircle size={36} color="var(--color-info)" style={{ marginBottom: '12px' }} />
              <p>Alert Queue is Empty.</p>
              <p style={{ color: '#64748b', fontSize: '0.8rem', marginTop: '4px' }}>No correlation rules have been violated.</p>
            </div>
          ) : (
            <div style={styles.alertsList}>
              {alerts.map((alert) => {
                const isSel = selectedAlert?.id === alert.id;
                return (
                  <div 
                    key={alert.id} 
                    onClick={() => loadAlertEvents(alert)}
                    style={{ 
                      ...styles.alertItem,
                      ...(isSel ? styles.alertItemSel : {}),
                      borderLeft: `4px solid var(--color-${alert.severity.toLowerCase()})`
                    }}
                  >
                    <div style={styles.alertHeader}>
                      <span className={`severity-badge ${alert.severity.toLowerCase()}`}>
                        {alert.severity}
                      </span>
                      <span style={styles.alertStatusText}>{alert.status}</span>
                    </div>

                    <div style={styles.alertDesc}>{alert.description}</div>

                    <div style={styles.alertFooter}>
                      <span style={styles.entityLabel}>
                        Host: <strong style={{ color: '#00f0ff', fontFamily: 'JetBrains Mono' }}>{alert.affected_entity}</strong>
                      </span>
                      <span style={styles.alertTime}>
                        <Clock size={12} /> {new Date(alert.timestamp + 'Z').toLocaleString()}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          
          {/* Pagination Controls */}
          {alerts.length > 0 && (
            <div style={styles.paginationBar}>
              <span style={styles.paginationTotal}>
                Showing <b>{alerts.length}</b> of <b>{total}</b> alerts
              </span>
              <div style={styles.paginationControls}>
                <button 
                  onClick={() => setPage(p => Math.max(1, p - 1))} 
                  disabled={page === 1}
                  style={styles.pageBtn}
                >
                  <ChevronLeft size={16} />
                </button>
                <span style={styles.pageIndicator}>Page {page} of {totalPages}</span>
                <button 
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))} 
                  disabled={page === totalPages}
                  style={styles.pageBtn}
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Selected Alert Detailed Forensic Pane */}
        {selectedAlert && (
          <div style={styles.detailedPane} className="animate-slide-in-right">
            <div style={styles.detailsHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <AlertTriangle color="var(--color-critical)" size={20} />
                <h3 style={styles.detailsTitle}>Incident Analysis: Alert #{selectedAlert.id}</h3>
              </div>
              <button onClick={() => setSelectedAlert(null)} style={styles.closeBtn}>Close</button>
            </div>

            <div style={styles.detailsBody}>
              {/* Alert Triage Form */}
              <div style={styles.triageCard}>
                <h4 style={styles.subHeading}>Analyst Triage & Actions</h4>
                <form onSubmit={handleUpdateAlert} style={styles.triageForm}>
                  <div style={styles.formRow}>
                    <div style={{ flexGrow: 1 }}>
                      <label style={styles.label}>Triage Status</label>
                      <select 
                        value={actionStatus} 
                        onChange={(e) => setActionStatus(e.target.value)}
                        style={styles.formSelect}
                      >
                        <option value="OPEN">OPEN (Triage)</option>
                        <option value="INVESTIGATING">INVESTIGATING</option>
                        <option value="RESOLVED">RESOLVED (Mitigated)</option>
                        <option value="DISMISSED">DISMISSED (False Positive)</option>
                      </select>
                    </div>

                    <div style={{ width: '100px', textAlign: 'center' }}>
                      <label style={styles.label}>Risk Score</label>
                      <div style={styles.riskBadge}>
                        {selectedAlert.risk_score.toFixed(1)}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label style={styles.label}>Mitigation Notes / Resolution log</label>
                    <textarea 
                      value={actionNotes} 
                      onChange={(e) => setActionNotes(e.target.value)}
                      placeholder="Add forensic evidence, verification results or mitigation instructions here..."
                      style={styles.notesTextarea}
                    />
                  </div>

                  <button type="submit" disabled={savingAction} style={styles.saveBtn}>
                    {savingAction ? "Saving Investigation..." : "Commit Action"}
                  </button>
                </form>
              </div>

              {/* Alert Info details */}
              <div style={styles.infoGrid}>
                <div style={styles.infoBox}>
                  <div style={styles.infoLabel}>Violated Rule</div>
                  <div style={styles.infoVal}>{selectedAlert.rule_name}</div>
                  <div style={styles.infoSubVal}>{selectedAlert.rule_id}</div>
                </div>

                <div style={styles.infoBox}>
                  <div style={styles.infoLabel}>Affected Entity</div>
                  <div style={{ ...styles.infoVal, fontFamily: 'JetBrains Mono', color: '#00f0ff' }}>
                    {selectedAlert.affected_entity}
                  </div>
                </div>
              </div>

              {/* Associated logs causing the alert */}
              <div style={styles.eventsSection}>
                <h4 style={styles.subHeading}><Eye size={14} color="#00f0ff" /> Triggering Event History ({associatedEvents.length} logs)</h4>
                
                {eventsLoading ? (
                  <div style={{ display: 'flex', gap: '10px', alignItems: 'center', padding: '20px' }}>
                    <RefreshCw className="animate-spin" size={16} color="#00f0ff" />
                    <span style={{ fontSize: '0.85rem', color: '#64748b' }}>Pulling related telemetry logs...</span>
                  </div>
                ) : (
                  <div style={styles.eventsList}>
                    {associatedEvents.map((evt) => (
                      <div key={evt.id} style={styles.eventLogItem}>
                        <div style={styles.eventLogMeta}>
                          <span style={styles.eventLogTime}>
                            {new Date(evt.timestamp + 'Z').toLocaleTimeString()}
                          </span>
                          <span className={`severity-badge ${evt.severity.toLowerCase()}`} style={{ scale: '0.8' }}>
                            {evt.severity}
                          </span>
                          <span style={styles.eventLogType}>{evt.event_type}</span>
                        </div>
                        <div style={styles.eventLogMsg}>{evt.message}</div>
                        <pre style={styles.eventLogRaw}>{evt.raw_log}</pre>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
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
  refreshButton: {
    background: 'rgba(255, 255, 255, 0.03)',
    border: '1px solid var(--border-color)',
    borderRadius: '8px',
    padding: '10px',
    cursor: 'pointer',
    color: '#94a3b8',
  },
  filtersBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 23, 41, 0.4)',
    border: '1px solid var(--border-color)',
    borderRadius: '10px',
    padding: '14px 16px',
  },
  selectsWrapper: {
    display: 'flex',
    gap: '10px',
  },
  filterSelect: {
    padding: '10px 14px',
    background: 'rgba(0, 0, 0, 0.3)',
    border: '1px solid var(--border-color)',
    borderRadius: '8px',
    color: '#94a3b8',
    fontSize: '0.85rem',
    outline: 'none',
  },
  tickerCount: {
    fontSize: '0.9rem',
    color: '#94a3b8',
  },
  contentGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '20px',
    flexGrow: 1,
  },
  listCard: {
    backgroundColor: 'var(--bg-card)',
    backdropFilter: 'blur(16px)',
    border: '1px solid var(--border-color)',
    borderRadius: '12px',
    padding: '16px',
    maxHeight: 'calc(100vh - 220px)',
    overflowY: 'auto',
  },
  loadingBox: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '80px',
    gap: '16px',
  },
  emptyQueue: {
    textAlign: 'center',
    padding: '80px 20px',
    color: '#64748b',
    fontSize: '0.95rem',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  },
  alertsList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  alertItem: {
    background: 'rgba(255, 255, 255, 0.01)',
    border: '1px solid rgba(255, 255, 255, 0.03)',
    borderRadius: '8px',
    padding: '16px',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
  },
  alertItemSel: {
    backgroundColor: 'rgba(0, 240, 255, 0.04)',
    borderColor: 'rgba(0, 240, 255, 0.25)',
  },
  alertHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '10px',
  },
  alertStatusText: {
    fontSize: '0.75rem',
    fontWeight: '700',
    color: '#00f0ff',
    letterSpacing: '0.05em',
  },
  alertDesc: {
    fontSize: '0.9rem',
    fontWeight: '600',
    color: '#f8fafc',
    lineHeight: '1.4',
  },
  alertFooter: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: '12px',
    fontSize: '0.75rem',
    color: '#64748b',
  },
  entityLabel: {
    color: '#94a3b8',
  },
  alertTime: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
  },
  detailedPane: {
    gridColumn: 'span 2',
    backgroundColor: '#0a0f1d',
    border: '1px solid var(--border-color)',
    borderRadius: '12px',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    boxShadow: '0 8px 32px rgba(0, 0, 0, 0.8)',
    maxHeight: 'calc(100vh - 220px)',
  },
  detailsHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '16px 20px',
    borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
  },
  detailsTitle: {
    fontSize: '0.95rem',
    fontWeight: '700',
    color: '#ffffff',
  },
  closeBtn: {
    background: 'rgba(255,255,255,0.04)',
    border: '1px solid var(--border-color)',
    borderRadius: '6px',
    padding: '6px 12px',
    cursor: 'pointer',
    color: '#94a3b8',
    fontSize: '0.8rem',
  },
  detailsBody: {
    padding: '20px',
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    overflowY: 'auto',
  },
  triageCard: {
    background: 'rgba(255,255,255,0.01)',
    border: '1px solid rgba(255,255,255,0.03)',
    borderRadius: '10px',
    padding: '16px',
  },
  subHeading: {
    fontSize: '0.85rem',
    fontWeight: '700',
    color: '#f8fafc',
    letterSpacing: '0.05em',
    textTransform: 'uppercase',
    marginBottom: '12px',
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
  },
  triageForm: {
    display: 'flex',
    flexDirection: 'column',
    gap: '14px',
  },
  formRow: {
    display: 'flex',
    gap: '16px',
  },
  label: {
    display: 'block',
    fontSize: '0.75rem',
    color: '#64748b',
    fontWeight: '600',
    marginBottom: '6px',
    textTransform: 'uppercase',
  },
  formSelect: {
    width: '100%',
    padding: '10px 12px',
    background: 'rgba(0,0,0,0.3)',
    border: '1px solid var(--border-color)',
    borderRadius: '8px',
    color: '#ffffff',
    fontSize: '0.9rem',
    outline: 'none',
  },
  riskBadge: {
    height: '42px',
    background: 'rgba(255,0,85,0.1)',
    border: '1px solid rgba(255,0,85,0.3)',
    borderRadius: '8px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontFamily: 'JetBrains Mono',
    fontSize: '1.2rem',
    fontWeight: '700',
    color: 'var(--color-critical)',
  },
  notesTextarea: {
    width: '100%',
    height: '80px',
    padding: '10px 12px',
    background: 'rgba(0,0,0,0.3)',
    border: '1px solid var(--border-color)',
    borderRadius: '8px',
    color: '#ffffff',
    fontSize: '0.85rem',
    fontFamily: 'var(--font-sans)',
    outline: 'none',
    resize: 'none',
  },
  saveBtn: {
    alignSelf: 'flex-start',
    background: 'linear-gradient(135deg, #00f0ff 0%, #0077ff 100%)',
    border: 'none',
    color: '#05050a',
    fontWeight: '600',
    borderRadius: '8px',
    padding: '10px 20px',
    cursor: 'pointer',
    fontSize: '0.85rem',
  },
  infoGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '16px',
  },
  infoBox: {
    background: 'rgba(255,255,255,0.01)',
    border: '1px solid rgba(255,255,255,0.02)',
    borderRadius: '8px',
    padding: '12px 14px',
  },
  infoLabel: {
    fontSize: '0.7rem',
    color: '#64748b',
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  infoVal: {
    fontSize: '0.9rem',
    fontWeight: '600',
    color: '#f8fafc',
    marginTop: '4px',
  },
  infoSubVal: {
    fontSize: '0.75rem',
    fontFamily: 'JetBrains Mono',
    color: '#64748b',
  },
  eventsSection: {
    display: 'flex',
    flexDirection: 'column',
  },
  eventsList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    maxHeight: '300px',
    overflowY: 'auto',
  },
  eventLogItem: {
    background: 'rgba(0,0,0,0.3)',
    border: '1px solid var(--border-color)',
    borderRadius: '6px',
    padding: '12px',
  },
  eventLogMeta: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    marginBottom: '6px',
  },
  eventLogTime: {
    fontSize: '0.75rem',
    fontFamily: 'JetBrains Mono',
    color: '#64748b',
  },
  eventLogType: {
    fontSize: '0.75rem',
    fontFamily: 'JetBrains Mono',
    fontWeight: '600',
    color: '#a855f7',
  },
  eventLogMsg: {
    fontSize: '0.85rem',
    color: '#cbd5e1',
    lineHeight: '1.4',
  },
  eventLogRaw: {
    fontSize: '0.7rem',
    fontFamily: 'JetBrains Mono',
    color: '#64748b',
    background: 'rgba(0,0,0,0.2)',
    padding: '6px',
    borderRadius: '4px',
    marginTop: '6px',
    overflowX: 'auto',
  },
  paginationBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '16px 20px',
    borderTop: '1px solid rgba(255, 255, 255, 0.05)',
    marginTop: '12px',
  },
  paginationTotal: {
    fontSize: '0.85rem',
    color: '#64748b',
  },
  paginationControls: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  pageBtn: {
    background: 'rgba(255, 255, 255, 0.03)',
    border: '1px solid var(--border-color)',
    borderRadius: '6px',
    width: '32px',
    height: '32px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#ffffff',
  },
  pageIndicator: {
    fontSize: '0.85rem',
    color: '#94a3b8',
    minWidth: '100px',
    textAlign: 'center',
  },
};

export default AlertsManager;
