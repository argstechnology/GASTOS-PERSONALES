/** Cambia entre pantallas usando la barra inferior. */

const oyentes = new Set();

export function pantallaActual() {
  return document.querySelector('.pantalla:not([hidden])')?.dataset.pantalla;
}

export function mostrarPantalla(nombre) {
  document.querySelectorAll('.pantalla').forEach((pantalla) => {
    pantalla.hidden = pantalla.dataset.pantalla !== nombre;
  });
  document.querySelectorAll('.nav-boton').forEach((boton) => {
    if (boton.dataset.ir === nombre) boton.setAttribute('aria-current', 'page');
    else boton.removeAttribute('aria-current');
  });
  document.getElementById('pantallas').scrollTop = 0;
  oyentes.forEach((oyente) => oyente(nombre));
}

/** Permite que una pantalla se entere cuando se muestra (para refrescar datos). */
export function alCambiarPantalla(oyente) {
  oyentes.add(oyente);
}

export function iniciarNavegacion() {
  document.querySelector('.barra-nav').addEventListener('click', (evento) => {
    const boton = evento.target.closest('[data-ir]');
    if (boton) mostrarPantalla(boton.dataset.ir);
  });
}
