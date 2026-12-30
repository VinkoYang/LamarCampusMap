// The light and dark of the whole picture, in one place: how much contrast, how the sun stands to the light of the sky, how pale the ground is
// and how long the picture is exposed. The rest reads it from here: weather.js the lamps of the sky, world.js, streets.js and fields.js the ground,
// post.js nothing at all, as the contrast sits in the tone curve that three.js uses with and without it, so a phone and a computer look alike.
import { ShaderChunk } from 'three';

export const STEP = 2;                                       // contrast in steps, each 1.1 times: 0 none, 2, 3. The one number to change
export const TONE = {
  sun: 4.5 / 4.1, sky: 3.0 / 3.3,                            // by a clear day: the sun stronger, the fill from the sky weaker, so shadows are shadows; the contrast deepens them further
  expo: { base: .86, clear: 1.32, grey: 1.4 },               // the exposure of old, still used in the rooms, and how many times as long outdoors by day
  air: .8,                                                   // how much of that longer exposure the sky and the haze are spared, or the blue washes out
  pale: 3.2,                                                 // how much pale paving, sand and soil are held back; dark ground hardly feels it
};
const asked = typeof location === 'object' && new URLSearchParams(location.search).get('contrast'), step = asked ? Math.max(0, Math.min(5, +asked || 0)) : STEP;      // ?contrast=3 to look at another step
export const CONTRAST = 1.1 ** step;

// Contrast as film and games do it: a power round a middle grey that stays where it is, before the curve rolls the lights off. Nothing is cut off:
// from TOE down the darks keep the differences they have, so shade does not go black, and a white wall does not burn out.
const GREY = '.303', TOE = '.1', A = 'color *= toneMappingExposure / 0.6;', P = 'tonemapping_pars_fragment';      // .303 comes out of the curve as 128 of 255
if (step && ShaderChunk[P].includes(A)) ShaderChunk[P] = ShaderChunk[P].replace(A, `${A}\n\tcolor = max( color, vec3( 0.0 ) ); color *= pow( max( color, vec3( ${TOE} ) ) / ${GREY}, vec3( ${(CONTRAST - 1).toFixed(4)} ) );`);
else if (step) console.warn('tone: the curve of three.js changed, no contrast');

// at night the exposure gives back exactly what the contrast takes from the darks, whatever the step
TONE.expo.night = (TOE / GREY) ** (1 - CONTRAST);

// The paler the ground, the more it is held back; lawns and painted green stay. White lines keep half of their white.
export const PALE = `
  vec3 paleGround(vec3 c){ float L = dot(c, vec3(.2126, .7152, .0722)), m = max(max(c.r, c.g), c.b), green = smoothstep(.04, .22, (c.g - max(c.r, c.b)) / max(m, .001)); return c * mix(mix(1. / (1. + ${TONE.pale.toFixed(2)} * L), .55, smoothstep(.62, .85, L)), 1., green); }`;
export const pale = ([r, g, b]) => { const k = 1 / (1 + TONE.pale * (.2126 * r + .7152 * g + .0722 * b)); return [r * k, g * k, b * k]; };

// how much longer than of old the picture is exposed just now: what is lit by itself (rooms behind glass, photo balls) divides by it
export const gain = { value: 1 };
