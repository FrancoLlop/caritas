export default {
  icono: '👓', nombre: 'Lentes',
  modelo: 'lentes.glb',   // modelo 3D (opcional)
  imagen: 'lentes.png',   // o imagen plana (opcional)
  punto: 168,             // entre los ojos
  ancho: 1.0,             // tamaño respecto del ancho de la cara
  apoyaAdelante: true,    // el frente va en el punto y las patillas hacia atrás
  modeloDePrueba(THREE) {
    const grupo = new THREE.Group();
    const marco = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.4 });
    const vidrio = new THREE.MeshStandardMaterial({ color: 0x223355, transparent: true, opacity: 0.45 });
    const pieza = (geometria, material, x, y, z) => {
      const m = new THREE.Mesh(geometria, material);
      m.position.set(x, y, z);
      grupo.add(m);
    };
    for (const lado of [-1, 1]) {
      pieza(new THREE.TorusGeometry(0.19, 0.025, 12, 40), marco, lado * 0.25, 0, 0);
      pieza(new THREE.CircleGeometry(0.19, 40), vidrio, lado * 0.25, 0, 0);
      pieza(new THREE.BoxGeometry(0.03, 0.03, 0.75), marco, lado * 0.47, 0.03, -0.375);
    }
    pieza(new THREE.BoxGeometry(0.12, 0.03, 0.03), marco, 0, 0.05, 0);
    return grupo;
  }
};
