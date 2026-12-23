// Position source + live navigation session.
import { dist, bearing, projectOnSegment, pointAlong, formatDist, WALK_MPS } from './geo.js';

// ── position source: real GPS or a simulated walk along a route ───────────
export class Locator extends EventTarget {
  constructor() {
    super();
    this.watchId = null;
    this.sim = null;
    this.last = null;      // {lngLat, accuracy, heading, speed, t, simulated}
  }
  get active() { return this.watchId !== null || this.sim !== null; }

  start() {
    if (this.watchId !== null || !navigator.geolocation) return !!navigator.geolocation;
    this.watchId = navigator.geolocation.watchPosition(
      pos => {
        if (this.sim) return;
        const c = pos.coords;
        this.emit({
          lngLat: [c.longitude, c.latitude], accuracy: c.accuracy,
          heading: Number.isFinite(c.heading) && c.speed > 0.6 ? c.heading : null,
          speed: c.speed, t: pos.timestamp, simulated: false,
        });
      },
      err => this.dispatchEvent(new CustomEvent('error', { detail: err })),
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 });
    return true;
  }
  stop() {
    if (this.watchId !== null) navigator.geolocation.clearWatch(this.watchId);
    this.watchId = null;
    this.stopSim();
  }
  emit(fix) {
    this.last = fix;
    this.dispatchEvent(new CustomEvent('fix', { detail: fix }));
  }

  // walk along coords at `speed` m/s with a little GPS-like jitter
  simulate(route, speed = WALK_MPS * 2.2) {
    this.stopSim();
    const t0 = performance.now();
    let s = 0, prevT = t0;
    this.sim = setInterval(() => {
      const now = performance.now();
      s += speed * (now - prevT) / 1000;
      prevT = now;
      const p = pointAlong(route.coords, route.cum, s);
      const ahead = pointAlong(route.coords, route.cum, s + 3);
      const j = 0.6 / 111000;
      this.emit({
        lngLat: [p[0] + (Math.random() - .5) * j, p[1] + (Math.random() - .5) * j],
        accuracy: 5, heading: bearing(p, ahead), speed, t: Date.now(), simulated: true,
      });
      if (s > route.length + 4) this.stopSim();
    }, 500);
  }
  stopSim() {
    if (this.sim) clearInterval(this.sim);
    this.sim = null;
  }
}

// ── voice ─────────────────────────────────────────────────────────────────
export const voice = {
  on: localStorage.getItem('voice') !== 'off',
  set(on) { this.on = on; localStorage.setItem('voice', on ? 'on' : 'off'); if (!on) speechSynthesis?.cancel(); },
  say(text) {
    if (!this.on || !('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    u.rate = 1.0;
    speechSynthesis.speak(u);
  },
};

// ── navigation session ────────────────────────────────────────────────────
const OFF_ROUTE_M = 22;        // cross-track error that counts as off route
const OFF_ROUTE_FIXES = 3;     // consecutive fixes before rerouting
const ARRIVE_M = 12;

export class NavSession extends EventTarget {
  constructor({ route, maneuvers, dest, reroute }) {
    super();
    this.route = route;
    this.maneuvers = maneuvers;
    this.dest = dest;
    this.rerouteFn = reroute;
    this.along = 0;
    this.segIdx = 0;
    this.offCount = 0;
    this.spoken = new Set();
    this.arrived = false;
    this.floor = 0;          // progress can't fall back past a stop already reached
    this.nextStop = 0;       // index (in the user's stop list) of the next stop to visit
    this.state = this.snapshot(null);
  }

  get pendingStops() { return (this.route.stops || []).filter(s => !s.reached); }

  setRoute(route, maneuvers) {
    this.route = route;
    this.maneuvers = maneuvers;
    this.along = 0;
    this.segIdx = 0;
    this.offCount = 0;
    this.spoken = new Set();
    this.floor = 0;
  }

  // project onto the route near the last known segment (avoids jumping to a
  // parallel part of the route that happens to be close)
  locate(p) {
    const { coords, cum } = this.route;
    let best = null;
    const from = Math.max(0, this.segIdx - 3);
    for (let i = from; i < coords.length - 1; i++) {
      const r = projectOnSegment(p, coords[i], coords[i + 1]);
      const along = cum[i] + r.t * (cum[i + 1] - cum[i]);
      if (along < this.along - 25 || along < this.floor) continue;
      // prefer progress: penalise candidates far ahead
      const score = r.d + Math.max(0, along - this.along - 60) * 0.25;
      if (!best || score < best.score) best = { i, along, d: r.d, score };
      if (cum[i] > this.along + 300) break;
    }
    return best;
  }

  update(fix) {
    if (this.arrived) return this.state;
    // very poor fixes (indoors, urban canyon) would only make the position jump
    if ((fix.accuracy || 0) > 60) {
      this.state = { ...this.state, fix, offRoute: false };
      return this.state;
    }
    const p = fix.lngLat;
    const loc = this.locate(p);
    const tol = Math.max(OFF_ROUTE_M, Math.min(45, (fix.accuracy || 10) * 1.2));
    if (!loc || loc.d > tol) {
      this.offCount++;
      if (this.offCount >= OFF_ROUTE_FIXES && (fix.accuracy || 10) < 40) {
        this.offCount = 0;
        const res = this.rerouteFn(p, this.nextStop);
        if (res) {
          this.setRoute(res.route, res.maneuvers);
          this.dispatchEvent(new CustomEvent('reroute'));
          voice.say('Rerouting.');
          return this.update(fix);
        }
      }
    } else {
      this.offCount = 0;
      this.along = Math.max(this.along, loc.along);
      this.segIdx = loc.i;
    }
    // reached the next stop? (walked up to it along the route, or stand at its door)
    const stop = this.pendingStops[0];
    if (stop && (this.along > stop.at - ARRIVE_M || (this.along > stop.at - 80 && dist(p, stop.door) < ARRIVE_M))) {
      stop.reached = true;
      this.along = Math.max(this.along, stop.at);
      this.floor = stop.at;
      this.nextStop = stop.idx + 1;
      voice.say(`Stop ${stop.idx + 1}, ${stop.name}.${stop.then ? ` When you are ready, ${stop.then.toLowerCase()}.` : ''}`);
      this.dispatchEvent(new CustomEvent('stop', { detail: stop }));
    }
    const remaining = Math.max(0, this.route.length - this.along);
    const door = this.route.coords[this.route.coords.length - 1];
    if (remaining < ARRIVE_M || (dist(p, door) < ARRIVE_M && !this.pendingStops.length)) {
      this.arrived = true;
      voice.say(`You have arrived at ${this.dest.name}.`);
      this.state = this.snapshot(fix, 0);
      this.dispatchEvent(new CustomEvent('arrive'));
      return this.state;
    }
    this.state = this.snapshot(fix, remaining);
    this.announce();
    return this.state;
  }

  snapshot(fix, remaining = this.route.length) {
    const next = this.maneuvers.find(m => m.at > this.along + 3) || this.maneuvers[this.maneuvers.length - 1];
    const after = this.maneuvers[this.maneuvers.indexOf(next) + 1] || null;
    const toNext = Math.max(0, next.at - this.along);
    // a point ~15 m ahead along the route: what the AR arrow points at
    const look = pointAlong(this.route.coords, this.route.cum, this.along + Math.min(15, Math.max(6, toNext)));
    return {
      fix, next, after, toNext, remaining, along: this.along,
      lookAhead: look, offRoute: this.offCount > 0,
      progress: this.route.length ? this.along / this.route.length : 0,
    };
  }

  announce() {
    const { next, toNext } = this.state;
    const key = (tag) => `${next.at.toFixed(0)}:${tag}`;
    if (next.type === 'arrive' || next.type === 'stop') {
      if (toNext < 40 && !this.spoken.has(key('near'))) {
        this.spoken.add(key('near'));
        voice.say(`${next.type === 'stop' ? next.name : this.dest.name} is ahead, in ${formatDist(toNext)}.`);
      }
      return;
    }
    if (toNext < 14 && !this.spoken.has(key('now'))) {
      this.spoken.add(key('now')); this.spoken.add(key('soon'));
      voice.say(next.text + '.');
    } else if (toNext < 50 && toNext > 20 && !this.spoken.has(key('soon'))) {
      this.spoken.add(key('soon'));
      voice.say(`In ${formatDist(toNext)}, ${next.text.toLowerCase()}.`);
    }
  }
}
