/**
 * Sección "Respaldo" de Ajustes: descargar/compartir el CSV e importarlo.
 */
import {
  generarRespaldoCsv, analizarImportacion, aplicarImportacion, ErrorImportacion,
} from '../logica/respaldo.js';
import { formatearSoles, fechaISO, describirFecha } from '../logica/formato.js';
import { almacen } from '../almacenamiento/almacen.js';
import { mostrarAviso, confirmar } from './componentes.js';
import { alCambiarPantalla, pantallaActual } from './navegacion.js';
import { alCambiarDatos, avisarCambioDeDatos } from './eventos.js';
import { recargarCategorias } from './registro.js';

const TAMANO_MAXIMO = 5 * 1024 * 1024; // 5 MB: muchísimos años de gastos
const DIAS_PARA_RECORDAR = 30;
const CLAVE_ULTIMO_RESPALDO = 'gastos.ultimoRespaldo';
const MAXIMO_DETALLES = 3; // cuántos errores mostrar en la confirmación

let el = {};

export function iniciarRespaldo() {
  el = {
    estado: document.getElementById('respaldo-estado'),
    exportar: document.getElementById('exportar-csv'),
    compartir: document.getElementById('compartir-csv'),
    importar: document.getElementById('importar-csv'),
    archivo: document.getElementById('archivo-csv'),
  };

  el.compartir.hidden = !puedeCompartirArchivos();
  el.exportar.addEventListener('click', () => exportar('descargar'));
  el.compartir.addEventListener('click', () => exportar('compartir'));
  el.importar.addEventListener('click', () => el.archivo.click());
  el.archivo.addEventListener('change', () => {
    const [archivo] = el.archivo.files;
    el.archivo.value = ''; // permite volver a elegir el mismo archivo
    if (archivo) importar(archivo);
  });

  alCambiarPantalla((nombre) => { if (nombre === 'ajustes') pintarEstado(); });
  alCambiarDatos(() => { if (pantallaActual() === 'ajustes') pintarEstado(); });
}

/* ---------------------------- Estado -------------------------------- */

function leerUltimoRespaldo() {
  try {
    return localStorage.getItem(CLAVE_ULTIMO_RESPALDO);
  } catch {
    return null;
  }
}

function guardarUltimoRespaldo() {
  try {
    localStorage.setItem(CLAVE_ULTIMO_RESPALDO, fechaISO());
  } catch {
    /* si el navegador no deja guardarlo, solo no mostramos la fecha */
  }
}

async function pintarEstado() {
  const cantidad = (await almacen.listarGastos()).length;
  const ultimo = leerUltimoRespaldo();

  const textoCantidad = cantidad === 1 ? '1 gasto guardado' : `${cantidad} gastos guardados`;
  const textoRespaldo = ultimo ? `último respaldo: ${describirFecha(ultimo).toLowerCase()}` : 'aún sin respaldo';
  el.estado.textContent = `${textoCantidad} · ${textoRespaldo}`;

  const dias = ultimo ? (Date.now() - new Date(`${ultimo}T00:00`).getTime()) / 86_400_000 : Infinity;
  el.estado.classList.toggle('respaldo-pendiente', cantidad > 0 && dias > DIAS_PARA_RECORDAR);
}

/* ---------------------------- Exportar ------------------------------ */

function puedeCompartirArchivos() {
  try {
    const prueba = new File([''], 'prueba.csv', { type: 'text/csv' });
    return Boolean(navigator.canShare?.({ files: [prueba] }));
  } catch {
    return false;
  }
}

function descargar(archivo) {
  const url = URL.createObjectURL(archivo);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = archivo.name;
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

async function exportar(modo) {
  try {
    const respaldo = await generarRespaldoCsv();
    if (respaldo.cantidad === 0) {
      mostrarAviso('Aún no hay gastos para respaldar.');
      return;
    }

    const archivo = new File([respaldo.contenido], respaldo.nombreArchivo, { type: 'text/csv;charset=utf-8' });
    if (modo === 'compartir') {
      try {
        await navigator.share({ files: [archivo], title: 'Respaldo de gastos' });
      } catch (error) {
        if (error.name === 'AbortError') return; // cerró el menú de compartir
        throw error;
      }
    } else {
      descargar(archivo);
    }

    guardarUltimoRespaldo();
    pintarEstado();
    const gastos = respaldo.cantidad === 1 ? '1 gasto' : `${respaldo.cantidad} gastos`;
    mostrarAviso(`Respaldo listo: ${gastos} (${respaldo.nombreArchivo})`);
  } catch (error) {
    console.error(error);
    mostrarAviso('No se pudo crear el respaldo.', { tipo: 'error' });
  }
}

/* ---------------------------- Importar ------------------------------ */

/**
 * Lee el archivo como texto. Si Excel lo volvió a guardar en su formato
 * antiguo (Windows-1252), las tildes vendrían rotas como UTF-8, así que
 * en ese caso se lee con esa otra codificación.
 */
async function leerTexto(archivo) {
  const bytes = await archivo.arrayBuffer();
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

function listaCorta(lineas) {
  const visibles = lineas.slice(0, MAXIMO_DETALLES).map((l) => `• ${l}`);
  if (lineas.length > MAXIMO_DETALLES) visibles.push(`• …y ${lineas.length - MAXIMO_DETALLES} más.`);
  return visibles.join('\n');
}

function plural(n, singular, varios) {
  return n === 1 ? `1 ${singular}` : `${n} ${varios}`;
}

async function importar(archivo) {
  if (archivo.size > TAMANO_MAXIMO) {
    mostrarAviso('El archivo es demasiado grande (máximo 5 MB).', { tipo: 'error' });
    return;
  }

  let plan;
  try {
    plan = await analizarImportacion(await leerTexto(archivo));
  } catch (error) {
    if (!(error instanceof ErrorImportacion)) console.error(error);
    mostrarAviso(error instanceof ErrorImportacion ? error.message : 'No se pudo leer el archivo.', {
      tipo: 'error',
      duracion: 7000,
    });
    return;
  }

  if (plan.aGuardar.length === 0) {
    const mensaje = plan.errores.length
      ? `No se pudo importar ninguna fila.\n\n${listaCorta(plan.errores)}`
      : `No hay nada nuevo: ${plural(plan.iguales, 'gasto del archivo ya estaba', 'gastos del archivo ya estaban')} en el teléfono.`;
    await confirmar({ titulo: 'Nada que importar', mensaje, textoConfirmar: 'Entendido', textoCancelar: null });
    return;
  }

  const partes = [];
  if (plan.nuevos) partes.push(`• ${plural(plan.nuevos, 'gasto nuevo', 'gastos nuevos')}`);
  if (plan.actualizados) partes.push(`• ${plural(plan.actualizados, 'gasto existente se actualizará', 'gastos existentes se actualizarán')}`);
  if (plan.iguales) partes.push(`• ${plural(plan.iguales, 'ya estaba (sin cambios)', 'ya estaban (sin cambios)')}`);
  if (plan.nuevasCategorias.length) {
    partes.push(`• Categorías nuevas: ${plan.nuevasCategorias.map((c) => c.nombre).join(', ')}`);
  }
  let mensaje = `${partes.join('\n')}\n\nMonto a importar: ${formatearSoles(plan.total)}`;
  if (plan.errores.length) {
    mensaje += `\n\n${plural(plan.errores.length, 'fila tiene errores y se omitirá', 'filas tienen errores y se omitirán')}:\n${listaCorta(plan.errores)}`;
  }
  if (plan.avisos.length) mensaje += `\n\nAvisos:\n${listaCorta(plan.avisos)}`;

  const confirmado = await confirmar({ titulo: `Importar «${archivo.name}»`, mensaje, textoConfirmar: 'Importar' });
  if (!confirmado) return;

  try {
    await aplicarImportacion(plan);
    await recargarCategorias();
    avisarCambioDeDatos();
    mostrarAviso(`Importación lista: ${plural(plan.aGuardar.length, 'gasto', 'gastos')}.`);
  } catch (error) {
    console.error(error);
    mostrarAviso('No se pudo completar la importación. No se guardó nada.', { tipo: 'error' });
  }
}
