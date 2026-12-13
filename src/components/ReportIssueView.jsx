import React, { useState, useEffect, useRef } from 'react';
import {
  Droplets,
  Gauge,
  Wrench,
  ShieldAlert,
  Clock,
  LocateFixed,
  Camera,
  Send,
  CheckCircle2,
} from 'lucide-react';
import { api } from '../api/client';

const ISSUE_TYPES = [
  { id: 'No Water Supply', label: 'No Water Supply', Icon: Droplets },
  { id: 'Low Pressure', label: 'Low Pressure', Icon: Gauge },
  { id: 'Pipeline Leakage', label: 'Pipeline Leakage', Icon: Wrench },
  { id: 'Contaminated Water', label: 'Dirty / Contaminated', Icon: ShieldAlert },
  { id: 'Irregular Timing', label: 'Irregular Timing', Icon: Clock },
];

export default function ReportIssueView({
  localities,
  defaultLocalityId,
  onSubmitted,
  onNavigate,
  onOpenAddArea,
}) {
  const [issueType, setIssueType] = useState('No Water Supply');
  const [localityId, setLocalityId] = useState(defaultLocalityId || localities[0]?.id || 'arera-colony');
  const [societyName, setSocietyName] = useState('');
  const [addressText, setAddressText] = useState('');
  const [coords, setCoords] = useState({ lat: null, lng: null });
  const [geoStatus, setGeoStatus] = useState('');
  const [reporterName, setReporterName] = useState('');
  const [reporterPhone, setReporterPhone] = useState('');
  const [description, setDescription] = useState('');
  const [photoData, setPhotoData] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [createdReport, setCreatedReport] = useState(null);

  const errorBannerRef = useRef(null);

  const activeLocality = localities.find((l) => l.id === localityId) || localities[0];

  useEffect(() => {
    if (defaultLocalityId) {
      setLocalityId(defaultLocalityId);
    }
  }, [defaultLocalityId]);

  useEffect(() => {
    if (activeLocality) {
      setSocietyName(activeLocality.societies?.[0] || activeLocality.name);
      if (!addressText) {
        setAddressText(`${activeLocality.name}, Bhopal, MP`);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localityId]);

  async function handleAutoDetectLocation() {
    setGeoStatus('Detecting GPS coordinates...');
    if (!navigator.geolocation) {
      setGeoStatus('Browser GPS unavailable; please select your locality manually.');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        setCoords({ lat, lng });
        try {
          const geo = await api.reverseGeocode(lat, lng);
          setAddressText(geo.address);
          if (geo.nearest_locality_id) {
            setLocalityId(geo.nearest_locality_id);
          }
          setGeoStatus(`Detected via ${geo.source}: matched nearest locality ${geo.nearest_locality_name}.`);
        } catch {
          setAddressText(`${lat}, ${lng} (Bhopal)`);
          setGeoStatus('GPS coordinates captured.');
        }
      },
      () => {
        setGeoStatus('Location permission denied — using selected locality coordinates.');
      },
      { timeout: 6000 }
    );
  }

  function handlePhotoChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_500_000) {
      setErrorMsg('Please choose a photo smaller than 1.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setPhotoData(String(reader.result || ''));
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorMsg('');

    if (!reporterName.trim() || !description.trim() || !localityId) {
      setErrorMsg('Please enter your name, select a locality, and describe the issue.');
      errorBannerRef.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.submitReport({
        reporter_name: reporterName.trim(),
        reporter_phone: reporterPhone.trim(),
        locality_id: localityId,
        society_name: societyName.trim() || activeLocality?.name || 'General Colony',
        issue_type: issueType,
        description: description.trim(),
        address_text: addressText.trim(),
        lat: coords.lat,
        lng: coords.lng,
        photo_data: photoData,
      });
      setCreatedReport(res.report);
      setDescription('');
      setPhotoData('');
      await onSubmitted?.();
    } catch (err) {
      setErrorMsg(err.message || 'Could not submit report.');
      errorBannerRef.current?.focus();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={{ maxWidth: '780px', margin: '0 auto' }}>
      <div className="section-head">
        <div>
          <h1 className="section-title">Report Water Supply or Leakage Issue</h1>
          <p className="section-desc">
            Takes 30 seconds. Your report directly updates your neighbourhood reliability score and alerts municipal engineers.
          </p>
        </div>
      </div>

      {createdReport && (
        <div
          role="status"
          aria-live="polite"
          className="card"
          style={{
            marginBottom: '1.25rem',
            background: '#f0fdf4',
            borderColor: '#86efac',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.65rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#14532d', fontWeight: 800, fontSize: '1.05rem' }}>
            <CheckCircle2 size={22} aria-hidden="true" />
            <span>Report Submitted! Tracking Code: {createdReport.tracking_code}</span>
          </div>
          <p style={{ color: '#166534', fontSize: '0.92rem' }}>
            Logged for <strong>{createdReport.locality_name} ({createdReport.society_name})</strong>.
            Nearby neighbours can confirm this issue with 1 tap, and authorities can track it directly.
          </p>
          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => onNavigate('reports')}>
              Track My Report
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setCreatedReport(null)}>
              Submit Another Issue
            </button>
          </div>
        </div>
      )}

      <div className="card card-lg">
        {errorMsg && (
          <div
            ref={errorBannerRef}
            tabIndex={-1}
            role="alert"
            style={{
              background: '#fef2f2',
              border: '1px solid #fecaca',
              color: '#991b1b',
              padding: '0.85rem 1rem',
              borderRadius: '10px',
              marginBottom: '1rem',
              fontWeight: 600,
            }}
          >
            {errorMsg}
          </div>
        )}

        <form className="form-stack" onSubmit={handleSubmit} noValidate>
          <fieldset className="clean-fieldset">
            <legend className="field-legend" style={{ marginBottom: '0.55rem' }}>
              1. What problem are you facing? <span aria-hidden="true">*</span>
            </legend>
            <div className="radio-pills">
              {ISSUE_TYPES.map(({ id, label, Icon }) => (
                <div className="radio-pill" key={id}>
                  <input
                    type="radio"
                    id={`issue-${id}`}
                    name="issue_type"
                    value={id}
                    checked={issueType === id}
                    onChange={() => setIssueType(id)}
                  />
                  <label htmlFor={`issue-${id}`}>
                    <Icon size={17} aria-hidden="true" />
                    <span>{label}</span>
                  </label>
                </div>
              ))}
            </div>
          </fieldset>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
            <div className="field">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                <label htmlFor="report-locality">
                  2. Locality / Ward <span aria-hidden="true">*</span>
                </label>
                {onOpenAddArea && (
                  <button
                    type="button"
                    onClick={() => onOpenAddArea('')}
                    style={{
                      background: 'transparent',
                      border: 0,
                      padding: 0,
                      color: 'var(--blue-700)',
                      fontWeight: 700,
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                      textDecoration: 'underline',
                    }}
                  >
                    + Area not listed?
                  </button>
                )}
              </div>
              <select
                id="report-locality"
                name="locality_id"
                className="select"
                value={localityId}
                onChange={(e) => setLocalityId(e.target.value)}
                required
              >
                {localities.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name} ({loc.ward})
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="report-society">
                Society / Colony Block <span aria-hidden="true">*</span>
              </label>
              <input
                id="report-society"
                name="society_name"
                type="text"
                list="society-suggestions"
                className="input"
                value={societyName}
                onChange={(e) => setSocietyName(e.target.value)}
                required
              />
              <datalist id="society-suggestions">
                {(activeLocality?.societies || []).map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="field">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <label htmlFor="report-address">Street / Landmark Location</label>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleAutoDetectLocation}
              >
                <LocateFixed size={15} aria-hidden="true" />
                Auto-Detect Location (GPS)
              </button>
            </div>
            <input
              id="report-address"
              name="address_text"
              type="text"
              className="input"
              aria-describedby="geo-status-text"
              value={addressText}
              onChange={(e) => setAddressText(e.target.value)}
            />
            <span id="geo-status-text" className="field-hint" aria-live="polite">
              {geoStatus || 'Uses OpenStreetMap Nominatim to resolve your street automatically if GPS is shared.'}
            </span>
          </div>

          <div className="field">
            <label htmlFor="report-details">
              3. Describe the Problem <span aria-hidden="true">*</span>
            </label>
            <textarea
              id="report-details"
              name="description"
              className="textarea"
              maxLength={500}
              aria-describedby="details-help"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Example: No water supply since yesterday morning in E-2 block, or main pipe leaking near gate 2..."
              required
            />
            <span id="details-help" className="field-hint">
              {description.length}/500 characters. Mention since when water stopped or where the pipe is leaking.
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
            <div className="field">
              <label htmlFor="reporter-name">
                Your Name <span aria-hidden="true">*</span>
              </label>
              <input
                id="reporter-name"
                name="reporter_name"
                type="text"
                autoComplete="name"
                className="input"
                value={reporterName}
                onChange={(e) => setReporterName(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="reporter-phone">Phone (Optional, for SMS/update)</label>
              <input
                id="reporter-phone"
                name="reporter_phone"
                type="tel"
                autoComplete="tel"
                inputMode="tel"
                className="input"
                value={reporterPhone}
                onChange={(e) => setReporterPhone(e.target.value)}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="report-photo">Attach Photo of Pipe Leakage / Dry Tap (Optional)</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
              <label
                htmlFor="report-photo"
                className="btn btn-secondary btn-sm"
                style={{ cursor: 'pointer' }}
              >
                <Camera size={16} aria-hidden="true" />
                Choose Photo
              </label>
              <input
                id="report-photo"
                type="file"
                accept="image/*"
                className="visually-hidden"
                onChange={handlePhotoChange}
              />
              {photoData && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <img
                    src={photoData}
                    alt="Uploaded water issue preview"
                    style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--border-color)' }}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setPhotoData('')}
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            <Send size={18} aria-hidden="true" />
            {submitting ? 'Submitting Report...' : 'Submit Water Report'}
          </button>
        </form>
      </div>
    </div>
  );
}
