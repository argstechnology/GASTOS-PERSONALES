/**
 * Punto de arranque de la app: conecta la navegación y las pantallas.
 */
import { iniciarNavegacion } from './ui/navegacion.js';
import { iniciarRegistro } from './ui/registro.js';
import { iniciarLista } from './ui/lista.js';
import { iniciarResumen } from './ui/resumen.js';
import { iniciarAjustes } from './ui/ajustes.js';
import { iniciarRespaldo } from './ui/respaldo.js';
import { iniciarInstalacion, registrarServiceWorker } from './ui/instalacion.js';
import { mostrarAviso } from './ui/componentes.js';

async function iniciar() {
  iniciarNavegacion();
  iniciarLista();
  iniciarResumen();
  iniciarAjustes();
  iniciarRespaldo();
  iniciarInstalacion();
  registrarServiceWorker();

  try {
    await iniciarRegistro();
  } catch (error) {
    console.error(error);
    mostrarAviso(
      'No se pudo abrir el almacenamiento del navegador. Si estás en modo incógnito, abre la app en una ventana normal.',
      { tipo: 'error', duracion: 10000 },
    );
  }

  pedirAlmacenamientoPersistente();
}

/**
 * Pide al navegador que no borre nuestros datos cuando le falte espacio.
 * Es importante porque, por ahora, los gastos solo viven en este teléfono.
 */
async function pedirAlmacenamientoPersistente() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) {
      await navigator.storage.persist();
    }
  } catch {
    /* si el navegador no lo permite, seguimos igual */
  }
}

iniciar();
