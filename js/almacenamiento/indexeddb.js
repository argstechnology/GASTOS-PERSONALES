/**
 * Implementación del almacenamiento usando IndexedDB (la base de datos que
 * trae el navegador). Los datos se guardan SOLO en este dispositivo.
 *
 * Nadie más en la app importa este archivo directamente: todos usan
 * `almacen.js`. Así, en la Fase 2 se puede escribir otra implementación
 * (por ejemplo, en la nube) con las mismas funciones y cambiarla allí.
 */

const NOMBRE_BD = 'gastos-personales';
const VERSION_BD = 1;

let conexion = null;

/** Abre la base de datos (una sola vez) y crea las tablas si no existen. */
function abrir() {
  if (conexion) return conexion;

  conexion = new Promise((resolve, reject) => {
    const solicitud = indexedDB.open(NOMBRE_BD, VERSION_BD);

    solicitud.onupgradeneeded = () => {
      const bd = solicitud.result;
      if (!bd.objectStoreNames.contains('gastos')) {
        const gastos = bd.createObjectStore('gastos', { keyPath: 'id' });
        gastos.createIndex('fecha', 'fecha'); // para buscar por mes rápido
      }
      if (!bd.objectStoreNames.contains('categorias')) {
        bd.createObjectStore('categorias', { keyPath: 'id' });
      }
    };

    solicitud.onsuccess = () => {
      const bd = solicitud.result;
      // Si otra pestaña actualiza la estructura, cerramos para no bloquearla.
      bd.onversionchange = () => {
        bd.close();
        conexion = null;
      };
      resolve(bd);
    };

    solicitud.onerror = () => reject(solicitud.error);
  });

  conexion.catch(() => {
    conexion = null; // permite reintentar más tarde
  });
  return conexion;
}

/**
 * Ejecuta una operación dentro de una transacción y espera a que termine.
 * `fn` recibe la transacción; si devuelve una solicitud de IndexedDB, se
 * entrega su resultado; si devuelve otro valor, se entrega ese valor.
 */
async function transaccion(almacenes, modo, fn) {
  const bd = await abrir();
  return new Promise((resolve, reject) => {
    const tx = bd.transaction(almacenes, modo);
    const salida = fn(tx);
    tx.oncomplete = () => resolve(salida instanceof IDBRequest ? salida.result : salida);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('La operación fue cancelada.'));
  });
}

/* ---------------------------- Gastos ---------------------------- */

export function obtenerGasto(id) {
  return transaccion('gastos', 'readonly', (tx) => tx.objectStore('gastos').get(id))
    .then((gasto) => gasto ?? null);
}

export function listarGastos() {
  return transaccion('gastos', 'readonly', (tx) => tx.objectStore('gastos').getAll());
}

/** Gastos cuya fecha (AAAA-MM-DD) está entre `desde` y `hasta`, ambas incluidas. */
export function listarGastosEntre(desde, hasta) {
  return transaccion('gastos', 'readonly', (tx) =>
    tx.objectStore('gastos').index('fecha').getAll(IDBKeyRange.bound(desde, hasta)),
  );
}

/** Crea o reemplaza un gasto (según su id). */
export function guardarGasto(gasto) {
  return transaccion('gastos', 'readwrite', (tx) => {
    tx.objectStore('gastos').put(gasto);
    return gasto;
  });
}

/** Crea o reemplaza varios gastos en una sola operación (todo o nada). */
export function guardarGastos(gastos) {
  return transaccion('gastos', 'readwrite', (tx) => {
    const almacen = tx.objectStore('gastos');
    gastos.forEach((gasto) => almacen.put(gasto));
    return gastos.length;
  });
}

export function eliminarGasto(id) {
  return transaccion('gastos', 'readwrite', (tx) => {
    tx.objectStore('gastos').delete(id);
  });
}

/* -------------------------- Categorías -------------------------- */

export function listarCategorias() {
  return transaccion('categorias', 'readonly', (tx) => tx.objectStore('categorias').getAll());
}

export function guardarCategoria(categoria) {
  return transaccion('categorias', 'readwrite', (tx) => {
    tx.objectStore('categorias').put(categoria);
    return categoria;
  });
}

export function guardarCategorias(categorias) {
  return transaccion('categorias', 'readwrite', (tx) => {
    const almacen = tx.objectStore('categorias');
    categorias.forEach((categoria) => almacen.put(categoria));
    return categorias.length;
  });
}

export function eliminarCategoria(id) {
  return transaccion('categorias', 'readwrite', (tx) => {
    tx.objectStore('categorias').delete(id);
  });
}
