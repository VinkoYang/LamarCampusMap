// 360° photo viewer: an equirectangular (2:1) image drawn on one full-screen
// WebGL quad. The fragment shader turns each pixel into a viewing direction
// in the world frame (x east, y north, z up) and looks that direction up in
// the image, whose centre column faces `heading` (degrees from north).
// Drag / pinch / wheel to look around; "Move phone" follows the gyroscope.

const VS = `attribute vec2 p; varying vec2 v; void main() { v = p; gl_Position = vec4(p, 0.0, 1.0); }`;
const FS = `precision highp float;
varying vec2 v;
uniform sampler2D tex;
uniform mat3 R;      // camera axes in the world frame (columns: right, up, back)
uniform vec2 k;      // tan of half the field of view, x and y
uniform float h0;    // heading of the image centre, radians
void main() {
  vec3 d = normalize(R * vec3(v.x * k.x, v.y * k.y, -1.0));
  float az = atan(d.x, d.y);                       // clockwise from north
  float el = asin(clamp(d.z, -1.0, 1.0));
  float u = fract((az - h0) / 6.28318531 + 0.5);
  gl_FragColor = texture2D(tex, vec2(u, 0.5 - el / 3.14159265));
}`;

const D2R = Math.PI / 180;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// rotation matrices, row-major 3x3 as arrays of rows
const mul = (A, B) => A.map(r => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
const Rz = a => { const c = Math.cos(a), s = Math.sin(a); return [[c, -s, 0], [s, c, 0], [0, 0, 1]]; };
const Rx = a => { const c = Math.cos(a), s = Math.sin(a); return [[1, 0, 0], [0, c, -s], [0, s, c]]; };
const Ry = a => { const c = Math.cos(a), s = Math.sin(a); return [[c, 0, s], [0, 1, 0], [-s, 0, c]]; };

// camera looking at azimuth `yaw`, elevation `pitch` (radians), no roll
export function viewMatrix(yaw, pitch) {
  const f = [Math.sin(yaw) * Math.cos(pitch), Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch)];
  const r = [Math.cos(yaw), -Math.sin(yaw), 0];
  const u = [-Math.sin(yaw) * Math.sin(pitch), -Math.cos(yaw) * Math.sin(pitch), Math.cos(pitch)];
  return [[r[0], u[0], -f[0]], [r[1], u[1], -f[1]], [r[2], u[2], -f[2]]];
}
// W3C deviceorientation: device frame → earth frame is Rz(alpha)·Rx(beta)·Ry(gamma);
// the back camera looks along the device's −z, screen-up is +y.
export function deviceMatrix(alpha, beta, gamma, screenAngle = 0) {
  return mul(mul(mul(Rz(alpha * D2R), Rx(beta * D2R)), Ry(gamma * D2R)), Rz(-screenAngle * D2R));
}
const forward = M => [-M[0][2], -M[1][2], -M[2][2]];

export class PanoViewer {
  constructor(root) {
    this.root = root;
    this.canvas = root.querySelector('canvas');
    this.yaw = 0; this.pitch = 0; this.fov = 75;      // vertical field of view, degrees
    this.gyro = null;                                   // {offset, M} while following the phone
    this.pano = null;
    this.onOrient = this.onOrient.bind(this);
    this.frame = this.frame.bind(this);
    this.bindInput();
  }

  get open() { return this.root.classList.contains('on'); }

  initGL() {
    if (this.gl) return this.gl;
    const gl = this.canvas.getContext('webgl', { antialias: false, preserveDrawingBuffer: true });
    if (!gl) throw new Error('This browser cannot show 360° photos (no WebGL).');
    const sh = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    this.u = { R: gl.getUniformLocation(prog, 'R'), k: gl.getUniformLocation(prog, 'k'), h0: gl.getUniformLocation(prog, 'h0') };
    this.maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    this.gl = gl;
    return gl;
  }

  // pano: {id, file, heading, caption, ...}; resolves once the image is up
  async show(pano, { yaw } = {}) {
    this.root.classList.add('on');
    this.pano = pano;
    this.setMsg('Loading photo…');
    const gl = this.initGL();
    const img = new Image();
    img.decoding = 'async';
    img.src = pano.file;
    try { await img.decode(); } catch { this.setMsg('Could not load this photo.'); throw new Error('load failed: ' + pano.file); }
    if (this.pano !== pano) return;
    // phones commonly cap textures at 4096 or 8192 px: scale down to fit
    let src = img;
    if (img.naturalWidth > this.maxTex) {
      const c = document.createElement('canvas');
      c.width = this.maxTex; c.height = this.maxTex / 2;
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      src = c;
    }
    if (this.tex) gl.deleteTexture(this.tex);
    this.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src);
    for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p, v);
    this.yaw = (yaw ?? pano.heading ?? 0) * D2R;
    this.pitch = 0; this.fov = 75;
    this.setMsg('');
    this.draw();
  }

  close() {
    this.stopGyro();
    this.root.classList.remove('on');
    if (this.tex && this.gl) { this.gl.deleteTexture(this.tex); this.tex = null; }
    this.pano = null;
  }

  setMsg(t) { const m = this.root.querySelector('.pano-msg'); m.textContent = t; m.hidden = !t; }

  // where the view is pointing, degrees clockwise from north
  get heading() {
    const f = forward(this.matrix());
    return ((Math.atan2(f[0], f[1]) / D2R) % 360 + 360) % 360;
  }

  matrix() {
    if (this.gyro?.M) return mul(Rz(-this.gyro.offset), this.gyro.M);
    return viewMatrix(this.yaw, this.pitch);
  }

  draw() {
    if (this.raf) return;
    this.raf = requestAnimationFrame(this.frame);
  }
  frame() {
    this.raf = null;
    const gl = this.gl;
    if (!gl || !this.tex || !this.open) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = Math.round(this.canvas.clientWidth * dpr), h = Math.round(this.canvas.clientHeight * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    gl.viewport(0, 0, w, h);
    const ty = Math.tan(this.fov * D2R / 2);
    gl.uniform2f(this.u.k, ty * w / h, ty);
    gl.uniform1f(this.u.h0, (this.pano.heading || 0) * D2R);
    const M = this.matrix();
    // GLSL wants column-major
    gl.uniformMatrix3fv(this.u.R, false, new Float32Array([M[0][0], M[1][0], M[2][0], M[0][1], M[1][1], M[2][1], M[0][2], M[1][2], M[2][2]]));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    this.root.dispatchEvent(new CustomEvent('view', { detail: { heading: this.heading } }));
    if (this.gyro) this.draw();
  }

  // ── input ──────────────────────────────────────────────────────────────
  bindInput() {
    const c = this.canvas;
    const pts = new Map();
    let last = null;
    const degPerPx = () => this.fov / c.clientHeight;
    c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); last = null; });
    c.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return;
      const prev = pts.get(e.pointerId);
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (last) this.zoom(last / d);
        last = d;
        return;
      }
      const dx = e.clientX - prev[0], dy = e.clientY - prev[1];
      // drag the photo: moving the finger right turns the view left
      if (this.gyro) this.gyro.offset -= dx * degPerPx() * D2R;
      else {
        this.yaw -= dx * degPerPx() * D2R;
        this.pitch = clamp(this.pitch + dy * degPerPx() * D2R, -85 * D2R, 85 * D2R);
      }
      this.draw();
    });
    const up = e => { pts.delete(e.pointerId); last = null; };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', e => { e.preventDefault(); this.zoom(Math.exp(e.deltaY * 0.001)); }, { passive: false });
  }
  zoom(f) { this.fov = clamp(this.fov * f, 30, 100); this.draw(); }

  // must be called from a user gesture (iOS asks for motion permission)
  async startGyro() {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      let r = 'granted';
      try { r = await DeviceOrientationEvent.requestPermission(); } catch { /* not supported */ }
      if (r !== 'granted') throw new Error('Motion access was denied. Allow Motion & Orientation access in Settings › Safari.');
    }
    // relative orientation is enough here: keep whatever the user was looking at
    this.gyro = { offset: null, M: null, seen: false };
    window.addEventListener('deviceorientation', this.onOrient, true);
    setTimeout(() => {
      if (this.gyro && !this.gyro.seen) { this.stopGyro(); this.root.dispatchEvent(new CustomEvent('gyro-missing')); }
    }, 1500);
    this.draw();
  }
  stopGyro() {
    window.removeEventListener('deviceorientation', this.onOrient, true);
    if (this.gyro?.M) {
      const f = forward(this.matrix());
      this.yaw = Math.atan2(f[0], f[1]);
      this.pitch = clamp(Math.asin(clamp(f[2], -1, 1)), -85 * D2R, 85 * D2R);
    }
    this.gyro = null;
    this.draw();
  }
  onOrient(e) {
    if (!this.gyro || e.alpha == null) return;
    const angle = screen.orientation?.angle ?? window.orientation ?? 0;
    const M = deviceMatrix(e.alpha, e.beta, e.gamma, angle);
    this.gyro.seen = true;
    if (this.gyro.offset == null) {
      // first reading: line the phone's current heading up with the current view
      const f = forward(M);
      this.gyro.offset = this.yaw - Math.atan2(f[0], f[1]);
    }
    this.gyro.M = M;
    this.draw();
  }
}
