/**
 * Reglas de los gastos: qué datos son válidos y cómo se crean, editan y
 * eliminan. No sabe nada de pantallas, así que puede reutilizarse (por
 * ejemplo, desde un chatbot en la Fase 2).
 *
 * Un gasto tiene:
 *   { id, fecha, monto, categoria, descripcion, metodo_pago,
 *     creado_en, actualizado_en }
 */
import { almacen } from '../almacenamiento/almacen.js';
import { generarId } from './ids.js';
import { rangoDelMes } from './meses.js';
import { ordenarRecientes } from './resumen.js';

export const METODOS_PAGO = [
  { id: 'efectivo', nombre: 'Efectivo', icono: '💵' },
  { id: 'tarjeta', nombre: 'Tarjeta', icono: '💳' },
  { id: 'yape_plin', nombre: 'Yape/Plin', icono: '📱' },
  { id: 'transferencia', nombre: 'Transferencia', icono: '🏦' },
];

export const MONTO_MAXIMO = 9_999_999.99;
export const LARGO_MAXIMO_DESCRIPCION = 120;

/** Error que lleva la lista de problemas encontrados en los datos. */
export class ErrorValidacion extends Error {
  constructor(errores) {
    super(errores.join(' '));
    this.name = 'ErrorValidacion';
    this.errores = errores;
  }
}

/** Redondea a céntimos para evitar cosas como 0.1 + 0.2 = 0.30000000000000004 */
export function redondearMonto(monto) {
  return Math.round(Number(monto) * 100) / 100;
}

/** Limpia los datos que llegan del formulario (o de otra fuente). */
function normalizar(datos) {
  return {
    fecha: String(datos.fecha ?? '').trim(),
    monto: redondearMonto(datos.monto),
    categoria: String(datos.categoria ?? '').trim(),
    descripcion: String(datos.descripcion ?? '').trim().slice(0, LARGO_MAXIMO_DESCRIPCION),
    metodo_pago: String(datos.metodo_pago ?? '').trim(),
  };
}

function esFechaValida(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [anio, mes, dia] = iso.split('-').map(Number);
  const fecha = new Date(anio, mes - 1, dia);
  return fecha.getFullYear() === anio && fecha.getMonth() === mes - 1 && fecha.getDate() === dia;
}

/** Devuelve la lista de errores (vacía si todo está bien). */
export function validarGasto(gasto) {
  const errores = [];
  if (!Number.isFinite(gasto.monto) || gasto.monto <= 0) {
    errores.push('El monto debe ser mayor que cero.');
  } else if (gasto.monto > MONTO_MAXIMO) {
    errores.push('El monto es demasiado grande.');
  }
  if (!gasto.categoria) errores.push('Elige una categoría.');
  if (!esFechaValida(gasto.fecha)) errores.push('La fecha no es válida.');
  if (gasto.metodo_pago && !METODOS_PAGO.some((m) => m.id === gasto.metodo_pago)) {
    errores.push('El método de pago no es válido.');
  }
  return errores;
}

/**
 * Limpia y valida datos sin guardarlos (lo usa la importación de CSV).
 * Devuelve { gasto, errores }.
 */
export function prepararGasto(datos) {
  const gasto = normalizar(datos);
  return { gasto, errores: validarGasto(gasto) };
}

/** Valida y guarda un gasto nuevo. Devuelve el gasto guardado. */
export async function registrarGasto(datos) {
  const limpio = normalizar(datos);
  const errores = validarGasto(limpio);
  if (errores.length) throw new ErrorValidacion(errores);

  const ahora = new Date().toISOString();
  const gasto = {
    id: generarId(),
    ...limpio,
    creado_en: ahora,
    actualizado_en: ahora,
  };
  await almacen.guardarGasto(gasto);
  return gasto;
}

/** Valida y guarda los cambios de un gasto existente. */
export async function actualizarGasto(id, datos) {
  const actual = await almacen.obtenerGasto(id);
  if (!actual) throw new Error('El gasto ya no existe.');

  const limpio = normalizar({ ...actual, ...datos });
  const errores = validarGasto(limpio);
  if (errores.length) throw new ErrorValidacion(errores);

  const gasto = {
    id: actual.id,
    ...limpio,
    creado_en: actual.creado_en,
    actualizado_en: new Date().toISOString(),
  };
  await almacen.guardarGasto(gasto);
  return gasto;
}

export function eliminarGasto(id) {
  return almacen.eliminarGasto(id);
}

/** Vuelve a guardar un gasto tal como estaba (para "Deshacer" una eliminación). */
export function restaurarGasto(gasto) {
  return almacen.guardarGasto(gasto);
}

/** Gastos de un mes ({ anio, mes }), del más reciente al más antiguo. */
export async function gastosDelMes(mes) {
  const { desde, hasta } = rangoDelMes(mes);
  return ordenarRecientes(await almacen.listarGastosEntre(desde, hasta));
}
