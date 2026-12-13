import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Home,
  Map,
  Clock,
  AlertTriangle,
  ClipboardCheck,
  ShieldCheck,
  UserCheck,
  MapPin,
} from 'lucide-react';
import { api } from './api/client';
import JalLogo from './components/JalLogo';
import HomeView from './components/HomeView';
import LiveMapView from './components/LiveMapView';
import SchedulesView from './components/SchedulesView';
import ReportIssueView from './components/ReportIssueView';
import CommunityReportsView from './components/CommunityReportsView';
import AdminDashboardView from './components/AdminDashboardView';
import AddAreaDialog from './components/AddAreaDialog';

const VIEW_TITLES = {
  home: 'Home | JalG1 Water Reliability Monitor',
  map: 'Live Water Map | JalG1',
  schedules: 'Society Timings & Dry Days | JalG1',
  report: 'Report Water or Leak Issue | JalG1',
  reports: 'Community Reports & Tracker | JalG1',
  admin: 'Authority Dashboard | JalG1',
};

export default function App() {
  const [dashboard, setDashboard] = useState(null);
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [view, setView] = useState('home');
  const [mode, setMode] = useState('resident');
  const [selectedLocalityId, setSelectedLocalityId] = useState(() => {
    try {
      return localStorage.getItem('jalg1_locality') || 'arera-colony';
    } catch {
      return 'arera-colony';
    }
  });
  const [reportTargetLocality, setReportTargetLocality] = useState('arera-colony');
  const [addAreaInitialQuery, setAddAreaInitialQuery] = useState('');
  const addAreaDialogRef = useRef(null);

  function openAddAreaModal(initial = '') {
    setAddAreaInitialQuery(initial);
    addAreaDialogRef.current?.showModal();
  }

  async function handleAreaAdded(newLocality) {
    await fetchAll();
    if (newLocality?.id) {
      handleSelectLocality(newLocality.id);
      setReportTargetLocality(newLocality.id);
    }
  }

  const fetchAll = useCallback(async () => {
    try {
      const [dashData, weatherData] = await Promise.all([
        api.getDashboard(),
        api.getWeather().catch(() => null),
      ]);
      setDashboard(dashData);
      if (weatherData) setWeather(weatherData);
      setError('');
    } catch (err) {
      setError(err.message || 'Unable to connect to JalG1 server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  useEffect(() => {
    const titleKey = mode === 'admin' ? 'admin' : view;
    document.title = VIEW_TITLES[titleKey] || VIEW_TITLES.home;
  }, [view, mode]);

  function handleSelectLocality(id) {
    setSelectedLocalityId(id);
    try {
      localStorage.setItem('jalg1_locality', id);
    } catch {
      // ignore storage errors
    }
  }

  function handleNavigate(nextView) {
    setMode('resident');
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleReportForLocality(locId) {
    setReportTargetLocality(locId);
    setMode('resident');
    setView('report');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleCheckin(payload) {
    await api.submitCheckin(payload);
    await fetchAll();
  }

  async function handleUpvote(reportId) {
    await api.upvoteReport(reportId);
    await fetchAll();
  }

  const localities = dashboard?.localities || [];
  const selectedLocality =
    localities.find((l) => l.id === selectedLocalityId) || localities[0] || null;

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to main content
      </a>

      <header className="topbar">
        <div className="topbar-inner">
          <button
            type="button"
            className="brand-group"
            onClick={() => handleNavigate('home')}
          >
            <JalLogo size={40} />
            <div>
              <div className="brand-title">JalG1</div>
              <div className="brand-sub">Neighbourhood Water Reliability</div>
            </div>
          </button>

          {mode === 'resident' && (
            <nav className="nav-links" aria-label="Primary">
              {[
                { id: 'home', label: 'Home', Icon: Home },
                { id: 'map', label: 'Live Map', Icon: Map },
                { id: 'schedules', label: 'Timings & Dry Days', Icon: Clock },
                { id: 'report', label: 'Report Issue', Icon: AlertTriangle },
                { id: 'reports', label: 'Reports', Icon: ClipboardCheck },
              ].map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  className="nav-btn"
                  aria-current={view === id ? 'page' : undefined}
                  onClick={() => handleNavigate(id)}
                >
                  <Icon size={16} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
            </nav>
          )}

          <div className="topbar-controls">
            {localities.length > 0 && mode === 'resident' && (
              <div className="society-pill">
                <MapPin size={15} color="#0284c7" aria-hidden="true" />
                <label htmlFor="my-locality-select" className="visually-hidden">
                  Select your neighbourhood
                </label>
                <select
                  id="my-locality-select"
                  value={selectedLocality?.id || ''}
                  onChange={(e) => handleSelectLocality(e.target.value)}
                >
                  {localities.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name} ({l.reliability_score}%)
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="mode-switch" role="group" aria-label="Portal View Mode">
              <button
                type="button"
                className="mode-btn"
                aria-pressed={mode === 'resident'}
                onClick={() => setMode('resident')}
              >
                <UserCheck size={14} aria-hidden="true" />
                Resident
              </button>
              <button
                type="button"
                className="mode-btn"
                aria-pressed={mode === 'admin'}
                onClick={() => setMode('admin')}
              >
                <ShieldCheck size={14} aria-hidden="true" />
                Authority
              </button>
            </div>
          </div>
        </div>
      </header>

      <main id="main-content" className="main-container" tabIndex={-1}>
        {loading && (
          <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
            <p style={{ fontWeight: 600, color: 'var(--navy-900)' }}>
              Loading live Bhopal water reliability telemetry...
            </p>
          </div>
        )}

        {!loading && error && (
          <div className="card" role="alert" style={{ background: '#fef2f2', borderColor: '#fecaca', color: '#991b1b' }}>
            <h1 style={{ fontSize: '1.1rem' }}>Connection Issue</h1>
            <p style={{ marginTop: '0.35rem' }}>{error}</p>
            <button type="button" className="btn btn-primary btn-sm" style={{ marginTop: '0.75rem' }} onClick={fetchAll}>
              Retry
            </button>
          </div>
        )}

        {!loading && !error && dashboard && (
          mode === 'admin' ? (
            <AdminDashboardView dashboard={dashboard} onRefresh={fetchAll} />
          ) : (
            <>
              {view === 'home' && (
                <HomeView
                  dashboard={dashboard}
                  weather={weather}
                  selectedLocality={selectedLocality}
                  onSelectLocality={handleSelectLocality}
                  onNavigate={handleNavigate}
                  onCheckin={handleCheckin}
                  onOpenAddArea={openAddAreaModal}
                />
              )}
              {view === 'map' && (
                <LiveMapView
                  dashboard={dashboard}
                  selectedLocality={selectedLocality}
                  onSelectLocality={handleSelectLocality}
                  onReportForLocality={handleReportForLocality}
                />
              )}
              {view === 'schedules' && (
                <SchedulesView
                  localities={localities}
                  onReportForLocality={handleReportForLocality}
                  onCheckin={handleCheckin}
                  onOpenAddArea={openAddAreaModal}
                />
              )}
              {view === 'report' && (
                <ReportIssueView
                  localities={localities}
                  defaultLocalityId={reportTargetLocality || selectedLocality?.id}
                  onSubmitted={fetchAll}
                  onNavigate={handleNavigate}
                  onOpenAddArea={openAddAreaModal}
                />
              )}
              {view === 'reports' && (
                <CommunityReportsView
                  reports={dashboard.reports}
                  localities={localities}
                  onUpvote={handleUpvote}
                  onNavigate={handleNavigate}
                />
              )}
            </>
          )
        )}
      </main>

      <footer className="app-footer">
        <strong>JalG1</strong> — Smart Urban Water Monitoring • &ldquo;Every Household Informed, Every Drop Accounted For&rdquo; • Powered by OpenStreetMap &amp; Open-Meteo Telemetry
      </footer>

      <AddAreaDialog
        dialogRef={addAreaDialogRef}
        initialQuery={addAreaInitialQuery}
        onAdded={handleAreaAdded}
      />
    </div>
  );
}
