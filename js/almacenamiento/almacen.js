/**
 * PUNTO ÚNICO DE ACCESO A LOS DATOS.
 *
 * El resto de la app solo importa `almacen` desde aquí. Para cambiar dónde
 * se guardan los datos (por ejemplo, una base de datos en la nube en la
 * Fase 2), basta con crear otro archivo con las mismas funciones y cambiar
 * la línea del `import`.
 *
 * Funciones que debe ofrecer cualquier implementación (todas devuelven
 * una promesa):
 *
 *   Gastos
 *     obtenerGasto(id)               → gasto | null
 *     listarGastos()                 → gasto[]
 *     listarGastosEntre(desde, hasta)→ gasto[]   (fechas 'AAAA-MM-DD', incluidas)
 *     guardarGasto(gasto)            → gasto     (crea o reemplaza)
 *     guardarGastos(gastos)          → cantidad  (todo o nada)
 *     eliminarGasto(id)
 *
 *   Categorías
 *     listarCategorias()             → categoria[]
 *     guardarCategoria(categoria)    → categoria
 *     guardarCategorias(categorias)  → cantidad
 *     eliminarCategoria(id)
 */
import * as implementacion from './indexeddb.js';

export const almacen = implementacion;
