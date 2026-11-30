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

function colocar(etiqueta, limite, ocupados, colocadas) {
  const { x, y, ancho, alto, direcciones } = etiqueta;
  const ultimoX = limite.derecha - ancho;
  const ultimoY = limite.abajo - alto;
  if (ultimoX < limite.izquierda || ultimoY < limite.arriba) return;

  function posicionEn(cx, cy) {
    const caja = { x: cx, y: cy, ancho, alto };
    if (ocupados.some((otra) => seCruzan(caja, otra))) return;
    const linea = {
      x, y,
      dx: Math.min(cx + ancho - 5, Math.max(cx + 5, x)) - x,
      dy: Math.min(cy + alto - 5, Math.max(cy + 5, y)) - y,
    };
    if (!colocadas.some((otra) => cruzaLinea(otra.caja, linea) || cruzaLinea(caja, otra.linea))) {
      return { caja, linea };
    }
  }

  for (const distancia of [15, 29, 47, 70, 96]) {
    for (const [dx, dy] of direcciones) {
      const cx = Math.min(ultimoX, Math.max(limite.izquierda, x + dx * (distancia + ancho / 2) - ancho / 2));
      const cy = Math.min(ultimoY, Math.max(limite.arriba, y + dy * (distancia + alto / 2) - alto / 2));
      const posicion = posicionEn(cx, cy);
      if (posicion) return posicion;
    }
  }

  // Entre las posiciones preferidas aún puede quedar espacio en pantallas bajas.
  let masCercana;
  let menorDistancia = Infinity;
  for (let cy = limite.arriba; ; cy = Math.min(ultimoY, cy + margen)) {
    for (let cx = limite.izquierda; ; cx = Math.min(ultimoX, cx + margen)) {
      const distancia = (cx + ancho / 2 - x) ** 2 + (cy + alto / 2 - y) ** 2;
      if (distancia < menorDistancia) {
        const posicion = posicionEn(cx, cy);
        if (posicion) {
          masCercana = posicion;
          menorDistancia = distancia;
        }
      }
      if (cx === ultimoX) break;
    }
    if (cy === ultimoY) break;
  }
  return masCercana;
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
  const ultimaVista = new Matrix4();
  const ultimaProyeccion = new Matrix4();
  const observador = new ResizeObserver(() => { medir = true; });
  observador.observe(lista.parentElement);
  observador.observe(titulo);
  observador.observe(controles);

  function mostrar(visible) {
    lista.hidden = !visible;
    medir = true;
  }

  function actualizar(camara, anclajes, esVisible, cambiaGeometria) {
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
      for (const { elemento } of etiquetas) elemento.hidden = false;
      for (const etiqueta of etiquetas) {
        etiqueta.ancho = etiqueta.texto.offsetWidth;
        etiqueta.alto = etiqueta.texto.offsetHeight;
      }
      medir = false;
    }

    const ocupados = [];
    for (const etiqueta of etiquetas) {
      etiqueta.enVista = anclajes[etiqueta.id].some(({ pieza, punto: ubicar }) => {
        ubicar(punto);
        proyectado.copy(punto).project(camara);
        const x = (proyectado.x + 1) * ancho / 2;
        const y = (1 - proyectado.y) * alto / 2;
        if (Math.abs(proyectado.z) > 1 || x < 3 || x > ancho - 3
          || y < limite.arriba || y > limite.abajo || !esVisible(camara, punto, pieza)) return false;
        etiqueta.x = x;
        etiqueta.y = y;
        ocupados.push({ x: x - 3, y: y - 3, ancho: 6, alto: 6 });
        return true;
      });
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
