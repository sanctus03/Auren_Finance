# Supabase · base de datos de la sincronización

## Qué hay

| Archivo | Para qué |
| --- | --- |
| `migrations/20261222170000_sincronizacion.sql` | Tablas `llaves`, `registros` y `avisos` con seguridad por filas, la función `subir_cambios`, los avisos en tiempo real y el cubo privado `tickets`. Se ejecuta una vez (con la CLI o pegándolo en el *SQL Editor*). |
| `migrations/20261222190000_invitaciones.sql` | Tablas `invitadores` e `invitaciones` y el disparador que impide crear una cuenta sin invitación. Se ejecuta una vez, después de la anterior. |
| `pruebas/rls.mjs` | Pruebas de seguridad (dos usuarios y las invitaciones), con peticiones de verdad. |

El diseño completo está en `docs/sincronizacion.md`.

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

Desde la carpeta de la app, con un Supabase local en marcha (`supabase start`), las dos migraciones aplicadas y `psql` instalado:

```bash
SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_CLAVE_PUBLICA=<clave pública local> \
BD_LOCAL=postgresql://postgres:postgres@127.0.0.1:54322/postgres node supabase/pruebas/rls.mjs
```

En local crea usuarios al azar (con invitaciones que crea en `BD_LOCAL`). Contra un proyecto en internet hay que dar además `CORREO_A`, `CLAVE_A`, `CORREO_B` y `CLAVE_B` de **dos usuarios de prueba** (deja datos falsos que no se pueden borrar desde la app; el script se para si un usuario ya tiene otros datos); allí se omiten las comprobaciones de invitaciones que necesitan la base de datos.

Cada línea sale con ✓ o ✗ y, si algo falla, termina con código 1.

## Cosas a saber

- La clave **pública** puede estar en el repositorio; la `service_role` y las contraseñas, nunca.
- Quien escuche el tiempo real sin sesión recibe un «401 Unauthorized» vacío cuando cambia algún aviso: sabe que ha habido actividad, pero no de quién ni qué.
