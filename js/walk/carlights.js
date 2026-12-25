// Light from vehicles: beams on the road after dark, and a glow round lamps, brake lights and turn signals.
import * as THREE from 'three';

const M = new THREE.Matrix4(), C = new THREE.Color(), CAP = 420;
export class CarLights {
  constructor(W, fleet) {
    this.w = W; this.at = {}; for (const [k, G] of Object.entries(fleet.geo)) this.at[k] = CarLights.lamps(G[0], fleet.half(k));
    const g = new THREE.PlaneGeometry(1, 1), mk = (geo, n, vs, fs) => { const o = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `varying vec2 u; varying vec3 c; void main(){ u = uv * 2. - 1.; c = instanceColor; ${vs} }`, fragmentShader: `varying vec2 u; varying vec3 c; void main(){ ${fs} }`, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -20 }), n); o.setColorAt(0, C); o.count = 0; o.frustumCulled = false; o.renderOrder = 3; W.group.add(o); return o; };
    // the glow is drawn a little nearer than the lamp, so that the body of the car does not cut it in half
    this.glow = mk(g, CAP, 'vec4 p = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.); p.xyz *= 1. - min(.5, .35 / max(.4, -p.z)); p.xy += position.xy * instanceMatrix[0][0]; gl_Position = projectionMatrix * p;', 'float d = max(0., 1. - length(u)); gl_FragColor = vec4(c * (d * d * d * 1.4 + d * .10), 1.);');
    this.beam = mk(g.clone().rotateX(-Math.PI / 2), 60, 'gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);', 'float x = u.x * .5 + .5, w = .22 + .78 * x, e = u.y / w, a = exp(-e * e * 3.2) * smoothstep(1., .7, abs(u.y)) * smoothstep(0., .10, x) * pow(1. - x, 1.5); gl_FragColor = vec4(c * a, 1.);');
  }
  // where the lamps are, from the parts of the model: 4 headlight, 5 tail light
  static lamps(g, [hl, hw]) {
    const P = g.attributes.position, T = g.attributes.part, S = { 4: [0, 0, 0, 0], 5: [0, 0, 0, 0] }; for (let i = 0; i < P.count; i++) { const k = Math.round(T.getW(i) * 255) % 16, x = P.getX(i), z = Math.abs(P.getZ(i)); if (!S[k] || (k === 4 ? x < hl * .5 : x > -hl * .5) || z < hw * .35) continue; const s = S[k]; s[0] += x; s[1] += P.getY(i); s[2] += z; s[3]++; }
    const f = (s, d) => s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : d; return { h: f(S[4], [hl - .1, .75, hw * .72]), t: f(S[5], [-hl + .08, .9, hw * .8]) };
  }
  update(cars, cam, t) {
    const W = this.w, night = Math.max(W.u.night.value, Math.min(.55, W.u.rain.value * 1.6)), blink = t * 1.5 % 1 < .55; let n = 0, b = 0;
    const put = (x, y, z, s, r, g, bl) => { if (n >= CAP) return; M.makeScale(s, s, s).setPosition(x, y, z); this.glow.setMatrixAt(n, M); this.glow.setColorAt(n++, C.setRGB(r, g, bl)); };
    for (const c of cars) {
      const dx = cam.x - c.x, dz = cam.z - c.z, d = Math.hypot(dx, dz); if (d > 330) continue; const dim = 1 - .75 * Math.max(0, Math.min(1, (d - 60) / 220)); const A = this.at[c.kind], f = (dx * c.ux + dz * c.uz) / Math.max(d, 1), k = 1 + Math.min(.5, d / 160), sp = Math.sin(c.pitch), P = ([x, y, z], s) => [c.x + c.ux * x - c.uz * z * s, c.y + .02 + y + sp * x, c.z + c.uz * x + c.ux * z * s];
      for (const s of [1, -1]) {
        const on = blink && c.sig === s; if (f > .05) { const [x, y, z] = P(A.h, s); if (night > .06) { const e = night * Math.min(1, f * 1.6); put(x, y, z, .95 * k, 1.5 * e * dim, 1.35 * e * dim, 1.1 * e * dim); } if (on) put(x, y - .04, z, .7 * k, 1.5, .62, .03); }
        if (f < .15) { const [x, y, z] = P(A.t, s); if (c.brake) put(x, y, z, .75 * k, 1.35, .05, .03); else if (night > .06) put(x, y, z, .42 * k, .7 * night, .02, .015); if (on) put(x, y + .03, z, .75 * k, 1.5, .62, .03); }
      }
      if (night > .1 && d < 150 && b < 60) { const L = 17, m = A.h[0] + L / 2 - .3; M.makeBasis(new THREE.Vector3(c.ux * L, sp * L, c.uz * L), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-c.uz * 8, 0, c.ux * 8)).setPosition(c.x + c.ux * m, c.y + .07 + sp * m, c.z + c.uz * m); this.beam.setMatrixAt(b, M); this.beam.setColorAt(b++, C.setRGB(.34, .31, .25).multiplyScalar(Math.min(1, night))); }
    }
    for (const [o, k] of [[this.glow, n], [this.beam, b]]) { o.count = k; o.visible = k > 0; if (k) { o.instanceMatrix.needsUpdate = true; o.instanceColor.needsUpdate = true; } }
  }
}
