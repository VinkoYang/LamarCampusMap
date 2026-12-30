// A soft dark patch under each shoe and a fainter, wider one under the body, so people stand on the ground instead of floating over
// it: phones have no contact shading, and the computer's goes when frames run slow. Every patch of one scene (the campus, or a
// room) is one instanced draw; nothing full-screen. A patch lies on the ground, the slope or the step under the shoe, grows lighter
// and smaller as the foot lifts and is gone at 15 cm; nothing is left in the air for a rider or a jumper. Where the computer's contact
// shading is on, the patches are a little lighter and wider. The same by day, night and under cloud: dark is dark.
import * as THREE from 'three';
import { solePoints } from './soles.js';
import { stepAt } from './treads.js';
import { joints } from './people.js';

const ALL = new Set(), BY = new WeakMap(), MAX = 3 * 96, FOOT = .75, BODY = .32, LIFT = .15, FAR = 45;
// on a computer the picture is still in true light when the patches are laid on, and the same share of dark shows far less there than on a
// phone, where they go straight onto the screen: LIN makes up for it. DEEP: how dark beside the contact shading, WIDE: a rim that shows round the shoe
const DEEP = .8, WIDE = 1.3, LIN = { value: 0 };
export const track = p => { ALL.add(p); }, untrack = p => { ALL.delete(p); };
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Qy = new THREE.Quaternion(), N = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(), SC = new THREE.Vector3(), V = new THREE.Vector3(), PTS = [], QI = new THREE.Quaternion();
function make(scene) {
  const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), k = new THREE.InstancedBufferAttribute(new Float32Array(MAX), 1); g.setAttribute('aK', k);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'attribute float aK; varying float k; varying vec2 q; void main(){ k = aK; q = uv * 2. - 1.; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); }',
    uniforms: { lin: LIN }, fragmentShader: 'uniform float lin; varying float k; varying vec2 q; void main(){ float r = length(q); float a = k * exp(-2.6 * r * r) * (1. - smoothstep(.7, 1., r)); if (lin > .5) a = 1. - pow(1. - a, 2.2); if (a < .004) discard; gl_FragColor = vec4(0., 0., 0., a); }' });
  const o = new THREE.InstancedMesh(g, m, MAX); o.count = 0; o.frustumCulled = false; o.renderOrder = 2; o.name = 'foot shade'; o.userData.k = k; o.raycast = () => {}; scene.add(o); BY.set(scene, o); return o;
}
// where the ground is under a point near this person, and which way it faces (normal into N)
function ground(p, W, x, z, room, flat) {
  const s = p.ck > 0 && (p.stair || p.stair0) || stepAt(W, x, z, p.pos.y, 0, room); if (s) { N.copy(UP); return s.H(x, z); }
  if (room) { N.copy(UP); return W.treads ? W.floor(x, z, p.pos.y + .3) : p.pos.y; }      // a room seen from outside: its people stand on its floor
  const h = W.stand(x, z), d = .12; if (flat) { N.copy(UP); return h; } N.set(W.stand(x - d, z) - W.stand(x + d, z), 2 * d, W.stand(x, z - d) - W.stand(x, z + d)).normalize(); return h;
}
// one patch: centre (x, z) on the ground, length l along the direction (dx, dz), width w, darkness k
function put(o, i, p, W, room, x, z, dx, dz, l, w, k, flat) {
  const h = ground(p, W, x, z, room, flat); if (!isFinite(h)) return i; Q.setFromUnitVectors(UP, N); Qy.setFromAxisAngle(UP, Math.atan2(dx, dz)); Q.multiply(Qy);
  M.compose(V.set(x, h + .012, z).addScaledVector(N, .004), Q, SC.set(w, 1, l)); o.setMatrixAt(i, M); o.userData.k.array[i] = k; return i + 1;
}
export function footShade(W, cam, half) {
  const used = new Map(), Jn = joints(), wide = half ? WIDE : 1; LIN.value = half ? 1 : 0;
  for (const p of ALL) {
    const scene = p.root.parent; if (!scene || !p.root.visible || !p.mesh.visible || p.gone) continue; const room = !!scene.userData.room; if (!room && W.treads) continue;      // the campus is not drawn from inside
    // beyond 15 m the patch lies flat: the slope is not seen from there
    const P = p.pos, far = Math.hypot(P.x - cam.position.x, P.z - cam.position.z), flat = far > 15; if (far > FAR) continue;
    const o = BY.get(scene) || make(scene); let i = used.get(o) ?? 0; if (i > MAX - 3) continue; const S = p.size || 1, c = Math.cos(p.yaw), n = Math.sin(p.yaw), kd = half ? DEEP : 1; let up = 1;
    const toW = (a, out) => out.set(P.x + (a.x * c + a.z * n) * S, P.y + a.y * S, P.z + (-a.x * n + a.z * c) * S);
    for (const f of ['L', 'R']) {
      const j = Jn[f + ' Foot'], a = p.p[j], pts = solePoints(p, Jn, f, p.w[j], p.q[Jn[f + ' Toe0']] || QI, PTS); let lo = 9;
      if (pts) for (const v of pts) lo = Math.min(lo, a.y + v.y); else lo = a.y - .08;
      const A = toW(a, X), t = p.p[Jn[f + ' Toe0']] || a, fx = (t.x - a.x) * c + (t.z - a.z) * n, fz = -(t.x - a.x) * n + (t.z - a.z) * c, fl = Math.hypot(fx, fz) || 1, ux = fx / fl, uz = fz / fl;
      const cx = A.x + ux * .07 * S, cz = A.z + uz * .07 * S, g = ground(p, W, cx, cz, room, true), h = Math.max(0, P.y + lo * S - g), e = Math.max(0, 1 - h / LIFT); up = Math.min(up, h);
      if (e > .02) i = put(o, i, p, W, room, cx, cz, ux, uz, .34 * S * wide * (.65 + .35 * e), .16 * S * wide * wide * (.65 + .35 * e), FOOT * kd * e * e, flat);
    }
    // under the body: standing, walking, sitting on the grass; not on a bench or a bicycle, not in a jump
    const pv = p.p[Jn.Pelvis], B = toW(pv, X), body = p.poseK > .3 && p.last !== 'lawn' && p.last !== 'lawnread' ? 0 : 1, e = Math.max(0, 1 - up / LIFT) * body;
    if (e > .02) i = put(o, i, p, W, room, B.x, B.z, n, c, .62 * S, .48 * S, BODY * kd * e, flat);
    used.set(o, i);
  }
  const scenes = new Set([W.group?.parent]); for (const p of ALL) scenes.add(p.root.parent);
  for (const s of scenes) { const o = s && BY.get(s); if (o) { o.count = used.get(o) || 0; o.instanceMatrix.needsUpdate = true; o.userData.k.needsUpdate = true; } }
}
