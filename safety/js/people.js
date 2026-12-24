// People for the safety demo: Rocketbox avatars (MIT) with shared clips, and a simple look editor.
// Every avatar was given the same rest pose in tools/people/build_people.py, so one set of clips plays on all of them.
// Usage:
//   const lib = await People.load('people/');            // index + clips
//   const p = await lib.make('Male_Adult_03', look);     // THREE.Object3D with p.userData.person
//   p.userData.person.play('walk');  p.userData.person.update(dt);
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

// Clip names by what they are for; each exists as f_ and m_ (female and male motion capture).
export const MOVES = {
  idle: 'idle_neutral_01', look: 'idle_look_around_01', nervous: 'idle_nervous_01', cough: 'idle_cough_01', wave: 'wave_01',
  phone: 'cell_phone_textmessage', umbrella: 'umbrella_idle_01', door: 'try_door_outwards', crouch: 'crouch_idle',
  sitChair: 'sit_chair_idle_neutral_01', sitDesk: 'sit_table_idle_neutral_01',
  walk: 'walk_neutral_01', hurry: 'walk_fast_01', run: 'run_neutral_01', sprint: 'run_fast_01', limp: { f: 'walk_injured', m: 'walk_bruised' },
};
export const LOOPING = new Set(['idle', 'look', 'nervous', 'cough', 'phone', 'umbrella', 'crouch', 'sitChair', 'sitDesk', 'walk', 'hurry', 'run', 'sprint', 'limp']);

export const SKIN = { as_is: null, light: '#dcae90', medium: '#c99672', tan: '#a8734f', brown: '#7d5238', deep: '#4f3122' };
export const HAIR = { as_is: null, black: '#1b1512', brown: '#4a2e1c', auburn: '#7a3a1e', blond: '#b8925a', grey: '#8d8a86' };

const loader = new GLTFLoader();
const get = url => new Promise((ok, no) => loader.load(url, ok, undefined, no));
const masks = new THREE.TextureLoader();

// The chroma of the avatar's own skin, read from its head texture: the median over pixels that look like skin at all.
function skinOf(tex) {
  const im = tex?.image; if (!im) return null;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, 0, 0, 64, 64); const d = g.getImageData(0, 0, 64, 64).data, cb = [], cr = [], ys = [];
  for (let i = 0; i < d.length; i += 4) {
    const r = (d[i] / 255) ** 2.2, gg = (d[i + 1] / 255) ** 2.2, b = (d[i + 2] / 255) ** 2.2, y = .299 * r + .587 * gg + .114 * b;
    if (y < .02 || y > .9) continue; const u = (b - y) / y, v = (r - y) / y;
    if (v > .05 && u < 0) { cb.push(u); cr.push(v); ys.push(y); }   // reddish, not bluish: skin, lips, warm hair
  }
  if (cb.length < 50) return null;
  const med = a => a.sort((p, q) => p - q)[a.length >> 1];
  return { ch: new THREE.Vector2(med(cb), med(cr)), y: med(ys) };
}

// Recolouring in the shader: skin pixels (close to the avatar's own skin chroma) take a new tone, keeping their shading;
// the rest of the body texture (clothes) can turn its hue; hair cards take a new colour.
function recolour(mat, part, ref, u) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec3 uSkin, uHair; uniform float uSkinOn, uHairOn, uHue, uSat, uMaskOn; uniform vec2 uRefCh; uniform float uRefY; uniform sampler2D uMask;
      vec3 rotHue(vec3 c, float a){ const vec3 k = vec3(.57735); float co = cos(a); return c * co + cross(k, c) * sin(a) + k * dot(k, c) * (1. - co); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      {
        vec3 c = diffuseColor.rgb; float Y = dot(c, vec3(.299, .587, .114)); vec2 ch = vec2(c.b - Y, c.r - Y) / max(Y, .015);
        ${part === 'hair' ? `
        float hairy = 1.;   // the opacity material holds hair, brows and lashes only
        vec3 tgt = uHair * clamp(pow(Y / .06, .35), .35, 1.8);
        diffuseColor.rgb = mix(c, tgt, uHairOn * .9 * hairy);` : `
        float skin = (1. - smoothstep(.22, .42, distance(ch, uRefCh))) * smoothstep(.01, .04, Y);
        ${part === 'head' ? `if (uMaskOn > .5) {   // hair painted into the head texture matches skin colour: a baked mask tells them apart
          vec2 m = texture2D(uMask, vMapUv).rg; skin = m.r;
          diffuseColor.rgb = mix(c, uHair * clamp(pow(Y / .06, .35), .35, 1.8), uHairOn * .9 * m.g); c = diffuseColor.rgb;
        }` : ''}
        vec3 tgt = uSkin * (Y / max(uRefY, .02));
        diffuseColor.rgb = mix(c, tgt, uSkinOn * skin);
        ${part === 'body' ? `float cloth = 1. - skin; vec3 h = rotHue(c, uHue); float hy = dot(h, vec3(.299, .587, .114)); h = mix(vec3(hy), h, uSat);
        diffuseColor.rgb = mix(diffuseColor.rgb, h, cloth);` : ''}`}
      }`);
  };
  mat.customProgramCacheKey = () => 'lu-person-' + part;
}

const hipOf = pel => { const y = pel?.parent ? pel.parent.position.y : 0; return isFinite(y) && y > .3 ? y : 0; };

export class People {
  static async load(base) {
    const L = new People(); L.base = base;
    const [index, clips] = await Promise.all([fetch(base + 'people.json').then(r => r.json()), get(base + 'clips.glb')]);
    L.index = index; L.clips = new Map(clips.animations.map(a => [a.name, a]));
    // rest hip height of the skeleton the clips were made on (Bip01, the pelvis's parent: it carries the height, the
    // pelvis track only the bob around it), to fit that bob to taller and shorter people
    let pel; clips.scene.traverse(o => { if (!pel && /Pelvis$/.test(o.name)) pel = o; }); L.refHip = hipOf(pel);
    L.cache = new Map(); return L;
  }
  async make(id, look = {}) {
    const info = this.index.people.find(p => p.id === id) || this.index.people[0];
    if (!this.cache.has(info.id)) this.cache.set(info.id, get(this.base + info.file));
    const gl = await this.cache.get(info.id), root = cloneSkinned(gl.scene);
    let pel, head; const u = { uSkin: { value: new THREE.Color() }, uHair: { value: new THREE.Color() }, uSkinOn: { value: 0 }, uHairOn: { value: 0 }, uHue: { value: 0 }, uSat: { value: 1 }, uRefCh: { value: new THREE.Vector2(.2, .6) }, uRefY: { value: .2 }, uMask: { value: null }, uMaskOn: { value: 0 } };
    root.traverse(o => {
      if (/Pelvis$/.test(o.name)) pel = o;
      if (o.isMesh) {
        o.castShadow = true; o.frustumCulled = false;   // skinned bounds do not follow the clips
        o.material = (Array.isArray(o.material) ? o.material : [o.material]).map(m => m.clone());
        for (const m of o.material) { const part = /opacity/i.test(m.name) ? 'hair' : /head/i.test(m.name) ? 'head' : 'body'; if (part === 'head') head = m; if (part === 'hair') { m.alphaTest = .45; m.transparent = false; m.side = THREE.DoubleSide; } recolour(m, part, null, u); }
        if (o.material.length === 1) o.material = o.material[0];
      }
    });
    const ref = skinOf(head?.map); if (ref) { u.uRefCh.value.copy(ref.ch); u.uRefY.value = ref.y; }
    if (info.skin) { if (!this.cache.has(info.skin)) this.cache.set(info.skin, masks.loadAsync(this.base + info.skin).then(t => { t.flipY = false; t.colorSpace = THREE.NoColorSpace; return t; }, () => null));
      const t = await this.cache.get(info.skin); if (t) { u.uMask.value = t; u.uMaskOn.value = 1; } }
    const mixer = new THREE.AnimationMixer(root), hip = hipOf(pel), scale = hip && this.refHip ? hip / this.refHip : 1, own = new Map();
    const clip = name => {
      if (own.has(name)) return own.get(name);
      const k = MOVES[name], key = typeof k === 'object' ? k[info.sex] : `${info.sex}_${k}`, c0 = this.clips.get(key) || this.clips.get(`f_${typeof k === 'object' ? k.f : k}`);
      if (!c0) return null; const c = c0.clone();
      for (const t of c.tracks) if (/Pelvis\.position$/.test(t.name) && scale !== 1) for (let i = 0; i < t.values.length; i++) t.values[i] *= scale;
      own.set(name, c); return c;
    };
    const person = {
      info, root, mixer, clip,                          // clip(name): this person's copy (pelvis travel scaled to the body)
      speed: n => this.index.speeds?.[typeof MOVES[n] === 'object' ? MOVES[n][info.sex] : `${info.sex}_${MOVES[n]}`] || 0,
      current: null, action: null,
      play(name, fade = .3) {
        const c = clip(name); if (!c || this.current === name) return this.action;
        const a = mixer.clipAction(c); a.reset(); a.setLoop(LOOPING.has(name) ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = true;
        if (this.action) a.crossFadeFrom(this.action, fade, false); a.play(); this.action = a; this.current = name; return a;
      },
      setLook(l = {}) {
        this.look = { ...this.look, ...l }; const L = this.look;
        u.uSkinOn.value = L.skin && SKIN[L.skin] ? 1 : 0; if (u.uSkinOn.value) u.uSkin.value.set(SKIN[L.skin]);   // set() already turns sRGB hex into linear
        u.uHairOn.value = L.hair && HAIR[L.hair] ? 1 : 0; if (u.uHairOn.value) u.uHair.value.set(HAIR[L.hair]);
        u.uHue.value = (L.hue || 0) * Math.PI / 180; u.uSat.value = L.sat ?? 1;
      },
      update(dt) { mixer.update(dt); },
    };
    person.look = {}; person.setLook(look); root.userData.person = person; return root;
  }
}
