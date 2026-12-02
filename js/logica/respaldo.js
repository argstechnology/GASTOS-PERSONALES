/**
 * Respaldo en CSV: exportar todos los gastos e importarlos de vuelta.
 *
 * Formato del archivo (pensado para Excel en Perú):
 *   - Codificación UTF-8 con BOM (tildes y emojis correctos).
 *   - Separador: coma. Decimales con punto: 12.50
 *   - Columnas: id, fecha, monto, categoria, descripcion, metodo_pago,
 *               creado_en, actualizado_en
 *   - categoria y metodo_pago van con su NOMBRE ("Comida", "Yape/Plin"),
 *     para que se lean bien en Excel.
 *
 * Al importar, los gastos se COMBINAN con los que ya hay (no se borra nada):
 *   - Mismo id que uno existente → se actualiza con los datos del archivo.
 *   - Id nuevo o vacío → se agrega.
 * Por eso importar dos veces el mismo archivo no duplica gastos.
 */
import { almacen } from '../almacenamiento/almacen.js';
import { obtenerCategorias, ICONO_POR_DEFECTO, LARGO_MAXIMO_NOMBRE } from './categorias.js';
import { METODOS_PAGO, prepararGasto } from './gastos.js';
import { escribirCsv, leerCsv, protegerTexto, desprotegerTexto, BOM } from './csv.js';
import { ordenarRecientes, sumarMontos } from './resumen.js';
import { generarId } from './ids.js';
import { fechaISO } from './formato.js';

export const COLUMNAS = [
  'id', 'fecha', 'monto', 'categoria', 'descripcion', 'metodo_pago', 'creado_en', 'actualizado_en',
];
const SEPARADOR = ',';
const CAMPOS_COMPARABLES = ['fecha', 'monto', 'categoria', 'descripcion', 'metodo_pago'];

export class ErrorImportacion extends Error {
  constructor(mensaje) {
    super(mensaje);
    this.name = 'ErrorImportacion';
  }
}

/** Para comparar textos sin importar mayúsculas, tildes ni espacios sobrantes. */
function clave(texto) {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

/* ============================== EXPORTAR ============================== */

/** Arma el CSV con TODOS los gastos (del más antiguo al más reciente). */
export async function generarRespaldoCsv(hoy = new Date()) {
  const [gastos, categorias] = await Promise.all([almacen.listarGastos(), obtenerCategorias()]);
  const nombreCategoria = new Map(categorias.map((c) => [c.id, c.nombre]));
  const nombreMetodo = new Map(METODOS_PAGO.map((m) => [m.id, m.nombre]));

  const filas = ordenarRecientes(gastos).reverse().map((g) => [
    g.id,
    g.fecha,
    g.monto.toFixed(2),
    protegerTexto(nombreCategoria.get(g.categoria) ?? g.categoria),
    protegerTexto(g.descripcion ?? ''),
    nombreMetodo.get(g.metodo_pago) ?? '',
    g.creado_en,
    g.actualizado_en,
  ]);

  return {
    contenido: BOM + escribirCsv([COLUMNAS, ...filas], SEPARADOR),
    nombreArchivo: `gastos-${fechaISO(hoy)}.csv`,
    cantidad: gastos.length,
    total: sumarMontos(gastos),
  };
}

/* ============================== IMPORTAR ============================== */

/** Nombres de columna aceptados (también con tildes, mayúsculas o espacios). */
const ALIAS_COLUMNAS = {
  id: 'id',
  fecha: 'fecha',
  monto: 'monto',
  importe: 'monto',
  categoria: 'categoria',
  descripcion: 'descripcion',
  metodo_pago: 'metodo_pago',
  metodo_de_pago: 'metodo_pago',
  creado_en: 'creado_en',
  actualizado_en: 'actualizado_en',
};

function columnaDe(encabezado) {
  return ALIAS_COLUMNAS[clave(encabezado).replace(/[\s_]+/g, '_')] ?? null;
}

/**
 * Lee un monto escrito de varias formas:
 * "12.50", "12,50", "S/ 12.50", "1,234.50", "1.234,50", "1234".
 */
export function leerMonto(texto) {
  let t = String(texto ?? '').replace(/s\//i, '').replace(/\s/g, '');
  if (!t) return NaN;

  const ultimaComa = t.lastIndexOf(',');
  const ultimoPunto = t.lastIndexOf('.');

  if (ultimaComa > -1 && ultimoPunto > -1) {
    // Tiene ambos: el que va al final es el decimal.
    const decimal = ultimaComa > ultimoPunto ? ',' : '.';
    const miles = decimal === ',' ? '.' : ',';
    t = t.split(miles).join('').replace(decimal, '.');
  } else if (ultimaComa > -1) {
    const variasComas = t.indexOf(',') !== ultimaComa;
    const tresDigitosDespues = t.length - ultimaComa - 1 === 3;
    // "1,234" o "1,234,567" → miles.  "12,5" o "12,50" → decimal.
    t = variasComas || tresDigitosDespues ? t.replace(/,/g, '') : t.replace(',', '.');
  } else if (t.indexOf('.') !== ultimoPunto) {
    t = t.replace(/\./g, ''); // "1.234.567" → miles
  }

  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
}

/** Lee una fecha "2026-12-01", "01/12/2026", "1/12/26" o "01-12-2026" (día/mes/año). */
export function leerFecha(texto) {
  const t = String(texto ?? '').trim();
  const dosDigitos = (n) => String(n).padStart(2, '0');

  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${dosDigitos(m[2])}-${dosDigitos(m[3])}`;

  m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?:\s.*)?$/);
  if (m) {
    const anio = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${anio}-${dosDigitos(m[2])}-${dosDigitos(m[1])}`;
  }
  return t; // si no se entiende, la validación lo marcará como error
}

/** "Yape/Plin", "yape_plin", "yape", "PLIN" → "yape_plin". Vacío → ''. Desconocido → null. */
export function leerMetodo(texto) {
  const k = clave(texto);
  if (!k) return '';
  const metodo = METODOS_PAGO.find((m) => clave(m.id) === k || clave(m.nombre) === k);
  if (metodo) return metodo.id;
  if (k.includes('yape') || k.includes('plin')) return 'yape_plin';
  return null;
}

function leerMarcaDeTiempo(texto, porDefecto) {
  const t = String(texto ?? '').trim();
  const fecha = t ? new Date(t) : null;
  return fecha && !Number.isNaN(fecha.getTime()) ? fecha.toISOString() : porDefecto;
}

/**
 * Lee el CSV y prepara la importación SIN guardar nada todavía, para poder
 * mostrar un resumen y pedir confirmación. Devuelve el "plan":
 *   { aGuardar, nuevasCategorias, nuevos, actualizados, iguales,
 *     errores, avisos, total }
 */
export async function analizarImportacion(texto) {
  const filas = leerCsv(texto);
  if (filas.length === 0) throw new ErrorImportacion('El archivo está vacío.');

  const columnas = filas[0].map(columnaDe);
  const faltan = ['fecha', 'monto', 'categoria'].filter((c) => !columnas.includes(c));
  if (faltan.length) {
    throw new ErrorImportacion(
      `Al archivo le faltan las columnas: ${faltan.join(', ')}. ¿Es un respaldo exportado desde esta app?`,
    );
  }
  if (filas.length === 1) throw new ErrorImportacion('El archivo no tiene gastos, solo la fila de títulos.');

  const [existentes, categorias] = await Promise.all([almacen.listarGastos(), obtenerCategorias()]);
  const existentePorId = new Map(existentes.map((g) => [g.id, g]));
  const categoriaPorClave = new Map();
  categorias.forEach((c) => categoriaPorClave.set(clave(c.id), c));
  categorias.forEach((c) => categoriaPorClave.set(clave(c.nombre), c)); // el nombre tiene prioridad

  let siguienteOrden = categorias.reduce((max, c) => Math.max(max, c.orden), -1) + 1;
  const nuevasCategorias = [];
  const porId = new Map(); // si un id se repite en el archivo, gana la última fila
  const errores = [];
  const avisos = [];
  const ahora = new Date().toISOString();

  filas.slice(1).forEach((celdas, indice) => {
    const filaExcel = indice + 2; // la fila 1 es la de títulos
    const dato = {};
    columnas.forEach((col, j) => {
      if (col) dato[col] = (celdas[j] ?? '').trim();
    });

    const nombreCategoria = desprotegerTexto(dato.categoria ?? '').slice(0, LARGO_MAXIMO_NOMBRE).trim();
    let categoria = nombreCategoria ? categoriaPorClave.get(clave(nombreCategoria)) : null;

    const metodo = leerMetodo(dato.metodo_pago);
    if (metodo === null) {
      avisos.push(`Fila ${filaExcel}: método de pago «${dato.metodo_pago}» no reconocido; se deja vacío.`);
    }

    const { gasto, errores: problemas } = prepararGasto({
      fecha: leerFecha(dato.fecha),
      monto: leerMonto(dato.monto),
      // si la categoría aún no existe, se valida con un valor provisional
      categoria: categoria?.id ?? (nombreCategoria ? 'nueva' : ''),
      descripcion: desprotegerTexto(dato.descripcion ?? ''),
      metodo_pago: metodo ?? '',
    });
    if (problemas.length) {
      errores.push(`Fila ${filaExcel}: ${problemas.join(' ')}`);
      return;
    }

    // Solo se crea la categoría si la fila es válida.
    if (!categoria) {
      categoria = { id: generarId(), nombre: nombreCategoria, icono: ICONO_POR_DEFECTO, orden: siguienteOrden++ };
      nuevasCategorias.push(categoria);
      categoriaPorClave.set(clave(nombreCategoria), categoria);
    }

    const id = dato.id || generarId();
    const creado = leerMarcaDeTiempo(dato.creado_en, existentePorId.get(id)?.creado_en ?? ahora);
    porId.set(id, {
      id,
      ...gasto,
      categoria: categoria.id,
      creado_en: creado,
      actualizado_en: leerMarcaDeTiempo(dato.actualizado_en, creado),
    });
  });

  let nuevos = 0;
  let actualizados = 0;
  let iguales = 0;
  const aGuardar = [];
  for (const gasto of porId.values()) {
    const previo = existentePorId.get(gasto.id);
    if (!previo) {
      nuevos++;
      aGuardar.push(gasto);
    } else if (CAMPOS_COMPARABLES.every((c) => previo[c] === gasto[c])) {
      iguales++;
    } else {
      actualizados++;
      aGuardar.push(gasto);
    }
  }

  return {
    aGuardar,
    nuevasCategorias,
    nuevos,
    actualizados,
    iguales,
    errores,
    avisos,
    total: sumarMontos(aGuardar),
  };
}

/** Guarda lo preparado por analizarImportacion(). */
export async function aplicarImportacion(plan) {
  if (plan.nuevasCategorias.length) await almacen.guardarCategorias(plan.nuevasCategorias);
  if (plan.aGuardar.length) await almacen.guardarGastos(plan.aGuardar);
  return plan.aGuardar.length;
}
