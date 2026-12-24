// Road bridges: decks, parapets, piers and end walls. Outlines and heights are measured (lidar, tools/lots.py DECKS);
// ends: middle and half width of the street that each approach narrows to, [west, east], from OpenStreetMap. Pier places, rails and girders are drawn by the usual way such bridges are built.
import * as THREE from 'three';

const D = [
  { n: 'East Lavaca Street', c: [-51, 694.5], d: [.99989, -.015], left: [-37, 24.6], right: [-23.6, 39], w: [-9.5, 9.4], z: [6.97, 7.1, 7.33, 7.54, 7.64, 7.66, 7.61, 7.48, 7.24, 7.04], lines: [[-6.6, 0], [-3.3, 0], [.05, 2], [3.4, 0], [6.7, 0]], ramp: 14, ends: [[.2, 7.4], [.9, 5.5]], girder: .95, rail: 1, piers: [.5], med: [3.75, -.97], walk: 1 },
  { n: 'Virginia Avenue', c: [392, 161], d: [.97015, .2425], left: [-23.3, 14.8], right: [-15.2, 22.7], w: [-9.5, 9.3], z: [7.03, 7.15, 7.28, 7.36, 7.39, 7.39, 7.33, 7.22, 7.06, 6.92], lines: [[-6.4, 1], [0, 2], [6.3, 1]], ramp: 12, ends: [[2, 5], [.3, 5]], girder: .8, rail: 1, piers: [.5], med: [-1.6, -.457], walk: 1 },
  { n: 'US 69 westbound', c: [509, -846], d: [.99523, .0976], left: [-114.1, 113.1], right: [-114.1, 113.1], w: [-6.85, 7.45], z: [13.49, 13.87, 14.12, 14.26, 14.3, 14.24, 14.07, 13.8, 13.41, 12.93], lines: [[-3.4, 3], [.25, 0], [3.9, 1]], ramp: 16, ends: [[-.85, 5.5], [.42, 5.5]], girder: 1.5, piers: [.115, .24, .365, .49, .615, .74, .865], hwy: 1 },
  { n: 'US 69 eastbound', c: [511, -869], d: [.99518, .0981], left: [-114, 113], right: [-114, 113], w: [-6.25, 6.35], z: [13.51, 13.88, 14.13, 14.27, 14.32, 14.26, 14.1, 13.82, 13.44, 12.95], lines: [[-3.9, 1], [-.25, 0], [3.4, 3]], ramp: 16, ends: [[.62, 5.5], [1.18, 5.5]], girder: 1.5, piers: [.115, .24, .365, .49, .615, .74, .865], hwy: 1 },
];
const top = (k, t) => { const u = Math.max(0, Math.min(8.999, t * 10 - .5)), i = u | 0; return k.z[i] + (k.z[i + 1] - k.z[i]) * (u - i); };
export class Bridges {
  constructor(world) {
    this.w = world; world.bridges = this; world.decks ||= []; const G = this.group = new THREE.Group(); world.group.add(G); this.D = D;
    const con = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92 }), tar = this.tar(world); world.snowy?.(con);
    for (const k of D) {
      const [dx, dy] = k.d, [b0, b1] = k.w, L0 = k.left[1] - k.left[0], at = (t, b) => { const s = (b - b0) / (b1 - b0), a0 = k.right[0] + (k.left[0] - k.right[0]) * s, a1 = k.right[1] + (k.left[1] - k.right[1]) * s, a = t < 0 ? a0 + t * L0 : t > 1 ? a1 + (t - 1) * L0 : a0 + (a1 - a0) * t; return [k.c[0] + dx * a - dy * b, -(k.c[1] + dy * a + dx * b)]; };
      const e = k.ramp / L0, G0 = (t, b) => { const [x, z] = at(t, b); return world.height(x, z); };
      const H = (t, b) => { const side = Math.min(b - b0, b1 - b), curb = .0; if (t >= 0 && t <= 1) return top(k, t) + curb; const f = t < 0 ? -t / e : (t - 1) / e, s = f * f * (3 - 2 * f); return Math.max(top(k, t < 0 ? 0 : 1) * (1 - s) + (G0(t, b) + .05) * s, G0(t, b) + .07 - .02 * s); };
      // the surface, with a coordinate in metres across and along
      const P = [], U = [], I = [], nb = 9, ts = []; for (let i = 0; i <= 6; i++) ts.push(-e + e * i / 6); const m = Math.ceil(L0 / 5); for (let i = 1; i < m; i++) ts.push(i / m); for (let i = 0; i <= 6; i++) ts.push(1 + e * i / 6);
      const mid = k.lines.find(l => k.hwy ? l[1] === 0 : l[1] === 2)[0], nc = nb + 2;
      ts.forEach((t, i) => { const f = t < 0 ? -t / e : t > 1 ? (t - 1) / e : 0, s = f * f * (3 - 2 * f), [c, w] = k.ends[t < .5 ? 0 : 1], l = b0 + (c - w - b0) * s, r = b1 + (c + w - b1) * s;      // the approach narrows to the street and its lines run into the street's own
        for (let j = -1; j <= nb; j++) { const J = Math.max(0, Math.min(nb - 1, j)), skirt = J !== j && f > 0, b = l + (r - l) * J / (nb - 1) + (skirt ? Math.sign(j) * .9 : 0), [x, z] = at(t, b); P.push(x, skirt ? Math.min(H(t, b), G0(t, b) - .15) : H(t, b) + .02, z); U.push(b - (c - mid) * s, t * L0); if (i && j >= 0) { const q = i * nc + j + 1; I.push(q - nc - 1, q - nc, q - 1, q - nc, q, q - 1); } } });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('ab', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; g.setIndex(I); g.computeVertexNormals(); }
      const s = new THREE.Mesh(g, tar(k, L0)); s.receiveShadow = true; s.castShadow = true; G.add(s);
      // solid parts: swept boxes [b from, b to, from the top down, to] in metres
      const V = [], N = [], C = [], col = new THREE.Color(), quad = (a, b, c, d) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; for (const p of [a, b, c, a, c, d]) { V.push(...p); N.push(n[0] / l, n[1] / l, n[2] / l); C.push(col.r, col.g, col.b); } };
      const hexa = (f, p0, p1) => { for (const [i, j] of [[0, 1], [1, 2], [2, 3], [3, 0]]) quad(p0[i], p0[j], p1[j], p1[i]); if (f & 1) quad(p0[3], p0[2], p0[1], p0[0]); if (f & 2) quad(p1[0], p1[1], p1[2], p1[3]); };
      const sweep = (t0, t1, n, b, c, y0, y1, colr) => { col.set(colr); const sec = t => { const A = at(t, b), B = at(t, c), h = H(t, b), i = H(t, c); return [[A[0], h + y1, A[1]], [B[0], i + y1, B[1]], [B[0], i + y0, B[1]], [A[0], h + y0, A[1]]]; }; let p = sec(t0); for (let i = 1; i <= n; i++) { const q = sec(t0 + (t1 - t0) * i / n); hexa((i === 1) + 2 * (i === n), p, q); p = q; } };
      const pale = '#c6c1b4', grey = '#aaa69b', dark = '#8d8a81', seg = Math.ceil(L0 / 7), pe = k.hwy ? 0 : .06;
      sweep(0, 1, seg, b0, b1, -.28, -.005, grey);                                                      // slab
      const ng = Math.round((b1 - b0) / 2.1); for (let i = 0; i < ng; i++) { const b = b0 + .55 + (b1 - b0 - 1.1) * i / (ng - 1); sweep(.002, .998, seg, b - .2, b + .2, -.28 - k.girder, -.28, dark); sweep(.002, .998, seg, b - .36, b + .36, -.28 - k.girder, -.28 - k.girder + .18, dark); }
      for (const [b, c, q] of [[b0, b0 + .34, 1], [b1 - .34, b1, -1]]) { sweep(-pe, 1 + pe, seg, b, c, -.05, k.hwy ? .86 : .72, pale); if (k.walk) sweep(0, 1, seg, q > 0 ? c : b - 1.5, q > 0 ? c + 1.5 : b, -.02, .15, pale);
        if (k.rail) { const mid = (b + c) / 2; sweep(-pe, 1 + pe, seg, mid - .04, mid + .04, 1.05, 1.13, '#4a4e52'); const np = Math.round(L0 / 2.4); for (let i = 0; i <= np; i++) { const t = -pe + (1 + 2 * pe) * i / np, w = .05 / L0; sweep(t - w, t + w, 1, mid - .05, mid + .05, .7, 1.08, '#4a4e52'); } }
        const m = Math.ceil(L0 / 12); for (let i = 0; i < m; i++) { const p = at(-pe + (1 + 2 * pe) * i / m, (b + c) / 2), r = at(-pe + (1 + 2 * pe) * (i + 1) / m, (b + c) / 2), y = H((i + .5) / m, b); world.solid.line(p[0], p[1], r[0], r[1], .2, y - .9, y + 3); } }
      // end walls: from the ground up to the girders
      for (const [t, q] of [[0, 1], [1, -1]]) { col.set(grey); const w = 1.0 / L0, A = [], B = []; for (const [T, O] of [[t - q * w * .2, A], [t + q * w, B]]) { const a = at(T, b0 - .1), b = at(T, b1 + .1), y = top(k, t) - .3, lo = Math.min(G0(t + q * 4 / L0, 0), G0(t, 0)) - 2; O.push([a[0], y, a[1]], [b[0], y, b[1]], [b[0], lo, b[1]], [a[0], lo, a[1]]); } hexa(3, A, B); }
      // piers: a beam across and round columns
      for (let t of k.piers) {
        if (k.hwy) for (const q of [0, .02, -.02, .035, -.035, .05, -.05]) { const o = [-4, 0, 4].every(b => { const [x, z] = at(t + q, b); return !world.roadAt(x, z) && !world.roadAt(x + 2, z) && !world.roadAt(x - 2, z); }); if (o) { t += q; break; } }
        // under the town bridges the row of columns follows the strip between the two carriageways, which cross at an angle
        const mid = b => { if (!k.med) return t; const s = (b - b0) / (b1 - b0), a0 = k.right[0] + (k.left[0] - k.right[0]) * s, a1 = k.right[1] + (k.left[1] - k.right[1]) * s, T = a => (a - a0) / (a1 - a0), m = k.med[0] + k.med[1] * b, road = a => world.roadAt(...at(T(a), b)); let best = null; for (let c = m - 6; c < m + 6; c += .25) { if (road(c)) continue; let e = c; while (e < m + 8 && !road(e + .25)) e += .25; if (e < m + 8 && (!best || Math.abs((c + e) / 2 - m) < Math.abs(best - m))) best = (c + e) / 2; c = e + .25; } return T(best ?? m); }, A = mid(b0 + 1.8), B = mid(b1 - 1.8), row = b => A + (B - A) * (b - b0 - 1.8) / (b1 - b0 - 3.6);
        const y = top(k, t) - .28 - k.girder, w = .55 / L0; col.set(grey); const sec = T => { const a = at(T + row(b0 + .5), b0 + .5), b = at(T + row(b1 - .5), b1 - .5); return [[a[0], y, a[1]], [b[0], y, b[1]], [b[0], y - 1, b[1]], [a[0], y - 1, a[1]]]; }; hexa(3, sec(-w), sec(w));
        const n = k.hwy ? 3 : 5; for (let i = 0; i < n; i++) { const b = b0 + 1.8 + (b1 - b0 - 3.6) * i / (n - 1), [x, z] = at(row(b), b), lo = world.height(x, z) - .6, r = .46, S = 14; for (let j = 0; j < S; j++) { const p = j / S * 6.2832, q = (j + 1) / S * 6.2832, X = a => x + Math.cos(a) * r, Z = a => z + Math.sin(a) * r; quad([X(q), lo, Z(q)], [X(p), lo, Z(p)], [X(p), y - 1, Z(p)], [X(q), y - 1, Z(q)]); } world.solid.round(x, z, r, -50, y - 1); }
      }
      const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); const M = new THREE.Mesh(o, con); con.side = THREE.DoubleSide; M.castShadow = M.receiveShadow = true; G.add(M);
      // for feet and wheels
      const bm = (b0 + b1) / 2; for (let i = 0; i + 1 < ts.length; i++) { const p = at(ts[i], bm), q = at(ts[i + 1], bm); world.decks.push({ a: [p[0], H(ts[i], bm) + .02, p[1]], b: [q[0], H(ts[i + 1], bm) + .02, q[1]], w: b1 - b0, road: 1 }); }
      k.at = at; k.H = H; k.e = e; k.L = L0;
    }
    world.deckAt = (x, z, ux, uz) => this.deck(x, z, ux, uz);
  }
  // height of the bridge road under a car that drives along it, or undefined
  deck(x, z, ux, uz) {
    for (const k of D) { const X = x - k.c[0], Y = -z - k.c[1], a = X * k.d[0] + Y * k.d[1], b = Y * k.d[0] - X * k.d[1]; if (b < k.w[0] - .5 || b > k.w[1] + .5 || Math.abs(ux * k.d[0] - uz * k.d[1]) < .72) continue;
      const s = (b - k.w[0]) / (k.w[1] - k.w[0]), a0 = k.right[0] + (k.left[0] - k.right[0]) * s, a1 = k.right[1] + (k.left[1] - k.right[1]) * s, t = a < a0 ? (a - a0) / k.L : a > a1 ? 1 + (a - a1) / k.L : (a - a0) / (a1 - a0); if (t < -k.e || t > 1 + k.e) continue; return k.H(t, b) + .02; }
    return undefined;
  }
  over(x, z) { return D.some(k => { const X = x - k.c[0], Y = -z - k.c[1], a = X * k.d[0] + Y * k.d[1], b = Y * k.d[0] - X * k.d[1]; return b > k.w[0] - 3 && b < k.w[1] + 3 && a > Math.min(k.left[0], k.right[0]) && a < Math.max(k.left[1], k.right[1]); }); }
  tar(world) {
    return (k, L) => { const m = new THREE.MeshStandardMaterial({ roughness: .95 }); m.onBeforeCompile = s => { s.uniforms.uSnow = world.u.snow; s.uniforms.uWet = world.u.wet;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 ab; varying vec2 vA; varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvA = ab; vW = position;');
      const lines = k.lines.map(([b, t]) => t === 2 ? `li(${b.toFixed(2)} - .13, 0.); yl = max(yl, l); l = 0.; li(${b.toFixed(2)} + .13, 0.); yl = max(yl, l); l = 0.;` : t === 3 ? `li(${b.toFixed(2)}, 0.); yl = max(yl, l); l = 0.;` : `li(${b.toFixed(2)}, ${t === 1 ? '0.' : '1.'}); wl = max(wl, l); l = 0.;`).join(' ');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vA; varying vec3 vW; uniform float uSnow, uWet; float h2(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); } float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          float g = vn(vW.xz * 60.) * .5 + vn(vW.xz * 130.) * .5, on = smoothstep(-.4, .0, vA.y) * smoothstep(${(L + .4).toFixed(1)}, ${L.toFixed(1)}, vA.y); float wide = vn(vW.xz * .07) * .6 + vn(vW.xz * .31) * .4, grit = mix(.5, vn(vW.xz * 58.) * .5 + vn(vW.xz * 131.) * .5, 1. - smoothstep(4., 26., length(vViewPosition))); vec3 a = mix(vec3(.122, .121, .118), vec3(.205, .200, .190), wide) * (.76 + .48 * grit), c = vec3(${k.hwy ? '.40, .385, .35' : '.27, .265, .25'}); vec3 q = mix(a, c * (.75 + .5 * g) * (.88 + .24 * vn(vW.xz * .4)), on);
          q *= 1. - .13 * on * (exp(-pow(abs(abs(fract((vA.x + 20.) / 3.6) - .5) - .22) * 9., 2.)));       // darker where wheels run
          q *= 1. - .5 * on * smoothstep(.12, .03, abs(mod(vA.y, ${k.hwy ? '28.4' : '19.'}) - .5)); float l = 0., yl = 0., wl = 0., fw = fwidth(vA.x);
          #define li(B, D) l = (1. - smoothstep(.06, .06 + fw, abs(vA.x - (B)))) * (D > .5 ? step(fract(vA.y / 12.), .25) : 1.)
          ${lines}
          ${k.hwy ? '' : `{ float f = smoothstep(-5., -4.6, vA.y) * smoothstep(${(L + 5).toFixed(1)}, ${(L + 4.6).toFixed(1)}, vA.y); yl *= f; wl *= f; }`}
          q = mix(q, vec3(.62, .40, .05), yl * .85); q = mix(q, vec3(.72), wl * .85); q *= 1. - .35 * uWet; diffuseColor.rgb = mix(q, vec3(.82, .85, .9), uSnow * .75);`); }; m.customProgramCacheKey = () => 'deck' + k.n; return m; };
  }
}
