// Where to start: a button that opens a list of buildings with a search box. Under the button on a computer, a sheet from below on a phone.
import { icon } from './icons.js';
export class StartList {
  constructor(button, box, { top, rest, esc, norm, pick }) {
    Object.assign(this, { button, box, top, rest, esc, norm, pick }); this.at = 0;
    box.innerHTML = `<div class="sheet" role="dialog" aria-label="Where to start"><div class="seek">${icon('search')}<input type="search" placeholder="Name or building number" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="from-opts" aria-label="Find a building"><button class="x" aria-label="Close">×</button></div><div id="from-opts" class="opts" role="listbox" aria-label="Buildings"></div></div>`;
    this.sheet = box.firstChild; this.input = box.querySelector('input'); this.opts = box.querySelector('.opts');
    button.onclick = () => this.open(box.hidden); this.input.oninput = () => this.fill();
    box.onclick = e => { const b = e.target.closest('[data-id]'); if (b) this.take(b.dataset.id); else if (e.target === box || e.target.closest('.x')) this.open(false); };
    box.onkeydown = e => {
      e.stopPropagation(); const L = this.L, d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (e.key === 'Escape') { e.preventDefault(); return this.open(false); } if (e.key === 'Enter' && e.target === this.input) { e.preventDefault(); return L[this.at] && this.take(L[this.at].dataset.id); }
      if (d && L.length) { e.preventDefault(); this.mark((this.at + d + L.length) % L.length); }
    };
    document.addEventListener('focusin', e => { if (!box.hidden && !box.contains(e.target) && e.target !== button) this.open(false); }); addEventListener('resize', () => this.place());
  }
  set(p) { this.now = p.id; this.button.querySelector('b').textContent = p.name; }
  take(id) { const p = [...this.top, ...this.rest].find(p => p.id === id); this.set(p); this.open(false); this.pick(id); }
  fill() {
    const w = this.norm(this.input.value).split(/\s+/).filter(Boolean), hit = p => w.every(x => p.hay.includes(x) || p.ref === x), E = this.esc;
    const row = p => `<button id="from-${E(p.id)}" role="option" tabindex="-1" data-id="${E(p.id)}" aria-selected="${p.id === this.now}"><i>${p.ref ? E(p.ref) : icon('pin')}</i><b>${E(p.name)}</b>${p.id === this.now ? icon('check') : ''}</button>`, all = (h, L) => L.length ? `<h4>${h}</h4>${L.map(row).join('')}` : '';
    this.opts.innerHTML = w.length ? [...this.top, ...this.rest].filter(hit).map(row).join('') || '<p>No building with that name or number.</p>' : all('Popular', this.top) + all('All buildings', this.rest);
    this.L = [...this.opts.querySelectorAll('[data-id]')]; this.opts.scrollTop = 0; this.mark(w.length ? 0 : Math.max(0, this.L.findIndex(b => b.dataset.id === this.now)));
  }
  mark(i) { this.L[this.at]?.classList.remove('on'); this.at = i; const b = this.L[i]; b?.classList.add('on'); b?.scrollIntoView({ block: 'nearest' }); if (b) this.input.setAttribute('aria-activedescendant', b.id); else this.input.removeAttribute('aria-activedescendant'); }
  open(on) {
    const was = !this.box.hidden; this.box.hidden = !on; this.button.setAttribute('aria-expanded', on); if (!on) { if (was) this.button.focus({ preventScroll: true }); return; }
    this.input.value = ''; this.place(); this.fill(); if (matchMedia('(pointer: fine)').matches) this.input.focus({ preventScroll: true });      // on a phone the keyboard would cover the list
  }
  place() {
    if (this.box.hidden) return; const s = this.sheet.style; s.cssText = ''; if (innerWidth <= 760) return;
    const r = this.button.parentNode.getBoundingClientRect(), below = innerHeight - r.bottom - 18, up = below < 300 && r.top > below, h = Math.min(460, up ? r.top - 18 : below); Object.assign(s, { left: `${r.left}px`, width: `${r.width}px`, height: `${h}px`, top: `${up ? r.top - h - 6 : r.bottom + 6}px` });
  }
}
