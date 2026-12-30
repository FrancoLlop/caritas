// Sombrero de paja estilo anime: textura pintada, sombreado en bloques y contorno
import { sinFondoTrasero } from './recortar.js';

function texturaPaja(THREE) {
  const lienzo = document.createElement('canvas');
  lienzo.width = 1024; lienzo.height = 512;
  const c = lienzo.getContext('2d');
  c.fillStyle = '#f4c84a';
  c.fillRect(0, 0, 1024, 512);
  // Vueltas de la trenza
  for (let y = 0; y < 512; y += 26) {
    c.fillStyle = '#c98f2a';
    c.fillRect(0, y, 1024, 3);
  }
  // Trazos de paja (posiciones fijas, para que siempre salga igual)
  c.lineCap = 'round';
  for (let i = 0; i < 1400; i++) {
    const x = (i * 337) % 1024, y = (i * 91) % 512;
    c.strokeStyle = i % 3 ? '#d9a234' : '#ffe58a';
    c.lineWidth = 3;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + (i % 2 ? 9 : -9), y + 14); c.stroke();
  }
  const textura = new THREE.CanvasTexture(lienzo);
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.wrapS = textura.wrapT = THREE.RepeatWrapping;
  return textura;
}

export default {
  icono: '👒', nombre: 'Sombrero de paja',
  modelo: 'sombrero_paja.glb',
  imagen: 'sombrero_paja.png',
  zona: 'cabeza',
  punto: 10,                        // arriba de la frente
  ancho: 1.9,                       // tamaño respecto del ancho de la cara
  desplazamiento: [0, -0.04, -0.38], // altura y hacia atrás
  origenPropio: true,               // se apoya en la base de la copa
  modeloDePrueba(THREE) {
    const tonos = new THREE.DataTexture(new Uint8Array([120, 190, 255]), 3, 1, THREE.RedFormat);
    tonos.needsUpdate = true;
    const toon = (opciones) => new THREE.MeshToonMaterial({ gradientMap: tonos, ...opciones });
    const tinta = new THREE.MeshBasicMaterial({ color: 0x3a2208, side: THREE.BackSide });
    const grupo = new THREE.Group();
    const perfil = (puntos) => new THREE.LatheGeometry(puntos.map(([r, y]) => new THREE.Vector2(r, y)), 64);

    const pieza = (geometria, material, borde) => {
      grupo.add(new THREE.Mesh(geometria, material));
      const contorno = new THREE.Mesh(geometria, tinta);
      contorno.scale.set(...borde);
      grupo.add(contorno);
    };
    const paja = toon({ map: texturaPaja(THREE), side: THREE.FrontSide });

    // Ala (con el contorno solo adelante)
    const ala = perfil([[0.27, -0.012], [0.4, -0.022], [0.49, -0.035], [0.5, -0.022],
                        [0.49, -0.012], [0.4, 0.004], [0.27, 0.016]]);
    grupo.add(new THREE.Mesh(sinFondoTrasero(THREE, ala), paja));
    const borde = new THREE.Mesh(new THREE.TorusGeometry(0.498, 0.006, 8, 64, Math.PI),
      new THREE.MeshBasicMaterial({ color: 0x3a2208 }));
    borde.rotation.x = Math.PI / 2;
    borde.position.y = -0.024;
    grupo.add(borde);
    // Copa redondeada
    pieza(perfil([[0.28, 0], [0.272, 0.09], [0.255, 0.15], [0.21, 0.2],
                  [0.13, 0.228], [0.001, 0.238]]), paja, [1.03, 1.03, 1.03]);
    // Cinta roja
    pieza(perfil([[0.286, 0.012], [0.279, 0.085]]),
          toon({ color: 0xd8232a }), [1.008, 1, 1.008]);

    grupo.rotation.x = -0.1; // un poco echado para atrás
    const envoltura = new THREE.Group();
    envoltura.add(grupo);
    return envoltura;
  }
};
