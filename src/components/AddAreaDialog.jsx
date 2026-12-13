import React, { useState, useEffect } from 'react';
import { Search, MapPin, PlusCircle, X } from 'lucide-react';
import { api } from '../api/client';

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export default function AddAreaDialog({
  dialogRef,
  initialQuery = '',
  onAdded,
}) {
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [searching, setSearching] = useState(false);
  const [placeResults, setPlaceResults] = useState([]);

  const [areaName, setAreaName] = useState(initialQuery);
  const [societyName, setSocietyName] = useState('');
  const [ward, setWard] = useState('');
  const [coords, setCoords] = useState({ lat: 23.2599, lng: 77.4126 });
  const [supplyStart, setSupplyStart] = useState('06:30');
  const [supplyEnd, setSupplyEnd] = useState('07:45');
  const [durationMins, setDurationMins] = useState(75);
  const [dryDays, setDryDays] = useState(['Wednesday']);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (initialQuery) {
      setSearchQuery(initialQuery);
      setAreaName(initialQuery);
    }
  }, [initialQuery]);

  async function handleSearchPlace() {
    if (searchQuery.trim().length < 2) return;
    setSearching(true);
    setErrorMsg('');
    try {
      const res = await api.searchPlace(searchQuery.trim());
      setPlaceResults(res.results || []);
      if (res.results?.[0]) {
        const first = res.results[0];
        setAreaName(first.name || searchQuery.trim());
        setCoords({ lat: first.lat, lng: first.lng });
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSearching(false);
    }
  }

  function pickPlace(item) {
    setAreaName(item.name || searchQuery.trim());
    setCoords({ lat: item.lat, lng: item.lng });
  }

  function toggleDryDay(day) {
    setDryDays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!areaName.trim()) {
      setErrorMsg('Please enter your locality or area name.');
      return;
    }

    setSaving(true);
    setErrorMsg('');
    try {
      const res = await api.createLocality({
        name: areaName.trim(),
        ward: ward.trim() || 'Community Area',
        society_name: societyName.trim(),
        lat: coords.lat,
        lng: coords.lng,
        supply_start: supplyStart,
        supply_end: supplyEnd,
        duration_mins: Number(durationMins) || 75,
        dry_days: dryDays,
      });
      dialogRef.current?.close();
      await onAdded?.(res.locality);
    } catch (err) {
      setErrorMsg(err.message || 'Could not add area.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog ref={dialogRef} aria-labelledby="add-area-title">
      <div className="dialog-head">
        <h1 id="add-area-title" style={{ fontSize: '1.15rem' }}>
          Add &amp; Monitor Your Area or Society
        </h1>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          aria-label="Close add area dialog"
          onClick={() => dialogRef.current?.close()}
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="dialog-body form-stack">
          {errorMsg && (
            <div role="alert" style={{ background: '#fef2f2', color: '#991b1b', padding: '0.65rem', borderRadius: 8, fontSize: '0.86rem', fontWeight: 600 }}>
              {errorMsg}
            </div>
          )}

          {/* OpenStreetMap Place Lookup */}
          <div className="field">
            <label htmlFor="osm-place-search">Find Location on Map (OpenStreetMap)</label>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <input
                id="osm-place-search"
                type="search"
                className="input"
                placeholder="Type any area/colony (e.g., Bairagarh Kalan, Narela, Berasia)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleSearchPlace}
                disabled={searching}
              >
                <Search size={16} aria-hidden="true" />
                {searching ? 'Finding...' : 'Find'}
              </button>
            </div>
          </div>

          {placeResults.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', maxHeight: 150, overflowY: 'auto' }}>
              {placeResults.map((p, idx) => (
                <button
                  key={`${p.lat}-${p.lng}-${idx}`}
                  type="button"
                  onClick={() => pickPlace(p)}
                  style={{
                    textAlign: 'left',
                    padding: '0.5rem 0.7rem',
                    borderRadius: 8,
                    border: coords.lat === p.lat && coords.lng === p.lng ? '2px solid var(--blue-600)' : '1px solid var(--border-color)',
                    background: coords.lat === p.lat && coords.lng === p.lng ? '#f0f9ff' : '#ffffff',
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                  }}
                >
                  <MapPin size={14} color="#0284c7" style={{ flexShrink: 0 }} aria-hidden="true" />
                  <span>{p.display_name}</span>
                </button>
              ))}
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div className="field">
              <label htmlFor="new-area-name">
                Locality / Area Name <span aria-hidden="true">*</span>
              </label>
              <input
                id="new-area-name"
                type="text"
                className="input"
                value={areaName}
                onChange={(e) => setAreaName(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="new-society-name">Your Society / Colony Name</label>
              <input
                id="new-society-name"
                type="text"
                className="input"
                placeholder="e.g., One Tree Hill Society"
                value={societyName}
                onChange={(e) => setSocietyName(e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.6rem' }}>
            <div className="field">
              <label htmlFor="new-area-start">Typical Start</label>
              <input
                id="new-area-start"
                type="time"
                className="input"
                value={supplyStart}
                onChange={(e) => setSupplyStart(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="new-area-end">Typical End</label>
              <input
                id="new-area-end"
                type="time"
                className="input"
                value={supplyEnd}
                onChange={(e) => setSupplyEnd(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="new-area-dur">Duration (m)</label>
              <input
                id="new-area-dur"
                type="text"
                inputMode="numeric"
                className="input"
                value={durationMins}
                onChange={(e) => setDurationMins(e.target.value)}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="new-area-ward">Ward / Zone (Optional)</label>
            <input
              id="new-area-ward"
              type="text"
              className="input"
              placeholder="e.g., Ward 04"
              value={ward}
              onChange={(e) => setWard(e.target.value)}
            />
          </div>

          <fieldset className="clean-fieldset">
            <legend className="field-legend" style={{ marginBottom: '0.35rem' }}>
              Known No-Supply / Dry Days
            </legend>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
              {WEEKDAYS.map((day) => (
                <label
                  key={day}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    padding: '0.3rem 0.6rem',
                    borderRadius: 8,
                    border: '1px solid var(--border-color)',
                    background: dryDays.includes(day) ? 'var(--amber-100)' : '#ffffff',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={dryDays.includes(day)}
                    onChange={() => toggleDryDay(day)}
                  />
                  {day.slice(0, 3)}
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <div className="dialog-foot">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => dialogRef.current?.close()}
          >
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            <PlusCircle size={16} aria-hidden="true" />
            {saving ? 'Adding...' : 'Start Monitoring Area'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
