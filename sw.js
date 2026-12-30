// Offline support: app shell + campus data are cached on install; map tiles,
// fonts and libraries are cached as they are used (stale-while-revalidate).
const VERSION = 'less-grey-1-2026-12-29';
const SHELL = [
  './', 'index.html', 'css/app.css', 'manifest.webmanifest',
  'js/app.js', 'js/geo.js', 'js/graph.js', 'js/nav.js', 'js/ar.js', 'js/edit.js', 'js/pano.js', 'js/indoor.js',
  'walk.html', 'css/walk.css', 'css/ui.css', 'js/walk/icons.js', 'js/walk/startlist.js', 'js/walk/main.js', 'js/walk/mendways.js', 'js/walk/load.js', 'js/walk/lesson.js', 'js/walk/feet.js', 'js/walk/window.js', 'js/walk/still.js', 'img/walk/poster.webp', 'img/walk/lu.webp', 'img/walk/thumbs.webp', 'js/walk/headwear.js', 'js/walk/life.js', 'js/walk/world.js', 'js/walk/weather.js', 'js/walk/tone.js', 'js/walk/skypanel.js', 'js/walk/skybase.js', 'js/walk/surface.js', 'js/walk/lighter.js', 'js/walk/tracks.js', 'js/walk/check.js', 'js/walk/warm.js', 'js/walk/whoswho.js', 'img/walk/people.webp', 'js/walk/buildings.js', 'js/walk/covered.js', 'js/walk/solid.js', 'js/walk/vehicles.js', 'js/walk/nature.js', 'js/walk/fixtures.js', 'js/walk/looks.js', 'js/walk/streets.js', 'js/walk/people.js', 'js/walk/props.js', 'js/walk/crowd.js', 'js/walk/traffic.js', 'js/walk/kit.js', 'js/walk/specs.js', 'js/walk/plant.js', 'js/walk/cherry.js', 'js/walk/setzer.js', 'js/walk/pigeon.js', 'js/walk/inside.js', 'js/walk/stairs.js', 'js/walk/plan.js', 'js/walk/planmap.js', 'js/walk/interiors/science-technology-building.js', 'js/walk/interiors/mary-john-gray-library.js', 'data/walk/science-technology-building.json', 'js/walk/interiors/plummer.js', 'js/walk/interiors/plummer-outside.js', 'js/walk/interiors/montagne-center.js', 'js/walk/interiors/montagne-outside.js', 'js/walk/interiors/montagne-hoops.js', 'data/walk/plummer.json', 'data/walk/montagne-center.json', 'data/walk/mary-john-gray-library.json', 'js/walk/interiors/dade-phelan-building.js', 'data/walk/dade-phelan-building.json', 'js/walk/crossings.js', 'js/walk/carlights.js', 'js/walk/shelters.js', 'js/walk/active.js', 'js/walk/moves.js', 'js/walk/mymoves.js', 'js/walk/indoorway.js', 'js/walk/joinin.js', 'js/walk/scenes.js', 'js/walk/studies.js', 'js/walk/versions.js', 'js/walk/interiors.js', 'data/walk/cherry.json', 'js/walk/sound.js', 'js/walk/post.js', 'js/walk/chat.js', 'js/walk/bikes.js', 'js/walk/trees.js', 'js/walk/squirrel.js', 'js/walk/i18n.js', 'js/walk/bridges.js', 'js/walk/planes.js', 'js/walk/fields.js', 'js/walk/campus.js', 'js/walk/halls.js', 'js/walk/rooms.js', 'js/walk/gladys.js', 'js/walk/guide.js', 'js/walk/quests.js', 'js/walk/game.js', 'js/walk/outfit.js', 'js/walk/hear.js', 'img/walk/lamar.webp', 'js/walk/atrium.js', 'js/walk/art.js', 'js/walk/west.js', 'js/walk/south.js', 'js/walk/yard.js', 'js/walk/parking.js', 'js/walk/orbs.js', 'js/walk/ownmat.js', 'js/walk/inview.js', 'js/walk/inlens.js', 'js/walk/stillshade.js', 'js/walk/tiled.js', 'js/walk/joined.js', 'data/walk/panos.json', 'js/walk/credits.js', 'docs/credits/files.json', 'js/walk/loadsize.js', 'js/walk/once.js', 'js/walk/fingers.js', 'js/walk/flight.js', 'js/walk/pinch.js', 'js/walk/stalls.js', 'data/walk/plans/cherry-engineering.json', 'data/walk/plans/dade-phelan-building.json', 'data/walk/plans/mary-john-gray-library.json', 'data/walk/plans/montagne-center.json', 'data/walk/plans/plummer.json', 'data/walk/plans/post.json', 'data/walk/plans/press.json', 'data/walk/plans/saloon.json', 'data/walk/plans/science-technology-building.json', 'data/walk/plans/setzer.json', 'data/walk/plans/store.json', 'js/walk/treads.js', 'js/walk/soles.js', 'js/walk/footing.js', 'js/walk/footshade.js', 'js/walk/floors.js',
  'data/buildings.geojson', 'data/pois.geojson', 'data/graph.json', 'data/campus.geojson',
  'data/paths.geojson', 'data/content.json', 'data/directory.json', 'data/parking.json', 'data/panos.json', 'data/indoor/index.json', 'icons/icon-192.png',
];
const RUNTIME = 'runtime-' + VERSION;
const MAX_RUNTIME = 1500;

self.addEventListener('install', e => {
  // the credits pages are listed in docs/credits/files.json; one that is missing is left out
  const credits = c => fetch('docs/credits/files.json').then(r => r.json())
    .then(L => Promise.all(L.map(n => c.add(`docs/credits/${n}.md`).catch(() => {})))).catch(() => {});
  e.waitUntil(caches.open('shell-' + VERSION).then(c => c.addAll(SHELL).then(() => credits(c))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(k => !k.endsWith(VERSION)).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    // own files: network first (so updates show up), cache as fallback
    // revalidate with the server every time (GitHub Pages sends max-age=600)
    // (a navigation Request cannot be re-wrapped with options, so fetch its URL)
    const fresh = req.mode === 'navigate' ? fetch(req.url, { cache: 'no-cache' })
                                          : fetch(req, { cache: 'no-cache' });
    e.respondWith(fresh.then(res => {
      // the 8000 x 4000 photos are several MB each and only sharpen one that is kept already
      if (url.pathname.includes('/data/panos/hd/')) return res;
      const copy = res.clone();
      caches.open('shell-' + VERSION).then(c => c.put(req, copy));
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true })));
    return;
  }
  if (/tiles\.openfreemap\.org|fonts\.(googleapis|gstatic)\.com|unpkg\.com/.test(url.host)) {
    e.respondWith(caches.open(RUNTIME).then(async c => {
      const hit = await c.match(req);
      const net = fetch(req).then(res => {
        if (res.ok || res.type === 'opaque') { c.put(req, res.clone()); trim(c); }
        return res;
      }).catch(() => hit);
      return hit || net;
    }));
  }
});

let trimming = false;
async function trim(c) {
  if (trimming) return;
  trimming = true;
  const keys = await c.keys();
  for (let i = 0; i < keys.length - MAX_RUNTIME; i++) await c.delete(keys[i]);
  trimming = false;
}
