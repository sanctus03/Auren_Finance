# Registro de versiones

Todas las versiones de **Auren Finance**, de la más nueva a la más antigua. Cada una tiene además su propia página en [Releases](https://github.com/sanctus03/Auren_Finance/releases), con su etiqueta (`v1.0`, `v1.2`… `v1.7`) y un enlace para **comparar con la anterior** y ver todos los cambios del código.

La versión que tienes instalada se ve en **Ajustes** (arriba, en la tarjeta con el logo, y abajo del todo).

> **Cómo se añade una versión nueva**: se sube `version` en `app.json` y `package.json`, se añade su apartado al principio de este archivo (con el mismo formato) y a la tabla «Versiones» del README, y se rehacen las capturas de `docs/capturas`. Al fusionar en `main`, GitHub crea **solo** la etiqueta `vX.Y` en ese commit y su *Release* con estas mismas notas (ver [`.github/workflows/versiones.yml`](.github/workflows/versiones.yml)). Las versiones antiguas llevan su commit en un comentario invisible (`<!-- commit: … -->`).

---

## 2.2 · Transferencias entre tus cuentas

*29 de diciembre de 2026* · [Cambios respecto a la 2.1](https://github.com/sanctus03/Auren_Finance/compare/v2.1...v2.2)

Puedes **pasar dinero de una cuenta tuya a otra**: se resta de la que envía y se suma en la que recibe. No cuenta como gasto ni como ingreso y tu dinero total no cambia.

### Cómo se hace

- Botón **+ → Transferencia**, o **Transferir a otra cuenta** dentro de cualquier cuenta (que sale ya elegida como origen).
- Escribes el importe y eliges **Desde** y **Hacia**; **Intercambiar** les da la vuelta. Fecha y nota, si quieres.
- Antes de guardar ves **cómo quedarán los dos saldos**, con un aviso si la cuenta de origen se queda en negativo.
- Sirve para ahorrar, aportar al bróker (llega al efectivo de la cuenta de inversión), sacar dinero del cajero o pagar la tarjeta de crédito.

### Dónde se ven

- En **Movimientos**, en su día y con su filtro **Traspasos**; también las encuentra el buscador.
- En los **últimos movimientos** de las dos cuentas: con − en la que envía y con + en la que recibe.
- Al tocarlas se **editan o eliminan**, y los dos saldos se corrigen solos.
- Resumen, presupuestos, calendario y capacidad de gasto **no cambian**. Un objetivo que vive en una cuenta sí avanza cuando le llega dinero.

### Con el resto de la app

- Se **sincronizan** entre dispositivos y van en la **copia de seguridad** (formato 6).
- Al **importar un extracto**, el cargo o el abono de una transferencia que ya apuntaste no se añade otra vez.
- Si borras una de las dos cuentas, la otra **conserva su saldo** y la transferencia dice «Cuenta borrada».
- El asistente explica cómo hacerlas y lleva directo al formulario.

### Al actualizar

- Nada cambia en tus cuentas hasta que hagas una transferencia.
- **Actualiza todos tus dispositivos** (cierra y vuelve a abrir la app en cada uno). Uno que siga en la 2.1 no ve las transferencias y enseña los saldos sin ellas; se corrige al actualizarlo. Una versión anterior tampoco puede recuperar una copia de formato 6.

### Ajuste posterior: seguridad

- Revisión de seguridad completa: ningún ataque consiguió leer ni cambiar datos ajenos. [Informe](docs/seguridad/pentest-2.2.md).
- Cada cuenta tiene un **tope de espacio** en la nube, para que ninguna pueda dejar sin sitio a las demás.
- Un PDF de más de 300 páginas se rechaza con un mensaje, en vez de dejar la app congelada.
- La consulta de precios admite 30 peticiones por minuto y usuario, y olvida antes las sesiones cerradas.
- En los últimos movimientos de una cuenta, el texto de las transferencias ya no sale cortado.

### Ajuste posterior: ordenar Inicio y modo automático

*29 de diciembre de 2026*

- **Ordena Inicio sin salir de Inicio**: arrastra las tres rayas (≡) de la esquina de cada bloque. La página se desplaza sola al acercarte a un borde (en la web).
- Ordenar va **mucho más suave**, también en «Personalizar Inicio»: en la web no se redibuja React mientras se arrastra y las animaciones las hace el compositor del navegador.
- En modo automático, **todas las pestañas cambian a la vez** entre claro y oscuro: las pestañas ocultas vuelven a leer el modo del móvil al mostrarse.
- La tarjeta de invitaciones de Ajustes también relee si hay conexión al volver a una pestaña oculta.

### Lo que todavía no

- No hay transferencias **programadas** que se repitan cada mes.
- Los traspasos que trae un extracto **no se convierten solos** en transferencias: si solo importas el de una cuenta, el saldo de la otra no cambia.

---

## 2.1 · Tu cartera, a precio de mercado

*29 de diciembre de 2026* · [Cambios respecto a la 2.0](https://github.com/sanctus03/Auren_Finance/compare/v2.0...v2.1)

Las cuentas de **Inversión** pueden llevar ahora su **cartera**: fondos, ETF, acciones y criptomonedas, con su valor **actualizado solo** según el mercado. Ese valor cuenta en tu dinero total, en la previsión y en los objetivos.

### Cuentas de inversión con cartera

- **Importa el PDF «X-Ray de Cartera»** (Morningstar) que da MyInvestor: la app reconoce los fondos y te pide el **valor total**, porque el PDF solo trae porcentajes. Las participaciones que salen de ese reparto se marcan como **estimadas (≈)**.
- **O añádelas a mano**: ISIN o símbolo, participaciones y, si quieres, precio medio de compra.
- El valor de la cuenta es su **efectivo más la cartera**.
- Ves la **variación del último día publicado**, el **reparto** y la **ganancia** (si pones el precio de compra).
- Lo que no se puede identificar se queda con un **valor fijo**: nunca se adivina un fondo parecido.
- La cartera **se sincroniza** entre dispositivos y va en la **copia de seguridad** (formato 5).

### Precios de mercado

- Se actualizan **al abrir la app, al volver a ella y cada 30 minutos**. Los fondos publican su precio con **1 o 2 días de retraso**.
- Salen de páginas públicas (**quefondos**, **Yahoo Finance**, **Finect** y el **Banco Central Europeo**). **No son APIs oficiales** (salvo el fichero del BCE): pueden fallar o cambiar, y entonces se conserva el último precio.
- Solo se consultan en la **web app con la sesión iniciada**.

### Privacidad y seguridad

- Para consultar precios solo se envían a la función propia `precios` (en Supabase) los **ISIN o símbolos**, su tipo y la moneda, o el texto que buscas. **Nunca importes, participaciones ni nombres de cuentas.**
- Esa consulta viaja por conexión segura, pero **no cifrada de extremo a extremo**: el servidor tiene que leer qué valores buscar. No los apunta en sus registros.
- El PDF **se lee en tu dispositivo** y no se envía.

### Al actualizar

- Nada cambia en tus cuentas hasta que añadas una cartera.
- Si el saldo de tu cuenta de inversión ya incluía lo invertido, al **añadir a mano** deja encendido **«Ya estaba contada en el saldo»**: el valor de cada inversión nueva se resta del efectivo y no se cuenta dos veces (al importar el PDF, el total que escribes sustituye al saldo).
- **Actualiza todos tus dispositivos** (cierra y vuelve a abrir la app en cada uno). Una versión anterior no puede recuperar una copia de formato 5.

### Lo que todavía no

- El PDF **no trae importes, participaciones ni ISIN**: el valor total lo escribes tú y las participaciones son estimadas.
- No hay **compras y ventas históricas**: solo lo que tienes ahora y, si lo pones, su precio medio de compra.
- En la **app nativa** (iPhone o Android) no se lee este PDF ni se consultan precios: se ve el valor de la última edición.
- Al **volver a importar**, la cartera de esa cuenta se sustituye por la del informe: las participaciones se calculan otra vez y lo que no salga en él se quita.

---

## 2.0 · Tus datos, en todos tus dispositivos

*23 de diciembre de 2026* · [Cambios respecto a la 1.7.6](https://github.com/sanctus03/Auren_Finance/compare/v1.7.6...v2.0)

La web app se **sincroniza entre el móvil y el ordenador**: entras con tu cuenta y lo que apuntas en un sitio aparece en el otro. Todo viaja **cifrado de extremo a extremo**: el servidor no puede leer tus datos. Para usar la web app **ahora hace falta una cuenta**, y las cuentas nuevas solo se crean con invitación.

### Al actualizar

- La app te pedirá **entrar o crear una cuenta**. Para crearla necesitas una **invitación**: con el enlace sale directamente «Crear cuenta»; sin él, pulsa *Crear una cuenta* y escribe el código o pega el enlace entero.
- **Lo que ya tenías en el dispositivo se conserva** y se sube a tu cuenta. Antes se guarda una copia previa en el propio dispositivo, y puedes guardar además una en un archivo.
- En el iPhone, la app del icono y Safari guardan los datos por separado: crea la cuenta o entra **desde donde tengas tus datos** (normalmente, el icono). El enlace de invitación se abre en Safari, así que, si usas el icono, pégalo allí dentro.
- Al crear la cuenta se enseña tu **código de recuperación**: guárdalo fuera de la app. Sin la contraseña y sin ese código no hay forma de leer tus datos.
- **Cierra las otras pestañas** del navegador que tengan la app abierta: solo puede funcionar una a la vez.

### Sincronización entre dispositivos

- Los cambios aparecen en el otro dispositivo **en segundos**, también las fotos de los tickets.
- **Sin internet sigues trabajando**; lo pendiente se sube al volver la conexión.
- Si cambias lo mismo en dos dispositivos a la vez, **no se pierde nada**: aparece en *Cambios por revisar* y eliges con cuál te quedas.
- **Lo que borras, se borra en todos.** Si de golpe se va a borrar una parte grande de tus datos, la app se para y te pregunta.
- La primera vez eliges entre **unir** los datos del dispositivo con los de la cuenta, sin duplicados, o usar solo los de la nube.
- En la cabecera se ve el estado (*Sincronizado*, pendientes, *Sin conexión* o *Error*) y en *Ajustes → Sincronización*, el detalle y *Cerrar sesión* (que borra los datos de ese dispositivo).
- La apariencia, el idioma, el orden de Inicio, el modo privado y el código de bloqueo **son de cada dispositivo**.
- Los servidores están en la Unión Europea (Fráncfort).

### Cuentas con invitación

- Cada invitación es un enlace de **un solo uso** que caduca a los 7 días.
- Quien puede invitar tiene en *Ajustes* el apartado **Invitar a alguien**: crear el enlace, compartirlo o cancelarlo.
- Cada persona tiene su cuenta y **solo ve sus datos**.

### Novedades de cada actualización

- Después de actualizar, una hoja cuenta **lo que ha cambiado**. Se puede volver a ver en *Ajustes → Ver novedades*.

### Arreglos

- En el navegador, si tocabas *Inicio* justo mientras cambiaban los datos, la pestaña podía salirse de la app y volver a la página anterior. Ya no pasa.
- Ajuste posterior: en *Movimientos*, la lista podía salir en el orden en que se apuntó y repetir un día. Ahora va del más reciente al más antiguo y cada día aparece una sola vez.

### Lo que todavía no

- La sincronización **no está en la app nativa** (iPhone o Android): allí funciona como antes, sin cuenta y con los datos solo en el dispositivo.
- La contraseña se cambia desde *He olvidado la contraseña* (con tu correo y el código de recuperación); el correo no se puede cambiar.

---

## 1.7.6 · Nuevo diseño, más limpio y con profundidad real

*7 de diciembre de 2026* · [Cambios respecto a la 1.7.5](https://github.com/sanctus03/Auren_Finance/compare/v1.7.5...v1.7.6)

Rediseño gráfico completo, sin funciones nuevas: la app pasa a una estética más cercana a la de Apple, **más limpia, más redonda y con un 3D que sale de la luz y la sombra reales** en lugar de capas de brillo pintadas. Todo sigue en el mismo sitio. Las reglas del nuevo diseño están en [`docs/diseno`](docs/diseno/README.md).

### Lo que se quita

- **El destello de luz** que recorría cada tarjeta al aparecer, igual en todas las pantallas, ya no existe.
- Fuera también las capas que se habían ido acumulando desde la 1.6.5: halos en los bordes, reflejos en cúpula, rayas de luz, iconos como gemas brillantes, botones y barras de gel y el brillo que seguía al dedo.

### Tarjetas, cristal y profundidad

- **Tarjetas claras que flotan** sobre el fondo, con una sombra corta pegada y otra amplia y difusa (como un objeto real sobre una mesa) y un filo de luz arriba. En modo oscuro, gris grafito sobre negro.
- **Cristal de verdad solo en lo que flota encima**: la barra de pestañas, la cabecera al desplazar y las hojas que suben se desenfocan y dejan ver el color de detrás, sin que se pueda leer lo que hay debajo.
- **El dinero total y la cabecera de cada cuenta**, como una tarjeta de pago: degradado de su color, un brillo suave arriba y una sombra de su color. Sin círculos decorativos. En modo oscuro ya no dejan un halo verde.
- Fondo más tranquilo: dos luces muy suaves arriba y liso hacia abajo.

### Iconos, letra y controles

- **Iconos en azulejos** de color de esquinas suaves (como los de los ajustes de un móvil); en la cabecera de cada tarjeta, solo el símbolo de su color.
- **Cifras en letra redondeada** (SF Pro Rounded en el iPhone) y con números del mismo ancho, para que no bailen al cambiar.
- **Títulos grandes que se recogen**: al bajar, el título sube con el contenido y aparece una barra de cristal con el nombre de la pantalla.
- Accesos rápidos de Inicio en **botones cuadrados de esquinas suaves**; botones principales en cápsula de la marca y secundarios teñidos; **interruptores**, **selectores segmentados** y **campos** como los de un iPhone; casillas redondas en el Plan y los extractos.
- **Barra de pestañas** con una pastilla que se desliza hasta la pestaña elegida, cuyo icono pasa a la versión rellena.
- **Pantalla de bloqueo** con teclado de botones redondos y puntos sencillos; **asistente** con burbujas de chat (las tuyas en el color de la marca) y barra de escribir de cristal.
- **Calendario de Movimientos** más limpio: los días sin movimientos ya no llevan caja; solo se tiñen los días con gastos o ingresos, y hoy es un círculo de la marca.

### Gráficos

- **Gráfico circular 3D con luz realista**: la luz viene de arriba a la izquierda, la cara de arriba se ilumina, las paredes se oscurecen según hacia dónde miran, hay un filo de luz en el canto y una sombra suave en el suelo. Es algo más fino y los sectores que no están elegidos ya no se vuelven pálidos.
- **Gráfico de líneas** como el de una app de bolsa: línea limpia, área con un degradado que se desvanece y puntos blancos con borde de color.
- Barras de progreso lisas, sin brillo de gel.

### Movimiento

- **Todo lo que se toca responde igual**: botones y tarjetas se hunden al apoyar el dedo y vuelven con un muelle suave; las tarjetas, además, se inclinan un poco hacia el dedo (3D) y su sombra se acorta; las filas de las listas se iluminan, como en un iPhone.
- Al entrar en una pantalla, los bloques suben 12 px y se funden (sin giros) y **no se repite** al volver a una pestaña.
- Con **«Animaciones: Mínimas»** (o *Reducir movimiento* en el móvil) no hay hundimientos ni inclinaciones, solo cambios suaves de opacidad; ahora también al pulsar (antes el rebote se escapaba).

### Fluidez

- Menos capas de sombras y degradados que pintar: **cambiar de pestaña es un 23 % más rápido** que en la 1.7.5 (suma de las cinco pestañas, con el procesador 4 veces más lento: de 618 ms a 476 ms de media en dos pasadas). El desplazamiento sigue a 60 cuadros por segundo.

### Por dentro

- Revisión de arquitectura de la versión ([`docs/arquitectura`](docs/arquitectura/README.md)): **`Pulsable`**, un solo módulo para todo lo que se toca (antes cada pantalla montaba su propio efecto de pulsar), y **`tarjetaDeColor`**, que comparten el dinero total y la cabecera de las cuentas. Se borran los 18 estilos antiguos de cristal, el destello y la gelatina. 20 pruebas nuevas.

### Arreglo (9 de diciembre de 2026)

- En un navegador de ordenador que ya había abierto la app antes de la versión 1.7.5, la web se quedaba en blanco. Ahora la copia sin conexión usa siempre los archivos de la versión actual y el archivo de arranque cambia de nombre en cada versión, así que se arregla solo la próxima vez que la abras (no hace falta borrar nada).

### Ajuste (22 de diciembre de 2026)

- El **ojo** para ocultar las cifras está ahora en **todas las pantallas**.
- La app **recuerda cómo lo dejas**, aunque salgas o el móvil la cierre. «Ocultar las cifras al abrir la app» queda apagado tras actualizar; puedes volver a activarlo en *Ajustes*.
- Con las cifras ocultas, en los **formularios** los importes también se tapan, salvo el que estás escribiendo.
- En el **asistente**, tocar el ojo ya no borra la conversación.

---

## 1.7.5 · Más clara, más accesible y más segura

*7 de diciembre de 2026* · [Cambios respecto a la 1.7](https://github.com/sanctus03/Auren_Finance/compare/v1.7...v1.7.5)

Revisión completa de todas las pantallas: diseño, accesibilidad, seguridad y fluidez. No hay funciones nuevas: todo lo que ya tenías se ve, se lee y responde mejor. El detalle de la revisión está en [`docs/revisiones/1.7.5.md`](docs/revisiones/1.7.5.md).

### Diseño

- **Cifras con el punto de los miles siempre**: antes se veía «8000,00 €» al lado de «10.000,00 €»; ahora todas las cantidades llevan su punto («8.000,00 €»), como en los bancos.
- El **«%» y el «€» ya no se quedan solos** en la línea de abajo (por ejemplo, en el resumen de las plantillas del reparto).
- **Plan mensual**: las filas de ingresos y gastos fijos enseñan la cuenta entera (antes «Cuenta nómi…»); el «Previsto» sobraba, porque ya lo dice la casilla vacía.
- **Gráfico de Resumen** más limpio: solo marca los días en los que cambia algo, el último y el que tocas (antes un mes sin ingresos ponía 19 bolitas seguidas sobre el cero).
- **Ajustes → Modo claro u oscuro**: «Automático» ya cabe en su caja (el icono va encima del nombre).
- **Avisos en ámbar más oscuro** en modo claro («Te quedan 12,65 €», «Ha subido de precio», «Sin código»): se leen bien sobre el cristal.
- **Mercados sin conexión**: en lugar de una caja en blanco, un aviso de que hace falta internet; los mercados se cargan solos al volver la conexión, y mientras cargan se ve «Cargando mercados…».

### Accesibilidad

- Los lectores de pantalla (VoiceOver, TalkBack) **ya saben qué está elegido**: qué pestaña, qué opción, qué casilla está marcada y qué tarjeta está abierta. En la web app esa información se perdía.
- **Se puede ampliar la página con dos dedos** (antes estaba bloqueado). Los campos de texto pasan a 16 px para que el móvil no amplíe solo al escribir.
- La casilla de «cobrado/pagado» del Plan ya no está dentro del botón de la fila (dos controles uno dentro de otro confundían a los lectores de pantalla).
- Los nombres que leen los lectores de pantalla empiezan por lo que se ve escrito (útil para quien maneja el móvil con la voz), los gráficos se anuncian como imagen, la página tiene sus zonas (contenido principal y navegación) y los iconos ya no se leen como símbolos raros.
- Una prueba automática impide volver a usar la forma antigua de indicar estos estados.

### Seguridad

- **Tipos de confianza (Trusted Types)** en la política de seguridad de la web: el navegador prohíbe meter HTML o código escrito como texto en la página (la vía típica de los ataques XSS) y solo deja cargar código de la propia app. Probado con todo: importar un extracto en PDF, el asistente, la copia en Dropbox y el funcionamiento sin conexión.
- **Publicación más segura**: al construir la web en GitHub, las librerías se instalan **sin ejecutar sus programas de instalación**; si alguien colara código en una librería, no se ejecutaría en el ordenador que publica la app.
- `npm audit`: siguen los 3 avisos moderados de la 1.7, solo en las herramientas de compilación (no llegan a la app).

### Fluidez

- Las cifras se escriben con un formateador que se prepara **una sola vez** por moneda (crearlo cada vez costaba unas 90 veces más). Al cambiar de pestaña, el tiempo en que la app está ocupada baja un **30 %** (medido con el procesador 4 veces más lento, 3 pasadas).

### Por dentro

- Revisión de arquitectura de la versión ([`docs/arquitectura`](docs/arquitectura/README.md)): los porcentajes y las cifras cortas del calendario se escriben en un solo módulo (`formato.ts`), con pruebas nuevas.

---

## 1.7 · Objetivos, presupuestos y privacidad

*3 de diciembre de 2026* · [Cambios respecto a la 1.6.8](https://github.com/sanctus03/Auren_Finance/compare/v1.6.8...v1.7)

Seis funciones nuevas para planificar mejor y enseñar la app sin enseñar tu dinero, la copia automática en Dropbox y una prueba de intrusión de todo lo nuevo.

### Objetivos de ahorro

- Metas con **nombre, cantidad y fecha** («Viaje a Japón: 3.000 € para junio»), con icono y color. Se crean desde el botón **+**, el bloque de Inicio o la pantalla *Objetivos de ahorro*.
- La app calcula **cuánto apartar cada mes** y te dice si **te llega con tu reparto**: suma lo que piden tus metas y lo compara con lo que el reparto dedica a ahorrar este mes.
- **Celebraciones** al llegar al 25, 50, 75 y 100 % de cada meta.
- El dinero puede vivir **en una cuenta** (su saldo cuenta como ahorrado; si varias metas comparten cuenta, se reparte empezando por la de fecha más cercana) o **a mano**, con los botones *Añadir* y *Retirar*.
- Borrar un objetivo no toca tu dinero.

### Presupuestos por categoría

- Un **límite al mes** para las categorías que quieras vigilar (restaurantes, súper, ocio…), desde el botón **+** o la pantalla *Presupuestos*.
- **Barras en Resumen** con lo que llevas de cada límite y **avisos en Movimientos** al llegar al 80 % y al pasarte.
- Se **suman** a tu capacidad de gasto del mes, no la sustituyen.

### Suscripciones detectadas

- La app busca en tus movimientos los **cargos que se repiten cada mes** con el mismo comercio (Netflix, Spotify, el gimnasio…) y los enseña en la pestaña *Plan* y al terminar de importar un extracto.
- **Añadir como gasto fijo** los pasa al Plan con un toque (y enlaza sus cargos, para no contarlos dos veces); **Ignorar** no los vuelve a proponer.
- **Aviso de subida de precio** («Spotify ha subido de 10,99 € a 11,99 €») en las suscripciones y en los gastos fijos que salieron de ellas, con un botón para actualizar el importe.
- Todo se calcula en el móvil: nada sale de él.

### Modo privado

- Un **ojo en la cabecera de Inicio** cambia todas las cifras por «•••• €» en todas las pantallas, gráficos y textos para lectores de pantalla. Útil para enseñar la app o usarla en público.
- El **asistente** deja de decir cifras mientras está activado.
- En *Ajustes → Seguridad y privacidad* puedes hacer que la app **se abra siempre con las cifras ocultas**.

### Inicio a tu gusto

- Elige **qué bloques ves en Inicio y en qué orden** (dinero total, accesos rápidos, tu mes, cuentas, objetivos y la nota de los saldos). Se abre en *Ajustes*, al final de Inicio o **manteniendo pulsada la pestaña Inicio**. Se guarda en el dispositivo.
- Los bloques se ordenan **arrastrando sus tres rayas (≡)**: el bloque se levanta al cogerlo, sigue al dedo, los demás se apartan para dejarle hueco y al soltarlo se posa en su sitio (ajuste publicado después de la 1.7, sustituye a las flechas de subir y bajar). En el mismo ajuste, las **hojas que suben desde abajo ahora también bajan animadas al cerrarse** (antes desaparecían de golpe).
- El bloque del asistente siempre se ve: es su único acceso.

### Fotos de tickets

- Hasta **3 fotos por movimiento** (un ticket, una factura…), en la web app. Se reducen (1600 px como mucho) y se les **quitan los datos ocultos** de la cámara, como la ubicación GPS.
- Se guardan **cifradas con la llave de tus datos** y van **dentro de la copia de seguridad cifrada**. Con la app bloqueada no se pueden ver.

### Copia automática cifrada en Dropbox

- Conectas tu Dropbox una vez en *Ajustes → Copia de seguridad* y la app sube sola una copia cifrada unos segundos después de cada cambio (una por día, se guardan las 7 últimas). Dropbox no puede leerla y la app solo ve su carpeta *Aplicaciones/Auren Finance*.
- Puedes guardar al momento, recuperar cualquiera de las copias y, en un móvil nuevo, recuperar la más reciente al conectar.
- Inicio de sesión con PKCE, sin secretos en el código; la sesión se guarda cifrada en el dispositivo.

### Seguridad

- **Prueba de intrusión de la 1.7** ([`docs/seguridad/pentest-1.7.md`](docs/seguridad/pentest-1.7.md)): modo privado sin ninguna cifra a la vista, fotos cifradas y sin datos ocultos, la vuelta de Dropbox falsificada rechazada y la CSP sin huecos.
- Arreglos: una copia con una foto "bomba" (16000 × 16000 píxeles en solo 1 MB) ya no se acepta; las fotos de más de 100 megapíxeles se rechazan antes de dibujarlas; las bajadas de Dropbox y los archivos de copia tienen un tamaño máximo; las fotos que no usa ningún movimiento se borran solas.
- Exportar a CSV o PDF se dejó fuera a propósito: sacaría tus datos sin cifrar del móvil.

### Por dentro

- Revisión de arquitectura de la versión ([`docs/arquitectura`](docs/arquitectura/README.md)): las reglas del formulario de objetivos salen de la pantalla a `prepararObjetivo` y el gasto fijo de una suscripción se monta junto a quien lo lee (`fijoDeSuscripcion`), con 6 pruebas nuevas; selectores de icono y color compartidos entre categorías y objetivos.
- Los datos guardados pasan a la versión 5 y las copias al formato 4 (con fotos). Las copias anteriores se siguen abriendo y los nombres internos no cambian.

---

## 1.6.8 · Cristal 3D animado

*3 de diciembre de 2026* · [Cambios respecto a la 1.6.7](https://github.com/sanctus03/Auren_Finance/compare/v1.6.7...v1.6.8)

Toda la interfaz de cristal gana volumen, brillo y movimiento, como un icono de cristal en relieve. Además, la copia de seguridad recuerda su última contraseña.

### Iconos como gemas de cristal

- Los iconos de las tarjetas, las listas, los accesos rápidos, el menú «+», las cuentas, el asistente y los formularios son ahora **gemas de cristal de color**: degradado de claro a intenso, reflejo en cúpula arriba, una **franja de luz** vertical a la derecha, borde luminoso y una sombra del mismo color.
- Un solo componente (`GemaIcono`) dibuja todas las gemas, así todas se ven igual en claro, oscuro y con superficies sólidas.

### Más volumen y brillo

- Tarjetas, botones, pastillas y el dinero total llevan la misma **franja de luz lateral**, como el reflejo de una ventana en el cristal.
- El botón principal de gel tiene una cúpula de luz más marcada y un degradado diagonal que le da más cuerpo.

### Animaciones

- **Rebote al tocar**: botones, pestañas, pastillas, días del calendario y tarjetas pulsables se hunden y vuelven con un pequeño rebote elástico.
- **Destello de luz**: al aparecer, una franja de luz recorre cada tarjeta una sola vez.
- Con animaciones «Mínimas» (o *Reducir movimiento*) no hay rebote ni destello.

### Copia de seguridad

- Al guardar una copia, la **contraseña de la última copia aparece ya puesta** (con un aviso de que es la anterior; se puede cambiar). Basta con pulsar *Cifrar copia*.
- La contraseña se guarda **cifrada con la llave de tus datos** en el dispositivo, nunca dentro de la copia. Con la app bloqueada no se puede leer, sigue funcionando al poner, cambiar o quitar el código, y se borra al borrar todos los datos.

### Textos más profesionales

- «Quesitos» pasa a **gráfico circular** y **sectores** en la app, el asistente, el README y este registro; la pista del ritmo de gasto habla de la **línea vertical**.
- El README describe la **interfaz de cristal 3D (glass design)** sin referencias a otros sistemas.

### Por dentro

- Revisión de arquitectura de la versión ([`docs/arquitectura`](docs/arquitectura/README.md)): los iconos de cristal se dibujan en un solo componente, el rebote al pulsar es una sola función y las reglas del formulario de cuenta (errores y desde cuándo cuentan los intereses) salen de la pantalla a `prepararCuenta`, con 10 pruebas nuevas.

### Fluidez y seguridad

- Las animaciones son transiciones del navegador y el destello se retira al terminar: no queda nada animándose en segundo plano. Mismo rendimiento que la 1.6.7.
- Los datos, el cifrado, el bloqueo y el formato de las copias no cambian, ni sus nombres internos. Sin conexiones nuevas.

---

## 1.6.7 · Cristal de burbuja

<!-- commit: 77592e6f6132fdd329c6a97525a0d641bbb03fca -->

*3 de diciembre de 2026* · [Cambios respecto a la 1.6.6](https://github.com/sanctus03/Auren_Finance/compare/v1.6.6...v1.6.7)

Solo cambia el aspecto: el cristal pasa de lámina con canto plano a **burbuja de cristal con los bordes redondeados**.

### Burbujas de cristal

- **Sin cantos planos**: tarjetas, cajas de dentro, pastillas, botones, fichas de cuentas, días del calendario y el dinero total tienen ahora los bordes curvos, como una burbuja o una gota de cristal.
- **Halo en los bordes**: el borde curvo del cristal brilla más que el centro (como el borde de una burbuja), con un brillo fino siguiendo la curva de arriba, la curva de abajo algo más oscura y la luz que atraviesa el cristal concentrada en el borde de abajo.
- **Reflejo de burbuja**: una cúpula de luz arriba que se funde sin cortes, en las tarjetas, las teclas y los botones de gel.
- **Esquinas más redondas** en toda la app (tarjetas, campos, cajas y botones).
- **Sombras suaves**: por fuera solo quedan sombras difuminadas, sin escalones, así que cada pieza parece flotar.
- Campos y barras siguen **hundidos**, ahora como un cuenco de bordes redondeados.

### Gráfico circular y anillo

- Cada sector del gráfico circular tiene los **bordes de su cara redondeados**: claros en los bordes de atrás (miran a la luz) y más oscuros en los de delante (se curvan hacia la pared).

### Fluidez y seguridad

- Todo sigue hecho con sombras y degradados, sin imágenes ni desenfoque extra en las tarjetas: va igual de fluido que la 1.6.6.
- Los datos, el cifrado, el bloqueo y las copias de seguridad no cambian, ni sus nombres internos. Sin conexiones nuevas.

---

## 1.6.6 · Cristal en 3D

<!-- commit: 32f4b9f971e4f59e266411d25f9e6d6d2a186cf7 -->

*3 de diciembre de 2026* · [Cambios respecto a la 1.6.5](https://github.com/sanctus03/Auren_Finance/compare/v1.6.5...v1.6.6)

Solo cambia el aspecto: todas las tarjetas, cajas y gráficos pasan a verse en 3D, manteniendo (y mejorando) la interfaz de cristal.

### Tarjetas y cajas en 3D, sin perder el cristal

- **Tarjetas de cristal grueso**: cada tarjeta es una lámina con grosor. Su canto asoma por debajo, el borde de arriba brilla, la luz atraviesa por el borde de abajo y una sombra la despega del fondo. Siguen siendo translúcidas: se ve la luz de colores de detrás.
- **Cajas interiores en relieve**: ingresos y gastos, avisos, plantillas del reparto, días del calendario, tablas y opciones son pequeñas láminas levantadas.
- **Hundido en el cristal**: campos de texto, buscador, carriles de las barras, casillas y el panel del gráfico de líneas están metidos hacia dentro, con sombra arriba y un labio de luz abajo.
- **Iconos en lentes de cristal**: esferas tintadas con reflejo de canica, en las tarjetas, las listas, el menú «+» y los accesos rápidos.
- **Botones como teclas**: el principal es de gel con su grosor de color y se hunde al pulsar; los secundarios y las pastillas (filtros, opciones, «Vas bien», periodo) son teclas de cristal en relieve.
- **Dinero total y cabecera de cada cuenta**: un bloque de color grueso con canto de dos tonos.
- **Las tarjetas que se pueden tocar se inclinan hacia el dedo** (como el dinero total), con un brillo en el punto tocado.

### Gráficos en 3D

- **Gráfico circular siempre en 3D**: un disco inclinado con grosor, paredes sombreadas como un cilindro, luz arriba a la izquierda, brillo en el borde y sombra en el suelo. Al tocar un sector, se eleva y el disco se inclina un poco más para verlo mejor. El texto del centro queda dentro del hueco.
- **Anillo de las cuentas** con el mismo grosor y la misma luz.
- **Gráfico de líneas como cintas**: cada línea tiene grosor, brillo arriba y sombra, y sus puntos son esferas.
- **Barras de progreso y del reparto** como tubos de gel dentro de un surco hundido.

### Cristal mejorado

- Reflejo más vivo: velo de luz arriba, brillo en la esquina y luz que atraviesa por el borde de abajo.
- Desenfoque más saturado y luminoso en la barra de pestañas, la cabecera y las hojas que suben desde abajo; la cabecera tiene ahora su reflejo y su sombra.
- Burbuja de la barra de pestañas como una lente de cristal, y una quinta mancha de luz, muy suave, en el centro del fondo.
- Igual de cuidado en **modo oscuro** y con superficies **«Sólidas»** (mismo relieve, sin transparencias).

### Fluidez

- Todo el relieve está hecho con sombras y degradados, sin imágenes ni desenfoque extra en las tarjetas.
- Medido en un móvil lento simulado (procesador 4 veces más lento), frente a la 1.6.5: cambiar de pestaña tarda lo mismo (~0,2 s, dentro del margen de medida), el desplazamiento sigue a **60 fotogramas por segundo** sin tirones y la memoria no sube.
- Con animaciones «Mínimas» (o *Reducir movimiento*), los sectores del gráfico se elevan sin animación.

### Seguridad

- Solo cambia el aspecto: los datos, el cifrado, el bloqueo y las copias de seguridad no cambian, ni sus nombres internos. Sin conexiones nuevas.

---

## 1.6.5 · Cristal y orden

<!-- commit: f476a0d1899faf325af7149230e37019231571fe -->

*3 de diciembre de 2026* · [Cambios respecto a la 1.6](https://github.com/sanctus03/Auren_Finance/compare/v1.6...v1.6.5)

### Interfaz de cristal (glass design)

- **Fondo con luz**: manchas de color muy difusas detrás de todo (verde, azul, morado y ámbar) que se transparentan a través del cristal.
- **Tarjetas de cristal** translúcidas, con canto luminoso, reflejo diagonal y sombra suave, en claro y en oscuro.
- **Barra de pestañas flotante** de cristal esmerilado, con una burbuja que se desliza hasta la pestaña elegida.
- **Cabecera de cristal** con el título grande, que se vuelve esmerilada al desplazar.
- **Botones de gel** (con brillo arriba y hundimiento al pulsar), barras de progreso de gel, campos hundidos en el cristal, calendario de baldosas de cristal y pantalla de bloqueo con teclado de cristal.
- **Hojas que suben desde abajo** de cristal esmerilado, con el fondo desenfocado.

### Animaciones y 3D

- **Dinero total en 3D**: el bloque se inclina siguiendo el dedo (o el ratón) y un brillo recorre el cristal.
- **Entrada en cascada**: al abrir una pantalla, sus tarjetas se levantan una tras otra.
- **Cambio de pestaña** con un deslizamiento corto; las tarjetas pulsables se hunden un poco al tocarlas.
- Nuevo ajuste **Efectos** (*Ajustes → Apariencia*): animaciones «Como el móvil», «Todas» o «Mínimas», y superficies de «Cristal» o «Sólidas» (más contraste y menos trabajo para móviles antiguos). Respeta *Reducir movimiento* del iPhone o Android.

### Reorganización para que sea más fácil de usar

- **Inicio**: dinero total → evolución → **accesos rápidos** (Gasto, Ingreso, Extracto, Más) → tu capacidad del mes → tus cuentas → baldosas **Inversión y mercados** y **Asistente**.
- **Un solo botón «+»** (en Movimientos y Plan, y «Más» en Inicio) con el menú **«¿Qué quieres apuntar?»**: gasto, ingreso, gasto fijo, ingreso mensual, extracto del banco o cuenta. Sustituye a los enlaces sueltos «Ingreso extra» e «Importar extracto».
- **Movimientos**: los totales del periodo arriba, después el calendario y un **buscador** nuevo (por nota, categoría, cuenta o importe) junto a los filtros.
- **Plan**: arriba **«Tu mes fijo»** con lo que queda libre tras los gastos fijos y barras de **cobrados** y **pagados** («faltan N €»).
- **Ajustes**: arriba la **versión** y el **estado de la seguridad** (datos cifrados, con o sin código, Face ID); después **Tu dinero**, **Apariencia**, **Seguridad y privacidad** y **Datos**.
- Textos más cortos y claros, traducidos al inglés; el asistente conoce los sitios nuevos (botón «+», buscador, efectos).

### Fluidez

- Las **pestañas ocultas se congelan de verdad** (en la 1.6 se pedía, pero la versión actual del navegador de pestañas lo ignoraba): al apuntar o importar solo se redibuja la pestaña que ves.
- Las demás pestañas se **preparan en los ratos libres** tras abrir la app, así que el primer toque en cada una es casi instantáneo. Cada pestaña recuerda dónde te habías quedado al desplazar.
- El desenfoque (lo más costoso) solo se usa en lo que flota (barra, cabecera y hojas); las tarjetas no lo necesitan.
- Medido en un móvil lento simulado (procesador 4 veces más lento): cambiar de pestaña pasa de **~520 ms a ~230 ms**, abrir la app de **1,22 s a 1,12 s**, la memoria de **37 MB a 26 MB** y el desplazamiento sigue a **60 fotogramas por segundo**, sin tirones.

### Seguridad

- Sin conexiones nuevas: la política de seguridad de contenido de la web app no cambia.
- El cifrado de los datos, el bloqueo y las copias de seguridad no cambian (ni sus nombres internos, para que nadie pierda sus datos).
- Las preferencias de **Efectos** se guardan aparte y no contienen datos personales. El buscador no guarda historial ni usa el corrector del navegador.

---

## 1.6 · Seguridad y fluidez

<!-- commit: 997fb17722fac9259c33731f5169a590c8500fa9 -->

*2 de diciembre de 2026* · [Cambios respecto a la 1.5](https://github.com/sanctus03/Auren_Finance/compare/v1.5...v1.6)

### Seguridad

- **Datos cifrados** en el móvil (AES-256) con una llave del dispositivo que no se puede exportar.
- **Bloqueo** con código de 6 cifras, contraseña o **Face ID** / huella; bloqueo automático al salir y cortina que tapa los saldos en el selector de apps. Espera creciente tras 5 códigos incorrectos.
- **Copias de seguridad cifradas** con contraseña.
- Protección de la web app: política de seguridad de contenido (CSP) y protección contra ventanas incrustadas.
- Protección del repositorio: CodeQL, Dependabot y regla para la rama principal.
- Diseño de seguridad para futuras cuentas en un servidor (cifrado de extremo a extremo) y **prueba de intrusión** con sus arreglos (incluidas copias de seguridad manipuladas).

### Fluidez, idioma y diseño

- Movimientos que se cargan por tandas y menos trabajo en las pestañas ocultas.
- Idioma **español o inglés**.
- **Gráficos circulares en 3D** con animación al tocar.
- Nueva pantalla de **Inversión y mercados** (IBEX 35, bolsas del mundo, divisas, oro, petróleo y criptomonedas).
- Ajustes con el desplegable **Configuración de cuentas**; categorías propias solo en Movimientos.

### Añadidos posteriores

- La app pasa a llamarse **Auren Finance** y el repositorio, *Auren_Finance* (la web app se muda de dirección).
- **Asistente** de dudas sin internet en Inicio, con tus datos y calculadoras; **Face ID** salta solo al abrir la app.
- El asistente aprende la **renta** (tramos del IRPF, cómo declarar, modelos e impuestos de lo invertido) y calcula el IRPF de tu sueldo.
- Plantilla personalizada: lo que queda sin asignar también en euros.

---

## 1.5 · Ruedas, periodos y diseño renovado

<!-- commit: eb81a6751a00468d6856f9becfd2b118ee815386 -->

*2 de diciembre de 2026* · [Cambios respecto a la 1.4](https://github.com/sanctus03/Auren_Finance/compare/v1.4...v1.5)

- **Ruedas tipo iPhone** para elegir mes, rango de meses y fechas.
- **Resumen y Movimientos de cualquier periodo**: balance, gastos por categoría y apartado de ahorro e inversión en Resumen.
- Movimientos con el **calendario** y el historial debajo.
- **Inicio** con el logo centrado, evolución del dinero total, cuentas en un bloque y barra de capacidad que cambia de color.
- **IBAN completo** al tocarlo.
- **Ajustes por apartados** con plantillas desplegables.
- **Categorías propias** con galería de iconos.
- Logo nuevo y nombre «Auric finance» al guardar la web en la pantalla de inicio.

---

## 1.4 · Calendario, extractos y análisis

<!-- commit: c339686d4796244028ad69e4c5eeaa327145856a -->

*1 de diciembre de 2026* · [Cambios respecto a la 1.3](https://github.com/sanctus03/Auren_Finance/compare/v1.3...v1.4)

- **Calendario de gastos**.
- **Importar extractos del banco en PDF**.
- **Análisis anual**.
- Cuentas con **IBAN** y **36 colores**; frecuencia de abono de los intereses.
- Bloque «Dinero total» más pequeño y **número de versión** en Ajustes.
- Arreglo: en el iPhone (app de la pantalla de inicio) la barra de pestañas ya no queda cortada por las esquinas ni por la barra de inicio.

---

## 1.3 · Modo oscuro, IRPF y gráficos

<!-- commit: c88eb8cf4ea80f0174cb385f7fd76c68617bad42 -->

*1 de diciembre de 2026* · [Cambios respecto a la 1.2](https://github.com/sanctus03/Auren_Finance/compare/v1.2...v1.3)

- **Modo oscuro** (y diseño claro renovado).
- **IRPF** del ahorro en la previsión de las cuentas.
- **Gráficos interactivos**.
- **Reparto por secciones** (gasto, ahorro, inversión y las tuyas).
- Página de **Configuración**.

---

## 1.2 · Web app e Inicio

<!-- commit: a643b2577051fb1588178c3339f6ae2ca5eb2c27 -->

*1 de diciembre de 2026* · [Cambios respecto a la 1.0](https://github.com/sanctus03/Auren_Finance/compare/v1.0...v1.2)

- **Web app** para instalar en el iPhone desde Safari (pantalla completa y sin conexión).
- Página de **Inicio** con el dinero total y una ficha por cuenta.
- **Cuentas remuneradas** con TAE y pantalla de cada cuenta con su **previsión**.
- **Copia de seguridad**: guardar y recuperar todos los datos.

---

## 1.0 – 1.1 · Primera versión

<!-- commit: 63e9a1c690e315987c633effb68158c53b6cc4b5 -->

*1 de diciembre de 2026* · [Código de esta versión](https://github.com/sanctus03/Auren_Finance/tree/v1.0)

Con el nombre «Cuentas Claras» (las versiones 1.0 y 1.1 comparten código):

- **Cuentas** bancarias con su saldo.
- **Movimientos**: gastos e ingresos con categorías.
- **Plan mensual**: sueldo, ingresos mensuales y gastos fijos.
- **Reparto** personalizable de gasto, ahorro e inversión.
- **Capacidad de gasto** del mes y pantalla de resumen.
- Ajustes, datos guardados en el dispositivo y datos de ejemplo.
- App para iPhone, Android y web hecha con Expo y TypeScript, con pruebas automáticas.
