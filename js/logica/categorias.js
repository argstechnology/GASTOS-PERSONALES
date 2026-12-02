/**
 * Categorías de gasto. Cada categoría tiene:
 *   { id, nombre, icono, orden }
 * Los gastos guardan el `id` de la categoría, así que renombrar una
 * categoría no afecta a los gastos ya registrados.
 */
import { almacen } from '../almacenamiento/almacen.js';
import { generarId } from './ids.js';

export const CATEGORIAS_POR_DEFECTO = [
  { id: 'comida', nombre: 'Comida', icono: '🍽️' },
  { id: 'transporte', nombre: 'Transporte', icono: '🚌' },
  { id: 'casa', nombre: 'Casa', icono: '🏠' },
  { id: 'servicios', nombre: 'Servicios', icono: '💡' },
  { id: 'salud', nombre: 'Salud', icono: '💊' },
  { id: 'entretenimiento', nombre: 'Entretenimiento', icono: '🎬' },
  { id: 'compras', nombre: 'Compras', icono: '🛍️' },
  { id: 'otros', nombre: 'Otros', icono: '📦' },
].map((categoria, indice) => ({ ...categoria, orden: indice }));

export const LARGO_MAXIMO_NOMBRE = 20;
export const ICONO_POR_DEFECTO = '🏷️';

/** Error con la lista de problemas encontrados. */
export class ErrorCategoria extends Error {
  constructor(errores) {
    super(errores.join(' '));
    this.name = 'ErrorCategoria';
    this.errores = errores;
  }
}

/**
 * Devuelve las categorías ordenadas. La primera vez que se usa la app
 * (no hay ninguna guardada) crea las categorías por defecto.
 */
export async function obtenerCategorias() {
  let categorias = await almacen.listarCategorias();
  if (categorias.length === 0) {
    await almacen.guardarCategorias(CATEGORIAS_POR_DEFECTO);
    categorias = CATEGORIAS_POR_DEFECTO.map((c) => ({ ...c }));
  }
  return categorias.sort((a, b) => a.orden - b.orden);
}

/** Toma solo el primer emoji/carácter visible de lo que se escribió. */
export function primerIcono(texto) {
  const limpio = String(texto ?? '').trim();
  if (!limpio) return ICONO_POR_DEFECTO;
  if (globalThis.Intl?.Segmenter) {
    const [primero] = new Intl.Segmenter('es', { granularity: 'grapheme' }).segment(limpio);
    return primero.segment;
  }
  return Array.from(limpio)[0];
}

function validar({ nombre }, categorias, idActual) {
  const errores = [];
  if (!nombre) errores.push('Escribe un nombre.');
  else if (nombre.length > LARGO_MAXIMO_NOMBRE) errores.push(`Máximo ${LARGO_MAXIMO_NOMBRE} letras.`);
  const repetida = categorias.some(
    (c) => c.id !== idActual && c.nombre.toLocaleLowerCase('es') === nombre.toLocaleLowerCase('es'),
  );
  if (repetida) errores.push('Ya existe una categoría con ese nombre.');
  return errores;
}

function normalizar(datos) {
  return {
    nombre: String(datos.nombre ?? '').trim().replace(/\s+/g, ' '),
    icono: primerIcono(datos.icono),
  };
}

export async function crearCategoria(datos) {
  const categorias = await obtenerCategorias();
  const limpio = normalizar(datos);
  const errores = validar(limpio, categorias, null);
  if (errores.length) throw new ErrorCategoria(errores);

  const orden = categorias.reduce((max, c) => Math.max(max, c.orden), -1) + 1;
  const categoria = { id: generarId(), ...limpio, orden };
  await almacen.guardarCategoria(categoria);
  return categoria;
}

export async function actualizarCategoria(id, datos) {
  const categorias = await obtenerCategorias();
  const actual = categorias.find((c) => c.id === id);
  if (!actual) throw new ErrorCategoria(['La categoría ya no existe.']);

  const limpio = normalizar(datos);
  const errores = validar(limpio, categorias, id);
  if (errores.length) throw new ErrorCategoria(errores);

  const categoria = { ...actual, ...limpio };
  await almacen.guardarCategoria(categoria);
  return categoria;
}

/** Sube (-1) o baja (+1) una categoría en el orden. */
export async function moverCategoria(id, direccion) {
  const categorias = await obtenerCategorias();
  const indice = categorias.findIndex((c) => c.id === id);
  const destino = indice + direccion;
  if (indice < 0 || destino < 0 || destino >= categorias.length) return categorias;

  [categorias[indice], categorias[destino]] = [categorias[destino], categorias[indice]];
  categorias.forEach((c, i) => { c.orden = i; });
  await almacen.guardarCategorias(categorias);
  return categorias;
}

/**
 * A qué categoría pasan los gastos si se elimina `id`:
 * a "Otros" si existe; si no, a la última de la lista.
 */
export function categoriaDeReemplazo(id, categorias) {
  const resto = categorias.filter((c) => c.id !== id);
  return resto.find((c) => c.id === 'otros') ?? resto.at(-1) ?? null;
}

export async function contarGastosDeCategoria(id) {
  const gastos = await almacen.listarGastos();
  return gastos.filter((g) => g.categoria === id).length;
}

/**
 * Elimina una categoría. Sus gastos NO se pierden: pasan a la categoría
 * de reemplazo. Devuelve { movidos, reemplazo }.
 */
export async function eliminarCategoria(id) {
  const categorias = await obtenerCategorias();
  if (categorias.length <= 1) throw new ErrorCategoria(['Debe quedar al menos una categoría.']);
  const reemplazo = categoriaDeReemplazo(id, categorias);

  const ahora = new Date().toISOString();
  const afectados = (await almacen.listarGastos())
    .filter((g) => g.categoria === id)
    .map((g) => ({ ...g, categoria: reemplazo.id, actualizado_en: ahora }));
  if (afectados.length) await almacen.guardarGastos(afectados);

  await almacen.eliminarCategoria(id);
  return { movidos: afectados.length, reemplazo };
}
