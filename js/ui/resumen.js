/**
 * Pantalla "Resumen": total del mes y total por categoría (con barras
 * simples que muestran qué parte del total representa cada una).
 */
import { gastosDelMes } from '../logica/gastos.js';
import { obtenerCategorias } from '../logica/categorias.js';
import { resumirGastos } from '../logica/resumen.js';
import { diasTranscurridos } from '../logica/meses.js';
import { formatearSoles } from '../logica/formato.js';
import { crearSelectorMes, mesSeleccionado, alCambiarMes } from './selector-mes.js';
import { alCambiarPantalla, pantallaActual } from './navegacion.js';
import { alCambiarDatos } from './eventos.js';

const PANTALLA = 'resumen';
const formatoPorcentaje = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 0 });
let el = {};
let turno = 0;

export function iniciarResumen() {
  const seccion = document.querySelector(`[data-pantalla="${PANTALLA}"]`);
  el = {
    total: document.getElementById('resumen-total'),
    detalle: document.getElementById('resumen-detalle'),
    categorias: document.getElementById('resumen-categorias'),
    vacio: document.getElementById('resumen-vacio'),
  };
  crearSelectorMes(seccion.querySelector('[data-selector-mes]'));

  const refrescarSiVisible = () => {
    if (pantallaActual() === PANTALLA) refrescar();
  };
  alCambiarPantalla((nombre) => { if (nombre === PANTALLA) refrescar(); });
  alCambiarMes(refrescarSiVisible);
  alCambiarDatos(refrescarSiVisible);
}

async function refrescar() {
  const miTurno = ++turno;
  const mes = mesSeleccionado();
  const [gastos, categorias] = await Promise.all([gastosDelMes(mes), obtenerCategorias()]);
  if (miTurno !== turno) return;

  const resumen = resumirGastos(gastos, categorias);
  pintarTotal(resumen, diasTranscurridos(mes));
  pintarCategorias(resumen.porCategoria);
}

function pintarTotal({ total, cantidad }, dias) {
  el.total.textContent = formatearSoles(total);

  const partes = [cantidad === 1 ? '1 gasto' : `${cantidad} gastos`];
  if (cantidad > 0 && dias > 0) partes.push(`promedio ${formatearSoles(total / dias)} por día`);
  el.detalle.textContent = partes.join(' · ');
}

function pintarCategorias(filas) {
  el.vacio.hidden = filas.length > 0;
  el.categorias.replaceChildren(...filas.map(crearFila));
}

function crearFila({ categoria, total, cantidad, porcentaje }) {
  const li = document.createElement('li');
  li.className = 'fila-categoria';

  const icono = document.createElement('span');
  icono.className = 'fila-icono';
  icono.setAttribute('aria-hidden', 'true');
  icono.textContent = categoria.icono;

  const cuerpo = document.createElement('div');
  cuerpo.className = 'fila-cuerpo';

  const linea = document.createElement('div');
  linea.className = 'fila-linea';
  const nombre = document.createElement('span');
  nombre.className = 'fila-nombre';
  nombre.textContent = categoria.nombre;
  const monto = document.createElement('span');
  monto.className = 'fila-monto';
  monto.textContent = formatearSoles(total);
  linea.append(nombre, monto);

  // Barra: qué parte del total del mes es esta categoría.
  const barra = document.createElement('div');
  barra.className = 'barra';
  barra.setAttribute('aria-hidden', 'true');
  const relleno = document.createElement('span');
  relleno.style.width = `${Math.max(porcentaje, 1)}%`;
  barra.append(relleno);

  const meta = document.createElement('div');
  meta.className = 'fila-meta';
  const textoPorcentaje = porcentaje > 0 && porcentaje < 0.5
    ? 'Menos del 1%'
    : `${formatoPorcentaje.format(porcentaje)}%`;
  meta.textContent = `${textoPorcentaje} del total · ${cantidad === 1 ? '1 gasto' : `${cantidad} gastos`}`;

  cuerpo.append(linea, barra, meta);
  li.append(icono, cuerpo);
  return li;
}
