/**
 * Utilidades para trabajar con meses.
 * Un mes se representa como { anio: 2026, mes: 12 }  (mes de 1 a 12).
 */

const NOMBRES_MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

/** Mes al que pertenece una fecha (por defecto, hoy). */
export function mesDeFecha(fecha = new Date()) {
  return { anio: fecha.getFullYear(), mes: fecha.getMonth() + 1 };
}

/** Suma (o resta, si es negativo) meses: dic 2026 + 1 → ene 2027. */
export function sumarMeses({ anio, mes }, cantidad) {
  const fecha = new Date(anio, mes - 1 + cantidad, 1);
  return mesDeFecha(fecha);
}

export function esMismoMes(a, b) {
  return a.anio === b.anio && a.mes === b.mes;
}

export function diasDelMes({ anio, mes }) {
  return new Date(anio, mes, 0).getDate();
}

/** Primer y último día del mes en formato AAAA-MM-DD. */
export function rangoDelMes({ anio, mes }) {
  const mm = String(mes).padStart(2, '0');
  const ultimo = String(diasDelMes({ anio, mes })).padStart(2, '0');
  return { desde: `${anio}-${mm}-01`, hasta: `${anio}-${mm}-${ultimo}` };
}

/** { anio: 2026, mes: 12 } → "Diciembre 2026" */
export function nombreDelMes({ anio, mes }) {
  return `${NOMBRES_MESES[mes - 1]} ${anio}`;
}

/**
 * Días del mes que ya pasaron (para calcular el promedio diario).
 * Mes actual → hasta hoy; meses pasados → el mes completo; futuros → 0.
 */
export function diasTranscurridos(mesBuscado, hoy = new Date()) {
  const actual = mesDeFecha(hoy);
  if (esMismoMes(mesBuscado, actual)) return hoy.getDate();
  const esPasado = mesBuscado.anio < actual.anio
    || (mesBuscado.anio === actual.anio && mesBuscado.mes < actual.mes);
  return esPasado ? diasDelMes(mesBuscado) : 0;
}
