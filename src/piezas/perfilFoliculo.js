import { MathUtils } from 'three';

export const alturaPiel = 1.42;
export const fondoPiel = 1.19;
export const fondoFoliculo = 0.02;
export const centroPoroZ = 0.88;
export const radioPoro = 0.145;
export const alturaGrieta = 0.51;

export function ejeFoliculo(y) {
  return 0.17 + 0.19 * (y - alturaPiel);
}

export function ejeFoliculoZ(y) {
  return centroPoroZ - 0.169 * (y - alturaPiel);
}

export function perfilFoliculo(y) {
  const base = MathUtils.clamp((y - fondoFoliculo) / 0.37, 0, 1);
  const redondeo = Math.sqrt(base * (2 - base));
  const cuello = MathUtils.smoothstep(y, 0.26, 1.27);
  const borde = 1 - MathUtils.smoothstep(y, 1.27, 1.40);
  return {
    radio: redondeo * MathUtils.lerp(0.174, 0.344, cuello) * borde,
    profundidad: redondeo * MathUtils.lerp(0.295, 0.391, cuello) * borde,
  };
}

export function ensancharFoliculo(x, y) {
  const distancia = x - ejeFoliculo(y);
  const { radio } = perfilFoliculo(y);
  const cuerpo = MathUtils.smoothstep(y, fondoFoliculo, 0.36) * (1 - MathUtils.smoothstep(y, 0.65, 1.30));
  return 0.74 * MathUtils.smoothstep(x, -1.40, -1.17) * MathUtils.clamp(distancia / Math.max(radio, 0.14), -1, 1)
    * Math.exp(-((Math.max(0, Math.abs(distancia) - radio) / 0.61) ** 2)) * cuerpo;
}

export function desplazarFoliculo(x, y, { dilatacion }) {
  return x + ensancharFoliculo(x, y) * dilatacion;
}

// El comedón vecino tiene su propio corte, poro y eje.
export const poroVecino = { x: -1.68, z: 0.92, radio: 0.165 };
export const fondoVecino = 0.56;

export function ejeVecino(y) {
  return poroVecino.x - 0.13 * (alturaPiel - y);
}

export function perfilVecino(y) {
  const base = MathUtils.clamp((y - fondoVecino) / 0.23, 0, 1);
  const borde = 1 - MathUtils.smoothstep(y, 1.30, 1.40);
  const cuello = MathUtils.smoothstep(y, 0.89, 1.17);
  const amplitud = Math.sqrt(base * (2 - base)) * borde;
  return { radio: amplitud * (0.27 - 0.11 * cuello), profundidad: 0.26 * amplitud };
}
