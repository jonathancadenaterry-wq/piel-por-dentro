import {
  ACESFilmicToneMapping, CanvasTexture, DirectionalLight, HemisphereLight, MathUtils, Mesh,
  PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Raycaster, Scene,
  MeshBasicMaterial, Spherical, TOUCH, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { fondoBase, crearBloque } from '../piezas/bloque.js';
import { crearContenidoFoliculo } from '../piezas/contenidoFoliculo.js';
import { crearFoliculo } from '../piezas/foliculo.js';
import { crearTejido } from '../piezas/tejido.js';
import { pasos } from '../contenido/pasos.js';
import { animarPasos } from '../pasos/animarPasos.js';
import { comprobarVisibilidad } from './visibilidad.js';

function crearSombraDeContacto() {
  const lienzo = document.createElement('canvas');
  lienzo.width = lienzo.height = 96;
  const contexto = lienzo.getContext('2d');
  const degradado = contexto.createRadialGradient(48, 48, 9, 48, 48, 48);
  degradado.addColorStop(0, 'rgba(75, 106, 130, 0.36)');
  degradado.addColorStop(0.58, 'rgba(75, 106, 130, 0.25)');
  degradado.addColorStop(1, 'rgba(75, 106, 130, 0)');
  contexto.fillStyle = degradado;
  contexto.fillRect(0, 0, 96, 96);
  const material = new MeshBasicMaterial({
    map: new CanvasTexture(lienzo), transparent: true, depthWrite: false, toneMapped: false,
  });
  const sombra = new Mesh(new PlaneGeometry(8.8, 4.8), material);
  sombra.rotation.x = -Math.PI / 2;
  sombra.position.set(0.33, fondoBase - 0.035, -0.18);
  return sombra;
}

export function crearEscena(lienzo, actualizarEtiquetas) {
  const escena = new Scene();
  const render = new WebGLRenderer({ canvas: lienzo, antialias: true, alpha: true });
  render.toneMapping = ACESFilmicToneMapping;
  render.toneMappingExposure = 1.03;
  render.shadowMap.enabled = true;
  render.shadowMap.type = PCFShadowMap;
  render.shadowMap.autoUpdate = false;
  render.shadowMap.needsUpdate = true;

  const entorno = new RoomEnvironment();
  const generador = new PMREMGenerator(render);
  escena.environment = generador.fromScene(entorno, 0.04, 0.1, 100, { size: 64 }).texture;
  escena.environmentIntensity = 0.32;
  entorno.dispose();
  generador.dispose();
  escena.add(new HemisphereLight(0xd9efff, 0xffc8a7, 1.55));

  const luz = new DirectionalLight(0xffeee0, 1.85);
  luz.position.set(-3.8, 7, 5);
  luz.castShadow = true;
  luz.shadow.mapSize.set(768, 768);
  luz.shadow.camera.left = luz.shadow.camera.bottom = -4.8;
  luz.shadow.camera.right = luz.shadow.camera.top = 4.8;
  luz.shadow.camera.far = 19;
  luz.shadow.normalBias = 0.023;
  luz.shadow.radius = 3;
  escena.add(luz);

  escena.add(crearSombraDeContacto());

  const foliculo = crearFoliculo();
  const { gota, trayectoSebo, zonaToque } = foliculo;
  const { bloque, actualizarBloque, anclajes: anclajesBloque, contornos } = crearBloque();
  const { tejido, recorridoGlobulos, actualizarTejido, anclajes: anclajesTejido } = crearTejido();
  const contenido = crearContenidoFoliculo(foliculo.materialSebo, recorridoGlobulos);
  const anclajes = {
    ...anclajesBloque, ...anclajesTejido, ...foliculo.anclajes, ...contenido.anclajes,
    hipodermis: [...anclajesTejido.hipodermis.slice(0, 2), ...anclajesBloque.hipodermis, ...anclajesTejido.hipodermis.slice(2)],
    vasos: [...anclajesTejido.vasos.slice(0, 6), ...anclajesBloque.vasos, ...anclajesTejido.vasos.slice(6)],
  };
  zonaToque.updateMatrixWorld();
  escena.add(bloque, tejido, foliculo.grupo, contenido.grupo);
  const esVisible = comprobarVisibilidad(bloque, tejido, foliculo.grupo, contenido.grupo);
  const animacion = animarPasos();
  const { estado } = animacion;
  actualizarPiezas();

  const camara = new PerspectiveCamera(34, 1, 0.1, 120);
  const controles = new OrbitControls(camara, lienzo);
  controles.target.set(0, 0.32, 0);
  controles.enablePan = false;
  controles.enableDamping = true;
  controles.dampingFactor = 0.13;
  controles.rotateSpeed = 0.66;
  controles.zoomSpeed = 0.79;
  controles.zoomToCursor = true;
  controles.minPolarAngle = 0.86;
  controles.maxPolarAngle = 1.52;
  controles.minAzimuthAngle = -0.84;
  controles.maxAzimuthAngle = 0.88;
  controles.touches.TWO = TOUCH.DOLLY_PAN;

  let enfoque = false;
  let encuadres;
  let vuelo;
  let pasoActual = 0;
  const orbita = new Spherical();
  const relativo = new Vector3();
  let cuadro;
  let inicioGota;
  let vistaPendiente = false;
  let enTransicion = false;
  const punto = new Vector3();
  const puntero = new Vector2();
  const rayo = new Raycaster();

  function pedirCuadro() {
    cuadro ??= requestAnimationFrame(dibujar);
  }

  function actualizarPiezas(modelo = estado, actualizarMaterial = true) {
    actualizarBloque(modelo, actualizarMaterial);
    contenido.actualizarContenido(modelo);
    foliculo.actualizarFoliculo(modelo);
    actualizarTejido(modelo);
  }

  function muestrearPasos(ahora, preparar) {
    // Se consultan las poses finales para que el mismo rótulo tenga sitio en los cuatro pasos.
    const mostrarGota = gota.visible;
    gota.visible = false;
    const muestras = pasos.map(({ estado: modelo, nombres }) => {
      actualizarPiezas(modelo, false);
      contenido.animarBacterias(modelo, 0);
      escena.updateMatrixWorld(true);
      return preparar(contornos(modelo), nombres, modelo);
    });
    actualizarPiezas();
    contenido.animarBacterias(estado, ahora);
    gota.visible = mostrarGota;
    escena.updateMatrixWorld(true);
    return muestras;
  }

  function dibujar(ahora) {
    cuadro = undefined;
    const cambiaGeometria = enTransicion || inicioGota !== undefined;
    // La animación de las piezas no vuelve a activar la inercia de la cámara.
    if (vuelo) actualizarVista(ahora);
    if (vistaPendiente) {
      vistaPendiente = false;
      controles.update();
    }
    if (enTransicion) {
      enTransicion = animacion.actualizar(ahora);
      actualizarPiezas();
      if (!enTransicion) {
        render.shadowMap.needsUpdate = true;
        pedirCuadro();
      }
    }
    contenido.animarBacterias(estado, ahora);

    let avance = 0;
    let escala = estado.gota;
    if (inicioGota !== undefined) {
      const segundos = (ahora - inicioGota) / 1000;
      if (segundos < 2.08) {
        avance = MathUtils.smootherstep(segundos, 0, 1.65);
        escala *= 1 - MathUtils.smoothstep(segundos, 1.65, 2.08);
      } else {
        inicioGota = undefined;
      }
    }
    gota.visible = escala > 0.001;
    gota.position.copy(trayectoSebo.getPoint(avance, punto));
    gota.scale.set(0.035 * escala, 0.051 * escala, 0.036 * escala);

    if (enTransicion || vuelo || inicioGota !== undefined || estado.bacterias > 0.001) pedirCuadro();
    render.render(escena, camara);
    actualizarEtiquetas(camara, anclajes, esVisible, cambiaGeometria,
      () => contornos(estado), enfoque, pasoActual, (preparar) => muestrearPasos(ahora, preparar), pedirCuadro);
  }

  function cambiarPaso(indice) {
    pasoActual = indice;
    animacion.moverA(indice, performance.now());
    enTransicion = true;
    pedirCuadro();
  }

  function encuadreActual() {
    return encuadres[Number(enfoque)];
  }

  function limitesDeVista(distancia) {
    controles.minDistance = Math.max(4.8, distancia * 0.41);
    controles.maxDistance = distancia * 1.3;
  }

  function restaurarVista() {
    const { objetivo, distancia, inclinacion } = encuadreActual();
    // Se vacía la inercia anterior para que el encuadre no se desplace al volver.
    controles.enableDamping = false;
    controles.update();
    vuelo = undefined;
    controles.target.copy(objetivo);
    limitesDeVista(distancia);
    camara.position.setFromSpherical(orbita.set(distancia, inclinacion, 0.27)).add(objetivo);
    controles.update();
    controles.enableDamping = true;
    pedirCuadro();
  }

  function enfocar(activo) {
    enfoque = activo;
    controles.enableDamping = false;
    controles.update();
    const desde = new Spherical().setFromVector3(relativo.subVectors(camara.position, controles.target));
    vuelo = { inicio: performance.now(), desde, objetivo: controles.target.clone() };
    controles.minDistance = Math.min(desde.radius, encuadreActual().distancia) * 0.40;
    controles.maxDistance = Math.max(desde.radius, encuadreActual().distancia) * 1.30;
    pedirCuadro();
  }

  function actualizarVista(ahora) {
    const { objetivo, distancia, inclinacion } = encuadreActual();
    const avance = MathUtils.smootherstep(ahora - vuelo.inicio, 0, 620);
    controles.target.lerpVectors(vuelo.objetivo, objetivo, avance);
    const { radius, phi, theta } = vuelo.desde;
    orbita.set(MathUtils.lerp(radius, distancia, avance),
      MathUtils.lerp(phi, inclinacion, avance), MathUtils.lerp(theta, 0.27, avance));
    camara.position.setFromSpherical(orbita).add(controles.target);
    controles.update();
    if (avance === 1) terminarVuelo();
  }

  function terminarVuelo() {
    vuelo = undefined;
    limitesDeVista(encuadreActual().distancia);
    controles.enableDamping = true;
  }

  function tocarFoliculo(x, y) {
    if (estado.gota !== 1 || enTransicion) return;
    const cuadroLienzo = lienzo.getBoundingClientRect();
    puntero.set((x - cuadroLienzo.left) / cuadroLienzo.width * 2 - 1,
      1 - (y - cuadroLienzo.top) / cuadroLienzo.height * 2);
    rayo.setFromCamera(puntero, camara);
    if (rayo.intersectObject(zonaToque, false).length && inicioGota === undefined) {
      inicioGota = performance.now();
      pedirCuadro();
    }
  }

  function ajustarTamano() {
    const ancho = lienzo.clientWidth;
    const alto = lienzo.clientHeight;
    if (!ancho || !alto) return;
    const aspecto = ancho / alto;
    const anterior = encuadres && encuadreActual();
    const vertical = aspecto < 1;
    const distanciaPorAltura = alto <= 540 && !vertical ? 13.3 : 11.1;
    const distanciaPorAncho = (vertical ? 12.05 : 12.15) / aspecto;
    // En vertical queda aire sobre la lesión para los nombres y el título.
    encuadres = [
      { objetivo: new Vector3(0, vertical ? 0.32 : -0.28, 0),
        // En horizontal la vista inicial también deja ver el piso de papilas.
        inclinacion: 1.19, distancia: Math.max(distanciaPorAltura, distanciaPorAncho) },
      { objetivo: new Vector3(-0.32, vertical ? 0.82 : 0.62, 0.80),
        inclinacion: vertical ? 1.19 : 1.25, distancia: Math.max(6.8, 7.38 / aspecto) },
    ];
    camara.aspect = aspecto;
    camara.updateProjectionMatrix();
    render.setPixelRatio(Math.min(devicePixelRatio, 2));
    render.setSize(ancho, alto, false);

    if (!anterior || vuelo) {
      restaurarVista();
      return;
    }
    const { objetivo, distancia } = encuadreActual();
    relativo.subVectors(camara.position, controles.target).multiplyScalar(distancia / anterior.distancia);
    limitesDeVista(distancia);
    controles.target.copy(objetivo);
    camara.position.copy(objetivo).add(relativo);
    controles.update();
    pedirCuadro();
  }

  controles.addEventListener('start', () => { if (vuelo) terminarVuelo(); });
  controles.addEventListener('change', () => {
    vistaPendiente = true;
    pedirCuadro();
  });
  ajustarTamano();
  new ResizeObserver(ajustarTamano).observe(lienzo);
  return { restaurarVista, tocarFoliculo, cambiarPaso, enfocar, pedirCuadro };
}
