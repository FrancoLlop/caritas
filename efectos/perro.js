// Perritos en estilo dibujo: orejas paradas con la punta doblada, nariz y lengua
import { par, mover } from './orejas.js';

export function crearPerro(THREE, { pelo, interior, manchas }) {
  const tonos = new THREE.DataTexture(new Uint8Array([130, 200, 255]), 3, 1, THREE.RedFormat);
  tonos.needsUpdate = true;
  const toon = (color, extra) => new THREE.MeshToonMaterial({ color, gradientMap: tonos, ...extra });
  const tinta = new THREE.MeshBasicMaterial({ color: 0x241409, side: THREE.BackSide });

  // Lámina gordita con contorno, a partir de un dibujo plano
  const lamina = (forma, color, grosor) => {
    const g = new THREE.ExtrudeGeometry(forma, {
      depth: grosor, bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 3, curveSegments: 24
    });
    const grupo = new THREE.Group();
    const borde = g.clone();
    borde.computeBoundingBox();
    const c = borde.boundingBox.getCenter(new THREE.Vector3());
    borde.translate(-c.x, -c.y, -c.z).scale(1.09, 1.07, 1.3).translate(c.x, c.y, c.z);
    grupo.add(new THREE.Mesh(g, toon(color)), new THREE.Mesh(borde, tinta));
    return grupo;
  };
  const mancha = (donde, x, y, z, r) => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 16), toon(0x1d1d22));
    m.position.set(x, y, z);
    donde.add(m);
  };

  const orejas = par(THREE, 0.34, -0.02, 0.3, (lado) => {
    const oreja = new THREE.Group();
    const base = new THREE.Shape();
    base.moveTo(-0.16, 0);
    base.quadraticCurveTo(-0.14, 0.26, -0.07, 0.36);
    base.lineTo(0.09, 0.36);
    base.quadraticCurveTo(0.17, 0.22, 0.16, 0);
    base.closePath();
    const centro = new THREE.Shape();
    centro.moveTo(-0.08, 0.04);
    centro.quadraticCurveTo(-0.07, 0.24, 0.01, 0.31);
    centro.quadraticCurveTo(0.09, 0.2, 0.08, 0.04);
    centro.closePath();
    const adentro = new THREE.Mesh(new THREE.ShapeGeometry(centro, 24), toon(interior));
    adentro.position.z = 0.078;

    // La punta cae hacia adelante y hacia afuera
    const punta = new THREE.Shape();
    punta.moveTo(-0.085, 0);
    punta.quadraticCurveTo(-0.06, -0.14, lado * 0.07, -0.2);
    punta.quadraticCurveTo(0.11, -0.1, 0.105, 0);
    punta.closePath();
    const doblez = lamina(punta, pelo, 0.03);
    doblez.position.set(0, 0.36, 0.1);
    doblez.rotation.x = -0.25;

    oreja.add(lamina(base, pelo, 0.05), adentro, doblez);
    if (manchas) {
      mancha(oreja, -0.105, 0.11, 0.08, 0.038);
      mancha(oreja, 0.11, 0.2, 0.08, 0.03);
      mancha(doblez, lado * 0.035, -0.08, 0.06, 0.045);
    }
    return oreja;
  });
  orejas.name = 'orejas';

  // Nariz con forma de corazón redondeado y puntitos de bigote
  const hocico = new THREE.Group();
  hocico.name = 'hocico';
  const nariz = new THREE.Shape();
  nariz.moveTo(0, -0.075);
  nariz.bezierCurveTo(-0.06, -0.05, -0.14, 0.02, -0.1, 0.055);
  nariz.bezierCurveTo(-0.06, 0.085, 0.06, 0.085, 0.1, 0.055);
  nariz.bezierCurveTo(0.14, 0.02, 0.06, -0.05, 0, -0.075);
  hocico.add(lamina(nariz, 0x26181a, 0.04));
  const brillo = new THREE.Mesh(new THREE.CircleGeometry(0.018, 16), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  brillo.position.set(-0.04, 0.035, 0.08);
  hocico.add(brillo);
  for (const lado of [-1, 1]) {
    for (const [x, y] of [[0.17, -0.05], [0.23, -0.035], [0.2, -0.1]]) mancha(hocico, lado * x, y, 0, 0.014);
  }

  // La lengua se dibuja siempre por encima de la cara
  const lengua = new THREE.Group();
  lengua.name = 'lengua';
  const forma = new THREE.Shape();
  forma.moveTo(-0.09, 0);
  forma.bezierCurveTo(-0.1, -0.14, -0.14, -0.34, 0, -0.34);
  forma.bezierCurveTo(0.14, -0.34, 0.1, -0.14, 0.09, 0);
  forma.closePath();
  const plana = (geometria, color, orden) => {
    const m = new THREE.Mesh(geometria,
      new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true }));
    m.renderOrder = orden;
    return m;
  };
  const contorno = plana(new THREE.ShapeGeometry(forma, 24), 0x241409, 2);
  contorno.scale.set(1.12, 1.05, 1);
  const surco = plana(new THREE.PlaneGeometry(0.012, 0.22), 0xc43e60, 4);
  surco.position.y = -0.13;
  lengua.add(contorno, plana(new THREE.ShapeGeometry(forma, 24), 0xf4688a, 3), surco);
  lengua.visible = false;

  const perro = new THREE.Group();
  perro.add(orejas, hocico, lengua);
  return perro;
}

const acercar = (a, b, k) => a + (b - a) * k;

export function animarPerro(perro, datos) {
  mover(perro.getObjectByName('orejas'), datos, { rigidez: 120, freno: 9, fuerza: 4, tic: 0.12 });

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
