/**
 * Aviso interno entre pantallas: "los gastos o categorías cambiaron".
 * Así la lista y el resumen se actualizan sin que las pantallas tengan
 * que conocerse entre sí.
 */
const objetivo = new EventTarget();

export function avisarCambioDeDatos() {
  objetivo.dispatchEvent(new Event('cambio'));
}

export function alCambiarDatos(oyente) {
  objetivo.addEventListener('cambio', oyente);
}
