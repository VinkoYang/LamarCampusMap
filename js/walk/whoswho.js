// The row of people on the start page: swipe, drag, turn the wheel or use the arrow keys; a tap picks. One small picture holds all portraits (tools/portraits.js).
export class WhosWho {
  constructor(box, ids, pick) {
    const row = this.row = box.querySelector('.row'), n = ids.length; this.pick = pick; this.i = -1;
    row.innerHTML = ids.map((id, i) => `<button role="radio" aria-checked="false" tabindex="-1" aria-label="${id[0] === 'F' ? 'Woman' : 'Man'}, ${i + 1} of ${n}" style="--x:${(i / (n - 1) * 100).toFixed(3)}%"></button>`).join(''); row.style.setProperty('--n', n); this.L = [...row.children];
    let from = null, moved = false;
    row.onclick = e => { const i = this.L.indexOf(e.target); if (i >= 0 && !moved) this.pick(i); };
    row.onkeydown = e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const i = (this.i + d + n) % n; this.pick(i); this.L[i].focus({ preventScroll: true }); };
    row.addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); row.scrollLeft += e.deltaY; } }, { passive: false });
    row.onpointerdown = e => { moved = false; if (e.pointerType === 'mouse' && e.button === 0) from = [e.clientX, row.scrollLeft]; };      // fingers scroll by themselves
    addEventListener('pointermove', e => { if (!from) return; const d = e.clientX - from[0]; if (Math.abs(d) > 5) { moved = true; row.classList.add('drag'); } if (moved) row.scrollLeft = from[1] - d; });
    addEventListener('pointerup', () => { from = null; row.classList.remove('drag'); });
    for (const b of box.querySelectorAll('[data-by]')) b.onclick = () => row.scrollBy({ left: +b.dataset.by * row.clientWidth * .8, behavior: 'smooth' });
    const ends = () => { for (const b of box.querySelectorAll('[data-by]')) b.disabled = +b.dataset.by < 0 ? row.scrollLeft < 4 : row.scrollLeft > row.scrollWidth - row.clientWidth - 4; }; row.addEventListener('scroll', ends, { passive: true }); new ResizeObserver(() => { ends(); this.show(); }).observe(row);
  }
  set(i) { const was = this.i; this.i = i; this.L.forEach((b, k) => { b.setAttribute('aria-checked', k === i); b.tabIndex = k === i ? 0 : -1; }); this.show(was >= 0); }
  // brings the chosen one into view, and only if it is not there yet, so that the row does not move under the finger
  show(smooth) { const b = this.L[this.i], r = this.row; if (!b || !r.clientWidth) return; const a = b.offsetLeft - r.offsetLeft, l = r.scrollLeft; if (a < l || a + b.offsetWidth > l + r.clientWidth) r.scrollTo({ left: a - (r.clientWidth - b.offsetWidth) / 2, behavior: smooth ? 'smooth' : 'auto' }); }
}
