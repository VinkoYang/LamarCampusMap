// What you see through the glass of a room is the campus itself: the room has a true place in the world, and each frame draws the
// campus from there first, cut off at the glass so the walls of the building do not stand in the way, and then the room on top.
import * as THREE from 'three';

const KEYS = ['at', 'height', 'stand', 'floor', 'blocked', 'under', 'grassAt', 'roadAt', 'mover', 'placeTrees', 'lid'], V = () => new THREE.Vector3(), a = V(), n = V(), d = V(), q = V(), pl = new THREE.Plane(), v4 = new THREE.Vector4(), S = V();
// room → world: the point (x, z) of the room sits at (X, Y, Z) and the room is turned by yaw
export const place = (x, z, X, Y, Z, yaw) => new THREE.Matrix4().makeRotationY(yaw).setPosition(X, Y, Z).multiply(new THREE.Matrix4().makeTranslation(-x, 0, -z));

export class Outside {
  constructor(R, scene, W) { this.R = R; this.scene = scene; this.w = W; this.cam = new THREE.PerspectiveCamera(60, 1, .1, 7000); this.eye = V(); }
  // the pane that fills most of the view: { m, x, z, nx, nz, y, w, cut }
  pick(o, cam, not) {
    cam.getWorldDirection(d); let b = null, B = .02; for (const g of o.glass || []) { if (not && g.nx * not.nx + g.nz * not.nz > .7) continue; const dx = g.x - cam.position.x, dz = g.z - cam.position.z, f = dx * g.nx + dz * g.nz; if (f < .05 || Math.abs((g.y ?? 2) - cam.position.y) > 7) continue; const l = Math.hypot(dx, dz), side = Math.max(0, Math.abs(dx * g.nz - dz * g.nx) - g.w / 2), near = Math.hypot(f, side) || .1, ux = (dx + g.nz * Math.min(g.w / 2, Math.abs(dx * g.nz - dz * g.nx)) * -Math.sign(dx * g.nz - dz * g.nx)), uz = (dz - g.nx * Math.min(g.w / 2, Math.abs(dx * g.nz - dz * g.nx)) * -Math.sign(dx * g.nz - dz * g.nx)), c = Math.max((dx * d.x + dz * d.z) / l, (ux * d.x + uz * d.z) / (Math.hypot(ux, uz) || 1)); if (c < .15) continue; const s = g.w * f / near / near * c * c; if (s > B) { B = s; b = g; } } return b;
  }
  // let fn run with the outdoor answers of the world
  free(rooms, fn) { const W = this.w, keep = {}, solid = W.solid; for (const k of KEYS) { keep[k] = W[k]; delete W[k]; } W.solid = rooms.solid; try { fn(); } finally { Object.assign(W, keep); W.solid = solid; } }
  draw(rooms, o, cam, live) {
    const g = this.via || this.pick(o, cam), c = this.cam; if (!g) { if (o.scene.background !== o.dark) o.scene.background = o.dark; return false; }
    c.fov = cam.fov; c.aspect = cam.aspect; c.updateProjectionMatrix(); c.matrixAutoUpdate = false; c.matrix.multiplyMatrices(g.m, cam.matrixWorld); c.matrix.decompose(c.position, c.quaternion, S); c.updateMatrixWorld(true); c.getWorldDirection(d); c.dx = d.x; c.dz = d.z; c.wide = Math.tan(c.fov * Math.PI / 360) * c.aspect * 1.15;
    a.set(g.x + g.nx * (g.cut || 0), 0, g.z + g.nz * (g.cut || 0)).applyMatrix4(g.m); n.set(g.nx, 0, g.nz).transformDirection(g.m); this.eye.copy(a).addScaledVector(n, 1); this.free(rooms, () => live(this.eye, c));
    o.scene.background = null; this.clip(c, g); this.R.render(this.scene, c);
    // at a corner you look out of two walls at once: the other one gets a picture of its own, on its part of the screen only
    const h = this.pick(o, cam, g), A = h && this.span(o, cam, h), B = A && this.span(o, cam, g); if (!A) return true; if (B) { if (A[0] >= B[0] && A[1] <= B[1]) return true; if (A[0] < B[0]) A[1] = Math.min(A[1], B[0]); else A[0] = Math.max(A[0], B[1]); } if (A[1] - A[0] < .01) return true;
    c.updateProjectionMatrix(); this.clip(c, h); const R = this.R, T = R.getRenderTarget(), z = T ? T : R.getDrawingBufferSize(this.size ||= new THREE.Vector2()), W = T ? T.width : z.x, H = T ? T.height : z.y, k = T ? 1 : R.getPixelRatio(), x0 = Math.floor((A[0] + 1) / 2 * W), w = Math.ceil((A[1] + 1) / 2 * W) - x0;
    if (T) { T.scissor.set(x0, 0, w, H); T.scissorTest = true; R.setRenderTarget(T); } else { R.setScissor(x0 / k, 0, w / k, H / k); R.setScissorTest(true); } const sh = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false; R.render(this.scene, c); R.shadowMap.autoUpdate = sh; if (T) { T.scissorTest = false; T.scissor.set(0, 0, W, H); R.setRenderTarget(T); } else R.setScissorTest(false); return true;
  }
  // the columns of the screen, from -1 to 1, that the panes facing the way of g take
  span(o, cam, g) {
    let x0 = 1, x1 = -1; const e = cam.matrixWorldInverse.elements, f = 1 / (Math.tan(cam.fov * Math.PI / 360) * cam.aspect); for (const p of o.glass) { if (p.nx * g.nx + p.nz * g.nz < .7 || (p.x - cam.position.x) * p.nx + (p.z - cam.position.z) * p.nz < .05) continue; const Q = [-1, 1].map(s => { const x = p.x + p.nz * s * p.w / 2, z = p.z - p.nx * s * p.w / 2; return [e[0] * x + e[4] * cam.position.y + e[8] * z + e[12], -(e[2] * x + e[6] * cam.position.y + e[10] * z + e[14])]; }); if (Q[0][1] < .1 && Q[1][1] < .1) continue; for (const i of [0, 1]) if (Q[i][1] < .1) { const t = (.1 - Q[i][1]) / (Q[1 - i][1] - Q[i][1]); Q[i] = [Q[i][0] + (Q[1 - i][0] - Q[i][0]) * t, .1]; } for (const q of Q) { x0 = Math.min(x0, q[0] / q[1] * f); x1 = Math.max(x1, q[0] / q[1] * f); } }
    x0 = Math.max(-1, x0); x1 = Math.min(1, x1); return x1 > x0 ? [x0, x1] : null;
  }
  clip(c, g) {
    a.set(g.x + g.nx * (g.cut || 0), 0, g.z + g.nz * (g.cut || 0)).applyMatrix4(g.m); n.set(g.nx, 0, g.nz).transformDirection(g.m);
    // slanted near plane on the glass, after Lengyel
    pl.setFromNormalAndCoplanarPoint(n, a).applyMatrix4(c.matrixWorldInverse); v4.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); const P = c.projectionMatrix, e = P.elements; q.set(0, 0, 0); const x = (Math.sign(v4.x) + e[8]) / e[0], y = (Math.sign(v4.y) + e[9]) / e[5], w = (1 + e[10]) / e[14]; v4.multiplyScalar(2 / (v4.x * x + v4.y * y - v4.z + v4.w * w)); e[2] = v4.x; e[6] = v4.y; e[10] = v4.z + 1; e[14] = v4.w; c.projectionMatrixInverse.copy(P).invert();
  }
}
