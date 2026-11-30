import { MathUtils } from 'three';
import { pasos } from '../contenido/pasos.js';

const duracion = 2000;

export function animarPasos() {
  const estado = { ...pasos[0].estado };
  let transicion;

  function moverA(indice, ahora) {
    // Si se insiste en el selector, la transición nueva parte del estado visible.
    actualizar(ahora);
    transicion = { desde: { ...estado }, hasta: pasos[indice].estado, inicio: ahora };
  }

  function actualizar(ahora) {
    if (!transicion) return false;

    const { desde, hasta, inicio } = transicion;
    const avance = MathUtils.smoothstep(ahora - inicio, 0, duracion);
    for (const pieza of Object.keys(estado)) {
      estado[pieza] = MathUtils.lerp(desde[pieza], hasta[pieza], avance);
    }

    if (avance === 1) transicion = undefined;
    return Boolean(transicion);
  }

  return { estado, moverA, actualizar };
}
