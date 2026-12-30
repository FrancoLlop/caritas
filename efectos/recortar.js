// Saca la parte de abajo de atrás de un sombrero: en la cabeza no se ve,
// y si se dibuja queda un hueco raro sobre la frente
export function sinFondoTrasero(THREE, geometria) {
  const g = geometria.index ? geometria.toNonIndexed() : geometria;
  g.computeBoundingBox();
  const zMedio = (g.boundingBox.min.z + g.boundingBox.max.z) / 2;
  const pos = g.attributes.position;
  const tri = new THREE.Triangle(), normal = new THREE.Vector3(), centro = new THREE.Vector3();
  const quedan = [];
  for (let i = 0; i < pos.count; i += 3) {
    tri.setFromAttributeAndIndices(pos, i, i + 1, i + 2);
    tri.getNormal(normal);
    tri.getMidpoint(centro);
    if (!(normal.y < -0.3 && centro.z < zMedio)) quedan.push(i, i + 1, i + 2);
  }
  g.setIndex(quedan);
  return g;
}
