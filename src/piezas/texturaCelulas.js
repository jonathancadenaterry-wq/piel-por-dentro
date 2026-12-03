import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
import { azar } from './formas.js';

// Las alturas se expresan desde la unión con la dermis hasta la superficie.
export const nivelBasal = 0.22;
export const nivelEspinoso = 0.62;
export const nivelGranuloso = 0.77;

function textura(lienzo, repetir = false) {
  const mapa = new CanvasTexture(lienzo);
  mapa.colorSpace = SRGBColorSpace;
  if (repetir) mapa.wrapS = RepeatWrapping;
  mapa.anisotropy = 4;
  return mapa;
}

export function texturaCelulas(soloEspinosa = false) {
  const lienzo = document.createElement('canvas');
  lienzo.width = 768;
  lienzo.height = 144;
  const contexto = lienzo.getContext('2d');
  const imagen = contexto.createImageData(lienzo.width, lienzo.height);
  const columnas = soloEspinosa ? 12 : 47;
  const filas = soloEspinosa ? 12 : 3;
  const aleatorio = azar(608);
  const centros = Array.from({ length: columnas * filas }, () => ({
    x: 0.20 + aleatorio() * 0.60,
    y: 0.22 + aleatorio() * 0.56,
    luz: 246 + aleatorio() * 9,
  }));
  const granulos = Array.from({ length: 94 }, () => [aleatorio(), aleatorio()]);
  const basales = Array.from({ length: 85 }, () => 232 + aleatorio() * 22);

  for (let py = 0; py < lienzo.height; py++) {
    const v = 1 - (py + 0.5) / lienzo.height;
    for (let px = 0; px < lienzo.width; px++) {
      const u = (px + 0.5) / lienzo.width;
      let tono = 251;
      if (soloEspinosa || (v >= nivelBasal && v < nivelEspinoso)) {
        const x = u * columnas;
        const y = (soloEspinosa ? v : (v - nivelBasal) / (nivelEspinoso - nivelBasal)) * filas;
        let cerca = Infinity;
        let segunda = Infinity;
        for (let j = Math.floor(y) - 1; j <= Math.floor(y) + 1; j++) {
          for (let i = Math.floor(x) - 1; i <= Math.floor(x) + 1; i++) {
            const centro = centros[((j + filas) % filas) * columnas + (i + columnas) % columnas];
            const distancia = (i + centro.x - x) ** 2 + (j + centro.y - y) ** 2;
            if (distancia < cerca) {
              segunda = cerca;
              cerca = distancia;
              tono = centro.luz;
            } else if (distancia < segunda) {
              segunda = distancia;
            }
          }
        }
        const borde = Math.min(1, (Math.sqrt(segunda) - Math.sqrt(cerca)) / 0.21);
        tono -= (1 - borde) ** 2 * 52 + cerca * 13;
      } else if (v < nivelBasal) {
        const celda = u * basales.length + 0.14 * Math.sin(v * 12);
        const x = celda % 1;
        const y = v / nivelBasal;
        const borde = Math.min(x, 1 - x);
        tono = basales[Math.floor(celda) % basales.length] - 62 * Math.max(0, 1 - borde * 9);
        if (((x - 0.5) / 0.23) ** 2 + ((y - 0.55) / 0.27) ** 2 < 1) tono -= 40;
      } else if (v > nivelGranuloso) {
        const laminas = (v - nivelGranuloso) * 13 / (1 - nivelGranuloso)
          + 0.13 * Math.sin(u * 174);
        tono -= 34 * (0.5 + 0.5 * Math.cos(laminas * 2 * Math.PI)) ** 8;
        if (Math.abs((u * 49 + Math.floor(laminas) * 0.48) % 1 - 0.5) < 0.025) tono -= 17;
      }
      const indice = (py * lienzo.width + px) * 4;
      imagen.data.set([tono, tono, tono, 255], indice);
    }
  }
  contexto.putImageData(imagen, 0, 0);
  if (!soloEspinosa) {
    contexto.fillStyle = '#8d8a80';
    for (const [u, v] of granulos) {
      contexto.beginPath();
      contexto.ellipse(u * lienzo.width, (1 - nivelGranuloso + (v * 0.74 + 0.13)
        * (nivelGranuloso - nivelEspinoso)) * lienzo.height, 1.8, 1.8, 0, 0, Math.PI * 2);
      contexto.fill();
    }
  }
  return textura(lienzo, true);
}

export const columnasPapilas = 4;
export const filasPapilas = 3;

export function texturaPapilas() {
  const lienzo = document.createElement('canvas');
  lienzo.width = 256;
  lienzo.height = 192;
  const contexto = lienzo.getContext('2d');
  // El piso recibe más luz directa que la cara del corte.
  const dermis = '#cda88f';
  contexto.fillStyle = dermis;
  contexto.fillRect(0, 0, lienzo.width, lienzo.height);
  const ancho = lienzo.width / columnasPapilas;
  const alto = lienzo.height / filasPapilas;
  contexto.lineCap = 'round';
  for (let fila = 0; fila < filasPapilas; fila++) {
    for (let columna = 0; columna < columnasPapilas; columna++) {
      const x = (columna + 0.5) * ancho;
      const y = (fila + 0.5) * alto;
      const luz = contexto.createRadialGradient(x, y, 5, x, y, 30);
      luz.addColorStop(0, '#d5b398');
      luz.addColorStop(1, dermis);
      contexto.fillStyle = luz;
      contexto.fillRect(x - ancho / 2, y - alto / 2, ancho, alto);
      if ((fila + columna) % 3 === 0) continue;
      contexto.strokeStyle = '#b7463e';
      contexto.lineWidth = 3;
      contexto.beginPath();
      contexto.moveTo(x - 7, y + 14);
      contexto.bezierCurveTo(x - 11, y + 4, x - 6, y - 14, x + 2, y - 14);
      contexto.bezierCurveTo(x + 10, y - 14, x + 8, y + 6, x + 9, y + 12);
      contexto.stroke();
    }
  }
  return textura(lienzo);
}
