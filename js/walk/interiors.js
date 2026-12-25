// More buildings you can walk into. One entry per building, one file per building in js/walk/interiors/.
// main.js opens the doors on the facade, the small map draws the plan, sees in from outside and lights the room from what is given here.
//   id     building id, as in the place list (dbg.places)
//   name   shown at the door
//   load   optional: async () => data (a JSON traced from the plan)
//   pose   (W, data) => Matrix4, room metres to world metres; use place() in window.js
//   list   data => [{ n, x, z, face }], the ways out in room metres; face is the yaw that looks into the room
//   make   (Room, data, low) => R, see cherry.js: R.title, R.box, R.exits, R.glass, R.lit = { up }, R.names, R.marks, R.wallAt, R.floor, R.lid
//   color  optional: walls of the short passage behind the outer door
import science from './interiors/science-technology-building.js';
import library from './interiors/mary-john-gray-library.js';
import plummer from './interiors/plummer.js';
import montagne from './interiors/montagne-center.js';
import phelan from './interiors/dade-phelan-building.js';

export const MORE = [science, library, plummer, montagne, phelan];
