// Players on the court of the Montagne Center: one group and one ball at each basket. They dribble to a spot, pass or shoot, and go after the rebound.
// Illustrative, nobody here is a real person. The arms are posed here, on top of the walking and running of people.js.
import * as THREE from 'three';
import { Person } from '../people.js';

const V = () => new THREE.Vector3(), G = 9.8, BALL = .12, rnd = (a, b) => a + Math.random() * (b - a), any = L => L[Math.random() * L.length | 0], cl = (x, a, b) => Math.max(a, Math.min(b, x)), ez = x => { x = cl(x, 0, 1); return x * x * (3 - 2 * x); };
const near = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, k), base = Person.prototype.body;

// ── arms: b is the ball in the frame of the body (x left, y up, z ahead) ──
function pose(name, k) {
  if (name !== 'ball') return base.call(this, name, k); const m = this.play; if (this.hop) return;      // in a jump the arms come after the legs, see spring()
  arms.call(this, k);
}
// the arms as they are now, coming out of what they did before
function arms(k) { const m = this.play; if (m.old && m.mix < 1) reach.call(this, m.old, k); if (m.now) reach.call(this, m.now, k * (m.old ? ez(m.mix) : 1)); }
function reach(arm, k) {
  const m = this.play, b = m.b, hand = (s, x, y, z, w = k) => { const q = s === 'R ' ? -1 : 1; this.ik(s + 'UpperArm', s + 'Forearm', s + 'Hand', x, y, z, .7 * q, -.75, -.15, w); this.aim(s + 'Hand', s + 'Finger2', b.x - x, (b.y - y) * .6 + (arm === 'dribble' ? -.02 : .06), Math.max(.05, b.z - z + .1), w); };
  if (arm === 'dribble') { this.twist('Spine', 1, 0, 0, .12 * k); hand('R ', b.x, cl(b.y + .13, .84, 1.2), b.z - .07); this.aim('L UpperArm', 'L Forearm', .35, -1, .15, k * .8); this.aim('L Forearm', 'L Hand', -.1, .05, 1, k * .8); }
  else if (arm === 'two') { hand('R ', b.x - .11, b.y - .02, b.z - .05); hand('L ', b.x + .12, b.y - .02, b.z - .03); }
  // the shot: the right hand under and behind the ball with the elbow below it, the left one at its side
  else if (arm === 'shoot') { const u = ez((b.y - 1.15) / .45), x = b.x - .10 * (1 - u), y = b.y - .02 - .10 * u, z = b.z - .06 - .03 * u; this.ik('R UpperArm', 'R Forearm', 'R Hand', x, y, z, -.5 + .3 * u, -.75, -.15 + .95 * u, k); this.aim('R Hand', 'R Finger2', b.x - x, .02 + .55 * u, .16 - .12 * u, k); this.ik('L UpperArm', 'L Forearm', 'L Hand', b.x + .135, b.y - .05, b.z - .05, .8, -.6, .1 + .4 * u, k); this.aim('L Hand', 'L Finger2', -.03, .1 + .5 * u, .16 - .08 * u, k); }
  // after it: the right arm stays up, the hand bent over toward the ring; the left one stays beside it, lower
  else if (arm === 'follow') { this.ik('R UpperArm', 'R Forearm', 'R Hand', -.13, 2.05, .40, -.3, -.6, .7, k); this.aim('R Hand', 'R Finger2', .02, -.55, 1, k); this.ik('L UpperArm', 'L Forearm', 'L Hand', .19, 1.62, .38, .8, -.6, .3, k); this.aim('L Hand', 'L Finger2', 0, 1, .25, k); }
  else if (arm === 'ready') { for (const s of ['R ', 'L ']) { const q = s === 'R ' ? -1 : 1; this.ik(s + 'UpperArm', s + 'Forearm', s + 'Hand', .17 * q, 1.12, .36, .7 * q, -.7, -.1, k); this.aim(s + 'Hand', s + 'Finger2', 0, .5, .8, k); } }
}
// a jump shot from the knees. The jump of people.js swings the arms, and here they hold the ball
function spring(dt) {
  const o = this.hop, m = this.play, to = (a, b, r) => a + (b - a) * Math.min(1, dt * r); if (o.was && !o.air) m.land = .14; o.was = o.air; m.land -= dt; m.c = to(m.c, o.air ? 0 : o.dip ? 1 : m.land > 0 ? .7 : 0, 13); m.a = to(m.a, o.air ? 1 : 0, 14); const c = m.c, a = m.a;
  if (c > .01) { const on = {}; this.legs(s => { on[s] = [this.p[J[s + 'Foot']].clone(), this.w[J[s + 'Foot']].clone()]; }); this.hip.y -= .16 * c; this.hip.z -= .05 * c; this.fk(); this.twist('Spine', 1, 0, 0, .20 * c); this.twist('Neck', 1, 0, 0, -.14 * c); this.legs((s, q) => { const f = on[s][0]; this.ik(s + 'Thigh', s + 'Calf', s + 'Foot', f.x, f.y, f.z, .12 * q, 0, 1, 1); this.keep(s + 'Foot', on[s][1]); }); }
  if (a > .01) this.legs((s, q) => { this.aim(s + 'Thigh', s + 'Calf', .07 * q, -1, .10, a); this.aim(s + 'Calf', s + 'Foot', .01 * q, -1, -.22, a); this.aim(s + 'Foot', s + 'Toe0', .08 * q, -1.1, 1, a); });
  arms.call(this, 1); if (!o.air && !o.dip && c < .01 && a < .01 && m.land <= 0) this.hop = null;
}
const shirts = new Map(), shirt = (t, ink) => { const key = t + ink; if (shirts.has(key)) return shirts.get(key); const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink; g.font = `800 ${t.length > 2 ? 46 : 118}px "Big Shoulders Display", Impact, sans-serif`; g.fillText(t, 64, 70, 124); const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; const m = new THREE.MeshStandardMaterial({ map: x, alphaTest: .4, roughness: .9 }); shirts.set(key, m); return m; };
// a jersey without sleeves, shorts, socks and trainers, painted by the place on the standing body, so that nothing of the clothes in the picture of the avatar shows.
// limb: how much a point follows the arm, the hand and the foot. The numbers are the joints of the avatars
const J = { 'L Foot': 46, 'R Foot': 50 }, limbOf = j => (j === 7 || j === 8 || j === 26 || j === 27 ? 0 : (j >= 9 && j <= 24) || (j >= 28 && j <= 43) ? 1 : j === 46 || j === 47 || j === 50 || j === 51 ? 2 : -1);
function limbs(g) { if (g.attributes.limb) return; const S = g.attributes.skinIndex, Q = g.attributes.skinWeight, n = S.count, b = new Float32Array(3 * n); for (let i = 0; i < n; i++) for (let c = 0; c < 4; c++) { const l = limbOf(S.getComponent(i, c)); if (l >= 0) b[3 * i + l] += Q.getComponent(i, c); } g.setAttribute('limb', new THREE.BufferAttribute(b, 3)); }
// The avatars of the men wear long trousers. Under the waist their mesh is taken out and replaced by loose shorts and by bare legs of their own, both moved by the same joints
function legged(a) {
  if (a.court) return a.court; limbs(a.g); const g = a.g, P = g.attributes.position, L = g.attributes.limb, I = g.index.array, at = j => V().setFromMatrixPosition(a.inv[j].clone().invert()), hip = a.hip, q0 = g.groups.find(q => q.materialIndex === 0), foot = at(46).y, arm = v => L.getX(v) + L.getY(v) > .1;
  const gone = v => !arm(v) && P.getY(v) < hip - .05 && L.getZ(v) < .5, idx = []; let RX = 0, ZF = 0, ZB = 0;
  for (let i = q0.start; i < q0.start + q0.count; i += 3) { const T = [I[i], I[i + 1], I[i + 2]]; for (const v of T) if (!arm(v) && Math.abs(P.getY(v) - hip) < .09) { RX = Math.max(RX, Math.abs(P.getX(v))); ZF = Math.max(ZF, P.getZ(v)); ZB = Math.min(ZB, P.getZ(v)); } if (!T.every(gone) && !T.some(v => !arm(v) && P.getY(v) > foot + .055 && P.getY(v) < hip - .3)) idx.push(...T); }
  const pos = [], nor = [], si = [], sw = [], part = [], add = [], n0 = P.count, mix = (a, b, k) => a + (b - a) * k; RX += .012; ZF += .012; ZB -= .012;
  // rings of points from the top down, each point with its joints; sewn together, and lined where `line` says so
  const tube = (rings, seam, line) => {
    const M = rings[0].length, G = new THREE.BufferGeometry(), F = []; G.setAttribute('position', new THREE.Float32BufferAttribute(rings.flat().flatMap(p => p.at), 3)); for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < M; i++) { const j = (i + 1) % M; if (seam(r, i)) continue; const A = r * M + i, B = r * M + j, C = A + M, D = B + M; F.push(A, C, B, B, C, D); }
    { const p = k => V().fromArray(rings.flat()[k].at), m = V(); rings[1].forEach(q => m.add(V().fromArray(q.at))); m.multiplyScalar(1 / M); const [A, C, B] = F, n = p(C).sub(p(A)).cross(p(B).sub(p(A))); if (n.dot(p(A).sub(m).setY(0)) < 0) for (let i = 0; i < F.length; i += 3) [F[i], F[i + 1]] = [F[i + 1], F[i]]; }
    G.setIndex(F); G.computeVertexNormals(); const N = G.attributes.normal;
    for (const s of line ? [1, -1] : [1]) { const o = n0 + pos.length / 3; rings.flat().forEach((p, i) => { const n = V().fromBufferAttribute(N, i); if (p.mid) n.setX(0).normalize(); const w = p.w, b = [Math.round(w[0][1] * 255), 0]; b[1] = 255 - b[0]; pos.push(...p.at); nor.push(n.x * s, n.y * s, n.z * s); si.push(w[0][0], w[1][0], 0, 0); sw.push(b[0], b[1], 0, 0); part.push(p.part, p.u || 0); }); for (let i = 0; i < F.length; i += 3) add.push(o + F[i], o + F[i + (s > 0 ? 1 : 2)], o + F[i + (s > 0 ? 2 : 1)]); }
  };
  const top = hip + .05, hem = at(45).y + .035, fork = hip - .13, H = 20, sq = (c, e) => Math.sign(c) * Math.abs(c) ** e;
  for (const [s, th, ca, ft] of [[1, 44, 45, 46], [-1, 48, 49, 50]]) {
    const h = at(th), k = at(ca), f = at(ft), rings = [];
    for (let r = 0; r <= 14; r++) {      // half a pelvis at the waist, a wide leg at the hem
      const y = mix(top, hem, r / 14), open = ez((fork - y) / .10), down = cl((fork - y) / (fork - hem), 0, 1), wide = mix(.97, 1, ez((top - y) / .06)), cx = mix(.106, Math.abs(k.x) + .012, down), ring = [];
      for (let i = 0; i < H; i++) {
        const u = i / H * 4, front = u <= 2, a = (front ? 1 - u : u - 3) * Math.PI / 2, c = Math.cos(a), z = Math.sin(a), X = front ? RX * wide * sq(c, .8) : 0, Z = (z > 0 ? ZF : -ZB) * wide * sq(z, .72), fold = 1 + down * (.035 * Math.sin(a * 5 + (front ? 0 : 2) + s) + .02 * Math.sin(a * 9 + 1));
        const lx = cx + (front ? c : -c) * mix(.103, .108, down) * fold, lz = k.z * down + z * mix(z > 0 ? ZF : -ZB, z > 0 ? .118 : .122, down) * fold, x = mix(X, lx, open), t = mix(ez((hip + .02 - y) / .22) * ez(x / .09), 1, open); ring.push({ at: [s * Math.max(.002 * open, x), y, mix(Z, lz, open)], w: [[th, t], [0, 1 - t]], part: 1, u: front ? Math.max(0, c) : -1, mid: open < .01 && X < .001 });
      } rings.push(ring);
    }
    tube(rings, (r, i) => i >= H / 2 && mix(top, hem, (r + 1) / 14) > fork, true);
    const leg = [], SH = [[1, .088, .092, .088, 0], [.62, .080, .084, .080, 0], [.30, .066, .068, .066, 0], [.12, .058, .062, .056, 0], [0, .055, .062, .050, 0], [-.12, .052, .054, .055, 0], [-.30, .056, .050, .070, 0], [-.48, .052, .047, .064, 0], [-.70, .041, .042, .046, 0], [-.88, .035, .040, .037, 0], [-1.03, .037, .044, .042, 0], [-1.14, .037, .044, .042, 0]];      // place along the thigh (1 to 0) and the shin (0 to -1), then half width, front, back
    const prof = v => { let i = 0; while (i < SH.length - 2 && v < SH[i + 1][0]) i++; const A = SH[i], B = SH[i + 1], q = ez((A[0] - v) / (A[0] - B[0])) * .4 + .6 * cl((A[0] - v) / (A[0] - B[0]), 0, 1); return [1, 2, 3].map(n => mix(A[n], B[n], q)); };
    for (let r = 0; r <= 26; r++) { const v = mix(.8, -1.14, r / 26), [w, zf, zb] = prof(v), c = v > 0 ? k.clone().lerp(h, v) : k.clone().lerp(f, -v), sock = v < -.66 ? .004 : 0, kn = ez(.5 - v / .24), an = ez((-v - .92) / .2); leg.push(Array.from({ length: 14 }, (_, i) => { const a = i / 14 * 2 * Math.PI, z = Math.sin(a); return { at: [c.x + Math.cos(a) * (w + sock), c.y, c.z + z * ((z > 0 ? zf : zb) + sock)], w: v > -.5 ? [[th, 1 - kn], [ca, kn]] : [[ft, an], [ca, 1 - an]], part: v < -.66 ? 3 : 2 }; })); }
    tube(leg, () => false);
  }
  const G = new THREE.BufferGeometry(), n = pos.length / 3; for (const [k, A] of Object.entries(g.attributes)) { const T = A.array.constructor, z = A.itemSize, o = new T((n0 + n) * z); o.set(A.array); const src = { position: pos, normal: nor, skinIndex: si, skinWeight: sw }[k]; if (src) o.set(src, n0 * z); G.setAttribute(k, new THREE.BufferAttribute(o, z, A.normalized)); }
  { const Q = G.attributes.position; for (let v = 0; v < n0; v++) { const y = Q.getY(v); if (arm(v) || y < foot - .035 || y > foot + .2) continue; const f = at(Q.getX(v) > 0 ? 46 : 50), x = Q.getX(v) - f.x, z = Q.getZ(v) - f.z, l = Math.hypot(x, z), m = mix(.085, .050, ez((y - foot + .035) / .06)); if (l > m && z < .06) { Q.setX(v, f.x + x * m / l); Q.setZ(v, f.z + z * m / l); } } }      // what is left of the cuffs becomes the collar of the shoe
  { const o = new Float32Array((n0 + n) * 2); o.set(part, n0 * 2); G.setAttribute('part', new THREE.BufferAttribute(o, 2)); } const all = [...idx, ...add]; G.addGroup(0, all.length, 0); for (const q of g.groups) if (q !== q0) { G.addGroup(all.length, q.count, q.materialIndex); for (let i = 0; i < q.count; i++) all.push(I[q.start + i]); } G.setIndex(all); return a.court = G;
}
function jersey(p, cloth, trim, sock) {
  const a = p.a, g = a.g, at = j => V().setFromMatrixPosition(a.inv[j].clone().invert());
  limbs(g); if (p.sex === 'm') p.mesh.geometry = legged(a);
  const real = p.sex === 'm', m = a.mat[0].clone(), col = c => ({ value: new THREE.Color(c) }), u = { uSkin: { value: V().set(...a.skin) }, uCloth: col(cloth), uTrim: col(trim), uSock: col(sock), uAt: { value: new THREE.Vector4(at(4).y, at(45).y, a.hip, at(46).y) } };
  if (real) m.defines = { ...m.defines, REAL: 1 }; m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 limb; varying vec3 vLimb, vAt;\n#ifdef REAL\nattribute vec2 part; varying vec2 vPart;\n#endif').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLimb = limb; vAt = position;\n#ifdef REAL\nvPart = part;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLimb, vAt;\n#ifdef REAL\nvarying vec2 vPart;\n#endif\nuniform vec3 uSkin, uCloth, uTrim, uSock; uniform vec4 uAt;').replace('#include <map_fragment>', `#include <map_fragment>
      { float y = vAt.y, l = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722)), arm = vLimb.x + vLimb.y, hem = uAt.y + .07, neck = length(vec2(vAt.x, (y - uAt.x - .01) * .85)); vec3 c = uCloth * (.94 + .12 * smoothstep(.0, .5, l));
        if (abs(y - uAt.z - .035) < .011 || (arm > .30 && y > uAt.x - .32) || y < hem + .028 || neck < .115) c = uTrim;
        if (arm > (y > uAt.x - .32 ? .42 : .7) || y < hem || neck < .098) c = uSkin;
        if (y < uAt.w + .10) c = uSock;
        if (vLimb.z > .5 || y < uAt.w) c = vec3(.72) * (.75 + .35 * smoothstep(.0, .5, l));
        #ifdef REAL
        if (vPart.x > 2.6) c = uSock; else if (vPart.x > 1.5) c = uSkin; else if (vPart.x > .5) c = y < hem - .012 || y > uAt.z + .026 || vPart.y > .955 ? uTrim : uCloth;
        else if (vLimb.z < .5 && arm < .3 && y < uAt.z + .1 && y > uAt.y) c = uCloth;
        #endif
        if (vLimb.y < .6) diffuseColor.rgb = c; }`); };
  m.customProgramCacheKey = () => real ? 'jersey-shorts' : 'jersey'; p.own?.dispose(); p.own = m; p.mesh.material = [m, a.mat[1], a.mat[2]];
}
function kit(p, n, white) {
  p.dress(n * 37 + 5, { top: white ? '#f1efe9' : '#b5162a', legs: white ? '#f1efe9' : '#b5162a', cap: '', pack: 1, nospecs: 1 }); const j = p.worn.find(w => w.o.geometry && !w.phones && w.j !== undefined && p.worn.indexOf(w) === p.worn.length - 1).j; for (const w of p.worn) w.o.removeFromParent(); p.worn = []; const a = p.a, inv = a.inv[j];
  for (const [t, y, z, r, s] of [[String(n), a.hip + .33, a.back - .012, Math.PI, .25], ['LAMAR', a.hip + .40, a.front + .012, 0, .2], [String(n), a.hip + .27, a.front + .012, 0, .16]]) { const o = new THREE.Mesh(new THREE.PlaneGeometry(s, s), shirt(t, white ? '#b5162a' : '#f4f2ee')); o.matrixAutoUpdate = false; o.frustumCulled = false; p.root.add(o); p.worn.push({ o, j, m: inv.clone().multiply(new THREE.Matrix4().makeRotationY(r).setPosition(0, y, z)) }); }
  white ? jersey(p, '#efede7', '#b5162a', '#efede7') : jersey(p, '#b5162a', '#f1efe9', '#efede7');
  p.body = pose; p.leap = spring; p.pose = p.last = 'ball'; p.poseK = 0; p.play = { arm: '', now: '', old: '', mix: 1, c: 0, a: 0, land: 0, b: V().set(-.3, .9, .4) };
}
// a basketball, 24 cm: two rings and two loops make its eight panels, black seams set into pebbled leather. One geometry and one material serve all of them
let leather, sphere; export function ballLook() { for (const _ of ballMade()); return [sphere, leather]; }
export function* ballMade() {
  if (leather) return; const W = 1024, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), D = g.createImageData(W, H), st = (a, b, x) => ez((x - a) / (b - a));
  for (let j = 0; j < H; j++, j % 32 || (yield)) for (let i = 0; i < W; i++) {
    const v = (j + .5) / H * Math.PI, u = (i + .5) / W * 2 * Math.PI, x = -Math.cos(u) * Math.sin(v), y = Math.cos(v), z = Math.sin(u) * Math.sin(v), d = Math.min(Math.abs(z), Math.abs(x), Math.abs(Math.abs(x) - .70 + .22 * z * z) * 1.25);
    const seam = 1 - st(.018, .027, d), edge = 1 - .30 * (1 - st(.025, .075, d)), blot = 1 + .05 * Math.sin(x * 7 + y * 5) * Math.sin(z * 6 - y * 4) + (Math.random() - .5) * .07, k = 4 * (j * W + i); for (const [q, a, b] of [[0, 178, 26], [1, 84, 20], [2, 36, 18]]) D.data[k + q] = a * edge * blot * (1 - seam) + b * seam; D.data[k + 3] = 255;
  }
  g.putImageData(D, 0, 0); g.fillStyle = 'rgba(30,20,16,.9)'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 46px "Big Shoulders Display", Impact, sans-serif'; for (const x of [.062, .562]) { g.save(); g.translate(x * W, H / 2); g.rotate(-Math.PI / 2); g.fillText('LAMAR', 0, 0); g.restore(); }
  yield; const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  // pebbles, a small tile that repeats
  const e = document.createElement('canvas'); e.width = e.height = 128; const p = e.getContext('2d'); p.fillStyle = '#000'; p.fillRect(0, 0, 128, 128); for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) { const X = (a + .5 + (b % 2) * .5 + rnd(-.12, .12)) * 16, Y = (b + .5 + rnd(-.12, .12)) * 16; for (const ox of [-128, 0, 128]) for (const oy of [-128, 0, 128]) { const f = p.createRadialGradient(X + ox, Y + oy, 1, X + ox, Y + oy, 8.5); f.addColorStop(0, '#fff'); f.addColorStop(.55, '#bbb'); f.addColorStop(1, 'rgba(0,0,0,0)'); p.fillStyle = f; p.fillRect(X + ox - 9, Y + oy - 9, 18, 18); } }
  const bump = new THREE.CanvasTexture(e); bump.wrapS = bump.wrapT = THREE.RepeatWrapping; bump.repeat.set(28, 14); bump.anisotropy = 8;
  sphere = new THREE.SphereGeometry(BALL, 40, 28); leather = new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 1.2, roughness: .62 });
}
function ballMesh() { const o = new THREE.Mesh(...ballLook()); o.castShadow = true; return o; }

class Group {
  constructor(players, scene, side, hoop, y, bounds) { Object.assign(this, { L: players, side, hoop, y, bounds, state: 'bring', t: 0, T: 1, passes: 0 }); this.ball = ballMesh(); scene.add(this.ball); this.v = V(); this.a = V(); this.w = V(); this.h = players[0]; this.spread(); for (const p of players) { p.pos.set(p.to.x, y, p.to.z); p.yaw = this.aim(p, hoop); p.root.visible = true; } }
  aim(p, q) { return Math.atan2(q.x - p.pos.x, q.z - p.pos.z); }
  // everybody gets a new place round the basket, not too close to the next one
  spread() { const got = this.user?.on ? [this.user.pos] : []; for (const p of this.L) { let b = null, B = -1; for (let i = 0; i < 14; i++) { const a = rnd(-1.35, 1.35), r = rnd(3.6, 7.3), q = { x: this.hoop.x - this.side * Math.cos(a) * r, z: Math.sin(a) * r }; const l = Math.min(9, ...got.map(o => Math.hypot(o.x - q.x, o.z - q.z))) - .12 * Math.hypot(q.x - p.pos.x, q.z - p.pos.z); if (l > B) { B = l; b = q; } } got.push(b); p.to = b; } }
  // one step of running towards a place; true when there
  go(p, q, v, dt, P, face) {
    let dx = q.x - p.pos.x, dz = q.z - p.pos.z; const d = Math.hypot(dx, dz); p.pace = (p.pace || 0) + (Math.min(v, d * 2.4) * (d < .15 ? 0 : 1) - (p.pace || 0)) * Math.min(1, dt * 5);
    if (d >= .15) { dx /= d; dz /= d; for (const o of [...(this.all || this.L).map(o => o.pos), P]) { if (o === p.pos || Math.abs(o.y - p.pos.y) > 1.2) continue; const a = p.pos.x - o.x, b = p.pos.z - o.z, l = Math.hypot(a, b); if (l < 1.1 && l > .01) { const k = (1.1 - l) * 2.2 / l; dx += a * k - b * k * .5; dz += b * k + a * k * .5; } } const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; }
    if (p.pace > .12 && d >= .15) { p.pos.x += dx * p.pace * dt; p.pos.z += dz * p.pace * dt; p.yaw = near(p.yaw, Math.atan2(dx, dz), dt * 7); } else if (face) p.yaw = near(p.yaw, this.aim(p, face), dt * 6); p.speed = p.pace < .12 ? 0 : p.pace; return d < .3;
  }
  out(p, b, o) { const c = Math.cos(p.yaw), s = Math.sin(p.yaw), k = p.size || 1; return o.set(p.pos.x + (b.x * c + b.z * s) * k, p.pos.y + b.y * k, p.pos.z + (b.z * c - b.x * s) * k); }
  into(p, w, o) { const c = Math.cos(p.yaw), s = Math.sin(p.yaw), k = p.size || 1, x = w.x - p.pos.x, z = w.z - p.pos.z; return o.set((x * c - z * s) / k, (w.y - p.pos.y) / k, (x * s + z * c) / k); }
  set(s) { this.state = s; this.t = 0; }
  // the ball leaves from where it is and comes to q after rising to the height `top`
  toss(q, top) { const b = this.ball.position, u = Math.sqrt(2 * G * Math.max(.05, top - b.y)); this.T = u / G + Math.sqrt(2 * Math.max(.02, top - q.y) / G); this.a.copy(b); this.v.set((q.x - b.x) / this.T, u, (q.z - b.z) / this.T); }
  fly(dt) { const b = this.ball.position; this.v.y -= G * dt; b.addScaledVector(this.v, dt); this.roll(dt); }
  roll(dt) { const l = Math.hypot(this.v.x, this.v.z); if (l > .05) this.ball.rotateOnWorldAxis(this.w.set(this.v.z / l, 0, -this.v.x / l), (this.y + .4 > this.ball.position.y ? 1 : -.6) * l / BALL * dt * .6); }
  update(dt, P) {
    const h = this.h, B = this.ball.position, s = this.state, H = this.goal || this.hoop, U = this.user; this.t += dt; for (const p of this.L) { p.play.arm = ''; p.lookAt = p === h ? H : B; }
    if (s === 'bring' || s === 'set') {      // dribbling to a place, then a moment on the spot
      const there = this.go(h, h.to, 2.7, dt, P, H); if (s === 'bring') { if (there || this.t > 6) { this.far = false; this.set('set'); this.wait = rnd(.5, 1.5); } } else if (U.free && this.t > .35 && (U.want === this || (this.passes < 2 && Math.random() < .6 && this.t > this.wait))) { U.want = null; this.passes++; this.mate = U; this.set('pass'); } else if (this.t > this.wait) { const L = this.L.filter(p => p !== h && p.speed < .5 && Math.hypot(p.pos.x - h.pos.x, p.pos.z - h.pos.z) > 2); if (L.length && this.passes < 2 && Math.random() < .55) { this.mate = any(L); this.passes++; this.set('pass'); } else this.set('gather'); }
      this.beat = (this.beat || 0) + dt / .58; const u = Math.abs(2 * (this.beat % 1) - 1), b = h.play.b; b.x += (-.31 - b.x) * Math.min(1, dt * 9); b.z += ((h.speed > 1 ? .46 : .38) - b.z) * Math.min(1, dt * 9); b.y = (BALL + .02) + (.80) * u * (2 - u); h.play.arm = 'dribble'; this.out(h, b, B); this.ball.rotateX(dt * 5);
    } else if (s === 'gather' || s === 'pass') {      // the ball comes up into both hands
      const q = s === 'pass' ? this.mate.pos : H, b = h.play.b, u = this.t, S = s === 'gather'; h.pace = 0; h.speed = 0; h.yaw = near(h.yaw, this.aim(h, q), dt * 9); h.play.arm = S ? 'shoot' : 'two'; if (S && u > .1 && !h.hop) h.hop = { dip: 1, air: false, vy: 0 }; const push = s === 'pass' ? ez((u - .38) / .16) : 0, k = Math.min(1, dt * 11); b.x += ((S ? -.05 : 0) - b.x) * k; b.y += ((S ? .98 : 1.12) + .12 * push - b.y) * k; b.z += (.34 + .26 * push - b.z) * (push ? 1 : k); this.out(h, b, B);
      if (s === 'pass') { this.mate.lookAt = B; this.mate.play.arm = 'ready'; if (u > .54) { const m = this.mate, q = m === U ? U.chest(B) : this.out(m, this.w.set(0, 1.15, .40), V()); this.toss(q, Math.max(B.y, q.y) + .30 + .045 * Math.hypot(q.x - B.x, q.z - B.z)); this.set(m === U ? 'tome' : 'ball'); } } else if (u > .42) this.set('jump');
    } else if (s === 'jump') {      // knees, take-off, and the ball goes near the top
      const b = h.play.b, u = ez(this.t / .27), v = ez((this.t - .25) / .15), o = h.hop ||= { dip: 1, air: false, vy: 0 }; h.play.arm = 'shoot'; h.yaw = near(h.yaw, this.aim(h, H), dt * 9); b.set(-.05 - .07 * u, .98 + .76 * u + .36 * v, .34 - .06 * u + .12 * v - .06 * Math.sin(Math.PI * u)); if (this.t > .05) o.dip = 0; if (this.t > .17 && !o.air && !o.up) { o.air = o.up = true; o.vy = 2.4; } this.out(h, b, B);
      if (this.t > .39) { this.made = Math.random() < .58; const a = rnd(0, 6.28), q = V().copy(H); if (!this.made) { q.x += Math.cos(a) * .24; q.z += Math.sin(a) * .24; } q.y += this.made ? .02 : BALL; this.toss(q, H.y + rnd(1.0, 1.5)); this.set('shot'); h.follow = .7; }
    } else if (s === 'mine') {      // the visitor has the ball: the others stay open for a pass
      if (U.g !== this) this.set('loose'); else if (this.t > 5) { this.t = 0; this.spread(); }
    } else if (s === 'tome') {      // on its way to the visitor, who may still walk a little
      const q = U.chest(B), l = this.T - this.t; if (l > .06) { let x = (q.x - B.x) / l, z = (q.z - B.z) / l; const v = Math.hypot(x, z), m = 14; if (v > m) { x *= m / v; z *= m / v; } this.v.x = x; this.v.z = z; } this.fly(dt); if (this.t >= this.T) { if (U.on && !U.g && Math.hypot(q.x - B.x, q.z - B.z) < .7) U.take(this); else this.set('loose'); }
    } else if (s === 'ball') { const m = this.mate; this.fly(dt); m.yaw = near(m.yaw, this.aim(m, h.pos), dt * 8); m.pace = m.speed = 0; if (this.t < this.T) { m.play.arm = this.T - this.t < .16 ? 'two' : 'ready'; if (m.play.arm === 'two') this.into(m, B, m.play.b); } else { this.into(m, B, m.play.b); m.play.arm = 'two'; m.to = { x: m.pos.x, z: m.pos.z }; this.h = m; this.set(Math.random() < .5 ? 'gather' : 'set'); this.wait = rnd(.6, 1.2); }
    } else if (s === 'shot') { this.fly(dt); if (this.t >= this.T) { if (this.made) { B.x = H.x; B.z = H.z; this.v.set(rnd(-.25, .25), -1.4, rnd(-.25, .25)); } else { const a = Math.atan2(B.z - H.z, B.x - H.x) + rnd(-.5, .5), l = rnd(.8, 2.4); this.v.set(Math.cos(a) * l, rnd(1.4, 2.8), Math.sin(a) * l); if (this.v.x * H.x > .3 * Math.abs(H.x)) this.v.x *= -1; } U.scored(this); this.goal = null; this.set('loose'); this.spread(); }
    } else {      // a loose ball: it bounces, and the nearest one fetches it
      this.fly(dt); const lo = this.y + BALL, [bx, bz] = this.bounds; if (B.y < lo) { B.y = lo; this.v.y = Math.abs(this.v.y) > .7 ? Math.abs(this.v.y) * .74 : 0; const f = this.v.y ? .9 : Math.exp(-dt * .9); this.v.x *= f; this.v.z *= f; } if (B.x * this.side > bx) { B.x = bx * this.side; this.v.x = -this.side * Math.abs(this.v.x) * .5; } if (B.x * this.side < -bx) { B.x = -bx * this.side; this.v.x = this.side * Math.abs(this.v.x) * .5; } if (!this.far && B.x * this.side < 1.2) { B.x = 1.2 * this.side; this.v.x = this.side * Math.abs(this.v.x) * .5; } if (Math.abs(B.z) > bz) { B.z = bz * Math.sign(B.z); this.v.z *= -.5; }
      const d = p => Math.hypot(p.pos.x - B.x, p.pos.z - B.z), mine = U.on && this.t < 6 && Math.hypot(U.pos.x - B.x, U.pos.z - B.z) < 4, r = mine ? this.run = null : this.run ||= this.L.filter(p => !p.hop?.air).sort((a, b) => d(a) - d(b))[0]; if (r) { this.go(r, { x: B.x + this.v.x * .35, z: B.z + this.v.z * .35 }, 3.7, dt, P, B); if (d(r) < .95) r.play.arm = 'ready'; if (this.t > .35 && d(r) < (this.t > 6 ? 1.6 : .7) && B.y < this.y + 1.75) { this.into(r, B, r.play.b); this.h = r; this.run = null; this.passes = 0; this.beat = .5 * Math.sqrt(cl((B.y - lo) / .8, 0, 1)); r.play.arm = 'two'; this.set('bring'); } }
    }
    for (const p of this.L) {
      if (p !== this.h && p !== this.run && !(p === this.mate && (s === 'pass' || s === 'ball')) && !p.hop?.air) this.go(p, p.to, 2.3, dt, P, B); if (p === this.h && (s === 'shot' || s === 'loose') && p !== this.run && !p.hop?.air && !(p.follow > 0)) this.go(p, p.to, 2.3, dt, P, B); if (p.follow > 0) { p.follow -= dt; p.pace = p.speed = 0; if (s === 'shot' || s === 'loose') p.play.arm = 'follow'; }
      const o = p.hop; if (o?.air) { o.vy -= G * dt; p.pos.y += o.vy * dt; if (p.pos.y <= this.y) { p.pos.y = this.y; o.air = false; } } const m = p.play; if (m.arm && m.arm !== m.now) { m.old = m.now; m.now = m.arm; m.mix = 0; } m.mix = Math.min(1, m.mix + dt / .16); p.pose = m.arm ? 'ball' : null; if (p.play.arm) p.last = 'ball'; p.update(dt);
    }
  }
}
// ── the visitor on the court: ask for the ball, dribble, pass, shoot. `on` = plays along with the others ──
// ctx comes from main.js: { st, me, sound, toast, here() }. The arms are laid over the walk of the visitor only while this room is open
const THREE_M = 6.75; class User {
  constructor(groups, D) { Object.assign(this, { groups, D, on: false, want: null, g: null, phase: '', t: 0, beat: 0, off: 0, play: { arm: '', now: '', old: '', mix: 1, c: 0, a: 0, land: 0, b: V().set(-.3, .9, .4) } }); const b = this.button = document.createElement('button'); b.id = 'b-pass'; b.hidden = true; b.innerHTML = '<kbd>R</kbd><b>Pass</b>'; b.style.cssText = 'position:fixed;z-index:4;display:none;align-items:center;gap:12px;padding:11px 18px;background:#1b1716;color:#fff;border:0;font:700 20px/1.1 var(--display);transform:translateX(-50%)'; b.onclick = () => this.pass(); document.body.append(b); addEventListener('keydown', this.key = e => { if (e.code === 'KeyR' && !e.repeat && !this.button.hidden && !/INPUT|TEXTAREA/.test(e.target.tagName)) this.pass(); }); }
  gone() { this.unwire(); this.button.remove(); removeEventListener('keydown', this.key); }      // the building is given back: nothing on the page may hold on to it
  get pos() { return this.who ? this.who.pos : FAR; } get yaw() { return this.who?.yaw || 0; } get size() { return this.who?.size || 1; } set lookAt(q) {} set pace(v) {} set speed(v) {}
  get free() { return this.on && !this.g && !this.phase && !this.groups.some(q => q.mate === this && (q.state === 'pass' || q.state === 'tome')); }
  enter(ctx) { this.ctx = ctx; this.wire(); }
  // the person walking here, who may be exchanged for another one at any time
  wire() {
    const me = this.ctx?.me; if (!me || me === this.who) return; this.unwire(); this.who = me; me.play = this.play; me.body = pose; me.leap = function (dt, v) { return this.play.now && (this.play.arm || this.play.mix < 1 || this.play.c > .01) ? spring.call(this, dt) : Person.prototype.leap.call(this, dt, v); };
    me.update = dt => { if (this.ctx.here()) this.step(dt); else this.leave(); Person.prototype.update.call(me, dt); };
  }
  unwire() { const m = this.who; this.who = null; if (m) { for (const k of ['play', 'body', 'leap', 'update']) delete m[k]; if (m.last === 'ball') { m.last = null; m.poseK = 0; m.pose = null; } } }
  leave() { this.drop(); this.on = false; this.want = null; this.show(false); this.unwire(); }
  show(on) { const b = this.button; if (b.hidden === !on) { if (!on) return; } b.hidden = !on; b.style.display = on ? 'flex' : 'none'; if (on) { const r = document.getElementById('act').getBoundingClientRect(); b.style.left = r.left + r.width / 2 + 'px'; b.style.top = r.top - b.offsetHeight - 8 + 'px'; } }
  chest(B) { const p = this.pos, l = Math.hypot(B.x - p.x, B.z - p.z) || 1; return V().set(p.x + (B.x - p.x) / l * .36, p.y + 1.18, p.z + (B.z - p.z) / l * .36); }
  court(m = 0) { const p = this.pos, D = this.D; return Math.abs(p.y - D.y) < 1.4 && Math.abs(p.x) < D.bounds[0] + m && Math.abs(p.z) < D.bounds[1] + m; }
  half() { return this.groups.find(g => g.side * this.pos.x > 0) || this.groups[0]; }
  near(g) { const B = g.ball.position; return Math.hypot(B.x - this.pos.x, B.z - this.pos.z); }
  // the ring in front of you, or else the closer one
  ring() { const st = this.ctx.st, x = -Math.sin(st.yaw), z = -Math.cos(st.yaw), L = this.groups.map(g => { const a = g.hoop.x - this.pos.x, b = g.hoop.z - this.pos.z, l = Math.hypot(a, b) || 1; return { h: g.hoop, l, c: (a * x + b * z) / l }; }), f = L.filter(q => q.c > .5).sort((a, b) => b.c - a.c); return f[0] || L.sort((a, b) => a.l - b.l)[0]; }
  points(h) { return Math.abs(this.pos.z) > 6.6 || Math.hypot(h.x - this.pos.x, h.z - this.pos.z) > THREE_M ? 3 : 2; }
  take(g) { for (const q of this.groups) if (q !== g && this.want === q) this.want = null; this.want = null; this.g = g; this.on = true; g.goal = null; g.h = this; g.run = null; g.mate = null; g.into(this, g.ball.position, this.play.b); g.set('mine'); g.spread(); this.phase = 'hold'; this.t = 0; this.beat = .45; this.ctx.sound.play.catch(); }
  drop() { const g = this.g; for (const q of this.groups) if (q.mate === this) { if (q.state === 'pass') q.set('set'), q.wait = .5; else if (q.state === 'tome') q.set('loose'); q.mate = null; } this.play.arm = ''; if (g) { const v = this.ctx.st.v * .5; g.v.set(Math.sin(this.yaw) * v, 0, Math.cos(this.yaw) * v); g.far = g.ball.position.x * g.side < 1.2; g.set('loose'); } this.g = null; this.phase = ''; }
  // what E does here
  act() {
    if (!this.who || this.ctx.st.mode !== 'foot' || !this.court(.6)) return null; if (this.g) { if (this.phase !== 'hold') return ['Shoot', () => {}, `${this.n || 2} points`]; const n = this.points(this.ring().h); return ['Shoot', () => { if (this.phase === 'hold' && !this.ctx.st.air) { const st = this.ctx.st; this.aimAt = this.ring().h; this.n = this.points(this.aimAt); this.phase = 'gather'; this.t = 0; this.at = [st.p.x, st.p.z]; } }, `${n} points`]; }
    const g = this.half(); if (g.state === 'loose' && this.near(g) < 1.5 && g.ball.position.y < this.D.y + 1.9) return ['Pick up the ball', () => this.take(g)]; if (this.groups.some(q => q.state === 'tome' || (q.state === 'pass' && q.mate === this)) || this.want) return ['The ball is coming', () => {}]; return ['Ask for the ball', () => { this.on = true; this.want = g; this.off = 0; }];
  }
  pass() {
    const g = this.g, st = this.ctx.st; if (!g || this.phase !== 'hold' || st.air) return; const x = -Math.sin(st.yaw), z = -Math.cos(st.yaw), L = g.L.map(p => { const a = p.pos.x - this.pos.x, b = p.pos.z - this.pos.z, l = Math.hypot(a, b) || 1; return { p, s: (a * x + b * z) / l - l * .04 }; }).sort((a, b) => b.s - a.s); this.to = L[0].p; this.phase = 'pass'; this.t = 0; this.at = [st.p.x, st.p.z];
  }
  scored(g) { if (!this.shot || this.shot !== g) return; this.shot = null; this.ctx.toast(g.made ? `${this.n} points!` : 'Missed'); if (g.made) this.ctx.sound.play.catch(); }
  // everything about the ball in the hands, before the body of the visitor is drawn
  step(dt) {
    dt = Math.min(dt, .05); const { st, sound } = this.ctx, me = this.who, m = this.play, g = this.g, b = m.b, k = Math.min(1, dt * 11); this.t += dt; m.arm = '';
    if (st.mode !== 'foot' || !this.court(g ? 1.2 : 3)) { if (g || this.on || this.want) this.drop(); this.on = false; this.want = null; }
    const come = this.groups.find(q => q.mate === this && (q.state === 'pass' || q.state === 'tome')); if (come) { m.arm = 'ready'; me.lookAt = come.ball.position; if (come.state === 'tome') { if (st.v < .3) { st.face = near(st.face, come.aim(this, come.ball.position), dt * 8); me.yaw = st.face; } if (come.T - come.t < .16) { m.arm = 'two'; come.into(this, come.ball.position, b); } } }
    if (this.g) {
      const u = this.t, hold = () => { st.p.x = this.at[0]; st.p.z = this.at[1]; st.v = 0; me.speed = 0; me.pos.x = st.p.x; me.pos.z = st.p.z; }, turn = q => { st.face = near(st.face, g.aim(this, q), dt * 11); me.yaw = st.face; me.lookAt = q; }, dip = () => { me.hop ||= { air: false, vy: 0 }; me.hop.dip = 1; }; me.act = null;
      if (this.phase === 'hold') {
        if (st.air || st.dip) { m.arm = 'two'; b.x += -b.x * k; b.y += (1.15 - b.y) * k; b.z += (.34 - b.z) * k; }
        else { const f = this.beat; this.beat += dt / (me.speed > 3 ? .48 : .58); const w = Math.abs(2 * (this.beat % 1) - 1); if (Math.floor(f + .5) !== Math.floor(this.beat + .5)) sound.play.land(); b.x += (-.31 - b.x) * k; b.z += ((me.speed > 3 ? .62 : me.speed > 1 ? .48 : .38) - b.z) * k; b.y += (BALL + .02 + .8 * w * (2 - w) - b.y) * Math.min(1, dt * 30); m.arm = 'dribble'; g.ball.rotateX(dt * 5); }
      } else if (this.phase === 'gather') { hold(); turn(this.aimAt); m.arm = 'shoot'; if (u > .06) dip(); b.x += (-.05 - b.x) * k; b.y += (.98 - b.y) * k; b.z += (.34 - b.z) * k; if (u > .3) { this.phase = 'jump'; this.t = 0; } }
      else if (this.phase === 'jump') {
        hold(); turn(this.aimAt); m.arm = 'shoot'; const q = ez(u / .27), v = ez((u - .25) / .15); b.set(-.05 - .07 * q, .98 + .76 * q + .36 * v, .34 - .06 * q + .12 * v - .06 * Math.sin(Math.PI * q)); if (u < .05) dip(); if (u > .17 && !this.up) { this.up = true; st.air = true; st.vy = 2.8; }
        if (u > .39) { const H = this.aimAt, d = Math.hypot(H.x - me.pos.x, H.z - me.pos.z), a = rnd(0, 6.28), c = V().copy(H); g.out(this, b, g.ball.position); g.made = Math.random() < cl(1.0 - .075 * d, .06, .9); if (!g.made) { c.x += Math.cos(a) * .24; c.z += Math.sin(a) * .24; } c.y += g.made ? .02 : BALL; g.goal = H; g.far = H.x * g.side < 0; g.toss(c, H.y + rnd(.9, 1.2) + d * .05); g.set('shot'); this.shot = g; this.g = null; this.phase = 'follow'; this.t = 0; this.up = false; sound.play.throw(); }
      } else if (this.phase === 'pass') {
        const p = this.to; hold(); turn(p.pos); p.lookAt = g.ball.position; m.arm = 'two'; const push = ez((u - .22) / .16); b.x += -b.x * k; b.y += (1.12 + .12 * push - b.y) * k; b.z += (.34 + .26 * push - b.z) * (push ? 1 : k);
        if (u > .38) { const B = g.ball.position; g.out(this, b, B); const c = g.out(p, V().set(0, 1.15, .4), V()); p.pace = p.speed = 0; g.toss(c, Math.max(B.y, c.y) + .3 + .045 * Math.hypot(c.x - B.x, c.z - B.z)); g.mate = p; g.far = false; g.set('ball'); this.g = null; this.phase = ''; sound.play.throw(); }
      }
      if (this.g) g.out(this, b, g.ball.position);
    }
    if (this.phase === 'follow') { m.arm = 'follow'; me.lookAt = this.shot?.ball.position || this.aimAt; if (this.t > .6 || (this.t > .3 && st.v > .4)) this.phase = ''; }
    if (m.arm && m.arm !== m.now) { m.old = m.now; m.now = m.arm; m.mix = 0; } m.mix = Math.min(1, m.mix + dt / .16); if (m.arm) { me.pose = 'ball'; me.last = 'ball'; if (m.arm !== 'dribble') me.poseK = Math.max(me.poseK, .6); }
  }
  // once a frame, after the others: a loose ball at your feet is yours when you play along
  watch() {
    if (!this.ctx?.here()) return; this.wire(); if (!this.who) return; if (this.on && !this.g && !this.phase) for (const g of this.groups) if (g.state === 'loose' && g.t > .35 && this.near(g) < .8 && g.ball.position.y < this.D.y + 1.6) { this.take(g); break; }
    const hid = i => document.getElementById(i)?.hidden !== false; this.show(this.phase === 'hold' && !hid('act') && hid('menu') && hid('map') && hid('log') && !this.ctx.st.photo);
  }
}
const FAR = V().set(1e4, 0, 1e4);
// D: { y: level of the floor, x: distance of the two rings from the middle, ring: their height over the floor, bounds }
export async function hoops(R, ids, me, low, D) {
  const pick = (k, L) => L.split(' ').map(n => `${k}ale_Adult_${n}`).filter(i => ids.includes(i) && i !== me), M = pick('M', '02 16 12 01 04'), F = pick('Fem', '12 03 14 17'), out = [];      // the ones in flat shoes
  for (const [side, L, n, white] of [[1, M, low ? 2 : 4, true], [-1, F, low ? 2 : 3, false]]) { const g = []; for (let i = 0; i < n; i++) { const p = await Person.make(L[i % L.length], R.scene); p.root.visible = false; kit(p, [3, 11, 24, 5, 12, 21, 33][i + (side < 0 ? 4 : 0)], white); p.mesh.castShadow = !low; g.push(p); } out.push(new Group(g, R.scene, side, V().set(side * D.x, D.y + D.ring, 0), D.y, D.bounds)); }
  const user = new User(out, D), all = out.flatMap(g => g.L); for (const g of out) { g.user = user; g.all = all; }
  return { groups: out, user, update(dt, P) { dt = Math.min(dt, .05); user.watch(dt); for (const g of out) g.update(dt, P); }, hit: (x, z, y, from) => out.some(g => g.L.some(p => { const d = Math.hypot(p.pos.x - x, p.pos.z - z); return d < .5 && Math.abs(p.pos.y - y) < 1.5 && !(from && Math.hypot(p.pos.x - from.x, p.pos.z - from.z) < d + .001); })) };
}
