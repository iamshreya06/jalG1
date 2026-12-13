import React, { useState, useMemo } from 'react';
import { Clock, CalendarOff, Search, AlertTriangle, PhoneCall, MapPin, CheckCircle2, PlusCircle } from 'lucide-react';
import { ReliabilityBadge } from './StatusBadge';
import { formatTime12h } from '../api/client';

export default function SchedulesView({ localities, onReportForLocality, onCheckin, onOpenAddArea }) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [checkinMsg, setCheckinMsg] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return localities.filter((loc) => {
      if (statusFilter !== 'all' && loc.status_tier !== statusFilter) return false;
      if (!q) return true;
      return (
        loc.name.toLowerCase().includes(q) ||
        loc.ward.toLowerCase().includes(q) ||
        (loc.societies || []).some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [localities, query, statusFilter]);

  async function handleQuickConfirm(loc, received) {
    setCheckinMsg('');
    try {
      await onCheckin({
        locality_id: loc.id,
        society_name: loc.societies?.[0] || loc.name,
        received,
        pressure: received ? 'Good' : 'None',
        actual_duration_mins: received ? loc.duration_mins : 0,
      });
      setCheckinMsg(`Updated confirmation for ${loc.name}.`);
    } catch (err) {
      setCheckinMsg(err.message);
    }
  }

  return (
    <div>
      <div className="section-head">
        <div>
          <h1 className="section-title">Society Supply Timings, Duration &amp; No-Supply Days</h1>
          <p className="section-desc">
            Search your colony or small society across {localities.length} monitored zones—or add any missing neighbourhood in 1 click.
          </p>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => onOpenAddArea?.(query)}>
          <PlusCircle size={16} aria-hidden="true" />
          Add My Area / Society
        </button>
      </div>

      <search>
        <div className="card" style={{ marginBottom: '1.25rem', display: 'flex', gap: '0.85rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ flex: '1 1 260px', position: 'relative' }}>
            <label htmlFor="schedule-search" className="visually-hidden">
              Search locality, ward, or society name
            </label>
            <Search
              size={18}
              aria-hidden="true"
              style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
            />
            <input
              id="schedule-search"
              type="search"
              className="input"
              style={{ paddingLeft: '2.4rem' }}
              placeholder="Search society, colony, or ward (e.g., Danish Kunj, E-2, Ward 45)..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
            {[
              { id: 'all', label: 'All Localities' },
              { id: 'good', label: 'Good Supply' },
              { id: 'low', label: 'Low Supply' },
              { id: 'disrupted', label: 'Disrupted' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`btn btn-sm ${statusFilter === tab.id ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setStatusFilter(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </search>

      {checkinMsg && (
        <div
          role="status"
          aria-live="polite"
          className="card"
          style={{ marginBottom: '1rem', background: '#f0fdf4', borderColor: '#bbf7d0', color: '#14532d', fontWeight: 600 }}
        >
          {checkinMsg}
        </div>
      )}

      <div className="cards-grid">
        {filtered.map((loc) => (
          <article key={loc.id} className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.9rem' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                <div>
                  <span style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--blue-700)' }}>
                    {loc.ward}
                  </span>
                  <h2 style={{ fontSize: '1.15rem', color: 'var(--navy-950)' }}>{loc.name}</h2>
                </div>
                <ReliabilityBadge tier={loc.status_tier} score={loc.reliability_score} />
              </div>

              <div style={{ marginTop: '0.75rem', display: 'grid', gap: '0.5rem', fontSize: '0.88rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Clock size={16} color="#0284c7" aria-hidden="true" />
                  <span>
                    <strong>Supply Time:</strong>{' '}
                    {formatTime12h(loc.supply_start)} – {formatTime12h(loc.supply_end)} ({loc.duration_mins} mins)
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <CalendarOff size={16} color={loc.is_dry_day_today ? '#dc2626' : '#b45309'} aria-hidden="true" />
                  <span>
                    <strong>No-Supply Days:</strong>{' '}
                    {loc.dry_days.length > 0 ? loc.dry_days.join(', ') : 'None (Daily)'}
                    {loc.is_dry_day_today && (
                      <span className="badge badge-low" style={{ marginLeft: '0.4rem' }}>Today is Dry Day</span>
                    )}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem' }}>
                  <MapPin size={16} color="#475569" style={{ marginTop: 2, flexShrink: 0 }} aria-hidden="true" />
                  <span style={{ color: 'var(--text-secondary)' }}>
                    <strong>Societies:</strong> {(loc.societies || []).join(' • ')}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-secondary)' }}>
                  <PhoneCall size={15} aria-hidden="true" />
                  <span>Tanker Helpline: <strong>{loc.tanker_helpline}</strong></span>
                </div>
              </div>

              {loc.next_maintenance_note && (
                <p
                  style={{
                    marginTop: '0.75rem',
                    fontSize: '0.82rem',
                    background: 'var(--bg-subtle)',
                    padding: '0.55rem 0.7rem',
                    borderRadius: '8px',
                    color: 'var(--navy-900)',
                  }}
                >
                  {loc.next_maintenance_note}
                </p>
              )}
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', paddingTop: '0.5rem', borderTop: '1px solid var(--border-color)' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => handleQuickConfirm(loc, true)}
              >
                <CheckCircle2 size={15} color="#15803d" aria-hidden="true" />
                Got Water Today
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => onReportForLocality(loc.id)}
              >
                <AlertTriangle size={15} aria-hidden="true" />
                Report Issue
              </button>
            </div>
          </article>
        ))}
      </div>

      {filtered.length === 0 && (
        <div className="card" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
          <p style={{ fontWeight: 600, color: 'var(--navy-950)', marginBottom: '0.5rem' }}>
            &ldquo;{query}&rdquo; isn&apos;t in the active monitoring list yet.
          </p>
          <p style={{ fontSize: '0.9rem', marginBottom: '1rem' }}>
            You can look up &ldquo;{query}&rdquo; on OpenStreetMap and add your society&apos;s water timing in 10 seconds so neighbours can track it too.
          </p>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onOpenAddArea?.(query)}
          >
            <PlusCircle size={16} aria-hidden="true" />
            Find &amp; Add &ldquo;{query}&rdquo; to JalG1
          </button>
        </div>
      )}
    </div>
  );
}
