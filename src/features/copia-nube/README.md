# Copia automática en Dropbox

> Funciona junto a la sincronización: lo que llega de otro dispositivo se copia como cualquier cambio (copiar no modifica los datos, así que no hay bucles). En la copia de prueba está apagada (`src/compartido/entorno.ts`).

Conectas tu Dropbox una vez y, a partir de ahí, la app sube sola una **copia cifrada** unos segundos después de cada cambio. Dropbox solo guarda un archivo que no puede leer. Está en **Ajustes → Copia de seguridad**, debajo de los botones de la copia manual, y solo en la web app.

## Cómo se usa

1. **Conectar Dropbox** → eliges (o confirmas) la **contraseña de las copias** → inicias sesión en Dropbox y das permiso → vuelves a la app, que abre Ajustes.
2. Desde entonces, tras cada cambio se sube la copia del día a `Aplicaciones/Auren Finance` en tu Dropbox. En la tarjeta verás «Última copia: 3 dic 2026, 12:40» o el problema, si lo hay (sin conexión, Dropbox lleno, permiso quitado…).
3. **Guardar ahora en Dropbox**: sube una copia al momento.
4. **Recuperar desde Dropbox**: enseña las copias (de la más reciente a la más antigua); tocas una, se descifra con la contraseña recordada (o te la pide) y, tras confirmar, sustituye tus datos.
5. **Móvil nuevo**: conectas el mismo Dropbox con la app vacía y te ofrece **Recuperar la más reciente**.
6. **Desconectar Dropbox**: deja de subir copias y cancela el permiso. Las copias que ya están en tu Dropbox no se borran.

## Por qué Dropbox

Es la única de las grandes nubes que deja a una web app **sin servidor** seguir conectada sin volver a pedirte la sesión:

- **Dropbox**: inicio de sesión con PKCE (sin secretos en el código) y un token de renovación que no caduca y se renueva sin el secreto de la app.
- **Google Drive**: sin servidor, el acceso dura poco y renovarlo exige tocar un botón.
- **OneDrive**: sin servidor, la sesión caduca cada 24 horas.
- **iCloud**: exige la cuenta de desarrollador de Apple (99 $/año) y su inicio de sesión web da problemas.

## Seguridad

- Lo que se sube ya va **cifrado** con la contraseña de la copia: el mismo formato que la copia manual (ver `../copia-seguridad/README.md`).
- Permiso **«App folder»**: la app solo ve su carpeta, nunca el resto de tu Dropbox. Permisos mínimos: ver la lista de archivos, leerlos y escribirlos.
- **Ningún secreto en el código**: la «App key» (`CLAVE_APP_DROPBOX` en `copiaAutomatica.ts`) es pública por diseño y el inicio de sesión se protege con PKCE y un `state` al azar que caduca a los 15 minutos.
- La **sesión de Dropbox** (token de renovación) se guarda **cifrada con la llave de datos** en la bóveda (`CLAVES.sesionNube`), como la contraseña recordada de la copia. El token de acceso solo vive en memoria.
- El código de vuelta de Dropbox se **borra de la dirección** en cuanto la app lo lee.
- **Una app vacía nunca se sube**, y «Borrar todos los datos» desconecta Dropbox antes de borrar: así nunca se pisa una copia buena con una vacía.
- La política de seguridad (CSP) solo se abre a `api.dropboxapi.com` y `content.dropboxapi.com`.

## Cuándo se sube

Safari no deja que una web app trabaje en segundo plano en el iPhone, así que la copia se sube mientras la app está abierta, que es justo cuando cambian tus datos:

- 5 segundos después del **último** cambio (tres gastos seguidos = una sola subida). Cambiar de mes en pantalla no cuenta.
- Al salir de la app (pasar a segundo plano), se sube al momento lo pendiente.
- Nunca dos subidas a la vez.
- Si falla (sin conexión), no se reintenta en bucle: se vuelve a intentar con el siguiente cambio o al volver a abrir la app (lo pendiente se recuerda).
- Con la app bloqueada no se puede leer la contraseña: se sube al desbloquear.

Se guarda **una copia por día** (`auren-finance-copia-AAAA-MM-DD.json`) y solo las **7 más recientes**.

Si usas la app en dos dispositivos con el mismo Dropbox, la copia de cada día es la del último que guardó: es una copia de seguridad, no una sincronización.

## Configuración en Dropbox (una sola vez, la hace el dueño de la app)

En <https://www.dropbox.com/developers/apps>, en la app «Auren Finance»:

- **Permissions**: `files.metadata.read`, `files.content.read` y `files.content.write`.
- **Settings → OAuth 2 → Redirect URIs**: `https://sanctus03.github.io/Auren_Finance/` (con la barra final; si cambia la dirección de la web, hay que añadir la nueva).
- **Allow public clients (Implicit Grant & PKCE)**: *Allow*.
- En «modo desarrollo» la pueden conectar hasta 500 usuarios. Al llegar a 50 hay que pedir a Dropbox la revisión para producción (pestaña *Settings → Production status*).

## Archivos

| Archivo | Qué hace |
| --- | --- |
| `pkce.ts` | Crea el verificador, el reto y el estado al azar del inicio de sesión seguro (PKCE). |
| `dropbox.ts` | Habla con Dropbox: dirección de inicio de sesión, canje del código, renovación del acceso, subir, bajar, listar, borrar y desconectar. Clasifica los fallos (sesión, red, espacio). |
| `copiasDiarias.ts` | Nombre del archivo de cada día, la copia más reciente y las que sobran. |
| `programador.ts` | Decide cuándo subir: espera tras el último cambio, nunca dos a la vez, sin bucles al fallar. |
| `motor.ts` | El motor: cifra los datos con la contraseña, sube la copia del día, borra las que sobran y lleva el estado. No sabe nada del navegador (todo le llega desde fuera), así se prueba entero. |
| `copiaAutomatica.ts` | Une el motor con la app: conectar, volver de Dropbox, guardar la sesión cifrada, arrancar al desbloquear, escuchar los cambios de los datos y el hook `useCopiaNube`. |
| `useVueltaDropbox.ts` | Al volver de Dropbox, abre Ajustes para enseñar el resultado. |
| `SeccionCopiaNube.tsx` | La sección de la tarjeta de copia en Ajustes (conectar, estado, guardar ahora, recuperar y desconectar). |
| `copia-nube.test.ts` | Pruebas automáticas con un Dropbox falso (no se conecta a internet). |
