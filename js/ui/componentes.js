/** Piezas de interfaz reutilizables en todas las pantallas. */

let cerrarAvisoActual = null;

/**
 * Muestra un mensaje temporal arriba de la pantalla.
 * Opcionalmente con un botón (por ejemplo "Deshacer").
 * Con `duracion: 0` el aviso se queda hasta que se toque su botón.
 */
export function mostrarAviso(mensaje, { textoAccion, alAccionar, tipo = 'info', duracion = 4000 } = {}) {
  cerrarAvisoActual?.();

  const contenedor = document.getElementById('avisos');
  const aviso = document.createElement('div');
  aviso.className = `aviso aviso-${tipo}`;
  aviso.setAttribute('role', tipo === 'error' ? 'alert' : 'status');

  const texto = document.createElement('span');
  texto.className = 'aviso-texto';
  texto.textContent = mensaje;
  aviso.append(texto);

  let temporizador;
  const cerrar = () => {
    clearTimeout(temporizador);
    if (cerrarAvisoActual === cerrar) cerrarAvisoActual = null;
    aviso.classList.add('saliendo');
    setTimeout(() => aviso.remove(), 200);
  };

  if (textoAccion) {
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'aviso-accion';
    boton.textContent = textoAccion;
    boton.addEventListener('click', () => {
      cerrar();
      alAccionar?.();
    }, { once: true });
    aviso.append(boton);
  }

  contenedor.append(aviso);
  if (duracion > 0) temporizador = setTimeout(cerrar, duracion);
  cerrarAvisoActual = cerrar;
  return cerrar;
}

/**
 * Ventana de confirmación. Devuelve una promesa con true (confirmó) o
 * false (canceló, tocó fuera o usó "atrás").
 */
export function confirmar({ titulo, mensaje, textoConfirmar = 'Aceptar', textoCancelar = 'Cancelar', peligro = false }) {
  return new Promise((resolve) => {
    const dialogo = document.createElement('dialog');
    dialogo.className = 'dialogo';
    dialogo.setAttribute('aria-labelledby', 'dialogo-confirmar-titulo');

    const contenido = document.createElement('div');
    contenido.className = 'dialogo-contenido';

    const h2 = document.createElement('h2');
    h2.id = 'dialogo-confirmar-titulo';
    h2.textContent = titulo;
    contenido.append(h2);

    if (mensaje) {
      const p = document.createElement('p');
      p.textContent = mensaje;
      contenido.append(p);
    }

    const botones = document.createElement('div');
    botones.className = 'dialogo-botones';
    // textoCancelar: null → ventana informativa con un solo botón.
    const cancelar = textoCancelar === null ? null : crearBoton(textoCancelar, 'boton boton-secundario');
    const aceptar = crearBoton(textoConfirmar, `boton ${peligro ? 'boton-peligro' : 'boton-primario'}`);
    botones.append(...[cancelar, aceptar].filter(Boolean));
    contenido.append(botones);
    dialogo.append(contenido);

    let terminado = false;
    const terminar = (valor) => {
      if (terminado) return;
      terminado = true;
      dialogo.close();
      dialogo.remove();
      resolve(valor);
    };

    cancelar?.addEventListener('click', () => terminar(false));
    aceptar.addEventListener('click', () => terminar(true));
    dialogo.addEventListener('cancel', (e) => {
      e.preventDefault();
      terminar(false);
    });
    dialogo.addEventListener('click', (e) => {
      if (e.target === dialogo) terminar(false); // toque fuera de la ventana
    });

    document.body.append(dialogo);
    dialogo.showModal();
    (peligro && cancelar ? cancelar : aceptar).focus(); // en acciones peligrosas, el foco va a "Cancelar"
  });
}

function crearBoton(texto, clase) {
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = clase;
  boton.textContent = texto;
  return boton;
}

/** Vibración corta como respuesta al toque (solo en teléfonos que la permiten). */
export function vibrar(milisegundos = 10) {
  try {
    navigator.vibrate?.(milisegundos);
  } catch {
    /* sin vibración, no pasa nada */
  }
}
