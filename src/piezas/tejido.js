import { Color, Group, Vector3 } from 'three';
import { crearAnatomiaDermis } from './anatomiaDermis.js';
import { arcilla, curva, tubo, tubos } from './formas.js';
import { crearHipodermis } from './hipodermis.js';
import { fondoPiel } from './perfilFoliculo.js';
import { arteriaIzquierda, azulVasos, desnivelVena, entradaArteria, rojoVasos, vasosPequenos } from './redesDermis.js';

const arterias = [arteriaIzquierda, entradaArteria];

function crearVasos(grupo, color, vena = false) {
  const tramos = arterias.map((puntos) => ({
    radio: vena ? 0.041 : 0.046,
    trayecto: curva(puntos.map(([x, y], i) =>
      [x, y - (vena ? desnivelVena : 0), fondoPiel - 0.018 - 0.015 * Math.sin(i * 1.3) ** 2])),
    segmentos: 24,
  }));
  const vasos = tubos(tramos, arcilla(color, { roughness: 0.63, sheen: 0.035 }), 7);
  grupo.add(vasos);
  return tramos.flatMap(({ trayecto }) => [0.08, 0.89, 0.22, 0.75, 0.54].map((t) => ({
    pieza: vasos,
    punto: (destino) => vasos.localToWorld(trayecto.getPoint(t, destino)),
  })));
}

function crearVasoCercano(grupo, vena) {
  const color = new Color(vena ? azulVasos : rojoVasos);
  const encendido = new Color(vena ? 0x493b9e : 0xff160e);
  const segmentos = 22;
  const lados = 7;
  const trayecto = curva(vasosPequenos.map(([x, y], i) => [
    x + (vena ? 0.015 : 0), y - (vena ? desnivelVena : 0), fondoPiel - 0.022 - (i === 4 ? 0.035 : 0),
  ]));
  const material = arcilla(color, { sheen: 0.04 });
  const malla = tubo(trayecto, vena ? 0.029 : 0.035, material, segmentos, lados);
  const posiciones = malla.geometry.attributes.position;
  const nuevoPerfil = posiciones.clone();
  const centro = new Vector3();
  const punto = new Vector3();
  for (let i = 0; i <= segmentos; i++) {
    const avance = i / segmentos;
    trayecto.getPointAt(avance, centro);
    const aumento = Math.sin(Math.PI * avance * 0.92);
    for (let j = 0; j <= lados; j++) {
      const indice = i * (lados + 1) + j;
      punto.fromBufferAttribute(posiciones, indice).sub(centro).multiplyScalar(0.94 * aumento);
      nuevoPerfil.setXYZ(indice, punto.x, punto.y, punto.z + 0.078 * aumento);
    }
  }
  malla.geometry.morphTargetsRelative = true;
  malla.geometry.morphAttributes.position = [nuevoPerfil];
  malla.updateMorphTargets();
  grupo.add(malla);
  return (inflamacion) => {
    malla.morphTargetInfluences[0] = inflamacion;
    material.color.copy(color).lerp(encendido, inflamacion);
  };
}

export function crearTejido() {
  const tejido = new Group();
  const hipodermis = crearHipodermis();
  const anatomia = crearAnatomiaDermis();
  tejido.add(hipodermis.grupo, anatomia.grupo);

  const rojos = crearVasos(tejido, rojoVasos);
  const azules = crearVasos(tejido, azulVasos, true);
  const actualizarArteria = crearVasoCercano(tejido, false);
  const actualizarVena = crearVasoCercano(tejido, true);
  const recorridoGlobulos = curva([
    [-2.50, -0.40, fondoPiel + 0.003],
    ...vasosPequenos.map(([x, y], i) => [x, y, fondoPiel + 0.031 + 0.041 * Math.sin(i * 0.66)]),
  ]);
  function actualizarTejido(estado) {
    anatomia.actualizarMusculo(estado);
    actualizarArteria(estado.inflamacion);
    actualizarVena(estado.inflamacion);
  }

  return {
    tejido,
    recorridoGlobulos,
    actualizarTejido,
    anclajes: {
      ...anatomia.anclajes,
      hipodermis: hipodermis.anclajes,
      vasos: [...rojos, ...azules],
    },
  };
}
