// Path editor (open the app with ?edit=1).
// Trace missing walkways over satellite imagery, then export GeoJSON and run
//   python tools/build_data.py <osm_raw.json> <exported.geojson> ...
// Drafts are kept in this browser's localStorage until exported/cleared.
const KEY = 'lu-edit-lines-v1';
const SNAP_PX = 14;
const TYPES = {
  footway: { label: 'Walkway', props: { highway: 'footway' } },
  crossing: { label: 'Street crossing', props: { highway: 'footway', footway: 'crossing' } },
  steps: { label: 'Stairs', props: { highway: 'steps' } },
};

export function startEditor({ map, toast }) {
  document.body.dataset.mode = 'edit';
  let lines = load();          // [{id, type, coords:[[lng,lat],...]}]
  let draft = null;            // {type, coords}
  let selected = null;
  let type = 'footway';
  let satellite = true;

  // ── layers ────────────────────────────────────────────────────────────
  map.addSource('sat', {
    type: 'raster', tileSize: 256, maxzoom: 19,
    tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
    attribution: 'Imagery © Esri, Maxar, Earthstar Geographics',
  });
  map.addLayer({ id: 'sat', type: 'raster', source: 'sat' }, 'campus-fill');
  map.setPaintProperty('bldg-3d', 'fill-extrusion-opacity', 0.35);
  map.easeTo({ pitch: 0, bearing: 0, zoom: Math.max(map.getZoom(), 17.5), duration: 600 });
  map.addLayer({ id: 'edit-roads', type: 'line', source: 'paths', filter: ['==', ['get', 'kind'], 'road'],
    paint: { 'line-color': '#FFD54A', 'line-width': 1.6, 'line-opacity': 0.8 } }, 'bldg-3d');
  map.setPaintProperty('walk', 'line-color', '#FFFFFF');
  map.setPaintProperty('walk', 'line-opacity', 0.95);
  map.addSource('edit', { type: 'geojson', data: fc() });
  map.addSource('edit-draft', { type: 'geojson', data: fc() });
  map.addLayer({ id: 'edit-lines', type: 'line', source: 'edit', layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': ['case', ['==', ['get', 'sel'], 1], '#FF3D00', ['==', ['get', 'type'], 'steps'], '#FFB300', '#00E5FF'],
      'line-width': ['case', ['==', ['get', 'sel'], 1], 6, 4] } });
  map.addLayer({ id: 'edit-draft', type: 'line', source: 'edit-draft', filter: ['==', ['geometry-type'], 'LineString'],
    paint: { 'line-color': '#00E5FF', 'line-width': 4, 'line-dasharray': [1.5, 1] } });
  map.addLayer({ id: 'edit-pts', type: 'circle', source: 'edit-draft', filter: ['==', ['geometry-type'], 'Point'],
    paint: { 'circle-radius': 5, 'circle-color': '#fff', 'circle-stroke-color': '#00B8D4', 'circle-stroke-width': 2.5 } });

  // ── panel ─────────────────────────────────────────────────────────────
  const panel = document.createElement('section');
  panel.id = 'editor';
  panel.innerHTML = `
    <div class="ed-head"><b>Path editor</b><span id="ed-count"></span></div>
    <p class="ed-help" id="ed-help"></p>
    <div class="ed-row" id="ed-types">${Object.entries(TYPES).map(([k, v]) => `<button data-type="${k}">${v.label}</button>`).join('')}</div>
    <div class="ed-row">
      <button class="pri" data-a="new">New line</button>
      <button data-a="finish">Finish</button>
      <button data-a="undo">Undo point</button>
    </div>
    <div class="ed-row">
      <button data-a="delete">Delete selected</button>
      <button data-a="sat">Satellite</button>
      <button data-a="export">Export</button>
      <label class="ed-file">Import<input type="file" accept=".geojson,.json" hidden></label>
    </div>
    <div class="ed-row"><button data-a="clear" class="warn">Clear all drafts</button><a href="./" class="ed-exit">Exit editor</a></div>`;
  document.body.appendChild(panel);

  const help = () => {
    panel.querySelector('#ed-help').textContent = draft
      ? 'Tap the map to add points. Points snap to nearby paths (white) and roads (yellow). Finish when done.'
      : 'Choose a type, then New line. Tap a drawn line to select it.';
    panel.querySelector('#ed-count').textContent = `${lines.length} line${lines.length === 1 ? '' : 's'}`;
    panel.querySelectorAll('#ed-types button').forEach(b => b.classList.toggle('on', b.dataset.type === type));
    panel.querySelector('[data-a=sat]').classList.toggle('on', satellite);
  };

  function render() {
    map.getSource('edit').setData(fc(lines.map(l => ({
      type: 'Feature', properties: { id: l.id, type: l.type, sel: l.id === selected ? 1 : 0 },
      geometry: { type: 'LineString', coordinates: l.coords } }))));
    const feats = [];
    if (draft) {
      if (draft.coords.length > 1) feats.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: draft.coords } });
      draft.coords.forEach(c => feats.push({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: c } }));
    }
    map.getSource('edit-draft').setData(fc(feats));
    help();
  }

  // snap to vertices of mapped paths, roads and drafts
  function snap(lngLat) {
    const p = map.project(lngLat);
    let best = null, bd = SNAP_PX;
    const consider = c => {
      const q = map.project(c);
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d < bd) { bd = d; best = c; }
    };
    const box = [[p.x - SNAP_PX, p.y - SNAP_PX], [p.x + SNAP_PX, p.y + SNAP_PX]];
    for (const f of map.queryRenderedFeatures(box, { layers: ['walk', 'edit-roads', 'edit-lines'] })) {
      const g = f.geometry;
      const parts = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
      parts.forEach(part => part.forEach(consider));
    }
    for (const l of lines) l.coords.forEach(consider);
    if (draft) draft.coords.slice(0, -1).forEach(consider);
    return best || [+lngLat.lng.toFixed(7), +lngLat.lat.toFixed(7)];
  }

  map.on('click', e => {
    if (draft) {
      draft.coords.push(snap(e.lngLat));
      render();
      return;
    }
    const hit = map.queryRenderedFeatures([[e.point.x - 8, e.point.y - 8], [e.point.x + 8, e.point.y + 8]], { layers: ['edit-lines'] })[0];
    selected = hit ? hit.properties.id : null;
    render();
  });
  map.on('dblclick', e => { if (draft) { e.preventDefault(); finish(); } });

  function finish() {
    if (draft && draft.coords.length >= 2) {
      lines.push({ id: `L${Date.now().toString(36)}`, type: draft.type, coords: draft.coords });
      save();
      toast('Line saved');
    }
    draft = null;
    render();
  }

  panel.addEventListener('click', e => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.type) { type = t.dataset.type; if (draft) draft.type = type; help(); return; }
    switch (t.dataset.a) {
      case 'new': finish(); draft = { type, coords: [] }; selected = null; break;
      case 'finish': finish(); break;
      case 'undo': if (draft) draft.coords.pop(); break;
      case 'delete':
        if (selected && confirm('Delete the selected line?')) { lines = lines.filter(l => l.id !== selected); selected = null; save(); }
        break;
      case 'sat': satellite = !satellite; map.setLayoutProperty('sat', 'visibility', satellite ? 'visible' : 'none'); break;
      case 'export': exportFile(); break;
      case 'clear':
        if (lines.length && confirm(`Delete all ${lines.length} draft lines from this browser? Export first if you need them.`)) { lines = []; save(); }
        break;
    }
    render();
  });

  panel.querySelector('input[type=file]').addEventListener('change', async e => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const g = JSON.parse(await file.text());
      let n = 0;
      for (const f of g.features || []) {
        if (f.geometry?.type !== 'LineString' || f.properties?.['@id']) continue;   // OSM ways are already in the data
        const p = f.properties || {};
        const t = p.highway === 'steps' ? 'steps' : p.footway === 'crossing' ? 'crossing' : 'footway';
        lines.push({ id: `L${Date.now().toString(36)}${n}`, type: t, coords: f.geometry.coordinates.map(c => [c[0], c[1]]) });
        n++;
      }
      save(); render();
      toast(`Imported ${n} lines`);
    } catch { toast('Could not read that file'); }
    e.target.value = '';
  });

  function exportFile() {
    if (draft) finish();
    const out = fc(lines.map(l => ({
      type: 'Feature', properties: { ...TYPES[l.type].props, source: 'hand-drawn', drawn: new Date().toISOString().slice(0, 10) },
      geometry: { type: 'LineString', coordinates: l.coords } })));
    const blob = new Blob([JSON.stringify(out, null, 1)], { type: 'application/geo+json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `added_paths_${new Date().toISOString().slice(0, 10)}.geojson`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  function save() { localStorage.setItem(KEY, JSON.stringify(lines)); }
  render();
  toast('Path editor: drafts stay in this browser until exported');
}

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; }
}
function fc(features = []) { return { type: 'FeatureCollection', features }; }
