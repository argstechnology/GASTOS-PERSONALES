/**
 * Cálculos sobre una lista de gastos: totales, por categoría y por día.
 * Son funciones "puras": reciben datos y devuelven resultados, sin tocar
 * la base de datos ni la pantalla.
 */

/** Las sumas se hacen en céntimos (enteros) para que no haya errores de redondeo. */
const aCentimos = (monto) => Math.round(monto * 100);
const aSoles = (centimos) => centimos / 100;

export const CATEGORIA_DESCONOCIDA = { nombre: 'Sin categoría', icono: '❓' };

/** Del más reciente al más antiguo (por fecha y, en el mismo día, por hora de registro). */
export function ordenarRecientes(gastos) {
  return [...gastos].sort((a, b) =>
    b.fecha.localeCompare(a.fecha) || (b.creado_en ?? '').localeCompare(a.creado_en ?? ''),
  );
}

export function sumarMontos(gastos) {
  return aSoles(gastos.reduce((suma, g) => suma + aCentimos(g.monto), 0));
}

/**
 * Resumen de un conjunto de gastos:
 *   { total, cantidad, porCategoria: [{ categoria, total, cantidad, porcentaje }] }
 * `porCategoria` va de mayor a menor gasto.
 */
export function resumirGastos(gastos, categorias) {
  const porId = new Map();
  let totalCentimos = 0;

  for (const gasto of gastos) {
    const centimos = aCentimos(gasto.monto);
    totalCentimos += centimos;
    const grupo = porId.get(gasto.categoria) ?? { centimos: 0, cantidad: 0 };
    grupo.centimos += centimos;
    grupo.cantidad += 1;
    porId.set(gasto.categoria, grupo);
  }

  const porCategoria = [...porId.entries()]
    .map(([id, grupo]) => ({
      categoria: categorias.find((c) => c.id === id) ?? { id, ...CATEGORIA_DESCONOCIDA },
      total: aSoles(grupo.centimos),
      cantidad: grupo.cantidad,
      porcentaje: totalCentimos ? (grupo.centimos / totalCentimos) * 100 : 0,
    }))
    .sort((a, b) => b.total - a.total);

  return { total: aSoles(totalCentimos), cantidad: gastos.length, porCategoria };
}

/** Agrupa por día: [{ fecha, total, gastos }], del día más reciente al más antiguo. */
export function agruparPorDia(gastos) {
  const dias = new Map();
  for (const gasto of ordenarRecientes(gastos)) {
    if (!dias.has(gasto.fecha)) dias.set(gasto.fecha, []);
    dias.get(gasto.fecha).push(gasto);
  }
  return [...dias.entries()].map(([fecha, delDia]) => ({
    fecha,
    total: sumarMontos(delDia),
    gastos: delDia,
  }));
}
