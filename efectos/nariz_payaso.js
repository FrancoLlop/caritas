export default {
  icono: '🔴', nombre: 'Nariz de payaso',
  modelo: 'nariz_payaso.glb',
  imagen: 'nariz_payaso.png',
  punto: 4,               // punta de la nariz
  ancho: 0.27,
  modeloDePrueba(THREE) {
    return new THREE.Mesh(
      new THREE.SphereGeometry(0.5, 32, 24),
      new THREE.MeshStandardMaterial({ color: 0xe3131b, roughness: 0.25 })
    );
  }
};
