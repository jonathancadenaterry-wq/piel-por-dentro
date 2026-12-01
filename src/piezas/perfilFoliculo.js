import { MathUtils } from 'three';

export const alturaPiel = 1.42;
export const fondoPiel = 1.19;
export const fondoFoliculo = 0.02;
export const centroPoroZ = 0.88;
export const radioPoro = 0.145;
export const alturaGrieta = 0.51;

export function ejeFoliculo(y) {
  const nivel = MathUtils.clamp(y, fondoFoliculo, alturaPiel) - alturaPiel;
  return 0.17 + 0.20 * nivel + 0.029 * Math.sin(nivel * 3.2);
}

export function perfilFoliculo(y) {
  const base = MathUtils.clamp((y - fondoFoliculo) / 0.37, 0, 1);
  const redondeo = Math.sqrt(base * (2 - base));
  const cuello = MathUtils.smoothstep(y, 0.55, 1.12);
  const borde = 1 - MathUtils.smoothstep(y, 1.27, 1.40);
  const embudo = MathUtils.smoothstep(y, 1.06, 1.26);
  return {
    radio: redondeo * (MathUtils.lerp(0.46, 0.232, cuello) + 0.102 * embudo) * borde,
    profundidad: redondeo * MathUtils.lerp(0.375, 0.40, cuello) * borde,
  };
}

export function ensancharFoliculo(x, y) {
  const distancia = x - ejeFoliculo(y);
  const { radio } = perfilFoliculo(y);
  const cuerpo = MathUtils.smoothstep(y, fondoFoliculo, 0.36) * (1 - MathUtils.smoothstep(y, 0.65, 1.30));
  return 0.49 * MathUtils.clamp(distancia / Math.max(radio, 0.16), -1, 1)
    * Math.exp(-((Math.max(0, Math.abs(distancia) - radio) / 0.61) ** 2)) * cuerpo;
}

export function abrirFoliculo(x, y) {
  const distancia = x - ejeFoliculo(y);
  const cuello = MathUtils.smoothstep(y, 0.87, 1.20) * (1 - MathUtils.smoothstep(y, 1.29, 1.43));
  return 0.45 * distancia * Math.exp(-((distancia / 0.48) ** 2)) * cuello;
}

export function desplazarFoliculo(x, y, { dilatacion, abierto }) {
  return x + ensancharFoliculo(x, y) * dilatacion + abrirFoliculo(x, y) * abierto;
}
