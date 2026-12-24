// Contact shading, a little bloom and a gentle grade. Desktop only; the page drops it when frames run slow.
import * as THREE from 'three';
import { EffectComposer } from '../vendor/addons/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../vendor/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../vendor/addons/postprocessing/OutputPass.js';
import { Pass, FullScreenQuad } from '../vendor/addons/postprocessing/Pass.js';

const VS = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }';
class Shade extends Pass {
  constructor(cam) {
    super(); this.cam = cam; this.ao = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false }); this.ao2 = this.ao.clone();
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
  render(R, write, read) {
    const D = read.depthTexture || this.depth.depthTexture; this.U.d.value = D; const p = this.U.px.value; R.setRenderTarget(this.ao); this.a.render(R); const b = this.b.material.uniforms; b.m.value = this.ao.texture; b.dir.value.set(p.x, 0); R.setRenderTarget(this.ao2); this.b.render(R); b.m.value = this.ao2.texture; b.dir.value.set(0, p.y); R.setRenderTarget(this.ao); this.b.render(R);
    this.c.material.uniforms.t.value = read.texture; R.setRenderTarget(this.renderToScreen ? null : write); this.c.render(R);
  }
}
export function makePost(R, scene, cam) {
  const mk = () => { const t = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); t.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); return t; }, rt = mk(), C = new EffectComposer(R, rt);
  C.addPass(new RenderPass(scene, cam)); const s = new Shade(cam); C.addPass(s); const bl = new UnrealBloomPass(new THREE.Vector2(256, 256), .16, .5, 1.05); C.addPass(bl); C.addPass(new OutputPass());
  return { C, size(w, h, pr) { C.setPixelRatio(pr); C.setSize(w, h); }, render(night) { bl.strength = .14 + .34 * night; C.render(); } };
}
