/**
 * Pantalla "Gastos": lista del mes elegido, agrupada por día y del más
 * reciente al más antiguo. Tocar un gasto lo abre para editarlo o eliminarlo.
 */
import { gastosDelMes, METODOS_PAGO } from '../logica/gastos.js';
import { obtenerCategorias } from '../logica/categorias.js';
import { agruparPorDia, sumarMontos, CATEGORIA_DESCONOCIDA } from '../logica/resumen.js';
import { formatearSoles, describirFecha } from '../logica/formato.js';
import { nombreDelMes } from '../logica/meses.js';
import { crearSelectorMes, mesSeleccionado, alCambiarMes } from './selector-mes.js';
import { mostrarPantalla, alCambiarPantalla, pantallaActual } from './navegacion.js';
import { alCambiarDatos } from './eventos.js';
import { editarGasto } from './registro.js';

const PANTALLA = 'lista';
let el = {};
let gastosMostrados = [];
let turno = 0; // evita que una carga lenta pise a otra más nueva

export function iniciarLista() {
  const seccion = document.querySelector(`[data-pantalla="${PANTALLA}"]`);
  el = {
    total: document.getElementById('lista-total'),
    contenido: document.getElementById('lista-gastos'),
  };
  crearSelectorMes(seccion.querySelector('[data-selector-mes]'));

  el.contenido.addEventListener('click', (e) => {
    const boton = e.target.closest('[data-id]');
    if (boton) {
      const gasto = gastosMostrados.find((g) => g.id === boton.dataset.id);
      if (gasto) {
        editarGasto(gasto);
        mostrarPantalla('registro');
      }
    } else if (e.target.closest('[data-ir-registro]')) {
      mostrarPantalla('registro');
    }
  });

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

  gastosMostrados = gastos;
  pintar(gastos, categorias, mes);
}

function pintar(gastos, categorias, mes) {
  if (gastos.length === 0) {
    el.total.textContent = '';
    el.contenido.replaceChildren(crearVacio(mes));
    return;
  }

  const cantidad = gastos.length === 1 ? '1 gasto' : `${gastos.length} gastos`;
  el.total.textContent = `${formatearSoles(sumarMontos(gastos))} · ${cantidad}`;

  const porId = new Map(categorias.map((c) => [c.id, c]));
  el.contenido.replaceChildren(
    ...agruparPorDia(gastos).map((dia) => crearDia(dia, porId)),
  );
}

function crearDia(dia, categoriasPorId) {
  const seccion = document.createElement('section');
  seccion.className = 'dia';

  const titulo = document.createElement('h2');
  titulo.className = 'dia-titulo';
  const fecha = document.createElement('span');
  fecha.textContent = describirFecha(dia.fecha);
  const total = document.createElement('span');
  total.className = 'dia-total';
  total.textContent = formatearSoles(dia.total);
  titulo.append(fecha, total);

  const lista = document.createElement('ul');
  lista.className = 'gastos';
  lista.append(...dia.gastos.map((g) => crearFila(g, categoriasPorId)));

  seccion.append(titulo, lista);
  return seccion;
}

function crearFila(gasto, categoriasPorId) {
  const categoria = categoriasPorId.get(gasto.categoria) ?? CATEGORIA_DESCONOCIDA;
  const metodo = METODOS_PAGO.find((m) => m.id === gasto.metodo_pago);

  const li = document.createElement('li');
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'gasto';
  boton.dataset.id = gasto.id;

  const icono = document.createElement('span');
  icono.className = 'gasto-icono';
  icono.setAttribute('aria-hidden', 'true');
  icono.textContent = categoria.icono;

  const textos = document.createElement('span');
  textos.className = 'gasto-textos';
  const titulo = document.createElement('span');
  titulo.className = 'gasto-titulo';
  titulo.textContent = gasto.descripcion || categoria.nombre;
  const detalle = document.createElement('span');
  detalle.className = 'gasto-detalle';
  detalle.textContent = [gasto.descripcion ? categoria.nombre : null, metodo?.nombre]
    .filter(Boolean).join(' · ');
  textos.append(titulo);
  if (detalle.textContent) textos.append(detalle);

  const monto = document.createElement('span');
  monto.className = 'gasto-monto';
  monto.textContent = formatearSoles(gasto.monto);

  boton.setAttribute('aria-label',
    `${titulo.textContent}, ${formatearSoles(gasto.monto)}${detalle.textContent ? `, ${detalle.textContent}` : ''}. Editar`);
  boton.append(icono, textos, monto);
  li.append(boton);
  return li;
}

function crearVacio(mes) {
  const caja = document.createElement('div');
  caja.className = 'vacio';
  caja.innerHTML = `
    <span class="vacio-icono" aria-hidden="true">🧾</span>
    <p class="vacio-mensaje"></p>
    <button type="button" class="boton boton-primario" data-ir-registro>Registrar un gasto</button>`;
  caja.querySelector('.vacio-mensaje').textContent = `No hay gastos en ${nombreDelMes(mes).toLowerCase()}.`;
  return caja;
}
