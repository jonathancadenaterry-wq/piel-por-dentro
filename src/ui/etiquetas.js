import { Matrix4, Vector3 } from 'three';

const zonas = {
  arribaIzquierda: [-0.65, -1],
  arriba: [0, -1],
  arribaDerecha: [0.65, -1],
  izquierda: [-1, 0],
  derecha: [1, 0],
  abajoIzquierda: [-0.65, 1],
  abajo: [0, 1],
  abajoDerecha: [0.65, 1],
};

const partes = [
  ['hipodermis', 'Hipodermis (grasa)', 'abajo', 'abajoIzquierda', 'izquierda'],
  ['pelo', 'Pelo', 'arribaDerecha', 'arriba', 'derecha'],
  ['poro', 'Poro', 'arribaIzquierda', 'arriba', 'arribaDerecha'],
  ['epidermis', 'Epidermis', 'arribaIzquierda', 'arriba', 'izquierda'],
  ['dermis', 'Dermis', 'izquierda', 'arribaIzquierda', 'abajoIzquierda'],
  ['glandula', 'Glándula sebácea', 'arribaDerecha', 'derecha', 'arriba'],
  ['foliculo', 'Folículo', 'abajoIzquierda', 'abajo', 'izquierda'],
  ['vasos', 'Vasos sanguíneos', 'derecha', 'abajoDerecha', 'arribaDerecha'],
];

const margen = 6;
const nivelesDeCaja = [0.15, 0.5, 0.85];
const punto = new Vector3();
const proyectado = new Vector3();

function seCruzan(a, b) {
  return a.x < b.x + b.ancho + margen && a.x + a.ancho + margen > b.x
    && a.y < b.y + b.alto + margen && a.y + a.alto + margen > b.y;
}

function cruzaLinea(caja, { x, y, dx, dy }) {
  if (Math.max(x, x + dx) < caja.x || Math.min(x, x + dx) > caja.x + caja.ancho
    || Math.max(y, y + dy) < caja.y || Math.min(y, y + dy) > caja.y + caja.alto) return false;
  const centroX = caja.x + caja.ancho / 2 - x;
  const centroY = caja.y + caja.alto / 2 - y;
  return Math.abs(dx * centroY - dy * centroX) <= (Math.abs(dx) * caja.alto + Math.abs(dy) * caja.ancho) / 2;
}

function seCruzanLineas(a, b) {
  const lado = (linea, x, y) => Math.sign(linea.dx * (y - linea.y) - linea.dy * (x - linea.x));
  return lado(a, b.x, b.y) * lado(a, b.x + b.dx, b.y + b.dy) < 0
    && lado(b, a.x, a.y) * lado(b, a.x + a.dx, a.y + a.dy) < 0;
}

function proyectarSilueta(aristas, camara, ancho, alto) {
  const bordes = aristas.map((arista) => arista.map((esquina) => {
    proyectado.copy(esquina).project(camara);
    return { x: (proyectado.x + 1) * ancho / 2, y: (1 - proyectado.y) * alto / 2 };
  }));
  const izquierda = new Float32Array(Math.ceil(alto)).fill(Infinity);
  const derecha = new Float32Array(izquierda.length).fill(-Infinity);
  // La anchura de la envolvente cambia a lo largo de la pantalla al girar el bloque.
  for (const [origen, final] of bordes) {
    const [a, b] = origen.y <= final.y ? [origen, final] : [final, origen];
    if (a.y === b.y) continue;
    const ultimaFila = Math.min(derecha.length - 1, Math.floor(b.y));
    for (let y = Math.max(0, Math.ceil(a.y)); y <= ultimaFila; y++) {
      const x = a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y);
      izquierda[y] = Math.min(izquierda[y], x);
      derecha[y] = Math.max(derecha[y], x);
    }
  }
  return { izquierda, derecha };
}

function colocar(etiqueta, limite, ocupados, colocadas, silueta, interfaz) {
  const { id, x, y, ancho, alto, direcciones } = etiqueta;
  const ultimoX = limite.derecha - ancho;
  const ultimoY = limite.abajo - alto;
  if (ultimoX < limite.izquierda || ultimoY < limite.arriba) return;

  let mejorPosicion;
  let menorCosto = Infinity;
  function considerar(cx, cy) {
    const caja = { x: cx, y: cy, ancho, alto };
    if (ocupados.some((otra) => seCruzan(caja, otra))) return;
    const linea = {
      x, y,
      dx: Math.min(cx + ancho - 5, Math.max(cx + 5, x)) - x,
      dy: Math.min(cy + alto - 5, Math.max(cy + 5, y)) - y,
    };
    let cubierta = 0;
    for (const nivel of nivelesDeCaja) {
      const fila = Math.floor(cy + alto * nivel);
      cubierta += Math.max(0, Math.min(cx + ancho, silueta.derecha[fila]) - Math.max(cx, silueta.izquierda[fila]));
    }
    let costo = Math.hypot(linea.dx, linea.dy) + Math.abs(linea.dx) * 0.6 + 400 * cubierta / ancho;
    // Un conector ascendente puede atravesar toda la piel desde la capa inferior.
    if (id === 'hipodermis') costo += 6 * Math.max(0, y - cy - alto / 2);
    if (costo >= menorCosto) return;
    if (colocadas.some((otra) => cruzaLinea(otra.caja, linea) || cruzaLinea(caja, otra.linea))) costo += 500;
    if (colocadas.some((otra) => seCruzanLineas(otra.linea, linea))) costo += 90;
    if (interfaz.some((zona) => cruzaLinea(zona, linea))) costo += 180;
    if (costo < menorCosto) {
      mejorPosicion = { caja, linea };
      menorCosto = costo;
    }
  }

  for (const distancia of [15, 29, 47, 70, 96]) {
    for (const [dx, dy] of direcciones) {
      const cx = Math.min(ultimoX, Math.max(limite.izquierda, x + dx * (distancia + ancho / 2) - ancho / 2));
      const cy = Math.min(ultimoY, Math.max(limite.arriba, y + dy * (distancia + alto / 2) - alto / 2));
      considerar(cx, cy);
    }
  }

  // Buscar un hueco adicional cuando las posiciones cercanas cubren la piel o una línea.
  if (menorCosto < 130) return mejorPosicion;
  const paso = mejorPosicion ? 16 : margen;
  for (let cy = limite.arriba; ; cy = Math.min(ultimoY, cy + paso)) {
    for (let cx = limite.izquierda; ; cx = Math.min(ultimoX, cx + paso)) {
      considerar(cx, cy);
      if (cx === ultimoX) break;
    }
    if (cy === ultimoY) break;
  }
  return mejorPosicion;
}

export function crearEtiquetas(lista, titulo, controles) {
  const etiquetas = partes.map(([id, nombre, ...preferidas]) => {
    const elemento = document.createElement('li');
    const texto = document.createElement('span');
    const indicador = document.createElement('span');
    texto.className = 'etiqueta-texto';
    if (id === 'hipodermis') texto.classList.add('etiqueta-hipodermis');
    texto.textContent = nombre;
    indicador.className = 'etiqueta-indicador';
    indicador.setAttribute('aria-hidden', 'true');
    elemento.append(indicador, texto);
    lista.append(elemento);
    const direcciones = new Set([...preferidas, ...Object.keys(zonas)]);
    return { id, elemento, texto, indicador, direcciones: Array.from(direcciones, (zona) => zonas[zona]) };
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
    // La interfaz solo tapa el punto si cae sobre un control o sobre el título.
    const ocupados = [];
    for (const etiqueta of etiquetas) {
      let puntoVisible;
      for (const { pieza, punto: ubicar } of anclajes[etiqueta.id]) {
        ubicar(punto);
        proyectado.copy(punto).project(camara);
        const x = (proyectado.x + 1) * ancho / 2;
        const y = (1 - proyectado.y) * alto / 2;
        if (Math.abs(proyectado.z) > 1 || x < 0 || x > ancho || y < 0 || y > alto
          || interfaz.some((zona) => x > zona.x && x < zona.x + zona.ancho && y > zona.y && y < zona.y + zona.alto)
          || !esVisible(camara, punto, pieza)) continue;
        puntoVisible ??= { x, y };
        // Cuando sea posible, el punto y su rótulo se unen dentro de la misma franja.
        if (y < limite.arriba || y > limite.abajo) continue;
        puntoVisible = { x, y };
        break;
      }
      etiqueta.enVista = Boolean(puntoVisible);
      if (!puntoVisible) continue;
      const { x, y } = puntoVisible;
      etiqueta.x = x;
      etiqueta.y = y;
      ocupados.push({ x: x - 3, y: y - 3, ancho: 6, alto: 6 });
    }

    const colocadas = [];
    for (const etiqueta of etiquetas) {
      const { elemento, texto, indicador, x, y, enVista } = etiqueta;
      const posicion = enVista && colocar(etiqueta, limite, ocupados, colocadas, silueta, interfaz);
      elemento.hidden = !posicion;
      if (!posicion) continue;
      const { caja, linea } = posicion;
      const { dx, dy } = linea;
      ocupados.push(caja);
      colocadas.push(posicion);
      texto.style.transform = `translate(${caja.x}px, ${caja.y}px)`;
      indicador.style.transform = `translate(${x}px, ${y}px) rotate(${Math.atan2(dy, dx)}rad)`;
      indicador.style.setProperty('--longitud', `${Math.hypot(dx, dy)}px`);
    }
  }

  return { mostrar, actualizar };
}
