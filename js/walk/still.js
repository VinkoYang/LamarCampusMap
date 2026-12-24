// The campus in pictures, for devices that cannot draw it live, and for anybody who asks for it (?pictures).
// Twelve all-round pictures taken inside the 3D campus. No 3D library is loaded here.
import { INTRO } from './guide.js';

const P = [['setzer', 'Setzer Student Center', 'setzer-student-center'], ['quad', 'The Quad', '', 'The green heart of the campus, with live oaks and a round plaza in brick.'], ['library', 'Gray Library', 'mary-john-gray-library'], ['dining', 'Dining Hall', 'brooks-shivers-dining-hall'], ['cherry', 'Cherry Engineering', 'cherry-engineering'], ['science', 'Science and Technology', 'science-technology-building'],
  ['recreation', 'Recreational Sports Center', 'sheila-umphrey-recreational-sports-center'], ['montagne', 'Montagne Center', 'montagne-center'], ['business', 'College of Business', 'h-c-galloway-college-of-business'], ['reaud', 'Reaud Building', 'wayne-a-reaud-building'], ['welcome', 'Evans Welcome Center', 'nancy-and-ken-evans-welcome-center'], ['gladys', 'Spindletop Boomtown', 'spindletop-gladys-city-boomtown-museum-visitor-center']];
const RATIO = 4096 / 782, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, box = document.createElement('main'); box.id = 'still';
box.innerHTML = `<div id="pan" tabindex="0" role="img"></div>
<a class="mark" href="index.html" aria-label="Back to the 2D map"><span>LU</span></a>
<button id="p-left" aria-label="Turn left">‹</button><button id="p-right" aria-label="Turn right">›</button>
<div class="tell"><h1 id="p-name" aria-live="polite"></h1><p id="p-text"></p><p class="how">Drag to look around. Pictures from the 3D campus; buildings are modelled by eye from photographs. <a href="index.html">2D map</a>${window.can3d ? ' <a href="walk.html">Walk it in 3D</a>' : ''}</p></div>
<nav id="p-list" aria-label="Places">${P.map((p, i) => `<button data-i="${i}"><i style="background-position-x:${i / 11 * 100}%"></i><span>${p[1]}</span></button>`).join('')}</nav>`;
document.body.className = 'still'; document.body.append(box);
const $ = id => document.getElementById(id), pan = $('pan'); let at = 0, off = 0, v = 0, drag = null, idle = !calm, last = 0, tok = 0; const held = new Set();
const wide = () => pan.clientHeight * RATIO, put = () => { pan.style.backgroundPositionX = `${pan.clientWidth / 2 - wide() / 2 - off}px`; };
function show(i, first) {
  at = (i + P.length) % P.length; const p = P[at], n = ++tok, im = new Image(), src = `img/walk/pano-${p[0]}.webp`; pan.classList.add('wait'); im.onload = () => { if (n !== tok) return; off = v = 0; pan.style.backgroundImage = `url("${src}")`; put(); pan.classList.remove('wait'); }; im.onerror = () => { if (n === tok) { $('p-text').textContent = 'This picture did not load. Check the connection and pick the place again.'; } }; im.src = src;
  $('p-name').textContent = p[1]; $('p-text').textContent = p[3] || INTRO[p[2]]?.[0] || ''; pan.setAttribute('aria-label', `All-round picture: ${p[1]}`);
  document.querySelectorAll('#p-list button').forEach((b, k) => { b.setAttribute('aria-current', k === at); if (k === at && !first) b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: calm ? 'auto' : 'smooth' }); });
}
$('p-list').onclick = e => { const b = e.target.closest('button'); if (b) show(+b.dataset.i); };
pan.onpointerdown = e => { pan.setPointerCapture(e.pointerId); drag = { x: e.clientX, t: e.timeStamp }; v = 0; idle = false; pan.classList.add('held'); };
pan.onpointermove = e => { if (!drag) return; const d = drag.x - e.clientX; off += d; v = d / Math.max(8, e.timeStamp - drag.t) * 1000; drag = { x: e.clientX, t: e.timeStamp }; put(); };
pan.onpointerup = pan.onpointercancel = () => { drag = null; if (calm) v = 0; pan.classList.remove('held'); };
for (const [id, s] of [['p-left', 'ArrowLeft'], ['p-right', 'ArrowRight']]) { const b = $(id); b.onpointerdown = () => { held.add(s); idle = false; }; b.onpointerup = b.onpointerleave = b.onpointercancel = () => held.delete(s); b.onclick = e => { if (!e.detail) { off += s === 'ArrowLeft' ? -160 : 160; idle = false; put(); } }; }
addEventListener('keydown', e => { const k = { a: 'ArrowLeft', d: 'ArrowRight' }[e.key] || e.key; if (k === 'ArrowLeft' || k === 'ArrowRight') { held.add(k); idle = false; e.preventDefault(); } if (e.key === 'PageDown' || e.key === 'n') show(at + 1); if (e.key === 'PageUp' || e.key === 'p') show(at - 1); });
addEventListener('keyup', e => held.delete({ a: 'ArrowLeft', d: 'ArrowRight' }[e.key] || e.key)); addEventListener('blur', () => held.clear()); addEventListener('resize', put);
requestAnimationFrame(function turn(ms) {
  const dt = Math.min(.05, (ms - last) / 1000); last = ms; const k = (held.has('ArrowRight') ? 1 : 0) - (held.has('ArrowLeft') ? 1 : 0); if (k) v += (k * pan.clientHeight * .7 - v) * Math.min(1, dt * 6); else if (!drag) v += ((idle ? 14 : 0) - v) * Math.min(1, dt * (idle ? 1 : 4)); if (!drag && Math.abs(v) > .3) { off = (off + v * dt) % wide(); put(); } requestAnimationFrame(turn);
});
const want = new URLSearchParams(location.hash.slice(1)), id = want.get('at') || want.get('to'), i = P.findIndex(p => id && p[2] === id); show(Math.max(0, i), true);
