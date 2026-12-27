// Credits and sources. Loaded only when the page is opened.
// The text lives in docs/credits/*.md; the list of files to read is docs/credits/files.json,
// the one place a new file is registered. A file that is missing is left out.
const DIR = new URL('../../docs/credits/', import.meta.url);
let box = null, back = null, loading = null;
const X = '<button class="cr-x" aria-label="Close credits">×</button>';

const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// inline: `code`, bare links
// long names may break after / . _ and nowhere else
const brk = s => s.replace(/([/._])(?=[^/._])/g, '$1<wbr>');
const short = u => { const t = u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''); return t.length > 44 ? t.split('/')[0] + '/…' : t; };
const inline = s => esc(s).split(/(`[^`]+`)/).map(p => p.startsWith('`') && p.endsWith('`') && p.length > 1 ? `<code>${brk(p.slice(1, -1))}</code>`
  : p.replace(/https?:\/\/[^\s<>"]+/g, u => { const m = /[.,;:)]+$/.exec(u), t = m ? u.slice(0, -m[0].length) : u; return `<a href="${t}" target="_blank" rel="noopener" title="${t}">${brk(short(t))}</a>${m ? m[0] : ''}`; })).join('');

// the small part of Markdown these files use: headings, paragraphs, quotes, lists, tables
function blocks(md) {
  const out = [], L = md.replace(/\r/g, '').split('\n');
  for (let i = 0; i < L.length;) {
    const l = L[i];
    if (!l.trim()) { i++; continue; }
    const h = /^(#{1,3})\s+(.*)/.exec(l);
    if (h) { out.push({ t: 'h', n: h[1].length, s: h[2] }); i++; continue; }
    const take = re => { const g = []; while (i < L.length && re.test(L[i])) g.push(L[i++]); return g; };
    if (l.startsWith('|')) {
      const g = take(/^\|/).map(r => r.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim()));
      out.push({ t: 'table', head: g[0], rows: g.slice(2) }); continue;
    }
    if (l.startsWith('>')) { out.push({ t: 'q', s: take(/^>/).map(r => r.replace(/^>\s?/, '')) }); continue; }
    if (/^- /.test(l)) { out.push({ t: 'ul', s: take(/^- /).map(r => r.slice(2)) }); continue; }
    out.push({ t: 'p', s: take(/^(?!\s*$|#|\||>|- )/).join(' ') });
  }
  return out;
}
const html = B => B.map(b => b.t === 'h' ? `<h${b.n + 2}>${inline(b.s)}</h${b.n + 2}>`
  : b.t === 'p' ? `<p>${inline(b.s)}</p>`
  : b.t === 'q' ? `<blockquote>${b.s.map(inline).join('<br>')}</blockquote>`
  : b.t === 'ul' ? `<ul>${b.s.map(x => `<li>${inline(x)}</li>`).join('')}</ul>`
  : `<div class="cr-t"><table class="c${b.head.length}"><thead><tr>${b.head.map(c => `<th scope="col">${inline(c)}</th>`).join('')}</tr></thead><tbody>${b.rows.map(r => `<tr>${r.map((c, k) => `<td data-h="${esc(b.head[k] || '')}"><span>${inline(c)}</span></td>`).join('')}</tr>`).join('')}</tbody></table></div>`).join('');

async function read() {
  const get = n => fetch(new URL(n, DIR)).then(r => r.ok ? r.text() : null).catch(() => null);
  const list = JSON.parse(await get('files.json') || '[]');
  return (await Promise.all(list.map(async id => { const md = await get(`${id}.md`); if (!md) return null; const B = blocks(md), t = B.findIndex(b => b.t === 'h' && b.n === 1), p = B.findIndex(b => b.t === 'p'); return { id, title: B[t]?.s || id, lead: B[p]?.s || '', rest: B.filter((_, k) => k !== t && k !== p), all: B.filter((_, k) => k !== t) }; }))).filter(Boolean);
}

function build(F) {
  const about = F.find(f => f.id === 'about'), cats = F.filter(f => f.id !== 'about');
  return `${X}
<header><p class="cr-k">Lamar campus in 3D</p><h2 id="cr-h">Credits and sources</h2>
<p class="cr-osm">Streets, paths and building outlines © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>, available under the Open Database License.</p></header>
${about ? `<section class="cr-about" aria-label="${esc(about.title)}"><p class="cr-lead">${inline(about.lead)}</p><div class="cr-cols">${about.rest.reduce((G, b) => { if (b.t === 'h' || !G.length) G.push([]); G.at(-1).push(b); return G; }, []).map(g => `<div>${html(g)}</div>`).join('')}</div></section>` : ''}
<section class="cr-short" aria-labelledby="cr-s"><h3 id="cr-s">In short</h3><ol>${cats.filter(f => f.id !== 'by-file').map(f => `<li><a href="#cr-${f.id}" data-open="${f.id}"><b>${inline(f.title)}</b></a><span>${inline(f.lead)}</span></li>`).join('')}</ol></section>
<section class="cr-all" aria-labelledby="cr-a"><h3 id="cr-a">Item by item</h3>${cats.map(f => `<details id="cr-${f.id}"><summary>${inline(f.title)}</summary>${html(f.all)}</details>`).join('')}</section>
<footer><p>The last column of each table gives the day its source was checked. Where a source could not be checked, the entry says "to be confirmed".</p></footer>`;
}

function css() {
  if (document.getElementById('credits-css')) return;
  const s = document.createElement('style'); s.id = 'credits-css';
  s.textContent = `
#credits[open] { visibility: visible !important; }
#credits { position: fixed; inset: 0; width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; background: transparent; color: var(--ink, #1B1716); font: 15px/1.5 var(--body, sans-serif); overflow: hidden; }
#credits::backdrop { background: rgba(27, 23, 22, .6); }
#credits .cr-in { position: relative; box-sizing: border-box; width: min(1040px, 100% - 24px); height: calc(100% - 24px); margin: 12px auto; overflow: auto; overscroll-behavior: contain; background: var(--paper, #FBF8F3); border-top: 14px solid var(--red, #C8102E); border-radius: 0 0 16px 16px; box-shadow: 0 10px 34px rgba(27, 23, 22, .3); padding: 26px clamp(18px, 4vw, 48px) 40px; animation: cr-up .22s cubic-bezier(.2, .8, .3, 1); }
@keyframes cr-up { from { opacity: 0; translate: 0 14px; } }
@media (prefers-reduced-motion: reduce) { #credits .cr-in { animation: none; } }
#credits * { box-sizing: border-box; }
#credits .cr-x { position: sticky; top: 0; float: right; margin: -10px -14px 0 8px; width: 44px; height: 44px; border: 0; border-radius: 50%; background: var(--paper, #FBF8F3); font: 400 30px/1 var(--body, sans-serif); color: inherit; cursor: pointer; z-index: 2; }
#credits .cr-x:hover { background: #EFE8DD; }
#credits .cr-x { box-shadow: 0 1px 6px rgba(27, 23, 22, .18); }
#credits :focus-visible { outline: 3px solid var(--ink, #1B1716); outline-offset: 2px; }
#credits a { color: var(--red-dk, #8E0B20); text-underline-offset: 2px; overflow-wrap: break-word; }
#credits code { font: 12.5px/1.4 ui-monospace, Consolas, monospace; background: #EFE8DD; padding: 0 3px; border-radius: 3px; overflow-wrap: break-word; }
#credits header { border-bottom: 2px solid var(--ink, #1B1716); padding-bottom: 14px; margin-bottom: 22px; }
#credits .cr-k { margin: 0; font: 700 13px/1 var(--body, sans-serif); letter-spacing: .14em; text-transform: uppercase; color: var(--red, #C8102E); }
#credits h2 { margin: 6px 0 10px; font: 800 clamp(40px, 7vw, 72px)/.92 var(--display, sans-serif); text-transform: uppercase; letter-spacing: -.01em; }
#credits .cr-osm { margin: 0; font-weight: 700; }
#credits h3 { margin: 0 0 12px; font: 800 26px/1 var(--display, sans-serif); text-transform: uppercase; }
#credits h4 { margin: 0 0 6px; font: 700 13px/1.2 var(--body, sans-serif); letter-spacing: .1em; text-transform: uppercase; color: var(--mute, #776C65); }
#credits .cr-lead { font-size: 19px; line-height: 1.4; max-width: 46em; margin: 0 0 18px; }
#credits .cr-cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 4px 28px; }
#credits .cr-cols h4 { grid-column: auto; }
#credits .cr-about ul, #credits details ul { margin: 0 0 16px; padding-left: 18px; }
#credits .cr-about li { margin-bottom: 4px; }
#credits .cr-short { margin: 30px 0 34px; }
#credits .cr-short ol { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 0 28px; counter-reset: cr; }
#credits .cr-short li { counter-increment: cr; display: grid; grid-template-columns: 34px 1fr; padding: 12px 0; border-top: 1px solid var(--line, #E7DFD4); }
#credits .cr-short li::before { content: counter(cr, decimal-leading-zero); grid-row: span 2; font: 800 22px/1 var(--display, sans-serif); color: var(--red, #C8102E); }
#credits .cr-short li a { color: inherit; text-decoration: none; font: 800 21px/1.1 var(--display, sans-serif); text-transform: uppercase; }
#credits .cr-short li a:hover { color: var(--red, #C8102E); }
#credits .cr-short li span { color: #3A3330; font-size: 14px; }
#credits details { border-top: 1px solid var(--ink, #1B1716); }
#credits details:last-child { border-bottom: 1px solid var(--ink, #1B1716); }
#credits summary { cursor: pointer; padding: 13px 0; font: 800 21px/1.1 var(--display, sans-serif); text-transform: uppercase; list-style: none; display: flex; justify-content: space-between; align-items: center; gap: 12px; }
#credits summary::-webkit-details-marker { display: none; }
#credits summary::after { content: '+'; font: 400 26px/1 var(--body, sans-serif); color: var(--red, #C8102E); }
#credits details[open] summary::after { content: '−'; }
#credits summary:hover { color: var(--red, #C8102E); }
#credits details > p, #credits details > blockquote { max-width: 52em; }
#credits blockquote { margin: 0 0 14px; padding: 8px 14px; border-left: 4px solid var(--red, #C8102E); background: #F3EDE4; font-weight: 700; }
#credits .cr-t { margin: 4px 0 18px; }
#credits table { width: 100%; border-collapse: collapse; font-size: 13px; line-height: 1.4; }
#credits th { text-align: left; font: 700 11.5px/1.2 var(--body, sans-serif); letter-spacing: .06em; text-transform: uppercase; color: var(--mute, #776C65); padding: 6px 8px; border-bottom: 2px solid var(--ink, #1B1716); vertical-align: bottom; }
#credits td { padding: 8px; border-bottom: 1px solid var(--line, #E7DFD4); vertical-align: top; overflow-wrap: break-word; }
#credits td:nth-child(8) { white-space: nowrap; }
#credits table.c8 { table-layout: fixed; }
#credits table.c8 th:nth-child(1) { width: 15%; } #credits table.c8 th:nth-child(2) { width: 11%; } #credits table.c8 th:nth-child(3) { width: 12.5%; } #credits table.c8 th:nth-child(4) { width: 15%; }
#credits table.c8 th:nth-child(5) { width: 14%; } #credits table.c8 th:nth-child(6) { width: 13%; } #credits table.c8 th:nth-child(7) { width: 12.5%; } #credits table.c8 th:nth-child(8) { width: 7em; }
#credits table.c3 th:nth-child(1) { width: 45%; }
#credits td:first-child { font-weight: 700; }
#credits footer { margin-top: 26px; color: var(--mute, #776C65); font-size: 13px; }
@media (max-width: 760px) {
  #credits .cr-in { width: 100%; height: 100%; margin: 0; border-radius: 0; padding: 18px 16px calc(28px + env(safe-area-inset-bottom, 0px)); }
  #credits .cr-x { margin: -8px -8px 0 8px; }
  #credits .cr-lead { font-size: 17px; }
  #credits .cr-short ol { grid-template-columns: 1fr; }
  #credits table, #credits tbody, #credits tr, #credits td { display: block; width: 100%; }
  #credits thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  #credits tr { padding: 10px 0; border-bottom: 1px solid var(--ink, #1B1716); }
  #credits td { display: grid; grid-template-columns: 104px minmax(0, 1fr); gap: 8px; padding: 3px 0; border: 0; }
  #credits td > span { min-width: 0; overflow-wrap: anywhere; }
  #credits td::before { content: attr(data-h); font: 700 11px/1.5 var(--body, sans-serif); letter-spacing: .06em; text-transform: uppercase; color: var(--mute, #776C65); }
  #credits td:first-child { font-size: 15px; }
}`;
  document.head.appendChild(s);
}

function shut() { box?.close(); }

export async function open(from) {
  back = from || null; css(); document.exitPointerLock?.();
  if (!box) {
    box = document.createElement('dialog'); box.id = 'credits'; box.setAttribute('aria-labelledby', 'cr-h');
    // the close button is there from the start: on a slow line the text may take a while, and a phone has no Esc key
    box.innerHTML = `<div class="cr-in">${X}<h2 id="cr-h">Credits and sources</h2><p role="status">Loading…</p></div>`;
    document.body.appendChild(box);
    // keys stay in here: the campus behind does not walk or open its menu
    box.addEventListener('keydown', e => e.stopPropagation());
    box.addEventListener('keyup', e => e.stopPropagation());
    box.addEventListener('click', e => {
      if (e.target === box) return shut();
      if (e.target.closest('.cr-x')) return shut();
      const a = e.target.closest('a[data-open]'); if (a) { e.preventDefault(); const d = box.querySelector(`#cr-${a.dataset.open}`); if (d) { d.open = true; d.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); d.querySelector('summary').focus({ preventScroll: true }); } }
    });
    box.addEventListener('close', () => { const t = back && back.isConnected && back.offsetParent ? back : document.getElementById('view'); t?.focus({ preventScroll: true }); });
  }
  if (!box.open) box.showModal();
  box.querySelector('.cr-x')?.focus({ preventScroll: true });
  if (box.dataset.ok) { box.firstElementChild.scrollTop = 0; return; }
  // one read at a time; if the page was closed meanwhile, the text is put in and waits for the next open
  if (!loading) loading = read().then(F => {
    loading = null;
    box.firstElementChild.innerHTML = F.length ? build(F) : `${X}<h2 id="cr-h">Credits and sources</h2><p>The credits could not be loaded. Check the connection and open them again.</p>`;
    if (F.length) box.dataset.ok = 1;
    box.firstElementChild.scrollTop = 0;
    if (box.open) box.querySelector('.cr-x')?.focus({ preventScroll: true });
  });
  await loading;
}
