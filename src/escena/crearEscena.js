import {
  ACESFilmicToneMapping, Box3, CanvasTexture, DirectionalLight, HemisphereLight, MathUtils, Mesh,
  PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Raycaster, Scene,
  MeshBasicMaterial, Spherical, TOUCH, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { basePiel, crearBloque } from '../piezas/bloque.js';
import { crearContenidoFoliculo } from '../piezas/contenidoFoliculo.js';
import { crearFoliculo } from '../piezas/foliculo.js';
import { alturaPiel, centroPoroZ, ejeFoliculo, fondoPiel } from '../piezas/perfilFoliculo.js';
import { crearTejido } from '../piezas/tejido.js';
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
  sombra.position.set(0.33, basePiel - 0.075, -0.18);
  return sombra;
}

function esquinasDe(caja) {
  const esquinas = [];
  const aristas = [];
  for (const x of [caja.min.x, caja.max.x]) {
    for (const y of [caja.min.y, caja.max.y]) {
      for (const z of [caja.min.z, caja.max.z]) esquinas.push(new Vector3(x, y, z));
    }
  }
  // Cada arista conecta dos esquinas que solo difieren en un eje.
  for (const [i, origen] of esquinas.entries()) {
    for (const eje of [1, 2, 4]) {
      if ((i & eje) === 0) aristas.push([origen, esquinas[i | eje]]);
    }
  }
  return { esquinas, aristas };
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
  const { bloque, actualizarBloque, anclajes: anclajesBloque, alturaMaxima } = crearBloque();
  const { tejido, recorridoGlobulos, actualizarMusculo, anclajes: anclajesTejido } = crearTejido();
  const anclajes = {
    ...anclajesBloque, ...anclajesTejido, ...foliculo.anclajes,
    hipodermis: [...anclajesTejido.hipodermis, ...anclajesBloque.hipodermis],
  };
  const contenido = crearContenidoFoliculo(foliculo.materialSebo, recorridoGlobulos);
  zonaToque.updateMatrixWorld();
  escena.add(bloque, tejido, foliculo.grupo, contenido.grupo);
  // El techo de la envolvente sigue el relieve solo en la zona del poro.
  const silueta = new Box3().setFromObject(bloque);
  const techo = alturaPiel + 0.052;
  silueta.max.y = techo;
  const { aristas } = esquinasDe(silueta);
  const ejePoro = ejeFoliculo(alturaPiel);
  const relieve = esquinasDe(new Box3(
    new Vector3(ejePoro - 0.41, techo - 0.16, centroPoroZ - 0.25),
    new Vector3(ejePoro + 0.41, alturaMaxima, Math.min(fondoPiel, centroPoroZ + 0.25)),
  ));
  const siluetaConRelieve = [...aristas, ...relieve.aristas];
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
  controles.minPolarAngle = 0.86;
  controles.maxPolarAngle = 1.52;
  controles.minAzimuthAngle = -0.84;
  controles.maxAzimuthAngle = 0.88;
  controles.touches.TWO = TOUCH.DOLLY_PAN;

  let distanciaInicial;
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

  function actualizarPiezas() {
    actualizarBloque(estado);
    contenido.actualizarContenido(estado);
    foliculo.actualizarGlandula(estado);
    actualizarMusculo(estado);
    const pesoRelieve = Math.max(estado.pus, 0.79 * estado.puntoBlanco, 0.32 * estado.cerrado);
    for (const i of [2, 3, 6, 7]) relieve.esquinas[i].y = MathUtils.lerp(techo, alturaMaxima, pesoRelieve);
  }

  function dibujar(ahora) {
    cuadro = undefined;
    const cambiaGeometria = enTransicion || inicioGota !== undefined;
    // La animación de las piezas no vuelve a activar la inercia de la cámara.
    if (vistaPendiente) {
      vistaPendiente = false;
      controles.update();
    }
    if (enTransicion) {
      enTransicion = animacion.actualizar(ahora);
      actualizarPiezas();
      if (!enTransicion) render.shadowMap.needsUpdate = true;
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
    gota.scale.set(0.08 * escala, 0.107 * escala, 0.078 * escala);

    if (enTransicion || inicioGota !== undefined || estado.bacterias > 0.001) pedirCuadro();
    render.render(escena, camara);
    actualizarEtiquetas(camara, anclajes, esVisible, cambiaGeometria,
      estado.cerrado > 0.01 ? siluetaConRelieve : aristas);
  }

  function cambiarPaso(indice) {
    animacion.moverA(indice, performance.now());
    enTransicion = true;
    pedirCuadro();
  }

  function restaurarVista() {
    // Se vacía la inercia anterior para que el encuadre no se desplace al volver.
    controles.enableDamping = false;
    controles.update();
    camara.position.setFromSpherical(new Spherical(distanciaInicial, camara.aspect < 1 ? 1.19 : 1.25, 0.27)).add(controles.target);
    controles.update();
    controles.enableDamping = true;
    pedirCuadro();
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
    const anterior = distanciaInicial;
    // En horizontal se reserva espacio bajo el corte para los rótulos inferiores.
    const alturaObjetivo = aspecto < 1 ? 0.32 : -0.28;
    camara.position.y += alturaObjetivo - controles.target.y;
    controles.target.y = alturaObjetivo;
    const distanciaPorAltura = alto <= 540 && aspecto > 1 ? 13.3 : 11.1;
    const distanciaPorAncho = (aspecto < 1 ? 11.58 : 12.15) / aspecto;
    distanciaInicial = Math.max(distanciaPorAltura, distanciaPorAncho);
    controles.minDistance = Math.max(4.8, distanciaInicial * 0.41);
    controles.maxDistance = distanciaInicial * 1.3;
    camara.aspect = aspecto;
    camara.updateProjectionMatrix();
    render.setPixelRatio(Math.min(devicePixelRatio, 2));
    render.setSize(ancho, alto, false);

    if (anterior) {
      camara.position.sub(controles.target).multiplyScalar(distanciaInicial / anterior).add(controles.target);
      controles.update();
      pedirCuadro();
    } else restaurarVista();
  }

  controles.addEventListener('change', () => {
    vistaPendiente = true;
    pedirCuadro();
  });
  ajustarTamano();
  new ResizeObserver(ajustarTamano).observe(lienzo);
  return { restaurarVista, tocarFoliculo, cambiarPaso, pedirCuadro };
}
