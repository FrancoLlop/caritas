// Detector de fantasmas de juguete: la señal va de verde a rojo y, en rojo, aparece uno
function fantasma(c, x, y, r, t) {
  c.beginPath();
  c.arc(x, y, r, Math.PI, 0);
  c.lineTo(x + r, y + r * 1.4);
  for (let i = 1; i <= 6; i++) {
    c.lineTo(x + r - (i * r) / 3, y + r * (i % 2 ? 1.1 : 1.4) + Math.sin(t * 6 + i) * r * 0.08);
  }
  c.closePath();
  c.fillStyle = 'rgba(225,245,255,0.9)';
  c.fill();
  c.fillStyle = '#10151c';
  for (const lado of [-1, 1]) {
    c.beginPath(); c.ellipse(x + lado * r * 0.35, y - r * 0.05, r * 0.15, r * 0.24, 0, 0, Math.PI * 2); c.fill();
  }
  c.beginPath(); c.ellipse(x, y + r * 0.48, r * 0.17, r * 0.26, 0, 0, Math.PI * 2); c.fill();
}

let nivel = 0, antes = 0; // fuerza de la señal, de 0 a 1

export default {
  icono: '👻', nombre: 'Fantasmas',
  // Dibuja sobre toda la pantalla. cara: { x, y, ancho } en este lienzo, o null
  pantalla(c, W, H, t, cara) {
    // La señal sube mientras hay una cara a la vista y baja cuando no la hay
    const dt = Math.min(Math.max(t - antes, 0), 0.25);
    antes = t;
    nivel = cara ? Math.min(1, nivel + dt / 1.5) : Math.max(0, nivel - dt / 0.6);
    const color = (alfa) => `hsla(${Math.round(120 * (1 - nivel))},100%,50%,${alfa})`;
    const u = Math.min(W, H);
    c.clearRect(0, 0, W, H);

    // Tinte y líneas de pantalla
    c.fillStyle = color(0.18 + nivel * 0.12);
    c.fillRect(0, 0, W, H);
    c.fillStyle = 'rgba(0,0,0,0.18)';
    for (let y = 0; y < H; y += 4) c.fillRect(0, y, W, 1);
    c.fillStyle = color(0.35);
    c.fillRect(0, (t * H * 0.35) % H, W, u * 0.015);

    // Recuadro sobre la cara detectada y fantasma asomado al costado
    if (cara) {
      const r = cara.ancho * 0.65;
      c.strokeStyle = color(1);
      c.lineWidth = u * 0.008;
      c.strokeRect(cara.x - r, cara.y - r * 1.15, r * 2, r * 2.3);
    }
    if (cara && nivel > 0.72) {
      const ancho = cara ? cara.ancho : u * 0.4;
      const izquierda = cara && cara.x > W / 2;
      const x = cara ? cara.x + (izquierda ? -1 : 1) * ancho * 0.95 : W * 0.75;
      const y = (cara ? cara.y - ancho * 0.2 : H * 0.4) + Math.sin(t * 3) * u * 0.02;
      c.globalAlpha = Math.min(0.85, (nivel - 0.72) * 4);
      fantasma(c, x, y, ancho * 0.38, t);
      c.globalAlpha = 1;
    }

    // Medidor de barras, de verde a rojo
    const barras = 12, total = W * 0.6, x0 = (W - total) / 2, y0 = H * 0.09;
    c.fillStyle = 'rgba(0,0,0,0.55)';
    c.fillRect(x0 - u * 0.03, y0 - u * 0.03, total + u * 0.06, u * 0.21);
    for (let i = 0; i < barras; i++) {
      c.fillStyle = i < Math.round(nivel * barras) ? `hsl(${120 - (120 * i) / (barras - 1)},100%,50%)` : '#333';
      const alto = u * (0.035 + 0.04 * (i / barras));
      c.fillRect(x0 + (i * total) / barras, y0 + u * 0.075 - alto, (total / barras) * 0.75, alto);
    }
    c.textAlign = 'center';
    c.font = `bold ${Math.round(u * 0.055)}px monospace`;
    c.fillStyle = color(1);
    const texto = !cara ? 'NO SE DETECTA NADA' : nivel > 0.75 ? '¡FANTASMA DETECTADO!' : 'ALGO SE ACERCA…';
    c.fillText(texto, W / 2, y0 + u * 0.15);
  }
};
