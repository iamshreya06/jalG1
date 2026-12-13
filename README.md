# JalG1 — Neighbourhood-Level Water Reliability Intelligence

**JalG1** is a neighbourhood-level water availability monitoring, schedule transparency, leakage reporting, and municipal authority analytics platform designed for residential societies and urban wards (seeded for Bhopal).

## Core Features

1. **Resident Home & "My Neighbourhood" Quick Card**:
   - Immediately answers **when water arrives**, **how long it runs (duration)**, **which days are no-supply/dry days**, current pressure, and tanker helpline.
   - **1-Tap Household Confirmation**: Residents tap *"Yes, Received"*, *"Low Pressure"*, or *"No Water"* to verify actual household delivery and dynamically update the neighbourhood reliability score.

2. **Live Water Reliability Map (Leaflet + OpenStreetMap)**:
   - Color-coded Bhopal localities (`>= 80%` Good Supply, `50%–79%` Low Supply, `< 50%` Disrupted) plus active leakage & outage pins.
   - Click any locality to inspect its schedule, dry days, and report issues directly.

3. **Society Timings & Dry Days Directory**:
   - Search by society/colony name (e.g., *Danish Kunj*, *E-2 Sector*, *Gulmohar Colony*) or ward to see supply windows, durations, and weekly non-supply days.

4. **30-Second Water & Leakage Reporting**:
   - Report *No Water Supply*, *Low Pressure*, *Pipeline Leakage*, *Contaminated Water*, or *Irregular Timing*.
   - **Auto-Detect GPS** via Browser Geolocation + **OpenStreetMap Nominatim** reverse geocoding API.
   - Generates a live tracking code (`JLG-2026-xxx`), while neighbours can upvote *"Same Issue Here"* instead of submitting duplicate forms.

5. **Authority / Municipal Console**:
   - Consolidated KPIs, 7-day daily report trend, issue-type breakdown, and **Automated Outage Clustering & Fault Detection**.
   - Update complaint status (`Reported` → `Verified` → `In Progress` → `Resolved`) with engineer notes.
   - Edit locality supply timings, duration, dry days, and publish live leakage/tanker/maintenance alerts.

## Tech Stack

- **Frontend**: React 19, Vite, Leaflet, OpenStreetMap, Lucide Icons
- **Backend**: Node.js, Express, built-in `node:sqlite` (`data/jalg1.db`)
- **External APIs**: OpenStreetMap Tiles & Nominatim Reverse Geocoding, Open-Meteo Live Weather Telemetry

## Run Locally

```bash
npm install
npm run dev
```

Or build and serve the production bundle on a single port (`http://localhost:3001`):

```bash
npm run build
npm start
```
