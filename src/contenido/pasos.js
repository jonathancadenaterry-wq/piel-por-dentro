// Cada paso describe el estado completo de la maqueta. Los nueve son vistas didácticas.
const sano = {
  glandula: 1, sebo: 0, brillo: 0, escamas: 0, tapon: 0, dilatacion: 0, cerrado: 0,
  puntoBlanco: 0, abierto: 0, bacterias: 0, inflamacion: 0, globulos: 0, pus: 0, gota: 1,
};
const exceso = { ...sano, glandula: 1.24, sebo: 1, brillo: 1, gota: 0 };
const obstruido = {
  ...exceso, sebo: 0.22, brillo: 0, escamas: 0.18, tapon: 1, dilatacion: 0.30, bacterias: 0.065,
};
const cerrado = {
  ...obstruido, glandula: 0.93, sebo: 0, escamas: 0, dilatacion: 0.94, cerrado: 1, puntoBlanco: 1,
};
const poblado = { ...cerrado, glandula: 0.84, dilatacion: 1, bacterias: 1 };
const inflamado = { ...poblado, glandula: 0.76, puntoBlanco: 0, inflamacion: 1, globulos: 1, bacterias: 0.52 };

export const pasos = [
  { nombre: 'PIEL SANA', estado: sano },
  { nombre: 'SEBO', estado: exceso },
  { nombre: 'CÉLULAS MUERTAS', estado: { ...exceso, brillo: 0.58, escamas: 1 } },
  { nombre: 'TAPÓN', estado: obstruido },
  { nombre: 'PUNTO NEGRO', estado: { ...obstruido, glandula: 1.07, brillo: 0.18, dilatacion: 0.57, abierto: 1 } },
  { nombre: 'PUNTO BLANCO', estado: cerrado },
  { nombre: 'BACTERIAS', estado: poblado },
  { nombre: 'INFLAMACIÓN', estado: inflamado },
  { nombre: 'PUS', estado: { ...inflamado, glandula: 0.69, bacterias: 0.23, pus: 1 } },
];
