// Test versions of the 3D campus, the newest first. Git tags: v0.n (earlier ones: v3-cpN).
// V0.n is given out only when work goes to main: the number after the one on origin/main. A branch names its own versions after itself (orbs-1, interiors-3),
// here, in sw.js and in tags; on merging they become one V0.n entry. See README.
export const VERSIONS = [
  ['V0.23', '2026-12-24', ['63 people to choose from instead of 22, with buttons for women, men, sport and work', 'The exercise and yoga groups move like real people: motion captured by Carnegie Mellon University']],
  ['V0.22', '2026-12-24', ['New look for all buttons and panels: icons, softer corners, clearer choices, larger targets for fingers', 'Start from: a list of buildings you can search by name or number', 'Phones: five buttons at the side, the others behind More; the start page also fits a phone on its side']],
  ['V0.21', '2026-12-24', ['Start page: all 22 people in a row with their pictures. Swipe, drag or scroll, and tap one', 'The chosen person stands in full view above the row']],
  ['V0.20', '2026-12-24', ['No more stops when you turn round or walk up to something for the first time: shaders, pictures and rooms are made ready before you start', 'Four times as many people on phones', 'The speed test runs across the campus and lists every jerk']],
  ['V0.19', '2026-12-24', ['Speed test in the menu, so no special address is needed']],
  ['V0.18', '2026-12-24', ['A quarter to two fifths fewer drawing steps per frame on phones, with the same picture', 'A test page, walk.html?test, that tells what slows this device down']],
  ['V0.17', '2026-12-24', ['Lighter on phones: far less to draw, and the picture adjusts itself before it stutters', 'Always starts in third person', 'Feet stand on plazas, decks, sidewalks and pitches instead of sinking in', 'Run lock on phones: push the stick up to the lock and let go', 'Walk through a door in one take, in and out', 'The time panel has a close button', 'Storm and tornado drills moved to the separate safety app', 'Snow days have wheel ruts on the roads and footprints on the walks, yours included', 'Distant lights no longer glare at night', 'The information desk, the food counter and the shopkeepers answer you; campus staff wear a red LU polo', 'No more pier in front of the west door of the Setzer Center']],
  ['V0.16', '2026-12-24', ['Open doors you can see through, and folding stairs to walk in Cherry', 'Floor plan as the small map inside buildings', 'Cars stop at crosswalks; yellow signs flash while people cross', 'Brake lights, turn signals, headlights, fewer cars at night, a sound for each kind of car', 'Black bus shelters with the red LAMAR pillar', 'Leaves fall in autumn and blow over the lawn', 'Yoga, workouts and joggers; no more gliding walkers or vanishing dogs', 'People talk about their courses and this season\'s events', 'Field and stadium lights brighten the pitch after dark', 'Sidewalks joined; trees, lamps and bins moved off them']],
  ['V0.15', '2026-12-24', ['Setzer Student Center at its true size', 'New pigeons, camera follows under roofs']],
  ['V0.14', '2026-12-24', ['Live campus behind indoor glass, joggers, umbrellas, step-free routes']],
  ['V0.13', '2026-12-24', ['Cherry Engineering inside, the chemical plant, stadium suites']],
];
export const VERSION = VERSIONS[0][0];
