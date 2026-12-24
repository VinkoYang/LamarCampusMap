// Time, season and weather panel. The day is drawn as one strip of sky: the colours are the hours, the line is the real height of
// the sun over the campus on that date. Drag anywhere on it.
import { STATES, sunDir, sunTimes } from './weather.js';
import { t, zh } from './i18n.js';
import { ui } from './sound.js';

const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), css = c => `rgb(${c.map(v => v | 0)})`;
const cloud = 'M7 17.5h9.6a3.7 3.7 0 0 0 .5-7.4 5.3 5.3 0 0 0-10.2-1A4.3 4.3 0 0 0 7 17.5Z', up = 'M7 14.5h9.6a3.7 3.7 0 0 0 .5-7.4 5.3 5.3 0 0 0-10.2-1A4.3 4.3 0 0 0 7 14.5Z';
const ICON = {
  clear: '<circle cx="12" cy="12" r="4.2"/><path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6"/>',
  partly: '<path d="M8.2 8.6a3.7 3.7 0 0 1 6.6-1.4M10.8 2.6v1.6M4.9 5l1.2 1.2M16.9 4.9l-1.1 1.2M3 10.6h1.7"/><path d="M8.6 19.5h8a3.2 3.2 0 0 0 .4-6.4 4.5 4.5 0 0 0-8.7-.8 3.6 3.6 0 0 0 .3 7.2Z"/>',
  high: '<path d="M3 8.5c3-2.4 5.4 1.4 8.8-.6 2.4-1.5 4.6-1.7 7.2-.4M5 13c2.6-1.7 4.8 1 7.6-.5 2.3-1.3 4.7-1.2 7.9.2M3.5 17.5c3.2-1.7 5.7.7 8.5-.5 1.9-.8 3.7-.8 5.5 0"/>',
  overcast: `<path d="${cloud}"/>`, fog: `<path d="M7.5 12h9a3.3 3.3 0 0 0 .4-6.6 4.9 4.9 0 0 0-9.4-.8A3.8 3.8 0 0 0 7.5 12ZM4 15.5h13M7 18.5h13M5 21.5h9"/>`,
  drizzle: `<path d="${up}"/><path d="M9 18v1.2M14 18v1.2"/>`, rain: `<path d="${up}"/><path d="M8.5 17.5l-1.2 3.5M12.5 17.5l-1.2 3.5M16.5 17.5l-1.2 3.5"/>`, storm: `<path d="${up}"/><path d="M12.8 11.5l-2.6 4.7h3.4l-2.2 5"/>`,
  snow: `<path d="${up}"/><path d="M8.5 18v.01M12 20.5v.01M15.5 18v.01M8.5 21.8v.01M15.5 21.8v.01M12 17.2v.01" stroke-width="2.2"/>`, severe: '<path d="M4 4.5h16M5.5 8h12M8 11.5h8M10 15h4.5M11.5 18.3h2M12.6 21.5h.4"/>' };
export const WEATHER = [['clear', 'Clear'], ['partly', 'Partly cloudy'], ['high', 'High cloud'], ['overcast', 'Overcast'], ['fog', 'Fog'], ['drizzle', 'Light rain'], ['rain', 'Rain'], ['storm', 'Thunderstorm'], ['snow', 'Snow'], ['severe', 'Tornado drill']];
const svg = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
export const clock = h => { const m = Math.round(h * 60) % 1440, H = m / 60 | 0; return `${H % 12 || 12}:${String(m % 60).padStart(2, '0')} ${H < 12 ? 'AM' : 'PM'}`; };

export class SkyPanel {
  constructor(el, sky, world, on) {      // on: hour(h), weather(name), season(value), scene(name), flow(k), now()
    this.el = el; this.sky = sky; this.w = world; this.on = on; this.flow = 0;
    el.innerHTML = `<div class="head"><div><output id="clock"></output><span id="phase"></span></div><button id="now" data-t>Now in Beaumont</button></div>
      <canvas id="hour" role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="24" data-ta="Time of day" aria-label="Time of day"></canvas>
      <div class="seg" role="group" data-f><button data-flow="0" data-t>Stand still</button><button data-flow="1" data-t>Real time</button><button data-flow="60" data-t>1 min = 1 hour</button></div>
      <div class="scenes"><button data-scene="sunset"><i class="s1"></i><b data-t>Sunset</b></button><button data-scene="mist"><i class="s2"></i><b data-t>Morning fog</b></button><button data-scene="storm"><i class="s3"></i><b data-t>Storm</b></button><button data-scene="snow"><i class="s4"></i><b data-t>Snowy evening</b></button></div>
      <h3 data-t>Weather</h3><div class="wx">${WEATHER.map(([k, n]) => `<button data-w="${k}">${svg(k)}<span data-t>${n}</span><i></i></button>`).join('')}</div>
      <h3 data-t>Season</h3><div class="year"><input id="year" type="range" min="0" max="3.95" step=".05" data-ta="Season" aria-label="Season"><div>${['Spring', 'Summer', 'Autumn', 'Winter'].map((n, i) => `<button data-s="${i}" data-t>${n}</button>`).join('')}</div></div>`;
    const q = s => el.querySelector(s); this.c = q('#hour'); this.clock = q('#clock'); this.phase = q('#phase'); this.year = q('#year'); this.wb = [...el.querySelectorAll('[data-w]')]; this.sb = [...el.querySelectorAll('[data-s]')]; this.fb = [...el.querySelectorAll('[data-flow]')];
    const at = e => { const r = this.c.getBoundingClientRect(); on.hour(cl((e.clientX - r.left) / r.width, 0, .9999) * 24); };
    this.c.onpointerdown = e => { this.c.setPointerCapture(e.pointerId); this.held = true; at(e); }; this.c.onpointermove = e => { if (!this.held) return; at(e); const q = Math.floor(e.clientX / 7); if (q !== this.q0) { this.q0 = q; ui('tick', (e.clientX - this.c.getBoundingClientRect().left) / this.c.clientWidth); } }; this.c.onpointerup = this.c.onpointercancel = () => { this.held = false; };
    this.c.onkeydown = e => { const d = { ArrowLeft: -.25, ArrowDown: -.25, ArrowRight: .25, ArrowUp: .25, PageDown: -1, PageUp: 1 }[e.key]; if (d === undefined) return; e.preventDefault(); e.stopPropagation(); on.hour((sky.hour + d + 24) % 24); };
    this.year.oninput = () => on.season(+this.year.value); this.year.onkeydown = e => e.stopPropagation();
    el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset; if (d.w) on.weather(d.w); else if (d.s) on.season(+d.s); else if (d.scene) on.scene(d.scene); else if (d.flow) this.setFlow(+d.flow); else if (b.id === 'now') { on.now(); } });
    this.setFlow(0);
  }
  setFlow(k) { this.flow = k; for (const b of this.fb) { const o = +b.dataset.flow === k; b.classList.toggle('on', o); b.setAttribute('aria-pressed', o); } }
  get open() { return !this.el.hidden; }
  phaseName() { const a = this.sky.dir?.y ?? 1, h = this.sky.hour, S = Math.asin(cl(a, -1, 1)) * 57.3, am = h < 12; return t(S < -12 ? 'Night' : S < -.8 ? am ? 'Dawn' : 'Dusk' : S < 7 ? am ? 'Sunrise light' : 'Sunset light' : h < 11 ? 'Morning' : h < 13.5 ? 'Midday' : 'Afternoon'); }
  sync(year) {                         // text and buttons; cheap enough to call a few times a second
    this.clock.textContent = clock(this.sky.hour); this.phase.textContent = this.phaseName(); this.c.setAttribute('aria-valuenow', this.sky.hour.toFixed(2)); this.c.setAttribute('aria-valuetext', this.clock.textContent);
    if (year !== undefined) { if (document.activeElement !== this.year) this.year.value = Math.min(3.95, year); const s = Math.round(year) % 4; for (const b of this.sb) { const o = +b.dataset.s === s; b.classList.toggle('on', o); b.setAttribute('aria-pressed', o); } }
    for (const b of this.wb) { const o = b.dataset.w === this.sky.name; b.classList.toggle('on', o); b.setAttribute('aria-pressed', o); }
    this.stale = true;
  }
  tick() {
    if (!this.open) return; const c = this.sky.change; if (c !== this.c0) { this.c0 = c; const b = this.wb.find(b => b.classList.contains('on')); if (b) b.style.setProperty('--p', c); this.stale = true; }
    if (this.stale) { this.stale = false; this.draw(); }
  }
  draw() {
    const c = this.c, d = Math.min(2, devicePixelRatio), W = c.clientWidth, H = c.clientHeight; if (!W) return; if (c.width !== W * d | 0) { c.width = W * d; c.height = H * d; } const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0);
    const S = this.sky, w = this.w, hz = H * .60, day = S.date.getMonth() * 40 + S.date.getDate(), key = day + '|' + W, grey = cl(S.grey ?? 0) * .8 + STATES[S.name].dark * .15;
    if (this.key !== key) { this.key = key; this.alt = Array.from({ length: 97 }, (_, i) => sunDir(S.date, i / 4, w.lat0, w.lng0).y); this.rise = sunTimes(S.date, w.lat0, w.lng0); }
    const alt = h => { const i = cl(h * 4, 0, 95.999), k = i | 0; return this.alt[k] + (this.alt[k + 1] - this.alt[k]) * (i - k); }, y = a => hz - a * (a > 0 ? H * .50 : H * .27), x = h => h / 24 * W;
    for (let px = 0; px < W; px += 3) {   // the sky at that hour, from top to horizon, then the ground
      const a = alt(px / W * 24), D = ss(-.16, .12, a), gd = ss(-.2, -.01, a) * (1 - ss(.10, .42, a)) * (1 - grey), G = g.createLinearGradient(0, 0, 0, hz), dull = mix([30, 34, 40], [176, 182, 184], D);
      let top = mix([14, 20, 44], [58, 122, 190], D), mid = mix([26, 32, 58], [142, 186, 216], D), low = mix([44, 46, 66], [212, 226, 230], D); top = mix(top, [92, 90, 150], gd * .6); mid = mix(mid, [226, 138, 122], gd * .8); low = mix(low, [250, 176, 84], gd); top = mix(top, dull.map(v => v * .8), grey); mid = mix(mid, dull.map(v => v * .92), grey); low = mix(low, dull, grey);
      G.addColorStop(0, css(top)); G.addColorStop(.62, css(mid)); G.addColorStop(1, css(low)); g.fillStyle = G; g.fillRect(px, 0, 3.5, hz); g.fillStyle = css(mix([24, 22, 26], [66, 78, 48], D)); g.fillRect(px, hz, 3.5, H - hz);
    }
    const line = below => { g.beginPath(); let pen = false; for (let i = 0; i <= 192; i++) { const h = i / 8, a = alt(h), ok = below ? a <= .004 : a >= -.004; if (!ok) { pen = false; continue; } pen ? g.lineTo(x(h), y(a)) : g.moveTo(x(h), y(a)); pen = true; } };
    g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.92)'; line(false); g.stroke(); g.setLineDash([2, 5]); g.strokeStyle = 'rgba(255,255,255,.45)'; line(true); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#C8102E'; g.fillRect(0, hz - 1, W, 2); g.font = '700 11.5px "Atkinson Hyperlegible", sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(255,255,255,.95)';
    for (const h of this.rise) { g.fillRect(x(h) - .75, hz - 5, 1.5, 10); g.fillText(clock(h), cl(x(h), 28, W - 28), H - 7); } g.fillStyle = 'rgba(255,255,255,.55)'; g.fillText(clock(12), x(12), H - 7);
    const h = S.hour, a = alt(h), X = cl(x(h), 11, W - 11), Y = y(a); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1; g.beginPath(); g.moveTo(X, 0); g.lineTo(X, H - 22); g.stroke();
    g.beginPath(); g.arc(X, Y, 10, 0, 7); g.fillStyle = '#FBF8F3'; g.fill(); g.beginPath(); g.arc(X, Y, 7, 0, 7); g.fillStyle = a > -.02 ? a < .16 ? '#F08A24' : '#F5B52E' : '#33405E'; g.fill(); if (a <= -.02) { g.beginPath(); g.arc(X + 3, Y - 2, 5.2, 0, 7); g.fillStyle = '#FBF8F3'; g.fill(); }
  }
}
