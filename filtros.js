// Filtros que modifican la imagen de la cámara (no ponen un objeto encima)
import * as THREE from 'three';

export function crearFiltros() {
  const u = {
    camara: { value: null },
    tam: { value: new THREE.Vector2() },
    espejo: { value: 1 }, bocaGrande: { value: 0 }, rayosX: { value: 0 }, hayCara: { value: 0 },
    ojos: { value: 0 }, finita: { value: 0 }, inflada: { value: 0 },
    centro: { value: new THREE.Vector2() },
    boca: { value: new THREE.Vector2() },
    ojoA: { value: new THREE.Vector2() }, ojoB: { value: new THREE.Vector2() },
    nariz: { value: new THREE.Vector2() },
    ancho: { value: 1 }, angulo: { value: 0 }
  };
  const material = new THREE.ShaderMaterial({
    uniforms: u, depthTest: false, depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D camara;
      uniform vec2 tam, boca, ojoA, ojoB, nariz;
      uniform float bocaGrande, rayosX, hayCara, ancho, angulo;
      uniform float ojos, finita, inflada, espejo;
      uniform vec2 centro;
      varying vec2 vUv;

      // Posición respecto de un punto, medida en anchos de cara y sin la inclinación
      vec2 local(vec2 p, vec2 c) {
        vec2 d = (p - c) / ancho;
        float s = sin(angulo), k = cos(angulo);
        return vec2(k * d.x + s * d.y, -s * d.x + k * d.y);
      }
      float ovalo(vec2 d, vec2 r) { return 1.0 - smoothstep(0.85, 1.1, length(d / r)); }

      // Deforma la zona ovalada alrededor de c. escala < 1 agranda, > 1 achica
      vec2 deformar(vec2 p, vec2 c, vec2 radio, vec2 escala) {
        vec2 d = local(p, c);
        float r = length(d / radio);
        if (r >= 1.0) return p;
        d *= mix(escala, vec2(1.0), smoothstep(0.0, 1.0, r));
        float s = sin(angulo), k = cos(angulo);
        return c + vec2(k * d.x - s * d.y, s * d.x + k * d.y) * ancho;
      }

      void main() {
        vec2 p = vUv * tam;
        if (hayCara > 0.5) {
          if (inflada > 0.5) p = deformar(p, centro, vec2(0.85, 1.05), vec2(0.65));
          if (finita > 0.5) p = deformar(p, centro, vec2(0.9, 1.1), vec2(2.1, 1.0));
          if (ojos > 0.5) {
            p = deformar(p, ojoA, vec2(0.3, 0.27), vec2(0.27));
            p = deformar(p, ojoB, vec2(0.3, 0.27), vec2(0.27));
          }
          if (bocaGrande > 0.5) p = deformar(p, boca, vec2(0.58, 0.45), vec2(0.27));
        }
        // Con la cámara frontal la imagen va espejada, como en una selfie
        float x = p.x / tam.x;
        vec3 color = texture2D(camara, vec2(espejo > 0.5 ? 1.0 - x : x, p.y / tam.y)).rgb;

        if (rayosX > 0.5) {
          float gris = 1.0 - dot(color, vec3(0.3, 0.59, 0.11));
          color = vec3(0.1, 0.55, 0.8) * gris * 0.7;
          if (hayCara > 0.5) {
            vec2 n = local(p, nariz);
            // Calavera: cráneo y mandíbula
            float hueso = max(ovalo(n - vec2(0.0, 0.3), vec2(0.5, 0.55)),
                              ovalo(n - vec2(0.0, -0.3), vec2(0.34, 0.3)));
            color = mix(color, vec3(0.82, 0.93, 0.95) * (0.75 + 0.25 * gris), hueso * 0.85);
            // Huecos de los ojos y la nariz
            float hueco = max(ovalo(local(p, ojoA), vec2(0.15, 0.13)),
                              ovalo(local(p, ojoB), vec2(0.15, 0.13)));
            hueco = max(hueco, ovalo(vec2(abs(n.x) - 0.035, n.y), vec2(0.035, 0.08)));
            // Dientes
            vec2 b = local(p, boca);
            if (abs(b.x) < 0.22 && abs(b.y) < 0.085) {
              float linea = step(abs(fract(b.x / 0.055) - 0.5), 0.09);
              hueco = max(hueco, max(linea, step(abs(b.y), 0.012)));
            }
            color = mix(color, vec3(0.01, 0.05, 0.09), hueco);
          }
        }
        gl_FragColor = vec4(color, 1.0);
      }`
  });
  const fondo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  fondo.renderOrder = -2;
  fondo.visible = false;

  return {
    fondo,
    // activos: nombres de los filtros encendidos; punto(i): punto de la cara en píxeles
    actualizar(fuente, activos, punto, espejo) {
      u.espejo.value = espejo ? 1 : 0;
      // La cámara se dibuja acá siempre, así imagen y efectos van sincronizados
      const W = fuente.width, H = fuente.height;
      fondo.visible = true;
      if (u.camara.value?.image !== fuente || u.tam.value.x !== W || u.tam.value.y !== H) {
        u.camara.value?.dispose();
        u.camara.value = new THREE.CanvasTexture(fuente);
        u.camara.value.generateMipmaps = false;
        u.camara.value.minFilter = THREE.LinearFilter;
        u.tam.value.set(W, H);
        fondo.position.set(W / 2, H / 2, 0);
        fondo.scale.set(W, H, 1);
      }
      u.camara.value.needsUpdate = true;
      u.bocaGrande.value = activos.has('boca') ? 1 : 0;
      u.rayosX.value = activos.has('rayosx') ? 1 : 0;
      u.ojos.value = activos.has('ojos') ? 1 : 0;
      u.finita.value = activos.has('finita') ? 1 : 0;
      u.inflada.value = activos.has('inflada') ? 1 : 0;
      u.hayCara.value = punto ? 1 : 0;
      if (!punto) return;
      const medio = (destino, a, b) => {
        const p = punto(a), q = punto(b);
        destino.set((p.x + q.x) / 2, (p.y + q.y) / 2);
      };
      medio(u.boca.value, 13, 14);
      medio(u.ojoA.value, 33, 133);
      medio(u.ojoB.value, 362, 263);
      medio(u.nariz.value, 4, 4);
      medio(u.centro.value, 10, 152);
      u.ancho.value = punto(234).distanceTo(punto(454));
      const signo = espejo ? 1 : -1; // sin espejo, los ojos quedan al revés
      u.angulo.value = Math.atan2(signo * (u.ojoA.value.y - u.ojoB.value.y), signo * (u.ojoA.value.x - u.ojoB.value.x));
    }
  };
}
