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

const nombresEnfoque = new Set(['foliculo', 'glandula', 'poro', 'pelo']);
const nombresFijos = new Set(anatomia.map(([id]) => id));
const margen = 5;
const salidaAlternativa = 15;
const huecos = Array.from({ length: 27 }, (_, i) => 8 * (i + 1));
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

function salidasDe(x, y, silueta, limite, tolerancia) {
  const salidas = sentidos.flatMap(([vertical, positivo]) => {
    const { minimo, maximo } = vertical ? silueta.columnas : silueta.filas;
    const normal = vertical ? y : x;
    const lateral = vertical ? x : y;
    const i = Math.round(lateral);
    const dentro = normal >= minimo[i] && normal <= maximo[i];
    const distancia = dentro ? (positivo ? maximo[i] - normal : normal - minimo[i]) : 0;
    const signo = positivo ? 1 : -1;
    const borde = normal + signo * (distancia + 0.65);
    const extremo = vertical ? (positivo ? limite.abajo : limite.arriba)
      : (positivo ? limite.derecha : limite.izquierda);
    // Con un giro o un zoom fuerte, el borde más próximo puede quedar fuera del espacio visible.
    return (extremo - borde) * signo > 0 ? [{ vertical, signo, distancia, normal, lateral, borde }] : [];
  });
  const minima = Math.min(...salidas.map(({ distancia }) => distancia));
  return salidas.filter(({ distancia }) => distancia <= minima + tolerancia);
}

function buscarPosiciones(etiqueta, ancla, preferencia, limite, silueta, abertura, interfaz,
  opciones, cajas, { fija, reticula, tolerancia = 1.5 }) {
  const { id, ancho, alto } = etiqueta;
  const { x, y } = ancla;
  const salidas = salidasDe(x, y, silueta, limite, tolerancia);
  const excluirAbertura = nombresFijos.has(id) && (id === 'glandula' || !nombresEnfoque.has(id));

  function considerar(cx, cy) {
    if (id === 'musculo' && cx + ancho / 2 < abertura.centroX) return;
    if (cx < limite.izquierda || cy < limite.arriba || cx + ancho > limite.derecha || cy + alto > limite.abajo) return;
    const casilla = `${cx},${cy}`;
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
        if (id === 'glandula' && cx + ancho / 2 < abertura.centroX) costo += 70;
        if (!recto) costo += Math.abs(extremo - lateral) + 7;
        if (id === 'hipodermis' && cy < y - alto) costo += 32;
        // Se conservan rutas hacia zonas distintas para poder recolocar otros rótulos.
        const sentido = (vertical ? 2 : 1) * signo;
        const zona = fija ? `${sentido},${lateral}` : reticula ? `${casilla},${sentido},${Math.round(lateral / 14)}`
          : [Math.round(cx / 17), Math.round(cy / 15), vertical, Math.round(lateral / 13)].join(',');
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
        opciones.set(zona, { id, caja, tramos, costo, ancla, casilla, sentido, lateral });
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

function obstruye(a, b) {
  if (a.porPaso && b.porPaso) {
    return a.porPaso.some((opcion, i) => opcion && b.porPaso[i] && obstruye(opcion, b.porPaso[i]));
  }
  const separadas = (a.id === 'nervios' && b.id === 'sudoripara') || (a.id === 'sudoripara' && b.id === 'nervios');
  return (separadas && a.tramos.some((tramo) => b.tramos.some((otro) => seCruzan(tramo, otro))))
    || seCruzan(a.caja, b.caja) || a.tramos.some((tramo) => seCruzan(tramo, b.caja))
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

function resolverLugares(rotulos) {
  const disponibles = rotulos.filter(({ opciones }) => opciones.length)
    .map(({ id, opciones }) => ({ id, opciones: repartirOpciones(opciones) }))
    .sort((a, b) => a.opciones.length - b.opciones.length);
  const porId = new Map(rotulos.map((rotulo) => [rotulo.id, rotulo.opciones]));
  const ocupados = new Map();
  let mejor = new Map();
  let semilla = 71;
  const azar = (cantidad) => {
    semilla = (Math.imul(1664525, semilla) + 1013904223) >>> 0;
    return Math.floor(semilla / 4294967296 * cantidad);
  };

  function colocar(rotulo, variar) {
    ocupados.delete(rotulo.id);
    const otras = [...ocupados.values()];
    let mejorOpcion;
    let menorCosto = Infinity;
    const inicio = variar ? azar(rotulo.opciones.length) : 0;
    for (let i = 0; i < rotulo.opciones.length; i++) {
      const candidata = rotulo.opciones[(inicio + i) % rotulo.opciones.length];
      let choques = 0;
      for (const otra of otras) {
        if (obstruye(candidata, otra)) choques++;
      }
      const costo = choques * 2500 + (variar ? i * 0.2 : candidata.costo);
      if (costo < menorCosto) {
        mejorOpcion = candidata;
        menorCosto = costo;
        if (choques === 0) break;
      }
    }
    ocupados.set(rotulo.id, mejorOpcion);
  }

  // Un rótulo fijo reserva sus rutas en todos los pasos donde se muestra.
  // Los rótulos que aparecen en pasos distintos pueden compartir el espacio.
  for (let intento = 0; intento < 5; intento++) {
    ocupados.clear();
    const orden = [...disponibles].sort((a, b) => Number(mejor.has(a.id)) - Number(mejor.has(b.id)));
    for (const rotulo of orden) colocar(rotulo, intento > 1);
    for (let movimiento = 0; movimiento < 90; movimiento++) {
      const libres = new Map();
      const enConflicto = [];
      for (const rotulo of disponibles) {
        const opcion = ocupados.get(rotulo.id);
        if ([...libres.values()].some((otra) => obstruye(opcion, otra))) {
          enConflicto.push(rotulo.id);
        } else libres.set(rotulo.id, opcion);
      }
      if (libres.size > mejor.size) mejor = libres;
      if (!enConflicto.length) return acortarRutas(libres, porId);
      // También se recolocan rótulos que obstruyen una ruta ajena.
      const bloquean = disponibles.filter(({ id }) => enConflicto.includes(id) ||
        enConflicto.some((otro) => obstruye(ocupados.get(id), ocupados.get(otro))));
      colocar(bloquean[azar(bloquean.length)], movimiento % 3 !== 0);
    }
  }
  for (const { id, opciones } of rotulos) {
    if (mejor.has(id)) continue;
    const ubicadas = [...mejor.values()];
    for (const candidata of opciones) {
      const bloqueos = ubicadas.filter((otra) => obstruye(candidata, otra));
      if (bloqueos.length > 2) continue;
      const fijas = [candidata, ...ubicadas.filter((otra) => !bloqueos.includes(otra))];
      const alternativas = bloqueos.map((bloqueo) => porId.get(bloqueo.id)
        .filter((sitio) => fijas.every((otra) => !obstruye(sitio, otra))));
      if (alternativas.some((sitios) => !sitios.length)) continue;
      const [primera = [], segunda] = alternativas;
      const izquierda = segunda
        ? primera.find((sitio) => segunda.some((otra) => !obstruye(sitio, otra))) : primera[0];
      if (segunda && !izquierda) continue;
      if (izquierda) mejor.set(izquierda.id, izquierda);
      if (segunda) {
        const derecha = segunda.find((sitio) => !obstruye(sitio, izquierda));
        mejor.set(derecha.id, derecha);
      }
      mejor.set(id, candidata);
      break;
    }
  }
  return acortarRutas(mejor, porId);
}

function acortarRutas(lugares, porId) {
  function puntuar(opcion, otras) {
    let costo = opcion.costo;
    for (const otra of otras) {
      if (obstruye(opcion, otra)) return Infinity;
      for (const [paso, ruta] of opcion.porPaso.entries()) {
        const vecina = otra.porPaso[paso];
        if (ruta && vecina && ruta.tramos.some((a) => vecina.tramos.some((b) => seCruzan(a, b)))) costo += 19;
      }
    }
    return costo;
  }

  // Después de reservar el espacio, se buscan líneas más cortas sin perder ningún nombre.
  for (let vuelta = 0; vuelta < 3; vuelta++) {
    const orden = [...lugares.values()].sort((a, b) => b.costo - a.costo);
    for (const actual of orden) {
      const otras = [...lugares.values()].filter(({ id }) => id !== actual.id);
      let mejor = actual;
      let costo = puntuar(actual, otras);
      for (const candidata of porId.get(actual.id)) {
        if (candidata.costo >= costo) break;
        const nuevo = puntuar(candidata, otras);
        if (nuevo >= costo) continue;
        mejor = candidata;
        costo = nuevo;
      }
      lugares.set(actual.id, mejor);
    }
  }
  return lugares;
}

function lugaresComunes(muestras) {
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
  function agrupar([id, apariciones], variarSalida) {
    const [primera, ...resto] = apariciones;
    const opciones = [];
    for (const [casilla, rutas] of primera.cajas) {
      if (resto.some(({ cajas }) => !cajas.has(casilla))) continue;
      rutas.sort((a, b) => a.costo - b.costo);

      // Una misma caja admite distintos anclajes y salidas por el borde de la maqueta.
      for (const principal of rutas.slice(0, variarSalida ? 5 : 1)) {
        const porPaso = [];
        porPaso[primera.paso] = principal;
        for (const { paso, cajas } of resto) {
          let mejor;
          let menor = Infinity;
          for (const ruta of cajas.get(casilla)) {
            const cambio = ruta.sentido === principal.sentido ? Math.abs(ruta.lateral - principal.lateral) : 52;
            const costo = ruta.costo + (variarSalida ? cambio * 1.9 : 0);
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
  const simples = resolverLugares(nombres.map((apariciones) => agrupar(apariciones, false)));
  if (simples.size === nombres.length) return simples;
  const variadas = resolverLugares(nombres.map((apariciones) => agrupar(apariciones, true)));
  return variadas.size >= simples.size ? variadas : simples;
}

export function crearEtiquetas(lista, titulo, controles) {
  const etiquetas = [...anatomia, ...partesDelProceso].map(([id, nombre]) => {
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

    function prepararRutas({ exterior, abertura: puntosAbertura }, proceso, fijas) {
      const silueta = proyectarSilueta(exterior, camara, ancho, alto);
      const abertura = proyectarSilueta([puntosAbertura], camara, ancho, alto);
      proyectado.copy(puntosAbertura.at(-1)).lerp(puntosAbertura.at(-2), 0.5).project(camara);
      abertura.centroX = (proyectado.x + 1) * ancho / 2;
      const nombres = enfoque ? nombresEnfoque : nombresFijos;
      const activas = etiquetas.filter(({ id }) => (!fijas || fijas.has(id)) && (nombres.has(id) || proceso.includes(id)));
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
      return { silueta, abertura, muestras };
    }

    function calcularRutas({ silueta, abertura, muestras }, { reticula, fijas, tolerancia } = {}) {
      return muestras.map(({ etiqueta, anclas }) => {
        const opciones = new Map();
        const cajas = new Map();
        const fija = fijas?.get(etiqueta.id).caja;
        for (const [preferencia, ancla] of anclas.entries()) {
          buscarPosiciones(etiqueta, ancla, preferencia, limite, silueta, abertura, interfaz,
            opciones, cajas, { fija, reticula, tolerancia });
        }
        return [etiqueta.id, opciones];
      });
    }

    if (!espera && !lugares) {
      const muestras = muestrear(prepararRutas);
      const visibles = muestras.map(({ muestras }) => muestras.filter(({ anclas }) => anclas.length));
      const total = visibles.reduce((suma, activas) => suma + activas.length, 0);
      let cubiertas = -1;

      function probarLugares(rutas) {
        const candidatos = lugaresComunes(rutas);
        const cobertura = visibles.reduce((suma, activas, paso) => suma
          + activas.filter(({ etiqueta }) => candidatos.get(etiqueta.id)?.porPaso[paso]).length, 0);
        if (cobertura <= cubiertas) return;
        lugares = candidatos;
        cubiertas = cobertura;
      }

      function probarReticulas(tolerancia) {
        const rutas = muestras.map((muestra) => calcularRutas(muestra, { reticula: 8, tolerancia }));
        probarLugares(rutas);
        if (cubiertas === total) return;
        // Una retícula más fina abre espacio para los casos en que dos rutas quedan muy cerca.
        const alternativas = muestras.map((muestra) => calcularRutas(muestra, { reticula: 6, tolerancia }));
        probarLugares(alternativas);
        if (cubiertas < total) {
          probarLugares(rutas.map((rutasPaso, i) => rutasPaso.map(([id, opciones], j) => (
            [id, new Map([...opciones, ...alternativas[i][j][1]])]
          ))));
        }
      }

      probarReticulas();
      if (cubiertas < total) {
        // Si los rótulos compiten por el mismo borde, se prueba también una salida cercana.
        probarReticulas(salidaAlternativa);
      }
    }

    let posiciones;
    if (!lugares) {
      // Mientras gira la cámara se muestra una distribución provisional para la vista actual.
      posiciones = acomodar(calcularRutas(prepararRutas(contornos(), pasos[paso].nombres))
        .map(([id, opciones]) => ({ id, opciones: [...opciones.values()].sort((a, b) => a.costo - b.costo) })));
    } else {
      posiciones = new Map();
      for (const { id, caja, porPaso } of lugares.values()) {
        const ruta = porPaso[paso];
        if (ruta) posiciones.set(id, cambiaGeometria ? { id, caja, tramos: [] } : ruta);
      }
      if (cambiaGeometria) {
        // Durante el cambio de paso solo se ajusta el conector a la geometría que se está dibujando.
        const rutas = prepararRutas(contornos(), pasos[paso].nombres, posiciones);
        for (const [id, opciones] of calcularRutas(rutas, { fijas: posiciones, tolerancia: salidaAlternativa })) {
          const otras = [...posiciones.values()].filter((opcion) => opcion.id !== id);
          const ruta = [...opciones.values()].sort((a, b) => a.costo - b.costo)
            .find((opcion) => otras.every((otra) => !obstruye(opcion, otra)));
          if (ruta) posiciones.set(id, ruta);
        }
      }
    }
    for (const { id, elemento, texto, punto, lineas } of etiquetas) {
      const posicion = posiciones.get(id);
      elemento.hidden = !posicion;
      if (!posicion) continue;
      const { caja, tramos, ancla } = posicion;
      texto.style.transform = `translate(${caja.x}px, ${caja.y}px)`;
      punto.hidden = !ancla;
      if (ancla) punto.style.transform = `translate(${ancla.x}px, ${ancla.y}px)`;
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
