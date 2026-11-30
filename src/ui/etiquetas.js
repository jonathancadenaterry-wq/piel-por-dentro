import { Vector3 } from 'three';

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
  ['pelo', 'Pelo', 'arribaDerecha', 'arriba', 'derecha'],
  ['poro', 'Poro', 'arribaIzquierda', 'arriba', 'arribaDerecha'],
  ['epidermis', 'Epidermis', 'arribaIzquierda', 'arriba', 'izquierda'],
  ['dermis', 'Dermis', 'izquierda', 'arribaIzquierda', 'abajoIzquierda'],
  ['glandula', 'Glándula sebácea', 'arribaDerecha', 'derecha', 'arriba'],
  ['foliculo', 'Folículo', 'abajoIzquierda', 'abajo', 'izquierda'],
  ['vasos', 'Vasos sanguíneos', 'derecha', 'abajoDerecha', 'arribaDerecha'],
  ['hipodermis', 'Hipodermis', 'abajoIzquierda', 'abajo', 'izquierda'],
  ['grasa', 'Grasa', 'abajoDerecha', 'abajo', 'derecha'],
];

const margen = 6;
const punto = new Vector3();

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

function colocar(etiqueta, limite, ocupados, colocadas) {
  const { x, y, ancho, alto, direcciones } = etiqueta;
  for (const distancia of [15, 29, 47, 70]) {
    for (const [dx, dy] of direcciones) {
      const caja = {
        x: Math.min(limite.derecha - ancho, Math.max(limite.izquierda, x + dx * (distancia + ancho / 2) - ancho / 2)),
        y: y + dy * (distancia + alto / 2) - alto / 2,
        ancho,
        alto,
      };
      if (caja.y < limite.arriba || caja.y + alto > limite.abajo
        || ocupados.some((otra) => seCruzan(caja, otra))) continue;

      const linea = {
        x, y,
        dx: Math.min(caja.x + ancho - 5, Math.max(caja.x + 5, x)) - x,
        dy: Math.min(caja.y + alto - 5, Math.max(caja.y + 5, y)) - y,
      };
      if (!colocadas.some((otra) => cruzaLinea(otra.caja, linea) || cruzaLinea(caja, otra.linea))) {
        return { caja, linea };
      }
    }
  }
}

export function crearEtiquetas(lista, titulo, controles) {
  const etiquetas = partes.map(([id, nombre, ...preferidas]) => {
    const elemento = document.createElement('li');
    const texto = document.createElement('span');
    const indicador = document.createElement('span');
    texto.className = 'etiqueta-texto';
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
  let medir = true;
  const observador = new ResizeObserver(() => { medir = true; });
  observador.observe(lista.parentElement);
  observador.observe(titulo);
  observador.observe(controles);

  function mostrar(visible) {
    lista.hidden = !visible;
    medir = true;
  }

  function actualizar(camara, anclajes) {
    if (lista.hidden) return;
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
      for (const { elemento } of etiquetas) elemento.hidden = false;
      for (const etiqueta of etiquetas) {
        etiqueta.ancho = etiqueta.texto.offsetWidth;
        etiqueta.alto = etiqueta.texto.offsetHeight;
      }
      medir = false;
    }

    const ocupados = [];
    for (const etiqueta of etiquetas) {
      anclajes[etiqueta.id](punto).project(camara);
      etiqueta.x = (punto.x + 1) * ancho / 2;
      etiqueta.y = (1 - punto.y) * alto / 2;
      etiqueta.enVista = Math.abs(punto.x) <= 1 && Math.abs(punto.z) <= 1
        && etiqueta.y >= limite.arriba && etiqueta.y <= limite.abajo;
      if (etiqueta.enVista) ocupados.push({ x: etiqueta.x - 3, y: etiqueta.y - 3, ancho: 6, alto: 6 });
    }

    const colocadas = [];
    for (const etiqueta of etiquetas) {
      const { elemento, texto, indicador, x, y, enVista } = etiqueta;
      const posicion = enVista && colocar(etiqueta, limite, ocupados, colocadas);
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
