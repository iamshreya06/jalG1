import React from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Clock, Wrench } from 'lucide-react';

export function ReliabilityBadge({ tier, score, label }) {
  const cls =
    tier === 'good' ? 'badge-good' : tier === 'low' ? 'badge-low' : 'badge-disrupted';
  const Icon =
    tier === 'good' ? CheckCircle2 : tier === 'low' ? AlertTriangle : XCircle;

  return (
    <span className={`badge ${cls}`}>
      <Icon size={14} aria-hidden="true" />
      <span>{label || (tier === 'good' ? 'Good Supply' : tier === 'low' ? 'Low Supply' : 'Disrupted')}</span>
      {typeof score === 'number' && <span>({score}%)</span>}
    </span>
  );
}

export function ReportStatusBadge({ status }) {
  const map = {
    Resolved: { cls: 'badge-good', Icon: CheckCircle2 },
    'In Progress': { cls: 'badge-low', Icon: Wrench },
    Verified: { cls: 'badge-info', Icon: AlertTriangle },
    Reported: { cls: 'badge-disrupted', Icon: Clock },
  };
  const cfg = map[status] || map.Reported;
  const Icon = cfg.Icon;
  return (
    <span className={`badge ${cfg.cls}`}>
      <Icon size={13} aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}
