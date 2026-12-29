# Sincronización entre dispositivos · diseño

Este documento es el contrato de la sincronización (desde la 2.0): qué hace cada pieza, qué reglas no se pueden romper y por qué.

## App real y app de prueba

`src/compartido/entorno.ts` reúne todo lo que cambia con `EXPO_PUBLIC_ENTORNO=prueba`: nombres de almacenamiento, cerrojo, caché del service worker y nombre de la app. Las dos comparten dominio y proyecto de Supabase, así que la de prueba no tiene Dropbox y envía a Supabase el correo con `+prueba` antes de la `@` (en pantalla se ve el normal): son cuentas distintas. Sin la variable, los nombres son los de siempre de la app real.

En un dispositivo que ya tenía datos, al actualizar se pide entrar o crear una cuenta (con la opción de guardar antes una copia); la primera vez se hace una copia previa y se sube todo. La versión de datos es la 9 (la 7 añadió `conflictos`; la 8, `posiciones` y los precios; la 9, `transferencias`).

## La idea en una frase

Cada cosa que guardas (una cuenta, un movimiento, un objetivo…) es un **registro** que se cifra en tu dispositivo, se sube a Supabase con un número de versión y baja a los demás dispositivos, que lo descifran y lo juntan con lo suyo.

## Reglas que no se rompen

1. **El servidor nunca recibe datos legibles.** Solo identificadores opacos, versiones y bloques cifrados. Tampoco recibe la contraseña.
2. **Nada se sobrescribe a ciegas.** Una subida solo entra si parte de la última versión del servidor. Si no, se baja, se junta y se vuelve a intentar.
3. **Nada se pierde sin avisar.** Si dos dispositivos cambian lo mismo, la versión descartada queda en un *conflicto* que se ve en todos los dispositivos.
4. **Lo borrado sigue borrado.** Un borrado es un registro más (una «lápida») que no se elimina nunca.
5. **Una lectura fallida nunca parece un borrado.** El motor no arranca hasta que los datos locales se han leído bien, y un borrado masivo se para y se pregunta.
6. **Sin sesión no se ve ni se cambia nada.**

## Qué es un registro

| Tipo | `id` | `datos` |
| --- | --- | --- |
| `cuenta` | id de la cuenta | la cuenta **sin `saldo`** y con `saldoInicial` |
| `movimiento` | id del movimiento | el movimiento |
| `recurrente` | id | el ingreso mensual o gasto fijo |
| `objetivo` | id | el objetivo |
| `posicion` | id | la inversión (fondo, acción…) de una cuenta, con `nombreInforme` (opcional: cómo venía en el PDF importado) |
| `transferencia` | id de la transferencia | la transferencia entre dos cuentas (`importe`, `fecha`, `desdeId`, `hastaId`, `nota`) |
| `categoria` | id | la categoría propia |
| `presupuesto` | `categoriaId` | el límite |
| `ignorada` | la clave descartada | `{ clave }` |
| `ajuste` | `reparto` / `moneda` | `{ secciones, base }` / `{ valor }` |
| `conflicto` | uuid | el conflicto pendiente de resolver |

No se sincronizan (son de cada dispositivo): apariencia, idioma, diseño de Inicio, modo privado, código de bloqueo y los precios de mercado de las inversiones.

`clave = tipo + ':' + id`.

### El saldo

`saldo` se puede cambiar desde dos dispositivos a la vez con dos gastos distintos, así que **no viaja**. Viaja `saldoInicial = saldo − Σ efecto(movimientos de la cuenta) − Σ efecto(transferencias de la cuenta)`, que no cambia al apuntar, editar o borrar movimientos ni transferencias; solo cuando se escribe el saldo a mano o se importa un extracto. Al recibir: `saldo = saldoInicial + Σ efecto` (de las dos cosas). El efecto lo decide solo `cuentas/efectos.ts` (también para el almacén): +importe si es ingreso, −importe si es gasto, 0 si `origen === 'extracto'` o no hay `cuentaId`. Una transferencia resta su importe en `desdeId` y lo suma en `hastaId` (nada si los dos son la misma cuenta). Se suma en céntimos enteros (`Math.round(importe * 100)`).

### Lo que la app crea sola

Dos dispositivos crearían el mismo movimiento con ids distintos. Por eso en esta versión tienen id fijo:

- intereses: `intereses-<cuentaId>-<AAAA-MM>`
- cobro o pago de un fijo: `fijo-<recurrenteId>-<AAAA-MM>`

### Orden

Cada registro lleva `orden` (número), fijado la primera vez que se sube y que ya no cambia. Las listas se reconstruyen ordenando por `orden`, así salen igual en todos los dispositivos.

## Fusión de tres vías

Para cada registro se comparan `base` (lo último que el dispositivo sabe que tenía el servidor), `local` y `remoto`:

- Si solo ha cambiado un lado, vale ese lado.
- Si han cambiado los dos, se mira **campo a campo**: los campos que ha cambiado solo un lado se conservan de cada uno.
- Si los dos han cambiado el **mismo campo** a valores distintos: gana de momento el remoto (es lo que ya ven los demás) y se crea un `conflicto` con las dos versiones.
- **Borrado contra edición**: gana el borrado y se crea un `conflicto` con la versión editada, para poder recuperarla.
- Sin `base` (los dos lo han creado con el mismo id): igual que con base vacía, los campos iguales no molestan y los distintos son conflicto.

Excepciones automáticas, sin preguntar:

| Campo | Regla |
| --- | --- |
| `cuenta.interesesHasta` + `restoIntereses` | juntos, los del lado con `interesesHasta` mayor |
| `cuenta.extractoHasta` | el mayor |
| movimiento con `automatico === 'intereses'`: `importe` + `fecha` | juntos, los del lado con `fecha` mayor (a igualdad, el remoto) |
| `objetivo.hito` | el mayor |
| `objetivo.ahorrado` | se suman las dos aportaciones: `max(0, remoto + (local − base))`; sin base, regla normal |
| `movimiento.tickets` | unión de lo añadido menos lo quitado por cada lado |
| `posicion.valorReferencia` + `fechaReferencia` | juntos, los del lado con `fechaReferencia` mayor (a igualdad, el remoto) |
| `posicion.participaciones` (+ `estimadas`) que en la base no se sabían (`null`) y los dos han fijado | las del servidor |

En una `transferencia`, `desdeId` y `hastaId` se fusionan cada uno por su lado; si el resultado quedara de una cuenta a ella misma, se ponen los dos del servidor y los dos cuentan como conflicto (al recuperar la otra versión pasa igual: se ponen sus dos cuentas).

Después de aplicar **todas** las páginas de una bajada se normaliza: `cuentaId` o `recurrenteId` que ya no existen pasan a `null`, una categoría propia borrada pasa a `otros-gastos` u `otros-ingresos`, una inversión cuya cuenta no existe se quita y el lado de una transferencia cuya cuenta no existe pasa a `null` (sin ninguna cuenta, la transferencia se quita).

## Motor

Estado persistente del motor (cifrado en la bóveda local, secreto `estadoSync`): `usuarioId`, `cursor`, `base`, `enCurso`, `ultimaSync`, `tipos` y, mientras dura una actualización, `recienEntendidos`.

### Tipos nuevos y versiones viejas

Una versión que no conoce un tipo de registro lo baja, no lo aplica, pero **sí lo apunta en `base` y avanza el `cursor`**. Si al actualizar se leyera ese estado tal cual, «está en la base y no en los datos» parecería un borrado hecho aquí y se subirían lápidas a todos los dispositivos.

- El estado apunta en `tipos` los que entendía la versión que lo guardó. Sin apuntar, los de la 2.0 (`TIPOS_DE_LA_20`, que no cambia nunca).
- **Un tipo nuevo solo hay que añadirlo a `TIPOS_CONOCIDOS`** (`registros.ts`).
- Al leer el estado, `ponerAlDia` quita de `base` y de `enCurso` (diario incluido) los tipos que antes no se entendían y, si había alguno en `base`, pone `cursor` a 0: se vuelve a bajar todo y se aplica por el camino normal (lo ya conocido con la misma versión se ignora).
- El estado solo se lee con `leerEstadoMotor` y se guarda con `guardarEstadoMotor` (`controlador.ts`): motor, cabecera, fotos y «Cerrar sesión» ven lo mismo. No leer el secreto `estadoSync` por otro sitio.
- La 2.0, además, al bajar la **edición** de un registro que no aplicaba, cree haberlo borrado y crea un conflicto. Tras volver a bajar, ese dispositivo quita sus propios conflictos de ese tipo cuyo registro sigue vivo.

Los cambios pendientes **no se apuntan**: se calculan comparando los registros actuales con `base`. Así ninguna pantalla tiene que saber que existe la sincronización y no se puede olvidar ningún cambio.

Un ciclo:

1. **Bajar** desde `cursor`, por páginas de 500, hasta el final. Comprobar: el servidor no va por detrás del cursor (si va, error `nube-reiniciada`: no se sube nada), cada registro se descifra y su versión es mayor que la conocida.
2. **Aplicar** en un solo paso: leer el almacén, fusionar, normalizar, escribir el almacén. Sin esperas en medio.
3. **Guardar primero los datos y después** `base` y `cursor`. Al revés, un corte de luz haría parecer borrado lo recién bajado.
4. **Guardar los datos en el dispositivo y calcular pendientes** (nunca se sube algo que el dispositivo aún no tiene escrito). Si no hay, `sincronizado`.
5. **Freno de borrado masivo**: si se van a borrar 10 o más registros que además son el 30 % o más de los vivos en `base`, no se sube nada y se pregunta (`confirmar-borrado`): borrar en todos los dispositivos o recuperar desde la nube.
6. **Subir** en lotes de 200. Antes de enviar se guarda `enCurso`. Aceptados: pasan a `base`. Rechazados: vuelta al paso 1 (máximo 6 vueltas).

### `enCurso`: lo enviado y el diario

`enCurso` guarda dos cosas, las dos para aguantar un corte a medias:

- **Lo enviado sin confirmar** (clave `tipo:id`). Si se corta la conexión después de que el servidor acepte, en la siguiente bajada llega nuestro propio cambio; si coincide con lo que teníamos en curso, se toma como `base` y no como un cambio ajeno.
- **El diario de una bajada**. Antes de escribir en la app lo recién bajado se apunta, por cada registro, qué había aquí (`antes:`), qué hay en el servidor (`fusion:`) y qué se va a escribir (`hecho:`). Si la app se cierra entre guardar los datos y guardar la `base`, al volver se comparan los datos con el diario: lo que llegó a escribirse se da por aplicado y no se fusiona otra vez (por ejemplo, para no sumar dos veces una aportación a un objetivo).

### La subida va por dependencias

Los cambios se suben en este orden: conflictos nuevos (así el aviso nunca llega después del cambio), cuentas y categorías, fijos, el resto (movimientos, transferencias…); después los borrados al revés (primero lo que usa a otros, al final lo usado) y por último los conflictos resueltos. Así, si la subida se corta entre dos lotes, los demás dispositivos no reciben un movimiento que apunte a una cuenta que aún no existe.

Las peticiones no se reintentan dentro de la librería (`db.retry: false`): sin internet se sabe al momento y los reintentos son solo los del planificador.

Cuándo se lanza: al cambiar algo (800 ms de espera), al recibir el aviso en tiempo real, al volver la conexión, al volver a la app y cada 20 s con la app a la vista. Tras un error, espera creciente de 2 s a 60 s. Nunca hay dos ciclos a la vez.

Una sola pestaña del mismo navegador puede tener la app abierta (Web Locks); la otra muestra «Usar aquí».

## Llaves

```
contraseña + correo ──PBKDF2-SHA256 (600.000)──► raíz ─HKDF 'auren-sync-acceso-v1'────► contraseña que ve Supabase
                                                     └HKDF 'auren-sync-envoltura-v1'──► envuelve la LLAVE DE DATOS
código de recuperación (160 bits) ─HKDF──────────────────────────────────────────────► envuelve la LLAVE DE DATOS
LLAVE DE DATOS (AES-256, aleatoria) ─AES-GCM──► registros
                                    └HKDF 'auren-sync-ids-v1' → HMAC-SHA256(clave) ──► id opaco (32 hex)
```

- Sal de PBKDF2: `SHA-256('auren-sync-v1|' + correo en minúsculas y sin espacios)`.
- Datos autenticados de cada registro: `auren-sync-v1|registro|<usuarioId>|<idOpaco>|<version>`. Un bloque no se puede mover a otro usuario, a otro registro ni hacer pasar por otra versión.
- Contenido cifrado: `{ v: 1, tipo, id, orden, dispositivo, datos }`, con `datos: null` si está borrado. Si `v` es mayor que 1: error «actualiza la app».
- La llave de datos y el código de recuperación se crean en el primer inicio de sesión con la cuenta vacía (tabla `llaves`).

## Invitaciones

Solo se puede crear una cuenta con una invitación, y lo impone el servidor (la app no decide nada).

- **Código**: 20 letras de Crockford al azar (100 bits) en grupos de 5. Al escribirlo valen minúsculas, espacios, O por 0 e I o L por 1.
- **Huella**: `SHA-256('auren-invitacion-v1|' + código con guiones)` en hexadecimal. Las tablas propias solo guardan la huella.
- **Enlace**: `<app>#invitacion=CÓDIGO`. El fragmento no viaja a ningún servidor. `direccionEntrada.ts` lo recoge y lo borra de la dirección antes de que arranque Expo Router (si no, el enrutador lo volvería a escribir). Queda solo en memoria: si se recarga antes de crear la cuenta, hay que abrir el enlace otra vez. Con la sesión iniciada se ignora. El mismo archivo recoge igual los enlaces de los correos (`#access_token=…`, `#error_description=…`), para que los tokens no reaparezcan en la dirección.
- **Alta**: la app manda el código en `options.data.invitacion`. El disparador `interno.exigir_invitacion` (después de insertar en `auth.users`) gasta la invitación con un solo `update … where usada_en is null and caduca_en > now()`; si no hay ninguna, lanza un error y se anula el alta entera. Dos altas a la vez con el mismo código: solo entra una. Un correo que ya existe o una contraseña no válida no la gastan.
- **Error**: llega como un 500 «Database error saving new user»; solo en el alta se traduce por «La invitación no vale…».
- **Quién invita**: las cuentas de `invitadores`. Una invitación creada desde la app nunca concede invitar; la que lo concede se crea desde la base de datos (ver `supabase/README.md`).
- El código ya gastado queda en los datos de la cuenta en Supabase Auth (`raw_user_meta_data`); como no sirve otra vez, no se limpia.

## Base de datos

`supabase/migrations`. Tres tablas en `public` para los datos, todas con RLS y la regla `usuario_id = (select auth.uid())`; `anon` no tiene ningún permiso.

- `llaves (usuario_id pk, envoltura_contrasena jsonb, envoltura_recuperacion jsonb, creada_en, actualizada_en)`: leer y crear la propia; solo se puede cambiar `envoltura_contrasena`. La de recuperación no cambia nunca.
- `registros (usuario_id, id, version, seq, cifrado, actualizado_en)`, pk `(usuario_id, id)`, único `(usuario_id, seq)`: leer, crear y actualizar los propios; **nadie puede borrar**.
- `avisos (usuario_id pk, ultimo, actualizado_en)`: una fila por usuario que cambia una vez por subida. Es lo único que escucha Realtime.

Un disparador (`interno.preparar_registro`) pone `seq` (máximo del usuario + 1, con un cerrojo por usuario para que nunca lleguen desordenados), exige `version = anterior + 1` e impide cambiar `usuario_id` o `id`.

`subir_cambios(p_cambios jsonb) → { aceptados: [{id, version, seq}], rechazados: [id], ultimo }`, `security invoker` (manda RLS), máximo 500 por llamada.

Invitaciones:

- `invitadores (usuario_id pk, creado_en)`: cada uno solo lee su fila; nadie inserta, cambia ni borra por la API.
- `invitaciones (codigo_hash pk, creada_por, puede_invitar, creada_en, caduca_en, usada_por, usada_en)`: cada uno lee las que ha creado; un invitador inserta **solo** `codigo_hash`; se borran las propias sin usar; no hay permiso de cambio.

Fotos de tickets: cubo privado `tickets`, un archivo cifrado por foto en `<usuarioId>/<idOpaco>`, con las mismas reglas por carpeta (leer, subir y borrar; no se puede sobrescribir).

## Fotos de tickets

El movimiento solo lleva los ids de sus fotos; la foto viaja aparte (`fotos.ts`).

- **Formato**: `iv (12 bytes) + AES-GCM` con la **llave de datos** del usuario y los datos autenticados `auren-sync-v1|foto|<usuarioId>|<idOpaco>`. `idOpaco` es el HMAC de `foto:<id>`, como en los registros. Al bajar se descifra y se comprueba que es una foto válida antes de guardarla.
- **Las fotos no cambian**: un id es siempre la misma imagen.
- **Cuándo**: después de cada ciclo que acaba en `sincronizado`. Primero se suben las que se usan, están aquí y no constan subidas; después se bajan, de una en una y sin hacer esperar, las que usa un movimiento y faltan. Si una aún no está en la nube se intenta en el ciclo siguiente.
- **Borrar**: solo las fotos que este dispositivo ha visto en uso y ya no están en ningún movimiento ni en un conflicto pendiente, y solo cuando ese cambio está sincronizado. Nunca por «no me suena»: otro dispositivo puede haber subido la foto antes que su movimiento.
- **Conflictos**: la versión descartada guarda sus fotos, así que no se borran hasta resolverlo (ni aquí ni en la nube). Si otro dispositivo ya la había borrado de la nube, el que la tiene la vuelve a subir.
- La lista de subidas y de «por borrar» se guarda cifrada (`fotosSync`) y se borra al cerrar sesión, igual que las fotos del dispositivo.
- Una foto sin subir cuenta como cambio pendiente, también al cerrar sesión.

## Primera vez

Al entrar en un dispositivo que ya tiene datos sin sincronizar:

1. Se guarda una **copia previa** en el propio dispositivo (y se ofrece guardarla en un archivo).
2. Se baja lo que hay en la nube y se compara. Es lo mismo si coincide el id o, si no, el contenido:
   - cuentas: mismo IBAN; si alguna no tiene IBAN, mismo tipo, nombre y banco (sin mayúsculas, acentos ni espacios de más);
   - categorías, recurrentes y objetivos: mismo nombre y tipo (más importe y día en los recurrentes; más meta en los objetivos);
   - movimientos: mismos tipo, fecha, importe, cuenta (ya emparejada) y nota; se emparejan **de uno en uno**, así dos cafés iguales el mismo día siguen siendo dos;
   - transferencias: misma fecha, importe, cuentas de origen y destino (ya emparejadas) y nota, también de una en una;
   - inversiones: misma cuenta (ya emparejada) y mismo ISIN o símbolo; si no, mismo nombre en el informe importado; si ninguna tiene código, mismo nombre.
3. Se enseña el resumen (nuevos aquí, ya estaban, solo en la nube) y se elige **Unir y subir** o **Usar solo lo de la nube**.
4. Lo emparejado adopta el id de la nube; el resto se sube.

## Qué ve el usuario

`Sincronizado` · `Subiendo…` · `N cambios pendientes` (en la cabecera `N pendientes` o `Sin conexión · N`) · `Borrado en pausa` · `Error` con el motivo y **Reintentar** · `N por revisar` (conflictos). El indicador está en la cabecera de todas las pestañas y el detalle en Ajustes → Sincronización.

## Límites conocidos

- Al borrar las dos cuentas de una transferencia, desaparece sin aviso.
- Una versión anterior a la 2.2 no ve las transferencias: sus saldos salen sin ellas. No cambia nada al sincronizar, pero si allí se escribe el saldo a mano o se importa un extracto, al actualizarse la transferencia se sumará encima de ese saldo.
- Al borrar una cuenta se borran sus inversiones. Si otro dispositivo, sin conexión, había añadido una inversión a esa cuenta, se quita sin aviso (un movimiento, en cambio, se queda sin cuenta).
- Si se borra la cuenta en Supabase y se crea otra, los movimientos no se vuelven a enlazar solos con la nueva.
- Si importas el mismo extracto en dos dispositivos a la vez y sin conexión, los movimientos salen duplicados.
- Supabase no ve el contenido, pero sí cuándo sincronizas, cuántos registros y fotos hay y cuánto ocupan.
- El correo y la contraseña no se cambian desde la app; solo la contraseña, con la recuperación.
- La sincronización no funciona en la app nativa (iOS o Android), solo en la web.
- Una copia de seguridad hecha sin conexión no incluye las fotos que aún no se hayan bajado; al recuperarla, esos movimientos se quedan sin su foto, también en los demás dispositivos.
- Borrar una foto justo antes de cerrar sesión o de perder el dispositivo puede dejar el archivo cifrado en la nube, sin uso.

