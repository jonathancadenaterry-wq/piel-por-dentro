import '@fontsource/fredoka/latin-700.css';
import './estilos.css';
import { crearEscena } from './escena/crearEscena.js';
import { activarGestos } from './ui/gestos.js';
import { activarSelector } from './ui/selectorPasos.js';
import { crearEtiquetas } from './ui/etiquetas.js';

const lienzo = document.querySelector('#maqueta');
const boton = document.querySelector('#reiniciar');
const nombre = document.querySelector('#nombre');
const nombres = document.querySelector('#nombres');
const enfoque = document.querySelector('#enfoque');
const etiquetas = crearEtiquetas(document.querySelector('#etiquetas'), nombre, document.querySelector('.controles'));
let escena;
try {
  escena = crearEscena(lienzo, etiquetas.actualizar);
} catch (error) {
  nombre.textContent = 'La vista 3D no está disponible';
  console.error(error);
}

if (escena) {
  activarGestos(lienzo, escena.restaurarVista, escena.tocarFoliculo);
  boton.addEventListener('click', escena.restaurarVista);
  boton.disabled = false;
  activarSelector(document.querySelector('#selector'), nombre, escena.cambiarPaso);
  nombres.addEventListener('click', () => {
    const visible = nombres.getAttribute('aria-checked') === 'false';
    nombres.setAttribute('aria-checked', visible);
    etiquetas.mostrar(visible);
    escena.pedirCuadro();
  });
  enfoque.addEventListener('click', () => {
    const activo = enfoque.getAttribute('aria-checked') === 'false';
    enfoque.setAttribute('aria-checked', activo);
    escena.enfocar(activo);
  });
  nombres.hidden = enfoque.hidden = false;
}

// Service worker (modo sin internet): solo en la versión compilada, nunca en «npm run dev».
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch((error) => console.warn('Sin modo sin internet:', error));
  });
}
