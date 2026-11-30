import { Group, MathUtils, SphereGeometry, Vector3 } from 'three';
import { alturaPiel, ejeFoliculo, superficie } from './bloque.js';
import { arcilla, curva, elipsoide, mallaParametrica, tubo } from './formas.js';

function pelo(trayecto, radio, material, segmentos) {
  const marcos = trayecto.computeFrenetFrames(segmentos);
  const centros = trayecto.getSpacedPoints(segmentos);
  const punto = new Vector3();
  const pieza = mallaParametrica(10, segmentos, (u, v) => {
    const i = Math.round(v * segmentos);
    const angulo = u * Math.PI * 2;
    const grosor = radio * (1 - 0.96 * MathUtils.smoothstep(v, 0.61, 1));
    return punto.copy(centros[i])
      .addScaledVector(marcos.normals[i], Math.cos(angulo) * grosor)
      .addScaledVector(marcos.binormals[i], Math.sin(angulo) * grosor);
  }, material);
  pieza.castShadow = true;
  return pieza;
}

export function crearFoliculo() {
  const grupo = new Group();
  const peloOscuro = arcilla(0x432a28, { roughness: 0.56, sheen: 0.18 });
  const raizClara = arcilla(0xffd1aa);
  const glandula = arcilla(0xffc486);
  const conducto = arcilla(0xed9c6e);
  const interior = arcilla(0xa54d62);

  const puntosPelo = [-0.42, -0.18, 0.11, 0.40, 0.73, 1.05, 1.34]
    .map((y) => [ejeFoliculo(y), y, 0.88]);
  puntosPelo.push([0.45, 1.71, 0.87], [0.53, 2.04, 0.84], [0.68, 2.31, 0.79], [0.88, 2.47, 0.74]);
  grupo.add(pelo(curva(puntosPelo), 0.056, peloOscuro, 48));

  const xRaiz = ejeFoliculo(-0.41);
  const bulbo = elipsoide(raizClara, [xRaiz, -0.39, 0.88], [0.134, 0.17, 0.102]);
  bulbo.rotation.z = -0.4;
  grupo.add(bulbo);

  grupo.add(tubo(curva([
    [ejeFoliculo(0.61) + 0.07, 0.61, 0.94],
    [0.25, 0.65, 1.03], [0.44, 0.58, 1.18], [0.61, 0.65, 1.22],
  ]), 0.086, conducto, 20, 10));

  const lobulos = [
    [0.45, 0.70, 1.18, 0.18, 0.16, 0.14, 0.5],
    [0.60, 0.78, 1.22, 0.17, 0.20, 0.15, -0.25],
    [0.77, 0.73, 1.22, 0.21, 0.16, 0.14, 0.28],
    [0.60, 0.58, 1.25, 0.18, 0.16, 0.14, 0.3],
    [0.78, 0.52, 1.21, 0.17, 0.17, 0.13, -0.28],
    [0.46, 0.51, 1.19, 0.15, 0.14, 0.12, 0.28],
  ];
  const grupoGlandula = new Group();
  grupoGlandula.position.set(0.30, 0.65, 1.16);
  grupo.add(grupoGlandula);
  for (const [x, y, z, rx, ry, rz, rotacion] of lobulos) {
    const lobulo = elipsoide(glandula, [x - 0.30, y - 0.65, z - 1.16], [rx, ry, rz]);
    lobulo.rotation.z = rotacion;
    lobulo.castShadow = true;
    grupoGlandula.add(lobulo);
  }

  const pelos = [
    [-2.35, -0.31, 0.64, 0.26], [-1.56, 0.38, 0.49, -0.25],
    [-0.72, -0.71, 0.74, 0.35], [0.75, -0.61, 0.45, 0.26],
    [1.58, 0.34, 0.58, 0.31], [2.41, -0.42, 0.69, -0.29],
  ];
  for (const [x, z, largo, inclinacion] of pelos) {
    const y = superficie(x, z);
    const poro = elipsoide(interior, [x, y, z], [0.060, 0.012, 0.047]);
    grupo.add(poro);
    grupo.add(pelo(curva([
      [x, y, z], [x + inclinacion * 0.14, y + largo * 0.37, z - 0.02],
      [x + inclinacion * 0.52, y + largo * 0.76, z - 0.066],
      [x + inclinacion, y + largo, z - 0.10],
    ]), 0.032, peloOscuro, 18));
  }

  const trayectoSebo = curva([
    [0.25, 0.65, 1.095], [ejeFoliculo(0.64) + 0.06, 0.64, 0.99],
    [ejeFoliculo(0.86) + 0.045, 0.86, 0.96],
    [ejeFoliculo(1.12) + 0.045, 1.12, 0.96],
    [ejeFoliculo(alturaPiel) + 0.048, alturaPiel + 0.03, 0.96],
    [0.46, 1.49, 0.89], [0.43, 1.47, 0.76],
  ]);
  const materialSebo = arcilla(0xffe69a, {
    roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.14, sheen: 0,
  });
  const gota = elipsoide(materialSebo, trayectoSebo.getPoint(0).toArray(), [0.08, 0.107, 0.078]);
  grupo.add(gota);

  const centroToque = new Vector3(ejeFoliculo(0.59), 0.59, 1.16);
  const zonaToque = elipsoide(interior, centroToque.toArray(), [0.51, 0.86, 0.25], new SphereGeometry(1, 12, 8));

  return { grupo, grupoGlandula, gota, materialSebo, trayectoSebo, zonaToque };
}
