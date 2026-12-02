# Gastos Personales

App web para registrar mis gastos personales desde el celular, rápido y con una
sola mano. Se instala como una app (PWA), funciona sin internet y guarda todo
en el propio teléfono. No necesita servidor ni cuenta.

> Estado: **Fase 1 completa** — lista para publicar e instalar en el celular.

---

## Qué hace la app (Fase 1)

- **Registrar un gasto en 3 toques**: monto (teclado numérico grande, en soles
  S/) → categoría (íconos grandes) → Guardar.
  - Opcionales: descripción, fecha (por defecto hoy) y método de pago
    (Efectivo, Tarjeta, Yape/Plin, Transferencia).
- **Categorías editables**: Comida, Transporte, Casa, Servicios, Salud,
  Entretenimiento, Compras y Otros, que se pueden cambiar desde la app.
- **Lista del mes**: gastos del más reciente al más antiguo, con editar y
  eliminar (pide confirmación).
- **Resumen del mes**: total gastado y total por categoría.
- **Navegar entre meses**.
- **Exportar a CSV** (se abre bien en Excel, con tildes correctas) como
  respaldo, e **importar** ese mismo CSV para restaurar.
- **Modo claro / oscuro** automático según el teléfono.

## Estructura del proyecto

```
APP DE GASTOS PERSONALES/
├── README.md               ← este archivo
├── CLAUDE.md               ← reglas de mantenimiento (para Claude Code)
├── .gitignore              ← lo que NO se sube a GitHub (ej.: respaldos .csv)
├── .nojekyll               ← le dice a GitHub Pages que sirva los archivos tal cual
├── index.html              ← la única página; contiene las pantallas
├── manifest.json           ← datos para "instalar" la app (nombre, ícono, colores)
├── service-worker.js       ← guarda los archivos para que funcione sin internet
├── css/
│   └── estilos.css         ← diseño, colores, modo claro/oscuro
├── js/
│   ├── app.js              ← arranque de la app
│   ├── almacenamiento/     ← DÓNDE se guardan los datos
│   │   ├── indexeddb.js    ← implementación con IndexedDB (en el teléfono)
│   │   └── almacen.js      ← "enchufe" único que usa el resto de la app
│   ├── logica/             ← REGLAS del negocio (no sabe nada de pantallas)
│   │   ├── gastos.js       ← crear/validar/editar/eliminar gastos, gastos del mes
│   │   ├── categorias.js   ← categorías por defecto, crear/editar/ordenar/eliminar
│   │   ├── resumen.js      ← totales, total por categoría, agrupar por día
│   │   ├── meses.js        ← cálculos con meses (rango, nombre, días)
│   │   ├── formato.js      ← formato de soles (S/ 1,234.50) y fechas
│   │   ├── ids.js          ← genera identificadores únicos
│   │   ├── csv.js          ← leer/escribir texto CSV (genérico)
│   │   └── respaldo.js     ← exportar gastos a CSV e importarlos de vuelta
│   └── ui/                 ← PANTALLAS (lo que se ve y se toca)
│       ├── registro.js     ← pantalla principal: registrar y editar gasto
│       ├── lista.js        ← lista del mes agrupada por día
│       ├── resumen.js      ← total del mes y por categoría
│       ├── ajustes.js      ← editar categorías
│       ├── respaldo.js     ← sección Respaldo de Ajustes (descargar/importar)
│       ├── instalacion.js  ← activa el modo sin internet, avisa de versiones nuevas, "Instalar app"
│       ├── selector-mes.js ← ‹ Diciembre 2026 › compartido por lista y resumen
│       ├── navegacion.js   ← barra inferior y cambio de pantalla
│       ├── eventos.js      ← aviso interno "los datos cambiaron"
│       └── componentes.js  ← piezas reutilizables (avisos, confirmación)
├── icons/                  ← íconos de la app (192, 512, maskable, iPhone, favicon)
│   └── generar-iconos.ps1  ← script que dibuja los íconos (solo si cambia el diseño)
└── pruebas/
    ├── csv.prueba.mjs            ← pruebas del CSV
    └── service-worker.prueba.mjs ← verifica que el modo sin internet tenga todos los archivos
```

### Por qué está separado así

El código está dividido en tres capas que no se mezclan:

1. **`almacenamiento/`** — solo sabe guardar y leer datos. Hoy usa IndexedDB
   (la base de datos interna del navegador). El resto de la app nunca habla
   con IndexedDB directamente, sino con `almacen.js`. En la Fase 2, para pasar
   a una base de datos en la nube, basta con escribir otra implementación
   (por ejemplo `nube.js`) con las mismas funciones y cambiar una línea en
   `almacen.js`.
2. **`logica/`** — las reglas: qué es un gasto válido, cómo se suman los
   totales, cómo se arma el CSV. No toca la pantalla, así que el día de mañana
   un chatbot de WhatsApp podría reutilizar esta misma lógica.
3. **`ui/`** — las pantallas. Solo muestra datos y llama a la lógica.

Se usa JavaScript moderno con **módulos** (`import` / `export`), que los
navegadores entienden directamente: no hay que instalar ni compilar nada.

### Modelo de datos de un gasto

| Campo            | Tipo     | Ejemplo                    | Notas                                   |
|------------------|----------|----------------------------|-----------------------------------------|
| `id`             | texto    | `"a1b2c3..."`              | Identificador único generado por la app |
| `fecha`          | texto    | `"2026-12-01"`             | Día del gasto (AAAA-MM-DD)              |
| `monto`          | número   | `12.5`                     | En soles                                |
| `categoria`      | texto    | `"comida"`                 | Id de la categoría                      |
| `descripcion`    | texto    | `"Menú del almuerzo"`      | Opcional                                |
| `metodo_pago`    | texto    | `"yape_plin"`              | `efectivo`, `tarjeta`, `yape_plin`, `transferencia`, o vacío si no se indicó |
| `creado_en`      | texto    | `"2026-12-01T13:45:00Z"`   | Fecha y hora de creación                |
| `actualizado_en` | texto    | `"2026-12-01T13:45:00Z"`   | Fecha y hora de la última edición       |

## Cómo probarla localmente (en la computadora)

Como la app usa módulos de JavaScript, **no funciona abriendo `index.html` con
doble clic**: hay que servirla con un pequeño servidor local. Con Node.js
instalado:

```powershell
npx serve .
```

Luego abrir en el navegador la dirección que aparece (normalmente
`http://localhost:3000`). Para verla como en un celular: en Chrome, `F12` →
ícono de teléfono (modo dispositivo).

En la computadora también se puede usar el teclado: números, `.` o `,` para
decimales, `Retroceso` para borrar, `Esc` para borrar todo y `Enter` para
guardar.

### Cómo usar la pantalla de registro

1. Escribe el monto con el teclado grande (mantén presionado ⌫ para borrar
   todo).
2. Toca la categoría.
3. Toca **Guardar**. Aparece un aviso con **Deshacer** por si te equivocaste:
   al deshacer, los datos vuelven al formulario para corregirlos.

"Más detalles" es opcional: descripción, fecha (por defecto hoy) y método de
pago (tócalo de nuevo para quitarlo).

### Las otras pantallas (barra inferior)

- **Gastos**: los gastos del mes agrupados por día, con el total de cada día
  y del mes. Toca un gasto para **editarlo** o **eliminarlo** (pide
  confirmación y luego permite **Deshacer**).
- **Resumen**: total del mes, cantidad de gastos, promedio por día y total
  por categoría con una barra que muestra qué parte del total representa.
- En ambas, las flechas **‹ ›** cambian de mes. Tocar el nombre del mes
  vuelve al mes actual. El mes elegido es el mismo en las dos pantallas.
- **Ajustes**: cambiar nombre e ícono de las categorías, ordenarlas con las
  flechas, agregar nuevas y eliminarlas. Al eliminar una categoría **sus
  gastos no se pierden**: pasan a "Otros" (o a la última categoría si "Otros"
  ya no existe). Siempre debe quedar al menos una categoría.

### Respaldo (Ajustes → Respaldo)

Como los gastos viven **solo en el teléfono**, conviene descargar un respaldo
de vez en cuando. La app muestra cuándo fue el último y lo marca en rojo si
pasaron más de 30 días.

- **Descargar respaldo (CSV)**: guarda `gastos-AAAA-MM-DD.csv` con **todos**
  los gastos.
- **Compartir respaldo…** (solo en celulares que lo permiten): envía el
  archivo directo a Drive, correo, WhatsApp, etc.
- **Importar desde CSV**: muestra primero un resumen (cuántos gastos nuevos,
  cuántos se actualizan, filas con errores) y pide confirmación.
  - **No borra nada**: agrega lo nuevo y actualiza lo que ya existe (según
    la columna `id`). Importar dos veces el mismo archivo no duplica gastos.
  - Si una categoría del archivo no existe, se crea (con el ícono 🏷️).
  - Las filas con errores (monto inválido, fecha imposible…) se omiten y se
    indica su número de fila de Excel.

**Formato del archivo** (pensado para Excel en Perú):

```
id,fecha,monto,categoria,descripcion,metodo_pago,creado_en,actualizado_en
4531b835-…,2026-11-15,850.00,Casa,Alquiler,Transferencia,2026-12-02T04:56:04.730Z,…
```

- UTF-8 con BOM (Excel muestra bien las tildes), separador **coma**,
  decimales con **punto**.
- `categoria` y `metodo_pago` van con su **nombre** para que se lean bien.
- Si editas el archivo en Excel y lo vuelves a guardar, la importación
  igual lo entiende: acepta punto y coma, fechas `dd/mm/aaaa`, montos como
  `12,50` o `S/ 1,234.50`, y archivos guardados en el formato antiguo de
  Excel (Windows-1252).
- Las descripciones que empiezan con `=`, `+`, `-` o `@` se guardan con un
  apóstrofo delante para que Excel no las ejecute como fórmula; al importar
  se quita.

### App instalable y sin internet (PWA)

- **`manifest.json`** le dice al teléfono el nombre ("Gastos"), el ícono y
  que se abra a pantalla completa, sin la barra del navegador.
- **`service-worker.js`** guarda una copia de todos los archivos de la app en
  el teléfono la primera vez que se abre. Desde ahí la app abre al instante
  y **funciona sin internet** (registrar, ver, editar, exportar…).
- **Actualizaciones**: cuando publicas una versión nueva, la app la descarga
  en segundo plano y muestra *"Hay una versión nueva de la app ·
  ACTUALIZAR"*. Los gastos no se tocan al actualizar.
- **Ajustes → Instala la app**: en Android muestra el botón *Instalar app*
  (o cómo hacerlo desde el menú de Chrome); en iPhone, cómo hacerlo desde
  Safari. Desaparece cuando la app ya está instalada.
- En la computadora (`localhost`) el service worker usa "primero la red",
  para ver los cambios al instante mientras se desarrolla.

> ⚠️ **Regla importante al cambiar la app:** cada vez que modifiques
> cualquier archivo, sube `VERSION` en `service-worker.js` (`'v1'` → `'v2'`).
> Si no, los teléfonos seguirán usando la copia antigua. Si agregas o quitas
> archivos, actualiza también la lista `ARCHIVOS` (la prueba de abajo avisa
> si falta alguno).

### Pruebas automáticas

```powershell
node pruebas/csv.prueba.mjs
```

```powershell
node pruebas/service-worker.prueba.mjs
```

La primera comprueba que el CSV se lea y escriba bien (comillas, tildes,
formatos de monto y fecha de Excel, etc.). La segunda, que el modo sin
internet incluya todos los archivos de la app.

## Cómo publicarla (gratis, con GitHub Pages)

Para instalarla en el celular, la app tiene que estar en internet con
**HTTPS**. GitHub Pages lo da gratis. Solo se hace una vez; toma unos 15
minutos.

> **¿Es seguro?** En GitHub se publica solo el **código** de la app. Tus
> gastos **nunca** se suben: viven en tu teléfono. El repositorio tiene que
> ser público (requisito de GitHub Pages gratis), pero no contiene datos
> tuyos. El `.gitignore` además evita subir por error archivos `.csv`.

### Paso 1 — Cuenta de GitHub y correo privado

1. Crea una cuenta en <https://github.com/signup> (si ya tienes, entra).
2. Recomendado, para no publicar tu correo: en GitHub ve a
   **Settings → Emails**, marca **Keep my email addresses private** y fíjate
   en el correo que aparece ahí (termina en `@users.noreply.github.com`).

### Paso 2 — Subir la app

#### Opción A: con GitHub Desktop (recomendada, sin comandos)

1. Instala **GitHub Desktop** (<https://desktop.github.com>) e inicia sesión
   con tu cuenta.
2. Usa el correo privado: **File → Options → Git → Email** → elige el que
   termina en `@users.noreply.github.com` → **Save**.
3. **File → Add local repository…** → elige la carpeta del proyecto.
   (Si dice que no es un repositorio, toca **create a repository** y luego
   **Create repository**.)
4. Si hay cambios sin guardar, escribe un resumen abajo a la izquierda
   (ej.: "Primera versión de la app de gastos") y toca **Commit to main**.
5. Toca **Publish repository** (arriba):
   - **Name:** `gastos-personales`
   - **Desmarca "Keep this code private"** (GitHub Pages gratis necesita
     que sea público; tus gastos no están en el código).
   - **Publish repository**.

#### Opción B: con comandos (PowerShell)

Primero crea un repositorio vacío en <https://github.com/new>
(**Repository name:** `gastos-personales`, **Public**, sin README).
Luego abre PowerShell en la carpeta del proyecto y ejecuta, uno por uno
(cambia `TU-USUARIO` por tu usuario de GitHub y el correo por el del paso 1.2):

```powershell
git init -b main
```

```powershell
git config user.name "Tu nombre"
```

```powershell
git config user.email "tu-correo@users.noreply.github.com"
```

```powershell
git add .
```

```powershell
git commit -m "Primera versión de la app de gastos"
```

```powershell
git remote add origin https://github.com/TU-USUARIO/gastos-personales.git
```

```powershell
git push -u origin main
```

La primera vez que hagas `git push` se abrirá una ventana para iniciar
sesión en GitHub: acepta en el navegador.

### Paso 3 — Activar GitHub Pages

1. En tu repositorio en GitHub: **Settings → Pages** (menú de la izquierda).
2. En **Build and deployment → Source** elige **Deploy from a branch**.
3. En **Branch** elige **main** y carpeta **/ (root)** → **Save**.
4. Espera 1 o 2 minutos y recarga esa página: arriba aparecerá
   *"Your site is live at…"* con la dirección de tu app:

   **`https://TU-USUARIO.github.io/gastos-personales/`**

5. Ábrela en la computadora para confirmar que carga.

## Cómo instalarla en el celular

Primero, envíate la dirección (`https://TU-USUARIO.github.io/gastos-personales/`)
por correo o WhatsApp y **cópiala**. No la abras tocando el enlace dentro de
WhatsApp/Instagram/Facebook, porque se abre en su navegador interno, que no
permite instalar.

### Android (Chrome)

1. Abre **Chrome**, pega la dirección y espera a que cargue.
2. Ve a **Ajustes** (abajo a la derecha) → toca **Instalar app**.
   Si no aparece el botón: menú **⋮** de Chrome → **Instalar app** (o
   **Agregar a la pantalla principal**).
3. Confirma. Aparecerá el ícono **Gastos** (recibo verde con S/) en tu
   pantalla de inicio.

### iPhone (Safari)

1. Abre **Safari** (tiene que ser Safari, no Chrome), pega la dirección y
   espera a que cargue.
2. Toca el botón **Compartir** (cuadrado con flecha hacia arriba).
3. Baja y toca **Agregar a inicio** → **Agregar**.

### Comprobar que funciona sin internet

1. Abre la app **desde el ícono** una vez, con internet (así guarda su copia).
2. Activa el **modo avión** y vuelve a abrirla: debe abrir normal y dejarte
   registrar gastos.

## Cuidados con tus datos

Tus gastos viven **solo en el teléfono**, dentro de la app. Para no
perderlos:

- **Usa siempre la app instalada** (el ícono), no la página en el navegador.
  En iPhone la app instalada y Safari guardan los datos por separado.
- **Descarga un respaldo** cada cierto tiempo (Ajustes → Respaldo). La app te
  avisa en rojo si pasaron más de 30 días.
- **No borres los "datos de sitios"** de Chrome/Safari para esta dirección:
  eso borra tus gastos.
- **Antes de desinstalar la app o cambiar de teléfono**, descarga un
  respaldo. En el teléfono nuevo: instala la app → Ajustes → Importar desde
  CSV.
- La app está ligada a su **dirección**. Si algún día cambia (otro nombre de
  repositorio, otro usuario de GitHub, mudarla a Netlify…), la app nueva
  empezará vacía: exporta el respaldo en la antigua e impórtalo en la nueva.

## Cómo publicar una actualización

Cuando cambies algo de la app:

1. En `service-worker.js`, sube la versión: `const VERSION = 'v1';` →
   `'v2'` (y así sucesivamente).
2. Ejecuta las pruebas:

   ```powershell
   node pruebas/service-worker.prueba.mjs
   ```

3. Sube los cambios.
   - **Con GitHub Desktop:** escribe un resumen del cambio → **Commit to
     main** → **Push origin** (arriba).
   - **Con comandos:**

   ```powershell
   git add .
   ```

   ```powershell
   git commit -m "Describe aquí el cambio"
   ```

   ```powershell
   git push
   ```

4. Espera 1–2 minutos. En el teléfono, abre la app: aparecerá *"Hay una
   versión nueva de la app · ACTUALIZAR"*. Si no aparece, ciérrala por
   completo y vuelve a abrirla (GitHub puede tardar hasta 10 minutos en
   mostrar la versión nueva).

## Si algo no funciona

| Problema | Qué hacer |
|---|---|
| La dirección da error 404 | Espera unos minutos más; revisa que en Settings → Pages esté `main` y `/ (root)`. |
| No aparece "Instalar app" en Android | Ábrela en **Chrome** (no en el navegador de WhatsApp). Usa el menú ⋮ → Instalar app. |
| No aparece "Agregar a inicio" en iPhone | Tiene que ser **Safari**. Busca la opción bajando en el menú Compartir. |
| No veo los cambios que publiqué | ¿Subiste `VERSION`? Cierra la app por completo y ábrela de nuevo. |
| `git push` pide usuario/contraseña | GitHub ya no acepta contraseña ahí; usa la ventana de inicio de sesión del navegador que abre Git. |

### Alternativa sin comandos: Netlify Drop

Si prefieres no usar Git: entra a <https://app.netlify.com/drop>, crea una
cuenta gratis y arrastra la carpeta del proyecto. Te da una dirección
`https://algo.netlify.app` con HTTPS. Para actualizar, en tu sitio de
Netlify ve a **Deploys** y arrastra la carpeta de nuevo (y recuerda subir
`VERSION` antes).

## Ideas para la Fase 2

- Base de datos en la nube y sincronización entre dispositivos.
- Login (cuenta personal).
- Chatbot de WhatsApp para registrar gastos con un mensaje
  (ej.: "almuerzo 15 yape").
- Presupuestos mensuales por categoría con alertas.
- Gráficos (evolución mes a mes, torta por categoría).
- Gastos recurrentes (alquiler, servicios) que se registren solos.
- Búsqueda y filtros (por texto, categoría, método de pago).
- Varias monedas (dólares) con tipo de cambio.
- Adjuntar foto del comprobante.
- Respaldo automático (en la nube o enviado por correo cada cierto tiempo).
- Exportar también las categorías (íconos y orden) en el respaldo.

## Avance por etapas

- [x] 1. Estructura del proyecto y README
- [x] 2. Pantalla de registro
- [x] 3. Lista y resumen (incluye edición de categorías)
- [x] 4. Exportar / importar CSV
- [x] 5. PWA (manifest, service worker, íconos)
- [x] 6. Instrucciones para publicar e instalar
