// Cada paso es un estado completo de la misma maqueta. Los valores se interpolan.
const sano = {
  glandula: 1, sebo: 0, escamas: 0, tapon: 0, dilatacion: 0, cerrado: 0,
  puntoBlanco: 0, abierto: 0, bacterias: 0, inflamacion: 0, globulos: 0, pus: 0, gota: 1,
};
const exceso = { ...sano, glandula: 1.32, sebo: 1, gota: 0 };
const obstruido = { ...exceso, sebo: 0.74, escamas: 0.28, tapon: 1, dilatacion: 0.28 };
const dilatado = {
  ...obstruido, sebo: 0.9, escamas: 0.14, dilatacion: 1, cerrado: 1, bacterias: 1,
};
const inflamado = { ...dilatado, inflamacion: 1, globulos: 1 };

export const pasos = [
  { nombre: 'PIEL SANA', estado: sano },
  { nombre: 'SEBO', estado: exceso },
  { nombre: 'CÉLULAS MUERTAS', estado: { ...exceso, escamas: 1 } },
  { nombre: 'TAPÓN', estado: obstruido },
  { nombre: 'PUNTO BLANCO', estado: { ...obstruido, cerrado: 1, puntoBlanco: 1 } },
  { nombre: 'PUNTO NEGRO', estado: { ...obstruido, abierto: 1 } },
  { nombre: 'BACTERIAS', estado: dilatado },
  { nombre: 'INFLAMACIÓN', estado: inflamado },
  { nombre: 'PUS', estado: { ...inflamado, sebo: 0.49, bacterias: 0.42, pus: 1 } },
];
