import React, { useState, useRef } from 'react';
import {
  LayoutDashboard,
  ClipboardList,
  CalendarClock,
  BellPlus,
  Siren,
  Droplets,
  CheckCircle2,
  AlertTriangle,
  FileBarChart2,
  X,
} from 'lucide-react';
import { api, formatTime12h, formatRelativeDate } from '../api/client';
import { ReliabilityBadge, ReportStatusBadge } from './StatusBadge';

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export default function AdminDashboardView({ dashboard, onRefresh }) {
  const [adminTab, setAdminTab] = useState('overview');
  const [statusFeedback, setStatusFeedback] = useState('');

  // Report modal state
  const reportDialogRef = useRef(null);
  const [editingReport, setEditingReport] = useState(null);
  const [reportStatus, setReportStatus] = useState('Verified');
  const [adminNote, setAdminNote] = useState('');

  // Locality schedule modal state
  const scheduleDialogRef = useRef(null);
  const [editingLocality, setEditingLocality] = useState(null);
  const [supplyStart, setSupplyStart] = useState('06:30');
  const [supplyEnd, setSupplyEnd] = useState('08:00');
  const [durationMins, setDurationMins] = useState(90);
  const [supplyStatus, setSupplyStatus] = useState('Active');
  const [pressureLevel, setPressureLevel] = useState('Normal');
  const [dryDays, setDryDays] = useState([]);
  const [maintNote, setMaintNote] = useState('');

  // Alert creation form state
  const [alertLoc, setAlertLoc] = useState('all');
  const [alertType, setAlertType] = useState('Leakage');
  const [alertSeverity, setAlertSeverity] = useState('warning');
  const [alertTitle, setAlertTitle] = useState('');
  const [alertMessage, setAlertMessage] = useState('');

  const { summary, localities, reports, alerts, clusters, daily_trend, issue_breakdown } = dashboard;
  const maxTrend = Math.max(1, ...daily_trend.map((d) => d.count));

  function openReportEditor(rep) {
    setEditingReport(rep);
    setReportStatus(rep.status);
    setAdminNote(rep.admin_note || '');
    reportDialogRef.current?.showModal();
  }

  async function saveReportUpdate(e) {
    e.preventDefault();
    if (!editingReport) return;
    try {
      await api.updateReport(editingReport.id, {
        status: reportStatus,
        admin_note: adminNote,
      });
      reportDialogRef.current?.close();
      setStatusFeedback(`Updated ${editingReport.tracking_code} to "${reportStatus}".`);
      await onRefresh();
    } catch (err) {
      setStatusFeedback(err.message);
    }
  }

  function openScheduleEditor(loc) {
    setEditingLocality(loc);
    setSupplyStart(loc.supply_start);
    setSupplyEnd(loc.supply_end);
    setDurationMins(loc.duration_mins);
    setSupplyStatus(loc.supply_status);
    setPressureLevel(loc.pressure_level);
    setDryDays(loc.dry_days || []);
    setMaintNote(loc.next_maintenance_note || '');
    scheduleDialogRef.current?.showModal();
  }

  function toggleDryDay(day) {
    setDryDays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]));
  }

  async function saveScheduleUpdate(e) {
    e.preventDefault();
    if (!editingLocality) return;
    try {
      await api.updateLocality(editingLocality.id, {
        supply_start: supplyStart,
        supply_end: supplyEnd,
        duration_mins: Number(durationMins),
        dry_days: dryDays,
        supply_status: supplyStatus,
        pressure_level: pressureLevel,
        next_maintenance_note: maintNote,
      });
      scheduleDialogRef.current?.close();
      setStatusFeedback(`Saved schedule and status for ${editingLocality.name}.`);
      await onRefresh();
    } catch (err) {
      setStatusFeedback(err.message);
    }
  }

  async function handlePublishAlert(e) {
    e.preventDefault();
    if (!alertTitle.trim() || !alertMessage.trim()) return;
    try {
      await api.createAlert({
        locality_id: alertLoc,
        alert_type: alertType,
        severity: alertSeverity,
        title: alertTitle.trim(),
        message: alertMessage.trim(),
      });
      setAlertTitle('');
      setAlertMessage('');
      setStatusFeedback('Broadcast alert published to all residents.');
      await onRefresh();
    } catch (err) {
      setStatusFeedback(err.message);
    }
  }

  async function handleDismissAlert(id) {
    try {
      await api.dismissAlert(id);
      setStatusFeedback('Alert archived.');
      await onRefresh();
    } catch (err) {
      setStatusFeedback(err.message);
    }
  }

  return (
    <div className="admin-shell">
      {/* Municipal Authority Sidebar */}
      <aside className="admin-sidebar" aria-label="Authority Dashboard Navigation">
        <div style={{ marginBottom: '1.15rem', paddingBottom: '0.85rem', borderBottom: '1px solid rgba(255,255,255,0.12)' }}>
          <div style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: '#93c5fd', fontWeight: 700 }}>
            Bhopal Municipal Water Desk
          </div>
          <div style={{ fontSize: '1.1rem', fontWeight: 800, marginTop: '0.2rem' }}>
            Authority Console
          </div>
        </div>

        <nav aria-label="Authority Sections">
          {[
            { id: 'overview', label: 'Overview & Analytics', Icon: LayoutDashboard },
            { id: 'faults', label: `Fault Clusters (${clusters.length})`, Icon: Siren },
            { id: 'reports', label: `Manage Reports (${summary.active_issues})`, Icon: ClipboardList },
            { id: 'wards', label: 'Wards & Schedules', Icon: CalendarClock },
            { id: 'alerts', label: 'Broadcast Alerts', Icon: BellPlus },
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              className="admin-nav-btn"
              aria-current={adminTab === id ? 'page' : undefined}
              onClick={() => setAdminTab(id)}
            >
              <Icon size={17} aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </nav>
      </aside>

      <div>
        <div className="section-head">
          <div>
            <h1 className="section-title">Admin Dashboard — Water Supply Monitoring &amp; Issue Management</h1>
            <p className="section-desc">
              Consolidated ward visibility, automated outage clustering, and instant resident schedule &amp; alert updates.
            </p>
          </div>
        </div>

        {statusFeedback && (
          <div
            role="status"
            aria-live="polite"
            className="card"
            style={{ marginBottom: '1rem', background: '#f0fdf4', borderColor: '#86efac', color: '#14532d', fontWeight: 600 }}
          >
            {statusFeedback}
          </div>
        )}

        {/* KPI Cards */}
        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-label">
              <span>Water Reliability</span>
              <Droplets size={18} color="#0284c7" aria-hidden="true" />
            </div>
            <div className="kpi-value">{summary.overall_reliability}%</div>
            <div className="kpi-sub">{summary.total_localities} Bhopal wards monitored</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-label">
              <span>Total Reports</span>
              <FileBarChart2 size={18} color="#2563eb" aria-hidden="true" />
            </div>
            <div className="kpi-value">{summary.total_reports}</div>
            <div className="kpi-sub">Citizen &amp; leakage logs</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-label">
              <span>Active Issues</span>
              <AlertTriangle size={18} color="#dc2626" aria-hidden="true" />
            </div>
            <div className="kpi-value">{summary.active_issues}</div>
            <div className="kpi-sub">{clusters.length} priority fault clusters</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-label">
              <span>Resolved</span>
              <CheckCircle2 size={18} color="#15803d" aria-hidden="true" />
            </div>
            <div className="kpi-value">{summary.resolved_issues}</div>
            <div className="kpi-sub">Verified &amp; closed</div>
          </div>
        </div>

        {adminTab === 'overview' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div className="two-col">
              {/* 7-day Daily Issue Trend */}
              <section className="card" aria-labelledby="trend-title">
                <h2 id="trend-title" style={{ fontSize: '1.05rem', color: 'var(--navy-950)' }}>
                  Daily Water Issue Reports (Last 7 Days)
                </h2>
                <div className="bar-chart" role="img" aria-label="Bar chart of daily water issue reports over the last 7 days">
                  {daily_trend.map((d) => {
                    const pct = Math.max(8, Math.round((d.count / maxTrend) * 100));
                    return (
                      <div className="bar-col" key={d.date}>
                        <span className="bar-count">{d.count}</span>
                        <div className="bar-fill" style={{ height: `${pct}%` }} />
                        <span className="bar-label">{d.label}</span>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Issue by Type Breakdown */}
              <section className="card" aria-labelledby="breakdown-title">
                <h2 id="breakdown-title" style={{ fontSize: '1.05rem', color: 'var(--navy-950)', marginBottom: '0.85rem' }}>
                  Issue by Type
                </h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {issue_breakdown.map((item) => {
                    const color =
                      item.type === 'No Water Supply'
                        ? '#dc2626'
                        : item.type === 'Pipeline Leakage'
                          ? '#ea580c'
                          : item.type === 'Low Pressure'
                            ? '#eab308'
                            : '#0284c7';
                    return (
                      <div key={item.type}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem', marginBottom: '0.25rem' }}>
                          <span style={{ fontWeight: 600 }}>{item.type}</span>
                          <span style={{ color: 'var(--text-secondary)', fontWeight: 700 }}>
                            {item.percentage}% ({item.count})
                          </span>
                        </div>
                        <div className="progress-track">
                          <div
                            className="progress-fill"
                            style={{ width: `${item.percentage}%`, background: color }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>

            {/* Automated Fault Clusters Preview */}
            <section className="card" aria-labelledby="clusters-overview-title">
              <div className="section-head" style={{ marginBottom: '0.75rem' }}>
                <div>
                  <h2 id="clusters-overview-title" style={{ fontSize: '1.08rem', color: 'var(--navy-950)' }}>
                    Automated Outage Clustering &amp; Fault Detection
                  </h2>
                  <p className="section-desc">
                    Localities automatically flagged when multiple households report outages or leakages simultaneously.
                  </p>
                </div>
              </div>

              {clusters.length === 0 ? (
                <p style={{ color: 'var(--text-secondary)' }}>No clustered systemic faults detected right now.</p>
              ) : (
                <div style={{ display: 'grid', gap: '0.75rem' }}>
                  {clusters.map((cl) => (
                    <div
                      key={cl.id}
                      className={`alert-item ${cl.priority === 'Critical' ? 'alert-critical' : 'alert-warning'}`}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <span className={`badge ${cl.priority === 'Critical' ? 'badge-disrupted' : 'badge-low'}`}>
                            {cl.priority} Priority Fault
                          </span>
                          <strong>{cl.locality_name} ({cl.ward})</strong>
                          <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                            {cl.report_count} reports • {cl.affected_confirmations} household confirmations
                          </span>
                        </div>
                        <p style={{ fontWeight: 700, marginTop: '0.35rem', color: 'var(--navy-950)' }}>
                          {cl.probable_cause}
                        </p>
                        <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                          <strong>Recommended Action:</strong> {cl.recommended_action}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {adminTab === 'faults' && (
          <section className="card" aria-labelledby="faults-tab-title">
            <h2 id="faults-tab-title" className="section-title" style={{ marginBottom: '0.75rem' }}>
              Detected Fault &amp; Leakage Clusters
            </h2>
            {clusters.length === 0 ? (
              <p style={{ color: 'var(--text-secondary)' }}>No clustered faults detected.</p>
            ) : (
              <div style={{ display: 'grid', gap: '0.85rem' }}>
                {clusters.map((cl) => (
                  <article key={cl.id} className={`alert-item ${cl.priority === 'Critical' ? 'alert-critical' : 'alert-warning'}`}>
                    <div>
                      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                        <span className={`badge ${cl.priority === 'Critical' ? 'badge-disrupted' : 'badge-low'}`}>
                          {cl.priority}
                        </span>
                        <strong>{cl.locality_name} ({cl.ward})</strong>
                        <span>• Reliability: {cl.reliability_score}%</span>
                      </div>
                      <h3 style={{ fontSize: '1rem', marginTop: '0.4rem' }}>{cl.probable_cause}</h3>
                      <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                        <strong>Affected Societies:</strong> {cl.societies_affected.join(', ')}
                      </p>
                      <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                        <strong>Action:</strong> {cl.recommended_action}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => setAdminTab('reports')}
                    >
                      Inspect Reports
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {adminTab === 'reports' && (
          <div className="table-wrap">
            <table className="data-table">
              <caption>Recent Resident Water &amp; Leakage Reports</caption>
              <thead>
                <tr>
                  <th scope="col">Code</th>
                  <th scope="col">Locality &amp; Society</th>
                  <th scope="col">Issue Type</th>
                  <th scope="col">Confirmations</th>
                  <th scope="col">Reported At</th>
                  <th scope="col">Status</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((rep) => (
                  <tr key={rep.id}>
                    <td><strong>{rep.tracking_code}</strong></td>
                    <td>
                      <div><strong>{rep.locality_name}</strong></div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{rep.society_name}</div>
                    </td>
                    <td>{rep.issue_type}</td>
                    <td>{rep.upvotes} households</td>
                    <td>{formatRelativeDate(rep.reported_at)}</td>
                    <td><ReportStatusBadge status={rep.status} /></td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => openReportEditor(rep)}
                      >
                        Update Status
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {adminTab === 'wards' && (
          <div className="table-wrap">
            <table className="data-table">
              <caption>Ward Supply Schedules, Dry Days &amp; Reliability Control</caption>
              <thead>
                <tr>
                  <th scope="col">Locality (Ward)</th>
                  <th scope="col">Supply Window</th>
                  <th scope="col">Dry Days</th>
                  <th scope="col">Reliability</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {localities.map((loc) => (
                  <tr key={loc.id}>
                    <td>
                      <strong>{loc.name}</strong>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{loc.ward}</div>
                    </td>
                    <td>
                      {formatTime12h(loc.supply_start)} – {formatTime12h(loc.supply_end)} ({loc.duration_mins}m)
                    </td>
                    <td>{loc.dry_days.join(', ') || 'None'}</td>
                    <td>
                      <ReliabilityBadge tier={loc.status_tier} score={loc.reliability_score} />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => openScheduleEditor(loc)}
                      >
                        Edit Schedule / Status
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {adminTab === 'alerts' && (
          <div className="two-col">
            <section className="card" aria-labelledby="publish-alert-title">
              <h2 id="publish-alert-title" style={{ fontSize: '1.1rem', marginBottom: '0.85rem' }}>
                Publish Resident Alert (Leakage / Tanker / Schedule Change)
              </h2>
              <form className="form-stack" onSubmit={handlePublishAlert}>
                <div className="field">
                  <label htmlFor="alert-locality">Target Locality</label>
                  <select
                    id="alert-locality"
                    className="select"
                    value={alertLoc}
                    onChange={(e) => setAlertLoc(e.target.value)}
                  >
                    <option value="all">All Bhopal Wards</option>
                    {localities.map((l) => (
                      <option key={l.id} value={l.id}>{l.name} ({l.ward})</option>
                    ))}
                  </select>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div className="field">
                    <label htmlFor="alert-type">Alert Type</label>
                    <select
                      id="alert-type"
                      className="select"
                      value={alertType}
                      onChange={(e) => setAlertType(e.target.value)}
                    >
                      <option value="Leakage">Pipeline Leakage</option>
                      <option value="Maintenance">Maintenance Shutdown</option>
                      <option value="Schedule Change">Schedule / Dry-Day Change</option>
                      <option value="Tanker Dispatch">Tanker Dispatch</option>
                      <option value="Restored">Supply Restored</option>
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="alert-severity">Severity</label>
                    <select
                      id="alert-severity"
                      className="select"
                      value={alertSeverity}
                      onChange={(e) => setAlertSeverity(e.target.value)}
                    >
                      <option value="critical">Critical (Red)</option>
                      <option value="warning">Warning (Amber)</option>
                      <option value="info">Info (Blue)</option>
                    </select>
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="alert-title">Alert Title</label>
                  <input
                    id="alert-title"
                    type="text"
                    className="input"
                    value={alertTitle}
                    onChange={(e) => setAlertTitle(e.target.value)}
                    placeholder="e.g., Tanker stationed at Arera Colony E-2 Park"
                    required
                  />
                </div>

                <div className="field">
                  <label htmlFor="alert-msg">Message to Residents</label>
                  <textarea
                    id="alert-msg"
                    className="textarea"
                    value={alertMessage}
                    onChange={(e) => setAlertMessage(e.target.value)}
                    placeholder="Explain what happened, expected restoration time, or tanker availability..."
                    required
                  />
                </div>

                <button type="submit" className="btn btn-primary">
                  Publish Live Alert
                </button>
              </form>
            </section>

            <section className="card" aria-labelledby="active-alerts-admin">
              <h2 id="active-alerts-admin" style={{ fontSize: '1.1rem', marginBottom: '0.85rem' }}>
                Currently Active Alerts ({alerts.length})
              </h2>
              <div className="alert-list">
                {alerts.map((al) => (
                  <div key={al.id} className={`alert-item alert-${al.severity}`}>
                    <div>
                      <span className="badge badge-info">{al.alert_type}</span>
                      <h3 style={{ fontSize: '0.95rem', marginTop: '0.3rem' }}>{al.title}</h3>
                      <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>{al.message}</p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleDismissAlert(al.id)}
                    >
                      Archive
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </div>

      {/* Native Modal Dialog 1: Update Report Status */}
      <dialog ref={reportDialogRef} aria-labelledby="report-dialog-title">
        <div className="dialog-head">
          <h1 id="report-dialog-title" style={{ fontSize: '1.15rem' }}>
            Update Complaint {editingReport?.tracking_code}
          </h1>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            aria-label="Close complaint dialog"
            onClick={() => reportDialogRef.current?.close()}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <form onSubmit={saveReportUpdate}>
          <div className="dialog-body form-stack">
            <div className="field">
              <label htmlFor="modal-rep-status">Complaint Status</label>
              <select
                id="modal-rep-status"
                className="select"
                value={reportStatus}
                onChange={(e) => setReportStatus(e.target.value)}
              >
                <option value="Reported">Reported</option>
                <option value="Verified">Verified</option>
                <option value="In Progress">In Progress</option>
                <option value="Resolved">Resolved</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="modal-rep-note">Public Engineer / Resolution Note</label>
              <textarea
                id="modal-rep-note"
                className="textarea"
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                placeholder="Tell residents what repair action is underway or when water was restored..."
              />
            </div>
          </div>
          <div className="dialog-foot">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => reportDialogRef.current?.close()}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Save Update
            </button>
          </div>
        </form>
      </dialog>

      {/* Native Modal Dialog 2: Update Locality Schedule */}
      <dialog ref={scheduleDialogRef} aria-labelledby="schedule-dialog-title">
        <div className="dialog-head">
          <h1 id="schedule-dialog-title" style={{ fontSize: '1.15rem' }}>
            Edit Schedule — {editingLocality?.name}
          </h1>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            aria-label="Close schedule dialog"
            onClick={() => scheduleDialogRef.current?.close()}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <form onSubmit={saveScheduleUpdate}>
          <div className="dialog-body form-stack">
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.65rem' }}>
              <div className="field">
                <label htmlFor="sched-start">Start Time</label>
                <input
                  id="sched-start"
                  type="time"
                  className="input"
                  value={supplyStart}
                  onChange={(e) => setSupplyStart(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="sched-end">End Time</label>
                <input
                  id="sched-end"
                  type="time"
                  className="input"
                  value={supplyEnd}
                  onChange={(e) => setSupplyEnd(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="sched-dur">Duration (mins)</label>
                <input
                  id="sched-dur"
                  type="text"
                  inputMode="numeric"
                  className="input"
                  value={durationMins}
                  onChange={(e) => setDurationMins(e.target.value)}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
              <div className="field">
                <label htmlFor="sched-status">Supply Status</label>
                <select
                  id="sched-status"
                  className="select"
                  value={supplyStatus}
                  onChange={(e) => setSupplyStatus(e.target.value)}
                >
                  <option value="Active">Active</option>
                  <option value="Low Pressure">Low Pressure</option>
                  <option value="Disrupted">Disrupted</option>
                  <option value="No Supply Day">No Supply Day</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="sched-pressure">Pressure</label>
                <select
                  id="sched-pressure"
                  className="select"
                  value={pressureLevel}
                  onChange={(e) => setPressureLevel(e.target.value)}
                >
                  <option value="Normal">Normal</option>
                  <option value="Low">Low</option>
                  <option value="None">None</option>
                </select>
              </div>
            </div>

            <fieldset className="clean-fieldset">
              <legend className="field-legend" style={{ marginBottom: '0.4rem' }}>
                No-Supply / Dry Days
              </legend>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                {WEEKDAYS.map((day) => (
                  <label
                    key={day}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      padding: '0.35rem 0.65rem',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color)',
                      background: dryDays.includes(day) ? 'var(--amber-100)' : '#ffffff',
                      cursor: 'pointer',
                      fontSize: '0.84rem',
                      fontWeight: 600,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={dryDays.includes(day)}
                      onChange={() => toggleDryDay(day)}
                    />
                    {day.slice(0, 3)}
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="field">
              <label htmlFor="sched-note">Maintenance / Tanker Notice</label>
              <textarea
                id="sched-note"
                className="textarea"
                value={maintNote}
                onChange={(e) => setMaintNote(e.target.value)}
              />
            </div>
          </div>

          <div className="dialog-foot">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => scheduleDialogRef.current?.close()}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Save Schedule
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
