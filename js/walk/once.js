// On a phone a picture is kept once, on the graphics chip. Every painted sign, every patch of paving and the two pictures of the ground
// used to stay in the memory of the page as well, about 250 MB that nobody looked at again. Here a picture goes over to the chip soon
// after it is painted, not all of them together in the first frame, and its canvas is emptied. A computer keeps everything as it was.
const due = [], wait = ms => new Promise(r => setTimeout(r, ms)); let R = null, on = false, tiny = false;
// the two marks that are painted onto signs: a sign that has to wait for its mark would be painted twice, so on a phone they come first
export const marks = {};
export async function start(renderer, low, frail) {
  R = renderer; on = low; tiny = frail; if (!low) return; const mark = n => new Promise(ok => { const i = new Image(); i.onload = () => { marks[n] = i; ok(); }; i.onerror = ok; i.src = `img/walk/${n}.webp`; });
  const F = document.fonts, face = f => F?.load(f).catch(() => {}); await Promise.race([Promise.all([mark('lamar'), mark('cardinal'), face('700 20px "Big Shoulders Display"'), face('800 20px "Big Shoulders Display"'), face('700 20px "Atkinson Hyperlegible"')]), wait(5000)]);
}
// This picture is finished: nothing will be painted on it or read from it again. The last few wait, as their maker may still be setting them up
export function once(t) { if (on) { due.push(t); while (due.length > 4) go(due.shift()); } return t; }
export function rest() { while (due.length) go(due.shift()); }
// after a crash signs, names and paving are half as wide and half as high
function go(t) { const c = t.image; if (tiny && c.getContext && Math.max(c.width, c.height) > 256) { const h = t.image = document.createElement('canvas'); h.width = c.width >> 1; h.height = Math.max(1, c.height >> 1); const g = h.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, h.width, h.height); c.width = c.height = 0; } over(t); }
export function over(t) { const c = t.image; if (!on || !c?.width) return; if (c.getContext) { R.initTexture(t); c.width = c.height = 0; } else if (c.close) { R.initTexture(t); c.close(); } }
// The same for shapes that never change: the page's own copy goes as soon as the chip has one. What is still read later keeps it:
// walls, where doors are looked for, and whatever is marked with read
export function thin(root, ...not) {
  if (!on) return; const no = new Set(not.map(o => o?.geometry || o)), keep = new Set([...no].flatMap(g => [g?.attributes?.position, g?.index]));      // the walls are drawn in pieces that share their points: without them, a building whose rooms arrive late would not find its own front
  root.traverse(o => {
    const g = o.geometry; if (!(o.isMesh || o.isLine || o.isPoints) || o.isSkinnedMesh || !g || no.has(g)) return; if (!g.boundingSphere) g.computeBoundingSphere();
    for (const a of [...Object.values(g.attributes), g.index]) if (a && !a.read && !keep.has(a) && !a.isInterleavedBufferAttribute && !a.isInstancedBufferAttribute && a.usage === 35044 && !a.version) a.onUpload(drop);
  });
}
function drop() { this.array = new this.array.constructor(0); }
