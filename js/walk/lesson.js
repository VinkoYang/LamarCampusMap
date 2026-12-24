// The first minute: four things to try, each learned by doing it, in any order. Nothing is held back meanwhile.
const STEPS = [
  { id: 'walk', keys: ['W', 'A', 'S', 'D'], codes: [['KeyW', 'ArrowUp'], ['KeyA', 'ArrowLeft'], ['KeyS', 'ArrowDown'], ['KeyD', 'ArrowRight']], desk: 'Walk', touch: 'Walk: slide your left thumb' },
  { id: 'look', keys: [], desk: 'Look around: drag with the mouse', touch: 'Look around: slide your right thumb' },
  { id: 'view', keys: ['V'], codes: [['KeyV']], button: 'b-view', desk: 'See through your own eyes, or from behind', touch: 'Tap View: your own eyes, or from behind' },
  { id: 'move', keys: ['Q'], codes: [['KeyQ']], button: 'b-moves', desk: 'Pick a move: wave, dance, sit', touch: 'Tap Moves: wave, dance, sit' },
];
export class Lesson {
  constructor(el, { touch, t, done }) { Object.assign(this, { el, touch, t, done, on: false }); el.onclick = e => { if (e.target.closest('button')) this.end(true); }; }
  start(st) {
    this.on = true; this.got = {}; this.sum = { walk: 0, look: 0 }; this.age = 0; this.now = null; this.bye = 0; this.third = st.third; this.yaw = st.yaw; this.pitch = st.pitch;
    this.el.innerHTML = `<i class="bar">${STEPS.map(() => '<b></b>').join('')}</i><div><span class="k"></span><p></p></div><button>${this.t('Skip')}${this.touch ? '' : ' <kbd>Enter</kbd>'}</button>`; this.el.hidden = false; this.show();
  }
  show() {
    const s = this.now = STEPS.find(s => !this.got[s.id]); this.age = 0; for (const q of STEPS) if (q.button) document.getElementById(q.button).classList.toggle('teach', q === s);
    [...this.el.querySelectorAll('.bar b')].forEach((b, i) => { b.className = this.got[STEPS[i].id] || ''; }); if (!s) { this.bye = 3.5; this.el.querySelector('button').hidden = true; }
    this.el.querySelector('.k').innerHTML = s && !this.touch ? s.keys.map(k => `<kbd>${k}</kbd>`).join('') : ''; this.el.querySelector('p').textContent = this.t(s ? s[this.touch ? 'touch' : 'desk'] : this.touch ? 'That is all. Menu, Help shows the rest.' : 'That is all. H shows every key.');
  }
  mark(id, how = 'ok') { if (this.got[id]) return; this.got[id] = how; if (this.now?.id === id) this.show(); else this.el.querySelectorAll('.bar b')[STEPS.findIndex(s => s.id === id)].className = how; }
  update(dt, st, moving) {
    if (!this.on) return; if (this.bye && (this.bye -= dt) <= 0) return this.end(); if (!this.now) return; this.age += dt; const S = this.sum;
    if (st.v > .4 && !st.auto && st.mode === 'foot' && (S.walk += dt) > .9) this.mark('walk');
    if ((st.lastTurn || 0) < .1) S.look += Math.abs(st.yaw - this.yaw) + Math.abs(st.pitch - this.pitch); this.yaw = st.yaw; this.pitch = st.pitch; if (S.look > .7) this.mark('look');
    if (st.third !== this.third) this.mark('view'); if (moving) this.mark('move'); if (this.age > 15) this.mark(this.now.id, 'past');      // what nobody tries goes by itself
    const K = this.el.querySelectorAll('.k kbd'); this.now?.codes?.forEach((c, i) => K[i]?.classList.toggle('on', c.some(k => st.keys.has(k))));
  }
  end(skipped) { if (!this.on) return; this.on = false; this.el.hidden = true; for (const s of STEPS) if (s.button) document.getElementById(s.button).classList.remove('teach'); this.done?.(skipped); }
}
