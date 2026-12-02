import { Color, Group, MathUtils, Vector3 } from 'three';
import { arcilla, mallaParametrica } from './formas.js';
import { alturaVasosInferior, alturaVasosSuperior } from './redesDermis.js';
import { texturaCelulas } from './texturaCelulas.js';
import { texturaBrillo, texturaDermis, texturaSuperficie } from './texturasPiel.js';
import {
  alturaPiel, centroPoroZ, alturaGrieta, desplazarFoliculo, ejeFoliculo, ejeVecino,
  ensancharFoliculo, fondoFoliculo, fondoPiel, perfilFoliculo, perfilVecino, poroVecino, radioPoro,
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
  const division = -0.86;
  if (u < 0.36) return concentrar(u / 0.36, -ancho, division, ejeVecino(y), 0.31);
  return concentrar((u - 0.36) / 0.64, division, ancho,
    ejeFoliculo(y), Math.max(perfilFoliculo(y).radio, 0.21) + 0.13);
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
  const fase = x * 12.4 + z * 8.4 + Math.sin(x * 4.1 + z) * 0.39;
  const crestas = 0.110 * Math.sin(fase) + 0.034 * Math.cos(fase * 2);
  const amplitud = 0.33 + 0.67 * MathUtils.smoothstep(Math.abs(x - ejeFoliculo(0.96)), 0.16, 0.65);
  return 0.96 + amplitud * crestas + 0.022 * Math.sin(x * 3.3 - z * 4.3);
}

function unionGrasa(x, z) {
  return -0.70 + 0.065 * Math.sin(x * 4.4 + z * 3) + 0.032 * Math.cos(x * 7.6);
}

const capas = [
  { nombre: 'hipodermis', color: 0xd3a545, inferior: () => basePiel, superior: unionGrasa, filas: 9 },
  { nombre: 'dermis', color: 0xd8c1a7, inferior: unionGrasa, superior: unionEpidermis, filas: 48 },
  { nombre: 'epidermis', color: 0xc88a75, inferior: unionEpidermis, superior: superficie, filas: 20 },
];

const deformaciones = ['dilatacion', 'inflamacion', 'puntoNegro'];
const deformacionesTapa = ['cerrado', 'inflamacion', 'puntoNegro'];
const colorBasal = new Color(0xab6559);
const colorIntermedio = new Color(0xd9a18a);
const colorCorneo = new Color(0xecc2a4);
const colorPapilas = new Color(0xe7c9ad);
const colorVainaExterior = new Color(0xb99b7f);
const colorVainaClara = new Color(0xeecdb1);
const colorVainaInterior = new Color(0xcaa888);
const colorFondoVaina = new Color(0xc0a185);
const colorPoro = new Color(0x996c55);
const colorInflamado = new Color(0xc93a33);
const colorGrieta = new Color(0x793b37);
const colorComedon = new Color(0xf3c8ac);
const colorPus = new Color(0xffe6ab);
const colorPuntoBlanco = new Color(0xfff4df);

function deformarCorte(punto, forma) {
  const { x, y, color } = punto;
  if (forma === 'dilatacion') punto.x += ensancharFoliculo(x, y);
  if (forma === 'inflamacion') {
    const dx = x - ejeFoliculo(y);
    const protegerVecino = MathUtils.smoothstep(x, -1.43, -1.21);
    const hinchazon = protegerVecino * Math.exp(-(((dx + 0.29) / 0.97) ** 2) - (((y - 0.61) / 0.68) ** 2));
    punto.z += 0.088 * hinchazon * (1 - MathUtils.smoothstep(y, 1.19, 1.36));
    color.lerp(colorInflamado, hinchazon * 0.84);
    // La fisura irregular atraviesa el labio izquierdo de la vaina.
    const lateral = -dx / Math.max(perfilFoliculo(y).radio, 0.25);
    const yGrieta = alturaGrieta - 0.15 * (lateral - 1) + 0.026 * Math.sin(lateral * 18);
    const aLoAncho = MathUtils.smoothstep(lateral, 0.54, 0.82) * (1 - MathUtils.smoothstep(lateral, 1.39, 1.78));
    const abertura = (1 - MathUtils.smoothstep(Math.abs(y - yGrieta), 0.018, 0.082)) * aLoAncho;
    punto.x -= 0.118 * abertura;
    punto.z -= 0.108 * abertura;
    color.lerp(colorGrieta, abertura * 0.94);
  }
  return punto;
}

function relieveSuperficie(punto, forma, dx, dz) {
  const inflamado = forma === 'inflamacion';
  if (!inflamado && forma !== 'cerrado') return punto;
  const radio = Math.hypot(dx / (inflamado ? 0.87 : 0.53), (dz + 0.16) / (inflamado ? 0.48 : 0.34));
  const relieve = 1 - MathUtils.smoothstep(radio, 0, 1);
  punto.y += (inflamado ? 0.43 : 0.184) * relieve;
  const halo = inflamado ? 0.93 * (1 - MathUtils.smoothstep(radio, 0.30, 1)) : relieve * 0.67;
  punto.color.lerp(inflamado ? colorInflamado : colorComedon, halo);
  const centro = Math.hypot(dx / (inflamado ? 0.27 : 0.148), (dz + 0.16) / (inflamado ? 0.155 : 0.109));
  punto.color.lerp(inflamado ? colorPus : colorPuntoBlanco,
    0.98 * (1 - MathUtils.smoothstep(centro, 0.33, 1)));
  return punto;
}

function perfilDePoro(x, z, xPoro, zPoro, radio) {
  const distancia = Math.hypot(x - xPoro, (z - zPoro) * 1.12);
  return 1 - MathUtils.smoothstep(distancia, radio * 0.15, radio);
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
  const laterales = [0.10, 0.86, 0.33, 0.70, 0.49, 0.20, 0.93, 0.57, 0.25, 0.79, 0.40, 0.64];
  for (const v of [0.52, 0.26, 0.77, 0.12, 0.88, 0, 1]) {
    const fila = Math.round(v * filas) * (columnas + 1);
    for (const u of laterales) {
      const i = fila + Math.round(u * columnas);
      const y = posiciones.getY(i);
      const x = posiciones.getX(i);
      if (frente && nombre === 'dermis'
        && (Math.abs(x - ejeFoliculo(y)) < perfilFoliculo(y).radio * 1.18
          || Math.abs(x - ejeVecino(y)) < perfilVecino(y).radio * 1.18)) continue;
      if (nombre === 'epidermis' && Math.abs(x - 0.05) < 2.03) continue;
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
    for (let columna = 65; columna <= 122; columna += 2) {
      const i = fila * (columnas + 1) + columna;
      const y = posiciones.getY(i);
      const { radio } = perfilFoliculo(y);
      const lateral = Math.abs(posiciones.getX(i) - ejeFoliculo(y)) / radio;
      if (lateral >= 0.68 && lateral <= 0.96 && y > 0.12) muestras.push(muestraVertice(pieza, i));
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
  const anclajes = { vasos: [] };
  const piezasDeformables = [];
  const bordeExterior = [];
  const materialGrasa = arcilla(0xffffff, { vertexColors: true, roughness: 0.69, sheen: 0.04 });
  const materialEpidermis = arcilla(0xffffff, { vertexColors: true, map: texturaCelulas(), sheen: 0.10 });
  const caras = [
    (u) => [MathUtils.lerp(-ancho, ancho, u), fondo],
    (u) => [ancho, MathUtils.lerp(fondo, -fondo, u)],
    (u) => [MathUtils.lerp(ancho, -ancho, u), -fondo],
    (u) => [-ancho, MathUtils.lerp(-fondo, fondo, u)],
  ];

  for (const [indice, capa] of capas.entries()) {
    const muestrasPorCara = [];
    const colorCapa = new Color(capa.color);

    for (const [cara, posicion] of caras.entries()) {
      const frente = cara === 0;
      const horizontal = cara % 2 === 0;
      const largo = 2 * (horizontal ? ancho : fondo);
      const alturaDe = (limite) => (lateral) => limite(...redondear(...posicion(lateral / largo + 0.5)));
      const material = indice === 0 ? materialGrasa : indice === 2 ? materialEpidermis
        : arcilla(0xffffff, {
          vertexColors: true, roughness: 0.72, sheen: 0,
          map: texturaDermis(largo, cara, alturaDe(unionEpidermis), alturaDe(unionGrasa)),
        });
      const columnas = frente ? 152 : 64;
      const filas = frente ? capa.filas : indice === 2 ? 20 : 10;
      const crearCara = (forma) => mallaParametrica(columnas, filas, (u, v) => {
        const yGuia = MathUtils.lerp(capa.inferior(0, fondo), capa.superior(0, fondo), v);
        const [x, z] = redondear(...(frente
          ? [columnaFrontal(u, MathUtils.lerp(yGuia, alturaPiel, MathUtils.smoothstep(yGuia, 1.26, 1.33))), fondo]
          : posicion(u)));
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
          const vecino = x < -0.92;
          const { radio, profundidad } = vecino ? perfilVecino(y) : perfilFoliculo(y);
          if (radio > 0) {
            const cuello = MathUtils.smoothstep(y, 0.89, 1.30);
            const ensanche = vecino && forma === 'puntoNegro' ? 1 + 0.49 * cuello : 1;
            const lateral = Math.abs(x - (vecino ? ejeVecino(y) : ejeFoliculo(y))) / (radio * ensanche);
            const borde = 1 - MathUtils.smoothstep(Math.abs(lateral - 0.94), 0.025, 0.23);
            // Las vainas siguen el mismo perfil en U que la pared y sus deformaciones.
            const hueco = 1 - MathUtils.smoothstep(lateral, 0.27, 0.93);
            const presencia = MathUtils.smoothstep(profundidad, 0, 0.19);
            const unionInferior = indice === 1 ? MathUtils.smoothstep(v, 0, 0.10) : 1;
            relieve = ((vecino ? 0.049 : 0.078) * borde * presencia - profundidad * hueco) * unionInferior;
            color.lerp(colorVainaExterior, (1 - MathUtils.smoothstep(lateral, 1.04, 1.15)) * presencia)
              .lerp(colorVainaClara, (1 - MathUtils.smoothstep(lateral, 0.90, 0.97)) * presencia)
              .lerp(colorVainaInterior, (1 - MathUtils.smoothstep(lateral, 0.75, 0.81)) * presencia)
              .lerp(colorFondoVaina, (1 - MathUtils.smoothstep(lateral, 0.12, 0.39)) * presencia * 0.69);
          }
        }
        const uTextura = frente ? (x + ancho) / (2 * ancho) : u;
        const vTextura = indice === 2 ? 0.11 + v * 0.43 + v ** 3 * 0.42 : (y + 0.84) / 2.02;
        const punto = {
          x: x * estrecho,
          y,
          z: z * estrecho + relieve,
          color,
          textura: [indice === 2 && !horizontal ? u * 0.38 : uTextura, vTextura],
        };
        if (frente && indice === 2 && forma === 'inflamacion') {
          // La última fila del corte acompaña exactamente al domo de la tapa.
          const deformado = relieveSuperficie({ y, color: color.clone() }, forma,
            x - ejeFoliculo(alturaPiel), z - centroPoroZ);
          punto.y += (deformado.y - y) * MathUtils.smoothstep(v, 0.72, 1);
        }
        return forma ? deformarCorte(punto, forma) : punto;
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
        if (indice === 1) {
          anclajes.foliculo = muestrasDelFoliculo(pieza, columnas, filas);
        }
        if (indice === 2) {
          // El borde de la boca también se ve desde el corte frontal.
          anclajes.poro = [1.38, 1.35, 1.32, 1.29].flatMap((y) =>
            [0, -0.06, 0.06, -0.12, 0.12].map((dx) =>
              anclarVertice(pieza, ejeFoliculo(y) + dx, y, fondo)));
        }
      }
      if (indice === 1 && !horizontal) {
        // Las redes pintadas también dan puntos de anclaje en las caras laterales.
        for (const u of [0.27, 0.72, 0.13, 0.87, 0.49]) {
          const [x, z] = posicion(u);
          const lateral = (u - 0.5) * largo;
          for (const y of [alturaVasosSuperior(lateral, alturaDe(unionEpidermis)),
            alturaVasosInferior(lateral, alturaDe(unionGrasa))]) {
            anclajes.vasos.push({ pieza, punto: (destino) => pieza.localToWorld(destino.set(x, y, z)) });
          }
        }
      }
      // Se alternan las caras visibles para ofrecer salidas en los dos lados de la maqueta.
      if (cara !== 2) muestrasPorCara.push(muestrasDeCapa(pieza, columnas, filas, capa.nombre, frente));
      pieza.receiveShadow = true;
      pieza.castShadow = true;
      bloque.add(pieza);
    }
    const cantidad = Math.max(...muestrasPorCara.map((muestras) => muestras.length));
    anclajes[capa.nombre] = Array.from({ length: cantidad }, (_, i) =>
      muestrasPorCara.flatMap((muestras) => muestras[i] ? [muestras[i]] : [])).flat();
  }

  let tapaSuperior;
  for (const arriba of [true, false]) {
    const centroPoroX = ejeFoliculo(alturaPiel);
    const material = arriba
      ? arcilla(0xffffff, {
        vertexColors: true, roughness: 0.68, sheen: 0.12,
        clearcoatMap: texturaBrillo((centroPoroX + ancho) / (2 * ancho), (centroPoroZ + fondo) / (2 * fondo)),
        clearcoatRoughness: 0.25,
        map: texturaSuperficie((centroPoroX + ancho) / (2 * ancho), (centroPoroZ + fondo) / (2 * fondo), 0.08, 0.16),
      })
      : arcilla(0xd3a545);
    const colorTapa = new Color(0xd39a7c);
    const columnas = arriba ? 152 : 48;
    const filas = arriba ? 44 : 8;
    const crearTapa = (forma) => mallaParametrica(columnas, filas, (u, v) => {
      const xPlano = arriba ? columnaFrontal(u, alturaPiel) : MathUtils.lerp(-ancho, ancho, u);
      const zPlano = arriba ? concentrar(1 - v, -fondo, fondo, centroPoroZ - 0.11, 0.37) : MathUtils.lerp(fondo, -fondo, v);
      const [x, z] = redondear(xPlano, zPlano);
      const embudo = arriba && forma !== 'cerrado' && forma !== 'inflamacion'
        ? perfilDePoro(x, z, centroPoroX, centroPoroZ, radioPoro) : 0;
      const embudoVecino = arriba ? perfilDePoro(x, z, poroVecino.x, poroVecino.z,
        poroVecino.radio * (forma === 'puntoNegro' ? 1.54 : 0.77)) : 0;
      const punto = {
        x: arriba ? x : x * 0.979,
        y: arriba ? superficie(x, z) - 0.100 * embudo - 0.118 * embudoVecino : basePiel,
        z: arriba ? z : z * 0.979,
        color: arriba ? colorTapa.clone().lerp(colorPoro, Math.max(embudo, embudoVecino) ** 0.61 * 0.82) : undefined,
        textura: [(x + ancho) / (2 * ancho), (z + fondo) / (2 * fondo)],
      };
      return arriba ? relieveSuperficie(punto, forma, x - centroPoroX, z - centroPoroZ) : punto;
    }, material, !arriba);
    const tapa = crearTapa();
    if (arriba) bordeExterior.push(...puntosDelBorde(tapa, columnas, filas));
    if (arriba) {
      agregarMorfos(tapa, crearTapa, deformacionesTapa);
      tapaSuperior = tapa;
      piezasDeformables.push(tapa);
      const x = ejeFoliculo(alturaPiel);
      const z = centroPoroZ;
      const borde = [[-0.14, 0.15], [0.14, 0.15], [0, 0.19], [-0.18, 0], [0.18, 0], [0, -0.17]];
      anclajes.poro.unshift(...borde.map(([dx, dz]) =>
        anclarVertice(tapa, x + dx, superficie(x + dx, z + dz), z + dz)));
      const alto = (dx, dz) => anclarVertice(tapa, x + dx, superficie(x + dx, z + dz), z + dz);
      anclajes.espinilla = [[0.12, -0.19], [-0.12, -0.16], [0.07, -0.24], [0, -0.25]].map(([dx, dz]) => alto(dx, dz));
      anclajes.inflamacion = [[0.34, -0.30], [0.30, 0.04], [-0.36, -0.23], [-0.30, -0.02]]
        .map(([dx, dz]) => alto(dx, dz));
    }
    tapa.castShadow = true;
    tapa.receiveShadow = true;
    bloque.add(tapa);
  }

  function actualizarBloque(estado, actualizarMaterial) {
    for (const pieza of piezasDeformables) {
      for (const [forma, indice] of Object.entries(pieza.morphTargetDictionary)) {
        pieza.morphTargetInfluences[indice] = estado[forma];
      }
    }
    const pesos = tapaSuperior.morphTargetInfluences;
    const indices = tapaSuperior.morphTargetDictionary;
    // El domo inflamado sustituye al bulto del comedón cerrado.
    pesos[indices.cerrado] = Math.max(0, estado.cerrado - estado.inflamacion);
    if (!actualizarMaterial) return;
    const material = tapaSuperior.material;
    if (Boolean(material.clearcoat) !== Boolean(estado.brillo)) material.needsUpdate = true;
    material.clearcoat = estado.brillo * 0.86;
  }

  const posiciones = tapaSuperior.geometry.getAttribute('position');
  const indicesRelieve = [];
  for (let i = 0; i < posiciones.count; i += 2) {
    const cerca = Math.hypot((posiciones.getX(i) - ejeFoliculo(alturaPiel)) / 1.05,
      (posiciones.getZ(i) - centroPoroZ) / 0.52);
    if (cerca < 1) indicesRelieve.push(i);
  }

  function contornos(estado) {
    const relieve = estado.cerrado > 0.01 ? indicesRelieve.map((i) => tapaSuperior.getVertexPosition(i, new Vector3())) : [];
    // Los límites siguen la apertura al dilatarse el folículo y protegen su interior de los conectores.
    const abertura = [];
    for (let i = 0; i <= 24; i++) {
      const y = MathUtils.lerp(fondoFoliculo + 0.035, 1.28, i / 24);
      const radio = perfilFoliculo(y).radio * 0.70;
      for (const lado of [-1, 1]) {
        const x = ejeFoliculo(y) + lado * radio;
        abertura.push(new Vector3(desplazarFoliculo(x, y, estado), y, fondo));
      }
    }
    return { exterior: [bordeExterior, relieve], abertura };
  }

  return { bloque, actualizarBloque, anclajes, contornos };
}
