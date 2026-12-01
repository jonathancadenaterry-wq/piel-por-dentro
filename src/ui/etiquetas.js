import { Matrix4, Vector3 } from 'three';

const partes = [
  ['pelo', 'Pelo'],
  ['poro', 'Poro'],
  ['epidermis', 'Epidermis'],
  ['dermis', 'Dermis'],
  ['glandula', 'Glándula sebácea'],
  ['musculo', 'Músculo erector del pelo'],
  ['hipodermis', 'Hipodermis (grasa)'],
  ['foliculo', 'Folículo'],
  ['nervios', 'Nervios'],
  ['vasos', 'Vasos sanguíneos'],
  ['sudoripara', 'Glándula sudorípara'],
  ['corpusculos', 'Corpúsculos del tacto'],
];

const margen = 5;
const separaciones = [8, 22, 36, 50, 64, 78, 92, 106, 120, 134, 148, 162];
const muestrasPorPieza = {
  pelo: 9, poro: 5, epidermis: 10, dermis: 11, foliculo: 7, vasos: 10,
  musculo: 7, nervios: 6, glandula: 6, sudoripara: 8, hipodermis: 11, corpusculos: 5,
};
const sentidos = [[true, false], [true, true], [false, false], [false, true]];
const punto = new Vector3();
const proyectado = new Vector3();

function seCruzan(a, b) {
  return a.x < b.x + b.ancho + margen && a.x + a.ancho + margen > b.x
    && a.y < b.y + b.alto + margen && a.y + a.alto + margen > b.y;
}

function segmento(x, y, x2, y2) {
  return {
    x: Math.min(x, x2),
    y: Math.min(y, y2),
    ancho: Math.abs(x2 - x),
    alto: Math.abs(y2 - y),
  };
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

function envolvente(puntos) {
  const ordenados = puntos.sort((a, b) => a.x - b.x || a.y - b.y);
  const mitad = (orden) => {
    const borde = [];
    for (const c of orden) {
      while (borde.length >= 2) {
        const a = borde.at(-2);
        const b = borde.at(-1);
        if ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) > 0) break;
        borde.pop();
      }
      borde.push(c);
    }
    return borde.slice(0, -1);
  };
  return [...mitad(ordenados), ...mitad(ordenados.reverse())];
}

function proyectarSilueta(grupos, camara, ancho, alto) {
  const filas = contorno(alto);
  const columnas = contorno(ancho);
  for (const grupo of grupos) {
    const borde = envolvente(grupo.map((punto) => {
      proyectado.copy(punto).project(camara);
      return { x: (proyectado.x + 1) * ancho / 2, y: (1 - proyectado.y) * alto / 2 };
    }));
    for (const [i, a] of borde.entries()) {
      const b = borde[(i + 1) % borde.length];
      insertarBorde(filas, a.y, b.y, a.x, b.x);
      insertarBorde(columnas, a.x, b.x, a.y, b.y);
    }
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

function salidasDe(x, y, silueta) {
  const salidas = sentidos.map(([vertical, positivo]) => {
    const { minimo, maximo } = vertical ? silueta.columnas : silueta.filas;
    const normal = vertical ? y : x;
    const lateral = vertical ? x : y;
    const i = Math.round(lateral);
    const dentro = normal >= minimo[i] && normal <= maximo[i];
    const distancia = dentro ? (positivo ? maximo[i] - normal : normal - minimo[i]) : 0;
    return { vertical, signo: positivo ? 1 : -1, distancia, normal, lateral };
  });
  const minima = Math.min(...salidas.map(({ distancia }) => distancia));
  // Un píxel y medio de tolerancia permite empates en bordes antialiasados.
  return salidas.filter(({ distancia }) => distancia <= minima + 1.5);
}

function buscarPosiciones(etiqueta, ancla, preferencia, limite, silueta, abertura, interfaz, opciones) {
  const { id, ancho, alto } = etiqueta;
  const { x, y } = ancla;
  const salidas = salidasDe(x, y, silueta);
  const excluirAbertura = id !== 'foliculo' && id !== 'poro' && id !== 'pelo';

  function considerar(cx, cy) {
    if (cx < limite.izquierda || cy < limite.arriba || cx + ancho > limite.derecha || cy + alto > limite.abajo) return;
    const caja = { x: cx, y: cy, ancho, alto };
    if (interfaz.some((zona) => seCruzan(caja, zona)) || pisaBloque(caja, silueta)) return;

    for (const { vertical, signo, distancia, normal, lateral } of salidas) {
      const punto = (n, l) => vertical ? [l, n] : [n, l];
      const minLateral = vertical ? cx : cy;
      const maxLateral = minLateral + (vertical ? ancho : alto);
      const minNormal = vertical ? cy : cx;
      const maxNormal = minNormal + (vertical ? alto : ancho);
      const recto = lateral >= minLateral && lateral <= maxLateral;
      const borde = normal + signo * (distancia + 0.65);
      const haciaCaja = signo === 1 ? minNormal : maxNormal;
      const desde = Math.max(minNormal + 0.4, signo === 1 ? borde : -Infinity);
      const hasta = Math.min(maxNormal - 0.4, signo === -1 ? borde : Infinity);
      const codos = recto ? [haciaCaja] : desde <= hasta
        ? [...new Set([desde, hasta, (desde + hasta) / 2])] : [];
      const extremo = lateral < minLateral ? minLateral : maxLateral;

      for (const codo of codos) {
        if ((codo - borde) * signo < 0) continue;
        let costo = Math.abs(codo - normal) + 7 * distancia + preferencia * 3;
        if (!recto) costo += Math.abs(extremo - lateral) + 7;
        if (id === 'hipodermis' && cy < y - alto) costo += 32;
        // Se conservan rutas hacia zonas distintas para poder recolocar otros rótulos.
        const zona = [Math.round(cx / 17), Math.round(cy / 15), vertical, Math.round(lateral / 13)].join(',');
        if (costo >= (opciones.get(zona)?.costo ?? Infinity)) continue;
        const primero = segmento(x, y, ...punto(codo, lateral));
        if (longitudEnBloque(primero, silueta) > distancia + 1.5
          || (excluirAbertura && longitudEnBloque(primero, abertura) > 1.5)) continue;
        const tramos = [primero];
        if (!recto) {
          const segundo = segmento(...punto(codo, lateral), ...punto(codo, extremo));
          if (longitudEnBloque(segundo, silueta) > 0) continue;
          tramos.push(segundo);
        }
        if (tramos.some((tramo) => interfaz.some((otra) => seCruzan(tramo, otra)))) continue;
        opciones.set(zona, { caja, tramos, costo, ancla });
      }
    }
  }

  for (const [vertical, positivo] of sentidos) {
    const { minimo, maximo } = vertical ? silueta.columnas : silueta.filas;
    const lateral = vertical ? x : y;
    const anchoCaja = vertical ? ancho : alto;
    const fondoCaja = vertical ? alto : ancho;
    const desde = vertical ? limite.izquierda : limite.arriba;
    const hasta = (vertical ? limite.derecha : limite.abajo) - anchoCaja;
    const normalMin = vertical ? limite.arriba : limite.izquierda;
    const normalMax = vertical ? limite.abajo : limite.derecha;
    const borde = positivo ? maximo : minimo;
    const posiciones = new Set([lateral - anchoCaja / 2, lateral - 8, lateral - anchoCaja + 8]
      .map((v) => Math.min(hasta, Math.max(desde, v))));
    for (let v = desde; v < hasta; v += 12) posiciones.add(v);
    posiciones.add(hasta);
    for (const lateralCaja of posiciones) {
      let salida = positivo ? -Infinity : Infinity;
      const inicio = Math.max(0, Math.floor(lateralCaja - 3));
      const fin = Math.min(borde.length - 1, Math.ceil(lateralCaja + anchoCaja + 3));
      for (let i = inicio; i <= fin; i++) salida = positivo ? Math.max(salida, borde[i]) : Math.min(salida, borde[i]);
      if (!Number.isFinite(salida)) salida = vertical ? y : x;
      for (const espacio of separaciones) {
        const normalCaja = positivo
          ? Math.max(normalMin, salida + espacio)
          : Math.min(normalMax - fondoCaja, salida - espacio - fondoCaja);
        if (positivo ? normalCaja + fondoCaja > normalMax : normalCaja < normalMin) break;
        if (vertical) considerar(lateralCaja, normalCaja);
        else considerar(normalCaja, lateralCaja);
      }
    }
  }
}

function obstruye(a, b) {
  return seCruzan(a.caja, b.caja) || a.tramos.some((tramo) => seCruzan(tramo, b.caja))
    || b.tramos.some((tramo) => seCruzan(tramo, a.caja));
}

function filtrarCompatibles(opcion, rotulos) {
  return rotulos.map(({ id, opciones }) => ({
    id, opciones: opciones.filter((otra) => !obstruye(opcion, otra)),
  }));
}

function repartirOpciones(ordenadas) {
  const zonas = new Map();
  for (const opcion of ordenadas) {
    const { x, y } = opcion.caja;
    const zona = `${Math.floor(x / 36)},${Math.floor(y / 28)}`;
    if (!zonas.has(zona)) zonas.set(zona, []);
    const candidatas = zonas.get(zona);
    if (candidatas.length < 3) candidatas.push(opcion);
  }
  return [...new Set([...zonas.values()].flat().concat(ordenadas.slice(0, 80)))];
}

function acomodar(rotulos) {
  const visibles = rotulos.filter(({ opciones }) => opciones.length);
  const primeras = visibles.map(({ id, opciones }) => ({ id, opciones: opciones.slice(0, 160) }));
  const colocados = new Map();
  let mejor = new Map();
  let intentos = 144;

  function probar(pendientes, completos, reservarEspacio = false) {
    if (colocados.size > mejor.size) mejor = new Map(colocados);
    if (!pendientes.length || colocados.size + pendientes.length <= mejor.size || --intentos < 0) return;
    // Se ubica primero el rótulo que tiene menos alternativas en el espacio disponible.
    pendientes.sort((a, b) => a.opciones.length - b.opciones.length);
    const [{ id, opciones }, ...resto] = pendientes;
    const orden = [];
    for (const opcion of opciones) {
      let cruces = 0;
      for (const otra of colocados.values()) {
        if (opcion.tramos.some((a) => otra.tramos.some((b) => seCruzan(a, b)))) cruces++;
      }
      let costo = opcion.costo + cruces * 52;
      let alternativas;
      if (reservarEspacio) {
        alternativas = filtrarCompatibles(opcion, resto);
        if (alternativas.some(({ opciones }) => !opciones.length)) continue;
        // Con poco espacio, se prefieren rutas que dejen alternativas a los demás rótulos.
        costo -= 65 * alternativas.reduce((suma, { opciones }) => suma + Math.log1p(opciones.length), 0);
      }
      orden.push({ opcion, costo, alternativas });
    }
    orden.sort((a, b) => a.costo - b.costo);
    for (const { opcion, alternativas } of orden) {
      const compatibles = alternativas ?? filtrarCompatibles(opcion, resto);
      if (completos && compatibles.some(({ opciones }) => !opciones.length)) continue;
      colocados.set(id, opcion);
      probar(compatibles.filter(({ opciones }) => opciones.length), completos, reservarEspacio);
      colocados.delete(id);
      if (mejor.size === visibles.length || intentos < 0) return;
    }
    if (!completos) probar(resto, false);
  }

  probar(primeras, true);
  if (mejor.size < visibles.length) {
    // Muchas rutas cortas pueden competir por el mismo rincón al girar la maqueta.
    // En ese caso se recuperan rutas hacia otras zonas, con las mismas reglas de trazado.
    intentos = 144;
    const repartidas = visibles.map(({ id, opciones }) => ({ id, opciones: repartirOpciones(opciones) }));
    probar(repartidas, true, true);
  }
  if (mejor.size < visibles.length) {
    intentos = 72;
    probar(primeras, false);
  }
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
    for (const { elemento } of etiquetas) elemento.hidden = true;
    lista.hidden = !visible;
    medir = true;
  }

  function actualizar(camara, anclajes, esVisible, cambiaGeometria, contornos) {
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

    const { exterior, abertura: puntosAbertura } = contornos();
    const silueta = proyectarSilueta(exterior, camara, ancho, alto);
    const abertura = proyectarSilueta([puntosAbertura], camara, ancho, alto);
    for (const etiqueta of etiquetas) {
      etiqueta.anclajes = [];
      for (const { pieza, punto: ubicar } of anclajes[etiqueta.id]) {
        ubicar(punto);
        proyectado.copy(punto).project(camara);
        const x = (proyectado.x + 1) * ancho / 2;
        const y = (1 - proyectado.y) * alto / 2;
        if (Math.abs(proyectado.z) > 1 || x < 0 || x > ancho || y < 0 || y > alto
          || etiqueta.anclajes.some((otro) => Math.hypot(x - otro.x, y - otro.y) < 8)
          || interfaz.some((zona) => x > zona.x && x < zona.x + zona.ancho && y > zona.y && y < zona.y + zona.alto)
          || !esVisible(camara, punto, pieza)) continue;
        etiqueta.anclajes.push({ x, y });
        if (etiqueta.anclajes.length === muestrasPorPieza[etiqueta.id]) break;
      }
    }

    const posiciones = acomodar(etiquetas.map((etiqueta) => {
      const opciones = new Map();
      for (const [preferencia, ancla] of etiqueta.anclajes.entries()) {
        buscarPosiciones(etiqueta, ancla, preferencia, limite, silueta, abertura, interfaz, opciones);
      }
      return { id: etiqueta.id, opciones: [...opciones.values()].sort((a, b) => a.costo - b.costo) };
    }));
    for (const { id, elemento, texto, punto, lineas } of etiquetas) {
      const posicion = posiciones.get(id);
      elemento.hidden = !posicion;
      if (!posicion) continue;
      const { caja, tramos, ancla } = posicion;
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
