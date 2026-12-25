// The 3D campus is in English only. Texts elsewhere may still carry a Chinese half beside the English one: it is not shown.
const HELP = [['W A S D', 'Walk. Press W twice to keep going'], ['Shift', 'Run, then sprint after two seconds'], ['C', 'Stroll'], ['Phone', 'Push the left thumb up to the lock and let go: you keep running. Touch the left side to stop'], ['Space', 'Jump'], ['V', 'Third or first person. Scroll to move the camera'], ['E', 'Use what is near: people, benches, bicycles, the shuttle, buildings'],
  ['J', 'Campus book: the official tour, jobs, birds to find'], ['Q', 'Moves: wave, cheer, clap, point, sit, selfie'], ['M', 'Campus map and suggested walks'], ['Z', 'Range of the small map: 90, 180 or 360 m'], ['T', 'Time, season and weather'], ['P', 'Photo mode with a free camera'], ['F', 'Fly over the campus'], ['N', 'Building names (hold)'], ['G', 'End the route or game'], ['Phone or C', 'In a photo: drag to look around, hold C to compare with 3D, Esc to walk out'], ['Esc', 'Menu and settings']];
export const zh = () => false;
export const t = s => s;
export const turnText = s => s;
export const help = () => HELP;
export function apply(root = document) {
  for (const e of root.querySelectorAll('[data-tp]')) e.placeholder = e.dataset.tp; for (const e of root.querySelectorAll('[data-ta]')) e.setAttribute('aria-label', e.dataset.ta);
}
