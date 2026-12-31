import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FaceLandmarker, FilesetResolver } from 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs';
import { efectos } from './efectos/lista.js';
import { crearFiltros } from './filtros.js';
import { crearDetectorLiviano } from './liviano.js';
import { sinFondoTrasero } from './efectos/recortar.js';

const video = document.getElementById('video');
const lienzo = document.getElementById('lienzo');
const aviso = document.getElementById('aviso');
const botones = document.getElementById('botones');

const tactil = matchMedia('(pointer: coarse)').matches; // celu o tablet
let LADO_VISTA = tactil ? 480 : 960; // lado más largo de la vista en vivo
const vista = document.createElement('canvas');  // imagen achicada, para ir fluido
const grande = document.createElement('canvas'); // imagen completa, para la foto
// Copia chiquita solo para el detector. Vive en memoria común (no en la placa gráfica),
// porque en celulares viejos traer la imagen de vuelta desde la placa es lentísimo
const entrada = document.createElement('canvas');
const lapizEntrada = entrada.getContext('2d', { willReadFrequently: true });
let ultimoResultado = null, saltear = 0, msDetector = 0, msDibujo = 0;
let W = 0, H = 0;
let espejo = true; // la frontal se ve como en un espejo; la trasera, tal cual
let lado = 'user';  // cámara pedida: 'user' (frontal) o 'environment' (trasera) // tamaño de la imagen que se está procesando
const renderer = new THREE.WebGLRenderer({ canvas: lienzo, alpha: true, antialias: !tactil });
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

// Tapa invisible con el contorno real de la cara, para que los sombreros no dejen un hueco raro
const CONTORNO = [10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,
  152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109];
const geoCara = new THREE.BufferGeometry();
geoCara.setAttribute('position', new THREE.BufferAttribute(new Float32Array((CONTORNO.length + 1) * 3), 3));
geoCara.setIndex(CONTORNO.flatMap((_, i) => [0, i + 1, ((i + 1) % CONTORNO.length) + 1]));
const tapaCara = new THREE.Mesh(geoCara,
  new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }));
tapaCara.renderOrder = -1;
tapaCara.frustumCulled = false;
tapaCara.visible = false;
escena.add(tapaCara);
const activos = new Map(); // efecto -> dibujo en pantalla
const filtros = crearFiltros();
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
  if (!efecto.escalaPropia) grupo.scale.setScalar(1 / tam.x);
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
  if (efecto.pantalla) return crearPantalla();
  const prueba = normalizar(efecto.modeloDePrueba(THREE), efecto);
  raiz.add(prueba);
  if (!efecto.modelo) return raiz; // dibujado en código, no busca archivos
  const reemplazar = (objeto, es3D) => {
    raiz.clear();
    raiz.add(objeto);
    raiz.userData.plano = !es3D;
  };
  new GLTFLoader().load(
    `efectos/${efecto.modelo}`,
    (gltf) => {
      if (efecto.sombrero) {
        gltf.scene.traverse((o) => { if (o.isMesh) o.geometry = sinFondoTrasero(THREE, o.geometry); });
      }
      reemplazar(normalizar(gltf.scene, efecto), true);
    },
    undefined,
    () => new THREE.TextureLoader().load(`efectos/${efecto.imagen}`,
      (t) => reemplazar(imagenPlana(t), false), undefined, () => {})
  );
  return raiz;
}

// Plano que tapa toda la imagen, para efectos que se dibujan sobre la pantalla
function crearPantalla() {
  const lienzo2d = document.createElement('canvas');
  const material = new THREE.MeshBasicMaterial({ transparent: true, depthTest: false });
  const plano = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  plano.renderOrder = 10;
  plano.userData = { lienzo2d };
  return plano;
}

function actualizarPantalla(plano, efecto, cara) {
  const { lienzo2d } = plano.userData;
  const escala = Math.min(1, 480 / Math.max(W, H));
  const an = Math.round(W * escala), al = Math.round(H * escala);
  if (!plano.material.map || lienzo2d.width !== an || lienzo2d.height !== al) {
    lienzo2d.width = an; lienzo2d.height = al;
    plano.material.map?.dispose();
    plano.material.map = new THREE.CanvasTexture(lienzo2d);
    plano.material.map.colorSpace = THREE.SRGBColorSpace;
    plano.material.needsUpdate = true;
  }
  let datos = null;
  if (cara) {
    const nariz = punto(cara, 4);
    datos = { x: nariz.x * escala, y: (H - nariz.y) * escala,
      ancho: punto(cara, 234).distanceTo(punto(cara, 454)) * escala };
  }
  efecto.pantalla(lienzo2d.getContext('2d'), an, al, performance.now() / 1000, datos);
  plano.material.map.needsUpdate = true;
  plano.position.set(W / 2, H / 2, 0);
  plano.scale.set(W, H, 1);
  plano.visible = true;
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
  return new THREE.Vector3((espejo ? 1 - cara[i].x : cara[i].x) * W, (1 - cara[i].y) * H, -cara[i].z * W);
}

// Hacia dónde mira la cabeza, espejado
function giroDeCabeza(matriz) {
  const q = new THREE.Quaternion();
  new THREE.Matrix4().fromArray(matriz.data).decompose(new THREE.Vector3(), q, new THREE.Vector3());
  return espejo ? q.set(q.x, -q.y, -q.z, q.w) : q;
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
  if (efecto.animar) {
    // local(i): dónde está el punto i de la cara, visto desde el efecto
    const inversa = giro.clone().invert();
    const local = (i) => punto(cara, i).sub(objeto.position).applyQuaternion(inversa).divideScalar(anchoCara);
    animar(objeto, efecto, anchoCara, local);
  }
}

// Le pasa a la animación el tiempo y cuánto se movió la cabeza desde el cuadro anterior
function animar(objeto, efecto, anchoCara, local) {
  const t = performance.now() / 1000;
  const antes = objeto.userData.antes || { t, x: objeto.position.x, y: objeto.position.y };
  const dt = Math.min(t - antes.t, 0.1);
  const vx = (objeto.position.x - antes.x) / anchoCara;
  const vy = (objeto.position.y - antes.y) / anchoCara;
  objeto.userData.antes = { t, x: objeto.position.x, y: objeto.position.y };
  // children[0] es el envoltorio; adentro está lo que armó el efecto
  efecto.animar(objeto.children[0].children[0], { t, dt, vx, vy, local });
}

function acomodarCabeza(cara, giro) {
  const anchoCara = punto(cara, 234).distanceTo(punto(cara, 454));
  cabeza.position.copy(punto(cara, 234)).add(punto(cara, 454)).multiplyScalar(0.5);
  cabeza.scale.set(0.47, 0.42, 0.42).multiplyScalar(anchoCara); // solo hasta las cejas (patillas)
  cabeza.quaternion.copy(giro);
  cabeza.visible = true;

  const posiciones = geoCara.attributes.position;
  const centro = punto(cara, 168);
  posiciones.setXYZ(0, centro.x, centro.y, centro.z - anchoCara * 0.03);
  CONTORNO.forEach((indice, i) => {
    const p = punto(cara, indice);
    posiciones.setXYZ(i + 1, p.x, p.y, p.z);
  });
  posiciones.needsUpdate = true;
  tapaCara.visible = true;
}

// Copia la cámara al lienzo indicado, detecta la cara y dibuja todo a ese tamaño
let detector = null;
let crearDetector = null;
let fallando = false;

function procesar(fuente, ancho, alto, esFoto = false) {
  if (fuente.width !== ancho || fuente.height !== alto) {
    fuente.width = ancho;
    fuente.height = alto;
  }
  fuente.getContext('2d').drawImage(video, 0, 0, ancho, alto);
  if (W !== ancho || H !== alto) {
    W = ancho; H = alto;
    renderer.setSize(W, H, false);
    camara.right = W; camara.top = H;
    camara.updateProjectionMatrix();
  }

  // Si el detector es lento, no se usa en todos los cuadros: así la imagen sigue fluida
  if (detector && (esFoto || saltear <= 0)) {
    const antes = performance.now();
    const maximo = modo === 'liviano' ? 256 : 480;
    const escala = maximo / Math.max(ancho, alto);
    const an = Math.round(ancho * escala), al = Math.round(alto * escala);
    if (entrada.width !== an || entrada.height !== al) { entrada.width = an; entrada.height = al; }
    lapizEntrada.drawImage(video, 0, 0, an, al);
    try {
      ultimoResultado = detector.detectForVideo(entrada, performance.now());
    } catch (e) {
      console.error(e);
      if (!fallando) usarProcesador(); // la placa gráfica falló
    }
    msDetector = performance.now() - antes;
    saltear = msDetector > 90 ? 3 : msDetector > 55 ? 2 : msDetector > 30 ? 1 : 0;
  } else {
    saltear--;
  }
  const resultado = ultimoResultado;
  const antesDeDibujar = performance.now();
  const cara = resultado?.faceLandmarks[0];
  if (cara) {
    const giro = giroDeCabeza(resultado.facialTransformationMatrixes[0]);
    acomodarCabeza(cara, giro);
    for (const [efecto, objeto] of activos) {
      if (!efecto.filtro && !efecto.pantalla) acomodar(objeto, efecto, cara, giro);
    }
  } else {
    cabeza.visible = tapaCara.visible = false;
    for (const objeto of activos.values()) objeto.visible = false;
  }
  for (const [efecto, objeto] of activos) {
    if (efecto.pantalla) actualizarPantalla(objeto, efecto, cara);
  }
  const encendidos = new Set([...activos.keys()].map((e) => e.filtro).filter(Boolean));
  filtros.actualizar(fuente, encendidos, cara && ((i) => punto(cara, i)), espejo);
  renderer.render(escena, camara);
  msDibujo = performance.now() - antesDeDibujar;
}

async function usarProcesador() {
  fallando = true;
  detector = null;
  try {
    detector = await crearDetector('CPU');
  } catch (e) {
    aviso.textContent = 'No se pudo detectar la cara: ' + e.message;
  }
}

// La foto se procesa con la imagen en resolución completa
const botonFoto = document.getElementById('foto');
botonFoto.onclick = () => {
  procesar(grande, video.videoWidth, video.videoHeight, true);
  lienzo.toBlob((blob) => {
    const enlace = document.createElement('a');
    enlace.href = URL.createObjectURL(blob);
    enlace.download = `caritas-${Date.now()}.jpg`;
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(enlace.href), 10000);
  }, 'image/jpeg', 0.92);
};

// Tocar la pantalla esconde los botones; volver a tocar los muestra
lienzo.addEventListener('click', () => document.body.classList.toggle('oculto'));

async function abrirCamara() {
  if (!navigator.mediaDevices) throw new Error('la cámara solo funciona con https o en localhost');
  try {
    return await navigator.mediaDevices.getUserMedia({
      video: { facingMode: lado, width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false
    });
  } catch (e) {
    if (e.name === 'NotAllowedError') throw e;
    return navigator.mediaDevices.getUserMedia({ video: true, audio: false }); // sin exigencias
  }
}

// Prende la cámara elegida y ajusta el espejo según la que realmente se abrió
async function usarCamara() {
  video.srcObject = await abrirCamara();
  await video.play();
  const pista = video.srcObject.getVideoTracks()[0];
  espejo = pista.getSettings().facingMode !== 'environment';
  ultimoResultado = null;
  saltear = 0;
  // Enfoque automático continuo, si la cámara lo permite
  if (pista.getCapabilities?.().focusMode?.includes('continuous')) {
    pista.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
  }
}

const botonGirar = document.getElementById('girar');
botonGirar.onclick = async () => {
  botonGirar.disabled = botonFoto.disabled = true;
  const anterior = lado;
  lado = lado === 'user' ? 'environment' : 'user';
  video.srcObject.getTracks().forEach((p) => p.stop()); // el celu no abre dos a la vez
  try {
    await usarCamara();
  } catch (e) {
    lado = anterior;
    await usarCamara();
    aviso.textContent = 'No se pudo cambiar de cámara.';
    setTimeout(() => { aviso.textContent = ''; }, 3000);
  }
  botonGirar.disabled = botonFoto.disabled = false;
};

// Con ?fps al final de la dirección muestra los cuadros por segundo
const opciones = new URLSearchParams(location.search);
const medir = opciones.has('fps');
// Modo liviano: se activa solo si el celu va lento (o agregando ?liviano; ?completo lo evita)
let modo = 'completo';
let listoDesde = 0, contados = 0;

async function pasarALiviano(archivos) {
  if (modo === 'liviano') return;
  modo = 'liviano';
  aviso.textContent = 'Activando modo liviano…';
  try {
    detector = await crearDetectorLiviano(archivos);
    LADO_VISTA = 360;
    try { localStorage.setItem('caritas-liviano', '1'); } catch {}
    aviso.textContent = '';
  } catch (e) {
    modo = 'completo';
    aviso.textContent = 'No se pudo activar el modo liviano: ' + e.message;
  }
}

function prefiereLiviano() {
  if (opciones.has('completo')) return false;
  if (opciones.has('liviano')) return true;
  try { return localStorage.getItem('caritas-liviano') === '1'; } catch { return false; }
}

async function arrancar() {
  await usarCamara();
  botonFoto.disabled = false;
  // El botón de girar solo aparece si hay más de una cámara
  const equipos = await navigator.mediaDevices.enumerateDevices();
  botonGirar.hidden = equipos.filter((d) => d.kind === 'videoinput').length < 2;
  aviso.textContent = 'Cargando efectos…';

  let archivos = null, ultimo = -1, cuadros = 0, desde = performance.now();
  function cuadro() {
    requestAnimationFrame(cuadro);
    // Solo trabajamos cuando la cámara trae una imagen nueva
    if (!video.videoWidth || video.currentTime === ultimo) return;
    ultimo = video.currentTime;
    const escala = Math.min(1, LADO_VISTA / Math.max(video.videoWidth, video.videoHeight));
    procesar(vista, Math.round(video.videoWidth * escala), Math.round(video.videoHeight * escala));
    cuadros++;
    // Durante 5 segundos medimos la velocidad del detector completo
    if (listoDesde && modo === 'completo') {
      contados++;
      const pasado = performance.now() - listoDesde;
      if (pasado > 5000) {
        listoDesde = 0;
        if (tactil && !opciones.has('completo') && contados / (pasado / 1000) < 10) pasarALiviano(archivos);
      }
    }
    if (medir && performance.now() - desde > 1000) {
      aviso.textContent = `${cuadros} fps · ${W}x${H} · ${modo} · cara ${Math.round(msDetector)} ms · dibujo ${Math.round(msDibujo)} ms`;
      cuadros = 0; desde = performance.now();
    }
  }
  cuadro(); // la cámara ya se ve mientras carga la detección de caras

  archivos = await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm');
  // En el celu usamos la placa gráfica (GPU); en la compu, el procesador
  crearDetector = (delegate) => FaceLandmarker.createFromOptions(archivos, {
    baseOptions: {
      modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
      delegate
    },
    runningMode: 'VIDEO',
    numFaces: 1,
    outputFacialTransformationMatrixes: true
  });
  if (prefiereLiviano()) return pasarALiviano(archivos);
  detector = await crearDetector(tactil ? 'GPU' : 'CPU').catch(() => crearDetector('CPU'));
  aviso.textContent = '';
  listoDesde = performance.now();
}

const problemas = {
  NotAllowedError: 'El navegador no tiene permiso para usar la cámara.',
  NotFoundError: 'No se encontró ninguna cámara.',
  NotReadableError: 'La cámara está ocupada por otro programa o pestaña.'
};
arrancar().catch((e) => {
  aviso.textContent = problemas[e.name] || 'No se pudo arrancar: ' + e.message;
});
