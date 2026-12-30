import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FaceLandmarker, FilesetResolver } from 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs';
import { efectos } from './efectos/lista.js';
import { crearFiltros } from './filtros.js';

const video = document.getElementById('video');
const lienzo = document.getElementById('lienzo');
const aviso = document.getElementById('aviso');
const botones = document.getElementById('botones');

const renderer = new THREE.WebGLRenderer({ canvas: lienzo, alpha: true, antialias: true });
const escena = new THREE.Scene();
const camara = new THREE.OrthographicCamera(0, 1, 1, 0, -5000, 5000);
escena.add(new THREE.HemisphereLight(0xffffff, 0x444444, 2.5));
const sol = new THREE.DirectionalLight(0xffffff, 1.5);
sol.position.set(0.3, 0.5, 1);
escena.add(sol);

// Cabeza invisible: tapa lo que queda por detrás (las patillas de los lentes)
const cabeza = new THREE.Mesh(
  new THREE.SphereGeometry(1, 32, 24),
  new THREE.MeshBasicMaterial({ colorWrite: false })
);
cabeza.renderOrder = -1;
cabeza.visible = false;
escena.add(cabeza);
const activos = new Map(); // efecto -> dibujo en pantalla
const filtros = crearFiltros(video);
escena.add(filtros.fondo);

// Deja el modelo midiendo 1 de ancho y centrado en su punto de apoyo
function normalizar(modelo, efecto) {
  const caja = new THREE.Box3().setFromObject(modelo);
  const tam = caja.getSize(new THREE.Vector3());
  const centro = caja.getCenter(new THREE.Vector3());
  if (efecto.apoyaAdelante) centro.z = caja.max.z; // lentes: manda el frente
  if (!efecto.origenPropio) modelo.position.sub(centro);
  const grupo = new THREE.Group();
  grupo.add(modelo);
  grupo.scale.setScalar(1 / tam.x);
  return grupo;
}

function imagenPlana(textura) {
  textura.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ map: textura, transparent: true, depthTest: false });
  const malla = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  malla.renderOrder = 1;
  return malla;
}

// Orden: modelo 3D (.glb), si no hay, imagen (.png), si no, el dibujo de prueba
function crearDibujo(efecto) {
  const raiz = new THREE.Group();
  raiz.visible = false;
  if (efecto.filtro) return raiz; // los filtros no dibujan un objeto
  const prueba = normalizar(efecto.modeloDePrueba(THREE), efecto);
  raiz.add(prueba);
  const reemplazar = (objeto, es3D) => {
    raiz.clear();
    raiz.add(objeto);
    raiz.userData.plano = !es3D;
  };
  new GLTFLoader().load(
    `efectos/${efecto.modelo}`,
    (gltf) => reemplazar(normalizar(gltf.scene, efecto), true),
    undefined,
    () => new THREE.TextureLoader().load(`efectos/${efecto.imagen}`,
      (t) => reemplazar(imagenPlana(t), false), undefined, () => {})
  );
  return raiz;
}

for (const efecto of efectos) {
  const boton = document.createElement('button');
  const icono = document.createElement('span');
  icono.textContent = efecto.icono || '✨';
  boton.append(icono, efecto.nombre);
  boton.onclick = () => {
    if (activos.has(efecto)) {
      escena.remove(activos.get(efecto));
      activos.delete(efecto);
    } else {
      // Si otro efecto ocupa la misma zona, se saca primero
      for (const otro of activos.keys()) {
        if (efecto.zona && otro.zona === efecto.zona) botones.children[efectos.indexOf(otro)].click();
      }
      const malla = crearDibujo(efecto);
      escena.add(malla);
      activos.set(efecto, malla);
    }
    boton.classList.toggle('activo');
  };
  botones.appendChild(boton);
}

// Punto de la cara en píxeles, espejado como en una selfie (x, y, profundidad)
function punto(cara, i) {
  const W = video.videoWidth, H = video.videoHeight;
  return new THREE.Vector3((1 - cara[i].x) * W, (1 - cara[i].y) * H, -cara[i].z * W);
}

// Hacia dónde mira la cabeza, espejado
function giroDeCabeza(matriz) {
  const q = new THREE.Quaternion();
  new THREE.Matrix4().fromArray(matriz.data).decompose(new THREE.Vector3(), q, new THREE.Vector3());
  return q.set(q.x, -q.y, -q.z, q.w);
}

function acomodar(objeto, efecto, cara, giro) {
  const anchoCara = punto(cara, 234).distanceTo(punto(cara, 454));
  objeto.position.copy(punto(cara, efecto.punto));
  if (efecto.desplazamiento) {
    const corrimiento = new THREE.Vector3(...efecto.desplazamiento);
    objeto.position.add(corrimiento.applyQuaternion(giro).multiplyScalar(anchoCara));
  }
  objeto.scale.setScalar(anchoCara * efecto.ancho);
  if (objeto.userData.plano) {
    // La imagen plana solo se inclina, no se da vuelta
    objeto.rotation.set(0, 0, new THREE.Euler().setFromQuaternion(giro, 'YXZ').z);
  } else {
    objeto.quaternion.copy(giro);
  }
  objeto.visible = true;
}

function acomodarCabeza(cara, giro) {
  const anchoCara = punto(cara, 234).distanceTo(punto(cara, 454));
  cabeza.position.copy(punto(cara, 234)).add(punto(cara, 454)).multiplyScalar(0.5);
  cabeza.scale.set(0.47, 0.65, 0.42).multiplyScalar(anchoCara);
  cabeza.quaternion.copy(giro);
  cabeza.visible = true;
}

// Junta la cámara (espejada) con los efectos y la descarga como imagen
const botonFoto = document.getElementById('foto');
botonFoto.onclick = () => {
  const foto = document.createElement('canvas');
  foto.width = video.videoWidth;
  foto.height = video.videoHeight;
  const c = foto.getContext('2d');
  c.save();
  c.translate(foto.width, 0);
  c.scale(-1, 1);
  c.drawImage(video, 0, 0);
  c.restore();
  renderer.render(escena, camara); // redibuja justo antes de copiar
  c.drawImage(lienzo, 0, 0, foto.width, foto.height);
  foto.toBlob((blob) => {
    const enlace = document.createElement('a');
    enlace.href = URL.createObjectURL(blob);
    enlace.download = `caritas-${Date.now()}.jpg`;
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(enlace.href), 10000);
  }, 'image/jpeg', 0.92);
};

// Tocar la pantalla esconde los botones; volver a tocar los muestra
lienzo.addEventListener('click', () => document.body.classList.toggle('oculto'));

async function arrancar() {
  if (!navigator.mediaDevices) throw new Error('la cámara solo funciona con https o en localhost');
  // En el celu pedimos menos resolución para que vaya fluido
  const tactil = matchMedia('(pointer: coarse)').matches;
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: 'user', ...(tactil && { width: { ideal: 640 }, height: { ideal: 480 } }) },
    audio: false
  });
  video.srcObject = stream;
  await video.play();

  const archivos = await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm');
  // Con la placa gráfica (GPU) es mucho más rápido; si no se puede, usa el procesador
  const crearDetector = (delegate) => FaceLandmarker.createFromOptions(archivos, {
    baseOptions: {
      modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
      delegate
    },
    runningMode: 'VIDEO',
    numFaces: 1,
    outputFacialTransformationMatrixes: true
  });
  const detector = await crearDetector('GPU').catch(() => crearDetector('CPU'));
  aviso.textContent = '';
  botonFoto.disabled = false;

  let ancho = 0, alto = 0, ultimo = -1;
  function cuadro() {
    requestAnimationFrame(cuadro);
    // Solo trabajamos cuando la cámara trae una imagen nueva
    if (video.currentTime === ultimo) return;
    ultimo = video.currentTime;
    if (video.videoWidth !== ancho || video.videoHeight !== alto) {
      ancho = video.videoWidth; alto = video.videoHeight;
      renderer.setSize(ancho, alto, false);
      camara.right = ancho; camara.top = alto;
      camara.updateProjectionMatrix();
    }
    const resultado = detector.detectForVideo(video, performance.now());
    const cara = resultado.faceLandmarks[0];
    if (cara) {
      const giro = giroDeCabeza(resultado.facialTransformationMatrixes[0]);
      acomodarCabeza(cara, giro);
      for (const [efecto, objeto] of activos) {
        if (!efecto.filtro) acomodar(objeto, efecto, cara, giro);
      }
    } else {
      cabeza.visible = false;
      for (const objeto of activos.values()) objeto.visible = false;
    }
    const encendidos = new Set([...activos.keys()].map((e) => e.filtro).filter(Boolean));
    filtros.actualizar(encendidos, cara && ((i) => punto(cara, i)));
    renderer.render(escena, camara);
  }
  cuadro();
}

arrancar().catch((e) => {
  aviso.textContent = 'No se pudo arrancar: ' + e.message;
});
