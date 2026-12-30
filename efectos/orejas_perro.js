import { material, par, mover } from './orejas.js';

export default {
  icono: '🐶', nombre: 'Perrito', zona: 'cabeza',
  punto: 10, ancho: 1, desplazamiento: [0, -0.02, -0.15],
  origenPropio: true, escalaPropia: true,
  modeloDePrueba(THREE) {
    // La inclinación negativa las abre hacia afuera, caídas
    return par(THREE, 0.42, 0, -0.45, () => {
      const oreja = new THREE.Group();
      const afuera = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), material(THREE, 0x8a5a32));
      afuera.scale.set(0.18, 0.36, 0.08);
      afuera.position.y = -0.28;
      const adentro = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), material(THREE, 0xc48a5a));
      adentro.scale.set(0.11, 0.26, 0.05);
      adentro.position.set(0, -0.3, 0.05);
      oreja.add(afuera, adentro);
      return oreja;
    });
  },
  animar(grupo, datos) { mover(grupo, datos, { rigidez: 60, freno: 5, fuerza: 6, tic: 0.06 }); }
};
