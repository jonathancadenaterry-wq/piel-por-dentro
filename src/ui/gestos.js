export function activarGestos(lienzo, restaurarVista, tocarFoliculo) {
  const punteros = new Map();
  let ultimoToque;
  let toquePendiente;
  let gestoMultiple = false;

  lienzo.addEventListener('pointerdown', (evento) => {
    if (evento.button !== 0) return;
    punteros.set(evento.pointerId, { x: evento.clientX, y: evento.clientY, movido: false });
    if (punteros.size > 1) {
      gestoMultiple = true;
      ultimoToque = undefined;
      clearTimeout(toquePendiente);
    }
  });

  lienzo.addEventListener('pointermove', (evento) => {
    const inicio = punteros.get(evento.pointerId);
    if (inicio && Math.hypot(evento.clientX - inicio.x, evento.clientY - inicio.y) > 8) {
      inicio.movido = true;
    }
  });

  function terminar(evento) {
    const inicio = punteros.get(evento.pointerId);
    if (!inicio) return;
    punteros.delete(evento.pointerId);
    const esToque = evento.type === 'pointerup' && !inicio.movido && !gestoMultiple;
    if (punteros.size === 0) gestoMultiple = false;
    if (!esToque) {
      ultimoToque = undefined;
      return;
    }

    const { clientX: x, clientY: y, pointerType } = evento;
    const ahora = performance.now();
    if (ultimoToque && pointerType === ultimoToque.tipo && ahora - ultimoToque.tiempo < 310
      && Math.hypot(x - ultimoToque.x, y - ultimoToque.y) < 32) {
      clearTimeout(toquePendiente);
      ultimoToque = undefined;
      restaurarVista();
      return;
    }

    ultimoToque = { x, y, tiempo: ahora, tipo: pointerType };
    clearTimeout(toquePendiente);
    toquePendiente = setTimeout(() => tocarFoliculo(x, y), 310);
  }

  lienzo.addEventListener('pointerup', terminar);
  lienzo.addEventListener('pointercancel', terminar);
  lienzo.addEventListener('pointerleave', terminar);
}
