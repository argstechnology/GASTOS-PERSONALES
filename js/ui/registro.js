/**
 * Pantalla principal: registrar un gasto.
 * Flujo rápido: monto (teclado) → categoría → Guardar.
 *
 * La misma pantalla sirve para EDITAR un gasto existente (se abre desde la
 * lista): aparece la barra "Editando gasto" con Cancelar y Eliminar.
 */
import { obtenerCategorias } from '../logica/categorias.js';
import {
  METODOS_PAGO, registrarGasto, actualizarGasto, eliminarGasto, restaurarGasto, ErrorValidacion,
} from '../logica/gastos.js';
import { formatearSoles, formatearEntero, fechaISO, describirFecha } from '../logica/formato.js';
import { mostrarAviso, confirmar, vibrar } from './componentes.js';
import { pantallaActual, mostrarPantalla, alCambiarPantalla } from './navegacion.js';
import { avisarCambioDeDatos } from './eventos.js';

const MAX_ENTEROS = 7;
const MAX_DECIMALES = 2;
const ESPERA_BORRAR_TODO = 500; // ms manteniendo ⌫ para borrar todo

const estado = {
  monto: '',          // lo que se va tecleando, ej.: "12.5"
  categoria: null,    // id de la categoría elegida
  metodo: '',         // id del método de pago (opcional)
  categorias: [],
  guardando: false,
  editando: null,     // el gasto original, si se está editando uno
};

let el = {};

export async function iniciarRegistro() {
  const $ = (id) => document.getElementById(id);
  el = {
    monto: $('monto'),
    cifra: $('monto-cifra'),
    categorias: $('categorias'),
    resumenDetalles: $('detalles-resumen'),
    descripcion: $('campo-descripcion'),
    fecha: $('campo-fecha'),
    metodos: $('metodos-pago'),
    teclado: $('teclado'),
    guardar: $('boton-guardar'),
    detalles: $('detalles'),
    edicion: $('edicion'),
  };

  $('edicion-cancelar').addEventListener('click', () => {
    salirDeEdicion();
    mostrarPantalla('lista');
  });
  $('edicion-eliminar').addEventListener('click', eliminarEnEdicion);
  // Si se va a otra pantalla en medio de una edición, se descarta.
  alCambiarPantalla((nombre) => {
    if (nombre !== 'registro' && estado.editando) salirDeEdicion();
  });

  conectarTeclado();
  el.categorias.addEventListener('click', (e) => {
    const boton = e.target.closest('[data-id]');
    if (boton) elegirCategoria(boton.dataset.id);
  });
  el.metodos.addEventListener('click', (e) => {
    const boton = e.target.closest('[data-id]');
    if (boton) elegirMetodo(boton.dataset.id);
  });
  el.fecha.addEventListener('change', () => {
    if (!el.fecha.value) el.fecha.value = fechaISO(); // nunca dejar la fecha vacía
    pintarResumenDetalles();
  });
  el.descripcion.addEventListener('input', pintarResumenDetalles);
  el.descripcion.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') el.descripcion.blur(); // cierra el teclado del celular
  });
  el.guardar.addEventListener('click', guardar);

  pintarMetodos();
  await recargarCategorias();
  limpiarFormulario();
}

/** Vuelve a leer las categorías (por ejemplo, después de editarlas). */
export async function recargarCategorias() {
  estado.categorias = await obtenerCategorias();
  if (!estado.categorias.some((c) => c.id === estado.categoria)) estado.categoria = null;
  pintarCategorias();
  pintarBoton();
}

/** Abre un gasto existente para editarlo. */
export function editarGasto(gasto) {
  estado.editando = gasto;
  el.edicion.hidden = false;
  el.detalles.open = true;
  cargarFormulario(gasto);
}

function salirDeEdicion() {
  estado.editando = null;
  el.edicion.hidden = true;
  el.detalles.open = false;
  limpiarFormulario();
}

async function eliminarEnEdicion() {
  const gasto = estado.editando;
  if (!gasto) return;

  const categoria = estado.categorias.find((c) => c.id === gasto.categoria);
  const confirmado = await confirmar({
    titulo: '¿Eliminar este gasto?',
    mensaje: [formatearSoles(gasto.monto), categoria?.nombre ?? 'Sin categoría', describirFecha(gasto.fecha)].join(' · '),
    textoConfirmar: 'Eliminar',
    peligro: true,
  });
  if (!confirmado) return;

  try {
    await eliminarGasto(gasto.id);
    salirDeEdicion();
    mostrarPantalla('lista');
    avisarCambioDeDatos();
    mostrarAviso('Gasto eliminado', {
      textoAccion: 'Deshacer',
      duracion: 6000,
      alAccionar: async () => {
        await restaurarGasto(gasto);
        avisarCambioDeDatos();
        mostrarAviso('Gasto recuperado');
      },
    });
  } catch (error) {
    console.error(error);
    mostrarAviso('No se pudo eliminar el gasto.', { tipo: 'error' });
  }
}

/** Llena el formulario con los datos de un gasto (al editar o deshacer). */
function cargarFormulario(gasto) {
  estado.monto = Number.isInteger(gasto.monto) ? String(gasto.monto) : gasto.monto.toFixed(2);
  estado.categoria = gasto.categoria;
  estado.metodo = gasto.metodo_pago || '';
  el.descripcion.value = gasto.descripcion || '';
  el.fecha.value = gasto.fecha;
  pintarTodo();
}

function limpiarFormulario() {
  estado.monto = '';
  estado.categoria = null;
  estado.metodo = '';
  el.descripcion.value = '';
  el.fecha.value = fechaISO();
  pintarTodo();
}

/* ------------------------- Teclado numérico ------------------------- */

/** Aplica una tecla al monto escrito. Devuelve el nuevo texto. */
function aplicarTecla(actual, tecla) {
  if (tecla === 'borrar') return actual.slice(0, -1);
  if (tecla === 'limpiar') return '';
  if (tecla === '.') return actual.includes('.') ? actual : (actual || '0') + '.';
  if (!/^\d$/.test(tecla)) return actual;

  const [enteros, decimales] = actual.split('.');
  if (decimales !== undefined) {
    return decimales.length >= MAX_DECIMALES ? actual : actual + tecla;
  }
  if (enteros === '0') return tecla; // "0" seguido de "5" → "5"
  if (enteros.length >= MAX_ENTEROS) return actual;
  return actual + tecla;
}

function pulsarTecla(tecla) {
  const anterior = estado.monto;
  estado.monto = aplicarTecla(anterior, tecla);

  if (estado.monto === anterior && anterior !== '') {
    rechazar(); // no se puede escribir más (ej.: un tercer decimal)
  } else {
    vibrar();
  }
  pintarMonto();
  pintarBoton();
}

function conectarTeclado() {
  const botonBorrar = el.teclado.querySelector('[data-tecla="borrar"]');
  let temporizador;
  let borroTodo = false;

  el.teclado.addEventListener('click', (e) => {
    const boton = e.target.closest('[data-tecla]');
    if (!boton) return;
    if (boton === botonBorrar && borroTodo) {
      borroTodo = false; // el "clic" que llega al soltar después de borrar todo
      return;
    }
    pulsarTecla(boton.dataset.tecla);
  });

  // Mantener presionado ⌫ borra todo el monto.
  botonBorrar.addEventListener('pointerdown', () => {
    borroTodo = false;
    temporizador = setTimeout(() => {
      borroTodo = true;
      pulsarTecla('limpiar');
      vibrar(30);
    }, ESPERA_BORRAR_TODO);
  });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((tipo) =>
    botonBorrar.addEventListener(tipo, () => clearTimeout(temporizador)),
  );
  botonBorrar.addEventListener('contextmenu', (e) => e.preventDefault());

  // Teclado físico (útil al probar en la computadora).
  document.addEventListener('keydown', (e) => {
    if (pantallaActual() !== 'registro') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.closest('input, textarea, select')) return;

    let tecla = null;
    if (/^\d$/.test(e.key)) tecla = e.key;
    else if (e.key === '.' || e.key === ',') tecla = '.';
    else if (e.key === 'Backspace') tecla = 'borrar';
    else if (e.key === 'Escape') tecla = 'limpiar';
    else if (e.key === 'Enter' && !e.target.closest('button, summary')) {
      e.preventDefault();
      guardar();
      return;
    }
    if (tecla) {
      e.preventDefault();
      pulsarTecla(tecla);
    }
  });
}

function rechazar() {
  el.monto.classList.remove('rechazo');
  void el.monto.offsetWidth; // reinicia la animación
  el.monto.classList.add('rechazo');
  vibrar([20, 40, 20]);
}

function montoActual() {
  return Number(estado.monto) || 0;
}

/* ---------------------------- Elecciones ---------------------------- */

function elegirCategoria(id) {
  estado.categoria = id;
  vibrar();
  pintarCategorias();
  pintarBoton();
}

function elegirMetodo(id) {
  estado.metodo = estado.metodo === id ? '' : id; // tocar de nuevo lo quita
  vibrar();
  pintarMetodos();
  pintarResumenDetalles();
}

/* ------------------------------ Guardar ----------------------------- */

async function guardar() {
  if (estado.guardando || el.guardar.disabled) return;
  estado.guardando = true;
  el.guardar.disabled = true;

  const datos = {
    monto: montoActual(),
    categoria: estado.categoria,
    fecha: el.fecha.value,
    descripcion: el.descripcion.value,
    metodo_pago: estado.metodo,
  };

  try {
    if (estado.editando) {
      await actualizarGasto(estado.editando.id, datos);
      vibrar(30);
      salirDeEdicion();
      mostrarPantalla('lista');
      avisarCambioDeDatos();
      mostrarAviso('Cambios guardados');
      return;
    }

    const gasto = await registrarGasto(datos);
    avisarCambioDeDatos();
    const categoria = estado.categorias.find((c) => c.id === gasto.categoria);
    vibrar(30);
    limpiarFormulario();
    document.getElementById('pantallas').scrollTo({ top: 0, behavior: 'smooth' });
    mostrarAviso(`Guardado: ${formatearSoles(gasto.monto)} en ${categoria?.nombre ?? 'Otros'}`, {
      textoAccion: 'Deshacer',
      alAccionar: () => deshacer(gasto),
      duracion: 5000,
    });
  } catch (error) {
    console.error(error);
    const mensaje = error instanceof ErrorValidacion
      ? error.message
      : 'No se pudo guardar el gasto. Intenta de nuevo.';
    mostrarAviso(mensaje, { tipo: 'error' });
  } finally {
    estado.guardando = false;
    pintarBoton();
  }
}

async function deshacer(gasto) {
  try {
    await eliminarGasto(gasto.id);
    avisarCambioDeDatos();
    cargarFormulario(gasto); // vuelve a poner los datos para corregirlos
    mostrarAviso('Gasto deshecho. Puedes corregirlo y guardar de nuevo.');
  } catch (error) {
    console.error(error);
    mostrarAviso('No se pudo deshacer.', { tipo: 'error' });
  }
}

/* ----------------------------- Dibujar ------------------------------ */

function pintarTodo() {
  pintarMonto();
  pintarCategorias();
  pintarMetodos();
  pintarResumenDetalles();
  pintarBoton();
}

function pintarMonto() {
  const texto = textoDelMonto(estado.monto);
  el.cifra.textContent = texto;
  el.cifra.classList.toggle('vacio', estado.monto === '');
  el.cifra.dataset.largo = texto.length > 10 ? 'muy-largo' : texto.length > 7 ? 'largo' : '';
}

/** "1234.5" → "1,234.5" (respeta lo que se va tecleando) */
function textoDelMonto(escrito) {
  if (!escrito) return '0.00';
  const [enteros, decimales] = escrito.split('.');
  const conMiles = formatearEntero(Number(enteros || 0));
  return decimales === undefined ? conMiles : `${conMiles}.${decimales}`;
}

function pintarCategorias() {
  el.categorias.replaceChildren(
    ...estado.categorias.map((categoria) => {
      const boton = document.createElement('button');
      boton.type = 'button';
      boton.className = 'categoria';
      boton.dataset.id = categoria.id;
      boton.setAttribute('aria-pressed', String(categoria.id === estado.categoria));

      const icono = document.createElement('span');
      icono.className = 'categoria-icono';
      icono.setAttribute('aria-hidden', 'true');
      icono.textContent = categoria.icono;

      const nombre = document.createElement('span');
      nombre.className = 'categoria-nombre';
      nombre.classList.toggle('largo', categoria.nombre.length > 11);
      nombre.textContent = categoria.nombre;

      boton.append(icono, nombre);
      return boton;
    }),
  );
}

function pintarMetodos() {
  el.metodos.replaceChildren(
    ...METODOS_PAGO.map((metodo) => {
      const boton = document.createElement('button');
      boton.type = 'button';
      boton.className = 'chip';
      boton.dataset.id = metodo.id;
      boton.setAttribute('aria-pressed', String(metodo.id === estado.metodo));
      boton.textContent = `${metodo.icono} ${metodo.nombre}`;
      return boton;
    }),
  );
}

function pintarResumenDetalles() {
  const partes = [describirFecha(el.fecha.value || fechaISO())];
  const metodo = METODOS_PAGO.find((m) => m.id === estado.metodo);
  if (metodo) partes.push(metodo.nombre);
  const descripcion = el.descripcion.value.trim();
  if (descripcion) partes.push(`“${descripcion}”`);
  el.resumenDetalles.textContent = partes.join(' · ');
}

function pintarBoton() {
  const monto = montoActual();
  let texto;
  if (monto <= 0) texto = 'Ingresa un monto';
  else if (!estado.categoria) texto = 'Elige una categoría';
  else if (estado.editando) texto = 'Guardar cambios';
  else texto = `Guardar ${formatearSoles(monto)}`;

  el.guardar.textContent = texto;
  el.guardar.disabled = estado.guardando || monto <= 0 || !estado.categoria;
}
