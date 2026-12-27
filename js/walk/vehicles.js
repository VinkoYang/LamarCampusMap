// Cars and buses: shapes from data/walk/vehicles.bin (tools/build_vehicles.py) and their material.
import * as THREE from 'three';
import { watch, take } from './inview.js'; import { rows } from './ownmat.js';

export const KINDS = ['crossover', 'threerow', 'bigsuv', 'fourbyfour', 'fullpickup', 'midpickup', 'midsedan', 'compact', 'evsedan', 'evcross', 'muscle', 'minivan', 'workvan', 'police', 'taxi'];
const MIX = [['crossover', .20], ['threerow', .09], ['bigsuv', .07], ['fourbyfour', .055], ['fullpickup', .17], ['midpickup', .065], ['midsedan', .115], ['compact', .095], ['evsedan', .03], ['evcross', .035], ['muscle', .035], ['minivan', .03], ['workvan', .012], ['police', .003], ['taxi', .003]];      // by feel, not a count of real cars
export const kindOf = r => { for (const [k, w] of MIX) if ((r -= w) < 0) return k; return 'crossover'; };
// light, middle and dark paints; parked cars pick from the group that fits how bright the car is in the aerial photo
export const TONES = { light: ['#f4f4f1', '#f4f4f1', '#eeeeea', '#f7f6f0', '#c9ccce', '#b4b8bb', '#d8c9a4'], mid: ['#c4141c', '#d11f26', '#a50f18', '#1450b4', '#1f6fd0', '#0f3f94', '#8f959a', '#6d7378', '#c9ccce', '#8f959a', '#c4141c', '#1450b4', '#d8601c', '#7f9fb4'], dark: ['#0b0c0e', '#0b0c0e', '#0b0c0e', '#101215', '#25282c', '#3a3e43', '#0d2350', '#12337a', '#5c0c14', '#7d0f18', '#16331f'] };
export const PAINT = [...TONES.light.slice(0, 6), ...TONES.mid.slice(0, 11), ...TONES.dark.slice(0, 9)];
export const paintOf = k => k === 'police' ? '#e8e8e6' : k === 'taxi' ? '#e2ae1c' : k === 'workvan' && Math.random() < .7 ? '#f2f2ee' : PAINT[Math.random() * PAINT.length | 0];

export class Fleet {
  constructor(world, head, bin) {
    this.w = world; this.head = head; this.geo = {};
    for (const [k, h] of Object.entries(head)) this.geo[k] = h.lods.map(l => {
      const g = new THREE.BufferGeometry(), a = new Int16Array(bin, l.at, l.v * 4), p = new Float32Array(l.v * 3); for (let i = 0; i < l.v; i++) for (let j = 0; j < 3; j++) p[3 * i + j] = a[4 * i + j] / 1000;
      g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int8Array(bin, l.at + l.v * 8, l.v * 4), 4), 3, 0, true)); g.setAttribute('part', new THREE.BufferAttribute(new Uint8Array(bin, l.at + l.v * 12, l.v * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin, l.at + l.v * 16, l.i), 1)); return g;
    });
    this.mat = {}; for (const k of Object.keys(head)) this.mat[k] = [carMaterial(world, head[k].wheels, false), carMaterial(world, head[k].wheels, true)];
  }
  half(k) { return this.head[k].half; }
  // one drawing group per kind and detail level; `move` ones roll their wheels and light their lamps
  set(n, move, shadow) {
    const L = {}; for (const k of KINDS) L[k] = this.geo[k].map((g, i) => { const G = g.clone(); if (move) G.setAttribute('go', new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2).setUsage(THREE.DynamicDrawUsage)); const m = new THREE.InstancedMesh(G, this.mat[k][move ? 1 : 0], n); m.setColorAt(0, new THREE.Color()); m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = shadow && i < 2; m.customDepthMaterial = rows; m.receiveShadow = i < 2; this.w.group.add(m); return m; });
    return L;
  }
  one(k) { const G = this.geo[k][0], m = new THREE.Mesh(G, carMaterial(this.w, this.head[k].wheels, true, true)); m.castShadow = m.receiveShadow = true; this.w.group.add(m); return m; }
}
// the lists are written: which of them are drawn is settled every frame, in inview.js
export function done(set, n) { for (const k of KINDS) set[k].forEach((m, i) => take(m.list ||= watch([m], 'go'), n[k][i])); }
export const zero = () => Object.fromEntries(KINDS.map(k => [k, [0, 0, 0]]));

// parts: 0 paint 1 glass 2 black 3 bright metal 4 headlight 5 tail light 6 fixed colour; + 16 per wheel pair
export function carMaterial(world, wheels, move, single) {
  const m = new THREE.MeshStandardMaterial({ roughness: .3, metalness: .1, side: single ? THREE.FrontSide : THREE.DoubleSide });
  m.userData.go = { value: new THREE.Vector2() };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uTop: world.u.skyTop, uLow: world.u.skyLow, uNight: world.u.night, uSnow: world.u.snow, uGo: m.userData.go, uWh: { value: wheels.map(w => new THREE.Vector2(w[0], w[1])) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 part; ${move && !single ? 'attribute vec2 go;' : 'uniform vec2 uGo;'} uniform vec2 uWh[2]; flat varying float vP; flat varying vec3 vC; varying float vB; varying vec3 vL;
      vec2 turn(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(p.x * c + p.y * s, p.y * c - p.x * s); }`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\nfloat tag = floor(part.a * 255. + .5), wh = floor(tag / 16.); vec2 GO = ${move && !single ? 'go' : 'uGo'}; if (wh > .5) objectNormal.xy = turn(objectNormal.xy, GO.x);`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nif (wh > .5) { vec2 c = uWh[int(wh) - 1]; transformed.xy = c + turn(transformed.xy - c, GO.x); } vP = mod(tag, 16.); vC = pow(part.rgb, vec3(2.2)); vB = GO.y; vL = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nflat varying float vP; flat varying vec3 vC; varying float vB; varying vec3 vL; uniform vec3 uTop, uLow; uniform float uNight, uSnow;')
      .replace('#include <color_fragment>', '#include <color_fragment>\nint pa = int(vP + .5); if (pa == 0) diffuseColor.rgb *= vC; else if (pa == 1) diffuseColor.rgb = vec3(.014, .018, .022); else if (pa == 2) diffuseColor.rgb = vec3(.014); else if (pa == 3) diffuseColor.rgb = vec3(.36, .37, .38); else if (pa == 4) diffuseColor.rgb = vec3(.85); else if (pa == 5) diffuseColor.rgb = vec3(.42, .012, .012); else diffuseColor.rgb = vC;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = pa == 1 ? .08 : pa == 2 ? .8 : roughness;')
      .replace('#include <emissivemap_fragment>', `vec3 vd = normalize(vViewPosition), rw = (vec4(reflect(-vd, normal), 0.) * viewMatrix).xyz; float fre = pow(1. - abs(dot(vd, normal)), 3.);
        if (pa < 2) totalEmissiveRadiance += mix(uLow * .35, mix(uLow, uTop, smoothstep(0., .6, rw.y)), smoothstep(-.05, .1, rw.y)) * (pa == 1 ? .16 + .6 * fre : .04 + .34 * fre);
        float up = (vec4(normal, 0.) * viewMatrix).y; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.82, .85, .9), uSnow * smoothstep(.55, .9, up));
        ${move ? 'if (pa == 4) totalEmissiveRadiance += vec3(1., .93, .8) * (.25 + 5. * uNight); if (pa == 5) { float bk = mod(floor(vB + .5), 2.); totalEmissiveRadiance += vec3(1., .03, .02) * (bk * 3.4 + .9 * uNight); } if ((pa == 4 || pa == 5) && abs(vL.z) > .5) { float sg = floor(floor(vB + .5) / 2.); if ((sg > 1.5 && vL.z > 0.) || (sg > .5 && sg < 1.5 && vL.z < 0.)) totalEmissiveRadiance = vec3(3., 1.05, .04); }' : ''}
        ${single ? 'if (pa == 1) totalEmissiveRadiance += vec3(1., .86, .62) * .22 * uNight;' : ''}`);
  };
  m.customProgramCacheKey = () => `car${move ? 1 : 0}${single ? 1 : 0}`;
  return m;
}
