import { crearPerro, animarPerro } from './perro.js';

export default {
  icono: '🐶', nombre: 'Perrito', zona: 'cabeza',
  punto: 10, ancho: 1, desplazamiento: [0, -0.02, -0.08],
  origenPropio: true, escalaPropia: true,
  modeloDePrueba: (THREE) => crearPerro(THREE, { pelo: 0xb9773c, interior: 0xf2a0a8, manchas: false }),
  animar: animarPerro
};
