import { Matrix4, Vector3 } from 'three';

const partes = [
  ['poro', 'Poro'],
  ['musculo', 'Músculo erector del pelo'],
  ['glandula', 'Glándula sebácea'],
  ['pelo', 'Pelo'],
  ['hipodermis', 'Hipodermis (grasa)'],
  ['foliculo', 'Folículo'],
  ['dermis', 'Dermis'],
  ['epidermis', 'Epidermis'],
  ['sudoripara', 'Glándula sudorípara'],
  ['corpusculos', 'Corpúsculos del tacto'],
  ['nervios', 'Nervios'],
  ['vasos', 'Vasos sanguíneos'],
];

const margen = 5;
const separaciones = [8, 22, 36, 50, 64, 78, 92, 106, 120, 134, 148, 162];
const muestrasPorPieza = { foliculo: 4, vasos: 3, musculo: 6, glandula: 8, nervios: 3 };
const entradasCortas = new Set(['glandula', 'musculo']);
const ordenHorizontal = [
  'poro', 'glandula', 'musculo', 'pelo', 'hipodermis', 'foliculo', 'sudoripara',
  'epidermis', 'dermis', 'nervios', 'corpusculos', 'vasos',
];
const punto = new Vector3();
const proyectado = new Vector3();

function seCruzan(a, b, espacio = margen) {
  return a.x < b.x + b.ancho + espacio && a.x + a.ancho + espacio > b.x
    && a.y < b.y + b.alto + espacio && a.y + a.alto + espacio > b.y;
}

function segmento(x, y, x2, y2) {
  return {
    x: Math.min(x, x2),
    y: Math.min(y, y2),
    ancho: Math.abs(x2 - x),
    alto: Math.abs(y2 - y),
  };
}

function conector(x, y, caja, vertical) {
  if (vertical) {
    const yCaja = y < caja.y ? caja.y : caja.y + caja.alto;
    if (x >= caja.x && x <= caja.x + caja.ancho) return [segmento(x, y, x, yCaja)];
    const codo = caja.y + caja.alto / 2;
    return [segmento(x, y, x, codo), segmento(x, codo, x < caja.x ? caja.x : caja.x + caja.ancho, codo)];
  }
  const xCaja = x < caja.x ? caja.x : caja.x + caja.ancho;
  if (y >= caja.y && y <= caja.y + caja.alto) return [segmento(x, y, xCaja, y)];
  const codo = caja.x + caja.ancho / 2;
  return [segmento(x, y, codo, y), segmento(codo, y, codo, y < caja.y ? caja.y : caja.y + caja.alto)];
}

function contorno(tamano) {
  return {
    minimo: new Float32Array(Math.ceil(tamano) + 1).fill(Infinity),
    maximo: new Float32Array(Math.ceil(tamano) + 1).fill(-Infinity),
  };
}

function insertarBorde(limites, a, b, c, d) {
  if (a === b) return;
  const inicio = Math.max(0, Math.ceil(Math.min(a, b)));
  const fin = Math.min(limites.minimo.length - 1, Math.floor(Math.max(a, b)));
  for (let i = inicio; i <= fin; i++) {
    const j = c + (d - c) * (i - a) / (b - a);
    limites.minimo[i] = Math.min(limites.minimo[i], j);
    limites.maximo[i] = Math.max(limites.maximo[i], j);
  }
}

function proyectarSilueta(aristas, camara, ancho, alto) {
  const filas = contorno(alto);
  const columnas = contorno(ancho);
  for (const arista of aristas) {
    const [a, b] = arista.map((esquina) => {
      proyectado.copy(esquina).project(camara);
      return { x: (proyectado.x + 1) * ancho / 2, y: (1 - proyectado.y) * alto / 2 };
    });
    insertarBorde(filas, a.y, b.y, a.x, b.x);
    insertarBorde(columnas, a.x, b.x, a.y, b.y);
  }
  return { filas, columnas };
}

function pisaBloque(caja, { filas }) {
  const margenSilueta = 3;
  for (let y = Math.max(0, Math.floor(caja.y - margenSilueta));
    y <= Math.min(filas.minimo.length - 1, Math.ceil(caja.y + caja.alto + margenSilueta)); y++) {
    if (caja.x < filas.maximo[y] + margenSilueta && caja.x + caja.ancho > filas.minimo[y] - margenSilueta) return true;
  }
  return false;
}

function longitudEnBloque(tramo, { filas, columnas }) {
  const vertical = tramo.ancho === 0;
  const i = Math.round(vertical ? tramo.x : tramo.y);
  const { minimo, maximo } = vertical ? columnas : filas;
  const inicio = vertical ? tramo.y : tramo.x;
  const largo = vertical ? tramo.alto : tramo.ancho;
  return Math.max(0, Math.min(inicio + largo, maximo[i]) - Math.max(inicio, minimo[i]));
}

function colocar(etiqueta, limite, ocupados, conectores, silueta, interfaz) {
  const { id, x, y, ancho, alto } = etiqueta;
  const acortarEntrada = entradasCortas.has(id);
  let mejor;
  let menorCosto = Infinity;

  function considerarTramos(caja, tramos) {
    const recorrido = tramos.reduce((largo, tramo) => largo + tramo.ancho + tramo.alto, 0);
    const dentro = longitudEnBloque(tramos[0], silueta);
    if (tramos[1] && longitudEnBloque(tramos[1], silueta) > 0.01) return;
    let costo = recorrido + dentro * (acortarEntrada ? 14 : 5) + (tramos.length - 1) * 7;
    if (!acortarEntrada) costo += Math.max(0, dentro - 75) ** 2 * 0.11;
    if (id === 'hipodermis' && caja.y < y - alto) costo += 30;
    // En vertical se reserva sitio para el rótulo de la glándula debajo del músculo.
    if (id === 'musculo' && ancho <= 128 && tramos[0].ancho === 0 && caja.y < y) {
      const fuera = tramos[0].alto - dentro;
      costo += Math.max(0, 2 * alto - fuera) * 2;
    }
    if (costo >= menorCosto || tramos.some((tramo) => interfaz.some((zona) => seCruzan(tramo, zona)))) return;
    if (tramos.some((tramo) => ocupados.some((otra) => seCruzan(tramo, otra, 1)))) {
      if (acortarEntrada) return;
      costo += 340;
    }
    for (const otro of conectores) {
      if (!otro.tramos.some((tramo) => seCruzan(caja, tramo, 1))) continue;
      if (otro.acortarEntrada) return;
      costo += 340;
    }
    if (tramos.some((tramo) => conectores.some((otro) => otro.tramos.some((segundo) => seCruzan(tramo, segundo))))) costo += 56;
    if (costo < menorCosto) {
      menorCosto = costo;
      mejor = { caja, tramos, costo, acortarEntrada };
    }
  }

  function considerar(cx, cy, vertical) {
    if (cx < limite.izquierda || cy < limite.arriba || cx + ancho > limite.derecha || cy + alto > limite.abajo) return;
    const caja = { x: cx, y: cy, ancho, alto };
    if (ocupados.some((otra) => seCruzan(caja, otra)) || pisaBloque(caja, silueta)) return;
    considerarTramos(caja, conector(x, y, caja, vertical));
    if (!acortarEntrada || !vertical || (y >= cy && y <= cy + alto)) return;

    // Si el rótulo no cabe en el margen, la línea puede girar junto al borde del bloque.
    const fila = Math.round(y);
    const izquierda = silueta.filas.minimo[fila];
    const derecha = silueta.filas.maximo[fila];
    const haciaDerecha = derecha - x < x - izquierda;
    const codo = haciaDerecha ? cx + ancho - 1 : cx + 1;
    if (haciaDerecha ? codo <= derecha : codo >= izquierda) return;
    const yCaja = cy > y ? cy : cy + alto;
    considerarTramos(caja, [segmento(x, y, codo, y), segmento(codo, y, codo, yCaja)]);
  }

  function buscar(vertical, positivo) {
    const { minimo, maximo } = vertical ? silueta.columnas : silueta.filas;
    const normal = vertical ? y : x;
    const lateral = vertical ? x : y;
    const anchoCaja = vertical ? ancho : alto;
    const fondoCaja = vertical ? alto : ancho;
    const desde = vertical ? limite.izquierda : limite.arriba;
    const hasta = (vertical ? limite.derecha : limite.abajo) - anchoCaja;
    const normalMin = vertical ? limite.arriba : limite.izquierda;
    const normalMax = vertical ? limite.abajo : limite.derecha;
    const borde = positivo ? maximo : minimo;
    // El centro y los extremos del rótulo prueban recorridos rectos antes de doblar.
    const preferidos = [lateral - anchoCaja / 2, lateral - 8, lateral - anchoCaja + 8];
    const posiciones = new Set(preferidos.map((v) => Math.min(hasta, Math.max(desde, v))));
    for (let v = desde; v < hasta; v += 12) posiciones.add(v);
    posiciones.add(hasta);
    for (const lateralCaja of posiciones) {
      const finCaja = lateralCaja + anchoCaja;
      let salida = normal;
      const inicio = Math.max(0, Math.floor(Math.min(lateralCaja, lateral)));
      const fin = Math.min(borde.length - 1, Math.ceil(Math.max(finCaja, lateral)));
      for (let i = inicio; i <= fin; i++) {
        salida = positivo ? Math.max(salida, borde[i]) : Math.min(salida, borde[i]);
      }
      for (const espacio of separaciones) {
        const normalCaja = salida + (positivo ? espacio : -espacio - fondoCaja);
        if (positivo ? normalCaja + fondoCaja > normalMax : normalCaja < normalMin) break;
        if (vertical) considerar(lateralCaja, normalCaja, true);
        else considerar(normalCaja, lateralCaja, false);
      }
    }
  }

  buscar(true, false);
  buscar(true, true);
  buscar(false, false);
  buscar(false, true);
  return mejor;
}

export function crearEtiquetas(lista, titulo, controles) {
  const etiquetas = partes.map(([id, nombre]) => {
    const elemento = document.createElement('li');
    const texto = document.createElement('span');
    const punto = document.createElement('span');
    const lineas = Array.from({ length: 2 }, () => document.createElement('span'));
    texto.className = 'etiqueta-texto';
    if (id === 'hipodermis') texto.classList.add('etiqueta-hipodermis');
    if (id === 'musculo') texto.classList.add('etiqueta-musculo');
    texto.textContent = nombre;
    punto.className = 'etiqueta-punto';
    punto.setAttribute('aria-hidden', 'true');
    for (const linea of lineas) {
      linea.className = 'etiqueta-linea';
      linea.setAttribute('aria-hidden', 'true');
    }
    elemento.append(...lineas, punto, texto);
    lista.append(elemento);
    return { id, elemento, texto, punto, lineas };
  });
  const etiquetasHorizontales = ordenHorizontal.map((id) => etiquetas.find((etiqueta) => etiqueta.id === id));
  let ancho;
  let alto;
  let limite;
  let interfaz;
  let ultimoTitulo;
  let medir = true;
  const ultimaVista = new Matrix4();
  const ultimaProyeccion = new Matrix4();
  const observador = new ResizeObserver(() => { medir = true; });
  observador.observe(lista.parentElement);
  observador.observe(titulo);
  observador.observe(controles);

  const rangoTitulo = document.createRange();
  const botones = controles.querySelectorAll('.opciones button, #selector');
  function mostrar(visible) {
    lista.hidden = !visible;
    medir = true;
  }

  function actualizar(camara, anclajes, esVisible, cambiaGeometria, aristas) {
    if (titulo.textContent !== ultimoTitulo) medir = true;
    if (lista.hidden || (!medir && !cambiaGeometria && ultimaVista.equals(camara.matrixWorld)
      && ultimaProyeccion.equals(camara.projectionMatrix))) return;
    ultimaVista.copy(camara.matrixWorld);
    ultimaProyeccion.copy(camara.projectionMatrix);
    if (medir) {
      const vista = lista.getBoundingClientRect();
      ancho = vista.width;
      alto = vista.height;
      const { paddingLeft, paddingRight } = getComputedStyle(lista);
      limite = {
        izquierda: parseFloat(paddingLeft),
        derecha: ancho - parseFloat(paddingRight),
        arriba: titulo.getBoundingClientRect().bottom - vista.top + margen,
        abajo: controles.getBoundingClientRect().top - vista.top - margen,
      };
      ultimoTitulo = titulo.textContent;
      rangoTitulo.selectNodeContents(titulo);
      interfaz = [...rangoTitulo.getClientRects(), ...Array.from(botones, (boton) => boton.getBoundingClientRect())]
        .map(({ left, top, width, height }) => ({
          x: left - vista.left, y: top - vista.top, ancho: width, alto: height,
        }));
      for (const { elemento } of etiquetas) elemento.hidden = false;
      for (const etiqueta of etiquetas) {
        etiqueta.ancho = etiqueta.texto.offsetWidth;
        etiqueta.alto = etiqueta.texto.offsetHeight;
      }
      medir = false;
    }

    const silueta = proyectarSilueta(aristas, camara, ancho, alto);
    for (const etiqueta of etiquetas) {
      etiqueta.anclajes = [];
      for (const { pieza, punto: ubicar } of anclajes[etiqueta.id]) {
        ubicar(punto);
        proyectado.copy(punto).project(camara);
        const x = (proyectado.x + 1) * ancho / 2;
        const y = (1 - proyectado.y) * alto / 2;
        if (Math.abs(proyectado.z) > 1 || x < 0 || x > ancho || y < 0 || y > alto
          || interfaz.some((zona) => x > zona.x && x < zona.x + zona.ancho && y > zona.y && y < zona.y + zona.alto)
          || !esVisible(camara, punto, pieza)) continue;
        etiqueta.anclajes.push({ x, y });
        if (etiqueta.anclajes.length === (muestrasPorPieza[etiqueta.id] ?? 2)) break;
      }
    }

    const ocupados = [];
    const conectores = [];
    for (const etiqueta of ancho > alto ? etiquetasHorizontales : etiquetas) {
      let posicion;
      let ancla;
      let menorCosto = Infinity;
      for (const [preferencia, { x, y }] of etiqueta.anclajes.entries()) {
        const candidata = colocar({ ...etiqueta, x, y }, limite, ocupados, conectores, silueta, interfaz);
        const costo = (candidata?.costo ?? Infinity)
          + preferencia * (entradasCortas.has(etiqueta.id) ? 2 : 22);
        if (costo >= menorCosto) continue;
        posicion = candidata;
        menorCosto = costo;
        ancla = { x, y };
      }
      const { elemento, texto, punto, lineas } = etiqueta;
      elemento.hidden = !posicion;
      if (!posicion) continue;
      const { caja, tramos } = posicion;
      ocupados.push(caja);
      conectores.push(posicion);
      texto.style.transform = `translate(${caja.x}px, ${caja.y}px)`;
      punto.style.transform = `translate(${ancla.x}px, ${ancla.y}px)`;
      for (const [i, linea] of lineas.entries()) {
        const tramo = tramos[i];
        linea.hidden = !tramo;
        if (!tramo) continue;
        linea.style.transform = `translate(${tramo.x}px, ${tramo.y}px)`;
        linea.style.width = `${Math.max(1, tramo.ancho)}px`;
        linea.style.height = `${Math.max(1, tramo.alto)}px`;
      }
    }
  }

  return { mostrar, actualizar };
}
