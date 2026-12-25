// The row of people on the start page: swipe, drag, turn the wheel or use the arrow keys; a tap picks. One small picture holds all portraits, 16 to a row (tools/portraits.js).
const COLS = 16, WORK = { Business: 'office clothes', Medical: 'medical work', Chef: 'chef', Construction: 'construction work', Delivery: 'delivery', Gardener: 'gardener', Sports: 'sportswear' };
const KINDS = [['All', () => true], ['Women', id => /Female/.test(id)], ['Men', id => !/Female/.test(id)], ['Sport', id => /^Sports/.test(id)], ['Work', id => id.split('_')[0] in WORK && !/^Sports/.test(id)]];
export class WhosWho {
  constructor(box, ids, pick) {
    const row = this.row = box.querySelector('.row'), n = ids.length, rows = Math.ceil(n / COLS); this.pick = pick; this.i = -1; row.style.setProperty('--rows', rows);
    row.innerHTML = ids.map((id, i) => `<button role="radio" aria-checked="false" tabindex="-1" aria-label="${/Female/.test(id) ? 'Woman' : 'Man'}${WORK[id.split('_')[0]] ? ', ' + WORK[id.split('_')[0]] : ''}, ${i + 1} of ${n}" style="--x:${(i % COLS / (COLS - 1) * 100).toFixed(3)}%;--y:${rows > 1 ? ((i / COLS | 0) / (rows - 1) * 100).toFixed(3) : 0}%"></button>`).join(''); this.L = [...row.children];
    const kinds = box.querySelector('.kinds'); kinds.innerHTML = KINDS.map(([t], k) => `<button aria-pressed="${!k}">${t}</button>`).join('');
    kinds.onclick = e => { const k = [...kinds.children].indexOf(e.target); if (k < 0) return; [...kinds.children].forEach((b, j) => b.setAttribute('aria-pressed', j === k)); this.L.forEach((b, i) => { b.hidden = !KINDS[k][1](ids[i]); }); row.scrollLeft = 0; this.show(); this.reach(); ends(); };
    let from = null, moved = false;
    row.onclick = e => { const i = this.L.indexOf(e.target); if (i >= 0 && !moved) this.pick(i); };
    row.onkeydown = e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const V = this.L.filter(b => !b.hidden), b = V[(V.indexOf(document.activeElement) + d + V.length) % V.length]; this.pick(this.L.indexOf(b)); b.focus({ preventScroll: true }); };
    row.addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); row.scrollLeft += e.deltaY; } }, { passive: false });
    row.onpointerdown = e => { moved = false; if (e.pointerType === 'mouse' && e.button === 0) from = [e.clientX, row.scrollLeft]; };      // fingers scroll by themselves
    addEventListener('pointermove', e => { if (!from) return; const d = e.clientX - from[0]; if (Math.abs(d) > 5) { moved = true; row.classList.add('drag'); } if (moved) row.scrollLeft = from[1] - d; });
    addEventListener('pointerup', () => { from = null; row.classList.remove('drag'); });
    for (const b of box.querySelectorAll('[data-by]')) b.onclick = () => row.scrollBy({ left: +b.dataset.by * row.clientWidth * .8, behavior: 'smooth' });
    const ends = () => { for (const b of box.querySelectorAll('[data-by]')) b.disabled = +b.dataset.by < 0 ? row.scrollLeft < 4 : row.scrollLeft > row.scrollWidth - row.clientWidth - 4; }; row.addEventListener('scroll', ends, { passive: true }); new ResizeObserver(() => { ends(); this.show(); }).observe(row);
  }
  set(i) { const was = this.i; this.i = i; this.L.forEach((b, k) => b.setAttribute('aria-checked', k === i)); this.reach(); this.show(was >= 0); }
  // the Tab key stops at the chosen one, or at the first one shown
  reach() { const at = this.L[this.i]?.hidden === false ? this.L[this.i] : this.L.find(b => !b.hidden); for (const b of this.L) b.tabIndex = b === at ? 0 : -1; }
  // brings the chosen one into view, and only if it is not there yet, so that the row does not move under the finger
  show(smooth) { const b = this.L[this.i], r = this.row; if (!b || b.hidden || !r.clientWidth) return; const a = b.offsetLeft - r.offsetLeft, l = r.scrollLeft; if (a < l || a + b.offsetWidth > l + r.clientWidth) r.scrollTo({ left: a - (r.clientWidth - b.offsetWidth) / 2, behavior: smooth ? 'smooth' : 'auto' }); }
}
