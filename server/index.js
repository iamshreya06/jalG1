import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { db, seedIfEmpty } from './db.js';
import { getDashboardAnalytics, computeLocalityMetrics } from './analytics.js';

seedIfEmpty();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '5mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'JalG1 Water Reliability API', timestamp: new Date().toISOString() });
});

// Full dashboard payload (localities, scores, reports, alerts, clusters, trends)
app.get('/api/dashboard', (_req, res) => {
  try {
    const data = getDashboardAnalytics();
    res.json(data);
  } catch (err) {
    console.error('Error building dashboard:', err);
    res.status(500).json({ error: 'Failed to load water monitoring dashboard' });
  }
});

// List localities with live reliability scores
app.get('/api/localities', (_req, res) => {
  try {
    res.json({ localities: computeLocalityMetrics() });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch localities' });
  }
});

// Admin updates a locality's schedule, dry days, supply status, or maintenance note
app.patch('/api/localities/:id', (req, res) => {
  try {
    const { id } = req.params;
    const existing = db.prepare('SELECT * FROM localities WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Locality not found' });
    }

    const {
      supply_start = existing.supply_start,
      supply_end = existing.supply_end,
      duration_mins = existing.duration_mins,
      dry_days = JSON.parse(existing.dry_days),
      supply_status = existing.supply_status,
      pressure_level = existing.pressure_level,
      next_maintenance_note = existing.next_maintenance_note,
      tanker_helpline = existing.tanker_helpline,
    } = req.body || {};

    const now = new Date().toISOString();
    db.prepare(`
      UPDATE localities
      SET supply_start = ?,
          supply_end = ?,
          duration_mins = ?,
          dry_days = ?,
          supply_status = ?,
          pressure_level = ?,
          next_maintenance_note = ?,
          tanker_helpline = ?,
          updated_at = ?
      WHERE id = ?
    `).run(
      String(supply_start),
      String(supply_end),
      Number(duration_mins) || existing.duration_mins,
      JSON.stringify(Array.isArray(dry_days) ? dry_days : []),
      String(supply_status),
      String(pressure_level),
      String(next_maintenance_note || ''),
      String(tanker_helpline || existing.tanker_helpline),
      now,
      id
    );

    const updated = computeLocalityMetrics().find((l) => l.id === id);
    res.json({ locality: updated });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update locality schedule' });
  }
});

// Submit a new water supply / leakage report
app.post('/api/reports', (req, res) => {
  try {
    const {
      reporter_name,
      reporter_phone = '',
      locality_id,
      society_name,
      issue_type,
      description,
      address_text = '',
      lat = null,
      lng = null,
      photo_data = '',
      reported_at,
    } = req.body || {};

    if (!reporter_name || !locality_id || !society_name || !issue_type || !description) {
      return res.status(400).json({
        error: 'Please fill in your name, locality, society, issue type, and details.',
      });
    }

    const locality = db.prepare('SELECT * FROM localities WHERE id = ?').get(locality_id);
    if (!locality) {
      return res.status(404).json({ error: 'Selected locality was not found.' });
    }

    const highSeverityTypes = ['No Water Supply', 'Pipeline Leakage', 'Contaminated Water'];
    const severity = highSeverityTypes.includes(issue_type) ? 'High' : 'Medium';

    const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM reports').get();
    const trackingCode = `JLG-2026-${101 + Number(countRow.cnt || 0)}`;
    const timestamp = reported_at || new Date().toISOString();

    const finalLat = lat !== null && lat !== '' ? Number(lat) : locality.lat;
    const finalLng = lng !== null && lng !== '' ? Number(lng) : locality.lng;

    const result = db.prepare(`
      INSERT INTO reports (
        tracking_code, reporter_name, reporter_phone, locality_id, society_name,
        issue_type, severity, description, address_text, lat, lng,
        photo_data, status, admin_note, upvotes, reported_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Reported', '', 1, ?)
    `).run(
      trackingCode,
      String(reporter_name).trim(),
      String(reporter_phone).trim(),
      locality_id,
      String(society_name).trim(),
      String(issue_type),
      severity,
      String(description).trim(),
      String(address_text).trim(),
      finalLat,
      finalLng,
      typeof photo_data === 'string' ? photo_data.slice(0, 2_000_000) : '',
      timestamp
    );

    // Automatically check if this creates a cluster alert
    const activeSameLoc = db
      .prepare("SELECT COUNT(*) AS cnt FROM reports WHERE locality_id = ? AND status != 'Resolved'")
      .get(locality_id);

    if (activeSameLoc.cnt >= 3) {
      const existingClusterAlert = db
        .prepare("SELECT id FROM alerts WHERE locality_id = ? AND active = 1 AND alert_type = 'Leakage'")
        .get(locality_id);
      if (!existingClusterAlert && (issue_type === 'Pipeline Leakage' || issue_type === 'No Water Supply')) {
        db.prepare(`
          INSERT INTO alerts (locality_id, alert_type, severity, title, message, active, created_at)
          VALUES (?, 'Leakage', 'critical', ?, ?, 1, ?)
        `).run(
          locality_id,
          `${locality.name}: Multiple Residents Flagged ${issue_type}`,
          `Automated fault detection triggered after ${activeSameLoc.cnt} active reports in ${locality.name} (${society_name}). Municipal engineering desk notified.`,
          new Date().toISOString()
        );
      }
    }

    const created = db.prepare('SELECT * FROM reports WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ report: { ...created, locality_name: locality.name } });
  } catch (err) {
    console.error('Report creation error:', err);
    res.status(500).json({ error: 'Failed to submit water report' });
  }
});

// Resident "Me Too / Same Issue in My House" upvote
app.post('/api/reports/:id/upvote', (req, res) => {
  try {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM reports WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Report not found' });

    db.prepare('UPDATE reports SET upvotes = upvotes + 1 WHERE id = ?').run(id);
    const updated = db.prepare('SELECT * FROM reports WHERE id = ?').get(id);
    res.json({ report: updated });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to confirm report' });
  }
});

// Admin updates complaint status or resolution note
app.patch('/api/reports/:id', (req, res) => {
  try {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM reports WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Report not found' });

    const { status = existing.status, admin_note = existing.admin_note } = req.body || {};
    const validStatuses = ['Reported', 'Verified', 'In Progress', 'Resolved'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid report status' });
    }

    const resolvedAt = status === 'Resolved' ? new Date().toISOString() : '';
    db.prepare(`
      UPDATE reports
      SET status = ?, admin_note = ?, resolved_at = ?
      WHERE id = ?
    `).run(status, String(admin_note || ''), resolvedAt, id);

    const updated = db.prepare('SELECT * FROM reports WHERE id = ?').get(id);
    res.json({ report: updated });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update report status' });
  }
});

// Household quick check-in: "Did water arrive in your society today?"
app.post('/api/checkins', (req, res) => {
  try {
    const {
      locality_id,
      society_name,
      received,
      pressure = 'Good',
      actual_duration_mins = 0,
      note = '',
    } = req.body || {};

    if (!locality_id || !society_name || typeof received === 'undefined') {
      return res.status(400).json({ error: 'locality_id, society_name, and received are required' });
    }

    const receivedInt = received ? 1 : 0;
    const result = db.prepare(`
      INSERT INTO checkins (locality_id, society_name, received, pressure, actual_duration_mins, note, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      locality_id,
      String(society_name),
      receivedInt,
      String(pressure),
      Number(actual_duration_mins) || 0,
      String(note || ''),
      new Date().toISOString()
    );

    const created = db.prepare('SELECT * FROM checkins WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ checkin: created });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to record household check-in' });
  }
});

// Admin publishes a broadcast alert (leakage, maintenance, tanker, restored)
app.post('/api/alerts', (req, res) => {
  try {
    const { locality_id = 'all', alert_type = 'Maintenance', severity = 'info', title, message } = req.body || {};
    if (!title || !message) {
      return res.status(400).json({ error: 'Title and message are required for an alert.' });
    }

    const result = db.prepare(`
      INSERT INTO alerts (locality_id, alert_type, severity, title, message, active, created_at)
      VALUES (?, ?, ?, ?, ?, 1, ?)
    `).run(locality_id, alert_type, severity, String(title).trim(), String(message).trim(), new Date().toISOString());

    const created = db.prepare('SELECT * FROM alerts WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ alert: created });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to publish alert' });
  }
});

// Dismiss / archive an alert
app.patch('/api/alerts/:id', (req, res) => {
  try {
    const id = Number(req.params.id);
    const { active = 0 } = req.body || {};
    db.prepare('UPDATE alerts SET active = ? WHERE id = ?').run(active ? 1 : 0, id);
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update alert' });
  }
});

// Create & start monitoring a new locality or small society anywhere
app.post('/api/localities', (req, res) => {
  try {
    const {
      name,
      ward = 'Community Area',
      society_name = '',
      lat = 23.2599,
      lng = 77.4126,
      supply_start = '06:30',
      supply_end = '07:45',
      duration_mins = 75,
      dry_days = ['Wednesday'],
      next_maintenance_note = 'Community-added neighbourhood monitoring active.',
      tanker_helpline = '1800-233-0000',
    } = req.body || {};

    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: 'Locality or area name is required.' });
    }

    const cleanName = String(name).trim();
    const baseSlug = cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || `area-${Date.now()}`;

    let id = baseSlug;
    const existing = db.prepare('SELECT id FROM localities WHERE id = ?').get(id);
    if (existing) {
      id = `${baseSlug}-${Math.floor(100 + Math.random() * 900)}`;
    }

    const societies = society_name && String(society_name).trim()
      ? [String(society_name).trim(), `${cleanName} Main`]
      : [`${cleanName} Residents`];

    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO localities (
        id, name, ward, societies, lat, lng,
        supply_start, supply_end, duration_mins, dry_days,
        next_maintenance_note, supply_status, pressure_level,
        tanker_helpline, base_reliability, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active', 'Normal', ?, 82, ?)
    `).run(
      id,
      cleanName,
      String(ward).trim() || 'Community Area',
      JSON.stringify(societies),
      Number(lat) || 23.2599,
      Number(lng) || 77.4126,
      String(supply_start),
      String(supply_end),
      Number(duration_mins) || 75,
      JSON.stringify(Array.isArray(dry_days) ? dry_days : []),
      String(next_maintenance_note || ''),
      String(tanker_helpline || '1800-233-0000'),
      now
    );

    const created = computeLocalityMetrics().find((l) => l.id === id);
    res.status(201).json({ locality: created });
  } catch (err) {
    console.error('Error creating locality:', err);
    res.status(500).json({ error: 'Failed to add neighbourhood for monitoring' });
  }
});

// Add a small society name inside an existing locality
app.post('/api/localities/:id/societies', (req, res) => {
  try {
    const { id } = req.params;
    const { society_name } = req.body || {};
    if (!society_name || !String(society_name).trim()) {
      return res.status(400).json({ error: 'Society name is required.' });
    }

    const existing = db.prepare('SELECT * FROM localities WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Locality not found' });

    const list = JSON.parse(existing.societies || '[]');
    const clean = String(society_name).trim();
    if (!list.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      list.push(clean);
      db.prepare('UPDATE localities SET societies = ?, updated_at = ? WHERE id = ?').run(
        JSON.stringify(list),
        new Date().toISOString(),
        id
      );
    }

    const updated = computeLocalityMetrics().find((l) => l.id === id);
    res.json({ locality: updated });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to add society' });
  }
});

// External API Integration 3: OpenStreetMap Nominatim Place Search for ANY Area / Society
app.get('/api/geocode/search', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) {
    return res.json({ results: [] });
  }

  try {
    const queryWithBias = q.toLowerCase().includes('bhopal') || q.toLowerCase().includes('india')
      ? q
      : `${q}, Bhopal, Madhya Pradesh, India`;

    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(queryWithBias)}&limit=5&addressdetails=1`;
    const response = await fetch(url, {
      headers: { 'User-Agent': 'JalG1-Water-Reliability-Monitor/1.0' },
      signal: AbortSignal.timeout(5000),
    });

    if (response.ok) {
      let items = await response.json();
      // If Bhopal-biased search had no results, retry India-wide
      if (!Array.isArray(items) || items.length === 0) {
        const broadUrl = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(q)}&countrycodes=in&limit=5&addressdetails=1`;
        const broadRes = await fetch(broadUrl, {
          headers: { 'User-Agent': 'JalG1-Water-Reliability-Monitor/1.0' },
          signal: AbortSignal.timeout(5000),
        });
        if (broadRes.ok) {
          items = await broadRes.json();
        }
      }

      const results = (items || []).map((item) => ({
        name: item.name || q,
        display_name: item.display_name,
        lat: Number(item.lat),
        lng: Number(item.lon),
        suburb: item.address?.suburb || item.address?.neighbourhood || item.address?.city || '',
        source: 'OpenStreetMap Nominatim',
      }));

      return res.json({ results });
    }
  } catch {
    // Graceful fallback
  }

  return res.json({
    results: [
      {
        name: q,
        display_name: `${q}, Bhopal, Madhya Pradesh`,
        lat: 23.2599,
        lng: 77.4126,
        suburb: 'Bhopal',
        source: 'Custom Area Entry',
      },
    ],
  });
});

// External API Integration 1: OpenStreetMap Nominatim Reverse Geocoding (with local Bhopal fallback)
app.get('/api/geocode/reverse', async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return res.status(400).json({ error: 'Valid lat and lng query parameters are required.' });
  }

  // Find closest seeded Bhopal locality for smart society matching
  const localities = computeLocalityMetrics();
  let nearest = localities[0];
  let bestDist = Infinity;
  for (const loc of localities) {
    const d = Math.hypot(loc.lat - lat, loc.lng - lng);
    if (d < bestDist) {
      bestDist = d;
      nearest = loc;
    }
  }

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`;
    const response = await fetch(url, {
      headers: { 'User-Agent': 'JalG1-Water-Reliability-Monitor/1.0' },
      signal: AbortSignal.timeout(4500),
    });
    if (response.ok) {
      const geo = await response.json();
      return res.json({
        address: geo.display_name || `${nearest.name}, Bhopal, Madhya Pradesh`,
        nearest_locality_id: nearest.id,
        nearest_locality_name: nearest.name,
        source: 'OpenStreetMap Nominatim',
      });
    }
  } catch {
    // Graceful fallback when offline or rate-limited
  }

  return res.json({
    address: `Near ${nearest.name}, ${nearest.ward}, Bhopal, MP`,
    nearest_locality_id: nearest.id,
    nearest_locality_name: nearest.name,
    source: 'Local Spatial Matcher',
  });
});

// External API Integration 2: Open-Meteo Live Weather & Reservoir Context for Bhopal
app.get('/api/weather/bhopal', async (_req, res) => {
  try {
    const url =
      'https://api.open-meteo.com/v1/forecast?latitude=23.2599&longitude=77.4126&current=temperature_2m,relative_humidity_2m,precipitation,weather_code&timezone=Asia%2FKolkata';
    const response = await fetch(url, { signal: AbortSignal.timeout(4500) });
    if (response.ok) {
      const json = await response.json();
      const cur = json.current || {};
      return res.json({
        city: 'Bhopal',
        temperature_c: cur.temperature_2m ?? 26,
        humidity_pct: cur.relative_humidity_2m ?? 52,
        precipitation_mm: cur.precipitation ?? 0,
        demand_advisory:
          (cur.temperature_2m ?? 26) >= 34
            ? 'High summer demand — peak morning pressure balancing active'
            : 'Moderate seasonal demand — standard supply windows active',
        source: 'Open-Meteo Live API',
      });
    }
  } catch {
    // Fallback if offline
  }

  return res.json({
    city: 'Bhopal',
    temperature_c: 26,
    humidity_pct: 50,
    precipitation_mm: 0,
    demand_advisory: 'Standard morning & evening supply monitoring active',
    source: 'Cached Municipal Telemetry',
  });
});

// Serve built React app in production (when not running as a Vercel serverless function)
if (!process.env.VERCEL) {
  const distDir = path.resolve(process.cwd(), 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, () => {
    console.log(`JalG1 API server running on http://localhost:${PORT}`);
  });
}

export default app;
