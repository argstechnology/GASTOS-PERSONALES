/**
 * Formato de montos y fechas al estilo peruano (es-PE):
 * S/ 1,234.50 — coma para miles, punto para decimales.
 */

const formatoSoles = new Intl.NumberFormat('es-PE', {
  style: 'currency',
  currency: 'PEN',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const formatoEntero = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 0 });

/** 1234.5 → "S/ 1,234.50" */
export function formatearSoles(monto) {
  return formatoSoles.format(monto);
}

/** 1234567 → "1,234,567" (solo la parte entera) */
export function formatearEntero(numero) {
  return formatoEntero.format(numero);
}

/**
 * Fecha local en formato AAAA-MM-DD.
 * Ojo: no se usa toISOString() porque devuelve la hora de Londres (UTC);
 * en Lima, después de las 7 p. m. daría la fecha de mañana.
 */
export function fechaISO(fecha = new Date()) {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

/** "AAAA-MM-DD" → objeto Date a medianoche local. */
export function desdeISO(iso) {
  const [anio, mes, dia] = iso.split('-').map(Number);
  return new Date(anio, mes - 1, dia);
}

/** "2026-12-01" → "Hoy", "Ayer" o "mar, 1 dic." */
export function describirFecha(iso) {
  const hoy = new Date();
  if (iso === fechaISO(hoy)) return 'Hoy';

  const ayer = new Date(hoy);
  ayer.setDate(hoy.getDate() - 1);
  if (iso === fechaISO(ayer)) return 'Ayer';

  const fecha = desdeISO(iso);
  const opciones = { weekday: 'short', day: 'numeric', month: 'short' };
  if (fecha.getFullYear() !== hoy.getFullYear()) opciones.year = 'numeric';
  const texto = new Intl.DateTimeFormat('es-PE', opciones).format(fecha);
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
