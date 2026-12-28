// Several fingers at once on a phone. The browser takes two fingers for a wish to enlarge the page, and it answers only a lone finger with a
// click: while the left thumb is on the stick, nothing the right hand touches would do anything. Mouse, keys and screen readers are not touched by this.

// what the right hand reaches for while walking; here a button is clicked by us when the browser will not do it
const HOSTS = '#pads, #tools, #prompt, #wheel, #trip, #talk, #lesson, #photo-bar', LONE = '#b-end, #b-pass, #mini-r', NOW = '#b-jump, #b-run';      // NOW: at once, not when the finger is lifted

// walking: true while somebody is on the campus. The first page and its lists may be enlarged as any other page
export function fingers(walking) {
  const down = new Map(), root = document.documentElement; let done = null, until = 0;
  const button = e => { const b = e.target.closest?.('button'); return b && (b.matches(LONE) || b.closest(HOSTS)) ? b : null; };
  const press = b => { done = b; until = Infinity; b.click(); };      // the same click as from a screen reader, so that sounds and the rest follow by themselves

  addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') { done = null; return; } if (e.isPrimary) down.clear(); const b = walking() ? button(e) : null; done = null; down.set(e.pointerId, { b, more: down.size > 0 }); if (down.size > 1) for (const d of down.values()) d.more = true;
    if (b?.matches(NOW)) { down.get(e.pointerId).b = null; press(b); }
  }, true);
  addEventListener('pointerup', e => {
    const d = down.get(e.pointerId); down.delete(e.pointerId); if (d?.b && d.more && !d.b.disabled && d.b.contains(document.elementFromPoint(e.clientX, e.clientY))) press(d.b); if (until === Infinity) until = performance.now() + 500;
  }, true);
  addEventListener('pointercancel', e => down.delete(e.pointerId), true);
  // should the browser send its click after all, it is the second one
  addEventListener('click', e => { if (e.isTrusted && e.detail && done?.contains(e.target) && performance.now() < until) { done = null; e.stopImmediatePropagation(); e.preventDefault(); } }, true);

  // Safari takes no notice of user-scalable=no. A page that was enlarged before the walk began can still be made small again
  const V = window.visualViewport, big = () => !!V && V.scale > 1.01, stop = e => { if (walking() && !big() && e.cancelable) e.preventDefault(); };
  document.addEventListener('gesturestart', stop, { passive: false }); document.addEventListener('touchmove', e => { if (e.touches.length > 1) stop(e); }, { passive: false });
  V?.addEventListener('resize', () => root.classList.toggle('enlarged', big()));
}
