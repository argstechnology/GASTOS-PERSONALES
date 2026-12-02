/**
 * Pantalla "Ajustes": editar categorías (nombre, ícono, orden, agregar y
 * eliminar). Exportar/importar se agregará en la etapa 4.
 */
import {
  obtenerCategorias, crearCategoria, actualizarCategoria, moverCategoria, eliminarCategoria,
  contarGastosDeCategoria, categoriaDeReemplazo, primerIcono, ErrorCategoria, ICONO_POR_DEFECTO,
} from '../logica/categorias.js';
import { mostrarAviso, confirmar } from './componentes.js';
import { alCambiarPantalla } from './navegacion.js';
import { avisarCambioDeDatos } from './eventos.js';
import { recargarCategorias } from './registro.js';

const ICONOS_SUGERIDOS = [
  '🍽️', '🍔', '☕', '🛒', '🚌', '🚕', '⛽', '🏠',
  '💡', '📱', '💊', '🏥', '🎬', '🎮', '🛍️', '👕',
  '🎁', '✈️', '📚', '🎓', '🐶', '👶', '💇', '🏋️',
  '💼', '🎉', '🍺', '💳', '🏦', '📦',
];

let el = {};
let categorias = [];
let editando = null; // categoría abierta en la ventana (null = nueva)

export function iniciarAjustes() {
  const form = document.getElementById('form-categoria');
  el = {
    lista: document.getElementById('lista-categorias'),
    dialogo: document.getElementById('dialogo-categoria'),
    form,
    titulo: document.getElementById('dialogo-categoria-titulo'),
    nombre: form.elements.nombre,
    icono: form.elements.icono,
    sugeridos: document.getElementById('iconos-sugeridos'),
    error: document.getElementById('categoria-error'),
    eliminar: document.getElementById('categoria-eliminar'),
    vistaIcono: document.getElementById('vista-icono'),
    vistaNombre: document.getElementById('vista-nombre'),
  };

  pintarSugeridos();

  el.lista.addEventListener('click', (e) => {
    const editar = e.target.closest('[data-editar]');
    const mover = e.target.closest('[data-mover]');
    if (editar) abrirDialogo(categorias.find((c) => c.id === editar.dataset.editar));
    else if (mover) moverFila(mover.dataset.id, Number(mover.dataset.mover));
  });
  document.getElementById('agregar-categoria').addEventListener('click', () => abrirDialogo(null));

  el.sugeridos.addEventListener('click', (e) => {
    const boton = e.target.closest('[data-icono]');
    if (!boton) return;
    el.icono.value = boton.dataset.icono;
    actualizarVista();
  });
  el.nombre.addEventListener('input', actualizarVista);
  el.icono.addEventListener('input', actualizarVista);
  el.icono.addEventListener('change', () => { el.icono.value = primerIcono(el.icono.value); });

  el.form.addEventListener('submit', guardar);
  document.getElementById('categoria-cancelar').addEventListener('click', () => el.dialogo.close());
  el.eliminar.addEventListener('click', eliminar);
  el.dialogo.addEventListener('click', (e) => {
    if (e.target === el.dialogo) el.dialogo.close(); // toque fuera de la ventana
  });

  alCambiarPantalla((nombre) => { if (nombre === 'ajustes') refrescar(); });
}

async function refrescar() {
  categorias = await obtenerCategorias();
  pintarLista();
}

/** Después de cualquier cambio: refresca esta lista, la pantalla de registro y las demás. */
async function trasCambio() {
  await refrescar();
  await recargarCategorias();
  avisarCambioDeDatos();
}

/* ------------------------------ Lista ------------------------------- */

const FLECHA_ARRIBA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 15 7-7 7 7"/></svg>';
const FLECHA_ABAJO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 9 7 7 7-7"/></svg>';
const LAPIZ = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>';

function pintarLista() {
  el.lista.replaceChildren(...categorias.map((categoria, indice) => {
    const li = document.createElement('li');
    li.className = 'fila-ajuste';

    const principal = document.createElement('button');
    principal.type = 'button';
    principal.className = 'fila-ajuste-principal';
    principal.dataset.editar = categoria.id;
    principal.setAttribute('aria-label', `Editar ${categoria.nombre}`);
    principal.innerHTML = `<span class="fila-icono" aria-hidden="true"></span><span class="fila-ajuste-nombre"></span>${LAPIZ}`;
    principal.querySelector('.fila-icono').textContent = categoria.icono;
    principal.querySelector('.fila-ajuste-nombre').textContent = categoria.nombre;

    const subir = crearFlecha(categoria, -1, FLECHA_ARRIBA, `Subir ${categoria.nombre}`, indice === 0);
    const bajar = crearFlecha(categoria, 1, FLECHA_ABAJO, `Bajar ${categoria.nombre}`, indice === categorias.length - 1);

    li.append(principal, subir, bajar);
    return li;
  }));
}

function crearFlecha(categoria, direccion, svg, etiqueta, deshabilitada) {
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'boton-icono';
  boton.dataset.id = categoria.id;
  boton.dataset.mover = String(direccion);
  boton.setAttribute('aria-label', etiqueta);
  boton.disabled = deshabilitada;
  boton.innerHTML = svg;
  return boton;
}

async function moverFila(id, direccion) {
  try {
    await moverCategoria(id, direccion);
    await trasCambio();
    // Mantener el foco en la misma flecha para poder seguir moviendo.
    const misma = el.lista.querySelector(`[data-id="${id}"][data-mover="${direccion}"]`);
    (misma && !misma.disabled ? misma : el.lista.querySelector(`[data-id="${id}"][data-mover]:not(:disabled)`))?.focus();
  } catch (error) {
    console.error(error);
    mostrarAviso('No se pudo cambiar el orden.', { tipo: 'error' });
  }
}

/* ----------------------------- Ventana ------------------------------ */

function pintarSugeridos() {
  el.sugeridos.replaceChildren(...ICONOS_SUGERIDOS.map((icono) => {
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'icono-sugerido';
    boton.dataset.icono = icono;
    boton.textContent = icono;
    boton.setAttribute('aria-label', `Usar ${icono}`);
    return boton;
  }));
}

function abrirDialogo(categoria) {
  editando = categoria;
  el.titulo.textContent = categoria ? 'Editar categoría' : 'Nueva categoría';
  el.nombre.value = categoria?.nombre ?? '';
  el.icono.value = categoria?.icono ?? '';
  el.eliminar.hidden = !categoria || categorias.length <= 1;
  mostrarError('');
  actualizarVista();
  el.dialogo.showModal();
}

function actualizarVista() {
  const icono = primerIcono(el.icono.value);
  el.vistaIcono.textContent = icono;
  el.vistaNombre.textContent = el.nombre.value.trim() || 'Nombre';
  el.sugeridos.querySelectorAll('[data-icono]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.icono === icono));
  });
}

function mostrarError(texto) {
  el.error.textContent = texto;
  el.error.hidden = !texto;
}

async function guardar(e) {
  e.preventDefault();
  const datos = { nombre: el.nombre.value, icono: el.icono.value || ICONO_POR_DEFECTO };
  try {
    const categoria = editando
      ? await actualizarCategoria(editando.id, datos)
      : await crearCategoria(datos);
    el.dialogo.close();
    await trasCambio();
    mostrarAviso(editando ? `Categoría «${categoria.nombre}» actualizada` : `Categoría «${categoria.nombre}» creada`);
  } catch (error) {
    if (error instanceof ErrorCategoria) {
      mostrarError(error.message);
    } else {
      console.error(error);
      mostrarError('No se pudo guardar. Intenta de nuevo.');
    }
  }
}

async function eliminar() {
  const categoria = editando;
  if (!categoria) return;

  const [cantidad, reemplazo] = [
    await contarGastosDeCategoria(categoria.id),
    categoriaDeReemplazo(categoria.id, categorias),
  ];
  const mensaje = cantidad === 0
    ? 'No tiene gastos registrados.'
    : `${cantidad === 1 ? 'Su gasto pasará' : `Sus ${cantidad} gastos pasarán`} a «${reemplazo.icono} ${reemplazo.nombre}». No se pierde ningún gasto.`;

  const confirmado = await confirmar({
    titulo: `¿Eliminar «${categoria.nombre}»?`,
    mensaje,
    textoConfirmar: 'Eliminar',
    peligro: true,
  });
  if (!confirmado) return;

  try {
    await eliminarCategoria(categoria.id);
    el.dialogo.close();
    await trasCambio();
    mostrarAviso(`Categoría «${categoria.nombre}» eliminada`);
  } catch (error) {
    if (error instanceof ErrorCategoria) mostrarError(error.message);
    else {
      console.error(error);
      mostrarError('No se pudo eliminar. Intenta de nuevo.');
    }
  }
}
