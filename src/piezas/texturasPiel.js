import { CanvasTexture, SRGBColorSpace } from 'three';
import { azar } from './formas.js';

function lienzoDeTextura(ancho, alto) {
  const lienzo = document.createElement('canvas');
  lienzo.width = ancho;
  lienzo.height = alto;
  return lienzo.getContext('2d');
}

function mapaDe(contexto) {
  const mapa = new CanvasTexture(contexto.canvas);
  mapa.colorSpace = SRGBColorSpace;
  mapa.anisotropy = 4;
  return mapa;
}

export function texturaDermis() {
  const ancho = 1024;
  const alto = 320;
  const ctx = lienzoDeTextura(ancho, alto);
  const aleatorio = azar(528);
  ctx.fillStyle = '#f5e7e3';
  ctx.fillRect(0, 0, ancho, alto);

  // Manchas de distinto tamaño bajo los haces, como en un corte de tejido.
  for (let i = 0; i < 220; i++) {
    const x = aleatorio() * ancho;
    const y = aleatorio() * alto;
    const r = 10 + aleatorio() * 53;
    const nube = ctx.createRadialGradient(x, y, 0, x, y, r);
    nube.addColorStop(0, i % 3 ? '#ba787b32' : '#fff8eeaa');
    nube.addColorStop(1, '#dba89c00');
    ctx.fillStyle = nube;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  ctx.lineCap = 'round';
  for (const inclinacion of [-0.57, 0.14, 0.71]) {
    for (let i = 0; i < 128; i++) {
      const x = aleatorio() * ancho - 70;
      const y = aleatorio() * alto;
      const largo = 28 + aleatorio() * 116;
      const fase = aleatorio() * Math.PI * 2;
      const grosor = 2.2 + aleatorio() * 4.6;
      const amplitud = 3 + aleatorio() * 9;
      for (const [desfase, color, anchoTrazo] of [
        [0, '#a05d5b67', grosor + 2.1], [-1.5, '#fff4ebaa', grosor], [3.2, '#fff7ef78', 1.5],
      ]) {
        ctx.beginPath();
        for (let p = 0; p <= 1; p += 0.05) {
          const px = x + p * largo;
          const py = y + p * largo * inclinacion + amplitud * Math.sin(p * 7 + fase) + desfase;
          if (p === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.lineWidth = anchoTrazo;
        ctx.strokeStyle = color;
        ctx.stroke();
      }
    }
  }
  return mapaDe(ctx);
}

export function texturaSuperficie(poroU, poroV, radioU, radioV) {
  const ancho = 1024;
  const alto = 384;
  const ctx = lienzoDeTextura(ancho, alto);
  const aleatorio = azar(919);
  ctx.fillStyle = '#f1e4dd';
  ctx.fillRect(0, 0, ancho, alto);

  for (let i = 0; i < 155; i++) {
    const x = aleatorio() * ancho;
    const y = aleatorio() * alto;
    const r = 13 + aleatorio() * 58;
    const nube = ctx.createRadialGradient(x, y, 0, x, y, r);
    nube.addColorStop(0, i % 3 ? '#b9826c23' : '#fff9ed9e');
    nube.addColorStop(1, '#e8bca500');
    ctx.fillStyle = nube;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Los surcos se ramifican entre dos familias de pliegues superficiales.
  ctx.lineCap = 'round';
  for (const inclinacion of [-0.72, 0.63]) {
    for (let i = 0; i < 65; i++) {
      const x = aleatorio() * (ancho + 85) - 85;
      const y = aleatorio() * (alto + 100) - 50;
      const largo = 48 + aleatorio() * 128;
      const salida = inclinacion * largo;
      const desvio = (aleatorio() - 0.5) * 55;
      for (const [desfase, color, grosor] of [[2.3, '#fff7ec9f', 3.1], [0, '#88564a86', 2.3]]) {
        ctx.beginPath();
        ctx.moveTo(x, y + desfase);
        ctx.bezierCurveTo(x + largo * 0.31, y + salida * 0.38 + desfase - desvio,
          x + largo * 0.73, y + salida * 0.70 + desfase + desvio, x + largo, y + salida + desfase);
        ctx.strokeStyle = color;
        ctx.lineWidth = grosor;
        ctx.stroke();
      }
    }
  }

  for (let i = 0; i < 440; i++) {
    const x = aleatorio() * ancho;
    const y = aleatorio() * alto;
    const r = 0.6 + aleatorio() * 1.6;
    ctx.fillStyle = i % 3 ? '#98554438' : '#b26e525e';
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.62, -0.28, 0, Math.PI * 2);
    ctx.fill();
  }

  // El patrón se suaviza en la boca del folículo y sobre la punta de la lesión.
  ctx.save();
  ctx.translate(poroU * ancho, (1 - poroV) * alto);
  ctx.scale(radioU * ancho, radioV * alto);
  const zonaPoro = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  zonaPoro.addColorStop(0, '#f1e4dd');
  zonaPoro.addColorStop(0.45, '#f1e4ddf5');
  zonaPoro.addColorStop(1, '#f1e4dd00');
  ctx.fillStyle = zonaPoro;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();

  return mapaDe(ctx);
}
