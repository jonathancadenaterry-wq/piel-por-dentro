import { CanvasTexture, SRGBColorSpace } from 'three';
import { azar } from './formas.js';
import { ejeFoliculo, perfilFoliculo } from './perfilFoliculo.js';
import { arteriaIzquierda, desnivelVena, entradaArteria, troncosNervios } from './redesDermis.js';

const rojo = ['#a84535', '#f92e28'];
const azul = ['#3d557e', '#225ad9'];
const amarillo = ['#ad822d', '#f7c706'];
const yMinima = -0.84;
const altoDermis = 2.02;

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

function trazo(ctx, puntos, color, grosor) {
  ctx.beginPath();
  ctx.moveTo(...puntos[0]);
  for (let i = 1; i < puntos.length - 1; i++) {
    const [x, y] = puntos[i];
    const [x2, y2] = puntos[i + 1];
    ctx.quadraticCurveTo(x, y, (x + x2) / 2, (y + y2) / 2);
  }
  ctx.lineTo(...puntos.at(-1));
  ctx.strokeStyle = color;
  ctx.lineWidth = grosor;
  ctx.stroke();
}

function pintarFibras(ctx, min, max, aleatorio) {
  for (const inclinacion of [-0.70, -0.18, 0.32, 0.91]) {
    for (let i = 0; i < (max - min) * 29; i++) {
      const x = min - 0.55 + aleatorio() * (max - min + 0.65);
      const y = yMinima + aleatorio() * altoDermis;
      const largo = 0.15 + aleatorio() * 0.71;
      const fase = aleatorio() * Math.PI * 2;
      const grosor = 0.005 + aleatorio() * 0.005;
      const puntos = Array.from({ length: 10 }, (_, j) => {
        const t = j / 9;
        return [x + t * largo, y + t * largo * inclinacion + 0.035 * Math.sin(t * 6 + fase)];
      });
      trazo(ctx, puntos, '#a080617d', grosor);
      trazo(ctx, puntos.map(([px, py]) => [px, py + 0.012]), '#ffffff90', grosor);
    }
  }
}

function vaso(ctx, puntos, colores, radio) {
  // Borde oscuro y un centro más claro, como pintura dentro de una incisión.
  trazo(ctx, puntos, colores[0], radio * 2);
  trazo(ctx, puntos, colores[1], radio * 1.48);
}

function vasoCortado(ctx, x, y, colores, radio) {
  ctx.fillStyle = colores[0];
  ctx.beginPath();
  ctx.ellipse(x, y, radio, radio * 0.77, 0.29, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = colores[1];
  ctx.beginPath();
  ctx.ellipse(x - 0.006, y + 0.007, radio * 0.60, radio * 0.42, 0.29, 0, Math.PI * 2);
  ctx.fill();
}

function pintarRedVascular(ctx, min, max, techo, fondo, tronco, juntoAlCuello) {
  const largo = max - min;
  const alto = (x) => Math.min(techo(x) - 0.18, 0.66 + 0.046 * Math.sin(x * 3.8) + 0.022 * Math.cos(x * 8));
  const piso = (x) => Math.max(fondo(x) + 0.14, -0.46 + 0.07 * Math.sin(x * 3 + 1));
  const segmentos = Math.ceil(largo / 0.13);
  const puntos = (altura) => Array.from({ length: segmentos + 1 }, (_, i) => {
    const x = min + i * largo / segmentos;
    return [x, altura(x)];
  });
  const pareja = (trayecto, radio, desnivel = 0.066, desvio = 0) => {
    vaso(ctx, trayecto.map(([x, y]) => [x + desvio, y - desnivel]), azul, radio * 0.9);
    vaso(ctx, trayecto, rojo, radio);
  };

  pareja(puntos(alto), 0.020);
  pareja(tronco ?? puntos(piso), tronco ? 0.027 : 0.030, desnivelVena);
  const cantidad = Math.ceil(largo / 0.53);
  for (let i = 0; i < cantidad; i++) {
    const x = min + (i + 0.45) * largo / cantidad;
    const base = tronco?.reduce((cerca, punto) =>
      Math.abs(punto[0] - x) < Math.abs(cerca[0] - x) ? punto : cerca) ?? [x, piso(x)];
    const desvio = 0.21 * Math.sin(i * 2.1 + 0.73);
    const yMedia = 0.09 + 0.065 * Math.sin(i * 2.4);
    pareja([base, [x - 0.36 * desvio, yMedia - 0.25], [x + desvio, yMedia + 0.05],
      [x + 0.27, alto(x + 0.27) - 0.06], [x + 0.38, alto(x + 0.38)]], 0.017, 0.067, 0.047);
    pareja([[x, yMedia], [x + 0.12, yMedia + 0.14], [x + 0.26, yMedia + 0.20]], 0.010, 0.046);
    vasoCortado(ctx, x + 0.13, -0.17 + 0.08 * Math.cos(i * 3.2), rojo, 0.041);
    vasoCortado(ctx, x + 0.22, -0.23 + 0.08 * Math.cos(i * 3.2), azul, 0.036);
  }

  // Cada máximo del contorno real de la dermis recibe un asa capilar.
  const papilas = [];
  let asaDelCuello;
  for (let x = min + 0.07; x < max - 0.06; x += 0.012) {
    const y = techo(x);
    if (y < techo(x - 0.012) || y <= techo(x + 0.012)) continue;
    papilas.push([x, y]);
    const punta = y - 0.024;
    if (juntoAlCuello && x < ejeFoliculo(punta) + perfilFoliculo(punta).radio * 1.09) {
      // El asa se inclina hacia la cresta y sigue el hombro exterior de la vaina.
      // Se pinta después de limpiar la abertura para conservar las dos ramas.
      asaDelCuello = [
        [x + 0.60, alto(x + 0.60)], [x + 0.50, y - 0.25], [x + 0.35, y - 0.22],
        [x + 0.25, y - 0.21], [x + 0.207, y - 0.215], [x + 0.154, y - 0.169],
        [x + 0.125, y - 0.117], [x + 0.058, y - 0.035],
        [x + 0.033, y - 0.016], [x + 0.009, y - 0.022],
        [x + 0.022, y - 0.056], [x + 0.066, y - 0.103], [x + 0.112, y - 0.166],
        [x + 0.155, y - 0.229], [x + 0.21, y - 0.26], [x + 0.28, y - 0.283],
        [x + 0.48, y - 0.37], [x + 0.57, alto(x + 0.57) - 0.066],
      ];
      continue;
    }
    vaso(ctx, [
      [x - 0.082, alto(x - 0.082)], [x - 0.056, y - 0.18], [x - 0.037, y - 0.057],
      [x + 0.012, punta], [x + 0.054, y - 0.052], [x + 0.068, y - 0.16],
      [x + 0.094, alto(x + 0.094) - 0.066],
    ], rojo, 0.012);
  }
  return { papilas, asaDelCuello };
}

function pintarNervios(ctx, min, max, papilas, tronco, invertir) {
  const largo = max - min;
  const medio = min + largo * 0.47;
  const inicio = [medio - 0.12, -0.79];
  const cruce = [medio - 0.24, -0.02];
  const tallo = tronco ?? [inicio, [medio - 0.09, -0.40], cruce, [medio + 0.17, 0.34], [medio + 0.19, 0.56]];
  const sentido = invertir ? -1 : 1;
  vaso(ctx, tallo, amarillo, 0.025);
  for (const [i, [x, y]] of papilas.entries()) {
    if (i % 3 === 1) continue;
    const nudo = tallo[2 + (i % 2)];
    const xFinal = x + 0.10 * sentido;
    const yFinal = Math.min(y - 0.13, 0.83);
    const quiebre = [xFinal - 0.13 * sentido, 0.32 + 0.08 * Math.cos(i * 3)];
    vaso(ctx, [nudo, [(x + nudo[0]) / 2, nudo[1] + 0.20], quiebre,
      [xFinal - 0.018 * sentido, yFinal - 0.18], [xFinal, yFinal]], amarillo, 0.013);
    vaso(ctx, [quiebre, [xFinal + 0.11 * sentido, yFinal - 0.28],
      [xFinal + 0.17 * sentido, yFinal - 0.20]], amarillo, 0.008);
    if (i % 3 !== 0) continue;
    // Los receptores superficiales se pintan en la papila a la que llega su fibra.
    ctx.fillStyle = '#ac8457';
    ctx.beginPath();
    ctx.ellipse(xFinal, yFinal + 0.048, 0.042, 0.075, -0.25 * sentido, 0, Math.PI * 2);
    ctx.fill();
    for (let j = 0; j < 3; j++) {
      trazo(ctx, [[xFinal - 0.023, yFinal + 0.022 + j * 0.032],
        [xFinal, yFinal + 0.005 + j * 0.032], [xFinal + 0.024, yFinal + 0.022 + j * 0.032]],
      '#fff0bd', 0.013);
    }
  }
}

export function texturaDermis(largo, cara, techo, fondo) {
  const ancho = Math.round(1024 * largo / 6.36);
  const alto = 326;
  const ctx = lienzoDeTextura(ancho, alto);
  const aleatorio = azar(528 + cara * 27);
  const limite = largo / 2;
  ctx.fillStyle = '#f2e8d9';
  ctx.fillRect(0, 0, ancho, alto);
  ctx.setTransform(ancho / largo, 0, 0, -alto / altoDermis, ancho / 2, alto * (1 + yMinima / altoDermis));
  ctx.lineCap = 'round';
  pintarFibras(ctx, -limite, limite, aleatorio);
  const zonas = cara === 0
    ? [[-limite, -0.31, arteriaIzquierda], [0.23, limite, entradaArteria]]
    : [[-limite, limite]];
  let asaPendiente;
  for (const [i, [min, max, tronco]] of zonas.entries()) {
    const { papilas, asaDelCuello } = pintarRedVascular(ctx, min, max, techo, fondo, tronco, cara === 0 && i === 1);
    asaPendiente ??= asaDelCuello;
    pintarNervios(ctx, min, max, papilas, cara === 0 ? troncosNervios[i].slice(2) : undefined, cara === 0 && i === 1);
  }

  if (cara === 0) {
    // Las redes del tejido se interrumpen al llegar a la pared abierta del folículo.
    for (let py = 0; py < alto; py++) {
      const y = yMinima + (1 - py / alto) * altoDermis;
      const { radio } = perfilFoliculo(y);
      if (radio <= 0) continue;
      const centro = ejeFoliculo(y);
      const relleno = ctx.createLinearGradient(centro - radio * 1.09, 0, centro + radio * 1.09, 0);
      relleno.addColorStop(0, '#f2e8d900');
      relleno.addColorStop(0.095, '#faf2e8');
      relleno.addColorStop(0.905, '#faf2e8');
      relleno.addColorStop(1, '#f2e8d900');
      ctx.fillStyle = relleno;
      ctx.fillRect(centro - radio * 1.09, y - altoDermis / alto, radio * 2.18, altoDermis / alto);
    }
  }
  if (asaPendiente) vaso(ctx, asaPendiente, rojo, 0.011);
  return mapaDe(ctx);
}

export function texturaSuperficie(poroU, poroV, radioU, radioV) {
  const ancho = 1024;
  const alto = 384;
  const ctx = lienzoDeTextura(ancho, alto);
  const imagen = ctx.createImageData(ancho, alto);
  const columnas = 22;
  const filas = 8;
  const aleatorio = azar(919);
  const centros = Array.from({ length: (columnas + 2) * (filas + 2) }, () => ({
    dx: 0.19 + 0.62 * aleatorio(), dy: 0.19 + 0.62 * aleatorio(), tono: 7 * (aleatorio() - 0.5),
  }));
  for (let py = 0; py < alto; py++) {
    const v = 1 - py / alto;
    const y = py * filas / alto;
    const fila = Math.floor(y);
    for (let px = 0; px < ancho; px++) {
      const u = px / ancho;
      const x = u * columnas;
      const columna = Math.floor(x);
      let cerca = Infinity;
      let segunda = Infinity;
      let tono = 0;
      for (let j = fila - 1; j <= fila + 1; j++) {
        for (let i = columna - 1; i <= columna + 1; i++) {
          const centro = centros[(j + 1) * (columnas + 2) + i + 1];
          const distancia = (x - i - centro.dx) ** 2 + (y - j - centro.dy) ** 2;
          if (distancia < cerca) {
            segunda = cerca;
            cerca = distancia;
            tono = centro.tono;
          } else if (distancia < segunda) segunda = distancia;
        }
      }
      const borde = Math.sqrt(segunda) - Math.sqrt(cerca);
      const surco = Math.max(0, 1 - borde / 0.076) ** 1.3;
      const realce = Math.exp(-(((borde - 0.107) / 0.048) ** 2));
      const poro = Math.hypot((u - poroU) / radioU, (v - poroV) / radioV);
      const mezcla = Math.min(1, Math.max(0, (poro - 0.36) / 0.64));
      const color = mezcla * (tono - 88 * surco + 10 * realce);
      const i = (py * ancho + px) * 4;
      imagen.data[i] = 241 + color;
      imagen.data[i + 1] = 228 + 1.12 * color;
      imagen.data[i + 2] = 221 + 1.18 * color;
      imagen.data[i + 3] = 255;
    }
  }
  ctx.putImageData(imagen, 0, 0);
  return mapaDe(ctx);
}
