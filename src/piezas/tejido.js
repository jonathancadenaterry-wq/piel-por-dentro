import { Group, InstancedMesh, Object3D, SphereGeometry } from 'three';
import { crearAnatomiaDermis } from './anatomiaDermis.js';
import { arcilla, azar, curva, tubos } from './formas.js';
import { crearHipodermis } from './hipodermis.js';
import { fondoPiel } from './perfilFoliculo.js';

const entradaArteria = [[0.95, -0.49], [1.17, -0.35], [1.61, -0.40], [2.12, -0.26], [2.89, -0.13]];

const arterias = [
  [0.062, [[-2.95, -0.54], [-2.67, -0.60], [-2.34, -0.53], [-1.91, -0.49], [-1.60, -0.23], [-1.42, 0.02]]],
  [0.034, [[-1.91, -0.49], [-1.86, -0.18], [-1.94, 0.11], [-1.72, 0.47]]],
  [0.027, [[-1.94, 0.11], [-1.79, 0.14], [-1.55, 0.31]]],
  [0.068, entradaArteria],
  [0.039, [[1.61, -0.40], [1.73, -0.14], [1.62, 0.12], [1.78, 0.31]]],
  [0.032, [[2.12, -0.26], [2.31, 0.02], [2.32, 0.30], [2.48, 0.54]]],
  [0.025, [[2.32, 0.30], [2.49, 0.38], [2.68, 0.43]]],
  [0.042, [[0.49, -0.98, 0.12], [0.78, -0.90, 0.12], [1.02, -1.01, 0.13], [1.05, -1.40, 0.12]]],
  [0.027, [[0.78, -0.90, 0.12], [1.12, -0.85, 0.14], [1.37, -0.97, 0.15]]],
];

const venas = [
  [0.058, [[-2.91, -0.37], [-2.76, -0.17], [-2.69, 0.12], [-2.83, 0.30], [-2.88, 0.62]]],
  [0.030, [[-2.69, 0.12], [-2.52, 0.23], [-2.47, 0.38]]],
  [0.039, [[-1.49, -1.03, 0.14], [-1.14, -0.96, 0.14], [-1.20, -1.22, 0.15], [-1.07, -1.45, 0.11]]],
  [0.029, [[-1.14, -0.96, 0.14], [-0.90, -0.88, 0.13], [-0.60, -0.97, 0.14]]],
  [0.064, [[0.98, -0.58], [1.34, -0.53], [1.69, -0.60], [2.01, -0.53], [2.27, -0.40]]],
  [0.034, [[1.34, -0.53], [1.41, -0.28], [1.31, -0.06], [1.49, 0.16]]],
  [0.028, [[2.01, -0.53], [1.94, -0.75, 0.088], [1.85, -0.91, 0.14], [1.66, -1.01, 0.13]]],
];

function crearVasos(grupo, caminos, color) {
  const tramos = caminos.map(([radio, puntos]) => ({
    radio,
    trayecto: curva(puntos.map(([x, y, z], i) =>
      [x, y, fondoPiel + (z ?? (0.031 + Math.sin(i * 1.4) * 0.016))])),
  }));
  const vasos = tubos(tramos, arcilla(color, { roughness: 0.57 }));
  grupo.add(vasos);
  const anclar = (trayecto, t) => ({
    pieza: vasos,
    punto: (destino) => vasos.localToWorld(trayecto.getPoint(t, destino)),
  });
  return {
    anclaje: (tramo, t) => anclar(tramos[tramo].trayecto, t),
    anclajes: tramos.flatMap(({ trayecto }) => [0.55, 0.76, 0.32].map((t) => anclar(trayecto, t))),
  };
}

export function crearTejido() {
  const tejido = new Group();
  const hipodermis = crearHipodermis();
  const anatomia = crearAnatomiaDermis();
  tejido.add(hipodermis.grupo, anatomia.grupo);

  const vasosRojos = crearVasos(tejido, arterias, 0xa94b50);
  const vasosAzules = crearVasos(tejido, venas, 0x52788e);
  const aleatorio = azar(402);
  const muestra = new Object3D();
  const gotitas = new InstancedMesh(new SphereGeometry(1, 10, 8), arcilla(0xe1b780), 13);
  for (let i = 0; i < gotitas.count; i++) {
    const y = -0.08 + aleatorio() * 0.87;
    const lado = i % 2 ? 1 : -1;
    const x = lado * (1.48 + aleatorio() * 1.35);
    const radio = 0.025 + aleatorio() * 0.027;
    muestra.position.set(x, y, fondoPiel - 0.005);
    muestra.rotation.z = aleatorio() * 1.8;
    muestra.scale.set(radio, radio * 1.26, radio * 0.61);
    muestra.updateMatrix();
    gotitas.setMatrixAt(i, muestra.matrix);
  }
  tejido.add(gotitas);

  const recorridoGlobulos = curva(entradaArteria.map(([x, y], i) =>
    [x, y, 1.26 + Math.sin(i * 1.4) * 0.016]).reverse());
  return {
    tejido,
    recorridoGlobulos,
    actualizarMusculo: anatomia.actualizarMusculo,
    anclajes: {
      ...anatomia.anclajes,
      hipodermis: hipodermis.anclajes,
      // Se prioriza una rama periférica para dejar libre la zona del folículo.
      vasos: [
        vasosRojos.anclaje(7, 0.84), vasosRojos.anclaje(3, 0.94), vasosAzules.anclaje(0, 0.81),
        ...vasosAzules.anclajes, ...vasosRojos.anclajes,
      ],
    },
  };
}
