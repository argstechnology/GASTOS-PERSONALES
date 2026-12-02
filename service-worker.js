/**
 * SERVICE WORKER: guarda una copia de los archivos de la app en el teléfono
 * para que abra al instante y funcione SIN INTERNET.
 *
 * ⚠️  CADA VEZ QUE CAMBIES CUALQUIER ARCHIVO DE LA APP:
 *     1. Sube el número de VERSION (ej.: 'v1' → 'v2').
 *     2. Si agregaste o quitaste archivos, actualiza la lista ARCHIVOS.
 *        (la prueba `node pruebas/service-worker.prueba.mjs` lo verifica)
 *     Así los teléfonos detectan que hay una versión nueva y la app ofrece
 *     "Actualizar".
 *
 * Los datos (gastos) NO están aquí: viven en IndexedDB y no se tocan al
 * actualizar.
 */

const VERSION = 'v1';
const PREFIJO = 'gastos-app-';
const CACHE = `${PREFIJO}${VERSION}`;

// Todo lo que la app necesita para funcionar sin conexión.
// Rutas relativas para que funcione también dentro de una subcarpeta
// (por ejemplo, https://usuario.github.io/gastos-personales/).
const ARCHIVOS = [
  './',
  './manifest.json',
  './css/estilos.css',
  './js/app.js',
  './js/almacenamiento/almacen.js',
  './js/almacenamiento/indexeddb.js',
  './js/logica/categorias.js',
  './js/logica/csv.js',
  './js/logica/formato.js',
  './js/logica/gastos.js',
  './js/logica/ids.js',
  './js/logica/meses.js',
  './js/logica/respaldo.js',
  './js/logica/resumen.js',
  './js/ui/ajustes.js',
  './js/ui/componentes.js',
  './js/ui/eventos.js',
  './js/ui/instalacion.js',
  './js/ui/lista.js',
  './js/ui/navegacion.js',
  './js/ui/registro.js',
  './js/ui/respaldo.js',
  './js/ui/resumen.js',
  './js/ui/selector-mes.js',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png',
  './icons/icono-192.png',
  './icons/icono-512.png',
  './icons/icono-maskable-512.png',
];

// En la computadora (localhost) se usa "primero la red" para ver los cambios
// al instante mientras se desarrolla. En el teléfono, "primero la copia".
const EN_DESARROLLO = ['localhost', '127.0.0.1', '[::1]'].includes(self.location.hostname);

/* 1. Instalar: descargar y guardar todos los archivos. */
self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ARCHIVOS.map((a) => new Request(a, { cache: 'reload' })))),
  );
  // No se activa solo: espera a que la persona toque "Actualizar"
  // (excepto la primera vez, cuando no hay versión anterior).
});

/* 2. Activar: borrar copias de versiones anteriores y tomar el control. */
self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys()
      .then((nombres) => Promise.all(
        nombres.filter((n) => n.startsWith(PREFIJO) && n !== CACHE).map((n) => caches.delete(n)),
      ))
      .then(() => self.clients.claim()),
  );
});

/* La página pide activar la versión nueva cuando se toca "Actualizar". */
self.addEventListener('message', (evento) => {
  if (evento.data?.tipo === 'ACTUALIZAR') self.skipWaiting();
});

/* 3. Responder pedidos de archivos. */
self.addEventListener('fetch', (evento) => {
  const { request } = evento;
  if (request.method !== 'GET') return;
  if (new URL(request.url).origin !== self.location.origin) return;

  // Abrir la app (cualquier dirección) → la página principal guardada.
  const pedido = request.mode === 'navigate' ? './' : request;
  evento.respondWith(EN_DESARROLLO ? primeroLaRed(request, pedido) : primeroLaCopia(request, pedido));
});

async function primeroLaCopia(request, pedido) {
  const guardado = await caches.match(pedido, { ignoreSearch: true });
  return guardado ?? fetch(request);
}

async function primeroLaRed(request, pedido) {
  try {
    const respuesta = await fetch(request);
    if (respuesta.ok && !respuesta.redirected) {
      const cache = await caches.open(CACHE);
      await cache.put(pedido, respuesta.clone());
    }
    return respuesta;
  } catch {
    const guardado = await caches.match(pedido, { ignoreSearch: true });
    if (guardado) return guardado;
    throw new Error('Sin conexión y sin copia guardada');
  }
}
