// Configuración de Vite: base «/piel-por-dentro/» (la app vive ahí en GitHub Pages; el resto de las rutas son relativas)
// y un service worker propio, sin dependencias, que se escribe al compilar.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { defineConfig } from 'vite';

// Lista recursiva de archivos de una carpeta, con rutas relativas y con «/».
function listarArchivos(carpeta, base = carpeta) {
  const salida = [];
  for (const nombre of readdirSync(carpeta).sort()) {
    const ruta = join(carpeta, nombre);
    if (statSync(ruta).isDirectory()) salida.push(...listarArchivos(ruta, base));
    else salida.push(relative(base, ruta).split(sep).join('/'));
  }
  return salida;
}

// Plantilla del service worker; __VERSION__ y __ARCHIVOS__ se reemplazan al compilar.
const PLANTILLA_SW = `// Service worker de «Tu piel por dentro». Generado al compilar: no se edita a mano.
// Solo usa Cache Storage y fetch básicos (compatible con Safari de iPhone).
const VERSION = '__VERSION__';
const PREFIJO = 'piel-por-dentro-';
const ARCHIVOS = __ARCHIVOS__;
const ALCANCE = self.registration.scope;
const ABSOLUTA = (ruta) => new URL(ruta, ALCANCE).href;
const PAGINA = ABSOLUTA('./index.html');

// Una respuesta redirigida no puede servirse a una navegación (Safari la rechaza):
// se copia en una respuesta limpia.
async function limpiar(respuesta) {
  if (!respuesta.redirected) return respuesta;
  const cuerpo = await respuesta.blob();
  return new Response(cuerpo, { status: respuesta.status, statusText: respuesta.statusText, headers: respuesta.headers });
}

async function guardarTodo() {
  const cache = await caches.open(PREFIJO + VERSION);
  for (const ruta of ARCHIVOS) {
    const respuesta = await fetch(new Request(ABSOLUTA(ruta), { cache: 'reload' }));
    if (!respuesta.ok) throw new Error('No se pudo guardar ' + ruta);
    await cache.put(ABSOLUTA(ruta), await limpiar(respuesta));
  }
  // La dirección de la carpeta (con o sin index.html) sirve la misma página.
  const pagina = await cache.match(PAGINA);
  await cache.put(ABSOLUTA('./'), pagina.clone());
}

self.addEventListener('install', (evento) => {
  evento.waitUntil(guardarTodo().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys()
      .then((nombres) => Promise.all(nombres
        .filter((nombre) => nombre.startsWith(PREFIJO) && nombre !== PREFIJO + VERSION)
        .map((nombre) => caches.delete(nombre))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (evento) => {
  const pedido = evento.request;
  if (pedido.method !== 'GET') return;
  const url = new URL(pedido.url);
  if (url.origin !== self.location.origin || !url.href.startsWith(ALCANCE)) return;
  evento.respondWith((async () => {
    const cache = await caches.open(PREFIJO + VERSION);
    // Navegación: siempre la página guardada, con o sin «?…» y con o sin index.html.
    if (pedido.mode === 'navigate') {
      const pagina = await cache.match(PAGINA);
      if (pagina) return pagina;
      return fetch(pedido);
    }
    const guardado = await cache.match(pedido.url, { ignoreSearch: true });
    return guardado || fetch(pedido);
  })());
});
`;

// Plugin: al terminar la compilación escribe dist/sw.js con la lista de archivos y
// una versión igual a una huella del contenido (cambia sola si cambia algún archivo).
function serviceWorkerPropio() {
  let carpeta = 'dist';
  return {
    name: 'service-worker-propio',
    apply: 'build',
    enforce: 'post',
    configResolved(config) {
      carpeta = join(config.root, config.build.outDir);
    },
    closeBundle() {
      const archivos = listarArchivos(carpeta).filter((a) => a !== 'sw.js');
      const huella = createHash('sha256');
      for (const archivo of archivos) {
        huella.update(archivo + '\0');
        huella.update(readFileSync(join(carpeta, archivo)));
        huella.update('\0');
      }
      const version = huella.digest('hex').slice(0, 12);
      const lista = [...archivos.map((a) => './' + a)];
      const texto = PLANTILLA_SW
        .replace('__VERSION__', version)
        .replace('__ARCHIVOS__', JSON.stringify(lista, null, 2));
      writeFileSync(join(carpeta, 'sw.js'), texto);
    },
  };
}

export default defineConfig({
  base: '/piel-por-dentro/',
  plugins: [serviceWorkerPropio()],
});
