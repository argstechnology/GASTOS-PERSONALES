/**
 * Leer y escribir texto CSV (el formato de tabla que abre Excel).
 * No sabe nada de gastos: solo convierte filas ↔ texto.
 */

/** Marca invisible al inicio del archivo que le dice a Excel "esto es UTF-8" (tildes correctas). */
export const BOM = '﻿';

/**
 * Excel ejecuta como fórmula cualquier celda que empiece con = + - @.
 * Para que una descripción como "=SUMA(...)" no se ejecute, se le antepone
 * un apóstrofo al exportar y se le quita al importar.
 */
const INICIO_DE_FORMULA = /^[=+\-@\t\r]/;

export function protegerTexto(texto) {
  return typeof texto === 'string' && INICIO_DE_FORMULA.test(texto) ? `'${texto}` : texto;
}

export function desprotegerTexto(texto) {
  return /^'[=+\-@\t\r]/.test(texto) ? texto.slice(1) : texto;
}

/** Pone comillas a una celda solo si hace falta (tiene separador, comillas o saltos de línea). */
function escribirCelda(valor, separador) {
  const texto = valor == null ? '' : String(valor);
  const necesitaComillas = texto.includes(separador) || /["\r\n]/.test(texto) || /^\s|\s$/.test(texto);
  return necesitaComillas ? `"${texto.replace(/"/g, '""')}"` : texto;
}

/** Filas (arreglos de valores) → texto CSV, con saltos de línea de Windows. */
export function escribirCsv(filas, separador = ',') {
  return filas.map((fila) => fila.map((v) => escribirCelda(v, separador)).join(separador)).join('\r\n') + '\r\n';
}

/** Adivina el separador mirando la primera línea: coma, punto y coma o tabulación. */
export function detectarSeparador(texto) {
  const conteo = { ',': 0, ';': 0, '\t': 0 };
  let enComillas = false;
  for (const c of texto) {
    if (c === '"') enComillas = !enComillas;
    else if (!enComillas) {
      if (c === '\n' || c === '\r') break;
      if (c in conteo) conteo[c] += 1;
    }
  }
  const [separador, veces] = Object.entries(conteo).sort((a, b) => b[1] - a[1])[0];
  return veces > 0 ? separador : ',';
}

/**
 * Texto CSV → filas (arreglos de textos). Entiende comillas, comillas
 * dobles escapadas ("") y saltos de línea dentro de una celda.
 * Ignora las líneas vacías.
 */
export function leerCsv(texto) {
  if (texto.startsWith(BOM)) texto = texto.slice(1);

  // Excel a veces agrega una primera línea "sep=;" para indicar el separador.
  let separador;
  const indicacion = texto.match(/^sep=(.)\r?\n/i);
  if (indicacion) {
    separador = indicacion[1];
    texto = texto.slice(indicacion[0].length);
  } else {
    separador = detectarSeparador(texto);
  }

  const filas = [];
  let fila = [];
  let celda = '';
  let enComillas = false;

  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (enComillas) {
      if (c === '"') {
        if (texto[i + 1] === '"') {
          celda += '"';
          i++;
        } else {
          enComillas = false;
        }
      } else {
        celda += c;
      }
    } else if (c === '"') {
      enComillas = true;
    } else if (c === separador) {
      fila.push(celda);
      celda = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && texto[i + 1] === '\n') i++;
      fila.push(celda);
      filas.push(fila);
      fila = [];
      celda = '';
    } else {
      celda += c;
    }
  }
  if (celda !== '' || fila.length > 0) {
    fila.push(celda);
    filas.push(fila);
  }

  return filas.filter((f) => f.some((v) => v.trim() !== ''));
}
