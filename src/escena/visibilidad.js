import { Box3, BufferGeometry, Matrix4, Mesh, Ray, Raycaster, Sphere, StaticDrawUsage, Vector3 } from 'three';

function prepararCaras(pieza) {
  const geometria = pieza.geometry;
  const posiciones = geometria.attributes.position;
  const morfos = geometria.morphAttributes.position ?? [];
  const minimos = new Float32Array(posiciones.array);
  const maximos = new Float32Array(posiciones.array);
  // Los pesos de los morfos relativos van de 0 a 1, incluso durante una transición.
  for (const morfo of morfos) {
    morfo.array.forEach((delta, i) => {
      minimos[i] += Math.min(0, delta);
      maximos[i] += Math.max(0, delta);
    });
  }

  const auxiliar = new BufferGeometry();
  auxiliar.index = geometria.index;
  auxiliar.attributes = geometria.attributes;
  auxiliar.morphAttributes = geometria.morphAttributes;
  auxiliar.morphTargetsRelative = geometria.morphTargetsRelative;
  const detector = new Mesh(auxiliar, pieza.material);
  detector.matrixWorld = pieza.matrixWorld;
  detector.morphTargetInfluences = pieza.morphTargetInfluences;

  const tramos = [];
  const indices = geometria.index.array;
  const vertice = new Vector3();
  // Solo se prueban los triángulos de los tramos que toca el rayo.
  for (let inicio = 0; inicio < indices.length; inicio += 96) {
    const fin = Math.min(inicio + 96, indices.length);
    const caja = new Box3();
    for (let i = inicio; i < fin; i++) {
      caja.expandByPoint(vertice.fromArray(minimos, indices[i] * 3));
      caja.expandByPoint(vertice.fromArray(maximos, indices[i] * 3));
    }
    caja.expandByScalar(0.0001);
    tramos.push({ inicio, cantidad: fin - inicio, caja, esfera: caja.getBoundingSphere(new Sphere()) });
  }

  const inversa = new Matrix4();
  const rayoLocal = new Ray();
  return (rayo, impactos) => {
    rayoLocal.copy(rayo.ray).applyMatrix4(inversa.copy(pieza.matrixWorld).invert());
    if (!rayoLocal.intersectsBox(geometria.boundingBox)) return;
    for (const { inicio, cantidad, caja, esfera } of tramos) {
      if (!rayoLocal.intersectsBox(caja)) continue;
      auxiliar.boundingBox = caja;
      auxiliar.boundingSphere = esfera;
      auxiliar.setDrawRange(inicio, cantidad);
      detector.raycast(rayo, impactos);
    }
  };
}

export function comprobarVisibilidad(...grupos) {
  const mallas = [];
  for (const grupo of grupos) {
    grupo.traverse((pieza) => {
      if (pieza.isMesh) mallas.push(pieza);
    });
  }

  const rayo = new Raycaster();
  const direccion = new Vector3();
  const impactos = [];
  const versiones = new WeakMap();
  const detectores = new WeakMap();

  return (camara, punto, objetivo) => {
    direccion.subVectors(punto, camara.position);
    const distancia = direccion.length();
    rayo.set(camara.position, direccion.divideScalar(distancia));
    // El pequeño margen recoge intersecciones justo en el vértice de una cara.
    rayo.far = distancia + 0.004;
    let primera;
    for (const pieza of mallas) {
      if (!pieza.visible) continue;
      const geometria = pieza.geometry;
      if (geometria.boundingBox === null) geometria.computeBoundingBox();
      if (pieza.isInstancedMesh && versiones.get(pieza) !== pieza.instanceMatrix.version) {
        pieza.computeBoundingSphere();
        versiones.set(pieza, pieza.instanceMatrix.version);
      }
      // Las cajas precalculadas sirven para mallas estáticas o que solo usan morfos.
      if (!pieza.isInstancedMesh && geometria.attributes.position.usage === StaticDrawUsage && geometria.index?.count > 4000) {
        if (!detectores.has(pieza)) detectores.set(pieza, prepararCaras(pieza));
        detectores.get(pieza)(rayo, impactos);
      } else {
        pieza.raycast(rayo, impactos);
      }
      for (const impacto of impactos) {
        if (primera && impacto.distance >= rayo.far) continue;
        primera = pieza;
        rayo.far = impacto.distance;
      }
      impactos.length = 0;
    }
    return (primera === objetivo || primera?.parent === objetivo)
      && (!objetivo.morphTargetInfluences || distancia - rayo.far < 0.012);
  };
}
