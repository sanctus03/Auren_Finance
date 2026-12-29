# Seguridad de Auren Finance

Auren Finance maneja datos muy delicados: IBAN, saldos, ahorro, inversiones y el análisis de tus gastos. Esta carpeta reúne cómo se protegen, qué se ha probado y lo que falta por hacer.

| Documento | Qué contiene |
| --- | --- |
| [`pentest-2.2.md`](pentest-2.2.md) | Prueba de intrusión de la versión 2.2: cuentas, invitaciones, sincronización, precios, carteras y transferencias. |
| [`pentest-1.7.md`](pentest-1.7.md) | Prueba de intrusión de la versión 1.7: modo privado, fotos de tickets, copias con fotos y Dropbox. |
| [`pentest-1.6.md`](pentest-1.6.md) | Prueba de intrusión de la versión 1.6: qué se atacó, qué se encontró y cómo se arregló. |
| [`arquitectura-cuentas.md`](arquitectura-cuentas.md) | Diseño previo (versión 1.6) de las cuentas con servidor, que existen desde la 2.0: cifrado de extremo a extremo, IDOR, proveedor recomendado. Cómo quedaron: [`../sincronizacion.md`](../sincronizacion.md). |
| [`regla-proteger-main.json`](regla-proteger-main.json) | Regla de GitHub lista para importar que protege la rama principal. |
| [`../../SECURITY.md`](../../SECURITY.md) | Cómo avisar de un fallo de seguridad en privado. |

## Cuentas y sincronización (2.0)

Diseño completo en [`../sincronizacion.md`](../sincronizacion.md). Solo en la web.

- **Cifrado de extremo a extremo**: cada registro y cada foto se cifran en el dispositivo (AES-256-GCM) antes de subirlos a Supabase. La contraseña no sale del dispositivo (se envía una clave derivada).
- **Qué ve el servidor**: el correo, identificadores opacos, versiones, tamaños, fechas y bloques cifrados.
- **Tope de espacio por usuario**: una cuenta no puede llenar la nube y dejar sin sitio a las demás.
- **Cuentas solo con invitación** y seguridad por filas (RLS): cada usuario solo lee y escribe lo suyo. Pruebas en `supabase/pruebas/rls.mjs`.
- **Contraseña olvidada**: hace falta el correo y el código de recuperación; sin contraseña ni código, los datos de la nube no se pueden leer.

## Precios de las carteras (2.1)

La web app pide los precios a una función propia en Supabase, `precios` ([cómo funciona](../../supabase/README.md)). Es la única consulta de la app cuyo contenido **lee el servidor**.

- **Qué viaja**: los ISIN o símbolos, su tipo y la moneda; al buscar un valor, el texto escrito. Nunca importes, participaciones ni nombres de cuentas. El PDF de la cartera se lee en el dispositivo y no se envía.
- **Qué puede saber el servidor**: qué valores consulta una sesión. Va por HTTPS, pero **no cifrado de extremo a extremo**. La función no apunta en sus registros qué pide nadie (solo «fuente X falló con código N»).
- **Autenticación**: `precios` y `buscar` exigen la sesión de un usuario, que la función comprueba con Supabase (y recuerda 1 minuto como huella, no el token). `estado` se puede llamar sin sesión: no acepta ningún dato y prueba valores fijos, como mucho cada 10 minutos.
- **A dónde se conecta la función**: solo a cinco hosts fijos (`www.quefondos.com`, `query1.finance.yahoo.com`, `query2.finance.yahoo.com`, `www.finect.com` y `www.ecb.europa.eu`), también tras una redirección. A ellos solo les llega el valor consultado, sin datos del usuario.
- **Límites**: petición de 20 KB, 60 valores, búsqueda de 2 a 80 caracteres, 8 segundos y 3 MB por respuesta, 5 peticiones a la vez y precios en memoria 15 minutos. ISIN y símbolos se validan antes de usarse, y la app revisa la respuesta campo a campo. Cada usuario puede hacer como mucho 30 peticiones por minuto entre `precios` y `buscar`; la cuenta va en la memoria de cada instancia de la función, así que es un freno, no un tope exacto.
- **Fuentes no oficiales** (salvo el fichero del BCE): un precio puede faltar o ser erróneo. Es orientativo; si falla, se conserva el anterior.

## Qué protege la app (versión 1.7)

### Tus datos en el móvil

- **Todo se guarda cifrado** (AES-256-GCM) en la base de datos del navegador (IndexedDB). Al actualizar desde la 1.5, los datos antiguos sin cifrar se cifran y la copia sin cifrar se borra.
- **Bloqueo con código** (PIN de 6 cifras o contraseña) en *Ajustes → Seguridad*. Con código, la llave de los datos solo se obtiene con él: nadie que copie los archivos del navegador puede leer tus datos sin el código.
- **Face ID o huella** (iOS 18 o superior) con llaves de acceso: el código no se guarda en ningún sitio. Si está activado, se pide solo al abrir la app.
- **Esperas tras 5 códigos incorrectos** (30 s, 1 min, 5 min y luego 15 min por intento).
- **Bloqueo automático** al salir de la app (al momento o tras 1, 5 o 15 minutos) y **cortina** que tapa los saldos en el selector de apps.
- Mientras la app está bloqueada, todo lo que hay detrás queda oculto del todo: no se ve y tampoco lo pueden leer VoiceOver ni otros lectores de pantalla.
- **Copias de seguridad cifradas** con una contraseña que eliges tú. Al recuperar una copia, cada dato se comprueba y se limpia, así que un archivo trucado no puede colgar la app ni colar datos raros.

### Lo nuevo de la 1.7

Detalles y pruebas en [pentest-1.7.md](pentest-1.7.md).

- **Modo privado**: el ojo de la cabecera (en todas las pantallas, y la app recuerda cómo se dejó) cambia todas las cifras por «•••• €», también en los textos para lectores de pantalla; en los formularios solo se ve el importe que se está escribiendo y el asistente tapa sus cifras. Con «Ocultar al abrir» (opcional), se vuelven a tapar cada vez que sales de la app. Es una cortina para miradas ajenas; lo que protege tus datos de quien tenga tu móvil es el código.
- **Fotos de tickets cifradas** con la misma llave que el resto de tus datos (AES-256-GCM, cada foto con su propio contexto) y vueltas a cifrar al poner o quitar el código. Antes de guardarlas se reducen a 1600 px y se les **quitan los datos ocultos** (ubicación GPS, marca y modelo de la cámara). Como mucho 3 fotos por movimiento, 1,5 MB y 2048 px por lado cada una; las de más de 100 megapíxeles se rechazan antes de dibujarlas.
- **Copias con fotos**: la copia cifrada lleva las fotos dentro. Al recuperarla, cada foto se comprueba (que sea un JPEG, su peso y sus píxeles) y lo que no cuadra se descarta, así que una foto "bomba" no puede colgar la app.
- **Objetivos, presupuestos, suscripciones y diseño de Inicio** se guardan cifrados con el resto y se limpian al recuperar una copia (nombres recortados, metas imposibles descartadas, bloques desconocidos fuera).
- **Suscripciones detectadas** se calculan en el móvil con tus movimientos: nada sale de él.

### Copia automática en Dropbox (opcional, desde la 1.7)

Solo si tú la activas en *Ajustes → Copia de seguridad → Conectar Dropbox*. Detalles en [`src/features/copia-nube`](../../src/features/copia-nube/README.md).

- **Lo que sale del móvil ya va cifrado** con la contraseña de la copia (AES-256-GCM con PBKDF2-SHA256 de 600 000 vueltas y sal nueva en cada copia). Dropbox solo ve un bloque cifrado, su tamaño y su fecha.
- **Permiso mínimo**: tipo *App folder* (la app solo ve `Aplicaciones/Auren Finance`, nunca el resto de tu Dropbox) y solo `files.metadata.read`, `files.content.read` y `files.content.write`.
- **Sin secretos en el código**: inicio de sesión OAuth 2 con **PKCE** (S256) y `state` al azar comprobado a la vuelta, con caducidad de 15 minutos. La *App key* es pública por diseño; el *App secret* no existe en la app.
- **La sesión de Dropbox** (token de renovación) se guarda **cifrada con la llave de datos** en la bóveda, con su propio contexto; se vuelve a cifrar al poner o quitar el código y se borra al desconectar o al borrar todos los datos. El token de acceso (unas 4 horas) solo vive en memoria.
- **El código de vuelta se borra de la dirección** en cuanto la app la lee (no queda en el historial).
- **Una app vacía nunca sube nada**, y *Borrar todos los datos* desconecta antes Dropbox: así no se puede pisar una copia buena con una vacía. Se guardan las 7 copias más recientes (una por día).
- **CSP**: para Dropbox, `connect-src` se abre a `https://api.dropboxapi.com` y `https://content.dropboxapi.com`.
- **Tamaño máximo** al bajar una copia: un archivo enorme en la carpeta no puede dejar la app sin memoria.

### La web app

- **Política de seguridad de contenido (CSP)**: la página solo puede ejecutar su propio código y **solo puede conectarse a Dropbox y al proyecto de Supabase de la sincronización** (lo que se envía a ambos va cifrado, salvo la consulta de precios descrita arriba). La CSP limita a dónde podría enviar datos un código colado. La otra excepción es el marco de TradingView de la pantalla de *Inversión*, que vive aislado y no recibe ningún dato tuyo.
- **Protección contra ventanas incrustadas** (clickjacking): si otra web mete la app en un marco para engañarte, la app no se muestra.
- **Sin referencias**: al abrir enlaces externos no se envía la dirección de la app.
- **Almacenamiento persistente**: se pide al navegador que no borre los datos por falta de espacio.

### El repositorio de GitHub

- **El repositorio solo contiene código**, nunca datos de nadie. Tus cuentas viven cifradas en tus dispositivos (y, sincronizadas, cifradas en Supabase). Que el repositorio sea público no expone ningún dato.
- **Nadie puede subir cambios (push) a tu repositorio** sin que tú le des permiso de colaborador. Con GitKraken (o cualquier otro programa), cualquiera puede *descargar* (clonar o hacer pull) el código público, pero no tus datos, porque no están ahí. Lo único que puede hacer un desconocido es proponer cambios (pull request), y tú decides si los aceptas.
- **CodeQL** analiza el código en busca de fallos de seguridad en cada cambio y cada semana.
- **Dependabot** avisa y propone actualizaciones de las librerías con fallos conocidos.
- La publicación (GitHub Actions) solo tiene permiso de lectura sobre el código y no guarda credenciales.
- `.gitignore` impide subir por error copias de seguridad, extractos (`.pdf`, `.csv`, `.xlsx`, `.ofx`) o archivos `.env` con claves.

## Lo que solo puedes hacer tú en GitHub

Estos ajustes necesitan tu cuenta de GitHub. Los puntos 1 y 2 ya están hechos (comprobado el 3 de diciembre de 2026); el resto conviene revisarlo de vez en cuando:

1. ✅ **Proteger la rama principal** → [Reglas del repositorio](https://github.com/sanctus03/Auren_Finance/settings/rules): *New ruleset → Import a ruleset* y elige [`regla-proteger-main.json`](regla-proteger-main.json). Impide borrar `main`, reescribir su historia y subir cambios sin pasar por una pull request que compile bien.
2. ✅ **Avisos de seguridad** → [Seguridad del repositorio](https://github.com/sanctus03/Auren_Finance/settings/security_analysis): activa *Private vulnerability reporting*, *Dependabot alerts*, *Dependabot security updates*, *Secret scanning* y *Push protection*.
3. **Revisar quién tiene acceso** → [Colaboradores](https://github.com/sanctus03/Auren_Finance/settings/access): no debería haber nadie más que tú.
4. **Revisar las apps con acceso a tu cuenta** → [Aplicaciones autorizadas](https://github.com/settings/applications): quita GitKraken u otras si no las usas.
5. **Revisar llaves y tokens** → [Llaves SSH](https://github.com/settings/keys) y [Tokens](https://github.com/settings/tokens): borra los que no reconozcas.
6. **Verificación en dos pasos** → [Seguridad de la cuenta](https://github.com/settings/security): actívala (mejor con una llave de acceso o una app de códigos que con SMS).

> **No hagas el repositorio privado** sin más: con el plan gratuito de GitHub, la web app de GitHub Pages dejaría de funcionar. Que sea público no expone datos: solo el código.

## Recomendaciones para ti como usuario

- **Pon un código** en *Ajustes → Seguridad*. Sin código, los datos también van cifrados, pero cualquiera que tenga tu móvil desbloqueado puede abrir la app, y quien copie el perfil completo de tu navegador puede abrir los datos: la llave está en él.
- **Mejor contraseña que PIN**: un PIN de 6 cifras tiene un millón de combinaciones; si alguien copiara los archivos del navegador de tu móvil, podría probarlas todas con un ordenador potente. Una contraseña de 10 o más caracteres lo hace imposible en la práctica.
- **Guarda una copia cifrada** de vez en cuando en iCloud Drive o Archivos. Si olvidas el código, la única salida es borrar los datos del dispositivo y recuperar esa copia.
- **No publiques otras webs en `sanctus03.github.io`**: todas las webs de GitHub Pages de tu usuario comparten "casa" en el navegador. Si algún día quieres publicar otra, usa un dominio propio para esta app (ver [`pentest-1.6.md`](pentest-1.6.md), hallazgo 4).
