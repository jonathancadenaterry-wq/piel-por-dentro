import { Color, Group, MathUtils } from 'three';
import { arcilla, mallaParametrica } from './formas.js';
import { texturaCelulas } from './texturaCelulas.js';

const ancho = 3.18;
const fondo = 1.19;
const redondeo = 0.23;
export const alturaPiel = 1.42;
export const basePiel = -1.53;

export function ejeFoliculo(y) {
  return 0.36 + (y - alturaPiel) * 0.43 + 0.09 * Math.sin((y - alturaPiel) * 2.5);
}

function abertura(y) {
  const base = MathUtils.smoothstep(y, -0.64, -0.39);
  const bulbo = Math.exp(-(((y + 0.33) / 0.26) ** 2));
  const boca = MathUtils.smoothstep(y, 1.07, alturaPiel);
  return base * (0.27 + 0.15 * bulbo - 0.09 * boca);
}

function corte(x, y) {
  const radio = abertura(y);
  if (!radio) return 0;
  const distancia = Math.abs(x - ejeFoliculo(y)) / radio;
  return distancia < 1 ? 0.5 + 0.5 * Math.cos(Math.PI * distancia) : 0;
}

function columnaFrontal(u, y) {
  // Concentrar vértices en el folículo conserva el contorno curvo del corte.
  const centro = ejeFoliculo(y);
  const radio = Math.max(abertura(y), 0.07) + 0.12;
  if (u < 0.36) return MathUtils.lerp(-ancho, centro - radio, u / 0.36);
  if (u > 0.64) return MathUtils.lerp(centro + radio, ancho, (u - 0.64) / 0.36);
  return MathUtils.lerp(centro - radio, centro + radio, (u - 0.36) / 0.28);
}

function redondear(x, z) {
  const centroX = MathUtils.clamp(x, -ancho + redondeo, ancho - redondeo);
  const centroZ = MathUtils.clamp(z, -fondo + redondeo, fondo - redondeo);
  const dx = x - centroX;
  const dz = z - centroZ;
  if (dx && dz) {
    const radio = Math.max(Math.abs(dx), Math.abs(dz)) / Math.hypot(dx, dz);
    return [centroX + dx * radio, centroZ + dz * radio];
  }
  return [x, z];
}

export function superficie(x, z) {
  const borde = MathUtils.smoothstep(Math.max(Math.abs(x) / ancho, Math.abs(z) / fondo), 0.82, 1);
  return alturaPiel + 0.028 * Math.sin(x * 2.55 + z) + 0.023 * Math.cos(z * 4 - x)
    - 0.078 * borde;
}

function unionEpidermis(x, z) {
  return 0.93 + 0.058 * Math.sin(x * 5.6 + z * 2.5) + 0.022 * Math.cos(x * 10 - z * 4);
}

function unionGrasa(x, z) {
  return -0.70 + 0.065 * Math.sin(x * 4.4 + z * 3) + 0.032 * Math.cos(x * 7.6);
}

const capas = [
  { color: 0xe6a146, interior: 0xe6a146, inferior: () => basePiel, superior: unionGrasa, filas: 9 },
  { color: 0xefaaaf, interior: 0x9d4860, inferior: unionGrasa, superior: unionEpidermis, filas: 52 },
  { color: 0xf8af91, interior: 0xaa5165, inferior: unionEpidermis, superior: superficie, filas: 16 },
];

const deformaciones = ['dilatacion', 'cerrado', 'abierto', 'inflamacion', 'pus'];
const colorInflamado = new Color(0xde566e);
const colorComedon = new Color(0xffebcb);
const colorPus = new Color(0xfff3d4);

function deformar(punto, forma, pesoBorde, profundidad, superficieExpuesta) {
  const { x, y, z, color } = punto;
  const desdeEje = x - ejeFoliculo(Math.min(y, alturaPiel));
  const dentro = Math.exp(-((desdeEje / 0.64) ** 2));
  const juntoALaBoca = MathUtils.smoothstep(y, 1.11, 1.44);
  const cierre = 0.47 * profundidad * pesoBorde * juntoALaBoca;
  const zBoca = forma === 'abierto' ? z : z + cierre;
  const boca = Math.exp(-(((x - ejeFoliculo(alturaPiel)) / 0.36) ** 2) - (((zBoca - 0.96) / 0.48) ** 2));

  if (forma === 'dilatacion') {
    const cuerpo = MathUtils.smoothstep(y, -0.64, -0.31) * (1 - juntoALaBoca);
    punto.x += 1.18 * desdeEje * dentro * cuerpo * pesoBorde;
  } else if (forma === 'cerrado') {
    punto.z += cierre;
    punto.y += 0.19 * boca ** 2 * juntoALaBoca;
    if (superficieExpuesta) color.lerp(colorComedon, 0.94 * boca ** 2 * juntoALaBoca);
  } else if (forma === 'abierto') {
    punto.x += 0.75 * desdeEje * dentro * juntoALaBoca * pesoBorde;
    punto.y -= 0.06 * boca ** 2 * juntoALaBoca;
  } else if (forma === 'inflamacion') {
    const hinchazon = Math.exp(-((desdeEje / 0.83) ** 2) - (((y - 0.78) / 0.91) ** 2));
    punto.z += 0.13 * hinchazon * pesoBorde;
    punto.y += 0.16 * boca * juntoALaBoca;
    color.lerp(colorInflamado, hinchazon * 0.89);
  } else if (forma === 'pus') {
    punto.y += 0.22 * boca ** 3 * juntoALaBoca;
    if (superficieExpuesta) color.lerp(colorPus, boca ** 5 * juntoALaBoca);
  }
  return punto;
}

function agregarMorfos(pieza, crearMalla) {
  const geometria = pieza.geometry;
  geometria.morphTargetsRelative = true;
  for (const forma of deformaciones) {
    const objetivo = crearMalla(forma).geometry;
    for (const atributo of ['position', 'normal', 'color']) {
      const base = geometria.getAttribute(atributo);
      const diferencia = objetivo.getAttribute(atributo);
      for (let i = 0; i < diferencia.array.length; i++) diferencia.array[i] -= base.array[i];
      (geometria.morphAttributes[atributo] ??= []).push(diferencia);
    }
    objetivo.dispose();
  }
  pieza.updateMorphTargets();
}

export function crearBloque() {
  const bloque = new Group();
  const piezasDeformables = [];
  const mapa = texturaCelulas();
  const caras = [
    (u) => [MathUtils.lerp(-ancho, ancho, u), fondo],
    (u) => [ancho, MathUtils.lerp(fondo, -fondo, u)],
    (u) => [MathUtils.lerp(ancho, -ancho, u), -fondo],
    (u) => [-ancho, MathUtils.lerp(-fondo, fondo, u)],
  ];

  for (const [indice, capa] of capas.entries()) {
    const epidermis = indice === 2 ? { map: mapa, bumpMap: mapa, bumpScale: 0.018 } : {};
    const material = arcilla(0xffffff, { vertexColors: true, ...epidermis });
    const colorCapa = new Color(capa.color);
    const colorInterior = new Color(capa.interior);
    const colorBorde = new Color(0xeb8e91);

    for (const [cara, posicion] of caras.entries()) {
      const frente = cara === 0;
      const horizontal = cara % 2 === 0;
      const crearCara = (forma) => mallaParametrica(frente ? 152 : 64, frente ? capa.filas : 10, (u, v) => {
        const yGuia = MathUtils.lerp(capa.inferior(0, fondo), capa.superior(0, fondo), v);
        const [x, z] = redondear(...(frente ? [columnaFrontal(u, yGuia), fondo] : posicion(u)));
        const y = MathUtils.lerp(capa.inferior(x, z), capa.superior(x, z), v);
        const profundidad = frente ? corte(x, y) : 0;
        const estrecho = 1 - 0.021 * (1 - MathUtils.smoothstep(y, basePiel, basePiel + 0.15));
        const color = colorCapa.clone();
        if (frente && abertura(y)) {
          const distancia = Math.abs(x - ejeFoliculo(y)) - abertura(y);
          color.lerp(colorBorde, 0.51 * (1 - MathUtils.smoothstep(distancia, 0, 0.14)));
          color.lerp(colorInterior, MathUtils.smoothstep(profundidad, 0, 0.9));
        }
        const punto = {
          x: x * estrecho,
          y,
          z: z * estrecho - 0.66 * profundidad,
          color,
          textura: [frente ? (x + ancho) / (2 * ancho) : u * (horizontal ? 1 : 0.38), y * 0.84],
        };
        return forma ? deformar(punto, forma, 1, profundidad, indice === 2) : punto;
      }, material);
      const pieza = crearCara();
      if (frente && indice !== 0) {
        agregarMorfos(pieza, crearCara);
        piezasDeformables.push(pieza);
      }
      pieza.receiveShadow = true;
      pieza.castShadow = true;
      bloque.add(pieza);
    }
  }

  for (const arriba of [true, false]) {
    const material = arcilla(arriba ? 0xffffff : 0xe6a146, { vertexColors: arriba });
    const colorTapa = new Color(0xf7ab91);
    const crearTapa = (forma) => mallaParametrica(152, 34, (u, v) => {
      const xPlano = columnaFrontal(u, arriba ? superficie(0, fondo) : basePiel);
      const [bordeX, bordeZ] = redondear(xPlano, fondo);
      const yBorde = superficie(bordeX, bordeZ);
      const profundidad = arriba ? corte(bordeX, yBorde) : 0;
      const frente = fondo - 0.66 * profundidad;
      const [x, z] = redondear(xPlano, MathUtils.lerp(frente, -fondo, v));
      const ajusteBoca = frente < fondo ? 1 - Math.min(v * 8, 1) : 0;
      const punto = {
        x: arriba ? x : x * 0.979,
        y: arriba ? MathUtils.lerp(superficie(x, z), yBorde, ajusteBoca) : basePiel,
        z: arriba ? z : z * 0.979,
        color: arriba ? colorTapa.clone() : undefined,
      };
      return forma
        ? deformar(punto, forma, 1 - MathUtils.smoothstep(v, 0, 0.48), profundidad, true)
        : punto;
    }, material, !arriba);
    const tapa = crearTapa();
    if (arriba) {
      agregarMorfos(tapa, crearTapa);
      piezasDeformables.push(tapa);
    }
    tapa.castShadow = true;
    tapa.receiveShadow = true;
    bloque.add(tapa);
  }

  function actualizarBloque(estado) {
    for (const pieza of piezasDeformables) {
      deformaciones.forEach((forma, i) => { pieza.morphTargetInfluences[i] = estado[forma]; });
    }
  }

  return { bloque, actualizarBloque };
}
