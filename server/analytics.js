import { db } from './db.js';

const ISSUE_PENALTIES = {
  'No Water Supply': 13,
  'Pipeline Leakage': 10,
  'Contaminated Water': 11,
  'Low Pressure': 6,
  'Irregular Timing': 4,
};

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function classifyStatus(score) {
  if (score >= 80) return { label: 'Good Supply', tier: 'good', color: '#16a34a' };
  if (score >= 50) return { label: 'Low Supply', tier: 'low', color: '#eab308' };
  return { label: 'No / Disrupted Supply', tier: 'disrupted', color: '#dc2626' };
}

export function getTodayWeekday() {
  return WEEKDAYS[new Date().getDay()];
}

export function computeLocalityMetrics() {
  const localities = db.prepare('SELECT * FROM localities ORDER BY name ASC').all();
  const reports = db.prepare('SELECT * FROM reports ORDER BY reported_at DESC').all();
  const checkins = db
    .prepare("SELECT * FROM checkins WHERE datetime(created_at) >= datetime('now', '-7 days') ORDER BY created_at DESC")
    .all();

  const todayName = getTodayWeekday();

  const enriched = localities.map((loc) => {
    const societies = JSON.parse(loc.societies || '[]');
    const dryDays = JSON.parse(loc.dry_days || '[]');
    const locReports = reports.filter((r) => r.locality_id === loc.id);
    const activeReports = locReports.filter((r) => r.status !== 'Resolved');
    const locCheckins = checkins.filter((c) => c.locality_id === loc.id);

    // Penalty from unresolved reports (weighted by upvotes slightly)
    let penalty = 0;
    for (const r of activeReports) {
      const base = ISSUE_PENALTIES[r.issue_type] ?? 6;
      const upvoteBoost = Math.min(4, Math.max(0, (r.upvotes || 1) - 1) * 0.6);
      penalty += base + upvoteBoost;
    }

    // Check-in confirmation rate (last 7 days)
    let checkinRate = null;
    if (locCheckins.length > 0) {
      const receivedCount = locCheckins.filter((c) => c.received === 1).length;
      checkinRate = Math.round((receivedCount / locCheckins.length) * 100);
    }

    // Blend baseline reliability with real-time check-ins and active issues
    let computedScore = loc.base_reliability;
    if (checkinRate !== null) {
      computedScore = Math.round(loc.base_reliability * 0.55 + checkinRate * 0.45);
    }
    computedScore = Math.round(Math.max(15, Math.min(98, computedScore - penalty * 0.75)));

    const classification = classifyStatus(computedScore);
    const isDryDayToday = dryDays.includes(todayName);

    // Determine effective current display status
    let effectiveSupplyStatus = loc.supply_status;
    if (isDryDayToday && loc.supply_status === 'Active') {
      effectiveSupplyStatus = 'No Supply Day';
    }

    return {
      ...loc,
      societies,
      dry_days: dryDays,
      is_dry_day_today: isDryDayToday,
      today_name: todayName,
      effective_supply_status: effectiveSupplyStatus,
      reliability_score: computedScore,
      status_label: classification.label,
      status_tier: classification.tier,
      status_color: classification.color,
      active_issues_count: activeReports.length,
      total_reports_count: locReports.length,
      recent_checkins_count: locCheckins.length,
      checkin_success_rate: checkinRate,
      recent_reports: locReports.slice(0, 5),
    };
  });

  return enriched;
}

export function detectOutageClusters(enrichedLocalities) {
  const activeReports = db
    .prepare("SELECT * FROM reports WHERE status != 'Resolved' ORDER BY reported_at DESC")
    .all();

  const locMap = new Map(enrichedLocalities.map((l) => [l.id, l]));
  const clusters = [];

  // Group active reports by locality
  const byLocality = new Map();
  for (const r of activeReports) {
    if (!byLocality.has(r.locality_id)) byLocality.set(r.locality_id, []);
    byLocality.get(r.locality_id).push(r);
  }

  for (const [locId, list] of byLocality.entries()) {
    const loc = locMap.get(locId);
    if (!loc) continue;

    const totalHouseholdsAffected = list.reduce((acc, r) => acc + (r.upvotes || 1), 0);
    const hasLeak = list.some((r) => r.issue_type === 'Pipeline Leakage');
    const hasNoWater = list.some((r) => r.issue_type === 'No Water Supply');

    if (list.length >= 2 || totalHouseholdsAffected >= 4 || (hasLeak && hasNoWater)) {
      let probableCause = 'Recurring Local Supply Disruption';
      let recommendedAction = 'Verify ward valve pressure and notify affected societies.';
      let priority = 'Medium';

      if (hasLeak && hasNoWater) {
        probableCause = 'Probable Main-Line Pipeline Leakage Causing Outage';
        recommendedAction = 'Dispatch leak repair crew immediately & deploy emergency water tanker.';
        priority = 'Critical';
      } else if (hasNoWater) {
        probableCause = 'Clustered Zero-Supply Outage';
        recommendedAction = 'Inspect overhead tank/feeder valve schedule & send tanker standby.';
        priority = 'High';
      } else if (hasLeak) {
        probableCause = 'Confirmed Pipeline Leakage Cluster';
        recommendedAction = 'Isolate leaking sub-main and schedule pipe joint excavation.';
        priority = 'High';
      }

      clusters.push({
        id: `cluster-${locId}`,
        locality_id: locId,
        locality_name: loc.name,
        ward: loc.ward,
        report_count: list.length,
        affected_confirmations: totalHouseholdsAffected,
        reliability_score: loc.reliability_score,
        issue_types: [...new Set(list.map((r) => r.issue_type))],
        societies_affected: [...new Set(list.map((r) => r.society_name))],
        probable_cause: probableCause,
        recommended_action: recommendedAction,
        priority,
        latest_report_at: list[0]?.reported_at,
      });
    }
  }

  // Sort Critical first, then by affected confirmations
  const rank = { Critical: 3, High: 2, Medium: 1 };
  clusters.sort((a, b) => (rank[b.priority] - rank[a.priority]) || (b.affected_confirmations - a.affected_confirmations));
  return clusters;
}

export function getDashboardAnalytics() {
  const localities = computeLocalityMetrics();
  const reports = db.prepare('SELECT * FROM reports ORDER BY reported_at DESC').all();
  const alerts = db.prepare('SELECT * FROM alerts WHERE active = 1 ORDER BY created_at DESC').all();
  const checkins = db.prepare('SELECT * FROM checkins ORDER BY created_at DESC LIMIT 30').all();
  const clusters = detectOutageClusters(localities);

  const avgReliability =
    localities.length > 0
      ? Math.round(localities.reduce((sum, l) => sum + l.reliability_score, 0) / localities.length)
      : 0;

  const activeIssues = reports.filter((r) => r.status !== 'Resolved').length;
  const resolvedIssues = reports.filter((r) => r.status === 'Resolved').length;

  // Daily trend for last 7 days
  const dailyTrend = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const yyyyMmDd = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    const count = reports.filter((r) => (r.reported_at || '').slice(0, 10) === yyyyMmDd).length;
    dailyTrend.push({ date: yyyyMmDd, label, count });
  }

  // Issue type breakdown
  const typeCounts = new Map();
  for (const r of reports) {
    typeCounts.set(r.issue_type, (typeCounts.get(r.issue_type) || 0) + 1);
  }
  const total = reports.length || 1;
  const issueBreakdown = Array.from(typeCounts.entries())
    .map(([type, count]) => ({
      type,
      count,
      percentage: Math.round((count / total) * 100),
    }))
    .sort((a, b) => b.count - a.count);

  const locNameMap = new Map(localities.map((l) => [l.id, l.name]));
  const enrichedReports = reports.map((r) => ({
    ...r,
    locality_name: locNameMap.get(r.locality_id) || r.locality_id,
  }));

  return {
    summary: {
      overall_reliability: avgReliability,
      total_reports: reports.length,
      active_issues: activeIssues,
      resolved_issues: resolvedIssues,
      total_localities: localities.length,
      good_localities: localities.filter((l) => l.status_tier === 'good').length,
      low_localities: localities.filter((l) => l.status_tier === 'low').length,
      disrupted_localities: localities.filter((l) => l.status_tier === 'disrupted').length,
      detected_fault_clusters: clusters.length,
    },
    localities,
    reports: enrichedReports,
    alerts,
    checkins,
    clusters,
    daily_trend: dailyTrend,
    issue_breakdown: issueBreakdown,
  };
}
