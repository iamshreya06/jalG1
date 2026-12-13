const JSON_HEADERS = { 'Content-Type': 'application/json' };

async function request(url, options = {}) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  getDashboard: () => request('/api/dashboard'),
  getWeather: () => request('/api/weather/bhopal'),
  reverseGeocode: (lat, lng) =>
    request(`/api/geocode/reverse?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`),
  searchPlace: (q) =>
    request(`/api/geocode/search?q=${encodeURIComponent(q)}`),
  createLocality: (payload) =>
    request('/api/localities', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(payload) }),
  addSociety: (id, society_name) =>
    request(`/api/localities/${id}/societies`, {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({ society_name }),
    }),
  submitReport: (payload) =>
    request('/api/reports', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(payload) }),
  upvoteReport: (id) =>
    request(`/api/reports/${id}/upvote`, { method: 'POST' }),
  updateReport: (id, payload) =>
    request(`/api/reports/${id}`, { method: 'PATCH', headers: JSON_HEADERS, body: JSON.stringify(payload) }),
  submitCheckin: (payload) =>
    request('/api/checkins', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(payload) }),
  updateLocality: (id, payload) =>
    request(`/api/localities/${id}`, { method: 'PATCH', headers: JSON_HEADERS, body: JSON.stringify(payload) }),
  createAlert: (payload) =>
    request('/api/alerts', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(payload) }),
  dismissAlert: (id) =>
    request(`/api/alerts/${id}`, { method: 'PATCH', headers: JSON_HEADERS, body: JSON.stringify({ active: 0 }) }),
};

export function formatTime12h(hhmm) {
  if (!hhmm || !hhmm.includes(':')) return hhmm || '';
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, '0')}:${mStr} ${suffix}`;
}

export function formatRelativeDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}
