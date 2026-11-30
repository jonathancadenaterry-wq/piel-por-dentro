import '@fontsource/fredoka/latin-700.css';
import './estilos.css';
import { crearEscena } from './escena/crearEscena.js';
import { activarGestos } from './ui/gestos.js';
import { activarSelector } from './ui/selectorPasos.js';

const lienzo = document.querySelector('#maqueta');
const boton = document.querySelector('#reiniciar');
const nombre = document.querySelector('#nombre');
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
  activarSelector(document.querySelector('#selector'), nombre, escena.cambiarPaso);
}
