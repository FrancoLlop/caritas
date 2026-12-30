// Modo liviano para celulares modestos: un detector chico que da solo 6 puntos
// (ojos, nariz, boca y orejas). Con eso se arma una cara aproximada, con la
// misma forma de respuesta que el detector completo.
import * as THREE from 'three';
import { FaceDetector } from 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs';

const CONTORNO = [10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,
  152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109];

// Cara modelo, en anchos de cara, con el origen entre los ojos
const MODELO = {
  33: [-0.32, 0, -0.04], 133: [-0.12, 0, -0.04], 362: [0.12, 0, -0.04], 263: [0.32, 0, -0.04],
  168: [0, 0, 0], 4: [0, -0.27, 0.15], 13: [0, -0.5, 0.02], 14: [0, -0.55, 0.02]
};
CONTORNO.forEach((indice, i) => {
  const a = (i / CONTORNO.length) * Math.PI * 2;
  MODELO[indice] = [0.5 * Math.sin(a), -0.2 + 0.63 * Math.cos(a), -0.05 - 0.5 * Math.abs(Math.sin(a))];
});

export async function crearDetectorLiviano(archivos) {
  const chico = await FaceDetector.createFromOptions(archivos, {
    baseOptions: {
      modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite'
    },
    runningMode: 'VIDEO'
  });
  let previos = null;
  let cerrada = null; // distancia nariz-boca con la boca cerrada

  return {
    detectForVideo(fuente, tiempo) {
      const hallada = chico.detectForVideo(fuente, tiempo).detections[0];
      if (!hallada) { previos = null; return { faceLandmarks: [] }; }
      const W = fuente.width, H = fuente.height;
      // En píxeles con la Y hacia arriba, suavizado para que no tiemble
      const puntos = hallada.keypoints.map((p, i) => {
        const nuevo = new THREE.Vector2(p.x * W, (1 - p.y) * H);
        return previos ? previos[i].clone().lerp(nuevo, 0.7) : nuevo;
      });
      previos = puntos;

      const [ojoA, ojoB, nariz, boca] = puntos;
      const eje = ojoB.clone().sub(ojoA);
      const entreOjos = ojoA.clone().add(ojoB).multiplyScalar(0.5);
      const inclinacion = Math.atan2(eje.y, eje.x);
      // Cuánto se corre la nariz hacia un costado indica cuánto giró la cabeza
      const corrida = nariz.clone().sub(entreOjos).dot(eje) / eje.lengthSq();
      const giro = THREE.MathUtils.clamp(Math.atan(corrida * 0.44 / 0.15), -0.8, 0.8);
      const ancho = eje.length() / (0.44 * Math.cos(giro));
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, giro, inclinacion, 'ZYX'));

      // El detector chico no ve los labios: si la boca se aleja de la nariz, se abrió
      const separacion = nariz.distanceTo(boca) / eje.length();
      cerrada = cerrada === null || separacion < cerrada ? separacion : cerrada + (separacion - cerrada) * 0.005;
      const abertura = Math.max(0, separacion - cerrada * 1.12) * 0.8;

      const cara = [];
      for (const [indice, xyz] of Object.entries(MODELO)) {
        const v = new THREE.Vector3(...xyz);
        if (indice === '14') v.y -= abertura;
        v.applyQuaternion(q).multiplyScalar(ancho);
        cara[indice] = { x: (entreOjos.x + v.x) / W, y: 1 - (entreOjos.y + v.y) / H, z: -v.z / W };
      }
      // Los costados de la cara
      for (const [indice, lado] of [[234, -0.5], [454, 0.5]]) {
        const v = new THREE.Vector3(lado, -0.05, -0.55).applyQuaternion(q).multiplyScalar(ancho);
        cara[indice] = { x: (entreOjos.x + v.x) / W, y: 1 - (entreOjos.y + v.y) / H, z: -v.z / W };
      }
      return {
        faceLandmarks: [cara],
        facialTransformationMatrixes: [{ data: new THREE.Matrix4().makeRotationFromQuaternion(q).elements }]
      };
    }
  };
}
