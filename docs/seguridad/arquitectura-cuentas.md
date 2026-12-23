# Diseño de seguridad para las futuras cuentas con servidor

> Estado: **diseño previo** (versión 1.6), de cuando todavía no había servidor. Las cuentas existen desde la **2.0**: cómo quedaron de verdad está en [`../sincronizacion.md`](../sincronizacion.md). Este documento se conserva porque explica el porqué de las reglas.

## El objetivo en una frase

**El servidor guardará tus datos, pero no podrá leerlos.** Ni quien lo administre, ni quien lo ataque, ni quien robe una copia de la base de datos verá un solo IBAN, saldo o gasto. Esto se llama **cifrado de extremo a extremo** (E2EE): los datos se cifran en tu móvil y solo se descifran en tus dispositivos.

Así, el peor caso (una filtración completa del servidor) solo expone bloques cifrados sin valor para empresas ni atacantes.

## Lo que ya prepara la versión 1.6

La 1.6 ya funciona como funcionará con servidor, pero guardando en el propio móvil:

| Pieza | En la 1.6 | Con servidor |
| --- | --- | --- |
| Llave de datos (AES-256-GCM, aleatoria) | Cifra todos los datos en el dispositivo. | La misma llave cifra los datos antes de subirlos. |
| Llave envuelta con tu código (PBKDF2 600 000) | Guardada en el móvil. | Se sube envuelta: el servidor no puede abrirla sin tu contraseña. |
| Face ID (llave de acceso + PRF) | Desbloquea la llave en el móvil. | Cada dispositivo tiene su propia envoltura de la llave. |
| Copias cifradas con contraseña | Archivo `.json` cifrado. | La copia de seguridad y la sincronización usan el mismo formato. |
| Identificadores (`crearId`) | UUID aleatorios imposibles de adivinar. | Nadie puede "probar" identificadores parecidos para llegar a datos ajenos. |

## Las llaves

```
Contraseña de la cuenta ──PBKDF2/Argon2id──► llave de la contraseña ──envuelve──► LLAVE DE DATOS
Face ID (PRF) del dispositivo ──HKDF──────► llave del dispositivo ───envuelve──► LLAVE DE DATOS
Código de recuperación (24 palabras) ─────► llave de recuperación ──envuelve──► LLAVE DE DATOS

LLAVE DE DATOS ──AES-256-GCM──► datos cifrados (lo único que guarda el servidor)
```

- **Dos contraseñas distintas en una**: de la contraseña se derivan dos valores separados (con HKDF y etiquetas diferentes): uno para iniciar sesión (lo ve el servidor, que lo guarda con Argon2id) y otro para envolver la llave de datos (no sale nunca del móvil). Así, aunque el servidor vea cómo inicias sesión, no puede abrir tus datos.
- **Código de recuperación**: al crear la cuenta se muestra una lista de palabras para apuntar en papel. Es la única forma de recuperar los datos si olvidas la contraseña. Nadie, tampoco el soporte, puede recuperarlos sin ella: es el precio de que el servidor no pueda leerlos.
- **Dispositivo nuevo**: inicias sesión, el servidor te da la llave envuelta y la abres con tu contraseña en el propio dispositivo.

## Cómo se frenan los ataques que te preocupan

### "Cambiar parámetros para ver datos de otro usuario" (IDOR)

Es el ataque típico de un pentester: cambiar `?usuario=123` por `?usuario=124` y ver si el servidor responde con datos ajenos. Las reglas:

1. **El usuario nunca viaja en la petición.** El servidor sabe quién eres por tu sesión (token firmado), nunca por un parámetro, cabecera o campo del cuerpo que puedas modificar. Rutas del estilo `GET /yo/datos`, no `GET /usuarios/123/datos`.
2. **Autorización en la base de datos**, no solo en el código: cada tabla tiene *Row Level Security* (PostgreSQL) con la regla `propietario = usuario de la sesión`. Aunque un fallo del código olvidara comprobarlo, la base de datos no devolvería filas ajenas.
3. **Identificadores aleatorios** (UUID v4) en lugar de números seguidos: no se pueden adivinar.
4. **Y aunque todo eso fallara**, lo que obtendría es un bloque cifrado con una llave que no tiene.
5. **Pruebas automáticas de autorización**: por cada ruta, una prueba que intenta leer, modificar y borrar datos de otro usuario y debe recibir `404`.

### Robo de la base de datos o filtración interna

- Solo hay bloques cifrados (AES-256-GCM) y llaves envueltas.
- Las contraseñas de inicio de sesión se guardan con **Argon2id** (no se pueden revertir).
- Los metadatos también se minimizan: el servidor no sabe cuántas cuentas tienes, ni sus nombres, ni sus bancos (todo va dentro del bloque cifrado). Solo sabe tu correo, el tamaño del bloque y cuándo se actualizó.

### Manipular los datos sin poder leerlos

- AES-GCM detecta cualquier cambio: un bloque alterado no se descifra.
- Cada bloque cifra también, como "dato adicional autenticado", el usuario y la versión: no se puede copiar el bloque de otra persona ni volver a una versión antigua sin que el móvil lo detecte.
- El servidor exige la versión anterior al guardar (`If-Match`): dos dispositivos no se pisan los cambios.

### Robo de sesión o de contraseña

- **Llaves de acceso (passkeys)** como forma principal de iniciar sesión (resistentes a *phishing*), y contraseña + segundo factor como alternativa.
- Sesiones cortas (15 min) con renovación rotatoria; cerrar sesión en todos los dispositivos desde Ajustes.
- Límite de intentos por cuenta y por IP, y aviso por correo de cada inicio de sesión nuevo.

### Ataques a la web

- CSP estricta (ya activa en la 1.6), cookies `HttpOnly; Secure; SameSite=Strict`, HSTS, cabeceras `X-Content-Type-Options` y `frame-ancestors 'none'`.
- La web y la API en un dominio propio (no en `github.io`, que comparten todas las webs de la cuenta de GitHub).
- Validación estricta de todo lo que entra (tamaños, tipos y formatos) con un esquema; todo lo que no encaja se rechaza.

## Proveedor recomendado

**Supabase** (PostgreSQL con Row Level Security, autenticación con passkeys y servidores en la UE, en Fráncfort) es la opción más sencilla para empezar sin mantener un servidor propio. Como los datos llegan ya cifrados, aunque el proveedor tuviera un problema no vería nada.

Requisitos legales (RGPD) que habrá que cubrir: registro de tratamiento, política de privacidad, borrado real de la cuenta y exportación de los datos.

## Lista de comprobación antes de abrir el registro

- [ ] Ninguna ruta de la API acepta el identificador del usuario como parámetro.
- [ ] Row Level Security activado en **todas** las tablas, con pruebas automáticas.
- [ ] Pruebas de autorización entre dos usuarios para cada ruta.
- [ ] El servidor nunca recibe datos sin cifrar (prueba automática que revisa lo que se envía).
- [ ] Código de recuperación probado de principio a fin.
- [ ] Prueba de intrusión externa antes de abrirlo al público.
- [ ] Copias de seguridad del servidor cifradas y probadas.
