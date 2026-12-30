// Perrito: orejas caídas, hocico y lengua que sale al abrir la boca
import { material, par, mover } from './orejas.js';

function esfera(THREE, color, escala, x, y, z, opciones) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), material(THREE, color));
  Object.assign(m.material, opciones);
  m.scale.set(...escala);
  m.position.set(x, y, z);
  return m;
}

export default {
  icono: '🐶', nombre: 'Perrito', zona: 'cabeza',
  punto: 10, ancho: 1, desplazamiento: [0, -0.02, -0.04],
  origenPropio: true, escalaPropia: true,
  modeloDePrueba(THREE) {
    const perro = new THREE.Group();

    // La inclinación negativa abre las orejas hacia afuera
    const orejas = par(THREE, 0.46, 0.04, -0.45, () => {
      const oreja = new THREE.Group();
      oreja.add(
        esfera(THREE, 0x8a5a32, [0.19, 0.37, 0.08], 0, -0.27, 0),
        esfera(THREE, 0xd9a0a0, [0.11, 0.26, 0.05], 0, -0.3, 0.05));
      return oreja;
    });
    orejas.name = 'orejas';

    const hocico = new THREE.Group();
    hocico.name = 'hocico';
    hocico.add(
      esfera(THREE, 0x1c1412, [0.14, 0.1, 0.09], 0, 0, 0, { roughness: 0.35 }),
      esfera(THREE, 0xffffff, [0.028, 0.016, 0.01], -0.045, 0.045, 0.09));

    // La lengua se dibuja siempre por encima de la cara
    const lengua = new THREE.Group();
    lengua.name = 'lengua';
    const arriba = { depthTest: false, transparent: true };
    const carne = esfera(THREE, 0xf2718a, [0.14, 0.23, 0.04], 0, -0.17, 0, arriba);
    const surco = esfera(THREE, 0xc94763, [0.008, 0.15, 0.01], 0, -0.14, 0.045, arriba);
    carne.renderOrder = 2;
    surco.renderOrder = 3;
    lengua.add(carne, surco);
    lengua.visible = false;

    perro.add(orejas, hocico, lengua);
    return perro;
  },
  animar(perro, datos) {
    mover(perro.getObjectByName('orejas'), datos, { rigidez: 60, freno: 5, fuerza: 6, tic: 0.06 });

    const { local, t, dt } = datos;
    perro.getObjectByName('hocico').position.copy(local(4));

    const lengua = perro.getObjectByName('lengua');
    const abertura = local(13).distanceTo(local(14));
    const estado = lengua.userData;
    if (abertura > 0.07) estado.afuera = true;
    if (abertura < 0.04) estado.afuera = false;
    // Sale y entra de a poco
    estado.largo = acercar(estado.largo || 0, estado.afuera ? 1 : 0, Math.min(1, dt * 14));
    lengua.visible = estado.largo > 0.05;
    lengua.position.copy(local(14));
    lengua.scale.set(1, estado.largo, 1);
    lengua.rotation.z = Math.sin(t * 6) * 0.06;
  }
};

const acercar = (a, b, k) => a + (b - a) * k;
