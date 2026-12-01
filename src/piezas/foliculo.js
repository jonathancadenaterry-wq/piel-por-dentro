import { Color, DoubleSide, Group, MathUtils, SphereGeometry, Vector3 } from 'three';
import { superficie } from './bloque.js';
import { alturaPiel, centroPoroZ, ejeFoliculo, ensancharFoliculo, fondoPiel } from './perfilFoliculo.js';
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
  const peloOscuro = arcilla(0x432a28, { roughness: 0.56, sheen: 0.18 });
  const raizClara = arcilla(0xe9c2a3);
  const glandula = arcilla(0xe6a85c, { roughness: 0.66, sheen: 0.10 });
  const interior = arcilla(0x9a6053);
  const vainaExterior = arcilla(0xb97e66);
  const vainaInterior = arcilla(0xefbc8d);

  const puntosPelo = [-0.56, -0.29, 0.09, 0.46, 0.76, 1.04]
    .map((y, i) => [ejeFoliculo(y), y, i === 0 ? 0.91 : 0.83]);
  puntosPelo.push(
    [ejeFoliculo(alturaPiel), alturaPiel, centroPoroZ],
    [0.25, 1.73, 0.76], [0.38, 2.04, 0.72], [0.57, 2.31, 0.67], [0.77, 2.47, 0.61],
  );
  const trayectoPelo = curva(puntosPelo);
  const peloPrincipal = pelo(trayectoPelo, 0.064, peloOscuro, 48);
  grupo.add(peloPrincipal);

  const xRaiz = ejeFoliculo(-0.48);
  const bulbo = elipsoide(raizClara, [xRaiz, -0.49, 0.84], [0.151, 0.155, 0.108]);
  bulbo.rotation.z = -0.25;
  grupo.add(bulbo);

  const ladoGlandula = new Group();
  const alturaConducto = 0.62;
  const borde = 0.79;
  ladoGlandula.position.set(borde, alturaConducto, 1.22);
  const canal = curva([
    [-0.37, -0.036, -0.24], [-0.17, -0.02, -0.112], [0.07, 0.036, 0.02], [0.35, 0.056, 0.03],
  ]);
  const paredCanal = new Color(0xffce97);
  const lumenCanal = new Color(0x9b5340);
  ladoGlandula.add(mallaParametrica(14, 22, (u, v) => {
    const centro = canal.getPoint(v);
    const angulo = u * Math.PI;
    const radio = 0.071 + 0.032 * Math.sin(Math.PI * v);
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
    const lobulo = elipsoide(glandula, [x, y, z], [rx, ry, rz]);
    lobulo.rotation.z = rotacion;
    lobulo.castShadow = true;
    grupoGlandula.add(lobulo);
  }

  function actualizarGlandula(estado) {
    ladoGlandula.position.x = borde + ensancharFoliculo(borde, alturaConducto) * estado.dilatacion;
    grupoGlandula.scale.setScalar(estado.glandula);
  }

  const pelos = [
    [-2.35, -0.31, 0.64, 0.26], [-1.68, fondoPiel - 0.065, 0.49, -0.19, 'frente'],
    [-0.72, -0.71, 0.74, 0.35], [0.75, -0.61, 0.45, 0.26],
    [1.58, 0.34, 0.58, 0.31], [3.105, -0.36, 0.69, -0.29, 'lado'],
  ];
  const anclajesPelo = [0.94, 0.86, 0.76, 0.68, 0.40, 0.26].map((t) => ({
    pieza: peloPrincipal,
    punto: (destino) => peloPrincipal.localToWorld(trayectoPelo.getPoint(t, destino)),
  }));
  for (const [x, z, largo, inclinacion, corte] of pelos) {
    const y = superficie(x, z);
    const poro = elipsoide(interior, [x, y, z], [0.060, 0.012, 0.047]);
    grupo.add(poro);
    // Los folículos próximos al corte dejan ver también la raíz y su vaina.
    const lado = corte === 'lado';
    const xRaiz = x - inclinacion * (lado ? 0.12 : 0.44);
    const zRaiz = z + (corte === 'frente' ? 0.063 : 0.077);
    const profundidad = 0.88;
    const centro = [(x + xRaiz) / 2, y - profundidad / 2, (z + zRaiz) / 2];
    const exterior = elipsoide(vainaExterior, centro, [0.111, 0.52, 0.102], esferita);
    const dx = lado ? 0.074 : 0;
    const dz = lado ? 0 : 0.071;
    const pared = elipsoide(vainaInterior, [centro[0] + dx, centro[1], centro[2] + dz],
      [lado ? 0.041 : 0.083, 0.456, lado ? 0.083 : 0.041], esferita);
    exterior.rotation.z = pared.rotation.z = (xRaiz - x) / profundidad;
    grupo.add(exterior, pared, elipsoide(raizClara, [xRaiz + dx * 0.58, y - profundidad + 0.055, zRaiz + dz * 0.58],
      [0.072, 0.11, 0.073], esferita));
    const trayecto = curva([
      [xRaiz + dx * 0.8, y - profundidad + 0.06, zRaiz + dz * 0.8],
      [centro[0] + dx * 1.48, centro[1], centro[2] + dz * 1.48],
      [x, y, z], [x + inclinacion * 0.14, y + largo * 0.37, z - 0.02],
      [x + inclinacion * 0.52, y + largo * 0.76, z - 0.066],
      [x + inclinacion, y + largo, z - 0.10],
    ]);
    const hebra = pelo(trayecto, 0.032, peloOscuro, 24);
    grupo.add(hebra);
    for (const t of [0.94, 0.86, 0.76, 0.66]) {
      anclajesPelo.push({ pieza: hebra, punto: (destino) => hebra.localToWorld(trayecto.getPoint(t, destino)) });
    }
  }

  const trayectoSebo = curva([
    [borde - 0.18, alturaConducto, 1.13], [0.34, 0.65, 1.07],
    [ejeFoliculo(0.78) + 0.07, 0.78, 0.94],
    [ejeFoliculo(1.09) + 0.06, 1.09, 0.87],
    [ejeFoliculo(alturaPiel) + 0.06, alturaPiel + 0.03, centroPoroZ],
    [0.30, 1.48, centroPoroZ - 0.09], [0.28, 1.46, centroPoroZ - 0.17],
  ]);
  const materialSebo = arcilla(0xffe69a, {
    roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.14, sheen: 0,
  });
  const gota = elipsoide(materialSebo, trayectoSebo.getPoint(0).toArray(), [0.08, 0.107, 0.078]);
  grupo.add(gota);

  const centroToque = new Vector3(ejeFoliculo(0.42), 0.42, 1.06);
  const zonaToque = elipsoide(interior, centroToque.toArray(), [0.96, 1.06, 0.41], new SphereGeometry(1, 12, 8));

  const anclajes = {
    pelo: anclajesPelo,
    glandula: [2, 4, 1, 3, 0, 5].map((i) => {
      const pieza = grupoGlandula.children[i];
      return { pieza: grupoGlandula, punto: (destino) => pieza.getWorldPosition(destino) };
    }),
  };
  return { grupo, actualizarGlandula, gota, materialSebo, trayectoSebo, zonaToque, anclajes };
}
