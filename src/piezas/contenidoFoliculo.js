import { CapsuleGeometry, Color, DynamicDrawUsage, Group, InstancedMesh, MathUtils, Object3D, SphereGeometry, Vector3 } from 'three';
import { superficie } from './bloque.js';
import {
  alturaGrieta, alturaPiel, centroPoroZ, desplazarFoliculo, ejeFoliculo, perfilFoliculo,
} from './perfilFoliculo.js';
import { arcilla, azar, curva, elipsoide, mallaParametrica } from './formas.js';

const xPoro = ejeFoliculo(alturaPiel);
const puntoMedio = new Vector3();

function seccionTapon(xLocal, yLocal, estado, destino) {
  const inferior = 0.53 - 0.17 * estado.abierto - 0.425 * estado.cerrado;
  const superior = 1.345 - 0.055 * estado.pus;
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
  const interior = { dilatacion: 0, abierto: 0, cerrado: 0, pus: 0 };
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
  const sebo = mallaParametrica(18, 22, (u, v) => {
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
  sebo.position.set(0, 0.85, 0.986);
  const gotas = [
    [xPoro + 0.01, centroPoroZ - 0.016, 0.105, 0.046, 0.076],
    [xPoro + 0.136, centroPoroZ - 0.114, 0.085, 0.032, 0.054],
    [xPoro + 0.211, centroPoroZ - 0.174, 0.044, 0.020, 0.031],
  ].map(([x, z, rx, ry, rz], i) => ({
    pieza: elipsoide(materialSebo, [x, superficie(x, z) + (i ? -0.007 : -0.008), z], [1, 1, 1], esfera),
    rx, ry, rz,
  }));
  const punta = elipsoide(arcilla(0x463127, { roughness: 0.64 }), [
    xPoro, superficie(xPoro, centroPoroZ) - 0.050, centroPoroZ,
  ], [1, 1, 1], esfera);
  const cuello = elipsoide(arcilla(0xf3d5a8), [xPoro, 1.295, 1.005], [1, 1, 1], esfera);

  const materialPus = arcilla(0xf6d382, { roughness: 0.36, clearcoat: 0.76, clearcoatRoughness: 0.23 });
  const pus = mallaParametrica(30, 18, (u, v) => {
    const a = u * Math.PI * 2;
    const onda = 1 + 0.058 * v * Math.cos(a * 4 + 0.24) + 0.044 * v * Math.sin(a * 7);
    const dy = 0.335 * v * Math.sin(a) * onda;
    const y = 1.08 + dy;
    return {
      x: ejeFoliculo(y) + 0.47 * (1 - 0.71 * MathUtils.smoothstep(y, 1.22, 1.43)) * v * Math.cos(a) * onda,
      y: dy,
      z: 0.081 * (1 - v ** 2) - 0.14 * MathUtils.smoothstep(y, 1.30, 1.44),
    };
  }, materialPus, true);
  pus.position.set(0, 1.08, 1.151);

  const materialFisura = arcilla(0x63312d, { roughness: 0.77, sheen: 0 });
  const origenFisura = new Vector3(-0.92, alturaGrieta, 1.22);
  const fisuras = [
    [[-0.76, 0.557, 1.16], [-0.855, 0.521, 1.229], [-0.918, 0.551, 1.262],
      [-1.001, 0.505, 1.262], [-1.117, 0.482, 1.243]],
    [[-0.922, 0.550, 1.263], [-0.984, 0.594, 1.272], [-1.059, 0.575, 1.250]],
  ].map((puntos) => {
    const trayecto = curva(puntos);
    const pieza = mallaParametrica(1, 18, (u, v) => {
      const centro = trayecto.getPoint(v).sub(origenFisura);
      centro.y += (u - 0.5) * 0.063 * Math.sin(Math.PI * v) ** 0.60;
      return centro;
    }, materialFisura);
    pieza.position.copy(origenFisura);
    return pieza;
  });
  const mezcla = arcilla(0xf4dbac, { roughness: 0.60, sheen: 0.04 });
  const fuga = [
    [-0.69, alturaGrieta + 0.014, 1.166, 0.134, 0.053, 0.070, -0.35],
    [-0.86, alturaGrieta - 0.025, 1.224, 0.103, 0.050, 0.054, -0.49],
    [-1.01, alturaGrieta - 0.068, 1.252, 0.084, 0.046, 0.041, 0.37],
    [-1.135, alturaGrieta - 0.107, 1.245, 0.044, 0.035, 0.034, -0.9],
  ].map(([x, y, z, rx, ry, rz, giro]) => {
    const pieza = elipsoide(mezcla, [x, y, z], [1, 1, 1], esfera);
    pieza.rotation.z = giro;
    return { pieza, rx, ry, rz };
  });

  const posicionesEscamas = Array.from({ length: 16 }, (_, i) => {
    const fila = Math.floor(i / 4);
    const y = 1.263 - fila * 0.133 + (aleatorio() - 0.5) * 0.073;
    return {
      x: ejeFoliculo(y) + perfilFoliculo(y).radio * [-0.79, -0.58, 0.59, 0.82][i % 4],
      y,
      z: 1.046 + (i % 4 === 0 || i % 4 === 3 ? 0.063 : 0.012) + aleatorio() * 0.026,
      radio: 0.053 + aleatorio() * 0.037,
      giro: (aleatorio() - 0.5) * 2.4,
    };
  });
  const escamas = new InstancedMesh(esfera, arcilla(0xffedc7), posicionesEscamas.length);
  const nucleos = new InstancedMesh(esfera, arcilla(0xe1a066), posicionesEscamas.length);

  const posicionesBacterias = Array.from({ length: 68 }, (_, i) => {
    const angulo = i * Math.PI * (3 - Math.sqrt(5));
    const radio = Math.sqrt((i + 0.5) / 68) * 0.89;
    return {
      x: Math.cos(angulo) * radio,
      y: Math.sin(angulo) * radio,
      giro: aleatorio() * Math.PI,
    };
  });
  const bacterias = new InstancedMesh(
    new CapsuleGeometry(0.0168, 0.039, 2, 6),
    arcilla(0x8a4ba2, { roughness: 0.62, sheen: 0.05 }),
    posicionesBacterias.length,
  );
  const globulos = new InstancedMesh(geometriaGlobulo(), arcilla(0xf8f8ed, { roughness: 0.53 }), 9);
  const salidaArteria = curva([
    arteria.getPoint(1).toArray(), [-1.26, 0.24, 1.31], [-1.23, 0.34, 1.319], [-1.05, 0.43, 1.30], [-0.91, alturaGrieta + 0.116, 1.255],
  ]);

  for (const instancias of [escamas, nucleos, bacterias, globulos]) instancias.frustumCulled = false;
  grupo.add(sebo, tapon.pieza, cuello, punta, pus, escamas, nucleos, bacterias, globulos, ...fisuras);
  for (const { pieza } of [...gotas, ...fuga]) grupo.add(pieza);

  function actualizarContenido(estado) {
    const volumen = estado.sebo;
    sebo.visible = volumen > 0.002;
    sebo.scale.set(volumen ** 0.42, volumen ** 0.54, volumen);
    for (const { pieza, rx, ry, rz } of gotas) {
      const factor = MathUtils.smoothstep(volumen, 0.33, 1);
      pieza.visible = factor > 0.002;
      pieza.scale.set(rx, ry, rz).multiplyScalar(factor);
    }

    tapon.ajustar(estado);
    cuello.visible = estado.tapon > 0.002;
    cuello.position.z = 1.004 - 0.034 * estado.abierto;
    cuello.position.y = 1.267 + 0.037 * estado.abierto - 0.036 * estado.cerrado;
    cuello.scale.set(0.107 + 0.055 * estado.abierto, 0.071 + 0.018 * estado.abierto, 0.102)
      .multiplyScalar(estado.tapon * (1 - 0.78 * estado.pus));
    punta.visible = estado.abierto > 0.002;
    punta.scale.set(0.147, 0.067, 0.125).multiplyScalar(estado.abierto);

    pus.visible = estado.pus > 0.002;
    pus.scale.set(estado.pus, estado.pus, 0.76 + 0.24 * estado.pus);
    pus.position.y = 0.91 + 0.17 * estado.pus;
    pus.position.z = 1.151 - 0.22 * (1 - estado.pus);

    for (const pieza of fisuras) {
      pieza.visible = estado.inflamacion > 0.005;
      pieza.scale.setScalar(estado.inflamacion);
    }
    for (const { pieza, rx, ry, rz } of fuga) {
      pieza.visible = estado.inflamacion > 0.002;
      pieza.scale.set(rx, ry, rz).multiplyScalar(estado.inflamacion * (1 - 0.28 * estado.pus));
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
      for (let i = 0; i < globulos.count; i++) {
        const recorrido = (1.88 - i * 0.161) * estado.globulos;
        if (recorrido <= 1) arteria.getPointAt(recorrido, punto);
        else salidaArteria.getPointAt(recorrido - 1, punto);
        muestra.position.copy(punto);
        muestra.rotation.set(i * 0.73, i * 1.2, i);
        muestra.scale.setScalar((i < 4 ? 0.061 : 0.051) * estado.globulos);
        muestra.updateMatrix();
        globulos.setMatrixAt(i, muestra.matrix);
      }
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

  return { grupo, actualizarContenido, animarBacterias };
}
