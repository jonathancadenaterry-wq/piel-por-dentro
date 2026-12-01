import { Group } from 'three';
import { crearAnatomiaDermis } from './anatomiaDermis.js';
import { arcilla, curva, tubos } from './formas.js';
import { crearHipodermis } from './hipodermis.js';
import { fondoPiel } from './perfilFoliculo.js';
import { arteriaIzquierda, azulVasos, desnivelVena, entradaArteria, rojoVasos } from './redesDermis.js';

const arterias = [arteriaIzquierda, entradaArteria];

function crearVasos(grupo, color, vena = false) {
  const radio = vena ? 0.043 : 0.049;
  const tramos = arterias.map((puntos) => ({
    radio,
    // El tramo pintado continúa por la esquina redondeada del bloque.
    trayecto: curva(puntos.map(([x, y]) => [
      Math.max(x, -2.92), y - (vena ? desnivelVena : 0), fondoPiel - radio * 0.72,
    ])),
    segmentos: 24,
  }));
  const vasos = tubos(tramos, arcilla(color, { roughness: 0.63, sheen: 0.035 }), 7);
  grupo.add(vasos);
  return tramos.flatMap(({ trayecto }) => [0.08, 0.89, 0.22, 0.75, 0.54].map((t) => ({
    pieza: vasos,
    punto: (destino) => vasos.localToWorld(trayecto.getPoint(t, destino)),
  })));
}

export function crearTejido() {
  const tejido = new Group();
  const hipodermis = crearHipodermis();
  const anatomia = crearAnatomiaDermis();
  tejido.add(hipodermis.grupo, anatomia.grupo);

  const rojos = crearVasos(tejido, rojoVasos);
  const azules = crearVasos(tejido, azulVasos, true);
  const recorridoGlobulos = curva(entradaArteria.map(([x, y], i) =>
    [x, y, fondoPiel + 0.06 + Math.sin(i * 1.4) * 0.016]).reverse());
  return {
    tejido,
    recorridoGlobulos,
    actualizarMusculo: anatomia.actualizarMusculo,
    anclajes: {
      ...anatomia.anclajes,
      hipodermis: hipodermis.anclajes,
      vasos: [...rojos, ...azules],
    },
  };
}
