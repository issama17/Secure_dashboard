import React, { useState, useEffect } from 'react';
import { 
  Search, 
  Download, 
  UploadCloud, 
  ChevronLeft, 
  ChevronRight, 
  Maximize2, 
  X,
  RefreshCw,
  Info
} from 'lucide-react';

const EventsExplorer = ({ fetchWithAuth }) => {
  // Query Filters State
  const [search, setSearch] = useState('');
  const [severity, setSeverity] = useState('');
  const [source, setSource] = useState('');
  const [sourceIp, setSourceIp] = useState('');
  const [user, setUser] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize] = useState(25);
  
  // Data State
  const [events, setEvents] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState(null);
  
  // File Upload State
  const [uploading, setUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState('');

  const loadEvents = async () => {
    try {
      setLoading(true);
      let queryParams = `page=${page}&page_size=${pageSize}`;
      if (search) queryParams += `&search=${encodeURIComponent(search)}`;
      if (severity) queryParams += `&severity=${severity}`;
      if (source) queryParams += `&source=${source}`;
      if (sourceIp) queryParams += `&source_ip=${sourceIp}`;
      if (user) queryParams += `&user=${user}`;

      const data = await fetchWithAuth(`/api/events/?${queryParams}`);
      setEvents(data.events);
      setTotal(data.total);
    } catch (err) {
      console.error('Failed to load events', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, [page, severity, source, sourceIp, user]); // Trigger load on filters change

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    loadEvents();
  };

  const clearFilters = () => {
    setSearch('');
    setSeverity('');
    setSource('');
    setSourceIp('');
    setUser('');
    setPage(1);
  };

  // Forensic Pivot: filter everything by clicking on a value
  const pivotSourceIp = (ip) => {
    setSourceIp(ip);
    setPage(1);
  };

  const pivotUser = (username) => {
    setUser(username);
    setPage(1);
  };

  // Export to CSV
  const handleExportCSV = () => {
    if (events.length === 0) return;
    
    // Header
    const headers = ["ID", "Timestamp", "Source", "Severity", "Event Type", "Source IP", "Dest IP", "User", "Message", "Raw Log"];
    
    // Rows
    const rows = events.map(e => [
      e.id,
      e.timestamp,
      e.source,
      e.severity,
      e.event_type,
      e.source_ip,
      e.dest_ip || '',
      e.user || '',
      `"${(e.message || '').replace(/"/g, '""')}"`,
      `"${(e.raw_log || '').replace(/"/g, '""')}"`
    ]);
    
    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
      
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `siem_events_export_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Upload Log File
  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploading(true);
    setUploadResult('Uploading log file and parsing logs...');
    
    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetchWithAuth('/api/events/upload', {
        method: 'POST',
        body: formData, // fetchWithAuth will skip JSON header if body is FormData
      });
      
      setUploadResult(`Success: Processed ${response.processed_lines} logs.`);
      loadEvents();
      setTimeout(() => setUploadResult(''), 5000);
    } catch (err) {
      setUploadResult('Upload failed or parsing error.');
    } finally {
      setUploading(false);
    }
  };

  const totalPages = Math.ceil(total / pageSize) || 1;

  return (
    <div style={styles.container}>
      {/* Title */}
      <header style={styles.header}>
        <div>
          <h2 style={styles.title}>EVENTS EXPLORER</h2>
          <p style={styles.subtitle}>Query, search, pivot, and upload system audit logs</p>
        </div>
        <div style={styles.headerActions}>
          <button onClick={handleExportCSV} disabled={events.length === 0} style={styles.secondaryBtn}>
            <Download size={16} />
            <span>Export CSV</span>
          </button>
          
          <label style={styles.uploadLabel}>
            <UploadCloud size={16} />
            <span>{uploading ? "Parsing..." : "Upload Log File"}</span>
            <input 
              type="file" 
              onChange={handleFileUpload} 
              disabled={uploading} 
              style={{ display: 'none' }} 
            />
          </label>
        </div>
      </header>

      {/* Upload Notification Banner */}
      {uploadResult && (
        <div style={styles.uploadResultBanner}>
          <Info size={16} color="#00f0ff" />
          <span style={styles.uploadResultText}>{uploadResult}</span>
        </div>
      )}

      {/* Search and Filters Bar */}
      <div style={styles.filtersBar}>
        <form onSubmit={handleSearchSubmit} style={styles.searchForm}>
          <div style={styles.searchWrapper}>
            <Search size={18} color="#64748b" style={styles.searchIcon} />
            <input 
              type="text" 
              placeholder="Search raw logs, message payload..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={styles.searchInput}
            />
          </div>
          <button type="submit" style={styles.searchBtn}>Query</button>
        </form>

        <div style={styles.selectsWrapper}>
          <select 
            value={severity} 
            onChange={(e) => { setSeverity(e.target.value); setPage(1); }} 
            style={styles.filterSelect}
          >
            <option value="">All Severities</option>
            <option value="CRITICAL">Critical</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
            <option value="INFO">Info</option>
          </select>

          <select 
            value={source} 
            onChange={(e) => { setSource(e.target.value); setPage(1); }} 
            style={styles.filterSelect}
          >
            <option value="">All Sources</option>
            <option value="auth">SSH Auth</option>
            <option value="firewall">Firewall</option>
            <option value="ids">Snort IDS</option>
            <option value="web">Web Access</option>
            <option value="syslog">Syslog</option>
          </select>

          {sourceIp && (
            <div style={styles.activeFilterBadge} onClick={() => setSourceIp('')}>
              IP: {sourceIp} <X size={12} />
            </div>
          )}

          {user && (
            <div style={styles.activeFilterBadge} onClick={() => setUser('')}>
              User: {user} <X size={12} />
            </div>
          )}

          {(severity || source || sourceIp || user || search) && (
            <button onClick={clearFilters} style={styles.clearBtn}>Reset Filters</button>
          )}
        </div>
      </div>

      {/* Events Table and Details Grid */}
      <div style={styles.contentGrid}>
        <div style={{ ...styles.tableCard, gridColumn: selectedEvent ? 'span 2' : 'span 3' }}>
          <div className="soc-table-container">
            {loading ? (
              <div style={styles.loadingBox}>
                <RefreshCw size={24} className="animate-spin" color="#00f0ff" />
                <span style={{ color: '#64748b', fontSize: '0.9rem' }}>Querying index database...</span>
              </div>
            ) : events.length === 0 ? (
              <div style={styles.emptyTable}>No matching log events found in index.</div>
            ) : (
              <table className="soc-table">
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Source</th>
                    <th>Severity</th>
                    <th>Source IP</th>
                    <th>User</th>
                    <th>Message</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((event) => (
                    <tr 
                      key={event.id} 
                      onClick={() => setSelectedEvent(event)}
                      style={{ 
                        ...styles.tableRow,
                        ...(selectedEvent?.id === event.id ? styles.tableRowSelected : {})
                      }}
                    >
                      <td style={{ fontFamily: 'JetBrains Mono', fontSize: '0.8rem', color: '#64748b' }}>
                        {new Date(event.timestamp + 'Z').toLocaleString()}
                      </td>
                      <td>
                        <span style={styles.sourceText}>{event.source.toUpperCase()}</span>
                      </td>
                      <td>
                        <span className={`severity-badge ${event.severity.toLowerCase()}`}>
                          {event.severity}
                        </span>
                      </td>
                      <td 
                        onClick={(e) => { e.stopPropagation(); pivotSourceIp(event.source_ip); }}
                        style={styles.pivotCell}
                      >
                        {event.source_ip}
                      </td>
                      <td 
                        onClick={(e) => { e.stopPropagation(); event.user && pivotUser(event.user); }}
                        style={event.user ? styles.pivotCell : { color: '#475569' }}
                      >
                        {event.user || '-'}
                      </td>
                      <td style={styles.messageCell}>
                        {event.message}
                      </td>
                      <td>
                        <Maximize2 size={14} color="#64748b" style={styles.rowDetailIcon} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Pagination Controls */}
          <div style={styles.paginationBar}>
            <span style={styles.paginationTotal}>
              Showing <b>{events.length}</b> of <b>{total}</b> total records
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
        </div>

        {/* Selected Event Details Pane */}
        {selectedEvent && (
          <div style={styles.detailsCard} className="animate-slide-in-right">
            <div style={styles.detailsHeader}>
              <h3 style={styles.detailsTitle}>Event Forensic Details</h3>
              <button onClick={() => setSelectedEvent(null)} style={styles.closeDetailsBtn}>
                <X size={18} />
              </button>
            </div>
            
            <div style={styles.detailsBody}>
              <div style={styles.detailsSection}>
                <div style={styles.detailsLabel}>Event ID</div>
                <div style={styles.detailsValMono}>{selectedEvent.id}</div>
              </div>

              <div style={styles.detailsSection}>
                <div style={styles.detailsLabel}>Timestamp (UTC)</div>
                <div style={styles.detailsVal}>{new Date(selectedEvent.timestamp + 'Z').toLocaleString()}</div>
              </div>

              <div style={styles.detailsSection}>
                <div style={styles.detailsLabel}>Normalized Severity</div>
                <div>
                  <span className={`severity-badge ${selectedEvent.severity.toLowerCase()}`}>
                    {selectedEvent.severity}
                  </span>
                </div>
              </div>

              <div style={styles.detailsSection}>
                <div style={styles.detailsLabel}>Event Type</div>
                <div style={styles.detailsValMono}>{selectedEvent.event_type}</div>
              </div>

              <div style={styles.detailsSection}>
                <div style={styles.detailsLabel}>Source IP Address (Pivot)</div>
                <div 
                  onClick={() => pivotSourceIp(selectedEvent.source_ip)}
                  style={{ ...styles.detailsValMono, ...styles.pivotValue }}
                >
                  {selectedEvent.source_ip}
                </div>
              </div>

              {selectedEvent.dest_ip && (
                <div style={styles.detailsSection}>
                  <div style={styles.detailsLabel}>Destination IP Address</div>
                  <div style={styles.detailsValMono}>{selectedEvent.dest_ip}</div>
                </div>
              )}

              {selectedEvent.user && (
                <div style={styles.detailsSection}>
                  <div style={styles.detailsLabel}>Associated User (Pivot)</div>
                  <div 
                    onClick={() => pivotUser(selectedEvent.user)}
                    style={{ ...styles.detailsVal, ...styles.pivotValue }}
                  >
                    {selectedEvent.user}
                  </div>
                </div>
              )}

              <div style={styles.detailsSection}>
                <div style={styles.detailsLabel}>Message</div>
                <div style={styles.detailsMsgBox}>{selectedEvent.message}</div>
              </div>

              <div style={styles.detailsSection}>
                <div style={styles.detailsLabel}>Raw Syslog Log String</div>
                <pre style={styles.rawLogBox}>{selectedEvent.raw_log}</pre>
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
  headerActions: {
    display: 'flex',
    gap: '12px',
  },
  secondaryBtn: {
    background: 'rgba(255, 255, 255, 0.03)',
    border: '1px solid var(--border-color)',
    borderRadius: '8px',
    padding: '10px 16px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    color: '#ffffff',
    fontSize: '0.85rem',
    fontWeight: '500',
    transition: 'all 0.2s ease',
  },
  uploadLabel: {
    background: 'rgba(0, 240, 255, 0.08)',
    border: '1px solid rgba(0, 240, 255, 0.3)',
    borderRadius: '8px',
    padding: '10px 16px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    color: '#00f0ff',
    fontSize: '0.85rem',
    fontWeight: '600',
    transition: 'all 0.2s ease',
  },
  uploadResultBanner: {
    backgroundColor: 'rgba(0, 240, 255, 0.06)',
    border: '1px solid rgba(0, 240, 255, 0.2)',
    borderRadius: '8px',
    padding: '12px 16px',
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
  },
  uploadResultText: {
    fontSize: '0.85rem',
    color: '#00f0ff',
    fontWeight: '500',
  },
  filtersBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 23, 41, 0.4)',
    border: '1px solid var(--border-color)',
    borderRadius: '10px',
    padding: '14px 16px',
    gap: '16px',
    flexWrap: 'wrap',
  },
  searchForm: {
    display: 'flex',
    flexGrow: 1,
    gap: '10px',
    minWidth: '300px',
  },
  searchWrapper: {
    position: 'relative',
    flexGrow: 1,
  },
  searchIcon: {
    position: 'absolute',
    left: '12px',
    top: '50%',
    transform: 'translateY(-50%)',
  },
  searchInput: {
    width: '100%',
    padding: '10px 14px 10px 38px',
    background: 'rgba(0, 0, 0, 0.3)',
    border: '1px solid var(--border-color)',
    borderRadius: '8px',
    color: '#ffffff',
    fontSize: '0.9rem',
  },
  searchBtn: {
    background: 'linear-gradient(135deg, #00f0ff 0%, #0077ff 100%)',
    border: 'none',
    color: '#05050a',
    fontWeight: '600',
    borderRadius: '8px',
    padding: '0 20px',
    cursor: 'pointer',
  },
  selectsWrapper: {
    display: 'flex',
    gap: '10px',
    alignItems: 'center',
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
  activeFilterBadge: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    padding: '6px 12px',
    backgroundColor: 'rgba(0, 240, 255, 0.1)',
    border: '1px solid rgba(0, 240, 255, 0.25)',
    color: '#00f0ff',
    borderRadius: '20px',
    fontSize: '0.8rem',
    fontWeight: '600',
    cursor: 'pointer',
  },
  clearBtn: {
    background: 'transparent',
    border: 'none',
    color: '#ef4444',
    fontSize: '0.85rem',
    cursor: 'pointer',
    fontWeight: '600',
  },
  contentGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '20px',
    flexGrow: 1,
  },
  tableCard: {
    backgroundColor: 'var(--bg-card)',
    backdropFilter: 'blur(16px)',
    border: '1px solid var(--border-color)',
    borderRadius: '12px',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  },
  loadingBox: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '80px',
    gap: '16px',
  },
  emptyTable: {
    textAlign: 'center',
    padding: '60px',
    color: '#64748b',
    fontSize: '0.95rem',
  },
  tableRow: {
    cursor: 'pointer',
    transition: 'all 0.2s ease',
  },
  tableRowSelected: {
    backgroundColor: 'rgba(0, 240, 255, 0.04)',
    borderLeft: '3px solid #00f0ff',
  },
  sourceText: {
    fontFamily: 'JetBrains Mono',
    fontSize: '0.75rem',
    fontWeight: '700',
    color: '#94a3b8',
    backgroundColor: 'rgba(255,255,255,0.03)',
    padding: '2px 6px',
    borderRadius: '4px',
  },
  pivotCell: {
    fontFamily: 'JetBrains Mono',
    color: '#3b82f6',
    cursor: 'pointer',
    textDecoration: 'underline rgba(59, 130, 246, 0.3)',
    fontWeight: '500',
  },
  messageCell: {
    maxWidth: '350px',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    color: '#cbd5e1',
  },
  rowDetailIcon: {
    opacity: 0,
    transition: 'opacity 0.2s ease',
  },
  paginationBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '16px 20px',
    borderTop: '1px solid rgba(255, 255, 255, 0.05)',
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
  detailsCard: {
    backgroundColor: '#0a0f1d',
    border: '1px solid var(--border-color)',
    borderRadius: '12px',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    boxShadow: '0 8px 32px rgba(0, 0, 0, 0.8)',
    animation: 'slideIn 0.3s ease',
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
  closeDetailsBtn: {
    background: 'transparent',
    border: 'none',
    color: '#64748b',
    cursor: 'pointer',
  },
  detailsBody: {
    padding: '20px',
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
    overflowY: 'auto',
    maxHeight: 'calc(100vh - 220px)',
  },
  detailsSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  detailsLabel: {
    fontSize: '0.7rem',
    fontWeight: '600',
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
  },
  detailsVal: {
    fontSize: '0.9rem',
    color: '#f8fafc',
  },
  detailsValMono: {
    fontSize: '0.85rem',
    fontFamily: 'JetBrains Mono',
    color: '#f8fafc',
  },
  pivotValue: {
    color: '#00f0ff',
    cursor: 'pointer',
    textDecoration: 'underline rgba(0, 240, 255, 0.3)',
    display: 'inline-block',
  },
  detailsMsgBox: {
    fontSize: '0.9rem',
    color: '#f8fafc',
    padding: '10px 12px',
    background: 'rgba(255,255,255,0.02)',
    border: '1px solid rgba(255,255,255,0.04)',
    borderRadius: '6px',
    lineHeight: '1.4',
  },
  rawLogBox: {
    fontSize: '0.75rem',
    fontFamily: 'JetBrains Mono',
    color: '#94a3b8',
    padding: '12px',
    background: 'rgba(0,0,0,0.4)',
    border: '1px solid var(--border-color)',
    borderRadius: '6px',
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-all',
  },
};

export default EventsExplorer;
