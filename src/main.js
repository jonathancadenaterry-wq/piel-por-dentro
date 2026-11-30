import '@fontsource/fredoka/latin-700.css';
import './estilos.css';
import { pasos } from './contenido/pasos.js';
import { crearEscena } from './escena/crearEscena.js';
import { activarGestos } from './ui/gestos.js';

const lienzo = document.querySelector('#maqueta');
const boton = document.querySelector('#reiniciar');
const nombre = document.querySelector('#nombre');
nombre.textContent = pasos[0].nombre;

let escena;
try {
  escena = crearEscena(lienzo);
} catch (error) {
  nombre.textContent = 'La vista 3D no está disponible';
  console.error(error);
}

if (escena) {
  activarGestos(lienzo, escena.restaurarVista, escena.tocarFoliculo);
  boton.addEventListener('click', escena.restaurarVista);
  boton.disabled = false;
}
