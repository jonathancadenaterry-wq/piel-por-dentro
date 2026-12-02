import { Matrix4, Vector3 } from 'three';
import { pasos } from '../contenido/pasos.js';

const anatomia = [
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
const partesDelProceso = [
  ['sebo', 'Sebo'],
  ['escamas', 'Células muertas'],
  ['puntoNegro', 'Punto negro'],
  ['bacterias', 'Bacterias'],
  ['espinilla', 'Espinilla'],
  ['ruptura', 'Ruptura del folículo'],
  ['inflamacion', 'Inflamación'],
  ['pus', 'Pus'],
];
const capasDelEscalon = [
  ['cornea', 'Capa córnea'],
  ['granulosa', 'Capa granulosa'],
  ['espinosa', 'Capa espinosa'],
  ['basal', 'Capa basal'],
  ['papilas', 'Papilas de la dermis'],
];

const nombresEnfoque = new Set(['foliculo', 'glandula', 'poro', 'pelo']);
const nombresFijos = new Set(anatomia.map(([id]) => id));
const nombresEscalon = new Set(capasDelEscalon.map(([id]) => id));
const ordenCapas = ['epidermis', 'dermis', 'hipodermis'];
const margen = 4;
const separacionPuntos = 12.05;
// El contorno se mide en filas y columnas de un píxel.
const toleranciaBorde = 1.5;
const huecos = Array.from({ length: 27 }, (_, i) => 8 * (i + 1));
const separaciones = [8, 22, 36, 50, 64, 78, 92, 106, 120, 134, 148, 162];
const muestrasPorPieza = {
  pelo: 9, poro: 5, epidermis: 10, dermis: 11, foliculo: 7, vasos: 10,
  musculo: 7, nervios: 6, glandula: 6, sudoripara: 8, hipodermis: 11, corpusculos: 5,
  cornea: 12, granulosa: 12, espinosa: 12, basal: 12, papilas: 10,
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

function proyectarPuntos(puntos, camara, ancho, alto) {
  return puntos.map((punto) => {
    proyectado.copy(punto).project(camara);
    return { x: (proyectado.x + 1) * ancho / 2, y: (1 - proyectado.y) * alto / 2 };
  });
}

function añadirBorde({ filas, columnas }, borde) {
  for (const [i, a] of borde.entries()) {
    const b = borde[(i + 1) % borde.length];
    insertarBorde(filas, a.y, b.y, a.x, b.x);
    insertarBorde(columnas, a.x, b.x, a.y, b.y);
  }
}

function siluetaVacia(ancho, alto) {
  return { filas: contorno(alto), columnas: contorno(ancho) };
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

function salidasDe(x, y, tejido, silueta, limite) {
  const salidas = sentidos.flatMap(([vertical, positivo]) => {
    const { minimo, maximo } = vertical ? tejido.columnas : tejido.filas;
    const normal = vertical ? y : x;
    const lateral = vertical ? x : y;
    const i = Math.round(lateral);
    const dentro = normal >= minimo[i] && normal <= maximo[i];
    const distancia = dentro ? (positivo ? maximo[i] - normal : normal - minimo[i]) : 0;
    const signo = positivo ? 1 : -1;
    const limites = vertical ? silueta.columnas : silueta.filas;
    const borde = (positivo ? Math.max(normal, limites.maximo[i]) : Math.min(normal, limites.minimo[i])) + signo * 0.65;
    const extremo = vertical ? (positivo ? limite.abajo : limite.arriba)
      : (positivo ? limite.derecha : limite.izquierda);
    // Con un giro o un zoom fuerte, el borde más próximo puede quedar fuera del espacio visible.
    return (extremo - borde) * signo > 0 ? [{ vertical, signo, distancia, normal, lateral, borde }] : [];
  });
  const minima = Math.min(...salidas.map(({ distancia }) => distancia));
  return salidas.filter(({ distancia }) => distancia <= minima + toleranciaBorde);
}

function buscarPosiciones(etiqueta, ancla, preferencia, limite, tejido, silueta, abertura, interfaz,
  opciones, cajas, { fija, reticula }) {
  const { id, ancho, alto } = etiqueta;
  const { x, y } = ancla;
  const salidas = salidasDe(x, y, tejido, silueta, limite);
  const visitadas = new Set();
  const excluirAbertura = nombresFijos.has(id) && (id === 'glandula' || !nombresEnfoque.has(id));

  function considerar(cx, cy) {
    if (id === 'musculo' && cx + ancho / 2 < abertura.centroX) return;
    if (cx < limite.izquierda || cy < limite.arriba || cx + ancho > limite.derecha || cy + alto > limite.abajo) return;
    const casilla = `${cx},${cy}`;
    if (visitadas.has(casilla)) return;
    visitadas.add(casilla);
    let caja = cajas.get(casilla);
    if (caja === undefined) {
      caja = { x: cx, y: cy, ancho, alto };
      if (interfaz.some((zona) => seCruzan(caja, zona)) || pisaBloque(caja, silueta)) caja = null;
      cajas.set(casilla, caja);
    }
    if (!caja) return;

    for (const { vertical, signo, distancia, normal, lateral, borde } of salidas) {
      const punto = (n, l) => vertical ? [l, n] : [n, l];
      const minLateral = vertical ? cx : cy;
      const maxLateral = minLateral + (vertical ? ancho : alto);
      const minNormal = vertical ? cy : cx;
      const maxNormal = minNormal + (vertical ? alto : ancho);
      const recto = lateral >= minLateral && lateral <= maxLateral;
      const haciaCaja = signo === 1 ? minNormal : maxNormal;
      const desde = Math.max(minNormal + 0.4, signo === 1 ? borde : -Infinity);
      const hasta = Math.min(maxNormal - 0.4, signo === -1 ? borde : Infinity);
      const codos = recto ? [haciaCaja] : desde <= hasta
        ? [...new Set([desde, hasta, (desde + hasta) / 2])] : [];
      const extremo = lateral < minLateral ? minLateral : maxLateral;

      for (const codo of codos) {
        if ((codo - borde) * signo < 0) continue;
        const largo = Math.abs(codo - normal);
        let costo = largo + 6 * distancia + Math.max(0, largo - distancia - 66) * 1.55 + preferencia * 3;
        if ((id === 'epidermis' || id === 'sudoripara') && cy > y + 20) costo += 95;
        if (id === 'dermis' && cy < y - alto) costo += 135;
        if (id === 'glandula' && cx + ancho / 2 < abertura.centroX) costo += 70;
        if (!recto) costo += Math.abs(extremo - lateral) + 7;
        if (id === 'hipodermis' && cy < y - alto) costo += 140;
        // Se conservan rutas hacia zonas distintas para poder recolocar otros rótulos.
        const sentido = (vertical ? 2 : 1) * signo;
        const zona = fija ? `${sentido},${lateral}` : reticula ? `${casilla},${sentido},${Math.round(lateral / 14)}`
          : [Math.round(cx / 17), Math.round(cy / 15), vertical, Math.round(lateral / 13)].join(',');
        if (costo >= (opciones.get(zona)?.costo ?? Infinity)) continue;
        const primero = segmento(x, y, ...punto(codo, lateral));
        if (longitudEnBloque(primero, tejido) > distancia + toleranciaBorde
          || (excluirAbertura && longitudEnBloque(primero, abertura) > 1.5)) continue;
        const tramos = [primero];
        if (!recto) {
          const segundo = segmento(...punto(codo, lateral), ...punto(codo, extremo));
          if (longitudEnBloque(segundo, silueta) > 0) continue;
          tramos.push(segundo);
        }
        if (tramos.some((tramo) => interfaz.some((otra) => seCruzan(tramo, otra)))) continue;
        opciones.set(zona, { id, caja, tramos, costo, ancla, casilla, sentido, lateral, abertura: abertura.lesion });
      }
    }
  }

  if (fija) {
    considerar(fija.x, fija.y);
    return;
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
    const posiciones = new Set();
    if (!reticula) {
      for (const v of [lateral - anchoCaja / 2, lateral - 8, lateral - anchoCaja + 8]) {
        posiciones.add(Math.min(hasta, Math.max(desde, v)));
      }
    }
    for (let v = desde; v < hasta; v += reticula || 12) posiciones.add(v);
    posiciones.add(hasta);
    for (const lateralCaja of posiciones) {
      let salida = positivo ? -Infinity : Infinity;
      const inicio = Math.max(0, Math.floor(lateralCaja - 3));
      const fin = Math.min(borde.length - 1, Math.ceil(lateralCaja + anchoCaja + 3));
      for (let i = inicio; i <= fin; i++) salida = positivo ? Math.max(salida, borde[i]) : Math.min(salida, borde[i]);
      if (!Number.isFinite(salida)) salida = vertical ? y : x;
      let anterior;
      for (const espacio of reticula ? huecos : separaciones) {
        let normalCaja = positivo
          ? Math.max(normalMin, salida + espacio)
          : Math.min(normalMax - fondoCaja, salida - espacio - fondoCaja);
        if (reticula) {
          const redondear = positivo ? Math.ceil : Math.floor;
          normalCaja = normalMin + reticula * redondear((normalCaja - normalMin) / reticula);
        }
        if (positivo ? normalCaja + fondoCaja > normalMax : normalCaja < normalMin) break;
        if (normalCaja === anterior) continue;
        anterior = normalCaja;
        if (vertical) considerar(lateralCaja, normalCaja);
        else considerar(normalCaja, lateralCaja);
      }
    }
  }
}

function relacion(a, b) {
  if (a.porPaso && b.porPaso) {
    let cruces = 0;
    for (const [paso, ruta] of a.porPaso.entries()) {
      if (!ruta || !b.porPaso[paso]) continue;
      const cambios = relacion(ruta, b.porPaso[paso]);
      if (cambios < 0) return -1;
      cruces |= cambios << (paso * 8);
    }
    return cruces >>> 0;
  }
  if (seCruzan(a.caja, b.caja) || a.tramos.some((tramo) => seCruzan(tramo, b.caja))
    || b.tramos.some((tramo) => seCruzan(tramo, a.caja))) return -1;
  const nivelA = ordenCapas.indexOf(a.id);
  const nivelB = ordenCapas.indexOf(b.id);
  if (nivelA >= 0 && nivelB >= 0 && (a.caja.y - b.caja.y) * Math.sign(nivelA - nivelB) < 16) return -1;
  if (a.ancla && b.ancla && (a.ancla.x - b.ancla.x) ** 2 + (a.ancla.y - b.ancla.y) ** 2 < separacionPuntos ** 2) return -1;
  const separadas = (a.id === 'nervios' && b.id === 'sudoripara') || (a.id === 'sudoripara' && b.id === 'nervios');
  let cruces = 0;
  for (const tramo of a.tramos) {
    for (const otro of b.tramos) {
      if (Boolean(tramo.ancho) === Boolean(otro.ancho)) {
        if (tramo.ancho) {
          if (Math.abs(tramo.y - otro.y) < 1.4 && tramo.x < otro.x + otro.ancho && otro.x < tramo.x + tramo.ancho) return -1;
        } else if (Math.abs(tramo.x - otro.x) < 1.4 && tramo.y < otro.y + otro.alto && otro.y < tramo.y + tramo.alto) return -1;
        continue;
      }
      const [h, v] = tramo.ancho ? [tramo, otro] : [otro, tramo];
      if (v.x < h.x - 0.8 || v.x > h.x + h.ancho + 0.8 || h.y < v.y - 0.8 || h.y > v.y + v.alto + 0.8) continue;
      const { centroX, izquierda, derecha, desdeY, hastaY, despejarIzquierda } = a.abertura;
      const cerca = v.x >= izquierda && v.x <= derecha && h.y >= desdeY && h.y <= hastaY;
      if (separadas || cerca || (despejarIzquierda && v.x < centroX + 12)) return -1;
      cruces++;
    }
  }
  return cruces;
}

function obstruye(a, b) {
  return relacion(a, b) !== 0;
}

function excedeCruces(cruces) {
  // Cada byte cuenta los cruces de un paso.
  for (let paso = 0; paso < pasos.length; paso++) {
    if (((cruces >>> (paso * 8)) & 255) > 2) return true;
  }
  return false;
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
    const ruta = opcion.porPaso?.find(Boolean) ?? opcion;
    const zona = `${Math.floor(x / 38)},${Math.floor(y / 28)},${ruta.sentido}`;
    if (!zonas.has(zona)) zonas.set(zona, []);
    const candidatas = zonas.get(zona);
    if (candidatas.length < 3 && candidatas.every((otra) => {
      const alternativa = otra.porPaso?.find(Boolean) ?? otra;
      return Math.abs(ruta.lateral - alternativa.lateral) > 7;
    })) candidatas.push(opcion);
  }
  return [...new Set([...zonas.values()].flat().concat(ordenadas.slice(0, 55)))];
}

function acomodar(rotulos, maxIntentos = 150) {
  const visibles = rotulos.filter(({ opciones }) => opciones.length)
    .map(({ id, opciones }) => ({ id, opciones: repartirOpciones(opciones) }));
  const colocados = new Map();
  let mejor = new Map();
  let intentos = maxIntentos;

  function probar(pendientes, todos) {
    if (colocados.size > mejor.size) mejor = new Map(colocados);
    if (!pendientes.length || colocados.size + pendientes.length <= mejor.size || --intentos < 0) return;
    // Primero se reserva espacio para los rótulos con menos alternativas.
    pendientes.sort((a, b) => a.opciones.length - b.opciones.length);
    const [{ id, opciones }, ...resto] = pendientes;
    for (const opcion of opciones) {
      const compatibles = filtrarCompatibles(opcion, resto);
      if (todos && compatibles.some(({ opciones }) => !opciones.length)) continue;
      colocados.set(id, opcion);
      probar(compatibles.filter(({ opciones }) => opciones.length), todos);
      colocados.delete(id);
      if (mejor.size === visibles.length || intentos < 0) return;
    }
    if (!todos) probar(resto, false);
  }

  probar(visibles, true);
  if (mejor.size < visibles.length) {
    intentos = maxIntentos;
    probar(visibles, false);
  }
  return mejor;
}

function resolverLugares(rotulos, pesoDe) {
  const disponibles = rotulos.filter(({ opciones }) => opciones.length)
    .map(({ id, opciones }) => ({ id, opciones: repartirOpciones(opciones) }))
    .sort((a, b) => a.opciones.length - b.opciones.length);
  const ocupados = new Map();
  const cache = new WeakMap();
  let mejor = new Map();
  let cobertura = -1;
  let semilla = 71;

  function azar(cantidad) {
    semilla = (Math.imul(1664525, semilla) + 1013904223) >>> 0;
    return Math.floor(semilla / 4294967296 * cantidad);
  }

  function relacionGuardada(a, b) {
    if (!cache.has(a)) cache.set(a, new WeakMap());
    const pares = cache.get(a);
    if (!pares.has(b)) pares.set(b, relacion(a, b));
    return pares.get(b);
  }

  function colocar({ id, opciones }, variar) {
    ocupados.delete(id);
    const otras = [...ocupados.values()];
    const inicio = variar ? azar(opciones.length) : 0;
    let menor = Infinity;
    let elegida;
    for (let i = 0; i < opciones.length; i++) {
      const opcion = opciones[(inicio + i) % opciones.length];
      let choques = 0;
      let cruces = 0;
      for (const otra of otras) {
        const resultado = relacionGuardada(opcion, otra);
        if (resultado < 0) choques++;
        else if (resultado) cruces++;
      }
      const costo = choques * 1000 + cruces * 42 + (variar ? i * 0.22 : opcion.costo * 0.025);
      if (costo >= menor) continue;
      menor = costo;
      elegida = opcion;
      if (!choques && !cruces && variar) break;
    }
    ocupados.set(id, elegida);
  }

  for (let intento = 0; intento < 5; intento++) {
    ocupados.clear();
    const orden = [...disponibles].sort((a, b) => Number(mejor.has(a.id)) - Number(mejor.has(b.id)));
    for (const rotulo of orden) colocar(rotulo, intento > 0);
    for (let movimiento = 0; movimiento < 80; movimiento++) {
      const libres = new Map();
      const bloqueados = new Set();
      let cruces = 0;
      for (const { id } of orden) {
        const opcion = ocupados.get(id);
        const choques = [];
        let nuevosCruces = 0;
        for (const otra of libres.values()) {
          const resultado = relacionGuardada(opcion, otra);
          if (resultado < 0) choques.push(otra);
          else nuevosCruces += resultado;
        }
        if (choques.length || excedeCruces(cruces + nuevosCruces)) {
          bloqueados.add(id);
          for (const otra of choques) bloqueados.add(otra.id);
        } else {
          libres.set(id, opcion);
          cruces += nuevosCruces;
        }
      }
      const apariciones = [...libres.values()].reduce((suma, opcion) =>
        suma + pesoDe(opcion.id) * opcion.porPaso.filter(Boolean).length, 0);
      if (apariciones > cobertura) {
        mejor = libres;
        cobertura = apariciones;
      }
      if (!bloqueados.size) return libres;
      const conflicto = disponibles.filter(({ id }) => bloqueados.has(id));
      colocar(conflicto[azar(conflicto.length)], movimiento % 4 !== 0);
    }
  }
  return mejor;
}

function elegirRutaComun(apariciones, lugares) {
  const ocupadas = apariciones.map(({ paso, cajas }) => {
    const rutas = [...lugares.values()].map(({ porPaso }) => porPaso[paso]).filter(Boolean);
    const cruces = rutas.reduce((suma, ruta, i) => suma
      + rutas.slice(i + 1).reduce((total, otra) => total + relacion(ruta, otra), 0), 0);
    return { paso, cajas, rutas, cruces };
  }).sort((a, b) => a.cajas.size - b.cajas.size);
  const [primera, ...resto] = ocupadas;
  let elegida;
  let menorCosto = Infinity;
  for (const casilla of primera.cajas.keys()) {
    if (resto.some(({ cajas }) => !cajas.has(casilla))) continue;
    const porPaso = [];
    let costo = 0;
    for (const { paso, rutas, cajas, cruces } of ocupadas) {
      let mejorRuta;
      let menor = Infinity;
      for (const ruta of cajas.get(casilla)) {
        if (ruta.costo >= menor) continue;
        let total = cruces;
        for (const otra of rutas) {
          const relacionConOtra = relacion(ruta, otra);
          if (relacionConOtra < 0) {
            total = Infinity;
            break;
          }
          total += relacionConOtra;
        }
        if (total > 2) continue;
        const costoRuta = ruta.costo + (total - cruces) * 32;
        if (costoRuta >= menor) continue;
        mejorRuta = ruta;
        menor = costoRuta;
      }
      if (!mejorRuta || costo + menor >= menorCosto) break;
      costo += menor;
      porPaso[paso] = mejorRuta;
    }
    if (porPaso.filter(Boolean).length !== ocupadas.length) continue;
    const principal = porPaso[primera.paso];
    menorCosto = costo;
    elegida = { id: principal.id, caja: principal.caja, porPaso, costo: costo / ocupadas.length };
  }
  return elegida;
}

function completarLugares(lugares, porNombre, rotulos) {
  // Al completar un sitio se elige el conector de cada paso por separado.
  // Así una caja común puede seguir sirviendo cuando cambia la forma de su pieza.
  for (const [id, apariciones] of porNombre) {
    if (lugares.has(id)) continue;
    const opcion = elegirRutaComun(apariciones, lugares);
    if (opcion) lugares.set(id, opcion);
  }
  for (const { id, opciones } of rotulos) {
    if (lugares.has(id)) continue;
    const ocupadas = [...lugares.values()];
    const alternativas = [];
    const vistas = new Set();
    for (const opcion of opciones) {
      const bloqueos = ocupadas.filter((otra) => relacion(opcion, otra) < 0);
      if (!bloqueos.length || bloqueos.length > 3) continue;
      const zona = [Math.round(opcion.caja.x / 26), Math.round(opcion.caja.y / 22), ...bloqueos.map((lugar) => lugar.id)].join();
      if (vistas.has(zona)) continue;
      vistas.add(zona);
      alternativas.push({ opcion, bloqueos });
    }
    const cercanas = [1, 2, 3].flatMap((cantidad) =>
      alternativas.filter(({ bloqueos }) => bloqueos.length === cantidad).slice(0, 24));
    for (const { opcion, bloqueos } of cercanas) {
      const propuesta = new Map(ocupadas.filter((otra) => !bloqueos.includes(otra)).map((otra) => [otra.id, otra]));
      const disponible = elegirRutaComun(porNombre.get(id).map(({ paso }) => ({
        paso,
        cajas: new Map([[opcion.porPaso[paso].casilla, [opcion.porPaso[paso]]]]),
      })), propuesta);
      if (!disponible) continue;
      propuesta.set(id, disponible);
      for (const anterior of bloqueos) {
        const recuperada = elegirRutaComun(porNombre.get(anterior.id), propuesta);
        if (recuperada) propuesta.set(anterior.id, recuperada);
      }
      if (propuesta.size <= lugares.size) continue;
      lugares = propuesta;
      break;
    }
  }
  return lugares;
}

function acortarRutas(lugares, porNombre) {
  for (const actual of [...lugares.values()].sort((a, b) => b.costo - a.costo)) {
    lugares.delete(actual.id);
    const alternativa = elegirRutaComun(porNombre.get(actual.id), lugares);
    lugares.set(actual.id, alternativa && alternativa.costo < actual.costo ? alternativa : actual);
  }
  return lugares;
}

function lugaresComunes(muestras, pesoDe) {
  const porNombre = new Map();
  muestras.forEach((opciones, paso) => {
    for (const [id, lugares] of opciones) {
      if (!lugares.size) continue;
      if (!porNombre.has(id)) porNombre.set(id, []);
      const cajas = new Map();
      for (const ruta of lugares.values()) {
        if (!cajas.has(ruta.casilla)) cajas.set(ruta.casilla, []);
        cajas.get(ruta.casilla).push(ruta);
      }
      porNombre.get(id).push({ paso, cajas });
    }
  });
  function agrupar([id, apariciones]) {
    const [primera, ...resto] = apariciones;
    const opciones = [];
    for (const [casilla, rutas] of primera.cajas) {
      if (resto.some(({ cajas }) => !cajas.has(casilla))) continue;
      rutas.sort((a, b) => a.costo - b.costo);

      // Una misma caja admite distintos anclajes y salidas por el borde de la maqueta.
      for (const principal of rutas.slice(0, 5)) {
        const porPaso = [];
        porPaso[primera.paso] = principal;
        for (const { paso, cajas } of resto) {
          let mejor;
          let menor = Infinity;
          for (const ruta of cajas.get(casilla)) {
            const cambio = ruta.sentido === principal.sentido ? Math.abs(ruta.lateral - principal.lateral) : 52;
            const costo = ruta.costo + cambio * 1.9;
            if (costo < menor) {
              mejor = ruta;
              menor = costo;
            }
          }
          porPaso[paso] = mejor;
        }
        const costo = porPaso.reduce((suma, ruta) => suma + (ruta?.costo ?? 0), 0) / apariciones.length;
        opciones.push({ id, caja: principal.caja, porPaso, costo });
      }
    }
    return { id, opciones: opciones.sort((a, b) => a.costo - b.costo) };
  }

  const nombres = [...porNombre];
  const opciones = nombres.map(agrupar);
  const lugares = completarLugares(resolverLugares(opciones, pesoDe), porNombre, opciones);
  const cortas = acortarRutas(lugares, porNombre);
  return cortas.size === opciones.length ? cortas : completarLugares(cortas, porNombre, opciones);
}

export function crearEtiquetas(lista, titulo, controles) {
  const etiquetas = [...anatomia, ...partesDelProceso, ...capasDelEscalon].map(([id, nombre]) => {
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
  let medir = true;
  let espera;
  let lugares;
  let ultimoEnfoque;
  let cambiabaGeometria = false;
  let ultimoPaso;
  const ultimaVista = new Matrix4();
  const ultimaProyeccion = new Matrix4();
  const observador = new ResizeObserver(() => { medir = true; });
  observador.observe(lista.parentElement);
  observador.observe(controles);

  const medidaTitulo = titulo.cloneNode(false);
  medidaTitulo.removeAttribute('id');
  medidaTitulo.removeAttribute('aria-live');
  medidaTitulo.classList.add('medida-nombre');
  medidaTitulo.setAttribute('aria-hidden', 'true');
  const botones = controles.querySelectorAll('.opciones button, #selector');

  function mostrar(visible) {
    for (const { elemento } of etiquetas) elemento.hidden = true;
    lista.hidden = !visible;
    clearTimeout(espera);
    espera = undefined;
    lugares = undefined;
    medir = true;
  }

  function actualizar(camara, anclajes, esVisible, cambiaGeometria, contornos,
    enfoque, paso, muestrear, pedirCuadro) {
    if (lista.hidden) return;
    const nuevaVista = !ultimaVista.equals(camara.matrixWorld) || !ultimaProyeccion.equals(camara.projectionMatrix)
      || enfoque !== ultimoEnfoque || medir;
    if (nuevaVista) {
      ultimoEnfoque = enfoque;
      ultimaVista.copy(camara.matrixWorld);
      ultimaProyeccion.copy(camara.projectionMatrix);
      lugares = undefined;
      clearTimeout(espera);
      espera = setTimeout(() => {
        espera = undefined;
        pedirCuadro();
      }, 160);
    } else if (espera || (lugares && !cambiaGeometria && !cambiabaGeometria && paso === ultimoPaso)) return;
    cambiabaGeometria = cambiaGeometria;
    ultimoPaso = paso;
    if (medir) {
      const vista = lista.getBoundingClientRect();
      ancho = vista.width;
      alto = vista.height;
      const { paddingLeft, paddingRight } = getComputedStyle(lista);
      // El espacio para el título se reserva para todos los pasos al medir la vista.
      titulo.after(medidaTitulo);
      const fondoTitulo = Math.max(...pasos.map(({ nombre }) => {
        medidaTitulo.textContent = nombre;
        return medidaTitulo.getBoundingClientRect().bottom;
      }));
      medidaTitulo.remove();
      limite = {
        izquierda: parseFloat(paddingLeft),
        derecha: ancho - parseFloat(paddingRight),
        arriba: fondoTitulo - vista.top + margen,
        abajo: controles.getBoundingClientRect().top - vista.top - margen,
      };
      interfaz = Array.from(botones, (boton) => boton.getBoundingClientRect())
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

    function prepararRutas({ piel, base, abertura: puntosAbertura, relieve }, proceso, modelo, fijas) {
      const tejido = siluetaVacia(ancho, alto);
      for (const borde of piel) añadirBorde(tejido, proyectarPuntos(borde, camara, ancho, alto));
      const domo = proyectarPuntos(relieve, camara, ancho, alto);
      añadirBorde(tejido, envolvente(domo));
      const silueta = {
        filas: { minimo: tejido.filas.minimo.slice(), maximo: tejido.filas.maximo.slice() },
        columnas: { minimo: tejido.columnas.minimo.slice(), maximo: tejido.columnas.maximo.slice() },
      };
      añadirBorde(silueta, envolvente(proyectarPuntos(base, camara, ancho, alto)));
      const abertura = siluetaVacia(ancho, alto);
      añadirBorde(abertura, envolvente(proyectarPuntos(puntosAbertura, camara, ancho, alto)));
      proyectado.copy(puntosAbertura.at(-1)).lerp(puntosAbertura.at(-2), 0.5).project(camara);
      abertura.centroX = (proyectado.x + 1) * ancho / 2;
      let izquierda = abertura.centroX - 50;
      let derecha = abertura.centroX + 50;
      let desdeY = abertura.filas.minimo.findIndex(Number.isFinite) - 38;
      const hastaY = abertura.filas.minimo.findLastIndex(Number.isFinite) + 20;
      for (const { x, y } of domo) {
        izquierda = Math.min(izquierda, x - 14);
        derecha = Math.max(derecha, x + 14);
        desdeY = Math.min(desdeY, y - 24);
      }
      abertura.lesion = {
        centroX: abertura.centroX,
        izquierda, derecha, desdeY, hastaY,
        despejarIzquierda: modelo.inflamacion > 0.8 && camara.matrixWorld.elements[8] > 0.54,
      };
      const nombres = enfoque ? nombresEnfoque : nombresFijos;
      const activas = etiquetas.filter(({ id }) => (!fijas || fijas.has(id))
        && (id !== 'poro' || modelo.cerrado < 0.5)
        && (nombres.has(id) || (proceso.includes(id) && (!enfoque || !nombresEscalon.has(id)))));
      const muestras = activas.map((etiqueta) => {
        const { id } = etiqueta;
        const anclas = [];
        for (const { pieza, punto: ubicar } of anclajes[id]) {
          ubicar(punto);
          proyectado.copy(punto).project(camara);
          const x = (proyectado.x + 1) * ancho / 2;
          const y = (1 - proyectado.y) * alto / 2;
          if (Math.abs(proyectado.z) > 1 || x < 0 || x > ancho || y < 0 || y > alto
            || anclas.some((otro) => Math.hypot(x - otro.x, y - otro.y) < 8)
            || interfaz.some((zona) => x > zona.x && x < zona.x + zona.ancho && y > zona.y && y < zona.y + zona.alto)
            || !esVisible(camara, punto, pieza)) continue;
          anclas.push({ x, y });
          if (anclas.length === (muestrasPorPieza[id] ?? 6)) break;
        }
        return { etiqueta, anclas };
      });
      return { tejido, silueta, abertura, muestras };
    }

    function calcularRutas({ tejido, silueta, abertura, muestras }, { reticula, fijas } = {}) {
      return muestras.map(({ etiqueta, anclas }) => {
        const opciones = new Map();
        const cajas = new Map();
        const fija = fijas?.get(etiqueta.id).caja;
        for (const [preferencia, ancla] of anclas.entries()) {
          buscarPosiciones(etiqueta, ancla, preferencia, limite, tejido, silueta, abertura, interfaz,
            opciones, cajas, { fija, reticula });
        }
        return [etiqueta.id, opciones];
      });
    }

    if (!espera && !lugares) {
      const muestras = muestrear(prepararRutas);
      const visibles = muestras.map(({ muestras }) => muestras.filter(({ anclas }) => anclas.length));
      const { minimo, maximo } = muestras[0].silueta.filas;
      const acercada = minimo.some((x) => x < -28) || maximo.some((x) => x > ancho + 28);
      const pesoDe = (id) => acercada && nombresEscalon.has(id) ? 5 : 1;
      const total = visibles.flat().reduce((suma, { etiqueta }) => suma + pesoDe(etiqueta.id), 0);
      let cubiertas = -1;

      function probarLugares(rutas) {
        const candidatos = lugaresComunes(rutas, pesoDe);
        const cobertura = visibles.reduce((suma, activas, paso) => suma
          + activas.reduce((cantidad, { etiqueta }) => cantidad
            + (candidatos.get(etiqueta.id)?.porPaso[paso] ? pesoDe(etiqueta.id) : 0), 0), 0);
        if (cobertura <= cubiertas) return;
        lugares = candidatos;
        cubiertas = cobertura;
      }

      probarLugares(muestras.map((muestra) => calcularRutas(muestra, { reticula: 8 })));
      if (cubiertas < total) {
        probarLugares(muestras.map((muestra) => calcularRutas(muestra, { reticula: 7 })));
      }
    }

    let posiciones;
    if (!lugares) {
      // Mientras gira la cámara se muestra una distribución provisional para la vista actual.
      posiciones = acomodar(calcularRutas(prepararRutas(contornos(), pasos[paso].nombres, pasos[paso].estado))
        .map(([id, opciones]) => ({ id, opciones: [...opciones.values()].sort((a, b) => a.costo - b.costo) })));
    } else {
      posiciones = new Map();
      for (const { id, caja, porPaso } of lugares.values()) {
        const ruta = porPaso[paso];
        if (ruta) posiciones.set(id, cambiaGeometria ? { id, caja, tramos: [] } : ruta);
      }
      if (cambiaGeometria) {
        // Durante el cambio de paso solo se ajusta el conector a la geometría que se está dibujando.
        const rutas = prepararRutas(contornos(), pasos[paso].nombres, pasos[paso].estado, posiciones);
        for (const [id, opciones] of calcularRutas(rutas, { fijas: posiciones })) {
          const otras = [...posiciones.values()].filter((opcion) => opcion.id !== id);
          const ruta = [...opciones.values()].sort((a, b) => a.costo - b.costo)
            .find((opcion) => otras.every((otra) => !obstruye(opcion, otra)));
          if (ruta) posiciones.set(id, ruta);
        }
      }
    }
    for (const { id, elemento, texto, punto, lineas } of etiquetas) {
      const posicion = posiciones.get(id);
      elemento.hidden = !posicion?.ancla;
      if (elemento.hidden) continue;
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
