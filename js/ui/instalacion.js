/**
 * Todo lo que convierte la página en una "app":
 *  - Registra el service worker (funcionar sin internet).
 *  - Avisa cuando hay una versión nueva y la aplica al tocar "Actualizar".
 *  - Muestra en Ajustes el botón "Instalar app" (Android/computadora) o las
 *    instrucciones para iPhone.
 */
import { mostrarAviso } from './componentes.js';

/* ------------------------- Service worker -------------------------- */

export async function registrarServiceWorker() {
  if (!('serviceWorker' in navigator)) return;

  // Si ya había una versión controlando la página, un cambio de control
  // significa "se instaló una versión nueva" → recargar para usarla.
  const habiaVersionAnterior = Boolean(navigator.serviceWorker.controller);
  let recargando = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!habiaVersionAnterior || recargando) return;
    recargando = true;
    location.reload();
  });

  try {
    const registro = await navigator.serviceWorker.register('./service-worker.js');

    const ofrecerActualizacion = (trabajador) => {
      mostrarAviso('Hay una versión nueva de la app.', {
        textoAccion: 'Actualizar',
        duracion: 0,
        alAccionar: () => trabajador.postMessage({ tipo: 'ACTUALIZAR' }),
      });
    };

    if (registro.waiting && navigator.serviceWorker.controller) ofrecerActualizacion(registro.waiting);

    registro.addEventListener('updatefound', () => {
      const nuevo = registro.installing;
      nuevo?.addEventListener('statechange', () => {
        if (nuevo.state === 'installed' && navigator.serviceWorker.controller) ofrecerActualizacion(nuevo);
      });
    });

    // Al volver a la app (por ejemplo, desde otra app), revisar si hay versión
    // nueva; y si ya había una esperando, volver a ofrecerla (otro aviso pudo
    // haber tapado el anterior).
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      registro.update().catch(() => {}).finally(() => {
        if (registro.waiting && navigator.serviceWorker.controller) ofrecerActualizacion(registro.waiting);
      });
    });
  } catch (error) {
    console.warn('No se pudo activar el modo sin internet:', error);
  }
}

/* ---------------------------- Instalar ----------------------------- */

function estaInstalada() {
  return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
}

function esIphone() {
  const ua = navigator.userAgent;
  return /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
}

function esAndroid() {
  return /android/i.test(navigator.userAgent);
}

export function iniciarInstalacion() {
  const seccion = document.getElementById('instalar');
  const boton = document.getElementById('boton-instalar');
  const ayudaIphone = document.getElementById('instalar-iphone');
  const ayudaAndroid = document.getElementById('instalar-android');
  let pedidoDeInstalacion = null;

  const pintar = () => {
    if (estaInstalada()) {
      seccion.hidden = true;
      return;
    }
    boton.hidden = !pedidoDeInstalacion;
    ayudaIphone.hidden = !esIphone();
    ayudaAndroid.hidden = !esAndroid() || Boolean(pedidoDeInstalacion);
    seccion.hidden = boton.hidden && ayudaIphone.hidden && ayudaAndroid.hidden;
  };

  // Chrome/Edge avisan cuando la app se puede instalar.
  window.addEventListener('beforeinstallprompt', (evento) => {
    evento.preventDefault();
    pedidoDeInstalacion = evento;
    pintar();
  });

  boton.addEventListener('click', async () => {
    if (!pedidoDeInstalacion) return;
    pedidoDeInstalacion.prompt();
    await pedidoDeInstalacion.userChoice;
    pedidoDeInstalacion = null;
    pintar();
  });

  window.addEventListener('appinstalled', () => {
    pedidoDeInstalacion = null;
    seccion.hidden = true;
    mostrarAviso('¡App instalada! Ya puedes abrirla desde tu pantalla de inicio.');
  });

  pintar();
}
