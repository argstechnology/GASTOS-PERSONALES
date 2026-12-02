# Gastos Personales — notas para Claude

PWA personal de gastos (Lima, soles S/). HTML/CSS/JS puro con módulos ES, sin
frameworks ni build. Datos en IndexedDB, solo en el dispositivo. Ver README.md.

## Reglas al cambiar código

- **Cualquier cambio en archivos de la app → subir `VERSION` en
  `service-worker.js`.** Si no, los teléfonos instalados siguen con la copia
  vieja (estrategia "primero la copia" fuera de localhost).
- Archivo nuevo o eliminado en `css/`, `js/` o `icons/` → actualizar la lista
  `ARCHIVOS` del service worker.
- Ejecutar antes de terminar:
  - `node pruebas/csv.prueba.mjs`
  - `node pruebas/service-worker.prueba.mjs`
- Mantener las capas separadas: `js/almacenamiento/` (solo datos, acceso vía
  `almacen.js`), `js/logica/` (reglas puras, sin DOM), `js/ui/` (pantallas).
  La lógica debe poder reutilizarse sin la UI (futuro chatbot de WhatsApp).
- Fechas: usar `fechaISO()` (hora local de Lima), nunca `toISOString()` para
  la fecha de un gasto.
- Montos: sumar en céntimos (ver `logica/resumen.js`).
- Textos de la interfaz y del código en español.
- Mantener el README actualizado (qué hace, cómo probar, cómo publicar,
  ideas Fase 2).

## Probar localmente

`npx serve .` → http://localhost:3000 (en `.claude/launch.json` como "gastos").
