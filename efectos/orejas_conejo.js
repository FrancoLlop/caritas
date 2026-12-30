import { material, par, mover } from './orejas.js';

export default {
  icono: '🐰', nombre: 'Conejo', zona: 'cabeza',
  punto: 10, ancho: 1, desplazamiento: [0, 0, -0.2],
  origenPropio: true, escalaPropia: true,
  modeloDePrueba(THREE) {
    return par(THREE, 0.22, 0, 0.15, () => {
      const oreja = new THREE.Group();
      const afuera = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.6, 8, 24), material(THREE, 0xf4f1ee));
      afuera.scale.z = 0.35;
      afuera.position.y = 0.4;
      const adentro = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.48, 8, 24), material(THREE, 0xf5a3b5));
      adentro.scale.z = 0.2;
      adentro.position.set(0, 0.41, 0.04);
      oreja.add(afuera, adentro);
      return oreja;
    });
  },
  animar(grupo, datos) { mover(grupo, datos, { rigidez: 90, freno: 7, fuerza: 5, tic: 0.12 }); }
};
