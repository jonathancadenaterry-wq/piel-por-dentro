import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
import { azar } from './formas.js';

export function texturaCelulas() {
  const lienzo = document.createElement('canvas');
  lienzo.width = 504;
  lienzo.height = 168;
  const contexto = lienzo.getContext('2d');
  const imagen = contexto.createImageData(lienzo.width, lienzo.height);
  const columnas = 28;
  const filas = 9;
  const aleatorio = azar(608);
  const centros = Array.from({ length: columnas * filas }, () => ({
    x: 0.19 + aleatorio() * 0.62,
    y: 0.19 + aleatorio() * 0.62,
    luz: 229 + aleatorio() * 25,
  }));

  for (let py = 0; py < lienzo.height; py++) {
    for (let px = 0; px < lienzo.width; px++) {
      const x = px * columnas / lienzo.width;
      const y = py * filas / lienzo.height;
      let cerca = Infinity;
      let segunda = Infinity;
      let luz = 0;
      for (let j = Math.floor(y) - 1; j <= Math.floor(y) + 1; j++) {
        for (let i = Math.floor(x) - 1; i <= Math.floor(x) + 1; i++) {
          const indice = ((j + filas) % filas) * columnas + (i + columnas) % columnas;
          const centro = centros[indice];
          const distancia = (i + centro.x - x) ** 2 + (j + centro.y - y) ** 2;
          if (distancia < cerca) {
            segunda = cerca;
            cerca = distancia;
            luz = centro.luz;
          } else if (distancia < segunda) {
            segunda = distancia;
          }
        }
      }
      const borde = Math.min(1, (Math.sqrt(segunda) - Math.sqrt(cerca)) / 0.16);
      const tono = luz - (1 - borde) ** 2 * 50 - cerca * 16;
      const indice = (py * lienzo.width + px) * 4;
      imagen.data.set([tono, tono, tono, 255], indice);
    }
  }

  contexto.putImageData(imagen, 0, 0);
  const mapa = new CanvasTexture(lienzo);
  mapa.colorSpace = SRGBColorSpace;
  mapa.wrapS = mapa.wrapT = RepeatWrapping;
  mapa.anisotropy = 4;
  return mapa;
}
