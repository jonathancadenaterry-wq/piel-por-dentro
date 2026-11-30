import { MathUtils } from 'three';

export const alturaPiel = 1.42;
export const fondoPiel = 1.19;
export const fondoFoliculo = -0.67;
export const centroPoroZ = 0.78;
export const radioPoro = 0.20;

export function ejeFoliculo(y) {
  const nivel = MathUtils.clamp(y, fondoFoliculo, alturaPiel) - alturaPiel;
  return 0.17 + 0.24 * nivel + 0.035 * Math.sin(nivel * 2.9);
}

export function perfilFoliculo(y) {
  const base = MathUtils.clamp((y - fondoFoliculo) / 0.44, 0, 1);
  const redondeo = Math.sqrt(base * (2 - base));
  const hombro = MathUtils.smoothstep(y, 0.47, 1.19);
  const techo = MathUtils.smoothstep(y, 1.10, 1.31);
  const radio = redondeo * MathUtils.lerp(1.02, 0.25, hombro) * (1 - techo);
  const profundidad = redondeo * MathUtils.lerp(0.72, 0.57, hombro) * (1 - techo);
  return { radio, profundidad };
}

export function ensancharFoliculo(x, y) {
  const distancia = x - ejeFoliculo(y);
  const cuerpo = MathUtils.smoothstep(y, fondoFoliculo, -0.41) * (1 - MathUtils.smoothstep(y, 0.54, 1.23));
  return 0.44 * distancia * Math.exp(-((distancia / 1.28) ** 2)) * cuerpo;
}
