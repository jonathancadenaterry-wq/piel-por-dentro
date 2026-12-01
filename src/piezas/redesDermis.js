export const rojoVasos = 0xe72426;
export const azulVasos = 0x164dcc;
export const amarilloNervios = 0xf2bb08;

// Los trayectos grandes coinciden con las ramas pintadas de la cara frontal.
export const entradaArteria = [[0.95, -0.49], [1.17, -0.35], [1.61, -0.40], [2.12, -0.26], [2.91, -0.32]];
export const arteriaIzquierda = [[-2.99, -0.41], [-2.67, -0.36], [-2.34, -0.42], [-1.91, -0.45], [-1.29, -0.34]];
export const vasosPequenos = [[-1.91, -0.45], [-1.65, -0.26], [-1.48, -0.19], [-1.31, 0.02], [-1.29, 0.17]];
export const desnivelVena = 0.122;
export const troncosNervios = [
  [[-2.99, -1.28], [-2.86, -0.88], [-2.94, -0.54], [-2.89, -0.22], [-2.76, 0.20], [-2.69, 0.52]],
  [[2.51, -1.34], [2.44, -0.94], [2.62, -0.61], [2.76, -0.20], [2.85, 0.20], [2.78, 0.47]],
];

export function alturaVasosSuperior(x, techo) {
  return Math.min(techo(x) - 0.18, 0.66 + 0.046 * Math.sin(x * 3.8) + 0.022 * Math.cos(x * 8));
}

export function alturaVasosInferior(x, fondo) {
  return Math.max(fondo(x) + 0.14, -0.46 + 0.07 * Math.sin(x * 3 + 1));
}
