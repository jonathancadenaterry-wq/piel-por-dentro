import { CapsuleGeometry, Color, DynamicDrawUsage, Group, InstancedMesh, MathUtils, Object3D, SphereGeometry, Vector3 } from 'three';
import { superficie } from './bloque.js';
import {
  alturaGrieta, alturaPiel, centroPoroZ, desplazarFoliculo, ejeFoliculo, perfilFoliculo,
} from './perfilFoliculo.js';
import { arcilla, azar, curva, elipsoide, mallaParametrica } from './formas.js';

const xPoro = ejeFoliculo(alturaPiel);
const puntoMedio = new Vector3();

function seccionTapon(xLocal, yLocal, estado, destino) {
  const inferior = 0.76 - 0.645 * estado.cerrado;
  const superior = 1.345 - 0.55 * estado.inflamacion;
  const y = MathUtils.lerp(inferior, superior, (yLocal + 1) / 2);
  const ancho = perfilFoliculo(y).radio * (0.82 + 0.12 * estado.cerrado);
  const x = ejeFoliculo(y) + xLocal * ancho;
  const redondo = Math.min(1, Math.hypot(xLocal, yLocal));
  const z = 1.135 + (1 - redondo ** 2) * 0.028
    - MathUtils.smoothstep(y, 1.21, 1.36) * 0.099
    - (1 - MathUtils.smoothstep(y, 0.10, 0.34)) * 0.043;
  return destino.set(desplazarFoliculo(x, y, estado), y, z);
}

function crearTapon() {
  const claro = new Color(0xffe8b7);
  const oscuro = new Color(0xcf9f6e);
  const interior = { dilatacion: 0, cerrado: 0, inflamacion: 0 };
  const pieza = mallaParametrica(36, 32, (u, v) => {
    const a = u * Math.PI * 2;
    const ondulacion = 1 + 0.019 * Math.sin(a * 5 + v * 4) + 0.022 * Math.sin(v * 8 - a * 3);
    const x = v * Math.cos(a) * ondulacion;
    const y = v * Math.sin(a) * ondulacion * (0.94 + 0.06 * v);
    const punto = seccionTapon(x, y, interior, new Vector3());
    const surco = (0.5 + 0.5 * Math.cos(v * Math.PI * 12 + 0.26 * Math.cos(a * 4) * v)) ** 4;
    punto.z -= 0.018 * surco * v;
    punto.color = claro.clone().lerp(oscuro, 0.56 * surco + 0.24 * v ** 3);
    punto.textura = [x, y];
    return punto;
  }, arcilla(0xffffff, { vertexColors: true, roughness: 0.57, sheen: 0.06 }), true);
  pieza.frustumCulled = false;
  pieza.geometry.attributes.position.setUsage(DynamicDrawUsage);

  function ajustar(estado) {
    pieza.visible = estado.tapon > 0.002;
    if (!pieza.visible) return;
    const { position, uv } = pieza.geometry.attributes;
    const { tapon } = estado;
    for (let i = 0; i < position.count; i++) {
      const x = uv.getX(i);
      const y = uv.getY(i);
      seccionTapon(x * (0.78 + 0.22 * tapon), y * tapon, estado, puntoMedio);
      const a = Math.atan2(y, x);
      const r = Math.min(1, Math.hypot(x, y));
      const surco = (0.5 + 0.5 * Math.cos(r * Math.PI * 12 + 0.26 * Math.cos(a * 4) * r)) ** 4;
      puntoMedio.z -= 0.019 * surco * r + (1 - tapon) * 0.29;
      position.setXYZ(i, puntoMedio.x, puntoMedio.y, puntoMedio.z);
    }
    position.needsUpdate = true;
    pieza.geometry.computeVertexNormals();
    pieza.geometry.computeBoundingBox();
    pieza.geometry.computeBoundingSphere();
  }
  return { pieza, ajustar };
}

function geometriaGlobulo() {
  const globulo = new SphereGeometry(1, 12, 8);
  const posiciones = globulo.getAttribute('position');
  for (let i = 0; i < posiciones.count; i++) {
    const x = posiciones.getX(i);
    const y = posiciones.getY(i);
    const z = posiciones.getZ(i);
    const relieve = 1 + 0.17 * Math.sin(8 * x + 2 * y) * Math.cos(8 * y) * Math.sin(7 * z + 1);
    posiciones.setXYZ(i, x * relieve, y * relieve, z * relieve);
  }
  globulo.computeVertexNormals();
  return globulo;
}

export function crearContenidoFoliculo(materialSebo, arteria) {
  const grupo = new Group();
  const aleatorio = azar(159);
  const esfera = new SphereGeometry(1, 12, 8);
  const muestra = new Object3D();
  const punto = new Vector3();

  const tapon = crearTapon();
  const columnasSebo = 18;
  const sebo = mallaParametrica(columnasSebo, 22, (u, v) => {
    const a = u * Math.PI * 2;
    const y = MathUtils.lerp(0.24, 1.37, v);
    const radio = perfilFoliculo(y).radio * Math.sin(Math.PI * v) ** 0.48;
    const onda = 1 + 0.12 * Math.sin(24 * v + a * 3);
    return {
      x: ejeFoliculo(y) + radio * 0.72 * Math.sin(a) * onda,
      y: y - 0.85,
      z: 0.139 * Math.sin(Math.PI * v) ** 0.72 * Math.cos(a) * onda,
    };
  }, materialSebo);
  sebo.position.set(0, 0.85, 1.017);
  const gota = elipsoide(materialSebo, [
    xPoro, superficie(xPoro, centroPoroZ) - 0.039, centroPoroZ,
  ], [1, 1, 1], esfera);
  const cuello = elipsoide(arcilla(0xf6d89e), [xPoro, 1.254, 1.065], [1, 1, 1], esfera);

  const materialPus = arcilla(0xfcca46, { roughness: 0.28, clearcoat: 0.84, clearcoatRoughness: 0.20 });
  const columnasPus = 30;
  const pus = mallaParametrica(columnasPus, 18, (u, v) => {
    const a = u * Math.PI * 2;
    const onda = 1 + 0.058 * v * Math.cos(a * 4 + 0.24) + 0.044 * v * Math.sin(a * 7);
    const dy = 0.365 * v * Math.sin(a) * onda;
    const y = 1.112 + dy;
    return {
      x: ejeFoliculo(y) + 0.53 * (1 - 0.71 * MathUtils.smoothstep(y, 1.22, 1.43)) * v * Math.cos(a) * onda,
      y: dy,
      z: 0.071 * (1 - v ** 2) - 0.139 * MathUtils.smoothstep(y, 1.31, 1.48),
    };
  }, materialPus, true);
  pus.position.set(0, 1.112, 1.170);

  const materialFisura = arcilla(0x663331, { roughness: 0.77, sheen: 0 });
  const origenFisura = new Vector3(-0.92, alturaGrieta, 1.22);
  const fisuras = [
    [[-0.71, 0.63, 1.222], [-0.805, 0.59, 1.263], [-0.899, 0.576, 1.285],
      [-0.978, 0.496, 1.272], [-1.12, 0.481, 1.258]],
    [[-0.899, 0.576, 1.285], [-0.977, 0.666, 1.287], [-1.087, 0.628, 1.271]],
  ].map((puntos) => {
    const trayecto = curva(puntos);
    const pieza = mallaParametrica(1, 18, (u, v) => {
      const centro = trayecto.getPoint(v).sub(origenFisura);
      centro.y += (u - 0.5) * 0.102 * Math.sin(Math.PI * v) ** 0.60;
      return centro;
    }, materialFisura);
    pieza.position.copy(origenFisura);
    return pieza;
  });
  const mezcla = arcilla(0xf4dbac, { roughness: 0.60, sheen: 0.04 });
  const fuga = [
    [-0.68, alturaGrieta + 0.048, 1.187, 0.175, 0.059, 0.069, -0.29],
    [-0.88, alturaGrieta + 0.002, 1.246, 0.12, 0.048, 0.054, -0.40],
    [-1.02, alturaGrieta - 0.049, 1.262, 0.089, 0.051, 0.043, -0.37],
    [-1.135, alturaGrieta - 0.107, 1.245, 0.044, 0.035, 0.034, -0.9],
  ].map(([x, y, z, rx, ry, rz, giro]) => {
    const pieza = elipsoide(mezcla, [x, y, z], [1, 1, 1], esfera);
    pieza.rotation.z = giro;
    return { pieza, rx, ry, rz };
  });

  const posicionesEscamas = Array.from({ length: 19 }, (_, i) => {
    const fila = Math.floor(i / 4);
    const y = 1.28 - fila * 0.123 + (aleatorio() - 0.5) * 0.073;
    return {
      x: ejeFoliculo(y) + perfilFoliculo(y).radio * [-0.79, -0.58, 0.59, 0.82][i % 4],
      y,
      z: 1.157 + (i % 4 === 0 || i % 4 === 3 ? 0.029 : 0.003) + aleatorio() * 0.025,
      radio: 0.059 + aleatorio() * 0.025,
      giro: (aleatorio() - 0.5) * 2.4,
    };
  });
  const escamas = new InstancedMesh(esfera, arcilla(0xfff6de), posicionesEscamas.length);
  const nucleos = new InstancedMesh(esfera, arcilla(0xc78151), posicionesEscamas.length);

  const posicionesBacterias = Array.from({ length: 62 }, (_, i) => {
    const angulo = i * Math.PI * (3 - Math.sqrt(5));
    const radio = Math.sqrt((i + 0.5) / 62) * 0.80;
    return {
      x: Math.cos(angulo) * radio,
      y: Math.sin(angulo) * radio,
      giro: aleatorio() * Math.PI,
    };
  });
  const bacterias = new InstancedMesh(
    new CapsuleGeometry(0.0168, 0.039, 2, 6),
    arcilla(0x70378e, { roughness: 0.62, sheen: 0.05 }),
    posicionesBacterias.length,
  );
  const defensas = [
    [0.66, 0.033, 0.056], [0.76, -0.082, 0.051], [0.83, 0.049, 0.057], [0.91, 0.111, 0.045],
    [1.08, -0.095, 0.057], [1.19, 0.029, 0.048], [1.23, -0.078, 0.059], [1.39, 0.101, 0.054],
    [1.48, -0.046, 0.048], [1.59, 0.014, 0.056], [1.73, 0.083, 0.047],
  ];
  const salidaArteria = curva([
    arteria.getPoint(1).toArray(), [-1.31, 0.30, 1.32], [-1.20, 0.35, 1.321],
    [-1.11, 0.45, 1.312], [-0.98, 0.56, 1.288],
  ]);
  const materialGlobulo = arcilla(0xfffbec, { roughness: 0.52 });
  const geometriaDefensa = geometriaGlobulo();
  const globulos = new InstancedMesh(geometriaDefensa, materialGlobulo, defensas.length);
  const globulosPus = new InstancedMesh(geometriaDefensa, materialGlobulo, 22);
  const ubicacionesPus = Array.from({ length: globulosPus.count }, (_, i) => {
    const angulo = i * Math.PI * (3 - Math.sqrt(5));
    const radio = Math.sqrt((i + 0.5) / globulosPus.count) * 0.89;
    const dy = radio * Math.sin(angulo) * 0.295;
    const y = 1.112 + dy;
    return [ejeFoliculo(y) + radio * Math.cos(angulo) * 0.48 * (1 - 0.70 * MathUtils.smoothstep(y, 1.22, 1.42)),
      dy, 0.066 * (1 - radio ** 2) - 0.10 * MathUtils.smoothstep(y, 1.31, 1.47),
      0.024 + aleatorio() * 0.019];
  });

  for (const instancias of [escamas, nucleos, bacterias, globulos, globulosPus]) instancias.frustumCulled = false;
  grupo.add(sebo, tapon.pieza, cuello, gota, pus, escamas, nucleos, bacterias, globulos, globulosPus, ...fisuras);
  for (const { pieza } of fuga) grupo.add(pieza);

  function actualizarContenido(estado) {
    const volumen = estado.sebo;
    sebo.visible = volumen > 0.002;
    sebo.scale.set(volumen ** 0.42, volumen ** 0.54, volumen);
    gota.visible = volumen > 0.002;
    gota.scale.set(0.051, 0.048, 0.049).multiplyScalar(volumen);

    tapon.ajustar(estado);
    const taponEnPoro = estado.tapon * (1 - estado.cerrado);
    cuello.visible = taponEnPoro > 0.002;
    cuello.scale.set(0.141, 0.109, 0.128).multiplyScalar(taponEnPoro);

    const bolsa = estado.inflamacion;
    pus.visible = globulosPus.visible = bolsa > 0.002;
    pus.scale.set(bolsa, bolsa, 0.76 + 0.24 * bolsa);
    pus.position.y = 0.92 + 0.192 * bolsa;
    pus.position.z = 1.170 - 0.22 * (1 - bolsa);
    if (globulosPus.visible) {
      ubicacionesPus.forEach(([x, y, z, radio], i) => {
        muestra.position.set(x * bolsa, pus.position.y + y * bolsa, pus.position.z + z);
        muestra.rotation.set(i * 0.74, i * 1.18, i);
        muestra.scale.setScalar(radio * bolsa);
        muestra.updateMatrix();
        globulosPus.setMatrixAt(i, muestra.matrix);
      });
      globulosPus.instanceMatrix.needsUpdate = true;
    }

    for (const pieza of fisuras) {
      pieza.visible = estado.inflamacion > 0.005;
      pieza.scale.setScalar(estado.inflamacion);
    }
    for (const { pieza, rx, ry, rz } of fuga) {
      pieza.visible = estado.inflamacion > 0.002;
      pieza.scale.set(rx, ry, rz).multiplyScalar(estado.inflamacion);
    }

    escamas.visible = nucleos.visible = estado.escamas > 0.002;
    if (escamas.visible) {
      posicionesEscamas.forEach(({ x, y, z, radio, giro }, i) => {
        const escala = radio * estado.escamas ** 0.5;
        muestra.position.set(desplazarFoliculo(x, y, estado), MathUtils.lerp(1.16, y, estado.escamas), z);
        muestra.rotation.set(0.21, i % 2 ? 0.28 : -0.28, giro);
        muestra.scale.set(escala, escala * 0.66, escala * 0.25);
        muestra.updateMatrix();
        escamas.setMatrixAt(i, muestra.matrix);
        muestra.position.z += escala * 0.22;
        muestra.scale.multiplyScalar(0.42);
        muestra.updateMatrix();
        nucleos.setMatrixAt(i, muestra.matrix);
      });
      escamas.instanceMatrix.needsUpdate = nucleos.instanceMatrix.needsUpdate = true;
    }

    globulos.visible = estado.globulos > 0.002;
    if (globulos.visible) {
      defensas.forEach(([avance, separacion, radio], i) => {
        const recorrido = avance * estado.globulos;
        if (recorrido <= 1) arteria.getPointAt(recorrido, punto);
        else salidaArteria.getPointAt(recorrido - 1, punto);
        const separado = separacion * MathUtils.smoothstep(recorrido, 0.50, 0.87);
        muestra.position.set(punto.x + separado * 0.51, punto.y - separado, punto.z + Math.abs(separado) * 0.22);
        muestra.rotation.set(i * 0.73, i * 1.2, i);
        muestra.scale.setScalar(radio * estado.globulos);
        muestra.updateMatrix();
        globulos.setMatrixAt(i, muestra.matrix);
      });
      globulos.instanceMatrix.needsUpdate = true;
    }
  }

  function animarBacterias(estado, ahora) {
    const cantidad = estado.bacterias;
    bacterias.visible = cantidad > 0.002;
    if (!bacterias.visible) return;
    const visibles = cantidad * posicionesBacterias.length;
    bacterias.count = Math.ceil(visibles);
    for (let i = 0; i < bacterias.count; i++) {
      const { x, y, giro } = posicionesBacterias[i];
      const fase = ahora * 0.0028 + i * 2.1;
      seccionTapon(x, y, estado, muestra.position);
      muestra.position.x += Math.sin(fase) * 0.009;
      muestra.position.y += Math.cos(fase) * 0.009;
      muestra.position.z += 0.017;
      muestra.rotation.set(0.21, 0.26 * Math.sin(fase * 0.72), giro + 0.28 * Math.sin(fase));
      muestra.scale.setScalar(Math.min(visibles - i, 1));
      muestra.updateMatrix();
      bacterias.setMatrixAt(i, muestra.matrix);
    }
    bacterias.instanceMatrix.needsUpdate = true;
  }

  function anclar(pieza, x, y, z) {
    return { pieza, punto: (destino) => pieza.localToWorld(destino.set(x, y, z)) };
  }

  const anclajes = {
    sebo: [9, 8, 7, 10, 6, 11].flatMap((fila) => [0, 1, 17, 2, 16, 3, 15].map((columna) => ({
      pieza: sebo, punto: (destino) => sebo.localToWorld(destino.fromBufferAttribute(
        sebo.geometry.attributes.position, fila * (columnasSebo + 1) + columna,
      )),
    }))),
    escamas: [3, 0, 5, 4, 7, 8, 11, 12, 15, 16, 18].map((i) => ({
      pieza: escamas, punto: (destino) => {
        escamas.getMatrixAt(i, muestra.matrix);
        return escamas.localToWorld(destino.set(-0.51, 0.24, 0.63).applyMatrix4(muestra.matrix));
      },
    })),
    bacterias: [0, 3, 6, 12, 20, 31, 44].map((i) => ({
      pieza: bacterias, punto: (destino) => {
        bacterias.getMatrixAt(i, muestra.matrix);
        return bacterias.localToWorld(destino.set(0, 0, 0).applyMatrix4(muestra.matrix));
      },
    })),
    ruptura: fisuras.flatMap((pieza) => [0.37, 0.5, 0.64, 0.78, 0.25, 0.89].map((v) => ({
      pieza, punto: (destino) => pieza.localToWorld(destino.fromBufferAttribute(
        pieza.geometry.attributes.position, Math.round(v * 18) * 2 + 1,
      )),
    }))).concat(fuga.slice(1).map(({ pieza }) => anclar(pieza, 0, 0.18, 0.6))),
    pus: [11, 7, 14].flatMap((fila) => [2, 7, 13, 18, 23, 27].map((columna) => ({
      pieza: pus, punto: (destino) => pus.localToWorld(destino.fromBufferAttribute(
        pus.geometry.attributes.position, fila * (columnasPus + 1) + columna,
      )),
    }))),
  };
  return { grupo, actualizarContenido, animarBacterias, anclajes };
}
