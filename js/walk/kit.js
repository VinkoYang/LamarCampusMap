// A small box of shapes for street furniture and vehicles, merged into one coloured mesh.
import * as THREE from 'three';
const c0 = new THREE.Color(), M = new THREE.Matrix4(), N = new THREE.Matrix3(), UP = new THREE.Vector3(0, 1, 0);
export class Kit {
  constructor() { this.p = []; this.n = []; this.c = []; this.g = []; this.i = []; }
  add(geo, m, color, glow = 0) {
    const k = this.p.length / 3, P = geo.attributes.position, Q = geo.attributes.normal, v = new THREE.Vector3(); c0.set(color); N.getNormalMatrix(m);
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.fromBufferAttribute(Q, i).applyMatrix3(N).normalize(); this.n.push(v.x, v.y, v.z); this.c.push(c0.r, c0.g, c0.b); this.g.push(glow); }
    if (geo.index) for (const i of geo.index.array) this.i.push(k + i); else for (let i = 0; i < P.count; i++) this.i.push(k + i); geo.dispose(); return this;
  }
  box(x, y, z, w, h, d, color, glow, ry = 0) { return this.add(new THREE.BoxGeometry(w, h, d), new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), color, glow); }
  cyl(x, y, z, r0, r1, h, color, glow, seg = 10) { return this.add(new THREE.CylinderGeometry(r1, r0, h, seg), new THREE.Matrix4().makeTranslation(x, y + h / 2, z), color, glow); }
  ball(x, y, z, r, color, glow, sy = 1, sz = 1) { return this.add(new THREE.SphereGeometry(r, 10, 7), new THREE.Matrix4().makeScale(1, sy, sz).setPosition(x, y, z), color, glow); }
  tube(a, b, r, color, seg = 6) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), l = d.length(); return this.add(new THREE.CylinderGeometry(r, r, l, seg), new THREE.Matrix4().compose(A.add(B).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), new THREE.Vector3(1, 1, 1)), color); }
  ring(x, y, z, R, r, color) { return this.add(new THREE.TorusGeometry(R, r, 6, 26), new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(x, y, z), color); }
  // once only: the numbers go as soon as the shape stands, as the campus keeps many a kit and they took 110 MB
  geometry() { if (!this.p) throw new Error('This kit has given its shape already: clone that'); const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', this.p, 3], ['normal', this.n, 3], ['color', this.c, 3], ['glow', this.g, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setIndex(this.i); this.p = this.n = this.c = this.g = this.i = null; return g; }
}
export function kitMaterial(world, x = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, ...x }); m.userData.kit = JSON.stringify(x);
  m.onBeforeCompile = s => { s.uniforms.uNight = world.u.night; s.uniforms.uSnow = world.u.snow;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float glow; varying float vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG = glow;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vG; uniform float uNight, uSnow;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * vG * (.08 + 3.2 * uNight * mix(1., .3, smoothstep(60., 320., length(vViewPosition)))); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.84, .87, .92), uSnow * smoothstep(.6, .9, (vec4(normal, 0.) * viewMatrix).y));'); };
  return m;
}
