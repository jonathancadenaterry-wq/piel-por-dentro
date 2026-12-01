import {
  BufferGeometry, CatmullRomCurve3, Float32BufferAttribute, Mesh,
  MeshPhysicalMaterial, SphereGeometry, TubeGeometry, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function arcilla(color, detalles = {}) {
  return new MeshPhysicalMaterial({
    color, roughness: 0.63, sheen: 0.28, sheenRoughness: 0.78, sheenColor: 0xffd6c7,
    ...detalles,
  });
}

export function curva(puntos) {
  return new CatmullRomCurve3(puntos.map(([x, y, z]) => new Vector3(x, y, z)));
}

export function tubo(trayecto, radio, material, segmentos = 28, lados = 8) {
  return new Mesh(new TubeGeometry(trayecto, segmentos, radio, lados), material);
}

export function tubos(tramos, material, lados = 8) {
  const geometrias = tramos.map(({ trayecto, radio, segmentos = 22 }) =>
    new TubeGeometry(trayecto, segmentos, radio, lados));
  const malla = new Mesh(mergeGeometries(geometrias), material);
  for (const geometria of geometrias) geometria.dispose();
  return malla;
}

const esfera = new SphereGeometry(1, 22, 16);

export function elipsoide(material, posicion, escala, geometria = esfera) {
  const pieza = new Mesh(geometria, material);
  pieza.position.set(...posicion);
  pieza.scale.set(...escala);
  return pieza;
}

export function mallaParametrica(columnas, filas, punto, material, invertida = false) {
  const posiciones = [];
  const uv = [];
  const colores = [];
  const indices = [];

  for (let fila = 0; fila <= filas; fila++) {
    for (let columna = 0; columna <= columnas; columna++) {
      const u = columna / columnas;
      const v = fila / filas;
      const { x, y, z, color, textura = [u, v] } = punto(u, v);
      posiciones.push(x, y, z);
      uv.push(...textura);
      if (color) colores.push(color.r, color.g, color.b);
      if (fila === filas || columna === columnas) continue;
      const a = fila * (columnas + 1) + columna;
      const b = a + 1;
      const c = a + columnas + 1;
      const d = c + 1;
      if (invertida) indices.push(a, c, b, b, c, d);
      else indices.push(a, b, c, b, d, c);
    }
  }

  const geometria = new BufferGeometry();
  geometria.setAttribute('position', new Float32BufferAttribute(posiciones, 3));
  geometria.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  if (colores.length) geometria.setAttribute('color', new Float32BufferAttribute(colores, 3));
  geometria.setIndex(indices);
  geometria.computeVertexNormals();
  return new Mesh(geometria, material);
}

// Los patrones procedurales son iguales en cada visita.
export function azar(semilla) {
  return () => {
    semilla = (Math.imul(1664525, semilla) + 1013904223) >>> 0;
    return semilla / 4294967296;
  };
}
