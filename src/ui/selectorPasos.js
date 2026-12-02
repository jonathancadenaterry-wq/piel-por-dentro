import { pasos } from '../contenido/pasos.js';

export function activarSelector(selector, titulo, cambiarPaso) {
  const anterior = selector.querySelector('#anterior');
  const siguiente = selector.querySelector('#siguiente');
  const numeros = selector.querySelector('#numeros');
  const botones = pasos.map(({ nombre }, indice) => {
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.textContent = indice + 1;
    boton.setAttribute('aria-label', `Paso ${indice + 1}. ${nombre}`);
    boton.addEventListener('click', () => seleccionar(indice));
    return boton;
  });
  numeros.replaceChildren(...botones);
  selector.style.setProperty('--cantidad', botones.length);
  selector.style.setProperty('--cantidad-fr', `${botones.length}fr`);

  let actual;
  function seleccionar(indice) {
    if (indice === actual || indice < 0 || indice >= pasos.length) return;
    const inicial = actual === undefined;
    botones[actual]?.removeAttribute('aria-current');
    actual = indice;
    titulo.textContent = pasos[indice].nombre;
    botones[indice].setAttribute('aria-current', 'step');
    anterior.disabled = indice === 0;
    siguiente.disabled = indice === pasos.length - 1;
    if (!inicial) cambiarPaso(indice);
  }

  anterior.addEventListener('click', () => seleccionar(actual - 1));
  siguiente.addEventListener('click', () => seleccionar(actual + 1));
  seleccionar(0);
  selector.hidden = false;
}
