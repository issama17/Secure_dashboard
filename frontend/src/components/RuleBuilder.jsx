import React, { useState, useEffect } from 'react';
import { 
  Sliders, 
  Plus, 
  Trash2, 
  ToggleLeft, 
  ToggleRight, 
  RefreshCw, 
  Info,
  Shield,
  Clock,
  HelpCircle
} from 'lucide-react';

const RuleBuilder = ({ fetchWithAuth, isAdmin }) => {
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(false);
  
  // Rule Creation Form State
  const [showForm, setShowForm] = useState(false);
  const [ruleId, setRuleId] = useState('');
  const [ruleName, setRuleName] = useState('');
  const [ruleDesc, setRuleDesc] = useState('');
  const [ruleSeverity, setRuleSeverity] = useState('HIGH');
  const [ruleType, setRuleType] = useState('threshold');
  
  // Definition parameters
  const [eventType, setEventType] = useState('login_failed');
  const [timeWindow, setTimeWindow] = useState(60);
  const [groupBy, setGroupBy] = useState('source_ip');
  const [threshold, setThreshold] = useState(5);
  const [riskScore, setRiskScore] = useState(7.5);
  
  // Match definition params
  const [matchField, setMatchField] = useState('message');
  const [matchValue, setMatchValue] = useState('');

  // Sequence definition params
  const [firstEventType, setFirstEventType] = useState('login_failed');
  const [secondEventType, setSecondEventType] = useState('login_success');

  const loadRules = async () => {
    try {
      setLoading(true);
      const data = await fetchWithAuth('/api/rules/');
      setRules(data);
    } catch (err) {
      console.error('Failed to load rules', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRules();
  }, []);

  const handleToggleRule = async (rule) => {
    try {
      const updatedRule = {
        id: rule.id,
        name: rule.name,
        description: rule.description,
        severity: rule.severity,
        is_active: !rule.is_active,
        definition: rule.definition
      };
      
      const response = await fetchWithAuth(`/api/rules/${rule.id}`, {
        method: 'PUT',
        body: JSON.stringify(updatedRule)
      });
      
      setRules(rules.map(r => r.id === rule.id ? { ...r, is_active: response.is_active } : r));
    } catch (err) {
      console.error('Failed to toggle rule active state', err);
    }
  };

  const handleDeleteRule = async (ruleId) => {
    if (!window.confirm(`Are you sure you want to delete correlation rule '${ruleId}'?`)) return;
    
    try {
      await fetchWithAuth(`/api/rules/${ruleId}`, {
        method: 'DELETE'
      });
      setRules(rules.filter(r => r.id !== ruleId));
    } catch (err) {
      console.error('Failed to delete rule', err);
    }
  };

  const handleCreateRule = async (e) => {
    e.preventDefault();
    
    // Construct rule definition based on ruleType
    let definition = {};
    if (ruleType === 'threshold') {
      definition = {
        type: 'threshold',
        event_type: eventType,
        time_window: Number(timeWindow),
        group_by: groupBy,
        threshold: Number(threshold),
        risk_score: Number(riskScore)
      };
    } else if (ruleType === 'match') {
      definition = {
        type: 'match',
        event_type: eventType,
        match_field: matchField,
        match_value: matchValue,
        risk_score: Number(riskScore)
      };
    } else if (ruleType === 'sequence') {
      definition = {
        type: 'sequence',
        first_event_type: firstEventType,
        second_event_type: secondEventType,
        time_window: Number(timeWindow),
        group_by: groupBy,
        threshold: Number(threshold),
        risk_score: Number(riskScore)
      };
    }

    const payload = {
      id: ruleId,
      name: ruleName,
      description: ruleDesc,
      severity: ruleSeverity,
      is_active: true,
      definition: definition
    };

    try {
      const newRule = await fetchWithAuth('/api/rules/', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      
      setRules([...rules, newRule]);
      setShowForm(false);
      
      // Reset form
      setRuleId('');
      setRuleName('');
      setRuleDesc('');
      setRuleSeverity('HIGH');
      setRuleType('threshold');
    } catch (err) {
      alert(err.detail || 'Failed to create correlation rule. Verify the ID is unique.');
    }
  };

  return (
    <div style={styles.container}>
      {/* Title */}
      <header style={styles.header}>
        <div>
          <h2 style={styles.title}>CORRELATION RULES ENGINE</h2>
          <p style={styles.subtitle}>Define real-time security scanning patterns and custom risk threshold rules</p>
        </div>
        <div style={styles.headerActions}>
          <button onClick={loadRules} style={styles.refreshButton}>
            <RefreshCw size={16} />
          </button>
          {isAdmin && (
            <button onClick={() => setShowForm(!showForm)} style={styles.addBtn}>
              <Plus size={16} />
              <span>{showForm ? "Cancel Builder" : "Create New Rule"}</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Grid: Builder + List */}
      <div style={styles.contentGrid}>
        
        {/* Visual Rule Builder Panel */}
        {showForm && (
          <div style={styles.builderCard}>
            <h3 style={styles.builderTitle}>Rule Definition Wizard</h3>
            <form onSubmit={handleCreateRule} style={styles.builderForm}>
              <div style={styles.formRow}>
                <div style={{ flex: 1 }}>
                  <label style={styles.label}>Unique Rule ID (e.g. web_brute_force)</label>
                  <input 
                    type="text" 
                    required 
                    value={ruleId}
                    onChange={(e) => setRuleId(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                    placeholder="letters, numbers, underscore only"
                    className="form-input"
                  />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={styles.label}>Friendly Rule Name</label>
                  <input 
                    type="text" 
                    required 
                    value={ruleName}
                    onChange={(e) => setRuleName(e.target.value)}
                    placeholder="e.g. Apache Web Brute Force"
                    className="form-input"
                  />
                </div>
              </div>

              <div>
                <label style={styles.label}>Rule Description</label>
                <textarea 
                  required 
                  value={ruleDesc}
                  onChange={(e) => setRuleDesc(e.target.value)}
                  placeholder="Explain what security pattern this rule detects..."
                  style={styles.textarea}
                />
              </div>

              <div style={styles.formRow}>
                <div style={{ flex: 1 }}>
                  <label style={styles.label}>Alert Severity</label>
                  <select 
                    value={ruleSeverity} 
                    onChange={(e) => setRuleSeverity(e.target.value)}
                    style={styles.select}
                  >
                    <option value="CRITICAL">CRITICAL</option>
                    <option value="HIGH">HIGH</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="LOW">LOW</option>
                    <option value="INFO">INFO</option>
                  </select>
                </div>

                <div style={{ flex: 1 }}>
                  <label style={styles.label}>Correlation Type</label>
                  <select 
                    value={ruleType} 
                    onChange={(e) => setRuleType(e.target.value)}
                    style={styles.select}
                  >
                    <option value="threshold">Threshold (X events in time window)</option>
                    <option value="match">Match (Match signature pattern)</option>
                    <option value="sequence">Sequence (A followed by B in time)</option>
                  </select>
                </div>
              </div>

              <div style={styles.divider} />

              {/* Dynamic rule parameters */}
              {ruleType === 'threshold' && (
                <div style={styles.dynamicParams}>
                  <h4 style={styles.paramTitle}>Threshold Conditions</h4>
                  <div style={styles.formRow}>
                    <div style={{ flex: 1 }}>
                      <label style={styles.label}>Event Type to Monitor</label>
                      <input 
                        type="text" 
                        required 
                        value={eventType} 
                        onChange={(e) => setEventType(e.target.value)}
                        className="form-input"
                      />
                    </div>
                    <div style={{ flex: 1 }}>
                      <label style={styles.label}>Group / Aggregate By</label>
                      <select value={groupBy} onChange={(e) => setGroupBy(e.target.value)} style={styles.select}>
                        <option value="source_ip">Source IP Address</option>
                        <option value="user">User Account Name</option>
                        <option value="dest_ip">Destination IP Address</option>
                      </select>
                    </div>
                  </div>

                  <div style={styles.formRow}>
                    <div style={{ flex: 1 }}>
                      <label style={styles.label}>Occurrences Threshold</label>
                      <input 
                        type="number" 
                        required 
                        min="1" 
                        value={threshold} 
                        onChange={(e) => setThreshold(e.target.value)}
                        className="form-input"
                      />
                    </div>
                    <div style={{ flex: 1 }}>
                      <label style={styles.label}>Time Window (seconds)</label>
                      <input 
                        type="number" 
                        required 
                        min="5" 
                        value={timeWindow} 
                        onChange={(e) => setTimeWindow(e.target.value)}
                        className="form-input"
                      />
                    </div>
                    <div style={{ flex: 1 }}>
                      <label style={styles.label}>Trigger Risk Score (1-10)</label>
                      <input 
                        type="number" 
                        required 
                        step="0.1" 
                        min="1" 
                        max="10" 
                        value={riskScore} 
                        onChange={(e) => setRiskScore(e.target.value)}
                        className="form-input"
                      />
                    </div>
                  </div>
                </div>
              )}

              {ruleType === 'match' && (
                <div style={styles.dynamicParams}>
                  <h4 style={styles.paramTitle}>Signature Match Conditions</h4>
                  <div style={styles.formRow}>
                    <div style={{ flex: 1 }}>
                      <label style={styles.label}>Event Type</label>
                      <input 
                        type="text" 
                        required 
                        value={eventType} 
                        onChange={(e) => setEventType(e.target.value)}
                        className="form-input"
                      />
                    </div>
                    <div style={{ flex: 1 }}>
                      <label style={styles.label}>Match Field</label>
                      <select value={matchField} onChange={(e) => setMatchField(e.target.value)} style={styles.select}>
                        <option value="message">Event Message Payload</option>
                        <option value="raw_log">Raw Log String</option>
                        <option value="user">User Account</option>
                      </select>
                    </div>
                  </div>

                  <div style={styles.formRow}>
                    <div style={{ flex: 2 }}>
                      <label style={styles.label}>Match Text / Substring Value</label>
                      <input 
                        type="text" 
                        required 
                        value={matchValue} 
                        onChange={(e) => setMatchValue(e.target.value)}
                        placeholder="e.g. select+ or etc/passwd"
                        className="form-input"
                      />
                    </div>
                    <div style={{ flex: 1 }}>
                      <label style={styles.label}>Trigger Risk Score (1-10)</label>
                      <input 
                        type="number" 
                        required 
                        step="0.1" 
                        min="1" 
                        max="10" 
                        value={riskScore} 
                        onChange={(e) => setRiskScore(e.target.value)}
                        className="form-input"
                      />
                    </div>
                  </div>
                </div>
              )}

              {ruleType === 'sequence' && (
                <div style={styles.dynamicParams}>
                  <h4 style={styles.paramTitle}>Sequence Link Conditions</h4>
                  <div style={styles.formRow}>
                    <div style={{ flex: 1 }}>
                      <label style={styles.label}>Step 1: First Event Type</label>
                      <input 
                        type="text" 
                        required 
                        value={firstEventType} 
                        onChange={(e) => setFirstEventType(e.target.value)}
                        className="form-input"
                      />
                    </div>
                    <div style={{ flex: 1 }}>
                      <label style={styles.label}>Step 2: Second Event Type</label>
                      <input 
                        type="text" 
                        required 
                        value={secondEventType} 
                        onChange={(e) => setSecondEventType(e.target.value)}
                        className="form-input"
                      />
                    </div>
                  </div>

                  <div style={styles.formRow}>
                    <div style={{ flex: 1 }}>
                      <label style={styles.label}>Step 1 Count Threshold</label>
                      <input 
                        type="number" 
                        required 
                        min="1" 
                        value={threshold} 
                        onChange={(e) => setThreshold(e.target.value)}
                        className="form-input"
                      />
                    </div>
                    <div style={{ flex: 1 }}>
                      <label style={styles.label}>Aggregate Link Field</label>
                      <select value={groupBy} onChange={(e) => setGroupBy(e.target.value)} style={styles.select}>
                        <option value="source_ip">Source IP Address</option>
                        <option value="user">User Account Name</option>
                      </select>
                    </div>
                  </div>

                  <div style={styles.formRow}>
                    <div style={{ flex: 1 }}>
                      <label style={styles.label}>Time Window (seconds)</label>
                      <input 
                        type="number" 
                        required 
                        min="10" 
                        value={timeWindow} 
                        onChange={(e) => setTimeWindow(e.target.value)}
                        className="form-input"
                      />
                    </div>
                    <div style={{ flex: 1 }}>
                      <label style={styles.label}>Trigger Risk Score (1-10)</label>
                      <input 
                        type="number" 
                        required 
                        step="0.1" 
                        min="1" 
                        max="10" 
                        value={riskScore} 
                        onChange={(e) => setRiskScore(e.target.value)}
                        className="form-input"
                      />
                    </div>
                  </div>
                </div>
              )}

              <button type="submit" className="btn-primary" style={{ marginTop: '10px' }}>
                <Plus size={16} /> Save Correlation Rule
              </button>
            </form>
          </div>
        )}

        {/* Active Rules List Pane */}
        <div style={{ ...styles.listCard, gridColumn: showForm ? 'span 2' : 'span 3' }}>
          <h3 style={styles.listHeading}>Active Correlation Rules ({rules.length})</h3>
          
          {loading ? (
            <div style={styles.loadingBox}>
              <RefreshCw size={24} className="animate-spin" color="#00f0ff" />
              <span style={{ color: '#64748b' }}>Refreshing rules repository...</span>
            </div>
          ) : rules.length === 0 ? (
            <div style={styles.emptyList}>No rules defined in engine.</div>
          ) : (
            <div style={styles.rulesList}>
              {rules.map((rule) => {
                const def = rule.definition || {};
                return (
                  <div key={rule.id} style={styles.ruleItem}>
                    <div style={styles.ruleHead}>
                      <div>
                        <div style={styles.ruleIdLabel}>{rule.id}</div>
                        <h4 style={styles.ruleNameText}>{rule.name}</h4>
                      </div>
                      
                      <div style={styles.ruleActions}>
                        <span className={`severity-badge ${rule.severity.toLowerCase()}`} style={{ marginRight: '8px' }}>
                          {rule.severity}
                        </span>
                        
                        <button 
                          onClick={() => handleToggleRule(rule)} 
                          style={styles.toggleBtn}
                          title={rule.is_active ? "Rule is Active. Click to deactivate." : "Rule is Inactive. Click to activate."}
                        >
                          {rule.is_active ? (
                            <ToggleRight size={26} color="#00ff88" />
                          ) : (
                            <ToggleLeft size={26} color="#ef4444" />
                          )}
                        </button>

                        {isAdmin && (
                          <button onClick={() => handleDeleteRule(rule.id)} style={styles.deleteBtn}>
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    </div>

                    <p style={styles.ruleDescText}>{rule.description}</p>

                    {/* Meta info box mapping rule type definitions */}
                    <div style={styles.ruleMetaBox}>
                      <span style={styles.typeBadge}>TYPE: {def.type?.toUpperCase()}</span>
                      
                      {def.type === 'threshold' && (
                        <span style={styles.metaDetail}>
                          Aggregates <b>{def.threshold}x</b> of <b>{def.event_type}</b> by <b>{def.group_by}</b> inside <b>{def.time_window}s</b>.
                        </span>
                      )}

                      {def.type === 'match' && (
                        <span style={styles.metaDetail}>
                          Matches <b>{def.event_type}</b> where <b>{def.match_field}</b> contains <i>"{def.match_value}"</i>.
                        </span>
                      )}

                      {def.type === 'sequence' && (
                        <span style={styles.metaDetail}>
                          Requires <b>{def.threshold}x</b> of <b>{def.first_event_type}</b> followed by <b>{def.second_event_type}</b> by <b>{def.group_by}</b> in <b>{def.time_window}s</b>.
                        </span>
                      )}

                      <span style={styles.riskScoreBadge}>Risk: {def.risk_score}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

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
    alignItems: 'center',
  },
  refreshButton: {
    background: 'rgba(255, 255, 255, 0.03)',
    border: '1px solid var(--border-color)',
    borderRadius: '8px',
    padding: '10px',
    cursor: 'pointer',
    color: '#94a3b8',
  },
  addBtn: {
    background: 'rgba(0, 240, 255, 0.08)',
    border: '1px solid rgba(0, 240, 255, 0.3)',
    borderRadius: '8px',
    padding: '10px 16px',
    cursor: 'pointer',
    color: '#00f0ff',
    fontSize: '0.85rem',
    fontWeight: '600',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  contentGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '20px',
    flexGrow: 1,
  },
  builderCard: {
    backgroundColor: '#0a0f1d',
    border: '1px solid var(--border-color)',
    borderRadius: '12px',
    padding: '20px',
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
    maxHeight: 'calc(100vh - 220px)',
    overflowY: 'auto',
    boxShadow: '0 8px 32px rgba(0,0,0,0.6)',
  },
  builderTitle: {
    fontSize: '1rem',
    fontWeight: '700',
    color: '#00f0ff',
    borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
    paddingBottom: '10px',
  },
  builderForm: {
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
  select: {
    width: '100%',
    padding: '10px 12px',
    background: 'rgba(0,0,0,0.3)',
    border: '1px solid var(--border-color)',
    borderRadius: '8px',
    color: '#ffffff',
    fontSize: '0.9rem',
    outline: 'none',
  },
  textarea: {
    width: '100%',
    height: '60px',
    padding: '10px 12px',
    background: 'rgba(0,0,0,0.3)',
    border: '1px solid var(--border-color)',
    borderRadius: '8px',
    color: '#ffffff',
    fontSize: '0.85rem',
    outline: 'none',
    resize: 'none',
    fontFamily: 'var(--font-sans)',
  },
  divider: {
    height: '1px',
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  dynamicParams: {
    background: 'rgba(255,255,255,0.01)',
    border: '1px solid rgba(255,255,255,0.03)',
    borderRadius: '8px',
    padding: '14px',
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  paramTitle: {
    fontSize: '0.8rem',
    color: '#94a3b8',
    fontWeight: '700',
  },
  listCard: {
    backgroundColor: 'var(--bg-card)',
    backdropFilter: 'blur(16px)',
    border: '1px solid var(--border-color)',
    borderRadius: '12px',
    padding: '20px',
    display: 'flex',
    flexDirection: 'column',
    maxHeight: 'calc(100vh - 220px)',
    overflowY: 'auto',
  },
  listHeading: {
    fontSize: '1rem',
    fontWeight: '700',
    color: '#ffffff',
    marginBottom: '16px',
    borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
    paddingBottom: '10px',
  },
  loadingBox: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '60px',
    gap: '16px',
  },
  emptyList: {
    textAlign: 'center',
    padding: '60px',
    color: '#64748b',
  },
  rulesList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '14px',
  },
  ruleItem: {
    background: 'rgba(255,255,255,0.01)',
    border: '1px solid rgba(255,255,255,0.03)',
    borderRadius: '10px',
    padding: '18px',
    transition: 'all 0.2s ease',
  },
  ruleHead: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '8px',
  },
  ruleIdLabel: {
    fontFamily: 'JetBrains Mono',
    fontSize: '0.75rem',
    fontWeight: '700',
    color: '#00f0ff',
  },
  ruleNameText: {
    fontSize: '0.95rem',
    fontWeight: '600',
    color: '#f8fafc',
    marginTop: '2px',
  },
  ruleActions: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
  },
  toggleBtn: {
    background: 'transparent',
    border: 'none',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
  },
  deleteBtn: {
    background: 'rgba(239, 68, 68, 0.05)',
    border: '1px solid rgba(239, 68, 68, 0.2)',
    padding: '6px',
    borderRadius: '6px',
    color: '#ef4444',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
  },
  ruleDescText: {
    fontSize: '0.85rem',
    color: '#94a3b8',
    lineHeight: '1.4',
    marginBottom: '12px',
  },
  ruleMetaBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    background: 'rgba(0,0,0,0.3)',
    padding: '8px 12px',
    borderRadius: '6px',
    fontSize: '0.8rem',
    flexWrap: 'wrap',
  },
  typeBadge: {
    fontFamily: 'JetBrains Mono',
    fontSize: '0.7rem',
    fontWeight: '700',
    color: '#a855f7',
    background: 'rgba(168, 85, 247, 0.1)',
    padding: '2px 6px',
    borderRadius: '4px',
  },
  metaDetail: {
    flexGrow: 1,
    color: '#cbd5e1',
  },
  riskScoreBadge: {
    fontFamily: 'JetBrains Mono',
    fontSize: '0.7rem',
    fontWeight: '700',
    color: '#eab308',
    background: 'rgba(234, 179, 8, 0.1)',
    padding: '2px 6px',
    borderRadius: '4px',
  },
};

export default RuleBuilder;
