// Contact shading, a little bloom and a gentle grade. Desktop only; the page drops it when frames run slow.
import * as THREE from 'three';
import { EffectComposer } from '../vendor/addons/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../vendor/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../vendor/addons/postprocessing/OutputPass.js';
import { TONE, gain } from './tone.js';
import { Pass, FullScreenQuad } from '../vendor/addons/postprocessing/Pass.js';

const VS = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }';
class Shade extends Pass {
  constructor(cam, view) {      // view: the picture the scene was drawn into
    super(); this.cam = cam; this.view = view; this.ao = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false }); this.ao2 = this.ao.clone();
    const U = { d: { value: null }, inv: { value: cam.projectionMatrixInverse }, prj: { value: cam.projectionMatrix }, px: { value: new THREE.Vector2() } };
    this.a = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: `varying vec2 u; uniform highp sampler2D d; uniform mat4 inv, prj; uniform vec2 px;
      vec3 at(vec2 q){ vec4 p = inv * vec4(vec3(q, texture2D(d, q).r) * 2. - 1., 1.); return p.xyz / p.w; }
      void main(){ vec3 p = at(u); float z = -p.z; if (z > 170.) { gl_FragColor = vec4(1.); return; }
        vec3 l = at(u - vec2(px.x, 0.)), r = at(u + vec2(px.x, 0.)), b = at(u - vec2(0., px.y)), t = at(u + vec2(0., px.y));
        vec3 dx = abs(l.z - p.z) < abs(r.z - p.z) ? p - l : r - p, dy = abs(b.z - p.z) < abs(t.z - p.z) ? p - b : t - p, n = normalize(cross(dx, dy));
        float rad = clamp(.55 + z * .022, .55, 2.6), s = rad * prj[1][1] * .5 / z, an = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) * 6.283, o = 0.; s = min(s, .16);
        for (int i = 0; i < 11; i++) { float f = (float(i) + .5) / 11., a = an + float(i) * 2.4; vec2 q = u + vec2(cos(a) * px.x / px.y, sin(a)) * s * f; vec3 v = at(q) - p; float k = dot(v, v); o += max(0., dot(v, n) - .012 * z * .12 - .01) / (k + .02) * smoothstep(rad * rad * 1.6, 0., k) * rad * .55; }
        o = clamp(1. - o * 1.9 / 11., 0., 1.); gl_FragColor = vec4(mix(o, 1., smoothstep(90., 170., z)), 0., 0., 1.); }` }));
    this.b = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { m: { value: null }, d: U.d, dir: { value: new THREE.Vector2() }, inv: U.inv }, vertexShader: VS, fragmentShader: `varying vec2 u; uniform sampler2D m; uniform highp sampler2D d; uniform vec2 dir; uniform mat4 inv; float z(vec2 q){ vec4 p = inv * vec4(0., 0., texture2D(d, q).r * 2. - 1., 1.); return p.z / p.w; }
      void main(){ float c = z(u), s = 0., w = 0.; for (int i = -3; i <= 3; i++) { vec2 q = u + dir * float(i); float k = exp(-abs(z(q) - c) * 3. / (1. + abs(c) * .05)); s += texture2D(m, q).r * k; w += k; } gl_FragColor = vec4(s / w, 0., 0., 1.); }` }));
    this.c = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { t: { value: null }, m: { value: this.ao.texture } }, vertexShader: VS, fragmentShader: 'varying vec2 u; uniform sampler2D t, m; void main(){ vec4 c = texture2D(t, u); float o = texture2D(m, u).r; float b = dot(c.rgb, vec3(.3, .6, .1)); o = mix(o, 1., smoothstep(1., 3., b) * .6); c.rgb *= mix(vec3(.10, .11, .14), vec3(1.), o); gl_FragColor = vec4(c.rgb, 1.); }' })); this.U = U;
  }
  setSize(w, h) { this.ao.setSize(w >> 1, h >> 1); this.ao2.setSize(w >> 1, h >> 1); this.U.px.value.set(2 / w, 2 / h); }
  render(R, write) {
    const read = this.view; this.U.d.value = read.depthTexture; const p = this.U.px.value; R.setRenderTarget(this.ao); this.a.render(R); const b = this.b.material.uniforms; b.m.value = this.ao.texture; b.dir.value.set(p.x, 0); R.setRenderTarget(this.ao2); this.b.render(R); b.m.value = this.ao2.texture; b.dir.value.set(0, p.y); R.setRenderTarget(this.ao); this.b.render(R);
    this.c.material.uniforms.t.value = read.texture; R.setRenderTarget(this.renderToScreen ? null : write); this.c.render(R);
  }
}
// Sunbeams: walk along each view ray through the sun's own shadow map and add up the air that the sun reaches, so light
// falls in shafts through the crowns. Half size, jittered, then smoothed along with depth.
class Beams extends Pass {
  constructor(cam, view) {
    super(); this.cam = cam; this.view = view; this.enabled = false; this.a = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, type: THREE.HalfFloatType }); this.b = this.a.clone();
    this.U = { d: { value: null }, s: { value: null }, inv: { value: cam.projectionMatrixInverse }, wm: { value: cam.matrixWorld }, sm: { value: new THREE.Matrix4() }, sun: { value: new THREE.Vector3() }, amt: { value: 0 }, ground: { value: 0 }, dust: { value: 1 } };
    this.m = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: this.U, vertexShader: VS, fragmentShader: `varying vec2 u; uniform highp sampler2D d; uniform highp sampler2DShadow s; uniform mat4 inv, wm, sm; uniform vec3 sun; uniform float amt, ground, dust;
      void main(){ vec4 p = inv * vec4(vec3(u, texture2D(d, u).r) * 2. - 1., 1.); vec3 v = p.xyz / p.w; float L = min(length(v), 95.); vec3 r = mat3(wm) * normalize(v), o = (wm * vec4(0., 0., 0., 1.)).xyz;
        float c = dot(r, sun), g = .58, ph = (1. - g * g) / pow(1. + g * g - 2. * g * c, 1.5) * .06 + .06, an = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))), k = 0.;
        for (int i = 0; i < 30; i++) { float f = (float(i) + an) / 30.; f *= f; float t = f * L, w = 2. * sqrt(f) / 30. * L; vec3 q = o + r * t; vec4 h = sm * vec4(q, 1.); vec3 e = h.xyz / h.w; bool in_ = all(greaterThan(e, vec3(.002))) && all(lessThan(e, vec3(.998)));
          k += (in_ ? texture(s, vec3(e.xy, e.z - .0006)) : .55) * w * exp(-t * .012) * exp(-max(0., q.y - ground) * .055); }
        gl_FragColor = vec4(k * ph * amt * dust * .034, 0., 0., 1.); }` }));
    this.bl = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { t: { value: null }, d: this.U.d, inv: this.U.inv, dir: { value: new THREE.Vector2() } }, vertexShader: VS, fragmentShader: `varying vec2 u; uniform sampler2D t; uniform highp sampler2D d; uniform mat4 inv; uniform vec2 dir; float z(vec2 q){ vec4 p = inv * vec4(0., 0., texture2D(d, q).r * 2. - 1., 1.); return min(90., -p.z / p.w); }
      void main(){ float c = z(u), a = 0., w = 0.; for (int i = -4; i <= 4; i++) { vec2 q = u + dir * float(i); float k = exp(-float(i * i) * .09 - abs(z(q) - c) * 1.2 / (1. + c * .12)); a += texture2D(t, q).r * k; w += k; } gl_FragColor = vec4(a / w, 0., 0., 1.); }` }));
    this.mix = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { t: { value: null }, b: { value: this.a.texture }, col: { value: new THREE.Color() } }, vertexShader: VS, fragmentShader: 'varying vec2 u; uniform sampler2D t, b; uniform vec3 col; void main(){ vec4 c = texture2D(t, u); float k = texture2D(b, u).r; k = k * .8 / (1. + k * 3.2); gl_FragColor = vec4(c.rgb + col * k, 1.); }' })); this.px = new THREE.Vector2();
  }
  setSize(w, h) { this.a.setSize(w >> 1, h >> 1); this.b.setSize(w >> 1, h >> 1); this.px.set(2 / w, 2 / h); }
  // sky: the page's sky, for the sun's place, colour and how clear the air is
  set(sky, W, eye) { const L = sky.sun, a = sky.dir.y, M = L.shadow.map; this.enabled = !!M?.depthTexture && !sky.moon && L.intensity > .35 && L.castShadow; if (!this.enabled) return; const U = this.U; U.s.value = M.depthTexture; U.sm.value.copy(L.shadow.matrix); U.sun.value.copy(L.position).sub(L.target.position).normalize(); U.ground.value = W.height(eye.x, eye.z);
    U.amt.value = L.intensity / (4.1 * TONE.sun * gain.value) * (1 + 1.1 * Math.max(0, 1 - a / .55)); U.dust.value = 1 + 1.6 * Math.min(1, W.u.wet.value) + (sky.hour < 9.5 ? .35 : 0); this.mix.material.uniforms.col.value.copy(L.color); }
  render(R, write, read) {
    this.U.d.value = this.view.depthTexture;
    R.setRenderTarget(this.a); this.m.render(R); const b = this.bl.material.uniforms; b.t.value = this.a.texture; b.dir.value.set(this.px.x, 0); R.setRenderTarget(this.b); this.bl.render(R); b.t.value = this.b.texture; b.dir.value.set(0, this.px.y); R.setRenderTarget(this.a); this.bl.render(R);
    this.mix.material.uniforms.t.value = read.texture; R.setRenderTarget(this.renderToScreen ? null : write); this.mix.render(R);
  }
}
export function makePost(R, scene, cam) {
  // Smooth edges (4 samples a pixel) are for the scene alone. The passes after it fill the whole screen and have no edges, so they go into plain pictures: the same result for a quarter of the work.
  const view = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); view.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); const C = new EffectComposer(R, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }));
  const first = new RenderPass(scene, cam), plain = first.render.bind(first); let own = null; first.render = (r, w, read, ...x) => { if (!own) return plain(r, w, view, ...x); r.setRenderTarget(view); r.autoClear = true; r.clear(); own(); r.autoClear = false; }; C.addPass(first); const s = new Shade(cam, view); C.addPass(s); const be = new Beams(cam, view); C.addPass(be); const bl = new UnrealBloomPass(new THREE.Vector2(256, 256), .16, .5, 1.05); C.addPass(bl); C.addPass(new OutputPass());
  return { C, view, size(w, h, pr) { C.setPixelRatio(pr); C.setSize(w, h); view.setSize(w * pr, h * pr); }, beams: be, render(night, sky, W, eye, draw) { own = draw || null; if (sky) be.set(sky, W, eye); else be.enabled = false; bl.strength = .14 + .34 * night; C.render(); } };
}
