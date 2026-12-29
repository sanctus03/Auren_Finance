# Copia de seguridad

Tus datos **solo se guardan en este dispositivo** (en la web app, dentro del almacenamiento de Safari). Si cambias de móvil o se borran los datos del navegador, se perderían. Por eso, en **Ajustes → Copia de seguridad** puedes:

- **Guardar copia cifrada**: eliges una contraseña (al menos 8 caracteres) y se crea un archivo `auren-finance-copia-AAAA-MM-DD.json` con todas tus cuentas, movimientos, ingresos y gastos fijos, reparto, moneda, apariencia, idioma y categorías propias, **cifrado** con esa contraseña. Sin ella, el archivo no deja ver ni un IBAN ni un saldo. Desde la 1.6.8 la app **recuerda la contraseña de la última copia** y la próxima vez aparece ya puesta (con un aviso; se puede cambiar). Se guarda **cifrada con la llave de tus datos** en el dispositivo (nunca dentro de la copia), no se puede leer con la app bloqueada y se borra al borrar todos los datos. En el iPhone se abre el menú **Compartir**, desde el que puedes elegir **Guardar en Archivos** (por ejemplo en iCloud Drive) o enviártelo por correo.
- **Recuperar una copia**: eliges un archivo de copia, escribes su contraseña (si está cifrada) y la app **sustituye** tus datos actuales por los de la copia (antes te pide confirmación). Las copias antiguas, sin cifrar, se siguen pudiendo recuperar.

Si olvidas la contraseña de una copia, **nadie puede abrirla** (ni la app ni nadie más): no hay ninguna "llave maestra".

Debajo de estos botones está la **copia automática en Dropbox** (web app): conectas tu Dropbox una vez y la app sube sola una copia cifrada tras cada cambio. Usa el mismo formato y la misma contraseña recordada. Ver [`../copia-nube`](../copia-nube/README.md).

## Archivos

| Archivo | Qué hace |
| --- | --- |
| `copia.ts` | Convierte los datos en el texto del archivo (cifrado o no) y al revés. Al leer, comprueba que el archivo es una copia de esta app, que no está dañado y **limpia cada dato** (ver más abajo). |
| `copia.test.ts` | Pruebas automáticas: lo que se guarda es lo que se recupera, las copias cifradas solo se abren con su contraseña, y los archivos incorrectos o trucados se rechazan o se corrigen. |
| `archivos.web.ts` | Versión para el navegador (web app): menú Compartir o descarga, y selector de archivos. |
| `archivos.ts` | Versión para la app nativa (iOS/Android): comparte la copia con el menú del sistema. Recuperar solo está disponible en la versión web. |
| `TarjetaCopiaSeguridad.tsx` | La tarjeta con los botones que aparece en Ajustes. Incluye la sección de la copia automática en Dropbox y recupera las copias bajadas de allí (primero prueba la contraseña recordada; si no vale, la pide). |

Expo elige automáticamente `archivos.web.ts` en el navegador y `archivos.ts` en iOS y Android.

## Formato del archivo

Desde la versión 1.6 (formato 3) el archivo guarda los datos **cifrados**:

```json
{
  "app": "cuentas-claras",
  "version": 3,
  "fecha": "2026-12-01T18:00:00.000Z",
  "cifrado": {
    "algoritmo": "AES-256-GCM",
    "derivacion": "PBKDF2-SHA256",
    "iteraciones": 600000,
    "sal": "…",
    "iv": "…",
    "datos": "…"
  }
}
```

- La contraseña se convierte en una llave con **PBKDF2-SHA256** y 600.000 vueltas (adivinar contraseñas probando es muy lento) y una **sal** aleatoria distinta en cada copia.
- Los datos se cifran con **AES-256-GCM**, que además detecta cualquier cambio en el archivo: si alguien toca un solo carácter, la copia no se abre.
- Una copia que pide un número de vueltas raro (muy pocas, para que sea fácil de romper, o muchísimas, para colgar la app) se rechaza.

Dentro de `datos`, una vez descifrado, está lo mismo que en las copias antiguas sin cifrar:

```json
{
  "app": "cuentas-claras",
  "version": 3,
  "fecha": "2026-12-01T18:00:00.000Z",
  "datos": { "cuentas": [...], "movimientos": [...], "recurrentes": [...], "reparto": [...], "baseReparto": "ingresos", "moneda": "EUR", "apariencia": "auto", "idioma": "es", "categoriasPropias": [...] }
}
```

Desde la **1.7 (formato 4)** dentro de `datos` van también los **objetivos de ahorro**, los **presupuestos**, las suscripciones ignoradas, el **diseño de Inicio** y si la app se abre en **modo privado**, y junto a `datos` una lista `adjuntos` con las **fotos de los tickets** (`{ "id": "…", "jpeg": "<Base64>" }`). Todo va dentro del bloque cifrado. Para que las copias con fotos no ocupen el doble, el JSON va sin sangrías cuando hay fotos. Una copia puede pesar como mucho 80 MB y llevar como mucho 2.000 fotos. `copiaCompleta.ts` junta los datos y las fotos al guardar y, al recuperar, guarda primero las fotos (cifradas) y después sustituye los datos.

Desde la **2.1 (formato 5)** `datos` lleva también las **posiciones** de las carteras de inversión (los precios de mercado no). Al leerlas, una inversión sin valor o sin fecha, o de una cuenta que no está en la copia, se descarta; un ISIN o un símbolo mal formado se quita. Una versión anterior de la app pide actualizar antes de recuperar una copia de formato 5.

Desde la **2.2 (formato 6)** `datos` lleva también las **transferencias** entre cuentas. Al leerlas, una sin importe mayor que 0 o sin fecha válida se descarta; un lado cuya cuenta no está en la copia queda vacío, y si quedan los dos vacíos o iguales se descarta. Las copias anteriores no traen ninguna.

Las copias de los formatos 1 y 2 (sin cifrar) se siguen pudiendo recuperar.

La marca `"app": "cuentas-claras"` viene del primer nombre de la app y no se cambia: así la app reconoce todas las copias, también las antiguas.

## Copias trucadas

Desde la 1.7, además: objetivos con icono solo de la galería, color `#RRGGBB`, hito 0/25/50/75/100 y meta entre 0 y mil millones; presupuestos sin categorías repetidas y con límite mayor que 0; el comercio de un gasto fijo, solo letras minúsculas y espacios; el diseño de Inicio, limpio (sin poder ocultar el acceso al asistente); y las fotos, solo JPEG de tamaño razonable, sin repetir y usadas por algún movimiento (los ids de foto de un movimiento, como mucho 3 y con caracteres seguros).


Un archivo de copia puede venir de cualquier sitio, así que al leerlo **no se copia tal cual**:

- De cada cuenta, movimiento, gasto fijo y categoría se crea uno nuevo **solo con los datos que la app conoce** y con el tipo correcto. Lo que sobra se descarta (también trucos como `__proto__`).
- Los textos que no son texto (por ejemplo, un nombre que en realidad es una lista) se corrigen, y se recortan a un largo razonable.
- Un movimiento que no es ni gasto ni ingreso, sin importe o con una fecha que no es `AAAA-MM-DD` hace que **toda la copia se rechace**: mejor no recuperar nada que recuperar a medias.
- Los colores raros se sustituyen por el de la marca, los tipos de cuenta desconocidos pasan a «Otra» y los días del mes imposibles, al 1.
- Un archivo de más de 20 millones de caracteres se rechaza sin leerlo.
