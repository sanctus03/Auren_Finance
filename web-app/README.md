# Web app (instalar en el iPhone sin App Store)

Esta carpeta contiene todo lo necesario para publicar **Auren Finance** como una **web app**: una página web que, al añadirla a la pantalla de inicio del iPhone, se abre como una app normal (con su icono, a pantalla completa y sin las barras de Safari), funciona **sin conexión** y guarda los datos **cifrados en el dispositivo** (y, con tu cuenta, sincronizados cifrados entre tus dispositivos).

La app se publica gratis en **GitHub Pages** cada vez que se actualiza la rama `main` (lo hace el flujo [`.github/workflows/publicar-web.yml`](../.github/workflows/publicar-web.yml)).

## Cómo instalarla en el iPhone

1. Abre la dirección de la app en **Safari**: <https://sanctus03.github.io/Auren_Finance/>
2. Pulsa el botón **Compartir** (el cuadrado con una flecha hacia arriba).
3. Elige **Añadir a pantalla de inicio** y pulsa **Añadir**.
4. Abre la app siempre desde el nuevo icono **Auren Finance**.

> Importante: los datos de la app abierta desde el icono son **distintos** de los de Safari. Usa siempre el icono. Para tener tus datos en otro sitio (o en otro móvil), entra allí con tu cuenta; los que aún no estén en ella se pasan con **Ajustes → Copia de seguridad**.

## Archivos

| Archivo | Qué hace |
| --- | --- |
| `preparar-web-app.mjs` | Se ejecuta después de `expo export -p web`. Añade los iconos, el manifiesto, las etiquetas para el iPhone, el service worker, `404.html` y `.nojekyll` a la carpeta `dist/`. |
| `entorno.js` | Lo que cambia en la app de prueba (`EXPO_PUBLIC_ENTORNO=prueba`): nombre, identificadores y prefijo de la caché. Lo usan `app.config.js` y `preparar-web-app.mjs`, que además escribe en la CSP las direcciones permitidas (Dropbox y Supabase). |
| `sw-plantilla.js` | Plantilla del **service worker**: el programa que guarda una copia de la app en el móvil para que abra al instante y funcione sin conexión. |
| `iniciar-web-app.js` | Programa de arranque de la web. Al publicar se guarda como `iniciar-web-app-<huella>.js` (la huella cambia con su contenido), para que ningún service worker antiguo lo encuentre en su copia vieja. |
| `iconos/` | Iconos de la app para la pantalla de inicio (iPhone y Android). |
| `logo-fuente.png` | Logo original (la "A" verde con un gráfico de barras sobre fondo oscuro). De él salen todos los iconos. |
| `generar-iconos.py` | Script que crea, a partir del logo, los iconos de la web app, el favicon, el logo de la cabecera de Inicio (`assets/logo.png`) y los iconos de la app nativa. Solo hace falta si cambia el logo. |

## Nombre al guardarla en la pantalla de inicio

Al añadir la web a la pantalla de inicio, el icono se llama **Auren Finance**. Ese nombre sale de `app.json` (`expo.web.name` y `expo.web.shortName`) y solo se usa ahí (manifiesto y etiqueta `apple-mobile-web-app-title`). Dentro de la app, la cabecera de Inicio muestra el logo.

## Cómo se genera la web app

```bash
npm run web:exportar
```

Esta orden hace dos cosas:

1. `expo export -p web` convierte la app en una web normal dentro de `dist/`.
2. `node web-app/preparar-web-app.mjs` la convierte en web app.

La carpeta donde se publica (`/Auren_Finance`) sale del **nombre del repositorio**: el flujo de publicación la pasa en `CARPETA_WEB` y la leen `app.config.js` y `preparar-web-app.mjs`. Si el repositorio cambia de nombre, basta con volver a publicar (pestaña *Actions → Publicar web app → Run workflow*) y la app se genera para la dirección nueva. En el ordenador se usa la de `app.json` (`experiments.baseUrl`).

Para probarla en el ordenador: `npx expo serve` y abre la dirección que indica, añadiendo `/Auren_Finance/` al final.

## Pantallas con esquinas redondeadas y barra de inicio (iPhone)

Los iPhone modernos tienen las esquinas redondeadas, una muesca arriba y una rayita abajo (la **barra de inicio**). La web app usa toda la pantalla (`viewport-fit=cover`), así que la app tiene que dejar libres esas **zonas seguras**:

- El navegador dice cuánto mide cada zona con `env(safe-area-inset-top/bottom/left/right)`.
- En la web, Expo Router da siempre 0 en esas medidas. Por eso `src/app/_layout.tsx` envuelve la app en un `SafeAreaProvider` (solo en la web) que lee las medidas reales.
- Con eso, la barra de pestañas se separa del borde de abajo lo que mide la barra de inicio y ya no queda cortada por las esquinas.

## Cómo funciona sin conexión

La primera vez que se abre la app, el **service worker** descarga y guarda todos sus archivos (unos 2 MB). A partir de ahí:

- **Al abrir la app** intenta traer la última versión de internet. Si no hay conexión, o tarda más de 3 segundos, abre la copia guardada.
- **El resto de archivos** (código, iconos, fuentes) salen siempre de la copia guardada, así la app abre al instante. Se busca primero en la copia de la versión actual y solo después en la anterior, para no mezclar archivos de dos versiones.
- **Cuando se publica una versión nueva**, el service worker la descarga solo y la usa la siguiente vez que se abre la app. Si no ves un cambio, cierra la app del todo y vuelve a abrirla.

Tus datos (cuentas, movimientos...) no forman parte de esta copia: se guardan aparte, en el almacenamiento del navegador, y solo salen del dispositivo cifrados (sincronización y copia en Dropbox).
