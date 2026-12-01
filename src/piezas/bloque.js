import { Color, Group, MathUtils, Vector3 } from 'three';
import { arcilla, mallaParametrica } from './formas.js';
import { texturaCelulas } from './texturaCelulas.js';
import { texturaDermis, texturaHipodermis, texturaSuperficie } from './texturasPiel.js';
import {
  alturaPiel, centroPoroZ, ejeFoliculo, ensancharFoliculo, fondoFoliculo, fondoPiel, perfilFoliculo, radioPoro,
} from './perfilFoliculo.js';

export const anchoPiel = 3.18;
const ancho = anchoPiel;
const fondo = fondoPiel;
const redondeo = 0.23;
export const basePiel = -1.53;

function concentrar(muestra, minimo, maximo, centro, radio) {
  if (muestra < 0.34) return MathUtils.lerp(minimo, centro - radio, muestra / 0.34);
  if (muestra > 0.66) return MathUtils.lerp(centro + radio, maximo, (muestra - 0.66) / 0.34);
  return MathUtils.lerp(centro - radio, centro + radio, (muestra - 0.34) / 0.32);
}

function columnaFrontal(u, y) {
  return concentrar(u, -ancho, ancho, ejeFoliculo(y), Math.max(perfilFoliculo(y).radio, 0.21) + 0.13);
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

export function unionEpidermis(x, z) {
  // La papila junto al cuello deja espacio para el asa a un lado de la vaina.
  x -= 0.14 * Math.exp(-(((x - 0.48) / 0.22) ** 4))
    * MathUtils.smoothstep(z, 1.05, fondo);
  const fase = x * 12.4 + z * 8.4 + Math.sin(x * 4.1 + z) * 0.39;
  const crestas = 0.110 * Math.sin(fase) + 0.034 * Math.cos(fase * 2);
  const amplitud = 0.33 + 0.67 * MathUtils.smoothstep(Math.abs(x - ejeFoliculo(0.96)), 0.16, 0.65);
  return 0.96 + amplitud * crestas + 0.022 * Math.sin(x * 3.3 - z * 4.3);
}

function unionGrasa(x, z) {
  return -0.70 + 0.065 * Math.sin(x * 4.4 + z * 3) + 0.032 * Math.cos(x * 7.6);
}

const capas = [
  { nombre: 'hipodermis', anclaje: [-2.68, -1.04], color: 0xffffff, inferior: () => basePiel, superior: unionGrasa, filas: 9 },
  { nombre: 'dermis', anclaje: [-2.92, 0.27], color: 0xd8c1a7, interior: 0xac7460, inferior: unionGrasa, superior: unionEpidermis, filas: 48 },
  { nombre: 'epidermis', anclaje: [-2.70, 1.16], color: 0xc88a75, interior: 0x995561, inferior: unionEpidermis, superior: superficie, filas: 20 },
];

const deformaciones = ['dilatacion', 'cerrado', 'abierto', 'inflamacion', 'pus'];
const deformacionesTapa = [...deformaciones, 'puntoBlanco'];
const colorBasal = new Color(0xab6559);
const colorIntermedio = new Color(0xd9a18a);
const colorCorneo = new Color(0xecc2a4);
const colorPapilas = new Color(0xe7c9ad);
const colorVainaExterior = new Color(0xb27560);
const colorVainaClara = new Color(0xf3ccaa);
const colorVainaInterior = new Color(0xaf6155);
const colorFondoVaina = new Color(0x855449);
const colorPoro = new Color(0x8a4c4e);
const colorInflamado = new Color(0xc44450);
const colorComedon = new Color(0xffe6c7);
const colorPuntoBlanco = new Color(0xfffcf5);
const colorPus = new Color(0xfff3d4);

function deformar(punto, forma, frente, arriba = false) {
  const { x, y, z, color } = punto;
  const desdeEje = x - ejeFoliculo(y);
  const juntoALaBoca = arriba ? 1 : MathUtils.smoothstep(y, 1.12, 1.37);
  const distanciaPoro = Math.hypot(x - ejeFoliculo(alturaPiel), (z - centroPoroZ) * 1.15);
  const boca = Math.exp(-((distanciaPoro / 0.37) ** 2));

  if (forma === 'dilatacion' && frente) {
    punto.x += ensancharFoliculo(x, y);
  } else if (forma === 'cerrado') {
    punto.y += 0.16 * boca ** 2 * juntoALaBoca;
    if (arriba) color.lerp(colorComedon, 0.94 * boca ** 2);
  } else if (forma === 'inflamacion') {
    const hinchazon = Math.exp(-((desdeEje / 1.28) ** 2) - (((y - 0.57) / 0.98) ** 2));
    if (frente) punto.z += 0.064 * hinchazon * (1 - MathUtils.smoothstep(y, 1.14, 1.34));
    punto.y += 0.105 * boca * juntoALaBoca;
    color.lerp(colorInflamado, arriba ? 0.83 * Math.exp(-((distanciaPoro / 0.65) ** 2)) : hinchazon * 0.82);
  } else if (forma === 'pus') {
    punto.y += 0.16 * boca ** 3 * juntoALaBoca;
  }
  return punto;
}

function agregarMorfos(pieza, crearMalla, formas = deformaciones) {
  const geometria = pieza.geometry;
  geometria.morphTargetsRelative = true;
  for (const forma of formas) {
    const objetivo = crearMalla(forma).geometry;
    for (const atributo of ['position', 'normal', 'color']) {
      const base = geometria.getAttribute(atributo);
      const diferencia = objetivo.getAttribute(atributo);
      diferencia.name = forma;
      for (let i = 0; i < diferencia.array.length; i++) diferencia.array[i] -= base.array[i];
      (geometria.morphAttributes[atributo] ??= []).push(diferencia);
    }
    objetivo.dispose();
  }
  pieza.updateMorphTargets();
}

function anclarVertice(pieza, x, y, z) {
  const posiciones = pieza.geometry.getAttribute('position');
  const objetivo = new Vector3(x, y, z);
  const punto = new Vector3();
  let indice = 0;
  let menorDistancia = Infinity;
  for (let i = 0; i < posiciones.count; i++) {
    const distancia = punto.fromBufferAttribute(posiciones, i).distanceToSquared(objetivo);
    if (distancia < menorDistancia) {
      indice = i;
      menorDistancia = distancia;
    }
  }
  return muestraVertice(pieza, indice);
}

function muestraVertice(pieza, indice) {
  return {
    pieza,
    punto: (destino) => pieza.localToWorld(pieza.getVertexPosition(indice, destino)),
  };
}

function muestrasDeCapa(pieza, columnas, filas, nombre, frente) {
  const muestras = [];
  const posiciones = pieza.geometry.getAttribute('position');
  // Varios puntos de cada cara permiten señalar la capa aunque el zoom recorte el bloque.
  for (const v of [0.5, 0.27, 0.73, 0.12, 0.88, 0, 1]) {
    const fila = Math.round(v * filas) * (columnas + 1);
    const paso = columnas === 152 ? 4 : 5;
    for (let u = paso; u < columnas; u += paso) {
      const i = fila + u;
      const y = posiciones.getY(i);
      if (frente && nombre === 'dermis'
        && Math.abs(posiciones.getX(i) - ejeFoliculo(y)) < perfilFoliculo(y).radio) continue;
      muestras.push(muestraVertice(pieza, i));
    }
  }
  return muestras;
}

function muestrasDelFoliculo(pieza, columnas, filas) {
  const posiciones = pieza.geometry.getAttribute('position');
  const muestras = [];
  // Los dos lados del labio y la pared interior pueden quedar a la vista por separado.
  for (let fila = 3; fila < filas; fila += 3) {
    for (let columna = 53; columna <= 99; columna += 3) {
      const i = fila * (columnas + 1) + columna;
      const y = posiciones.getY(i);
      const { radio } = perfilFoliculo(y);
      if (radio > 0 && Math.abs(posiciones.getX(i) - ejeFoliculo(y)) <= radio * 0.94) {
        muestras.push(muestraVertice(pieza, i));
      }
    }
  }
  return muestras;
}

function puntosDelBorde(pieza, columnas, filas) {
  const puntos = [];
  const posiciones = pieza.geometry.getAttribute('position');
  for (let v = 0; v <= filas; v++) {
    const paso = v === 0 || v === filas ? 1 : columnas;
    for (let u = 0; u <= columnas; u += paso) {
      puntos.push(new Vector3().fromBufferAttribute(posiciones, v * (columnas + 1) + u));
    }
  }
  return puntos;
}

export function crearBloque() {
  const bloque = new Group();
  const anclajes = {};
  const piezasDeformables = [];
  const bordeExterior = [];
  const materialEpidermis = arcilla(0xffffff, { vertexColors: true, map: texturaCelulas(), sheen: 0.10 });
  const caras = [
    (u) => [MathUtils.lerp(-ancho, ancho, u), fondo],
    (u) => [ancho, MathUtils.lerp(fondo, -fondo, u)],
    (u) => [MathUtils.lerp(ancho, -ancho, u), -fondo],
    (u) => [-ancho, MathUtils.lerp(-fondo, fondo, u)],
  ];

  for (const [indice, capa] of capas.entries()) {
    const puntosCapa = anclajes[capa.nombre] = [];
    const colorCapa = new Color(capa.color);
    const colorInterior = new Color(capa.interior);
    const muestrasDeCaras = [];

    for (const [cara, posicion] of caras.entries()) {
      const frente = cara === 0;
      const horizontal = cara % 2 === 0;
      const largo = 2 * (horizontal ? ancho : fondo);
      const alturaDe = (limite) => (lateral) => limite(...redondear(...posicion(lateral / largo + 0.5)));
      const material = indice === 2 ? materialEpidermis : indice === 0
        ? arcilla(0xffffff, { roughness: 0.69, sheen: 0.04, map: texturaHipodermis(largo, cara, basePiel) })
        : arcilla(0xffffff, {
          vertexColors: true, roughness: 0.72, sheen: 0,
          map: texturaDermis(largo, cara, alturaDe(unionEpidermis), alturaDe(unionGrasa)),
        });
      const columnas = frente ? 152 : 64;
      const filas = frente ? capa.filas : indice === 2 ? 20 : 10;
      const crearCara = (forma) => mallaParametrica(columnas, filas, (u, v) => {
        const yGuia = MathUtils.lerp(capa.inferior(0, fondo), capa.superior(0, fondo), v);
        const [x, z] = redondear(...(frente ? [columnaFrontal(u, yGuia), fondo] : posicion(u)));
        const y = MathUtils.lerp(capa.inferior(x, z), capa.superior(x, z), v);
        const estrecho = 1 - 0.021 * (1 - MathUtils.smoothstep(y, basePiel, basePiel + 0.15));
        const color = colorCapa.clone();
        if (indice === 2) {
          color.copy(colorBasal)
            .lerp(colorCapa, MathUtils.smoothstep(v, 0.09, 0.25))
            .lerp(colorIntermedio, MathUtils.smoothstep(v, 0.44, 0.63))
            .lerp(colorCorneo, MathUtils.smoothstep(v, 0.75, 0.88));
        }
        if (indice === 1) color.lerp(colorPapilas, MathUtils.smoothstep(v, 0.69, 1) * 0.6);
        let relieve = 0;
        if (frente && indice !== 0) {
          const { radio, profundidad } = perfilFoliculo(y);
          if (radio > 0) {
            const lateral = Math.abs(x - ejeFoliculo(y)) / radio;
            const borde = 1 - MathUtils.smoothstep(Math.abs(lateral - 0.94), 0.025, 0.23);
            // Las vainas siguen el mismo perfil en U que la pared y sus deformaciones.
            const hueco = 1 - MathUtils.smoothstep(lateral, 0.27, 0.93);
            const presencia = MathUtils.smoothstep(profundidad, 0, 0.19);
            const unionInferior = indice === 1 ? MathUtils.smoothstep(v, 0, 0.10) : 1;
            relieve = (0.078 * borde * presencia - profundidad * hueco) * unionInferior;
            color.lerp(colorVainaExterior, (1 - MathUtils.smoothstep(lateral, 1.04, 1.15)) * presencia)
              .lerp(colorVainaClara, (1 - MathUtils.smoothstep(lateral, 0.90, 0.97)) * presencia)
              .lerp(colorVainaInterior, (1 - MathUtils.smoothstep(lateral, 0.75, 0.81)) * presencia)
              .lerp(colorInterior, (1 - MathUtils.smoothstep(lateral, 0.53, 0.66)) * presencia)
              .lerp(colorFondoVaina, (1 - MathUtils.smoothstep(lateral, 0.12, 0.39)) * presencia * 0.69);
          }
        }
        const uTextura = frente ? (x + ancho) / (2 * ancho) : u;
        const vTextura = indice === 2 ? 0.11 + v * 0.43 + v ** 3 * 0.42 : indice === 0 ? y - basePiel : (y + 0.84) / 2.02;
        const punto = {
          x: x * estrecho,
          y,
          z: z * estrecho + relieve,
          color,
          textura: [indice === 2 && !horizontal ? u * 0.38 : uTextura, vTextura],
        };
        return forma ? deformar(punto, forma, frente) : punto;
      }, material);
      const pieza = crearCara();
      if (indice === 0) {
        bordeExterior.push(...puntosDelBorde(pieza, columnas, filas));
      }
      if (frente && indice !== 0) {
        agregarMorfos(pieza, crearCara);
        piezasDeformables.push(pieza);
      }
      if (frente) {
        puntosCapa.push(anclarVertice(pieza, ...capa.anclaje, fondo));
        if (indice === 1) {
          puntosCapa.push(...[[-2.91, 0.57], [2.92, 0.42], [2.75, 0.69]]
            .map(([x, y]) => anclarVertice(pieza, x, y, fondo)));
          anclajes.foliculo = [
            ...[[0.37, -0.50], [-0.19, -0.59], [0.60, -0.43], [-0.79, -0.47], [-1.18, -0.13], [0.56, -0.06]]
              .map(([x, y]) => anclarVertice(pieza, x, y, fondo)),
            ...muestrasDelFoliculo(pieza, columnas, filas),
          ];
        }
        if (indice === 2) {
          puntosCapa.push(...[[-3.06, 1.22], [2.96, 1.19], [1.12, 1.24], [-1.16, 1.23]]
            .map(([x, y]) => anclarVertice(pieza, x, y, fondo)));
          // El borde de la boca también se ve desde el corte frontal.
          anclajes.poro = [1.38, 1.35, 1.32, 1.29].flatMap((y) =>
            [0, -0.06, 0.06, -0.12, 0.12].map((dx) =>
              anclarVertice(pieza, ejeFoliculo(y) + dx, y, fondo)));
        }
      }
      if (indice === 1 && !horizontal) {
        const x = cara === 1 ? ancho : -ancho;
        puntosCapa.push(...[-0.62, 0.66].map((z) => anclarVertice(pieza, x, 0.24, z)));
      }
      // Las muestras preferidas de las caras visibles entran antes que la cuadrícula.
      if (cara !== 2) muestrasDeCaras.push(...muestrasDeCapa(pieza, columnas, filas, capa.nombre, frente));
      pieza.receiveShadow = true;
      pieza.castShadow = true;
      bloque.add(pieza);
    }
    puntosCapa.push(...muestrasDeCaras);
  }

  let tapaSuperior;
  for (const arriba of [true, false]) {
    const centroPoroX = ejeFoliculo(alturaPiel);
    const material = arriba
      ? arcilla(0xffffff, {
        vertexColors: true, roughness: 0.68, sheen: 0.12,
        map: texturaSuperficie((centroPoroX + ancho) / (2 * ancho), (centroPoroZ + fondo) / (2 * fondo), 0.08, 0.16),
      })
      : arcilla(0xd3a545);
    const colorTapa = new Color(0xd39a7c);
    const columnas = arriba ? 128 : 48;
    const filas = arriba ? 44 : 8;
    const crearTapa = (forma) => mallaParametrica(columnas, filas, (u, v) => {
      const xPlano = arriba ? concentrar(u, -ancho, ancho, centroPoroX, 0.34) : MathUtils.lerp(-ancho, ancho, u);
      const zPlano = arriba ? concentrar(1 - v, -fondo, fondo, centroPoroZ, 0.29) : MathUtils.lerp(fondo, -fondo, v);
      const [x, z] = redondear(xPlano, zPlano);
      const radio = radioPoro * (forma === 'abierto' ? 1.31 : 1);
      const distancia = Math.hypot(x - centroPoroX, (z - centroPoroZ) * 1.15);
      const conPus = forma === 'pus';
      const bulto = conPus || forma === 'puntoBlanco';
      const poroAbierto = arriba && forma !== 'cerrado' && !bulto;
      const embudo = poroAbierto ? 1 - MathUtils.smoothstep(distancia, 0, radio) : 0;
      const bordePoro = poroAbierto
        ? 0.22 * (1 - MathUtils.smoothstep(distancia, radio * 0.30, radio * 1.12))
        : 0;
      const punto = {
        x: arriba ? x : x * 0.979,
        y: arriba ? superficie(x, z) - 0.145 * embudo : basePiel,
        z: arriba ? z : z * 0.979,
        color: arriba ? colorTapa.clone().lerp(colorPoro, Math.max(bordePoro, embudo ** 0.65 * 0.98)) : undefined,
        textura: [(x + ancho) / (2 * ancho), (z + fondo) / (2 * fondo)],
      };
      if (arriba && bulto) {
        if (conPus) deformar(punto, 'inflamacion', false, true);
        // El relieve se desvanece antes del borde del corte, donde se une a la cara frontal.
        const dx = x - centroPoroX;
        const dz = z - centroPoroZ;
        const perfil = Math.hypot(dx / (conPus ? 0.98 : 0.62), (dz + 0.05) / (conPus ? 0.44 : 0.39));
        const relieve = 1 - MathUtils.smoothstep(perfil, 0, 1);
        punto.y += relieve * (conPus ? 0.68 : 0.51);
        if (conPus) punto.color.lerp(colorInflamado, 0.65 * relieve);
        // La punta clara queda ligeramente hacia el frente y a un lado del pelo.
        const distanciaPunta = Math.hypot(dx + 0.075, (dz - 0.055) * 1.45);
        const punta = 1 - MathUtils.smoothstep(distanciaPunta, 0.085, conPus ? 0.30 : 0.225);
        punto.y += 0.045 * punta;
        punto.color.lerp(conPus ? colorPus : colorPuntoBlanco, punta);
        return punto;
      }
      return forma ? deformar(punto, forma, false, arriba) : punto;
    }, material, !arriba);
    const tapa = crearTapa();
    if (arriba) bordeExterior.push(...puntosDelBorde(tapa, columnas, filas));
    if (arriba) {
      agregarMorfos(tapa, crearTapa, deformacionesTapa);
      tapaSuperior = tapa;
      piezasDeformables.push(tapa);
      const x = ejeFoliculo(alturaPiel);
      const z = centroPoroZ;
      const borde = [[-0.10, 0.12], [0.10, 0.12], [0, 0.16], [-0.15, 0], [0.15, 0], [0, -0.14]];
      anclajes.poro.unshift(...borde.map(([dx, dz]) =>
        anclarVertice(tapa, x + dx, superficie(x + dx, z + dz), z + dz)));
    }
    tapa.castShadow = true;
    tapa.receiveShadow = true;
    bloque.add(tapa);
  }

  function actualizarBloque(estado) {
    for (const pieza of piezasDeformables) {
      deformaciones.forEach((forma, i) => { pieza.morphTargetInfluences[i] = estado[forma]; });
    }
    const pesos = tapaSuperior.morphTargetInfluences;
    const indices = tapaSuperior.morphTargetDictionary;
    // Los dos bultos ya incluyen el cierre, y el de pus incluye la inflamación de la superficie.
    pesos[indices.puntoBlanco] = estado.puntoBlanco;
    pesos[indices.cerrado] = Math.max(0, estado.cerrado - (estado.puntoBlanco + estado.pus));
    pesos[indices.inflamacion] = Math.max(0, estado.inflamacion - estado.pus);
  }

  const posiciones = tapaSuperior.geometry.getAttribute('position');
  const indicesRelieve = [];
  for (let i = 0; i < posiciones.count; i += 2) {
    const cerca = Math.hypot((posiciones.getX(i) - ejeFoliculo(alturaPiel)) / 1.05,
      (posiciones.getZ(i) - centroPoroZ) / 0.52);
    if (cerca < 1) indicesRelieve.push(i);
  }

  function contornos({ cerrado, dilatacion }) {
    const relieve = cerrado > 0.01 ? indicesRelieve.map((i) => tapaSuperior.getVertexPosition(i, new Vector3())) : [];
    // Los límites siguen la apertura al dilatarse el folículo y protegen su interior de los conectores.
    const abertura = [];
    for (let i = 0; i <= 24; i++) {
      const y = MathUtils.lerp(fondoFoliculo + 0.035, 1.28, i / 24);
      const radio = perfilFoliculo(y).radio * 0.70;
      for (const lado of [-1, 1]) {
        const x = ejeFoliculo(y) + lado * radio;
        abertura.push(new Vector3(x + ensancharFoliculo(x, y) * dilatacion, y, fondo));
      }
    }
    return { exterior: [bordeExterior, relieve], abertura };
  }

  return { bloque, actualizarBloque, anclajes, contornos };
}
