-- =============================================================================
-- SINCRONIZACIÓN ENTRE DISPOSITIVOS · BASE DE DATOS
-- -----------------------------------------------------------------------------
-- Crea todo lo que la app necesita en Supabase (ver docs/sincronizacion.md):
--   - Tres tablas: llaves, registros y avisos. El contenido llega ya CIFRADO.
--   - Seguridad por filas (RLS): cada usuario solo ve y cambia lo suyo.
--   - Permisos mínimos: sin sesión (anon) no se puede hacer nada y NADIE borra.
--   - Un disparador que numera los cambios y obliga a subir de versión en versión.
--   - La función subir_cambios, que sube un lote de cambios de una sola vez.
--   - Los avisos en tiempo real y el cubo privado para las fotos de tickets.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Esquema interno (no se publica en la API: desde internet no se puede llamar)
-- -----------------------------------------------------------------------------
create schema if not exists interno; -- Aquí van las funciones que solo usa la propia base de datos.
revoke all on schema interno from public, anon, authenticated; -- Nadie de fuera puede usar el esquema.

-- -----------------------------------------------------------------------------
-- Tabla de llaves: la llave de datos de cada usuario, envuelta (cifrada)
-- -----------------------------------------------------------------------------
create table public.llaves ( -- Una fila por usuario.
  usuario_id uuid primary key default auth.uid() references auth.users (id) on delete cascade, -- Dueño (quien ha iniciado sesión).
  envoltura_contrasena jsonb not null, -- Llave de datos cifrada con la contraseña.
  envoltura_recuperacion jsonb not null, -- Llave de datos cifrada con el código de recuperación.
  creada_en timestamptz not null default now(), -- Cuándo se creó.
  actualizada_en timestamptz not null default now(), -- Último cambio.
  constraint llaves_contrasena_valida check (jsonb_typeof(envoltura_contrasena) = 'object' and octet_length(envoltura_contrasena::text) < 4000), -- Objeto pequeño.
  constraint llaves_recuperacion_valida check (jsonb_typeof(envoltura_recuperacion) = 'object' and octet_length(envoltura_recuperacion::text) < 4000) -- Objeto pequeño.
); -- Fin de la tabla llaves.

-- -----------------------------------------------------------------------------
-- Tabla de registros: cada cosa guardada, cifrada
-- -----------------------------------------------------------------------------
create table public.registros ( -- Una fila por registro y usuario.
  usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade, -- Dueño.
  id text not null, -- Identificador opaco (no dice qué es).
  version bigint not null, -- Versión del registro (1, 2, 3...).
  seq bigint not null, -- Número de cambio del usuario (lo pone el disparador).
  cifrado text not null, -- Contenido cifrado.
  actualizado_en timestamptz not null default now(), -- Cuándo cambió (lo pone el disparador).
  primary key (usuario_id, id), -- Cada usuario tiene sus propios identificadores.
  unique (usuario_id, seq), -- Dos cambios de un usuario nunca comparten número.
  constraint registros_id_valido check (id ~ '^[0-9a-f]{32}$'), -- 32 cifras hexadecimales.
  constraint registros_version_valida check (version > 0), -- Empieza en 1.
  constraint registros_cifrado_valido check (length(cifrado) between 1 and 200000) -- Ni vacío ni enorme.
); -- Fin de la tabla registros.

-- -----------------------------------------------------------------------------
-- Tabla de avisos: una fila por usuario que cambia en cada subida
-- -----------------------------------------------------------------------------
create table public.avisos ( -- Es lo único que escucha el tiempo real.
  usuario_id uuid primary key default auth.uid() references auth.users (id) on delete cascade, -- Dueño.
  ultimo bigint not null, -- Último número de cambio.
  actualizado_en timestamptz not null default now() -- Cuándo fue.
); -- Fin de la tabla avisos.

-- -----------------------------------------------------------------------------
-- Permisos: primero se quita TODO y luego se da lo mínimo
-- (Supabase da por defecto todos los permisos a anon y authenticated)
-- -----------------------------------------------------------------------------
revoke all on table public.llaves, public.registros, public.avisos from public, anon, authenticated; -- Fuera todo.

grant select on table public.llaves to authenticated; -- Leer las llaves propias.
grant insert (envoltura_contrasena, envoltura_recuperacion) on table public.llaves to authenticated; -- Crearlas (el dueño se pone solo).
grant update (envoltura_contrasena) on table public.llaves to authenticated; -- Cambiar solo la de la contraseña: la de recuperación no cambia nunca.

grant select on table public.registros to authenticated; -- Leer los registros propios.
grant insert (id, version, cifrado) on table public.registros to authenticated; -- Crear (sin elegir dueño ni número).
grant update (version, cifrado) on table public.registros to authenticated; -- Cambiar solo contenido y versión.

grant select on table public.avisos to authenticated; -- Leer el aviso propio.
grant insert (ultimo) on table public.avisos to authenticated; -- Crear el aviso.
grant update (ultimo, actualizado_en) on table public.avisos to authenticated; -- Actualizar el aviso.

-- -----------------------------------------------------------------------------
-- Seguridad por filas (RLS): cada usuario, solo sus filas
-- -----------------------------------------------------------------------------
alter table public.llaves enable row level security; -- Activada en llaves.
alter table public.registros enable row level security; -- Activada en registros.
alter table public.avisos enable row level security; -- Activada en avisos.

create policy llaves_leer on public.llaves for select to authenticated using ((select auth.uid()) = usuario_id); -- Leer lo propio.
create policy llaves_crear on public.llaves for insert to authenticated with check ((select auth.uid()) = usuario_id); -- Crear a su nombre.
create policy llaves_cambiar on public.llaves for update to authenticated using ((select auth.uid()) = usuario_id) with check ((select auth.uid()) = usuario_id); -- Cambiar lo propio.

create policy registros_leer on public.registros for select to authenticated using ((select auth.uid()) = usuario_id); -- Leer lo propio.
create policy registros_crear on public.registros for insert to authenticated with check ((select auth.uid()) = usuario_id); -- Crear a su nombre.
create policy registros_cambiar on public.registros for update to authenticated using ((select auth.uid()) = usuario_id) with check ((select auth.uid()) = usuario_id); -- Cambiar lo propio.

create policy avisos_leer on public.avisos for select to authenticated using ((select auth.uid()) = usuario_id); -- Leer lo propio.
create policy avisos_crear on public.avisos for insert to authenticated with check ((select auth.uid()) = usuario_id); -- Crear a su nombre.
create policy avisos_cambiar on public.avisos for update to authenticated using ((select auth.uid()) = usuario_id) with check ((select auth.uid()) = usuario_id); -- Cambiar lo propio.

-- -----------------------------------------------------------------------------
-- Disparadores
-- -----------------------------------------------------------------------------
-- Antes de guardar un registro: numera el cambio y comprueba la versión. Se ejecuta con los
-- permisos de quien escribe (no necesita más: solo consulta sus propias filas).
create or replace function interno.preparar_registro() returns trigger -- Función del disparador.
language plpgsql -- Lenguaje de procedimientos.
security invoker -- Con los permisos de quien escribe (manda RLS).
set search_path = '' -- Sin rutas implícitas: nadie puede colar objetos con el mismo nombre.
as $$ -- Empieza el cuerpo.
begin -- Inicio.
  if tg_op = 'UPDATE' and (new.usuario_id is distinct from old.usuario_id or new.id is distinct from old.id) then -- ¿Cambian dueño o identificador?
    raise exception 'No se puede cambiar el dueño ni el identificador de un registro' using errcode = '23514'; -- Prohibido.
  end if; -- Fin de la comprobación.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('auren-sync:' || new.usuario_id::text, 0)); -- Cerrojo por usuario hasta el final de la transacción.
  if tg_op = 'INSERT' and new.version is distinct from 1 then -- Un registro nuevo...
    raise exception 'Un registro nuevo empieza en la versión 1' using errcode = '23514'; -- ...empieza en 1.
  end if; -- Fin de la comprobación.
  if tg_op = 'UPDATE' and new.version is distinct from old.version + 1 then -- Un cambio...
    raise exception 'La versión tiene que ser la anterior más uno' using errcode = '23514'; -- ...sube de uno en uno.
  end if; -- Fin de la comprobación.
  select coalesce(max(r.seq), 0) + 1 into new.seq from public.registros as r where r.usuario_id = new.usuario_id; -- Siguiente número del usuario.
  new.actualizado_en := pg_catalog.now(); -- Hora del cambio.
  return new; -- Fila lista para guardar.
end; -- Fin.
$$; -- Termina el cuerpo.

create trigger preparar_registro before insert or update on public.registros -- Antes de crear o cambiar un registro...
for each row execute function interno.preparar_registro(); -- ...se ejecuta la función, fila a fila.

-- Antes de cambiar las llaves: apunta la hora.
create or replace function interno.marcar_llaves() returns trigger -- Función del disparador.
language plpgsql -- Lenguaje de procedimientos.
security invoker -- Permisos de quien escribe.
set search_path = '' -- Sin rutas implícitas.
as $$ -- Empieza el cuerpo.
begin -- Inicio.
  new.actualizada_en := pg_catalog.now(); -- Hora del cambio.
  return new; -- Fila lista.
end; -- Fin.
$$; -- Termina el cuerpo.

create trigger marcar_llaves before update on public.llaves -- Antes de cambiar las llaves...
for each row execute function interno.marcar_llaves(); -- ...se apunta la hora.

revoke all on function interno.preparar_registro(), interno.marcar_llaves() from public, anon, authenticated; -- Nadie las llama a mano.

-- -----------------------------------------------------------------------------
-- Subir un lote de cambios
-- Recibe [{ id, version, cifrado }, ...] y devuelve
-- { aceptados: [{ id, version, seq }], rechazados: [id], ultimo }.
-- Un cambio solo entra si parte de la última versión del servidor.
-- -----------------------------------------------------------------------------
create or replace function public.subir_cambios(p_cambios jsonb) returns jsonb -- Función que llama la app.
language plpgsql -- Lenguaje de procedimientos.
security invoker -- Con los permisos del usuario: manda RLS.
set search_path = '' -- Sin rutas implícitas.
as $$ -- Empieza el cuerpo.
declare -- Variables.
  v_usuario uuid := auth.uid(); -- Quién llama.
  v_cambio jsonb; -- Cambio que se está tratando.
  v_id text; -- Su identificador.
  v_version bigint; -- Su versión nueva.
  v_seq bigint; -- Número asignado (vacío si no ha entrado).
  v_aceptados jsonb := '[]'::jsonb; -- Los que entran.
  v_rechazados jsonb := '[]'::jsonb; -- Los que no.
  v_ultimo bigint; -- Último número del usuario.
begin -- Inicio.
  if v_usuario is null then -- Sin sesión...
    raise exception 'Hay que iniciar sesión' using errcode = '42501'; -- ...no se hace nada.
  end if; -- Fin de la comprobación.
  if p_cambios is null or pg_catalog.jsonb_typeof(p_cambios) <> 'array' then -- Tiene que ser una lista.
    raise exception 'Los cambios tienen que ser una lista' using errcode = '22023'; -- Error.
  end if; -- Fin de la comprobación.
  if pg_catalog.jsonb_array_length(p_cambios) not between 1 and 500 then -- Entre 1 y 500 cambios.
    raise exception 'Se admiten de 1 a 500 cambios por llamada' using errcode = '22023'; -- Error.
  end if; -- Fin de la comprobación.

  for v_cambio in select e.value from pg_catalog.jsonb_array_elements(p_cambios) as e loop -- Primero se revisan TODOS.
    if pg_catalog.jsonb_typeof(v_cambio) <> 'object' then -- Cada uno es un objeto.
      raise exception 'Cambio mal formado' using errcode = '22023'; -- Error: no se aplica nada.
    end if; -- Fin de la comprobación.
    if (v_cambio - array['id', 'version', 'cifrado']) <> '{}'::jsonb -- Sin campos de más...
      or pg_catalog.jsonb_typeof(v_cambio -> 'id') is distinct from 'string' -- ...con identificador de texto...
      or pg_catalog.jsonb_typeof(v_cambio -> 'version') is distinct from 'number' -- ...versión numérica...
      or pg_catalog.jsonb_typeof(v_cambio -> 'cifrado') is distinct from 'string' -- ...y contenido de texto.
      or (v_cambio ->> 'id') !~ '^[0-9a-f]{32}$' -- Identificador válido.
      or (v_cambio ->> 'version') !~ '^[1-9][0-9]{0,14}$' -- Versión entera y positiva.
      or pg_catalog.length(v_cambio ->> 'cifrado') not between 1 and 200000 then -- Tamaño permitido.
      raise exception 'Cambio mal formado' using errcode = '22023'; -- Error: no se aplica nada.
    end if; -- Fin de la comprobación.
  end loop; -- Fin de la revisión.

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('auren-sync:' || v_usuario::text, 0)); -- Una subida por usuario a la vez (mismo cerrojo que el disparador).

  for v_cambio in select e.value from pg_catalog.jsonb_array_elements(p_cambios) with ordinality as e order by e.ordinality loop -- En el orden recibido.
    v_id := v_cambio ->> 'id'; -- Identificador.
    v_version := (v_cambio ->> 'version')::bigint; -- Versión nueva.
    v_seq := null; -- Todavía no ha entrado.
    if v_version = 1 then -- Registro nuevo.
      insert into public.registros (id, version, cifrado) -- Se crea (el dueño y el número se ponen solos).
      values (v_id, v_version, v_cambio ->> 'cifrado') -- Valores.
      on conflict (usuario_id, id) do nothing -- Si ya existía, no entra.
      returning seq into v_seq; -- Número asignado.
    else -- Cambio de un registro existente.
      update public.registros as r set version = v_version, cifrado = v_cambio ->> 'cifrado' -- Nuevo contenido...
      where r.usuario_id = v_usuario and r.id = v_id and r.version = v_version - 1 -- ...solo si parte de la última versión.
      returning r.seq into v_seq; -- Número asignado.
    end if; -- Fin de crear o cambiar.
    if v_seq is null then -- No ha entrado.
      v_rechazados := v_rechazados || pg_catalog.to_jsonb(v_id); -- A la lista de rechazados.
    else -- Ha entrado.
      v_aceptados := v_aceptados || pg_catalog.jsonb_build_object('id', v_id, 'version', v_version, 'seq', v_seq); -- A la lista de aceptados.
    end if; -- Fin del reparto.
  end loop; -- Fin de los cambios.

  select coalesce(max(r.seq), 0) into v_ultimo from public.registros as r where r.usuario_id = v_usuario; -- Último número.
  if pg_catalog.jsonb_array_length(v_aceptados) > 0 then -- Si ha entrado algo...
    insert into public.avisos (ultimo) values (v_ultimo) -- ...se avisa a los demás dispositivos (una sola fila)...
    on conflict (usuario_id) do update set ultimo = excluded.ultimo, actualizado_en = pg_catalog.now(); -- ...actualizándola si ya existe.
  end if; -- Fin del aviso.

  return pg_catalog.jsonb_build_object('aceptados', v_aceptados, 'rechazados', v_rechazados, 'ultimo', v_ultimo); -- Respuesta.
end; -- Fin.
$$; -- Termina el cuerpo.

revoke all on function public.subir_cambios(jsonb) from public, anon, authenticated; -- Fuera los permisos por defecto.
grant execute on function public.subir_cambios(jsonb) to authenticated; -- Solo con sesión.

-- -----------------------------------------------------------------------------
-- Tiempo real: solo se publica la tabla de avisos
-- -----------------------------------------------------------------------------
do $$ -- Bloque suelto.
begin -- Inicio.
  if not exists (select 1 from pg_catalog.pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'avisos') then -- Si aún no está...
    alter publication supabase_realtime add table public.avisos; -- ...se añade.
  end if; -- Fin de la comprobación.
end; -- Fin.
$$; -- Termina el bloque.

-- -----------------------------------------------------------------------------
-- Fotos de tickets: cubo privado, cada usuario en su carpeta (<usuarioId>/<idOpaco>)
-- No hay regla de cambio (update): una foto subida no se puede sobrescribir.
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) -- Crea el cubo.
values ('tickets', 'tickets', false, 2097152, array['application/octet-stream']) -- Privado, 2 MB, solo bytes cifrados.
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types; -- Si ya existía, se ajusta.

drop policy if exists tickets_leer on storage.objects; -- Por si ya existía.
drop policy if exists tickets_subir on storage.objects; -- Por si ya existía.
drop policy if exists tickets_borrar on storage.objects; -- Por si ya existía.
create policy tickets_leer on storage.objects for select to authenticated using (bucket_id = 'tickets' and (storage.foldername(name))[1] = (select auth.uid())::text); -- Ver y bajar lo propio.
create policy tickets_subir on storage.objects for insert to authenticated with check (bucket_id = 'tickets' and (storage.foldername(name))[1] = (select auth.uid())::text); -- Subir a su carpeta.
create policy tickets_borrar on storage.objects for delete to authenticated using (bucket_id = 'tickets' and (storage.foldername(name))[1] = (select auth.uid())::text); -- Borrar lo propio.
