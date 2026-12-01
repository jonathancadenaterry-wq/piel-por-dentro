import { Color, DoubleSide, Group, MathUtils, SphereGeometry, Vector3 } from 'three';
import { superficie } from './bloque.js';
import { alturaPiel, centroPoroZ, desplazarFoliculo, ejeFoliculo, fondoPiel } from './perfilFoliculo.js';
import { arcilla, curva, elipsoide, mallaParametrica } from './formas.js';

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

export function crearFoliculo() {
  const grupo = new Group();
  const materialVello = arcilla(0xa98464, { roughness: 0.56, sheen: 0.18 });
  const raizClara = arcilla(0xe9cbac);
  const glandula = arcilla(0xe8af60, { roughness: 0.64, sheen: 0.10 });
  const interior = arcilla(0xaa7a58);
  const vainaExterior = arcilla(0xc09a80);
  const vainaInterior = arcilla(0xeec5a2);

  const xPoro = ejeFoliculo(alturaPiel);
  const yPoro = superficie(xPoro, centroPoroZ);
  const puntosPelo = [
    [ejeFoliculo(0.12), 0.12, 0.98], [ejeFoliculo(0.39), 0.39, 0.94],
    [ejeFoliculo(0.71), 0.71, 0.91], [ejeFoliculo(1.05), 1.05, 0.90],
    [xPoro, yPoro - 0.09, centroPoroZ], [xPoro + 0.007, yPoro + 0.09, centroPoroZ - 0.014],
    [xPoro + 0.055, yPoro + 0.202, centroPoroZ - 0.061],
  ];
  const trayectoPelo = curva(puntosPelo);
  const trayectoAtrapado = curva([
    [ejeFoliculo(0.14), 0.14, 0.99], [-0.15, 0.31, 1.149], [0.08, 0.57, 1.18],
    [0.25, 0.75, 1.182], [0.18, 0.89, 1.176], [0.03, 0.99, 1.173], [0.045, 1.13, 1.159],
  ]);
  const peloPrincipal = pelo(trayectoPelo, 0.031, materialVello, 32);
  const atrapado = pelo(trayectoAtrapado, 0.027, materialVello, 32).geometry;
  for (const atributo of ['position', 'normal']) {
    peloPrincipal.geometry.morphAttributes[atributo] = [atrapado.getAttribute(atributo)];
  }
  peloPrincipal.updateMorphTargets();
  atrapado.dispose();
  grupo.add(peloPrincipal);

  const bulbo = elipsoide(raizClara, [ejeFoliculo(0.14), 0.14, 0.986], [0.095, 0.100, 0.086], esferita);
  bulbo.rotation.z = -0.25;
  grupo.add(bulbo);

  const ladoGlandula = new Group();
  const alturaConducto = 0.87;
  const borde = 0.41;
  ladoGlandula.position.set(borde, alturaConducto, 1.20);
  const canal = curva([
    [-0.285, -0.036, -0.241], [-0.145, -0.029, -0.103], [0.065, 0.009, 0.043], [0.32, 0.029, 0.052],
  ]);
  const paredCanal = new Color(0xffce97);
  const lumenCanal = new Color(0xb68b5e);
  ladoGlandula.add(mallaParametrica(12, 16, (u, v) => {
    const centro = canal.getPoint(v);
    const angulo = u * Math.PI;
    const radio = 0.063 + 0.029 * Math.sin(Math.PI * v);
    return {
      x: centro.x,
      y: centro.y + radio * Math.cos(angulo),
      z: centro.z - radio * Math.sin(angulo),
      color: paredCanal.clone().lerp(lumenCanal, Math.sin(angulo) ** 0.52),
    };
  }, arcilla(0xffffff, { vertexColors: true, side: DoubleSide, sheen: 0.08 })));
  grupo.add(ladoGlandula);

  const lobulos = [
    [0.06, 0.07, 0.02, 0.18, 0.16, 0.14, 0.5],
    [0.24, 0.18, 0.03, 0.17, 0.20, 0.15, -0.25],
    [0.44, 0.12, 0.02, 0.21, 0.16, 0.14, 0.28],
    [0.24, -0.03, 0.06, 0.18, 0.16, 0.14, 0.3],
    [0.45, -0.09, 0.01, 0.17, 0.17, 0.13, -0.28],
    [0.09, -0.11, 0, 0.15, 0.14, 0.12, 0.28],
  ];
  const grupoGlandula = new Group();
  grupoGlandula.position.set(0.29, 0.04, 0);
  ladoGlandula.add(grupoGlandula);
  for (const [x, y, z, rx, ry, rz, rotacion] of lobulos) {
    const lobulo = elipsoide(glandula, [x + 0.17, y, z], [rx * 0.93, ry * 0.86, rz], esferita);
    lobulo.rotation.z = rotacion;
    lobulo.castShadow = true;
    grupoGlandula.add(lobulo);
  }

  function actualizarFoliculo(estado) {
    ladoGlandula.position.x = desplazarFoliculo(borde, alturaConducto, estado);
    peloPrincipal.morphTargetInfluences[0] = estado.cerrado;
    grupoGlandula.scale.setScalar(estado.glandula);
  }

  const pelos = [
    [-2.35, -0.31, 0.25, 0.10], [-1.68, fondoPiel - 0.036, 0.216, -0.086, 'frente'],
    [-0.72, -0.71, 0.25, 0.10], [0.96, -0.61, 0.183, 0.073],
    [1.60, 0.34, 0.23, 0.088], [3.105, -0.36, 0.207, -0.11, 'lado'],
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
    grupo.add(exterior, pared, elipsoide(raizClara, [xRaiz + dx * 0.58, y - profundidad + 0.055, zRaiz + dz * 0.58],
      [0.045, 0.057, 0.047], esferita));
    const trayecto = curva([
      [xRaiz + dx * 0.8, y - profundidad + 0.06, zRaiz + dz * 0.8],
      [centro[0] + dx * 1.48, centro[1], centro[2] + dz * 1.48],
      [x, y, z], [x + inclinacion * 0.14, y + largo * 0.37, z - 0.02],
      [x + inclinacion * 0.52, y + largo * 0.76, z - 0.066],
      [x + inclinacion, y + largo, z - 0.10],
    ]);
    const hebra = pelo(trayecto, 0.022, materialVello, 16);
    grupo.add(hebra);
    for (const t of [0.88, 0.80, 0.71, 0.64]) {
      anclajesPelo.push({ pieza: hebra, punto: (destino) => hebra.localToWorld(trayecto.getPoint(t, destino)) });
    }
  }

  const trayectoSebo = curva([
    [borde + 0.11, alturaConducto + 0.02, 1.202], [0.20, 0.86, 1.054],
    [ejeFoliculo(0.98) + 0.06, 0.98, 0.978],
    [ejeFoliculo(1.14) + 0.06, 1.14, 0.917],
    [ejeFoliculo(alturaPiel) + 0.06, alturaPiel + 0.03, centroPoroZ],
    [0.28, 1.46, centroPoroZ - 0.09], [0.28, 1.45, centroPoroZ - 0.17],
  ]);
  const materialSebo = arcilla(0xf9d475, {
    roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.14, sheen: 0,
  });
  const gota = elipsoide(materialSebo, trayectoSebo.getPoint(0).toArray(), [0.08, 0.107, 0.078]);
  grupo.add(gota);

  const centroToque = new Vector3(ejeFoliculo(0.68), 0.68, 1.06);
  const zonaToque = elipsoide(interior, centroToque.toArray(), [0.55, 0.77, 0.40], new SphereGeometry(1, 12, 8));

  const anclajes = {
    pelo: anclajesPelo,
    glandula: [2, 4, 1, 3, 0, 5].map((i) => {
      const pieza = grupoGlandula.children[i];
      return { pieza: grupoGlandula, punto: (destino) => pieza.getWorldPosition(destino) };
    }),
  };
  return { grupo, actualizarFoliculo, gota, materialSebo, trayectoSebo, zonaToque, anclajes };
}
