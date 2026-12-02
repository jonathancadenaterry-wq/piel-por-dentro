import { CanvasTexture, SRGBColorSpace } from 'three';
import { azar } from './formas.js';
import { ejeFoliculo, ejeVecino, perfilFoliculo, perfilVecino } from './perfilFoliculo.js';
import { alturaVasosInferior, alturaVasosSuperior, arteriaIzquierda, desnivelVena, entradaArteria, troncosNervios, vasosPequenos } from './redesDermis.js';

const rojo = ['#a84535', '#f92e28'];
const azul = ['#3d557e', '#225ad9'];
const amarillo = ['#ad822d', '#f7c706'];
const yMinima = -0.84;
const yMaximaFibras = 1.18;
const altoDermis = 1.32 - yMinima;

export function coordenadaVerticalDermis(y) {
  return (y - yMinima) / altoDermis;
}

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
      const y = yMinima + aleatorio() * (yMaximaFibras - yMinima);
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

function radioMascaraVecino(y) {
  return perfilVecino(y).radio * 1.22;
}

function muestrearAsa(puntos) {
  // Se comprueba también el interior de las curvas, donde el canal y las papilas cambian de ancho.
  let inicio = puntos[0];
  const muestras = [inicio];
  for (let i = 1; i < puntos.length - 1; i++) {
    const control = puntos[i];
    const fin = control.map((valor, j) => (valor + puntos[i + 1][j]) / 2);
    for (let j = 1; j <= 8; j++) {
      const t = j / 8;
      muestras.push(inicio.map((valor, k) => (1 - t) ** 2 * valor + 2 * t * (1 - t) * control[k] + t ** 2 * fin[k]));
    }
    inicio = fin;
  }
  const fin = puntos.at(-1);
  for (let j = 1; j <= 8; j++) {
    muestras.push(inicio.map((valor, k) => valor + (fin[k] - valor) * j / 8));
  }
  return muestras;
}

function rodearFoliculoVecino(puntos, centro, altura) {
  const lado = Math.sign(centro - ejeVecino(altura));
  const borde = (y) => ejeVecino(y) + lado * (radioMascaraVecino(y) + 0.026);
  if (puntos.every(([x, y]) => (x - borde(y)) * lado >= 0)) return puntos;

  // Se curva el asa entera por el mismo lado del canal para conservar las dos ramas.
  return puntos.map(([x, y]) => {
    const limite = borde(y) + lado * 0.073;
    const eje = lado < 0 ? Math.min(centro, limite) : Math.max(centro, limite);
    return [eje + (x - centro) * 0.64, y];
  });
}

function pintarRedVascular(ctx, min, max, techo, fondo, tronco, ladoFoliculo) {
  const largo = max - min;
  const alto = (x) => alturaVasosSuperior(x, techo);
  const piso = (x) => alturaVasosInferior(x, fondo);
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
    const ascenso = [x + desvio, yMedia + 0.05];
    const hombro = [x + 0.27, alto(x + 0.27) - 0.06];
    pareja([base, [x - 0.36 * desvio, yMedia - 0.25], ascenso, hombro,
      [x + 0.38, alto(x + 0.38)]], 0.017, 0.067, 0.047);
    const nudo = ascenso.map((valor, i) => (valor + hombro[i]) / 2);
    pareja([nudo, [nudo[0] + 0.08, nudo[1] + 0.065], [nudo[0] + 0.17, nudo[1] + 0.054]], 0.010, 0.067, 0.047);
    vasoCortado(ctx, x + 0.13, -0.17 + 0.08 * Math.cos(i * 3.2), rojo, 0.041);
    vasoCortado(ctx, x + 0.22, -0.23 + 0.08 * Math.cos(i * 3.2), azul, 0.036);
  }

  // Cada máximo del contorno real de la dermis recibe un asa capilar.
  const papilas = [];
  for (let x = min + 0.07; x < max - 0.06; x += 0.012) {
    const y = techo(x);
    if (y < techo(x - 0.012) || y <= techo(x + 0.012)) continue;
    papilas.push([x, y]);
    const punta = y - 0.024;
    const fueraDelCanal = ([px, py]) => {
      if (!ladoFoliculo) return [px, py];
      const borde = ejeFoliculo(py) + ladoFoliculo * (perfilFoliculo(py).radio * 1.08 + 0.044);
      return [ladoFoliculo > 0 ? Math.max(px, borde) : Math.min(px, borde), py];
    };
    const [xLibre] = fueraDelCanal([x, punta]);
    // Cerca del cuello ambas ramas del asa se inclinan hacia el tejido de su lado.
    const desvio = xLibre - x;
    if (Math.abs(desvio) > 0.19) continue;
    const c = x + desvio * 1.05;
    const inclinacion = Math.abs(desvio) > 0.014 ? ladoFoliculo : 0;
    const ida = c - 0.091 + inclinacion * 0.16;
    const vuelta = c + 0.104 + inclinacion * 0.19;
    const asa = muestrearAsa([
      [ida, alto(ida)], [ida, y - 0.18], [c - 0.037, y - 0.064],
      [c + 0.012, punta], [c + 0.054, y - 0.054], [vuelta, y - 0.16],
      [vuelta, alto(vuelta) - 0.066],
    ].map(fueraDelCanal));
    const trayecto = ladoFoliculo < 0 ? rodearFoliculoVecino(asa, c, punta) : asa;
    vaso(ctx, trayecto.map(([x, y]) => [
      x, Math.min(y, techo(x - 0.016) - 0.026, techo(x + 0.016) - 0.026),
    ]), rojo, 0.012);
  }
  return papilas;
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
  const alto = 348;
  const ctx = lienzoDeTextura(ancho, alto);
  const aleatorio = azar(528 + cara * 27);
  const limite = largo / 2;
  ctx.fillStyle = '#f2e8d9';
  ctx.fillRect(0, 0, ancho, alto);
  ctx.setTransform(ancho / largo, 0, 0, -alto / altoDermis, ancho / 2, alto * (1 - coordenadaVerticalDermis(0)));
  ctx.lineCap = 'round';
  pintarFibras(ctx, -limite, limite, aleatorio);
  const zonas = cara === 0
    ? [[-limite, -0.31, arteriaIzquierda], [0.23, limite, entradaArteria]]
    : [[-limite, limite]];
  for (const [i, [min, max, tronco]] of zonas.entries()) {
    const papilas = pintarRedVascular(ctx, min, max, techo, fondo, tronco, cara === 0 ? (i === 0 ? -1 : 1) : 0);
    pintarNervios(ctx, min, max, papilas, cara === 0 ? troncosNervios[i].slice(2) : undefined, cara === 0 && i === 1);
  }

  if (cara === 0) {
    vaso(ctx, vasosPequenos.map(([x, y]) => [x + 0.015, y - desnivelVena]), azul, 0.025);
    vaso(ctx, vasosPequenos, rojo, 0.030);
    // Las redes del tejido se interrumpen al llegar a la pared abierta del folículo.
    for (let py = 0; py < alto; py++) {
      const y = yMinima + (1 - py / alto) * altoDermis;
      for (const [centro, radio] of [
        [ejeFoliculo(y), perfilFoliculo(y).radio * 1.09],
        [ejeVecino(y), radioMascaraVecino(y)],
      ]) {
        if (radio <= 0) continue;
        const relleno = ctx.createLinearGradient(centro - radio, 0, centro + radio, 0);
        relleno.addColorStop(0, '#f2e8d900');
        relleno.addColorStop(0.095, '#faf2e8');
        relleno.addColorStop(0.905, '#faf2e8');
        relleno.addColorStop(1, '#f2e8d900');
        ctx.fillStyle = relleno;
        ctx.fillRect(centro - radio, y - altoDermis / alto, radio * 2, altoDermis / alto);
      }
    }
  }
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

export function texturaBrillo(poroU, poroV) {
  const ancho = 128;
  const alto = 64;
  const ctx = lienzoDeTextura(ancho, alto);
  const x = ancho * poroU;
  const y = alto * (1 - poroV);
  ctx.scale(1, 1.25);
  const gradiente = ctx.createRadialGradient(x, y / 1.25, 0, x, y / 1.25, 15);
  gradiente.addColorStop(0, '#ffffff');
  gradiente.addColorStop(0.50, '#a3a3a3');
  gradiente.addColorStop(1, '#000000');
  ctx.fillStyle = gradiente;
  ctx.fillRect(0, 0, ancho, alto);
  return new CanvasTexture(ctx.canvas);
}

export function texturaTabique() {
  const ctx = lienzoDeTextura(96, 192);
  const fondo = ctx.createLinearGradient(0, 0, 96, 0);
  fondo.addColorStop(0, '#e5b861');
  fondo.addColorStop(0.25, '#f4dfb4');
  fondo.addColorStop(0.74, '#f7e3b9');
  fondo.addColorStop(1, '#e3bb69');
  ctx.fillStyle = fondo;
  ctx.fillRect(0, 0, 96, 192);
  ctx.lineCap = 'round';
  for (const [lado, colores] of [[-1, rojo], [1, azul]]) {
    const x = 48 + lado * 13;
    const y = lado * 8;
    vaso(ctx, [[x - 2, 163], [x, 131], [x + 4, 100 + y], [x - 3, 67 + y], [x + 7, 16]], colores, 6);
    vaso(ctx, [[x + 4, 100 + y], [x + lado * 6, 113 + y], [x + lado * 13, 118 + y],
      [x + lado * 19, 108 + y]], colores, 3.1);
    vaso(ctx, [[x - 3, 67 + y], [x + lado * 7, 56 + y], [x + lado * 19, 58 + y]], colores, 2.5);
    vasoCortado(ctx, x + 7, 16, colores, 5.7);
  }
  return mapaDe(ctx);
}
