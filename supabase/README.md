# Supabase · base de datos de la sincronización

## Qué hay

| Archivo | Para qué |
| --- | --- |
| `migrations/20261222170000_sincronizacion.sql` | Tablas `llaves`, `registros` y `avisos` con seguridad por filas, la función `subir_cambios`, los avisos en tiempo real y el cubo privado `tickets`. Se ejecuta una vez (con la CLI o pegándolo en el *SQL Editor*). |
| `migrations/20261222190000_invitaciones.sql` | Tablas `invitadores` e `invitaciones` y el disparador que impide crear una cuenta sin invitación. Se ejecuta una vez, después de la anterior. |
| `migrations/20261229100000_limites.sql` | Tope de espacio por usuario: tabla `interno.uso`, el disparador que lleva la cuenta de los registros y la regla de subida de fotos. Se ejecuta una vez, después de las dos anteriores. |
| `pruebas/rls.mjs` | Pruebas de seguridad (dos usuarios, los topes de espacio y las invitaciones), con peticiones de verdad. |

El diseño completo está en `docs/sincronizacion.md`.

## Límites de espacio

| Qué | Tope por usuario | Al pasarse |
| --- | --- | --- |
| Registros cifrados | 60 000 000 de caracteres | Lo que haga crecer el uso se rechaza (413, `PT413`). Lo que no, entra. La app dice que la nube está llena y conserva los datos en el dispositivo. |
| Fotos de tickets | 250 000 000 bytes y 3000 fotos | No se admiten más (403). Quedan pendientes en el dispositivo. |

El tope de registros se comprueba fila a fila: un lote que mezcle altas y borrados se rechaza entero si una alta se pasa. El de fotos mira lo ya subido, así que varias subidas a la vez pueden excederlo un poco.

## Invitaciones

Solo se puede crear una cuenta con una invitación de un solo uso que caduca a los 7 días. Lo impone la base de datos, así que no hay que tocar nada en el panel:

- *Allow new users to sign up* **puede quedarse activado**: un alta sin invitación se anula entera.
- *Confirm email* **puede quedarse desactivado**: la invitación ya dice quién puede entrar. (Si se activa, la invitación se gasta al registrarse, aunque el correo no se llegue a confirmar.)
- Desde el panel (*Add user* o *Invite user*) tampoco se pueden crear cuentas: usa una invitación.

### La primera invitación

Se crea una vez, en el *SQL Editor*. Cambia `<dirección de la app>` por la tuya; el resultado es un enlace que sirve una vez y cuya cuenta **podrá invitar** a otras desde Ajustes:

```sql
with codigo as ( -- Código de 20 letras al azar, en grupos de 5.
  select regexp_replace(string_agg(substr('0123456789ABCDEFGHJKMNPQRSTVWXYZ', 1 + get_byte(uuid_send(gen_random_uuid()), 0) % 32, 1), ''), '(.{5})(?=.)', '\1-', 'g') as c -- Alfabeto sin I, L, O ni U.
  from generate_series(1, 20) -- 20 letras.
), guardada as ( -- En la base solo se guarda la huella.
  insert into public.invitaciones (codigo_hash, puede_invitar) -- Con permiso para invitar.
  select encode(sha256(convert_to('auren-invitacion-v1|' || c, 'UTF8')), 'hex'), true from codigo -- La misma cuenta que hace la app.
)
select '<dirección de la app>/#invitacion=' || c as enlace from codigo; -- Cópialo ya: el código no se puede volver a ver.
```

### Si tu cuenta ya existía

Las cuentas anteriores siguen funcionando igual. Para que una pueda invitar:

```sql
insert into public.invitadores (usuario_id) -- Apunta quién puede invitar.
select id from auth.users where email = 'tu@correo' -- Tu correo.
on conflict do nothing; -- Si ya estaba, nada.
```

Después hay que volver a la pestaña de Ajustes (o recargar la app) con conexión.

## Cómo se prueba

Desde la carpeta de la app, con un Supabase local en marcha (`supabase start`), las tres migraciones aplicadas y `psql` instalado:

```bash
SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_CLAVE_PUBLICA=<clave pública local> \
BD_LOCAL=postgresql://postgres:postgres@127.0.0.1:54322/postgres node supabase/pruebas/rls.mjs
```

En local crea usuarios al azar (con invitaciones que crea en `BD_LOCAL`). Contra un proyecto en internet hay que dar además `CORREO_A`, `CLAVE_A`, `CORREO_B` y `CLAVE_B` de **dos usuarios de prueba** (deja datos falsos que no se pueden borrar desde la app; el script se para si un usuario ya tiene otros datos); allí se omiten las comprobaciones de invitaciones que necesitan la base de datos.

Cada línea sale con ✓ o ✗ y, si algo falla, termina con código 1.

## Cosas a saber

- La clave **pública** puede estar en el repositorio; la `service_role` y las contraseñas, nunca.
- Quien escuche el tiempo real sin sesión recibe un «401 Unauthorized» vacío cuando cambia algún aviso: sabe que ha habido actividad, pero no de quién ni qué.

## Función «precios»

Da a la app el precio de mercado de los fondos, ETF, acciones y criptomonedas de las carteras. Está en `functions/precios/`:

| Archivo | Para qué |
| --- | --- |
| `index.ts` | Solo la entrada (`Deno.serve`). |
| `contrato.ts` | Lo que comparte con la app: cómo son un ISIN y un símbolo, monedas, tipos y máximo de valores por petición. La app lo lee a través de `src/features/cartera/precios/contrato.ts`; al cambiarlo hay que volver a desplegar la función. |
| `atender.ts` | CORS, comprobación de la sesión y de la petición, y reparto por acción. |
| `fuentes.ts` | Lectura de las páginas, cambio de moneda, límites y caché. |

### Qué hace

`POST /functions/v1/precios` con uno de estos cuerpos:

- `{"accion":"precios","moneda":"EUR","valores":[{"clave":"…","tipo":"fondo"}]}` (de 1 a 60 valores): precio de cada uno, ya convertido a la moneda pedida, y la lista de los que han fallado.
- `{"accion":"buscar","texto":"…"}` (de 2 a 80 caracteres): hasta 10 valores que coinciden.
- `{"accion":"estado"}`: prueba las fuentes con valores fijos.

`precios` y `buscar` exigen la sesión de un usuario y, entre las dos, admiten 30 peticiones por minuto de cada uno (después, 429 `{"error":"demasiadas"}`; la cuenta va en la memoria de cada instancia de la función). `estado` no, y se recalcula como mucho cada 10 minutos.

### De dónde salen los precios

De páginas públicas y gratuitas: **quefondos** (valor liquidativo de los fondos con ISIN), **Yahoo Finance** (el resto, la búsqueda y el respaldo de los fondos), **Finect** (último respaldo de los fondos) y el **Banco Central Europeo** (cambio de moneda).

Un fondo con ISIN se busca en este orden: quefondos → Yahoo → Finect. Se para en la primera que dé un precio de 10 días o menos; si todos son más viejos, vale el más reciente. La ficha de Finect (`https://www.finect.com/fondos-inversion/<ISIN>`, que redirige a la dirección con el nombre) enseña 2 decimales; el valor completo se lee de sus datos incrustados (JSON-LD) solo si al redondear coincide con el que se ve. No da la variación del día.

 **No son APIs oficiales** (salvo el fichero del BCE): pueden cambiar o fallar sin avisar. Entonces la app conserva el último valor que tenía.

El BCE no publica el peso colombiano (COP), el argentino (ARS), el chileno (CLP) ni el sol (PEN): con una de esas monedas solo hay precio para lo que ya cotice en ella.

### Qué se envía

Solo los ISIN o símbolos, su tipo y la moneda (o el texto que se busca). Nunca importes, participaciones ni nombres de cuentas. A las páginas de origen solo les llega el valor consultado, desde el servidor y sin datos del usuario. La función no apunta en sus registros qué pide nadie: solo «fuente X falló con código N».

### Cómo se despliega

Con la CLI de Supabase, desde la raíz del repositorio:

```bash
supabase functions deploy precios --project-ref <referencia del proyecto>
```

Se despliega con la verificación de JWT activada (lo normal), y además la función comprueba ella misma la sesión en `precios` y `buscar`. `SUPABASE_URL` y `SUPABASE_ANON_KEY` las pone Supabase: no hay que configurar secretos.

Sin la CLI (con el conector de Supabase o el editor del panel) se sube un solo archivo, `index.js`, agrupado y sin comentarios. Se genera así, desde la raíz del repositorio:

```bash
# Junta los archivos en uno.
npx esbuild supabase/functions/precios/index.ts --bundle --format=esm --target=esnext --charset=utf8 --legal-comments=none --minify-syntax --outfile=/tmp/precios/agrupado.js
# Quita los comentarios que quedan.
npx tsc /tmp/precios/agrupado.js --allowJs --removeComments --target esnext --module esnext --skipLibCheck --ignoreConfig --outDir /tmp/precios/listo
```

El archivo a subir es `/tmp/precios/listo/agrupado.js`, con el nombre `index.js` (es también el punto de entrada).

### Cómo se comprueba

```bash
curl -s -X POST https://<referencia del proyecto>.supabase.co/functions/v1/precios \
  -H 'apikey: <clave pública>' -H 'Content-Type: application/json' -d '{"accion":"estado"}'
```

Las pruebas `fondo <ISIN>` recorren la cadena entera con dos clases que no están en quefondos y dicen qué fuente ha respondido; `finect <ISIN>` vigila el último respaldo, que casi nunca se usa.

Cada fuente sale con `bien`, el tiempo que ha tardado y un `detalle`: el precio y su fecha, o el motivo del fallo (por ejemplo `HTTP 429`, demasiadas peticiones, o `no se reconoce la página`, ha cambiado su formato).

Las pruebas automáticas, con respuestas de ejemplo y sin salir a internet: `npx jest src/features/cartera/precios`.
