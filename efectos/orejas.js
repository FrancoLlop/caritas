// Partes comunes de las orejas. Las medidas van en "anchos de cara"
export function material(THREE, color) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.85 });
}

// Arma el par: forma(lado) devuelve una oreja con la base en su origen
export function par(THREE, x, y, inclinacion, forma) {
  const grupo = new THREE.Group();
  for (const lado of [-1, 1]) {
    const oreja = new THREE.Group();
    oreja.position.set(lado * x, y, 0);
    oreja.userData = { lado, base: -lado * inclinacion, angulo: 0, velocidad: 0 };
    oreja.rotation.z = oreja.userData.base;
    oreja.add(forma(lado));
    grupo.add(oreja);
  }
  return grupo;
}

// Rebote como un resorte: se sacuden cuando movés la cabeza y cada tanto solas
export function mover(grupo, { t, dt, vx, vy }, { rigidez, freno, fuerza, tic }) {
  for (const oreja of grupo.children) {
    const o = oreja.userData;
    const empuje = (vx + vy * o.lado) * fuerza;
    o.velocidad += (-rigidez * o.angulo - freno * o.velocidad) * dt + empuje;
    o.angulo = Math.max(-0.7, Math.min(0.7, o.angulo + o.velocidad * dt));
    const solo = Math.sin(t * 2 + o.lado) * 0.04 +
      ((t + (o.lado > 0 ? 1.3 : 0)) % 3.5 < 0.25 ? Math.sin(t * 25) * tic : 0);
    oreja.rotation.z = o.base + o.angulo + solo * o.lado;
  }
}
