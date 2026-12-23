// Small geodesy helpers. Coordinates are [lng, lat] everywhere.
const R = 6371000;
const rad = d => d * Math.PI / 180;
const deg = r => r * 180 / Math.PI;

export function dist(a, b) {
  const p1 = rad(a[1]), p2 = rad(b[1]);
  const dp = p2 - p1, dl = rad(b[0] - a[0]);
  const x = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(x)));
}

// initial bearing a→b, degrees clockwise from north, 0..360
export function bearing(a, b) {
  const p1 = rad(a[1]), p2 = rad(b[1]), dl = rad(b[0] - a[0]);
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return (deg(Math.atan2(y, x)) + 360) % 360;
}

// signed smallest difference b - a in degrees, -180..180
export function angleDiff(a, b) {
  return ((b - a + 540) % 360) - 180;
}

// local equirectangular metres around lat0 (fine at campus scale)
const LAT0 = 30.04;
const MX = 111320 * Math.cos(rad(LAT0)), MY = 110540;

// project p onto segment ab → {t, point, d}
export function projectOnSegment(p, a, b) {
  const ax = a[0] * MX, ay = a[1] * MY;
  const dx = b[0] * MX - ax, dy = b[1] * MY - ay;
  const L2 = dx * dx + dy * dy;
  let t = L2 === 0 ? 0 : ((p[0] * MX - ax) * dx + (p[1] * MY - ay) * dy) / L2;
  t = Math.max(0, Math.min(1, t));
  const q = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
  return { t, point: q, d: dist(p, q) };
}

// point at distance s (metres) along a polyline with cumulative distances cum[]
export function pointAlong(coords, cum, s) {
  if (s <= 0) return coords[0];
  const n = coords.length;
  if (s >= cum[n - 1]) return coords[n - 1];
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
  const seg = cum[hi] - cum[lo] || 1;
  const t = (s - cum[lo]) / seg;
  const a = coords[lo], b = coords[hi];
  return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
}

export function cumulative(coords) {
  const cum = [0];
  for (let i = 1; i < coords.length; i++) cum.push(cum[i - 1] + dist(coords[i - 1], coords[i]));
  return cum;
}

export function formatDist(m) {
  if (m < 10) return `${Math.max(1, Math.round(m))} m`;
  if (m < 1000) return `${Math.round(m / 5) * 5} m`;
  return `${(m / 1000).toFixed(1)} km`;
}

export const WALK_MPS = 1.25;   // ~4.5 km/h, campus walking pace
export function walkMinutes(m, mps = WALK_MPS) {
  return Math.max(1, Math.round(m / mps / 60));
}
