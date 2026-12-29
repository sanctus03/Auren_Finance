-- =============================================================================
-- TOPE DE ESPACIO POR USUARIO
-- -----------------------------------------------------------------------------
-- Para que una sola cuenta no pueda llenar la base de datos ni el almacén:
--   - Registros: como mucho 60 000 000 de caracteres cifrados por usuario. Al
--     pasarse, lo que haga crecer el uso se rechaza (PT413: la API responde 413).
--     Lo que no lo haga crecer entra siempre.
--   - Fotos de tickets: solo se puede subir otra con menos de 250 000 000 bytes
--     y menos de 3000 fotos en la carpeta propia.
-- Se ejecuta una vez, después de las dos anteriores.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Cuánto ocupan los registros de cada usuario (solo lo usa la base de datos)
-- -----------------------------------------------------------------------------
create table if not exists interno.uso ( -- Una fila por usuario.
  usuario_id uuid primary key references auth.users (id) on delete cascade, -- Dueño.
  bytes bigint not null -- Suma de lo que ocupan sus registros cifrados.
); -- Fin de la tabla uso.

revoke all on table interno.uso from public, anon, authenticated; -- Nadie de fuera la lee ni la escribe.
alter table interno.uso enable row level security; -- Activada y sin reglas: por si algún día se diera un permiso de más.

-- -----------------------------------------------------------------------------
-- El disparador: lleva la cuenta y corta al pasar del tope
-- -----------------------------------------------------------------------------
create or replace function interno.contar_uso() returns trigger -- Función del disparador.
language plpgsql -- Lenguaje de procedimientos.
security definer -- Con los permisos del dueño: quien escribe no puede tocar la cuenta.
set search_path = '' -- Sin rutas implícitas.
as $$ -- Empieza el cuerpo.
declare -- Variables.
  v_suma bigint := pg_catalog.length(new.cifrado); -- Lo que crece (o encoge) el uso.
  v_bytes bigint; -- Uso después del cambio.
begin -- Inicio.
  if tg_op = 'UPDATE' then -- En un cambio...
    v_suma := v_suma - pg_catalog.length(old.cifrado); -- ...solo cuenta la diferencia.
  end if; -- Fin de la comprobación.
  insert into interno.uso as u (usuario_id, bytes) values (new.usuario_id, v_suma) -- Primera fila del usuario...
  on conflict (usuario_id) do update set bytes = u.bytes + excluded.bytes -- ...o se suma a la que hay (con la fila bloqueada).
  returning u.bytes into v_bytes; -- Total resultante.
  if v_bytes > 60000000 and v_suma > 0 then -- Pasado el tope y además crece...
    raise exception 'Sin espacio' using errcode = 'PT413'; -- ...se anula todo (PostgREST responde 413).
  end if; -- Fin de la comprobación.
  return null; -- En un disparador "after" no se usa la fila devuelta.
end; -- Fin.
$$; -- Termina el cuerpo.

revoke all on function interno.contar_uso() from public, anon, authenticated; -- Nadie la llama a mano.

drop trigger if exists contar_uso on public.registros; -- Por si ya existía.
create trigger contar_uso after insert or update on public.registros -- Después de crear o cambiar un registro...
for each row execute function interno.contar_uso(); -- ...se cuenta, fila a fila.

-- Lo que ya había. Va después del disparador: crearlo bloquea las escrituras hasta el final de la transacción.
insert into interno.uso (usuario_id, bytes) -- Una fila por usuario con registros.
select r.usuario_id, sum(pg_catalog.length(r.cifrado)) from public.registros as r group by r.usuario_id -- Lo que ocupa cada uno.
on conflict (usuario_id) do update set bytes = excluded.bytes; -- Si se repite, se recalcula.

-- -----------------------------------------------------------------------------
-- Fotos: ¿queda sitio en la carpeta de quien llama?
-- No recibe parámetros: solo se puede preguntar por uno mismo.
-- -----------------------------------------------------------------------------
create or replace function interno.cabe_foto() returns boolean -- Función de la regla de subida.
language sql -- Una sola consulta.
stable -- No cambia nada.
security definer -- Cuenta todos los objetos de la carpeta sin depender de las reglas.
set search_path = '' -- Sin rutas implícitas.
as $$ -- Empieza el cuerpo.
  select coalesce(sum((o.metadata ->> 'size')::bigint), 0) < 250000000 and count(*) < 3000 -- Menos de 250 MB y de 3000 fotos.
  from storage.objects as o -- Los archivos...
  where o.bucket_id = 'tickets' and o.name like (select auth.uid())::text || '/%'; -- ...de su carpeta.
$$; -- Termina el cuerpo.

revoke all on function interno.cabe_foto() from public, anon, authenticated; -- Fuera los permisos por defecto.
grant usage on schema interno to authenticated; -- Hace falta para que la regla encuentre la función (el resto sigue sin permiso).
grant execute on function interno.cabe_foto() to authenticated; -- Solo esta.

drop policy if exists tickets_subir on storage.objects; -- Se rehace con el tope.
create policy tickets_subir on storage.objects for insert to authenticated with check (bucket_id = 'tickets' and (storage.foldername(name))[1] = (select auth.uid())::text and (select interno.cabe_foto())); -- Subir a su carpeta, si cabe.
