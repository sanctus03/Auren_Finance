# Tickets adjuntos

En el formulario de un gasto o ingreso puedes guardar **hasta 3 fotos del ticket o la factura**. Se guardan **cifradas** en el dispositivo con la misma llave que el resto de tus datos, se copian cifradas a tus otros dispositivos (ver `../sincronizacion/fotos.ts`) y van dentro de la **copia de seguridad cifrada**. Llega en la **1.7** y solo en la **web app** (la app nativa aún no tiene la bóveda cifrada, así que allí no se ofrece).

## Cómo se usa

- Formulario del movimiento → «Ticket o factura» → **Añadir foto** (cámara o galería, lo que ofrezca el móvil).
- Tocar una miniatura la abre **a pantalla completa**; la «x» la quita.
- En la lista de Movimientos, los que tienen foto llevan un icono de ticket.
- **No hay botón de compartir ni de descargar**: la foto no sale de la app sin cifrar.

## Seguridad

- **Se limpia al elegirla** (`imagen.web.ts`): se redibuja en un lienzo a como mucho 1600 px y se guarda como JPEG nuevo. Así se **quitan los datos ocultos** de la foto original (GPS, modelo del móvil, fecha) y pesa poco (se busca ≤ 450 KB; si no, se reduce más). Archivos de más de 30 MB se rechazan antes de abrirlos.
- **Cifrado** (`almacenTickets.ts`): cada foto es una entrada aparte de la bóveda (`ticket:<id>`), cifrada con AES-256-GCM y la **llave de datos**, con su propio contexto (`auric-ticket-v1`), así un bloque de otra cosa no sirve como foto. Sin desbloquear la app, no se puede leer ni guardar ninguna.
- **Solo JPEG** de como mucho 1,5 MB y con un **id seguro** (letras, números y guiones): lo demás se rechaza, también al leer una copia.
- Al **poner o quitar el código**, las fotos se vuelven a cifrar con la llave nueva **a la vez** que los datos (`recifrarTickets`, desde `rotarLlave`).
- Para verlas se descifran **solo en memoria** y se enseñan con una dirección `blob:` que se **libera** al cerrar la miniatura o el visor.
- **Fotos huérfanas** (`sincronizar.ts`): cuando una foto deja de estar en algún movimiento y en algún conflicto pendiente (lo borras, quitas la foto, cargas el ejemplo, recuperas una copia o borras todo), su archivo cifrado se borra. Al abrir la app se borran también las que se quedaron sin movimiento (salvo las recién guardadas en esa sesión).
- En la **copia de seguridad** van como Base64 dentro del JSON que se cifra con la contraseña de la copia (formato 4). Al leer una copia, solo se aceptan fotos JPEG que use algún movimiento, sin repetir y de tamaño razonable.

## Archivos

| Archivo | Qué hace |
| --- | --- |
| `almacenTickets.ts` | Guardar, leer, borrar y volver a cifrar las fotos; leerlas y guardarlas para la copia. |
| `imagen.web.ts` / `imagen.ts` | Elegir y reducir la foto (web) y la versión vacía para la app nativa. |
| `sincronizar.ts` | Borra las fotos que ya no usa ningún movimiento. |
| `useFotoTicket.ts` | Descifra una foto para verla y libera su dirección `blob:` al terminar. |
| `TarjetaTickets.tsx` | La tarjeta del formulario (miniaturas, añadir y quitar). |
| `VisorTicket.tsx` | La foto a pantalla completa. |
| `tickets.test.ts` | Pruebas: cifrado, bloqueo, cambio de código, rechazo de lo que no es una foto y limpieza. |
