import React, { useState } from 'react';
import {
  Droplets,
  MapPin,
  Clock,
  CalendarOff,
  AlertTriangle,
  CheckCircle2,
  PhoneCall,
  ThermometerSun,
  BellRing,
  ArrowRight,
  ThumbsUp,
  ThumbsDown,
  Gauge,
} from 'lucide-react';
import { ReliabilityBadge } from './StatusBadge';
import { formatTime12h, formatRelativeDate } from '../api/client';

export default function HomeView({
  dashboard,
  weather,
  selectedLocality,
  onSelectLocality,
  onNavigate,
  onCheckin,
  onOpenAddArea,
}) {
  const [checkinFeedback, setCheckinFeedback] = useState('');
  const [submittingCheckin, setSubmittingCheckin] = useState(false);
  const [locQuery, setLocQuery] = useState('');

  const { summary, localities, alerts } = dashboard;

  async function handleQuickCheckin(received, pressure) {
    if (!selectedLocality) return;
    setSubmittingCheckin(true);
    setCheckinFeedback('');
    try {
      await onCheckin({
        locality_id: selectedLocality.id,
        society_name: selectedLocality.societies?.[0] || selectedLocality.name,
        received,
        pressure,
        actual_duration_mins: received ? selectedLocality.duration_mins : 0,
        note: received ? `Quick check-in (${pressure} pressure)` : 'Quick check-in: No water received',
      });
      setCheckinFeedback(
        received
          ? 'Thank you! Your delivery confirmation updated your neighbourhood reliability score.'
          : 'Recorded! Neighbours and ward engineers have been notified of zero supply.'
      );
    } catch (err) {
      setCheckinFeedback(err.message || 'Could not save check-in.');
    } finally {
      setSubmittingCheckin(false);
    }
  }

  return (
    <div>
      {/* Hero + My Society Immediate Answer Card */}
      <section className="hero-grid" aria-label="Overview and My Society Water Status">
        <div className="hero-card">
          <div>
            <span className="hero-badge">
              <Droplets size={15} aria-hidden="true" />
              Bhopal Neighbourhood Water Reliability
            </span>
            <h1 className="hero-title" style={{ marginTop: '0.85rem' }}>
              Track, Report and Solve <span>Water Supply Issues</span> in Your Area
            </h1>
            <p className="hero-subtitle" style={{ marginTop: '0.85rem' }}>
              Know exactly when water arrives in your society, how long it runs, which days are dry days,
              and report pipeline leakages directly to municipal engineers—without endless calls.
            </p>
          </div>

          <div className="hero-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onNavigate('report')}
            >
              <AlertTriangle size={18} aria-hidden="true" />
              Report Water / Leak Issue
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => onNavigate('map')}
            >
              <MapPin size={18} aria-hidden="true" />
              View Live Reliability Map
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => onNavigate('schedules')}
            >
              <Clock size={18} aria-hidden="true" />
              All Society Timings
            </button>
          </div>

          <div className="hero-pillars">
            <div className="pillar-item">
              <Clock size={18} color="#0284c7" aria-hidden="true" />
              <span>Exact Timings &amp; Dry Days</span>
            </div>
            <div className="pillar-item">
              <MapPin size={18} color="#0284c7" aria-hidden="true" />
              <span>Live Neighbourhood Map</span>
            </div>
            <div className="pillar-item">
              <BellRing size={18} color="#0284c7" aria-hidden="true" />
              <span>Leakage &amp; Tanker Alerts</span>
            </div>
          </div>
        </div>

        {/* My Society Card */}
        {selectedLocality && (
          <div className="society-hero-card">
            <div>
              <div className="society-hero-top">
                <div>
                  <span style={{ fontSize: '0.78rem', color: '#93c5fd', fontWeight: 600 }}>
                    MY NEIGHBOURHOOD • {selectedLocality.ward}
                  </span>
                  <h2 style={{ fontSize: '1.5rem', marginTop: '0.2rem', color: '#ffffff' }}>
                    {selectedLocality.name}
                  </h2>
                </div>
                <ReliabilityBadge
                  tier={selectedLocality.status_tier}
                  score={selectedLocality.reliability_score}
                  label={selectedLocality.status_label}
                />
              </div>

              <div className="society-stats-grid" style={{ marginTop: '1rem' }}>
                <div className="society-stat-box">
                  <div className="society-stat-label">Supply Time Today</div>
                  <div className="society-stat-val">
                    {selectedLocality.is_dry_day_today
                      ? 'No Supply Today'
                      : `${formatTime12h(selectedLocality.supply_start)} – ${formatTime12h(selectedLocality.supply_end)}`}
                  </div>
                </div>
                <div className="society-stat-box">
                  <div className="society-stat-label">Supply Duration</div>
                  <div className="society-stat-val">
                    {selectedLocality.is_dry_day_today
                      ? '0 mins (Dry Day)'
                      : `${selectedLocality.duration_mins} minutes`}
                  </div>
                </div>
                <div className="society-stat-box">
                  <div className="society-stat-label">No-Supply / Dry Days</div>
                  <div className="society-stat-val">
                    {selectedLocality.dry_days.length > 0
                      ? selectedLocality.dry_days.join(', ')
                      : 'Daily Supply'}
                  </div>
                </div>
                <div className="society-stat-box">
                  <div className="society-stat-label">Current Pressure &amp; Issues</div>
                  <div className="society-stat-val">
                    {selectedLocality.pressure_level} • {selectedLocality.active_issues_count} Active
                  </div>
                </div>
              </div>

              {selectedLocality.next_maintenance_note && (
                <p
                  style={{
                    marginTop: '0.85rem',
                    fontSize: '0.84rem',
                    color: '#e0f2fe',
                    background: 'rgba(14, 165, 233, 0.16)',
                    padding: '0.6rem 0.75rem',
                    borderRadius: '8px',
                    border: '1px solid rgba(186, 230, 253, 0.25)',
                  }}
                >
                  <strong>Notice:</strong> {selectedLocality.next_maintenance_note}
                </p>
              )}
            </div>

            {/* 1-Tap Household Confirmation */}
            <div className="checkin-strip">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.84rem', fontWeight: 700, color: '#ffffff' }}>
                  Did water reach your tap today?
                </span>
                <span style={{ fontSize: '0.76rem', color: '#bae6fd' }}>
                  <PhoneCall size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} aria-hidden="true" />
                  Tanker: {selectedLocality.tanker_helpline}
                </span>
              </div>

              <div className="checkin-buttons">
                <button
                  type="button"
                  className="checkin-btn"
                  disabled={submittingCheckin}
                  onClick={() => handleQuickCheckin(true, 'Good')}
                >
                  <ThumbsUp size={15} aria-hidden="true" />
                  Yes, Received
                </button>
                <button
                  type="button"
                  className="checkin-btn"
                  disabled={submittingCheckin}
                  onClick={() => handleQuickCheckin(true, 'Low')}
                >
                  <Gauge size={15} aria-hidden="true" />
                  Low Pressure
                </button>
                <button
                  type="button"
                  className="checkin-btn"
                  disabled={submittingCheckin}
                  onClick={() => handleQuickCheckin(false, 'None')}
                >
                  <ThumbsDown size={15} aria-hidden="true" />
                  No Water
                </button>
              </div>

              {checkinFeedback && (
                <p
                  role="status"
                  aria-live="polite"
                  style={{ marginTop: '0.55rem', fontSize: '0.8rem', color: '#86efac', fontWeight: 600 }}
                >
                  {checkinFeedback}
                </p>
              )}
            </div>
          </div>
        )}
      </section>

      {/* City Summary KPI Strip */}
      <section className="kpi-grid" aria-label="Bhopal Water Supply Summary">
        <div className="kpi-card">
          <div className="kpi-label">
            <span>City Water Reliability</span>
            <Droplets size={18} color="#0284c7" aria-hidden="true" />
          </div>
          <div className="kpi-value">{summary.overall_reliability}%</div>
          <div className="kpi-sub">
            {summary.good_localities} good • {summary.low_localities} low • {summary.disrupted_localities} disrupted
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>Active Supply &amp; Leak Issues</span>
            <AlertTriangle size={18} color="#dc2626" aria-hidden="true" />
          </div>
          <div className="kpi-value">{summary.active_issues}</div>
          <div className="kpi-sub">
            {summary.detected_fault_clusters} automated fault clusters flagged
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>Resolved Complaints</span>
            <CheckCircle2 size={18} color="#15803d" aria-hidden="true" />
          </div>
          <div className="kpi-value">{summary.resolved_issues}</div>
          <div className="kpi-sub">Out of {summary.total_reports} total community reports</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>Bhopal Demand Weather</span>
            <ThermometerSun size={18} color="#d97706" aria-hidden="true" />
          </div>
          <div className="kpi-value">{weather ? `${weather.temperature_c}°C` : '26°C'}</div>
          <div className="kpi-sub">{weather?.demand_advisory || 'Standard supply monitoring active'}</div>
        </div>
      </section>

      {/* Live Alerts + Quick Locality Snapshot */}
      <div className="two-col">
        <section className="card" aria-labelledby="alerts-heading">
          <div className="section-head">
            <div>
              <h2 id="alerts-heading" className="section-title">
                Live Leakage, Maintenance &amp; Dry-Day Alerts
              </h2>
              <p className="section-desc">
                Transparent updates so every society knows what is happening and when supply resumes.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onNavigate('reports')}
            >
              All Reports <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>

          <div className="alert-list">
            {alerts.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>No active disruption alerts right now.</p>
            ) : (
              alerts.map((al) => (
                <article
                  key={al.id}
                  className={`alert-item alert-${al.severity === 'critical' ? 'critical' : al.severity === 'warning' ? 'warning' : 'info'}`}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.3rem' }}>
                      <span className={`badge ${al.severity === 'critical' ? 'badge-disrupted' : al.severity === 'warning' ? 'badge-low' : 'badge-info'}`}>
                        {al.alert_type}
                      </span>
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        {formatRelativeDate(al.created_at)}
                      </span>
                    </div>
                    <h3 style={{ fontSize: '0.98rem', color: 'var(--navy-950)' }}>{al.title}</h3>
                    <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                      {al.message}
                    </p>
                  </div>
                </article>
              ))
            )}
          </div>
        </section>

        {/* Quick Locality Availability List */}
        <section className="card" aria-labelledby="localities-quick-heading">
          <div className="section-head" style={{ marginBottom: '0.65rem' }}>
            <div>
              <h2 id="localities-quick-heading" className="section-title">
                Locality Availability Now
              </h2>
              <p className="section-desc">Search or click any locality ({localities.length} areas).</p>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onOpenAddArea?.(locQuery)}
            >
              + Add Area
            </button>
          </div>

          <div style={{ marginBottom: '0.65rem' }}>
            <label htmlFor="home-loc-search" className="visually-hidden">
              Search locality on home
            </label>
            <input
              id="home-loc-search"
              type="search"
              className="input"
              style={{ minHeight: 40, padding: '0.45rem 0.75rem', fontSize: '0.88rem' }}
              placeholder="Search area (e.g., Bairagarh, Karond, Kolar)..."
              value={locQuery}
              onChange={(e) => setLocQuery(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', maxHeight: 370, overflowY: 'auto', paddingRight: 2 }}>
            {localities
              .filter((loc) => {
                const q = locQuery.trim().toLowerCase();
                if (!q) return true;
                return (
                  loc.name.toLowerCase().includes(q) ||
                  loc.ward.toLowerCase().includes(q) ||
                  (loc.societies || []).some((s) => s.toLowerCase().includes(q))
                );
              })
              .map((loc) => {
              const active = loc.id === selectedLocality?.id;
              return (
                <button
                  key={loc.id}
                  type="button"
                  onClick={() => onSelectLocality(loc.id)}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    padding: '0.75rem 0.9rem',
                    borderRadius: '10px',
                    border: active ? '2px solid var(--blue-600)' : '1px solid var(--border-color)',
                    background: active ? '#f0f9ff' : '#ffffff',
                    cursor: 'pointer',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.6rem',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, color: 'var(--navy-950)', fontSize: '0.92rem' }}>
                      {loc.name}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '0.15rem' }}>
                      {loc.is_dry_day_today ? (
                        <span style={{ color: '#b45309', fontWeight: 600 }}>
                          <CalendarOff size={12} style={{ verticalAlign: 'middle', marginRight: 3 }} aria-hidden="true" />
                          Dry Day Today
                        </span>
                      ) : (
                        `${formatTime12h(loc.supply_start)} – ${formatTime12h(loc.supply_end)} (${loc.duration_mins}m)`
                      )}
                    </div>
                  </div>
                  <ReliabilityBadge tier={loc.status_tier} score={loc.reliability_score} />
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
