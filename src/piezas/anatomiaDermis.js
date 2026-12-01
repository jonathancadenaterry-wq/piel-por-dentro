import { Color, Group, MathUtils } from 'three';
import { superficie, unionEpidermis } from './bloque.js';
import { arcilla, curva, elipsoide, mallaParametrica, tubos } from './formas.js';
import { ensancharFoliculo, fondoPiel } from './perfilFoliculo.js';

const frente = fondoPiel;

function puntosEnTubos(pieza, tramos) {
  return tramos.flatMap(({ trayecto }) => [0.4, 0.65, 0.18, 0.88].map((t) => ({
    pieza,
    punto: (destino) => pieza.localToWorld(trayecto.getPoint(t, destino)),
  })));
}

function crearSudoripara(grupo) {
  const x = -2.33;
  const puntos = [];
  for (let i = 0; i <= 60; i++) {
    const t = i / 60;
    const a = t * Math.PI * 8.5;
    const radio = 0.75 + 0.25 * Math.sin(t * 5.1 + 0.22);
    puntos.push([
      x + Math.cos(a) * 0.235 * radio + 0.076 * Math.sin(t * 11),
      -0.26 + 0.245 * Math.sin(a) * radio + 0.25 * t,
      frente + 0.071 + 0.074 * Math.sin(t * 17 + 0.8),
    ]);
  }
  const xPoro = -2.08;
  const zPoro = 1.06;
  const yPoro = superficie(xPoro, zPoro);
  const tramos = [
    { trayecto: curva(puntos), radio: 0.038, segmentos: 118 },
    {
      trayecto: curva([
        puntos.at(-1), [-2.22, 0.26, frente + 0.03], [-2.29, 0.44, frente + 0.01],
        [-2.18, 0.61, frente + 0.019], [-2.24, 0.78, frente + 0.025], [-2.16, 0.96, frente + 0.03],
        [-2.18, 1.12, frente + 0.014], [-2.11, 1.25, frente + 0.012],
        [-2.11, superficie(-2.11, frente) - 0.018, frente - 0.014], [xPoro, yPoro, zPoro],
      ]),
      radio: 0.027,
      segmentos: 40,
    },
  ];
  const glandula = new Group();
  glandula.add(tubos([tramos[0]], arcilla(0xa97062, { roughness: 0.57 })));
  glandula.add(tubos([tramos[1]], arcilla(0xac7661)));
  const boca = elipsoide(arcilla(0x9a6254), [xPoro, yPoro + 0.003, zPoro], [0.044, 0.009, 0.036]);
  glandula.add(boca);
  grupo.add(glandula);
  return [
    ...puntosEnTubos(glandula, tramos),
    { pieza: glandula, punto: (destino) => boca.getWorldPosition(destino) },
  ];
}

function crearMusculo(grupo) {
  const xInicio = 0.91;
  const yInicio = 0.27;
  const xSuperior = 2.02;
  const ySuperior = unionEpidermis(xSuperior, frente) - 0.018;
  const trayecto = curva([
    [xInicio, yInicio, frente + 0.026], [1.16, 0.37, frente + 0.103],
    [1.51, 0.53, frente + 0.087], [1.83, 0.72, frente + 0.061], [xSuperior, ySuperior, frente + 0.014],
  ]);
  const colorBanda = new Color(0xad5f61);
  const colorFibra = new Color(0xe5a19a);
  const colorInsercion = new Color(0xe0b2a2);
  const lados = 20;
  const segmentos = 34;
  const musculo = mallaParametrica(lados, segmentos, (u, v) => {
    const centro = trayecto.getPoint(v);
    const tangente = trayecto.getTangent(v);
    const angulo = Math.PI * 2 * u;
    const ancho = 0.13 * Math.sin(Math.PI * v) ** 0.64 + 0.009;
    const fibra = 0.5 + 0.5 * Math.cos(angulo * 6 + 0.35 * Math.sin(v * 8));
    const lado = Math.sin(angulo) * ancho;
    return {
      x: centro.x - xSuperior - lado * tangente.y,
      y: centro.y + lado * tangente.x,
      z: centro.z + Math.cos(angulo) * ancho * 0.46,
      color: colorBanda.clone().lerp(colorFibra, fibra * 0.35)
        .lerp(colorInsercion, 0.72 * (1 - MathUtils.smoothstep(v, 0.04, 0.32))
          + 0.77 * MathUtils.smoothstep(v, 0.70, 0.99)),
    };
  }, arcilla(0xffffff, { vertexColors: true }), true);
  musculo.position.x = xSuperior;
  grupo.add(musculo);
  return {
    anclajes: [0.99, 0.94, 0.86, 0.74, 0.64, 0.55, 0.40, 0.30, 0.22, 0.14].flatMap((v) => [3, 0].map((lado) => ({
      pieza: musculo,
      punto: (destino) => musculo.localToWorld(destino.fromBufferAttribute(
        musculo.geometry.attributes.position, Math.round(v * segmentos) * (lados + 1) + lado,
      )),
    }))),
    ajustar: ({ dilatacion }) => {
      // La inserción superior queda fija mientras la inferior acompaña al folículo.
      musculo.scale.x = 1 - dilatacion * ensancharFoliculo(xInicio, yInicio) / (xSuperior - xInicio);
    },
  };
}

const receptores = [
  [-2.78, 0.84, 0.066, 0.108, -0.19],
  [-1.70, 0.82, 0.070, 0.103, 0.21],
  [2.60, 0.88, 0.067, 0.108, -0.19],
  [2.62, -0.40, 0.186, 0.234, -0.58],
];

function crearCorpusculos(grupo) {
  const ligero = new Color(0xf0cf9f);
  const oscuro = new Color(0xb28460);
  const material = arcilla(0xffffff, { vertexColors: true });
  const piezas = [];
  for (const [x, y, rx, ry, rotacion] of receptores) {
    const profundo = rx > 0.1;
    const corpusculo = mallaParametrica(26, 38, (u, v) => {
      const a = u * Math.PI * 2;
      const h = 1 - v ** 2;
      const capas = 0.5 + 0.5 * Math.cos(Math.PI * 2 * v ** 1.08 * (profundo ? 6 : 3));
      return {
        x: Math.cos(a) * rx * v,
        y: Math.sin(a) * ry * v,
        z: h * (profundo ? 0.11 : 0.065) + 0.009 * h * capas,
        color: ligero.clone().lerp(oscuro, 0.10 + 0.63 * capas ** 2 + 0.25 * v ** 8),
      };
    }, material, true);
    corpusculo.rotation.z = rotacion;
    corpusculo.position.set(x, Math.min(y, unionEpidermis(x, frente) - ry * 0.83), frente + 0.019);
    grupo.add(corpusculo);
    piezas.push(corpusculo);
  }
  return [3, 0, 2, 1].map((i) => {
    const pieza = piezas[i];
    return { pieza, punto: (destino) => pieza.getWorldPosition(destino) };
  });
}

function crearNervios(grupo) {
  const trayectos = [
    [0.043, [[-3.00, -1.27, 0.09], [-2.88, -1.06, 0.10], [-2.74, -0.80, 0.10], [-2.88, -0.60, 0.05], [-2.93, -0.24, 0.073], [-2.81, 0.02, 0.04], [-2.87, 0.36, 0.075], [-2.77, 0.74, 0.034]]],
    [0.026, [[-2.87, 0.36, 0.075], [-2.63, 0.52, 0.06], [-2.44, 0.49, 0.075], [-2.24, 0.60, 0.047], [-1.91, 0.64, 0.075], [-1.71, 0.76, 0.04]]],
    [0.018, [[-2.93, -0.24, 0.073], [-2.73, -0.08, 0.065], [-2.55, -0.01, 0.02]]],
    [0.021, [[-2.74, -0.80, 0.10], [-2.54, -0.72, 0.12], [-2.30, -0.73, 0.12], [-2.20, -0.98, 0.085]]],
    [0.042, [[2.08, -1.48, 0.065], [2.10, -1.19, 0.13], [2.18, -0.95, 0.13], [2.13, -0.73, 0.13], [2.36, -0.62, 0.065], [2.53, -0.55, 0.054]]],
    [0.027, [[2.36, -0.62, 0.065], [2.63, -0.67, 0.09], [2.92, -0.45, 0.063], [2.98, -0.13, 0.10], [2.88, 0.19, 0.045], [2.94, 0.55, 0.065], [2.61, 0.81, 0.06]]],
    [0.017, [[2.88, 0.19, 0.045], [2.67, 0.30, 0.05], [2.58, 0.49, 0.04]]],
    [0.022, [[2.18, -0.95, 0.13], [2.37, -1.00, 0.14], [2.68, -1.05, 0.14], [2.87, -1.29, 0.14]]],
  ];
  const tramos = trayectos.map(([radio, puntos]) => ({
    radio, trayecto: curva(puntos.map(([x, y, z]) => [x, y, frente + z])),
  }));
  const nervios = tubos(tramos, arcilla(0xc89e44, { roughness: 0.57 }));
  grupo.add(nervios);
  return [
    ...[[4, 0.27], [5, 0.54], [0, 0.21]].map(([tramo, t]) => ({
      pieza: nervios,
      punto: (destino) => nervios.localToWorld(tramos[tramo].trayecto.getPoint(t, destino)),
    })),
    ...puntosEnTubos(nervios, tramos),
  ];
}

export function crearAnatomiaDermis() {
  const grupo = new Group();
  const sudoripara = crearSudoripara(grupo);
  const musculo = crearMusculo(grupo);
  const nervios = crearNervios(grupo);
  const corpusculos = crearCorpusculos(grupo);
  return {
    grupo,
    actualizarMusculo: musculo.ajustar,
    anclajes: { sudoripara, musculo: musculo.anclajes, nervios, corpusculos },
  };
}
