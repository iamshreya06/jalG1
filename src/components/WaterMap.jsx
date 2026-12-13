import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { formatTime12h } from '../api/client';

export default function WaterMap({
  localities,
  reports,
  selectedLocalityId,
  onSelectLocality,
  onReportForLocality,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [23.232, 77.425],
      zoom: 12,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    for (const loc of localities) {
      const isSelected = loc.id === selectedLocalityId;
      const color = loc.status_color || '#0284c7';

      // Translucent zone halo
      L.circle([loc.lat, loc.lng], {
        radius: isSelected ? 1250 : 950,
        color,
        weight: isSelected ? 3 : 1.5,
        fillColor: color,
        fillOpacity: isSelected ? 0.28 : 0.17,
      })
        .on('click', () => onSelectLocality?.(loc.id))
        .addTo(group);

      // Clean custom label pill marker
      const badgeHtml = `
        <div style="
          background: #ffffff;
          border: 2.5px solid ${color};
          color: #0f172a;
          padding: 4px 9px;
          border-radius: 999px;
          font-family: Inter, sans-serif;
          font-size: 12px;
          font-weight: 700;
          white-space: nowrap;
          box-shadow: 0 3px 10px rgba(15,23,42,0.18);
          display: inline-flex;
          align-items: center;
          gap: 5px;
        ">
          <span style="width:9px;height:9px;border-radius:50%;background:${color};display:inline-block;"></span>
          <span>${loc.name} (${loc.reliability_score}%)</span>
        </div>
      `;

      const icon = L.divIcon({
        className: 'jalg1-map-pill',
        html: badgeHtml,
        iconSize: [0, 0],
        iconAnchor: [65, 16],
      });

      const marker = L.marker([loc.lat, loc.lng], { icon }).addTo(group);

      const popupEl = document.createElement('div');
      popupEl.style.fontFamily = 'Inter, sans-serif';
      popupEl.style.minWidth = '210px';
      popupEl.innerHTML = `
        <div style="font-weight:800;font-size:14px;color:#0b1b34;margin-bottom:4px;">${loc.name} (${loc.ward})</div>
        <div style="font-size:12px;color:#334155;margin-bottom:6px;">
          Status: <strong style="color:${color};">${loc.status_label} (${loc.reliability_score}%)</strong>
        </div>
        <div style="font-size:12px;color:#334155;margin-bottom:3px;">
          <strong>Supply Window:</strong> ${formatTime12h(loc.supply_start)} – ${formatTime12h(loc.supply_end)} (${loc.duration_mins} mins)
        </div>
        <div style="font-size:12px;color:#334155;margin-bottom:8px;">
          <strong>No-Supply Days:</strong> ${(loc.dry_days || []).join(', ') || 'None'}
        </div>
      `;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = 'Report Issue Here';
      btn.style.cssText =
        'background:#0284c7;color:#fff;border:0;padding:6px 10px;border-radius:6px;font-weight:600;font-size:12px;cursor:pointer;width:100%;';
      btn.onclick = () => onReportForLocality?.(loc.id);
      popupEl.appendChild(btn);

      marker.bindPopup(popupEl);
      marker.on('click', () => onSelectLocality?.(loc.id));
    }

    // Plot active leakage / no-water incident pins
    const activeReports = (reports || []).filter((r) => r.status !== 'Resolved' && r.lat && r.lng);
    for (const rep of activeReports) {
      L.circleMarker([rep.lat, rep.lng], {
        radius: 6,
        color: '#ffffff',
        weight: 2,
        fillColor: rep.issue_type === 'Pipeline Leakage' ? '#ea580c' : '#dc2626',
        fillOpacity: 0.95,
      })
        .bindTooltip(`${rep.issue_type} — ${rep.society_name} (${rep.upvotes} households)`)
        .addTo(group);
    }
  }, [localities, reports, selectedLocalityId, onSelectLocality, onReportForLocality]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedLocalityId) return;
    const loc = localities.find((l) => l.id === selectedLocalityId);
    if (loc) {
      map.panTo([loc.lat, loc.lng], { animate: true });
    }
  }, [selectedLocalityId, localities]);

  return (
    <div>
      <div
        ref={containerRef}
        className="map-shell"
        role="region"
        aria-label="Interactive Bhopal neighbourhood water reliability map"
      />
      <div className="map-legend">
        <span>
          <span className="legend-dot" style={{ background: '#16a34a' }} />
          Good Supply (&ge; 80%)
        </span>
        <span>
          <span className="legend-dot" style={{ background: '#eab308' }} />
          Low Supply (50%–79%)
        </span>
        <span>
          <span className="legend-dot" style={{ background: '#dc2626' }} />
          No / Disrupted Supply (&lt; 50%)
        </span>
        <span>
          <span className="legend-dot" style={{ background: '#ea580c' }} />
          Active Leakage / Outage Pin
        </span>
      </div>
    </div>
  );
}
