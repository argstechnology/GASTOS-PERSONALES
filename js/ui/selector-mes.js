/**
 * Selector de mes ( ‹  Diciembre 2026  › ), compartido por la lista y el
 * resumen: si cambias de mes en una pantalla, la otra también cambia.
 */
import { mesDeFecha, sumarMeses, nombreDelMes, esMismoMes } from '../logica/meses.js';

let seleccionado = mesDeFecha();
const oyentes = new Set();

export function mesSeleccionado() {
  return seleccionado;
}

export function cambiarMes(mes) {
  seleccionado = mes;
  oyentes.forEach((oyente) => oyente(mes));
}

export function alCambiarMes(oyente) {
  oyentes.add(oyente);
}

/** Dibuja un selector dentro de `contenedor`. */
export function crearSelectorMes(contenedor) {
  contenedor.classList.add('selector-mes');
  contenedor.innerHTML = `
    <button type="button" class="selector-mes-flecha" data-delta="-1" aria-label="Mes anterior">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>
    </button>
    <button type="button" class="selector-mes-nombre" data-hoy>
      <span class="selector-mes-texto"></span>
      <span class="selector-mes-volver">Volver al mes actual</span>
    </button>
    <button type="button" class="selector-mes-flecha" data-delta="1" aria-label="Mes siguiente">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>
    </button>`;

  const texto = contenedor.querySelector('.selector-mes-texto');
  const botonNombre = contenedor.querySelector('[data-hoy]');

  contenedor.addEventListener('click', (e) => {
    const flecha = e.target.closest('[data-delta]');
    if (flecha) cambiarMes(sumarMeses(seleccionado, Number(flecha.dataset.delta)));
    else if (e.target.closest('[data-hoy]')) cambiarMes(mesDeFecha());
  });

  const pintar = () => {
    texto.textContent = nombreDelMes(seleccionado);
    const esActual = esMismoMes(seleccionado, mesDeFecha());
    botonNombre.classList.toggle('es-otro-mes', !esActual);
    botonNombre.disabled = esActual;
    botonNombre.setAttribute('aria-label', esActual
      ? nombreDelMes(seleccionado)
      : `${nombreDelMes(seleccionado)}. Toca para volver al mes actual`);
  };
  alCambiarMes(pintar);
  pintar();
}
