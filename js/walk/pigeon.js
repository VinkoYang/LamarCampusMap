// Pigeons at true size: one skin from tail to throat, folded wings with two dark bars, orange eyes, red legs with toes.
// The head bobs and the feet step as they walk, the neck goes down to peck, the legs fold back in flight.
import * as THREE from 'three';

const BODY = 0, HEAD = 1, LEFT = 2, RIGHT = 3, OPEN = 4, SHUT = 5, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();

function geometry() {
  const p = [], n = [], c = [], part = [], w = [], I = [], col = h => { C.set(h); return [C.r, C.g, C.b]; };
  const add = (g, m, color, k, weight = 0) => { g.applyMatrix4(m); const a = p.length / 3, q = g.attributes.position, r = g.attributes.normal; for (let i = 0; i < q.count; i++) { const v = [q.getX(i), q.getY(i), q.getZ(i)]; p.push(...v); n.push(r.getX(i), r.getY(i), r.getZ(i)); c.push(...col(typeof color === 'function' ? color(...v) : color)); part.push(k); w.push(typeof weight === 'function' ? weight(...v) : weight); } for (const i of g.index.array) I.push(a + i); };
  const ball = (x, y, z, a, b, d, color, k, wt, sx = 10, sy = 8, rx = 0, ry = 0) => add(new THREE.SphereGeometry(1, sx, sy), new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, 0)).multiply(new THREE.Matrix4().makeScale(a, b, d)).setPosition(x, y, z), color, k, wt);
  const tube = (a, b, r, color, k) => { const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), l = D.length(); add(new THREE.CylinderGeometry(r * .85, r, l, 6), new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.normalize())).setPosition(A.x + D.x * l / 2, A.y + D.y * l / 2, A.z + D.z * l / 2), color, k); };
  // the skin: rings across a line from the tail over the back to the throat
  const G = '#aeb4bc', D = '#6f7884', L = [[-.108, .116, .012, .008, G, 0], [-.095, .118, .024, .017, G, 0], [-.07, .124, .038, .031, G, 0], [-.035, .131, .050, .044, G, 0], [.005, .139, .055, .051, '#a2a9b3', 0], [.038, .149, .051, .050, '#8f8fa0', 0], [.062, .165, .042, .044, '#7d6c8e', .05], [.077, .184, .031, .034, '#5f8272', .3], [.086, .203, .0235, .026, '#4d7a6c', .65], [.093, .220, .020, .022, D, .92], [.100, .233, .017, .018, D, 1]], N = 14, a0 = 0;
  for (let i = 0; i < L.length; i++) { const u = L[Math.max(0, i - 1)], v = L[Math.min(L.length - 1, i + 1)], l = Math.hypot(v[0] - u[0], v[1] - u[1]), tz = (v[0] - u[0]) / l, ty = (v[1] - u[1]) / l, [z, y, rx, ry, h, wt] = L[i]; for (let j = 0; j <= N; j++) { const a = j / N * 6.2832, x = Math.sin(a), k = Math.cos(a), f = k < -.2 && i < 5 ? '#c3c8cd' : h; p.push(x * rx, y + k * ry * tz, z - k * ry * ty); const q = new THREE.Vector3(x / rx, k * tz / ry, -k * ty / ry).normalize(); n.push(q.x, q.y, q.z); c.push(...col(f)); part.push(wt > .02 ? HEAD : BODY); w.push(wt); } }
  for (let i = 0; i + 1 < L.length; i++) for (let j = 0; j < N; j++) { const a = a0 + i * (N + 1) + j, b = a + N + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
  ball(0, .237, .105, .0205, .0205, .0245, D, HEAD, 1, 14, 10); ball(0, .2405, .1285, .0052, .004, .006, '#f2efe9', HEAD, 1, 8, 6);
  add(new THREE.ConeGeometry(.0052, .024, 7), new THREE.Matrix4().makeRotationX(Math.PI / 2 + .22).setPosition(0, .2335, .139), '#3b3638', HEAD, 1);
  for (const s of [1, -1]) { ball(s * .0178, .2415, .1125, .0036, .0046, .0046, '#e8792b', HEAD, 1, 8, 6); ball(s * .0203, .2415, .113, .0018, .0024, .0024, '#0a0a0a', HEAD, 1, 6, 5); }
  // tail with a dark end
  { const g = new THREE.BoxGeometry(1, .007, .115, 4, 1, 8), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const t = .5 - q.getZ(i) / .115, x = q.getX(i); q.setX(i, x * (.036 + .026 * t)); q.setY(i, q.getY(i) - Math.abs(x) * .012); } g.computeVertexNormals(); add(g, new THREE.Matrix4().makeRotationX(-.17).setPosition(0, .108, -.142), (x, y, z) => z < -.168 && z > -.192 ? '#4a5058' : '#a4abb4', BODY); }
  // folded wings: pale grey, two bars, dark tips that meet over the tail
  for (const s of [1, -1]) { ball(s * .041, .141, -.028, .017, .036, .088, (x, y, z) => { const q = z + (y - .14) * .7; return (q < -.040 && q > -.054) || (q < -.066 && q > -.084) ? '#3b4048' : q < -.10 ? '#565d67' : '#bcc2c9'; }, SHUT, 0, 30, 18, -.12, s * .16); ball(s * .020, .123, -.128, .008, .012, .052, '#4a5059', SHUT, 0, 8, 8, -.12, s * .2); }
  // open wings: flat, broad at the shoulder, pointed; weight = distance from the body
  for (const s of [1, -1]) { const a = p.length / 3, W = [[0, .062, -.050], [.07, .070, -.062], [.15, .066, -.064], [.23, .030, -.060], [.30, -.022, -.058], [.33, -.050, -.058]]; W.forEach(([x, f, b], i) => { for (const [z, h] of [[f, '#bcc2c9'], [f * .4 + b * .6, i > 3 ? '#565d67' : '#b2b8c0'], [b, i > 2 ? '#474d56' : '#5d646e']]) { p.push(s * (.034 + x), .148, z); n.push(0, 1, 0); c.push(...col(h)); part.push(OPEN); w.push(x); } }); for (let i = 0; i + 1 < W.length; i++) for (let j = 0; j < 2; j++) { const k = a + i * 3 + j; I.push(k, k + 1, k + 3, k + 1, k + 4, k + 3); } }
  // legs: feathered thigh, red shank, three toes ahead and one behind
  for (const s of [1, -1]) { const k = s > 0 ? LEFT : RIGHT, r = '#b8473d', x = s * .021; ball(x, .092, -.004, .0135, .022, .017, '#a7adb5', k, 0, 9, 7); tube([x, .080, -.008], [x, .044, -.014], .0036, r, k); tube([x, .046, -.014], [x, .005, 0], .0029, r, k); ball(x, .005, 0, .0048, .004, .0048, r, k, 0, 7, 5); for (const [a, l] of [[-.5, .027], [0, .032], [.5, .027], [Math.PI, .017]]) { const e = [x + Math.sin(a) * l, .0025, Math.cos(a) * l]; tube([x, .005, 0], e, .0030, r, k); ball(...e, .0018, .0016, .0036, '#3a2c2a', k, 0, 5, 4); } }
  const g = new THREE.BufferGeometry(); for (const [name, a, s] of [['position', p, 3], ['normal', n, 3], ['color', c, 3], ['part', part, 1], ['wt', w, 1]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, s)); g.setIndex(I); return g;
}

export class Pigeons {
  constructor(world, group, max) {
    this.max = max; this.n = 0; const g = geometry(); this.pose = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); g.setAttribute('pose', this.pose);
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), head = `#include <common>
attribute float part, wt; attribute vec4 pose; uniform float uT;
vec3 spin(vec3 v, vec3 o, float a) { v -= o; float c = cos(a), s = sin(a); return vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c) + o; }`, move = `vec3 transformed = position; float fly = pose.x, air = step(.3, fly), t = uT * 13. + pose.y;
if (part > .5 && part < 1.5) { transformed = spin(transformed, vec3(0., .165, .06), wt * pose.w * 1.5); float q = fract(t / 3.1416); transformed.z += wt * pose.z * (q < .3 ? q / .3 : 1. - (q - .3) / .7) * .022; }
if (part > 1.5 && part < 3.5) { float a = sin(t + (part > 2.5 ? 3.1416 : 0.)) * .5 * pose.z; transformed = spin(transformed, vec3(0., .092, -.004), a * (1. - air) + air * 1.35); transformed.y += max(0., cos(t + (part > 2.5 ? 3.1416 : 0.))) * .012 * pose.z * (1. - air); }
else transformed = spin(transformed, vec3(0., .092, 0.), pose.w * .55 * (1. - air));
if (part > 4.5) transformed = mix(transformed, vec3(0., .135, -.03), air);
else if (part > 3.5) { float a = sin(uT * 19. + pose.y) * .85 + .15, s = sign(position.x); transformed = mix(vec3(0., .135, -.03), vec3(s * (.034 + wt * cos(a)), .148 + wt * sin(a), position.z), air); }`;
    const patch = s => { s.uniforms.uT = world.u.time; s.vertexShader = s.vertexShader.replace('#include <common>', head).replace('#include <begin_vertex>', move); }; m.onBeforeCompile = patch;
    const o = this.mesh = new THREE.InstancedMesh(g, m, max); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); o.customDepthMaterial.onBeforeCompile = patch; o.setColorAt(0, C.set('#fff')); o.count = 0; group.add(o);
  }
  put(b, down) {
    if (this.n >= this.max) return; const i = this.n++; if (b.coat === undefined) { const r = Math.random(); b.coat = r < .62 ? [.95, .97, 1] : r < .8 ? [.52, .54, .6] : r < .92 ? [.86, .62, .5] : [1.35, 1.33, 1.3]; b.size = 1 + Math.random() * .14; }
    b.nod = (b.nod || 0) + ((down && b.peck ? .55 + .45 * Math.sin(performance.now() * .009 + b.ph) : 0) - (b.nod || 0)) * .25;
    M.compose(P.set(b.x, b.y, b.z), Q.setFromEuler(E.set(0, b.yaw, 0)), S.setScalar(b.size)); this.mesh.setMatrixAt(i, M); this.mesh.setColorAt(i, C.setRGB(...b.coat)); this.pose.setXYZW(i, b.f, b.ph, down ? b.go || 0 : 0, b.nod);
  }
  done() { const o = this.mesh; o.count = this.n; this.n = 0; o.instanceMatrix.needsUpdate = true; this.pose.needsUpdate = true; if (o.count) o.instanceColor.needsUpdate = true; }
}
