// Stairs under the feet, outdoors and inside a building, in one form: { p, n, H }. p describes the flight: ax, ay (a point on the edge
// of the top landing, map coordinates: east and north), ux, uy (along that edge), n1 (where the steps begin past it), run and rise of
// one step, k steps. n = metres down the flight from its first step. H(x, z) = the height of the tread under a point of the walk (x
// east, z south). Inside, the room answers through W.treads; outdoors covered.js does.
import { stairAt, treadAt } from './covered.js';

export function stepAt(W, x, z, y = 0, m = 0) {
  if (W.treads) return W.treads(x, z, y, m);
  const s = stairAt(W, x, -z, m); if (!s) return null; s.H = W.treadH ||= (x, z) => treadAt(W, x, -z); return s;
}
// the speed the walker keeps on a stair, or 0 when there is none: one tread a step walking, two when running
export const stairSpeed = (W, P, run) => stepAt(W, P.x, P.z, P.y, .6) ? run ? 1.9 : 1 : 0;
