import React from 'react';
import { Clock, CalendarOff, AlertTriangle, CheckCircle2, Droplets } from 'lucide-react';
import WaterMap from './WaterMap';
import { ReliabilityBadge } from './StatusBadge';
import { formatTime12h } from '../api/client';

export default function LiveMapView({
  dashboard,
  selectedLocality,
  onSelectLocality,
  onReportForLocality,
}) {
  const { summary, localities, reports } = dashboard;

  return (
    <div>
      <div className="section-head">
        <div>
          <h1 className="section-title">Water Reliability Map — Bhopal</h1>
          <p className="section-desc">
            Real-time neighbourhood water supply status, active leakage pins, and supply timings across Bhopal wards.
          </p>
        </div>
      </div>

      <div className="two-col">
        <div className="card">
          <WaterMap
            localities={localities}
            reports={reports}
            selectedLocalityId={selectedLocality?.id}
            onSelectLocality={onSelectLocality}
            onReportForLocality={onReportForLocality}
          />
        </div>

        <aside style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }} aria-label="City summary and selected locality details">
          {/* Selected Locality Inspector */}
          {selectedLocality && (
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                <div>
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--blue-700)' }}>
                    SELECTED AREA • {selectedLocality.ward}
                  </span>
                  <h2 style={{ fontSize: '1.25rem', color: 'var(--navy-950)', marginTop: '0.15rem' }}>
                    {selectedLocality.name}
                  </h2>
                </div>
                <ReliabilityBadge
                  tier={selectedLocality.status_tier}
                  score={selectedLocality.reliability_score}
                />
              </div>

              <div style={{ marginTop: '0.85rem', display: 'grid', gap: '0.45rem', fontSize: '0.88rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <Clock size={16} color="#0284c7" aria-hidden="true" />
                  <span>
                    <strong>Timing:</strong> {formatTime12h(selectedLocality.supply_start)} – {formatTime12h(selectedLocality.supply_end)} ({selectedLocality.duration_mins} mins)
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <CalendarOff size={16} color="#b45309" aria-hidden="true" />
                  <span>
                    <strong>Dry Days:</strong> {selectedLocality.dry_days.join(', ') || 'None'}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <AlertTriangle size={16} color="#dc2626" aria-hidden="true" />
                  <span>
                    <strong>Active Issues:</strong> {selectedLocality.active_issues_count} unresolved
                  </span>
                </div>
              </div>

              {selectedLocality.next_maintenance_note && (
                <p style={{ marginTop: '0.7rem', fontSize: '0.82rem', color: 'var(--text-secondary)', background: 'var(--bg-subtle)', padding: '0.55rem 0.7rem', borderRadius: '8px' }}>
                  {selectedLocality.next_maintenance_note}
                </p>
              )}

              <button
                type="button"
                className="btn btn-primary btn-sm"
                style={{ width: '100%', marginTop: '0.85rem' }}
                onClick={() => onReportForLocality(selectedLocality.id)}
              >
                Report Water / Leak Issue in {selectedLocality.name}
              </button>
            </div>
          )}

          {/* City Summary Card */}
          <div className="card">
            <h2 style={{ fontSize: '1.05rem', color: 'var(--navy-950)', marginBottom: '0.75rem' }}>
              City Summary
            </h2>
            <div style={{ display: 'grid', gap: '0.65rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.6rem 0.75rem', background: 'var(--bg-subtle)', borderRadius: '10px' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.88rem', fontWeight: 600 }}>
                  <Droplets size={17} color="#0284c7" aria-hidden="true" />
                  Overall Reliability
                </span>
                <strong style={{ fontSize: '1.1rem', color: 'var(--navy-950)' }}>{summary.overall_reliability}%</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.6rem 0.75rem', background: 'var(--bg-subtle)', borderRadius: '10px' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.88rem', fontWeight: 600 }}>
                  <CheckCircle2 size={17} color="#15803d" aria-hidden="true" />
                  Total Reports Logged
                </span>
                <strong style={{ fontSize: '1.1rem', color: 'var(--navy-950)' }}>{summary.total_reports}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.6rem 0.75rem', background: '#fef2f2', borderRadius: '10px' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.88rem', fontWeight: 600, color: '#991b1b' }}>
                  <AlertTriangle size={17} color="#dc2626" aria-hidden="true" />
                  Active Unresolved Issues
                </span>
                <strong style={{ fontSize: '1.1rem', color: '#991b1b' }}>{summary.active_issues}</strong>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
