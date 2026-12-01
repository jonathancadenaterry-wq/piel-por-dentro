import { Color, Group, InstancedMesh, Object3D, SphereGeometry, Vector3 } from 'three';
import { arcilla, azar, curva, elipsoide, tubo } from './formas.js';
import { superficie } from './bloque.js';
import { ejeFoliculo } from './perfilFoliculo.js';

const preferenciaGrasa = new Vector3(-2.8, -1.27, 1.13);

export function crearTejido() {
  const tejido = new Group();
  const aleatorio = azar(303);
  const esfera = new SphereGeometry(1, 16, 12);
  const muestra = new Object3D();

  // Los lóbulos se encajan en el tejido y continúan por los lados.
  const lobulos = [];
  for (let fila = 0; fila < 2; fila++) {
    const y = -1.28 + fila * 0.38;
    for (const z of [-1.13, 1.13]) {
      const cantidad = fila ? 12 : 10;
      for (let i = 0; i < cantidad; i++) {
        const x = (i + 0.5) * 5.94 / cantidad - 2.97;
        lobulos.push([x, y, z, fila ? 0.31 : 0.36, 0.23, 0.22]);
      }
    }
    for (const x of [-3.12, 3.12]) {
      for (let i = 0; i < 4; i++) {
        lobulos.push([x, y, (i - 1.5) * 0.54, 0.19, 0.22, 0.33]);
      }
    }
  }
  const grasa = new InstancedMesh(esfera, arcilla(0xffffff), lobulos.length);
  lobulos.forEach(([x, y, z, rx, ry, rz], i) => {
    const debajoDelFoliculo = y > -1 && z > 0 && Math.abs(x - ejeFoliculo(-0.60)) < 0.36;
    muestra.position.set(x, y + (aleatorio() - 0.5) * 0.12 - (debajoDelFoliculo ? 0.082 : 0), z);
    muestra.rotation.set(0, (aleatorio() - 0.5) * 0.23, (aleatorio() - 0.5) * 0.65);
    muestra.scale.set(rx * (0.84 + aleatorio() * 0.28), ry * (0.86 + aleatorio() * 0.34), rz);
    muestra.updateMatrix();
    grasa.setMatrixAt(i, muestra.matrix);
    grasa.setColorAt(i, new Color().setHSL(0.096 + aleatorio() * 0.033, 0.83, 0.57 + aleatorio() * 0.12));
  });
  grasa.receiveShadow = true;
  tejido.add(grasa);
  const puntosGrasa = lobulos.map((_, i) => {
    grasa.getMatrixAt(i, muestra.matrix);
    return new Vector3().setFromMatrixPosition(muestra.matrix);
  }).sort((a, b) => a.distanceToSquared(preferenciaGrasa) - b.distanceToSquared(preferenciaGrasa));

  const arteria = arcilla(0xd25267, { roughness: 0.56 });
  const vena = arcilla(0x5c86b5, { roughness: 0.56 });
  const entradaArteria = [[0.95, -0.49], [1.17, -0.35], [1.61, -0.40], [2.15, -0.21], [2.89, -0.26]];
  const vasos = [
    { material: vena, puntos: [[-2.9, -0.43], [-2.48, -0.25], [-1.89, -0.39], [-1.63, -0.35], [-1.46, -0.48]], ramas: [
      [[-2.48, -0.25], [-2.15, -0.07], [-2.08, 0.25], [-1.84, 0.39]],
      [[-1.63, -0.35], [-1.53, -0.10], [-1.43, 0.13]],
    ] },
    { material: arteria, puntos: [[-2.94, -0.12], [-2.54, 0.08], [-2.02, 0.03], [-1.61, 0.15], [-1.38, 0.53]], ramas: [
      [[-2.54, 0.08], [-2.46, 0.38], [-2.56, 0.65]],
      [[-2.02, 0.03], [-1.89, -0.15], [-1.55, -0.20]],
    ] },
    { material: arteria, puntos: entradaArteria, ramas: [
      [[1.61, -0.40], [1.87, -0.04], [1.74, 0.23], [1.84, 0.55]],
      [[2.15, -0.21], [2.43, 0.06], [2.42, 0.34]],
    ] },
    { material: vena, puntos: [[0.96, -0.57], [1.27, -0.49], [1.93, -0.53], [2.52, -0.45], [2.93, -0.41]], ramas: [
      [[1.27, -0.49], [1.42, -0.24], [1.30, -0.02], [1.44, 0.28]],
      [[2.52, -0.45], [2.70, -0.21], [2.72, 0.11], [2.85, 0.24]],
    ] },
  ];

  const redVascular = new Group();
  tejido.add(redVascular);
  const trayectosVasos = [];
  function vaso(puntos, radio, material) {
    const trayecto = curva(puntos.map(([x, y], i) => [x, y, 1.193 + Math.sin(i * 1.4) * 0.016]));
    if (puntos === entradaArteria) trayectosVasos.unshift(trayecto);
    else trayectosVasos.push(trayecto);
    redVascular.add(tubo(trayecto, radio, material, 22, 8));
    const extremo = trayecto.getPoint(1);
    redVascular.add(elipsoide(material, extremo.toArray(), [radio, radio, radio], esfera));
  }

  for (const { material, puntos, ramas } of vasos) {
    vaso(puntos, 0.072, material);
    for (const rama of ramas) vaso(rama, 0.038, material);
  }

  const gotitas = new InstancedMesh(esfera, arcilla(0xf7c177), 23);
  for (let i = 0; i < gotitas.count; i++) {
    const y = -0.12 + aleatorio() * 0.89;
    const zona = i % 2 ? 1 : -1;
    muestra.position.set(ejeFoliculo(y) + zona * (1.16 + aleatorio() * 1.30), y, 1.184);
    const radio = 0.030 + aleatorio() * 0.042;
    muestra.rotation.set(0, 0, aleatorio() * 1.8);
    muestra.scale.set(radio, radio * 1.26, radio * 0.61);
    muestra.updateMatrix();
    gotitas.setMatrixAt(i, muestra.matrix);
  }
  tejido.add(gotitas);

  const poros = new InstancedMesh(esfera, arcilla(0xdc947c, { roughness: 0.7 }), 116);
  for (let i = 0; i < poros.count; i++) {
    const x = (aleatorio() - 0.5) * 5.8;
    const z = -1.03 + aleatorio() * 1.86;
    const radio = 0.010 + aleatorio() * 0.017;
    muestra.position.copy(new Vector3(x, superficie(x, z) - 0.002, z));
    muestra.rotation.set(0, aleatorio() * Math.PI, 0);
    muestra.scale.set(radio, 0.007, radio * 0.75);
    muestra.updateMatrix();
    poros.setMatrixAt(i, muestra.matrix);
  }
  tejido.add(poros);

  const recorridoGlobulos = curva(entradaArteria.map(([x, y], i) =>
    [x, y, 1.26 + Math.sin(i * 1.4) * 0.016]).reverse());
  const anclajes = {
    hipodermis: puntosGrasa.map((punto) => ({
      pieza: grasa,
      punto: (destino) => grasa.localToWorld(destino.copy(punto)),
    })),
    vasos: trayectosVasos.flatMap((trayecto) => [0.70, 0.45, 0.25].map((t) => ({
      pieza: redVascular,
      punto: (destino) => redVascular.localToWorld(trayecto.getPoint(t, destino)),
    }))),
  };
  return { tejido, recorridoGlobulos, anclajes };
}
