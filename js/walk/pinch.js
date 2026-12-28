// Fingers on a map: one finger drags, two fingers pinch to zoom about the point between them and move with it. A finger set down or lifted
// in the middle changes nothing by itself, so the map does not jump. Only the fingers that came down on this element count: a thumb on the
// stick is not one of them. The browser gives a lone finger its click; a tap made while another finger is down elsewhere gets none, so it is
// answered here, and the click the browser may send after it is eaten.
//
// on: { move(dx, dy) in screen pixels, zoom(k, x, y): k > 1 is closer, about the screen point x, y, tap(e), ok(e): false to leave a finger alone }
// Returns { busy(): two fingers or a drag under way, eaten(): true while the click that follows a gesture should be ignored }
export function pinch(el, on) {
  const P = new Map(); let moved = 0, two = false, eat = 0;
  const mid = () => { const [a, b] = [...P.values()]; return b ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(a[0] - b[0], a[1] - b[1])] : [a[0], a[1], 0]; };
  el.addEventListener('pointerdown', e => {
    if (on.ok && !on.ok(e)) return; if (!P.size) { moved = 0; two = false; } if (P.size >= 2) return;      // a third finger is not followed
    try { el.setPointerCapture(e.pointerId); } catch { /* gone already */ } P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size === 2) two = true;
  });
  el.addEventListener('pointermove', e => {
    const p = P.get(e.pointerId); if (!p) return; const [x0, y0, g0] = mid(); p[0] = e.clientX; p[1] = e.clientY; const [x1, y1, g1] = mid();
    moved += Math.abs(x1 - x0) + Math.abs(y1 - y0) + Math.abs(g1 - g0); if (moved < 6 && !two) return;
    if (x1 !== x0 || y1 !== y0) on.move?.(x1 - x0, y1 - y0); if (g0 > 0 && g1 > 0 && g1 !== g0) on.zoom?.(g1 / g0, x1, y1);      // in this order the spot under the fingers stays under them
  });
  // lostpointercapture: the map was closed under the fingers (zoomed in on a building, say); they must not stay counted
  const up = e => {
    if (!P.delete(e.pointerId) || P.size) return; eat = performance.now() + 600;      // the click the browser may send after this
    if (e.type === 'pointerup' && !two && moved < 6) on.tap?.(e);      // also while the other hand is on the stick, when the browser sends no click
  };
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, up);
  return { busy: () => P.size > 0 && (two || moved >= 6), eaten: () => performance.now() < eat };
}
// the small map: the next of the fixed ranges a click on the label steps to, and how a range reached by pinching is written on it
export const nextRange = (L, v) => L.find(r => r > v * 1.04) ?? L[0], metres = v => v < 100 ? Math.round(v) : Math.round(v / 5) * 5;
