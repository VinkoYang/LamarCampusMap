// On a phone a picture is kept once, on the graphics chip. Every painted sign, every patch of paving and the two pictures of the ground
// used to stay in the memory of the page as well, about 250 MB that nobody looked at again. Here a picture goes over to the chip soon
// after it is painted, not all of them together in the first frame, and its canvas is emptied. A computer keeps everything as it was.
const due = [], wait = ms => new Promise(r => setTimeout(r, ms)); let R = null, on = false;
// the two marks that are painted onto signs: a sign that has to wait for its mark would be painted twice, so on a phone they come first
export const marks = {};
export async function start(renderer, low) {
  R = renderer; on = low; if (!low) return; const mark = n => new Promise(ok => { const i = new Image(); i.onload = () => { marks[n] = i; ok(); }; i.onerror = ok; i.src = `img/walk/${n}.webp`; });
  const F = document.fonts, face = f => F?.load(f).catch(() => {}); await Promise.race([Promise.all([mark('lamar'), mark('cardinal'), face('700 20px "Big Shoulders Display"'), face('800 20px "Big Shoulders Display"'), face('700 20px "Atkinson Hyperlegible"')]), wait(5000)]);
}
// This picture is finished: nothing will be painted on it or read from it again. The last few wait, as their maker may still be setting them up
export function once(t) { if (on) { due.push(t); while (due.length > 4) over(due.shift()); } return t; }
export function rest() { while (due.length) over(due.shift()); }
export function over(t) { const c = t.image; if (!on || !c?.width) return; if (c.getContext) { R.initTexture(t); c.width = c.height = 0; } else if (c.close) { R.initTexture(t); c.close(); } }
