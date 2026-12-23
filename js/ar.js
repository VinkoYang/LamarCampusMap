// Camera "AR" guidance: live rear-camera feed with a ground arrow that points
// along the route, steered by the phone's compass. Works in iOS Safari and
// Android Chrome (no WebXR needed). Needs HTTPS (or localhost).
import { bearing, angleDiff, dist, formatDist } from './geo.js';

const FOV = 60;   // approx. horizontal field of view of a phone camera in portrait, degrees

export class ARView {
  constructor(root) {
    this.root = root;
    this.video = root.querySelector('video');
    this.arrow = root.querySelector('.ar-arrow');
    this.stage = root.querySelector('.ar-stage');
    this.pin = root.querySelector('.ar-pin');
    this.hint = root.querySelector('.ar-hint');
    this.debugEl = root.querySelector('.ar-debug');
    this.source = '';
    this.beta = null;
    this.heading = null;        // smoothed heading of the camera direction
    this.hx = 0; this.hy = 0;   // smoothed unit vector
    this.upright = true;
    this.stream = null;
    this.state = null;
    this.dest = null;
    this.onOrient = this.onOrient.bind(this);
    this.raf = null;
  }

  get open() { return this.root.classList.contains('on'); }

  // must be called from a user gesture (iOS permission prompts)
  async start(dest) {
    this.dest = dest;
    // iOS Safari asks for motion/compass permission; other browsers either lack
    // requestPermission or resolve it without a prompt.
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      let r = 'granted';
      try { r = await DeviceOrientationEvent.requestPermission(); } catch { /* not a user-gesture context or unsupported */ }
      if (r === 'denied') throw new Error('Compass access was denied. Allow Motion & Orientation access in Settings › Safari.');
    }
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser cannot open the camera.');
    this.stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false,
    });
    this.video.srcObject = this.stream;
    await this.video.play().catch(() => {});
    this.absolute = 'ondeviceorientationabsolute' in window;
    window.addEventListener(this.absolute ? 'deviceorientationabsolute' : 'deviceorientation', this.onOrient, true);
    this.root.classList.add('on');
    this.loop();
  }

  stop() {
    window.removeEventListener('deviceorientationabsolute', this.onOrient, true);
    window.removeEventListener('deviceorientation', this.onOrient, true);
    this.stream?.getTracks().forEach(t => t.stop());
    this.stream = null;
    this.video.srcObject = null;
    this.root.classList.remove('on');
    cancelAnimationFrame(this.raf);
    this.heading = null;
  }

  onOrient(e) {
    let h = null;
    const beta = e.beta ?? 90;
    this.beta = e.beta;
    if (e.beta != null && e.gamma != null) {
      const g = groundPose(e.beta, e.gamma);
      const k = this.pose ? 0.25 : 1;              // smooth hand shake
      this.pose = this.pose || g;
      this.pose.elev += (g.elev - this.pose.elev) * k;
      this.pose.roll += angleDiff(this.pose.roll, g.roll) * k;
    }
    // only a phone pointed almost straight down cannot show the way ahead
    this.upright = !this.pose || this.pose.elev > -65;
    if (typeof e.webkitCompassHeading === 'number' && !Number.isNaN(e.webkitCompassHeading)) {
      h = e.webkitCompassHeading;                 // iOS: degrees clockwise from north
      this.source = 'iOS webkitCompassHeading';
    } else if (e.absolute || this.absolute) {
      if (e.alpha == null) return;
      h = cameraHeading(e.alpha, e.beta, e.gamma);
      this.source = 'absolute orientation';
    } else {
      return;                                     // relative-only orientation is no use as a compass
    }
    if (h == null) return;
    const r = h * Math.PI / 180;
    // low-pass on the unit vector (handles the 359°→0° wrap)
    const k = this.heading == null ? 1 : 0.18;
    this.hx += (Math.sin(r) - this.hx) * k;
    this.hy += (Math.cos(r) - this.hy) * k;
    this.heading = (Math.atan2(this.hx, this.hy) * 180 / Math.PI + 360) % 360;
  }

  update(state) { this.state = state; }

  loop() {
    this.raf = requestAnimationFrame(() => this.loop());
    const s = this.state;
    const fix = s?.fix;
    let heading = this.heading;
    if (heading == null && fix?.heading != null) heading = fix.heading;   // GPS course as fallback
    if (this.root.classList.contains('debug')) {
      this.debugEl.hidden = false;
      this.debugEl.textContent = heading == null ? 'No compass reading yet'
        : `Camera faces ${Math.round(heading)}° · ${this.source || 'GPS course'} · tilt ${this.beta == null ? '?' : Math.round(this.beta)}°`;
    }
    if (!fix || heading == null) {
      this.hint.textContent = !fix ? 'Waiting for GPS…' : 'Calibrating compass — wave the phone in a figure 8';
      this.hint.hidden = false;
      this.arrow.style.opacity = 0.25;
      return;
    }
    this.hint.hidden = this.upright;
    if (!this.upright) this.hint.textContent = 'Hold the phone upright, camera facing ahead';
    this.arrow.style.opacity = 1;
    const rel = angleDiff(heading, bearing(fix.lngLat, s.lookAhead));
    this.arrow.style.setProperty('--rot', `${rel.toFixed(1)}deg`);
    if (this.pose) {
      // lay the arrow on the ground: edge-on-ish when the camera looks ahead,
      // face-on when it looks down; turn the stage against the phone's roll
      const tilt = Math.max(0, Math.min(74, 90 + this.pose.elev - 16));
      this.stage.style.setProperty('--tilt', `${tilt.toFixed(1)}deg`);
      this.stage.style.setProperty('--roll', `${this.pose.roll.toFixed(1)}deg`);
      this.stage.style.setProperty('--lift', `${(14 + Math.max(0, -this.pose.elev) / 90 * 16).toFixed(1)}%`);
    }
    this.arrow.classList.toggle('behind', Math.abs(rel) > 110);
    // destination pin on the horizon when it is inside the camera view
    const door = this.dest.door;
    const relDest = angleDiff(heading, bearing(fix.lngLat, door));
    const dDest = dist(fix.lngLat, door);
    const inView = Math.abs(relDest) < FOV / 2 + 6 && dDest < 400;
    this.pin.hidden = !inView;
    if (inView) {
      this.pin.style.setProperty('--x', `${(50 + relDest / FOV * 100).toFixed(1)}%`);
      this.pin.querySelector('.d').textContent = formatDist(dDest);
    }
  }
}

// Where "up" in the world is, seen from the phone (W3C angles, any alpha):
// elev = how far the rear camera looks above (+) or below (−) the horizon,
// roll = angle of world-up on the screen, clockwise from the screen's top.
export function groundPose(beta, gamma) {
  const r = Math.PI / 180;
  const cb = Math.cos(beta * r), sb = Math.sin(beta * r);
  const cg = Math.cos(gamma * r), sg = Math.sin(gamma * r);
  const ux = -cb * sg, uy = sb, uz = cb * cg;      // world up in device axes
  const elev = Math.asin(Math.max(-1, Math.min(1, -uz))) / r;
  const roll = Math.hypot(ux, uy) < 0.2 ? 0 : Math.atan2(ux, uy) / r;
  return { elev, roll };
}

// Compass heading of the rear camera (device −Z axis) from W3C absolute
// orientation angles. World frame: x = east, y = north, z = up.
export function cameraHeading(alpha, beta, gamma) {
  const r = Math.PI / 180;
  const ca = Math.cos(alpha * r), sa = Math.sin(alpha * r);
  const cb = Math.cos(beta * r), sb = Math.sin(beta * r);
  const cg = Math.cos(gamma * r), sg = Math.sin(gamma * r);
  const east = -ca * sg - sa * sb * cg;
  const north = ca * sb * cg - sa * sg;
  if (Math.hypot(east, north) < 0.25) {
    // phone lying flat: camera points at the ground, use the top edge instead
    return (360 - alpha) % 360;
  }
  return (Math.atan2(east, north) * 180 / Math.PI + 360) % 360;
}
