// Makes img/walk/people.webp: every person of the roster from the hips up, 16 to a row, in the order of people.json.
// Run it again when people.json changes. In the console of walk.html?debug on the local server:
//   (await import('/tools/portraits.js')).portraits().then(b => open(URL.createObjectURL(b)))   and save the picture
import * as THREE from 'three';
import { Person, everyone } from '/js/walk/people.js';

export async function portraits(w = 160, h = 200) {
  const R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); R.setSize(w * 2, h * 2, false); R.setClearColor(0, 0);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(17, w / h, .1, 20), key = new THREE.DirectionalLight('#fff4e6', 2.6), rim = new THREE.DirectionalLight('#dfe9ff', 1.3);
  key.position.set(-1.4, 2.2, 3); rim.position.set(2.5, 1.5, -1.5); scene.add(new THREE.HemisphereLight('#ffffff', '#8d847a', 1.9), key, rim, key.target, rim.target);
  const L = everyone(), COLS = 16, C = document.createElement('canvas'); C.width = w * COLS; C.height = h * Math.ceil(L.length / COLS); const c = C.getContext('2d'); c.imageSmoothingQuality = 'high';
  for (let i = 0; i < L.length; i++) {
    const p = await Person.make(L[i], scene); p.t = 1; p.yaw = .16; p.pos.set(0, 0, 0); for (let k = 0; k < 30; k++) p.update(1 / 30); p.root.updateMatrixWorld(true);
    const top = p.a.skull.max.y + .07, low = p.a.hip + .06, mid = (top + low) / 2; cam.position.set(0, mid, (top - low) / 2 / Math.tan(cam.fov * Math.PI / 360) + .1); cam.lookAt(0, mid, 0); R.render(scene, cam); c.drawImage(R.domElement, i % COLS * w, (i / COLS | 0) * h, w, h); p.dispose();
  }
  R.dispose(); return new Promise(r => C.toBlob(r, 'image/webp', .86));
}
