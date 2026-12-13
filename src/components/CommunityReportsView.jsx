import React, { useState, useMemo } from 'react';
import { ThumbsUp, Search, MapPin, MessageSquare } from 'lucide-react';
import { ReportStatusBadge } from './StatusBadge';
import { formatRelativeDate } from '../api/client';

export default function CommunityReportsView({
  reports,
  localities,
  onUpvote,
  onNavigate,
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [localityFilter, setLocalityFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [upvotedIds, setUpvotedIds] = useState(() => new Set());

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return reports.filter((r) => {
      if (localityFilter !== 'all' && r.locality_id !== localityFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.tracking_code.toLowerCase().includes(q) ||
        r.society_name.toLowerCase().includes(q) ||
        r.locality_name.toLowerCase().includes(q) ||
        r.issue_type.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q)
      );
    });
  }, [reports, searchTerm, localityFilter, statusFilter]);

  async function handleUpvote(id) {
    if (upvotedIds.has(id)) return;
    await onUpvote(id);
    setUpvotedIds((prev) => new Set(prev).add(id));
  }

  return (
    <div>
      <div className="section-head">
        <div>
          <h1 className="section-title">Community Reports &amp; Complaint Tracker</h1>
          <p className="section-desc">
            Track your complaint code or tap &ldquo;Same Issue in My House&rdquo; to boost priority without filing duplicate complaints.
          </p>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => onNavigate('report')}>
          + New Report
        </button>
      </div>

      <search>
        <div className="card" style={{ marginBottom: '1.25rem', display: 'flex', gap: '0.85rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ flex: '1 1 240px', position: 'relative' }}>
            <label htmlFor="reports-search" className="visually-hidden">
              Search by tracking code, society, or issue
            </label>
            <Search
              size={17}
              aria-hidden="true"
              style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
            />
            <input
              id="reports-search"
              type="search"
              className="input"
              style={{ paddingLeft: '2.35rem' }}
              placeholder="Search tracking code (e.g., JLG-2026-101), colony, or leakage..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="reports-loc-filter" className="visually-hidden">Filter by locality</label>
            <select
              id="reports-loc-filter"
              className="select"
              value={localityFilter}
              onChange={(e) => setLocalityFilter(e.target.value)}
            >
              <option value="all">All Localities</option>
              {localities.map((l) => (
                <option key={l.id} value={l.id}>{l.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="reports-status-filter" className="visually-hidden">Filter by status</label>
            <select
              id="reports-status-filter"
              className="select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Statuses</option>
              <option value="Reported">Reported</option>
              <option value="Verified">Verified</option>
              <option value="In Progress">In Progress</option>
              <option value="Resolved">Resolved</option>
            </select>
          </div>
        </div>
      </search>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
        {filtered.map((rep) => {
          const alreadyUpvoted = upvotedIds.has(rep.id);
          return (
            <article key={rep.id} className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.85rem', flexWrap: 'wrap' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 800, color: 'var(--blue-700)', fontSize: '0.86rem' }}>
                      {rep.tracking_code}
                    </span>
                    <ReportStatusBadge status={rep.status} />
                    <span className="badge badge-info">{rep.issue_type}</span>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      {formatRelativeDate(rep.reported_at)}
                    </span>
                  </div>

                  <h2 style={{ fontSize: '1.08rem', marginTop: '0.45rem', color: 'var(--navy-950)' }}>
                    {rep.locality_name} — {rep.society_name}
                  </h2>

                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', marginTop: '0.35rem' }}>
                    {rep.description}
                  </p>

                  {rep.address_text && (
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                      <MapPin size={14} aria-hidden="true" />
                      {rep.address_text} • Reported by {rep.reporter_name}
                    </p>
                  )}

                  {rep.admin_note && (
                    <div
                      style={{
                        marginTop: '0.6rem',
                        background: 'var(--bg-subtle)',
                        borderRadius: '8px',
                        padding: '0.55rem 0.75rem',
                        fontSize: '0.84rem',
                        color: 'var(--navy-900)',
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '0.45rem',
                      }}
                    >
                      <MessageSquare size={15} style={{ marginTop: 2, flexShrink: 0 }} aria-hidden="true" />
                      <span>
                        <strong>Municipal Update:</strong> {rep.admin_note}
                      </span>
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.5rem' }}>
                  {rep.photo_data && (
                    <img
                      src={rep.photo_data}
                      alt={`Evidence photo for ${rep.tracking_code}`}
                      style={{ width: 96, height: 72, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--border-color)' }}
                    />
                  )}
                  <button
                    type="button"
                    className={`btn btn-sm ${alreadyUpvoted ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => handleUpvote(rep.id)}
                    aria-pressed={alreadyUpvoted}
                  >
                    <ThumbsUp size={15} aria-hidden="true" />
                    {alreadyUpvoted ? 'Confirmed' : 'Same Issue Here'} ({rep.upvotes})
                  </button>
                </div>
              </div>
            </article>
          );
        })}

        {filtered.length === 0 && (
          <div className="card" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
            No matching water reports found.
          </div>
        )}
      </div>
    </div>
  );
}
