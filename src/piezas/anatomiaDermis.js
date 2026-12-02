import { Color, Group, MathUtils } from 'three';
import { superficie, unionEpidermis } from './bloque.js';
import { arcilla, curva, elipsoide, mallaParametrica, tubos } from './formas.js';
import { desplazarFoliculo, ejeFoliculo, fondoPiel, perfilFoliculo } from './perfilFoliculo.js';
import { amarilloNervios, troncosNervios } from './redesDermis.js';

const frente = fondoPiel;

function puntosEnTubos(pieza, tramos) {
  return tramos.flatMap(({ trayecto }) => [0.4, 0.65, 0.18, 0.88].map((t) => ({
    pieza,
    punto: (destino) => pieza.localToWorld(trayecto.getPoint(t, destino)),
  })));
}

function crearSudoripara(grupo) {
  const x = -2.20;
  const puntos = [];
  for (let i = 0; i <= 56; i++) {
    const t = i / 56;
    const a = t * Math.PI * 6.7;
    const radio = 0.87 + 0.13 * Math.cos(t * 7.1);
    puntos.push([
      x + (t - 0.5) * 0.33 + Math.cos(a) * 0.167 * radio,
      -0.48 + 0.218 * Math.sin(a) * radio + 0.22 * t,
      frente + 0.035 + 0.052 * Math.sin(t * 19 + 0.65),
    ]);
  }
  const xPoro = -1.94;
  const zPoro = 1.08;
  const yPoro = superficie(xPoro, zPoro);
  const tramos = [
    { trayecto: curva(puntos), radio: 0.041, segmentos: 96 },
    {
      trayecto: curva([
        puntos.at(-1), [-2.02, 0.03, frente + 0.012], [-2.12, 0.23, frente + 0.01], [-2.06, 0.43, frente + 0.01],
        [-2.13, 0.61, frente + 0.012], [-2.02, 0.78, frente + 0.012], [-2.06, 0.96, frente + 0.015],
        [-2.00, 1.12, frente + 0.014], [-1.96, 1.25, frente + 0.012],
        [-1.94, superficie(-1.94, frente) - 0.018, frente - 0.014], [xPoro, yPoro, zPoro],
      ]),
      radio: 0.027,
      segmentos: 40,
    },
  ];
  const glandula = new Group();
  glandula.add(tubos(tramos, arcilla(0xeae4da, { roughness: 0.67, sheen: 0 })));
  const boca = elipsoide(arcilla(0x7a5747), [xPoro, yPoro + 0.003, zPoro], [0.044, 0.009, 0.036]);
  glandula.add(boca);
  grupo.add(glandula);
  return [
    ...puntosEnTubos(glandula, tramos),
    { pieza: glandula, punto: (destino) => boca.getWorldPosition(destino) },
  ];
}

function crearMusculo(grupo) {
  const yInicio = 0.35;
  const xInicio = ejeFoliculo(yInicio) + perfilFoliculo(yInicio).radio * 0.99;
  const xSuperior = 1.77;
  const ySuperior = unionEpidermis(xSuperior, frente) - 0.026;
  const trayecto = curva([
    [xInicio, yInicio, frente + 0.026], [0.88, 0.403, frente + 0.053],
    [1.23, 0.54, frente + 0.074], [1.56, 0.72, frente + 0.069], [xSuperior, ySuperior, frente + 0.014],
  ]);
  const colorBanda = new Color(0xc62927);
  const colorFibra = new Color(0xff9b80);
  const colorInsercion = new Color(0xea6953);
  const lados = 32;
  const segmentos = 34;
  const musculo = mallaParametrica(lados, segmentos, (u, v) => {
    const centro = trayecto.getPoint(v);
    const tangente = trayecto.getTangent(v);
    const angulo = Math.PI * 2 * u;
    const ancho = 0.082 * Math.sin(Math.PI * v) ** 0.64 + 0.009;
    const fibra = 0.5 + 0.5 * Math.cos(angulo * 8 + 0.50 * Math.sin(v * 8) + v * 3.4);
    const lado = Math.sin(angulo) * ancho;
    return {
      x: centro.x - xSuperior - lado * tangente.y,
      y: centro.y + lado * tangente.x,
      z: centro.z + Math.cos(angulo) * ancho * 0.46,
      color: colorBanda.clone().lerp(colorFibra, fibra ** 4 * 0.88)
        .lerp(colorInsercion, 0.65 * (1 - MathUtils.smoothstep(v, 0.04, 0.26))
          + 0.76 * MathUtils.smoothstep(v, 0.80, 0.99)),
    };
  }, arcilla(0xffffff, { vertexColors: true }), true);
  musculo.position.x = xSuperior;
  grupo.add(musculo);
  return {
    anclajes: [0.86, 0.74, 0.96, 0.64, 0.55, 0.40, 0.30, 0.22, 0.14].map((v) => ({
      pieza: musculo,
      punto: (destino) => musculo.localToWorld(destino.fromBufferAttribute(
        musculo.geometry.attributes.position, Math.round(v * segmentos) * (lados + 1),
      )),
    })),
    ajustar: (estado) => {
      // La inserción superior queda fija mientras la inferior acompaña al folículo.
      musculo.scale.x = (xSuperior - desplazarFoliculo(xInicio, yInicio, estado)) / (xSuperior - xInicio);
    },
  };
}

function crearCorpusculo(grupo) {
  const claro = new Color(0xffedaa);
  const oscuro = new Color(0x9d6b43);
  const centro = new Color(0xf9c168);
  const corpusculo = mallaParametrica(36, 48, (u, v) => {
    const a = u * Math.PI * 2;
    const surco = (0.5 + 0.5 * Math.cos(Math.PI * 2 * v * 7)) ** 3;
    const irregular = 1 + 0.035 * Math.sin(a * 3 + v * 8);
    return {
      x: Math.cos(a) * 0.235 * v * irregular,
      y: Math.sin(a) * 0.315 * v * irregular,
      z: 0.035 * (1 - v ** 2) - 0.009 * surco,
      color: claro.clone().lerp(oscuro, 0.78 * surco + 0.14 * v)
        .lerp(centro, 1 - MathUtils.smoothstep(v, 0.05, 0.21)),
    };
  }, arcilla(0xffffff, { vertexColors: true, roughness: 0.68, sheen: 0.06 }), true);
  corpusculo.rotation.z = -0.53;
  corpusculo.position.set(2.19, -0.43, frente + 0.007);
  grupo.add(corpusculo);
  return [0, 1, 2, 3, 4].map((i) => ({
    pieza: corpusculo,
    punto: (destino) => {
      const angulo = i * Math.PI * 0.5;
      const radio = i === 0 ? 0 : 0.68;
      return corpusculo.localToWorld(destino.set(
        radio * 0.235 * Math.cos(angulo), radio * 0.315 * Math.sin(angulo), 0.017,
      ));
    },
  }));
}

function crearNervios(grupo) {
  const tramos = troncosNervios.flatMap((tronco, i) => {
    const lado = i === 0 ? 1 : -1;
    const principal = tronco.slice(0, 4).map(([x, y], j) =>
      [x, y, frente + [0.008, 0.069, -0.005, -0.01][j]]);
    const tallo = curva(principal);
    const origen = tallo.getPoint(0.31).toArray();
    const bifurcacion = [origen[0] + 0.22 * lado, -1.055, frente + 0.139];
    const rama = curva([origen, bifurcacion, [origen[0] + 0.44 * lado, -1.29, frente - 0.014]]);
    const raiz = curva([rama.getPoint(0.53).toArray(), [bifurcacion[0] + 0.12 * lado, -1.043, frente + 0.108],
      [origen[0] + 0.56 * lado, -0.948, frente - 0.034]]);
    return [
      { radio: 0.038, trayecto: tallo, segmentos: 22 },
      { radio: 0.027, trayecto: rama, segmentos: 12 },
      { radio: 0.020, trayecto: raiz, segmentos: 10 },
    ];
  });
  const nervios = tubos(tramos, arcilla(amarilloNervios, { roughness: 0.64, sheen: 0.035 }), 7);
  grupo.add(nervios);
  return puntosEnTubos(nervios, [tramos[0], tramos[3], tramos[1], tramos[4], tramos[2], tramos[5]]);
}

export function crearAnatomiaDermis() {
  const grupo = new Group();
  const sudoripara = crearSudoripara(grupo);
  const musculo = crearMusculo(grupo);
  const nervios = crearNervios(grupo);
  const corpusculos = crearCorpusculo(grupo);
  return {
    grupo,
    actualizarMusculo: musculo.ajustar,
    anclajes: { sudoripara, musculo: musculo.anclajes, nervios, corpusculos },
  };
}
