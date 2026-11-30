import { CapsuleGeometry, Group, InstancedMesh, MathUtils, Object3D, SphereGeometry, Vector3 } from 'three';
import { alturaPiel, ejeFoliculo } from './bloque.js';
import { arcilla, azar, curva, elipsoide, mallaParametrica } from './formas.js';

function masa(material, inferior, superior, radio, profundidad, centroZ) {
  const centroY = (inferior + superior) / 2;
  const centroX = ejeFoliculo(centroY);
  const pieza = mallaParametrica(22, 32, (u, v) => {
    const a = u * Math.PI * 2;
    const y = MathUtils.lerp(inferior, superior, v);
    const borde = Math.sin(Math.PI * v) ** 0.64;
    const ondulacion = 1 + 0.11 * Math.sin(v * 28 + a * 3) + 0.07 * Math.cos(v * 19 - a * 5);
    return {
      x: ejeFoliculo(Math.min(y, alturaPiel)) - centroX + Math.sin(a) * radio * borde * ondulacion,
      y: y - centroY,
      z: Math.cos(a) * profundidad * borde * ondulacion,
    };
  }, material);
  pieza.position.set(centroX, centroY, centroZ);
  return pieza;
}

function geometriaGlobulo() {
  const globulo = new SphereGeometry(1, 18, 12);
  const posiciones = globulo.getAttribute('position');
  for (let i = 0; i < posiciones.count; i++) {
    const x = posiciones.getX(i);
    const y = posiciones.getY(i);
    const z = posiciones.getZ(i);
    const relieve = 1 + 0.13 * Math.sin(8 * x + 2 * y) * Math.cos(8 * y) * Math.sin(7 * z + 1);
    posiciones.setXYZ(i, x * relieve, y * relieve, z * relieve);
  }
  globulo.computeVertexNormals();
  return globulo;
}

export function crearContenidoFoliculo(materialSebo, arteria) {
  const grupo = new Group();
  const aleatorio = azar(159);
  const esfera = new SphereGeometry(1, 16, 12);
  const muestra = new Object3D();
  const punto = new Vector3();

  const sebo = masa(materialSebo, -0.37, 1.34, 0.206, 0.18, 0.85);
  sebo.position.x -= 0.036;
  const tapon = elipsoide(arcilla(0xe3b26e, { roughness: 0.54 }), [0.24, 1.18, 0.89], [1, 1, 1]);
  tapon.rotation.z = -0.33;
  const punta = elipsoide(arcilla(0x523333), [0.365, 1.404, 0.939], [1, 1, 1]);
  const materialPus = arcilla(0xffedcc, { roughness: 0.29, clearcoat: 0.85, clearcoatRoughness: 0.17 });
  const pus = masa(materialPus, -0.12, 1.77, 0.30, 0.21, 0.935);
  const gotas = Array.from({ length: 7 }, (_, i) => {
    const y = -0.25 + i * 0.231;
    const lado = i % 2 ? 1 : -1;
    const gota = elipsoide(materialSebo, [ejeFoliculo(y), y, 0.87 + aleatorio() * 0.09], [1, 1, 1], esfera);
    return { gota, lado, radio: 0.062 + aleatorio() * 0.045 };
  });

  const posicionesEscamas = Array.from({ length: 13 }, (_, i) => {
    const fila = Math.floor(i / 3);
    const y = 1.44 - fila * 0.087 + (aleatorio() - 0.5) * 0.064;
    return {
      x: ejeFoliculo(y) + ((i % 3) - 1) * 0.15 + (aleatorio() - 0.5) * 0.09,
      y,
      z: 0.995 + aleatorio() * 0.17 - fila * 0.021,
      radio: 0.053 + aleatorio() * 0.036,
      giro: (aleatorio() - 0.5) * 2.4,
    };
  });
  const escamas = new InstancedMesh(esfera, arcilla(0xffedc7), posicionesEscamas.length);
  const nucleos = new InstancedMesh(esfera, arcilla(0xeaaa58), posicionesEscamas.length);

  const posicionesBacterias = Array.from({ length: 15 }, (_, i) => {
    // Se alternan alturas para que se vean desde que aparecen las primeras cápsulas.
    const y = -0.24 + ((i * 7) % 15) * 0.097;
    return {
      x: ejeFoliculo(y) + ((i % 3) - 1) * 0.165 + (aleatorio() - 0.5) * 0.085,
      y,
      z: 0.963 + aleatorio() * 0.074,
      giro: aleatorio() * Math.PI,
    };
  });
  const bacterias = new InstancedMesh(
    new CapsuleGeometry(0.039, 0.105, 5, 8),
    arcilla(0xd6a989, { roughness: 0.58 }),
    posicionesBacterias.length,
  );
  const globulos = new InstancedMesh(geometriaGlobulo(), arcilla(0xc3eaff), 7);
  const tramoEnTejido = 0.34;
  const salidaArteria = curva([
    arteria.getPoint(1).toArray(), [0.16, -0.37, 1.27], [0.14, -0.13, 1.21], [0.26, 0.21, 1.22],
  ]);

  for (const instancias of [escamas, nucleos, bacterias, globulos]) instancias.frustumCulled = false;
  grupo.add(sebo, tapon, punta, pus, ...gotas.map(({ gota }) => gota), escamas, nucleos, bacterias, globulos);

  function actualizarContenido(estado) {
    const { dilatacion } = estado;
    const volumen = estado.sebo;
    sebo.visible = volumen > 0.001;
    sebo.scale.set(volumen * (1 + 0.67 * dilatacion), volumen ** 0.43, volumen);
    sebo.position.z = 0.85 - 0.075 * estado.bacterias;
    for (const { gota, lado, radio } of gotas) {
      const tamano = radio * volumen;
      gota.visible = sebo.visible;
      gota.position.x = ejeFoliculo(gota.position.y) + lado * (0.118 + 0.12 * dilatacion);
      gota.scale.set(tamano, 1.31 * tamano, tamano);
    }

    tapon.visible = estado.tapon > 0.001;
    tapon.scale.set(0.168, 0.192, 0.132).multiplyScalar(estado.tapon);
    tapon.position.y = 1.15 + 0.08 * estado.abierto - 0.072 * estado.pus;
    tapon.position.z = 0.89 + 0.032 * estado.abierto - 0.10 * estado.pus;

    punta.visible = estado.abierto > 0.001;
    punta.position.y = 1.32 + 0.077 * estado.abierto;
    punta.scale.set(0.127, 0.067, 0.113).multiplyScalar(estado.abierto);

    pus.visible = estado.pus > 0.001;
    pus.scale.set(estado.pus, estado.pus, estado.pus);
    pus.position.y = MathUtils.lerp(0.18, 0.825, estado.pus);

    escamas.visible = nucleos.visible = estado.escamas > 0.001;
    if (escamas.visible) {
      posicionesEscamas.forEach(({ x, y, z, radio, giro }, i) => {
        const escala = radio * estado.escamas ** 0.58;
        const fijarY = MathUtils.lerp(1.18, y, estado.escamas);
        muestra.position.set(x, fijarY, z);
        muestra.rotation.set(0.21, 0, giro);
        muestra.scale.set(escala, escala * 0.61, escala * 0.23);
        muestra.updateMatrix();
        escamas.setMatrixAt(i, muestra.matrix);

        muestra.position.z = z + escala * 0.22;
        muestra.scale.multiplyScalar(0.46);
        muestra.updateMatrix();
        nucleos.setMatrixAt(i, muestra.matrix);
      });
      escamas.instanceMatrix.needsUpdate = nucleos.instanceMatrix.needsUpdate = true;
    }

    globulos.visible = estado.globulos > 0.001;
    if (globulos.visible) {
      for (let i = 0; i < globulos.count; i++) {
        const recorrido = estado.globulos * (1 + tramoEnTejido - i * 0.165);
        if (recorrido <= 1) arteria.getPointAt(recorrido, punto);
        else salidaArteria.getPointAt(Math.min((recorrido - 1) / tramoEnTejido, 1), punto);

        muestra.position.copy(punto);
        muestra.rotation.set(i * 0.73, i * 1.2, i);
        muestra.scale.setScalar((i < 3 ? 0.091 : 0.071) * estado.globulos);
        muestra.updateMatrix();
        globulos.setMatrixAt(i, muestra.matrix);
      }
      globulos.instanceMatrix.needsUpdate = true;
    }
  }

  function animarBacterias(cantidad, ahora) {
    bacterias.visible = cantidad > 0.001;
    if (!bacterias.visible) return;

    const visibles = cantidad * posicionesBacterias.length;
    bacterias.count = Math.ceil(visibles);
    for (let i = 0; i < bacterias.count; i++) {
      const { x, y, z, giro } = posicionesBacterias[i];
      const fase = ahora * 0.0031 + i * 2.1;
      muestra.position.set(
        x + Math.sin(fase) * 0.026, y + Math.cos(fase) * 0.032, z + Math.sin(fase * 0.8) * 0.015,
      );
      muestra.rotation.set(0.21, 0.28 * Math.sin(fase * 0.72), giro + 0.36 * Math.sin(fase));
      muestra.scale.setScalar(Math.min(visibles - i, 1));
      muestra.updateMatrix();
      bacterias.setMatrixAt(i, muestra.matrix);
    }
    bacterias.instanceMatrix.needsUpdate = true;
  }

  return { grupo, actualizarContenido, animarBacterias };
}
