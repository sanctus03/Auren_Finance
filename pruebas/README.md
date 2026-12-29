# Prueba con dos dispositivos

`dos-dispositivos.mjs` abre la web app en dos navegadores a la vez (A = móvil, B = ordenador), la usa como una persona y comprueba lo que se ve en el otro. Cada línea sale con ✓ o ✗ y su tiempo; termina con código 1 si algo falla. Usa solo datos inventados.

Necesita Playwright (vale el instalado de forma global).

## Contra un Supabase local

```bash
export EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
export EXPO_PUBLIC_SUPABASE_CLAVE=<clave pública (sb_publishable_…)>
npx expo export -p web --clear --output-dir dist-local
node web-app/preparar-web-app.mjs dist-local   # con las mismas variables exportadas
BD_LOCAL=postgresql://postgres:postgres@127.0.0.1:54322/postgres \
node pruebas/dos-dispositivos.mjs              # sirve dist-local él solo
```

Crear una cuenta exige una invitación: la prueba crea una en `BD_LOCAL` para cada usuario nuevo (necesita `psql` y las dos migraciones aplicadas). El grupo 12 recorre las invitaciones como una persona: el dueño crea el enlace en Ajustes, otra persona se registra con él, el enlace usado o cancelado no vale y sin código no se puede.

## Contra una app ya publicada

```bash
URL_APP=https://…/Auren_Finance/ CORREO=… CONTRASENA=… node pruebas/dos-dispositivos.mjs
# o varias cuentas (con 13 se ejecutan a la vez): CUENTAS="correo:clave,correo:clave"
```

**Borra todos los datos de las cuentas que le des.** Usa cuentas de prueba, nunca la tuya. Con cuentas dadas se omite la recuperación por correo y, si solo hay una, también «otra cuenta en el mismo dispositivo».

## Opciones

| Variable | Para qué |
| --- | --- |
| `CARPETA_DIST` | App exportada (por defecto `dist-local`). |
| `CAPTURAS` | Dónde guardar las fotos (por defecto `/tmp/capturas-e2e`). |
| `CAPTURAS_INV` | Fotos de las pantallas de invitación (por defecto `/tmp/capturas-inv`). |
| `GRUPOS` | Repetir solo algunos: `GRUPOS=2,3`. |
| `BD_LOCAL` | `postgres://…` del Supabase local: crear invitaciones, contar filas y fotos y cerrar sesiones en el servidor. Obligatoria si no se dan cuentas ya creadas; sin ella el resto de esos pasos salen como omitidos. |
| `MAILPIT` | Buzón de correos del Supabase local. |
| `PROXY` | Proxy del navegador para llegar a internet (por defecto, conexión directa). |

Las animaciones van desactivadas («reducir movimiento»), así que no se prueban. «Sin conexión» es la del navegador de Playwright (y, en la recarga, el servidor apagado), no el modo avión de un teléfono real.

# Actualizar desde la versión publicada

`actualizacion.mjs` comprueba lo más delicado: que quien usa la versión publicada **no pierde nada al actualizar**. Con el mismo perfil del navegador y la misma dirección, apunta datos en la versión vieja (con un gasto con foto y con código de bloqueo), cambia el servidor a la nueva con el service worker viejo activo y comprueba desbloqueo, pantalla de entrada, copia de seguridad, alta, subida sin duplicados, segundo dispositivo, aviso de novedades y Dropbox (falso).

```bash
# La versión publicada, construida aparte (fuera del árbol).
git worktree add /tmp/auren-vieja origin/main && ln -s "$PWD/node_modules" /tmp/auren-vieja/node_modules
(cd /tmp/auren-vieja && EXPO_OFFLINE=1 npx expo export -p web --clear --output-dir dist && node web-app/preparar-web-app.mjs dist)
# La nueva, contra el Supabase local.
export EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 EXPO_PUBLIC_SUPABASE_CLAVE=<clave pública>
EXPO_OFFLINE=1 npx expo export -p web --clear --output-dir /tmp/dist-nueva && node web-app/preparar-web-app.mjs /tmp/dist-nueva
DIST_VIEJA=/tmp/auren-vieja/dist DIST_NUEVA=/tmp/dist-nueva BD_LOCAL=postgresql://postgres:postgres@127.0.0.1:54322/postgres node pruebas/actualizacion.mjs
```

Con `PERFILES=pin,libre,contrasena` (por defecto, los tres) se recorren solo algunos: así pueden ir a la vez en procesos separados, cada uno con su puerto libre.

`preparar-web-app.mjs` lee `app.json` de su propia carpeta, así que cada versión se prepara con su script.

# Inversiones entre la 2.0 y la nueva

`cartera.mjs` comprueba que un dispositivo que aún va en la 2.0 (sin inversiones) no hace perder la cartera al actualizarse. A y B están en la 2.0 con una cuenta de inversión; A se actualiza y añade dos inversiones; B las sincroniza aún en la 2.0 y se actualiza después. Comprueba que se ven, se editan y se borran en los dos y que la cuenta vale lo mismo. Tarda alrededor de un minuto. Los precios son falsos (la función `precios` no hace falta).

Usa las mismas dos exportaciones que `actualizacion.mjs`, pero la vieja tiene que ser la 2.0 (`git worktree add /tmp/auren-2.0 78c2786`, exportada también contra el Supabase local, y `DIST_VIEJA=/tmp/auren-2.0/dist`):

```bash
DIST_VIEJA=/tmp/auren-vieja/dist DIST_NUEVA=/tmp/dist-nueva BD_LOCAL=postgresql://postgres:postgres@127.0.0.1:54322/postgres node pruebas/cartera.mjs
```

# Transferencias entre la 2.1 y la 2.2

`transferencias.mjs` comprueba que mover dinero entre cuentas cuadra en dos dispositivos aunque uno vaya atrasado. A y B están en la 2.1 (sin transferencias) con dos cuentas; A se actualiza y transfiere, B sigue un rato en la 2.1 (apunta un gasto) y se actualiza después. Recorre crear, editar, intercambiar, transferir desde una cuenta, sin conexión en los dos, borrar una transferencia y borrar una cuenta, mirando en cada paso los saldos. Tarda un par de minutos.

La vieja tiene que ser la 2.1 (lo publicado antes de la 2.2) y las dos se exportan contra el Supabase local, como en `actualizacion.mjs`:

```bash
DIST_VIEJA=/tmp/auren-vieja/dist DIST_NUEVA=/tmp/dist-nueva BD_LOCAL=postgresql://postgres:postgres@127.0.0.1:54322/postgres node pruebas/transferencias.mjs
```

# Ordenar Inicio y modo automático

`inicio-y-tema.mjs` crea una cuenta inventada con los datos de ejemplo en un móvil de 390×844 con toque y **con las animaciones puestas**. Comprueba que las cinco pestañas pasan de claro a oscuro (y al revés) al cambiar el modo del móvil, y que los bloques de Inicio se ordenan arrastrando sus tres rayas: con el dedo (siguiéndolo, volviendo a cogerlos al vuelo, con desplazamiento automático), desde la hoja «Personalizar Inicio», con «reducir movimiento» y con el ratón en 1280×800. Tarda alrededor de un minuto.

Usa la app exportada contra el Supabase local, como en la primera prueba de este archivo:

```bash
CARPETA_DIST=dist-local BD_LOCAL=postgresql://postgres:postgres@127.0.0.1:54322/postgres node pruebas/inicio-y-tema.mjs
```

Las fotos de los fallos quedan en `CAPTURAS` (por defecto `/tmp/capturas-inicio`).
