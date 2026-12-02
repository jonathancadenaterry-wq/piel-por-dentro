import { Color, DoubleSide, Group, LineCurve3, MathUtils, SphereGeometry, Vector3 } from 'three';
import { superficie, unionEpidermis } from './bloque.js';
import {
  alturaPiel, centroPoroZ, desplazarFoliculo, ejeFoliculo, ejeFoliculoZ, ejeVecino,
  fondoPiel, fondoVecino, perfilFoliculo, perfilVecino, poroVecino,
} from './perfilFoliculo.js';
import { arcilla, curva, elipsoide, mallaParametrica, tubo } from './formas.js';

const esferita = new SphereGeometry(1, 12, 8);

function pelo(trayecto, radio, material, segmentos) {
  const marcos = trayecto.computeFrenetFrames(segmentos);
  const centros = trayecto.getSpacedPoints(segmentos);
  const punto = new Vector3();
  return mallaParametrica(10, segmentos, (u, v) => {
    const i = Math.round(v * segmentos);
    const angulo = u * Math.PI * 2;
    const grosor = radio * (1 - 0.96 * MathUtils.smoothstep(v, 0.61, 1));
    return punto.copy(centros[i])
      .addScaledVector(marcos.normals[i], Math.cos(angulo) * grosor)
      .addScaledVector(marcos.binormals[i], Math.sin(angulo) * grosor);
  }, material);
}

function conducto(canal, radioBase) {
  const paredCanal = new Color(0xffce97);
  const lumenCanal = new Color(0xb68b5e);
  return mallaParametrica(12, 16, (u, v) => {
    const centro = canal.getPoint(v);
    const angulo = u * Math.PI;
    const radio = radioBase * (1 + 0.44 * Math.sin(Math.PI * v));
    return {
      x: centro.x,
      y: centro.y + radio * Math.cos(angulo),
      z: centro.z - radio * Math.sin(angulo),
      color: paredCanal.clone().lerp(lumenCanal, Math.sin(angulo) ** 0.52),
    };
  }, arcilla(0xffffff, { vertexColors: true, side: DoubleSide, sheen: 0.08 }));
}

export function crearFoliculo() {
  const grupo = new Group();
  const materialVello = arcilla(0x503226, { roughness: 0.56, sheen: 0.18 });
  const glandula = arcilla(0xe8af60, { roughness: 0.64, sheen: 0.10 });
  const interior = arcilla(0xaa7a58);
  const vainaExterior = arcilla(0xc09a80);
  const vainaInterior = arcilla(0xeec5a2);

  const ejePelo = (y) => new Vector3(ejeFoliculo(y), y, ejeFoliculoZ(y));
  const raiz = ejePelo(0.14);
  const trayectoPelo = new LineCurve3(raiz, ejePelo(1.70));
  // La hebra atrapada sigue saliendo del bulbo y queda bajo la piel cerrada.
  const trayectoAtrapado = new LineCurve3(raiz, new Vector3(ejeFoliculo(1.23), 1.23, 1.211));
  const peloPrincipal = pelo(trayectoPelo, 0.042, materialVello, 32);
  const atrapado = pelo(trayectoAtrapado, 0.042, materialVello, 32).geometry;
  for (const atributo of ['position', 'normal']) {
    peloPrincipal.geometry.morphAttributes[atributo] = [atrapado.getAttribute(atributo)];
  }
  peloPrincipal.updateMorphTargets();
  atrapado.dispose();
  grupo.add(peloPrincipal);

  const bulbo = elipsoide(materialVello, raiz.toArray(), [0.054, 0.069, 0.057], esferita);
  bulbo.rotation.z = -0.25;
  grupo.add(bulbo);

  const ladoGlandula = new Group();
  const alturaConducto = 0.91;
  const borde = ejeFoliculo(alturaConducto) + perfilFoliculo(alturaConducto).radio * 0.88;
  ladoGlandula.position.set(borde, alturaConducto, 1.21);
  const canal = curva([
    [-0.168, 0.028, -0.113], [-0.092, 0.016, 0.030], [0.048, -0.009, 0.081], [0.246, -0.097, 0.078],
  ]);
  const ducto = conducto(canal, 0.058);
  ladoGlandula.add(ducto);
  grupo.add(ladoGlandula);

  const lobulos = [
    [0.12, -0.074, 0.05, 0.148, 0.090, 0.114, 0.32],
    [0.29, -0.059, 0.04, 0.155, 0.105, 0.116, -0.25],
    [0.47, -0.105, 0.05, 0.158, 0.112, 0.111, 0.28],
    [0.29, -0.175, 0.12, 0.148, 0.099, 0.107, 0.3],
    [0.45, -0.230, 0.04, 0.143, 0.091, 0.106, -0.28],
    [0.14, -0.180, 0.05, 0.141, 0.094, 0.100, 0.28],
  ];
  const grupoGlandula = new Group();
  ladoGlandula.add(grupoGlandula);
  for (const [x, y, z, rx, ry, rz, rotacion] of lobulos) {
    const lobulo = elipsoide(glandula, [x, y, z], [rx, ry, rz], esferita);
    lobulo.rotation.z = rotacion;
    lobulo.castShadow = true;
    grupoGlandula.add(lobulo);
  }

  function actualizarFoliculo(estado) {
    ladoGlandula.position.x = desplazarFoliculo(borde, alturaConducto, estado);
    const anchoCanal = (ladoGlandula.position.x - ejeFoliculo(alturaConducto)) / (borde - ejeFoliculo(alturaConducto));
    ducto.scale.x = seboConducto.scale.x = 1 + (anchoCanal - 1) * 0.76;
    peloPrincipal.morphTargetInfluences[0] = estado.cerrado;
    grupoGlandula.scale.setScalar(estado.glandula);
    for (const [i, lobulo] of grupoGlandula.children.entries()) {
      const [x, y, , , ry] = lobulos[i];
      const mundoX = ladoGlandula.position.x + x * estado.glandula;
      const techo = unionEpidermis(mundoX, fondoPiel) - 0.013;
      lobulo.position.y = Math.min(y, (techo - alturaConducto) / estado.glandula - ry);
    }
    hilo.visible = estado.gota > 0.002;
    hilo.scale.set(estado.gota, 1, 1);
    hilo.position.x = 0.22 * (1 - estado.gota);
    seboConducto.visible = estado.sebo > 0.002;
    seboConducto.scale.y = estado.sebo;
    vecino.actualizar(estado.puntoNegro);
  }

  const pelos = [
    [-2.35, -0.31, 0.25, 0.10], [-2.70, fondoPiel - 0.045, 0.235, -0.086, 'frente'],
    [-0.72, -0.71, 0.25, 0.10], [0.96, -0.61, 0.183, 0.073],
    [1.60, 0.34, 0.23, 0.088], [3.105, 0.70, 0.207, -0.11, 'lado'],
  ];
  const anclajesPelo = [];
  for (const [x, z, largo, inclinacion, corte] of pelos) {
    const y = superficie(x, z);
    const poro = elipsoide(interior, [x, y, z], [0.060, 0.012, 0.047]);
    grupo.add(poro);
    // Los folículos próximos al corte dejan ver también la raíz y su vaina.
    const lado = corte === 'lado';
    const xRaiz = x - inclinacion * (lado ? 0.12 : 0.44);
    const zRaiz = z + (corte === 'frente' ? 0.063 : 0.077);
    const profundidad = 0.45;
    const centro = [(x + xRaiz) / 2, y - profundidad / 2, (z + zRaiz) / 2];
    const exterior = elipsoide(vainaExterior, centro, [0.083, 0.260, 0.080], esferita);
    const dx = lado ? 0.063 : 0;
    const dz = lado ? 0 : 0.061;
    const pared = elipsoide(vainaInterior, [centro[0] + dx, centro[1], centro[2] + dz],
      [lado ? 0.029 : 0.061, 0.226, lado ? 0.061 : 0.029], esferita);
    exterior.rotation.z = pared.rotation.z = (xRaiz - x) / profundidad;
    grupo.add(exterior, pared, elipsoide(materialVello, [xRaiz + dx * 0.58, y - profundidad + 0.055, zRaiz + dz * 0.58],
      [0.045, 0.057, 0.047], esferita));
    const trayecto = curva([
      [xRaiz + dx * 0.8, y - profundidad + 0.06, zRaiz + dz * 0.8],
      [centro[0] + dx * 1.48, centro[1], centro[2] + dz * 1.48],
      [x, y, z], [x + inclinacion * 0.14, y + largo * 0.37, z - 0.02],
      [x + inclinacion * 0.52, y + largo * 0.76, z - 0.066],
      [x + inclinacion, y + largo, z - 0.10],
    ]);
    const hebra = pelo(trayecto, 0.031, materialVello, 16);
    grupo.add(hebra);
    for (const t of [0.88, 0.80, 0.71, 0.64]) {
      anclajesPelo.push({ pieza: hebra, punto: (destino) => hebra.localToWorld(trayecto.getPoint(t, destino)) });
    }
  }

  const trayectoSebo = curva([
    [borde + 0.21, alturaConducto - 0.077, 1.29], [borde + 0.04, alturaConducto - 0.006, 1.283],
    [borde - 0.12, alturaConducto + 0.02, 1.15],
    [ejeFoliculo(0.98) + 0.06, 0.98, ejeFoliculoZ(0.98) + 0.031],
    [ejeFoliculo(1.14) + 0.06, 1.14, ejeFoliculoZ(1.14) + 0.02],
    [ejeFoliculo(alturaPiel) + 0.06, alturaPiel + 0.03, centroPoroZ],
    [0.28, 1.46, centroPoroZ - 0.09], [0.28, 1.45, centroPoroZ - 0.17],
  ]);
  const materialSebo = arcilla(0xffc74e, {
    roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.14, sheen: 0,
  });
  const hilo = tubo(curva([
    [0.26, 0.866, 1.088], [0.164, 0.93, 1.006], [0.181, 1.063, 0.974],
    [0.226, 1.21, 0.962], [0.236, 1.32, 0.934],
  ]), 0.023, materialSebo, 20, 7);
  const seboConducto = tubo(curva([
    [-0.167, 0.018, -0.079], [-0.091, 0.011, 0.034], [0.045, -0.013, 0.080], [0.236, -0.098, 0.080],
  ]), 0.035, materialSebo, 16, 8);
  ladoGlandula.add(seboConducto);
  const gota = elipsoide(materialSebo, trayectoSebo.getPoint(0).toArray(), [0.035, 0.051, 0.036], esferita);
  grupo.add(hilo, gota);

  const vecino = crearVecino(materialVello, glandula);
  grupo.add(vecino.grupo);

  const centroToque = new Vector3(ejeFoliculo(0.68), 0.68, 1.06);
  const zonaToque = elipsoide(interior, centroToque.toArray(), [0.55, 0.77, 0.40], new SphereGeometry(1, 12, 8));

  const anclajes = {
    pelo: [0.96, 0.91, 0.87, 0.8].map((t) => ({
      pieza: peloPrincipal, punto: (destino) => peloPrincipal.localToWorld(trayectoPelo.getPoint(t, destino)),
    })).concat(vecino.anclajesPelo, anclajesPelo),
    puntoNegro: vecino.anclajes,
    glandula: [2, 4, 1, 3, 0, 5].flatMap((i) => {
      const pieza = grupoGlandula.children[i];
      return [[0, 0, 0.86], [0.71, 0.24, 0.61], [0.12, 0.67, 0.66], [-0.64, -0.34, 0.61]].map(([x, y, z]) => ({
        pieza: grupoGlandula, punto: (destino) => pieza.localToWorld(destino.set(x, y, z)),
      }));
    }),
  };
  return { grupo, actualizarFoliculo, gota, materialSebo, trayectoSebo, zonaToque, anclajes };
}

function crearVecino(materialPelo, materialGlandula) {
  const grupo = new Group();
  const { x, z } = poroVecino;
  const y = superficie(x, z);
  const base = [ejeVecino(0.68), 0.68, 1.069];
  const tallo = curva([
    base, [ejeVecino(0.92), 0.92, 1.015], [ejeVecino(1.21), 1.21, 0.975],
    [x, y - 0.065, z], [x + 0.04, y + 0.115, z - 0.036], [x + 0.105, y + 0.237, z - 0.074],
  ]);
  const hebra = pelo(tallo, 0.035, materialPelo, 25);
  grupo.add(hebra, elipsoide(materialPelo, base, [0.039, 0.053, 0.043], esferita));

  // El conducto se abre en el tercio superior y baja un poco hasta el racimo.
  const alturaConducto = MathUtils.lerp(fondoVecino, y, 0.73);
  const pared = ejeVecino(alturaConducto) - perfilVecino(alturaConducto).radio;
  const canal = curva([
    [pared + 0.075, alturaConducto, 1.079], [pared + 0.029, alturaConducto - 0.013, 1.202],
    [pared - 0.028, alturaConducto - 0.026, 1.283], [pared - 0.190, alturaConducto - 0.057, 1.263],
  ]);
  grupo.add(conducto(canal, 0.038));
  for (const [dx, dy, rx, ry] of [
    [-0.101, -0.037, 0.107, 0.061], [-0.238, -0.027, 0.108, 0.071],
    [-0.311, -0.055, 0.102, 0.065], [-0.211, -0.075, 0.100, 0.064], [-0.103, -0.064, 0.090, 0.060],
  ]) {
    const centroX = pared + dx;
    const techo = unionEpidermis(centroX, fondoPiel) - 0.01;
    grupo.add(elipsoide(materialGlandula, [centroX, Math.min(alturaConducto + dy, techo - ry), 1.255],
      [rx, ry, 0.086], esferita));
  }

  const materialTapon = arcilla(0xf4d9a0, { roughness: 0.42, clearcoat: 0.24 });
  const baseTapon = mallaParametrica(18, 22, (u, v) => {
    const a = u * Math.PI * 2;
    const altura = 0.86 + v * (y - 0.874);
    const radio = Math.max(0.137, perfilVecino(altura).radio * 0.79)
      * Math.sqrt(MathUtils.smoothstep(v, 0, 0.22));
    const haciaPoro = MathUtils.smoothstep(altura, 1.10, 1.38);
    return {
      x: ejeVecino(altura) - x + radio * Math.cos(a),
      y: altura - y,
      z: MathUtils.lerp(1.063, z, haciaPoro) - z + radio * 0.67 * Math.sin(a),
    };
  }, materialTapon, true);
  baseTapon.position.set(x, y, z);
  const punta = elipsoide(arcilla(0x382822), [x, y - 0.021, z], [0.143, 0.038, 0.116], esferita);
  grupo.add(baseTapon, punta);
  return {
    grupo,
    anclajesPelo: [0.79, 0.86, 0.92].map((t) => ({
      pieza: hebra, punto: (destino) => hebra.localToWorld(tallo.getPoint(t, destino)),
    })),
    anclajes: [[0, 0.031, 0], [0.52, 0.026, 0.30], [-0.52, 0.026, 0.33],
      [0, 0.020, 0.70], [0, 0.020, -0.70]].map(([dx, dy, dz]) => ({
      pieza: punta, punto: (destino) => punta.localToWorld(destino.set(dx, dy / 0.04, dz)),
    })),
    actualizar: (factor) => {
      baseTapon.visible = punta.visible = factor > 0.002;
      baseTapon.scale.set(factor, factor, factor);
      punta.scale.set(0.143 * factor, 0.038 * factor, 0.116 * factor);
    },
  };
}
