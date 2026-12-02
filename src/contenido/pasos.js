// Cada paso define el estado completo y los nombres que acompañan el proceso.
const sano = {
  glandula: 1, sebo: 0, brillo: 0, escamas: 0, tapon: 0, dilatacion: 0, cerrado: 0,
  puntoNegro: 0, bacterias: 0, inflamacion: 0, globulos: 0, gota: 1,
};

const obstruido = {
  ...sano, glandula: 1.26, sebo: 1, brillo: 0.22, escamas: 1, tapon: 1,
  dilatacion: 0.31, puntoNegro: 1, gota: 0,
};

const poblado = {
  ...obstruido, glandula: 0.87, sebo: 0, brillo: 0, escamas: 0,
  dilatacion: 1, cerrado: 1, bacterias: 1,
};

export const pasos = [
  {
    nombre: 'PIEL SANA', estado: sano,
    nombres: ['cornea', 'granulosa', 'espinosa', 'basal', 'papilas'],
  },
  {
    nombre: 'SEBO Y CÉLULAS MUERTAS', estado: obstruido,
    nombres: ['sebo', 'escamas', 'puntoNegro'],
  },
  {
    nombre: 'PROLIFERACIÓN BACTERIANA', estado: poblado,
    nombres: ['bacterias', 'espinilla', 'puntoNegro'],
  },
  {
    nombre: 'RUPTURA E INFLAMACIÓN',
    estado: { ...poblado, glandula: 0.78, bacterias: 0.21, inflamacion: 1, globulos: 1 },
    nombres: ['ruptura', 'inflamacion', 'pus', 'puntoNegro'],
  },
];
