# Seguridad · cifrado, código y Face ID

Funcionalidad nueva de la versión 1.6. Protege tus datos **dentro del móvil**: todo lo que guarda la app (cuentas, IBAN, saldos, movimientos…) va cifrado, y puedes poner un código para abrirla. Se configura en **Ajustes → Seguridad**.

> Disponible en la web app (la que se instala desde Safari). En la app nativa de iOS y Android, el cifrado y el bloqueo llegarán cuando se publique en las tiendas (necesitan el llavero del sistema); mientras, los datos siguen en el almacenamiento privado de la app.

## Cómo funciona (sin tecnicismos)

1. Tus datos se cierran con una **llave de datos** aleatoria (AES-256-GCM, el mismo cifrado que usan los bancos).
2. Esa llave nunca se guarda tal cual: se guarda **dentro de otra caja** que solo se abre con:
   - **tu código** (PIN de 6 cifras o contraseña), convertido en llave con PBKDF2-SHA256 de 600.000 vueltas, o
   - **Face ID / huella**, con una llave de acceso del móvil y su extensión PRF (iOS 18 o superior), o
   - si no has puesto código, una **llave del propio dispositivo** que el navegador guarda y que no se puede copiar.
3. Sin la llave de datos, lo guardado es solo ruido. Y si alguien cambia un solo byte, el descifrado falla en lugar de dar datos falsos.

Ni el código ni tu cara se guardan en ningún sitio. Si olvidas el código, **nadie** puede abrir los datos (tampoco la app): la única salida es borrarlos en este dispositivo y recuperar una copia de seguridad.

## Qué hace la app

- **Al abrir**: con código, pide el PIN o la contraseña. Si Face ID está activado, **se pide solo** nada más abrir la app (y cada vez que vuelves a ella bloqueada), sin tener que tocar el botón; si lo cancelas, el botón queda para reintentarlo. Sin código, abre directamente.
- **Tras 5 códigos incorrectos** hay que esperar: 30 s, 1 min, 5 min y luego 15 min por intento.
- **Bloqueo automático** al salir: al momento o si has estado fuera más de 1, 5 o 15 minutos.
- **Cortina de privacidad**: al pasar a segundo plano tapa la app con el logo, para que el selector de apps no enseñe tus saldos.
- **Con la app bloqueada**, lo que hay detrás se oculta del todo: tampoco lo pueden leer los lectores de pantalla.
- **Primera vez con la 1.6**: los datos sin cifrar de la 1.5 se cifran, se comprueba que se leen bien y solo entonces se borra la copia sin cifrar.
- **Guardado agrupado**: no cifra a cada toque; espera 0,4 s y guarda solo lo último (más fluido). Al salir de la app se guarda al momento.

## Archivos

| Archivo | Qué hace |
| --- | --- |
| `cifrado.ts` | Las piezas criptográficas (Web Crypto, sin librerías externas): cifrar, descifrar, derivar llaves del código, envolver llaves. También rechaza códigos y contraseñas demasiado fáciles. |
| `boveda.ts` | Guarda en memoria la llave de datos mientras la app está abierta y la olvida al bloquear. Pone en cola los guardados para que nunca se pisen. También guarda, cifrada con esa llave, la contraseña de la última copia de seguridad (`recordarContrasenaCopia`, `leerContrasenaCopia`, `olvidarContrasenaCopia`); al poner o quitar el código se vuelve a cifrar con la llave nueva. |
| `seguridad.ts` | Estado del bloqueo (`useSeguridad`) y sus acciones: poner, cambiar o quitar el código, desbloquear, Face ID, esperas tras fallos. |
| `almacenamientoCifrado.ts` | El "cajón" del almacén de datos: lee y guarda cifrado, pasa los datos antiguos al cifrado y agrupa los guardados. |
| `almacenamiento.web.ts` / `almacenamiento.ts` | Qué almacenamiento usa el almacén: cifrado en la web; AsyncStorage en la app nativa. |
| `baseDatosLocal.web.ts` / `baseDatosLocal.ts` | IndexedDB en la web (puede guardar llaves que no se pueden copiar); en memoria para las pruebas. |
| `biometria.web.ts` / `biometria.ts` | Face ID o huella con llaves de acceso y PRF (web); aún no disponible en la app nativa. |
| `plataforma.web.ts` / `plataforma.ts` | Qué hay disponible en cada plataforma. |
| `preferencias.web.ts` / `preferencias.ts` | Copia aparte del modo claro u oscuro y del idioma, para dibujar la pantalla de bloqueo antes de poder descifrar. No son datos sensibles. |
| `useBloqueoAutomatico.ts` | Vigila cuándo sales de la app para bloquearla y poner la cortina. |
| `PantallaBloqueo.tsx` | La pantalla de bloqueo (PIN, contraseña o Face ID, esperas y "¿Has olvidado el código?"). |
| `TecladoPin.tsx` | Teclado redondo y seis puntos, como el del iPhone. |
| `VentanaCodigo.tsx` | Ventana para crear o comprobar el código desde Ajustes. |
| `VentanaContrasena.tsx` | Ventana para la contraseña de las copias de seguridad cifradas. |
| `TarjetaSeguridad.tsx` | La tarjeta de Ajustes. |
| `Cortinas.tsx` | Cortina de privacidad y pantalla de error si los datos no se pueden leer. |
| `seguridad.test.ts` | Pruebas automáticas del cifrado, la bóveda, el almacenamiento y el bloqueo. |

Más detalles, la prueba de intrusión y el diseño para las futuras cuentas en servidor: [`docs/seguridad`](../../../docs/seguridad/README.md).

## Aspecto (desde la 1.7.6)

La pantalla de bloqueo es tranquila, como la de un iPhone: fondo con el aura, logo, puntos del código como círculos sencillos (rellenos con el color del texto) y teclas redondas de 76 px con el relleno suave `relleno`, cifras grandes y el efecto de pulsar compartido. Los campos de contraseña usan el relleno gris del sistema, sin bordes ni sombras hundidas.
