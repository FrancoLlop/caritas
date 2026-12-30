import { material, par, mover } from './orejas.js';

export default {
  icono: '🐱', nombre: 'Gatito', zona: 'cabeza',
  punto: 10, ancho: 1, desplazamiento: [0, -0.02, -0.2],
  origenPropio: true, escalaPropia: true,
  modeloDePrueba(THREE) {
    return par(THREE, 0.32, 0, 0.35, () => {
      const oreja = new THREE.Group();
      const afuera = new THREE.Mesh(new THREE.ConeGeometry(0.21, 0.38, 32), material(THREE, 0x3b3b42));
      afuera.scale.z = 0.4;
      afuera.position.y = 0.17;
      const adentro = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.25, 32), material(THREE, 0xf08ca0));
      adentro.scale.z = 0.25;
      adentro.position.set(0, 0.13, 0.08);
      oreja.add(afuera, adentro);
      return oreja;
    });
  },
  animar(grupo, datos) { mover(grupo, datos, { rigidez: 220, freno: 14, fuerza: 4, tic: 0.2 }); }
};
