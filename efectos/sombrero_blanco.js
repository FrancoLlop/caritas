export default {
  icono: '🎩', nombre: 'Sombrero blanco',
  modelo: 'sombreroBlanco.glb',
  zona: 'cabeza',
  sombrero: true,                   // solo un sombrero a la vez
  punto: 10,                        // arriba de la frente
  ancho: 1.6,                       // tamaño respecto del ancho de la cara
  desplazamiento: [0, 0.2, -0.38], // altura y hacia atrás
  modeloDePrueba(THREE) {
    return new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.5, 0.4, 32),
      new THREE.MeshStandardMaterial({ color: 0xffffff }));
  }
};
