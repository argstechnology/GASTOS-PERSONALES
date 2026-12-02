/**
 * Pruebas automáticas del CSV (exportar/importar).
 * Ejecutar desde la carpeta del proyecto:   node pruebas/csv.prueba.mjs
 *
 * Solo prueba funciones que no necesitan el navegador.
 */
import assert from 'node:assert/strict';
import { BOM, escribirCsv, leerCsv, protegerTexto, desprotegerTexto } from '../js/logica/csv.js';
import { leerMonto, leerFecha, leerMetodo } from '../js/logica/respaldo.js';

let correctas = 0;
let fallidas = 0;

function prueba(nombre, fn) {
  try {
    fn();
    correctas++;
    console.log(`  ✔ ${nombre}`);
  } catch (error) {
    fallidas++;
    console.log(`  ✘ ${nombre}\n    ${error.message}`);
  }
}

console.log('CSV');

prueba('ida y vuelta con comas, comillas, saltos de línea, tildes y emojis', () => {
  const filas = [
    ['id', 'descripcion'],
    ['1', 'Menú, "especial" del día'],
    ['2', 'Línea 1\nLínea 2'],
    ['3', ' espacios '],
    ['4', 'Ñandú café 🍔'],
  ];
  assert.deepEqual(leerCsv(BOM + escribirCsv(filas, ',')), filas);
});

prueba('detecta punto y coma', () => {
  assert.deepEqual(
    leerCsv('fecha;monto;categoria\r\n01/12/2026;12,50;Comida\r\n'),
    [['fecha', 'monto', 'categoria'], ['01/12/2026', '12,50', 'Comida']],
  );
});

prueba('entiende la línea "sep=;" que agrega Excel', () => {
  assert.deepEqual(leerCsv('sep=;\nfecha;monto\n2026-12-01;5\n'), [['fecha', 'monto'], ['2026-12-01', '5']]);
});

prueba('ignora líneas vacías y acepta archivo sin salto de línea final', () => {
  assert.deepEqual(leerCsv('a,b\n\n1,2'), [['a', 'b'], ['1', '2']]);
});

prueba('protege fórmulas de Excel y las desprotege al importar', () => {
  assert.equal(protegerTexto('=SUMA(A1)'), "'=SUMA(A1)");
  assert.equal(protegerTexto('-5 de descuento'), "'-5 de descuento");
  assert.equal(protegerTexto('Normal'), 'Normal');
  assert.equal(desprotegerTexto("'=SUMA(A1)"), '=SUMA(A1)');
  assert.equal(desprotegerTexto("'hola"), "'hola");
});

console.log('Montos');

prueba('formatos de monto aceptados', () => {
  assert.equal(leerMonto('12.50'), 12.5);
  assert.equal(leerMonto('12,5'), 12.5);
  assert.equal(leerMonto('S/ 1,234.50'), 1234.5);
  assert.equal(leerMonto('1.234,50'), 1234.5);
  assert.equal(leerMonto('1,234'), 1234);
  assert.equal(leerMonto('1234'), 1234);
});

prueba('montos inválidos', () => {
  assert.ok(Number.isNaN(leerMonto('-5')));
  assert.ok(Number.isNaN(leerMonto('abc')));
  assert.ok(Number.isNaN(leerMonto('')));
});

console.log('Fechas y métodos de pago');

prueba('formatos de fecha (día/mes/año como en Perú)', () => {
  assert.equal(leerFecha('2026-12-01'), '2026-12-01');
  assert.equal(leerFecha('01/12/2026'), '2026-12-01');
  assert.equal(leerFecha('1/12/26'), '2026-12-01');
  assert.equal(leerFecha('5-3-2026'), '2026-03-05');
  assert.equal(leerFecha('1/12/2026 00:00'), '2026-12-01');
});

prueba('métodos de pago por nombre o id, sin importar tildes ni mayúsculas', () => {
  assert.equal(leerMetodo('Yape/Plin'), 'yape_plin');
  assert.equal(leerMetodo('PLIN'), 'yape_plin');
  assert.equal(leerMetodo('transferencia'), 'transferencia');
  assert.equal(leerMetodo(''), '');
  assert.equal(leerMetodo('Visa'), null);
});

console.log(`\n${correctas} correctas, ${fallidas} fallidas`);
process.exitCode = fallidas ? 1 : 0;
