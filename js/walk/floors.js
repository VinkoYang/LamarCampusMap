// Pads drawn flat on the ground that the feet did not know: small concrete walks and landings, laid a few centimetres over the
// terrain with a pull towards the eye (polygonOffset), too small for main.js to take as slabs. Anything opaque and drawn that way
// becomes a floor (Surface keeps only faces up to 40 cm over the terrain), so a shoe stands on it instead of 3.5 cm inside it. Surface reads corners as they are,
// so a pad that is turned or moved by its group is handed over with its corners where they are drawn.
const AT = { x: 0, y: 0, z: 0 };
export function floors(W) {
  let n = 0; W.group.updateMatrixWorld(true);
  W.group.traverse(o => {
    // a tile that lighter.js cut from a big mesh belongs to that mesh
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.parent?.isMesh) return; const m = [o.material].flat()[0], g = o.geometry; if (!m?.polygonOffset || m.transparent || m.alphaTest || !g.attributes.position?.array?.length) return;
    if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox; if (b.max.y - b.min.y > 1) return;      // how high a face may lie over the terrain is Surface's to say (40 cm)
    const e = o.matrixWorld.elements, plain = [0, 1, 2, 4, 5, 6, 8, 9, 10].every((i, k) => Math.abs(e[i] - (k % 4 === 0 ? 1 : 0)) < 1e-6) && Math.abs(e[12] - o.position.x) + Math.abs(e[13] - o.position.y) + Math.abs(e[14] - o.position.z) < 1e-6;
    if (W.slabs.add(plain ? o : { geometry: g.clone().applyMatrix4(o.matrixWorld), position: AT, key: o }) !== false) n++;
  });
  return n;
}
