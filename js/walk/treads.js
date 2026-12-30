// Stairs under the feet, outdoors and inside a building, in one form: { p, n, H }. p describes the flight: ax, ay (a point on the edge
// of the top landing, map coordinates: east and north), ux, uy (along that edge), n1 (where the steps begin past it), run and rise of
// one step, k steps. n = metres down the flight from its first step. H(x, z) = the height of the tread under a point of the walk (x
// east, z south). Inside, the room answers through W.treads; outdoors covered.js does.
import { stairAt, treadAt } from './covered.js';

// room: whether the one asking stands in a room. A person of a room seen from outside, or of the campus while you are inside, has none
export function stepAt(W, x, z, y = 0, m = 0, room = !!W.treads) {
  if (room !== !!W.treads) return null; if (W.treads) return W.treads(x, z, y, m);
  const s = stairAt(W, x, -z, m); if (!s) return null; s.H = W.treadH ||= (x, z) => treadAt(W, x, -z); return s;
}
// the speed the walker keeps on a stair, or 0 when there is none: one tread a step walking, two when running
export const stairSpeed = (W, P, run) => stepAt(W, P.x, P.z, P.y, .6) ? run ? 1.9 : 1 : 0;

// On a phone only a few people place their feet one by one: those within 15 m of the camera who are on a stair, six at most in a frame.
// Everybody else stands on the slope of the stair, lifted so that no foot goes into a step (settle in feet.js)
const near = { tick: -1, n: 0 };
export function careful(W, p, cam, tick) {
  if (tick !== near.tick) { near.tick = tick; near.n = 0; } if (near.n >= 6) return false; const c = cam?.position || p.pos;
  if (Math.hypot(p.pos.x - c.x, p.pos.z - c.z) > 15 || !stepAt(W, p.pos.x, p.pos.z, p.pos.y, .7, inRoom(p))) return false; near.n++; return true;
}
export const inRoom = p => !!p.root.parent?.userData.room;
