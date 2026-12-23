-- =============================================================================
-- INVITACIONES DE UN SOLO USO
-- -----------------------------------------------------------------------------
-- Solo se puede crear una cuenta con una invitación, y lo impone el servidor:
--   - invitadores: quién puede crear invitaciones.
--   - invitaciones: la huella (SHA-256) de cada código; el código en claro NO se
--     guarda nunca. Cada una sirve una vez y caduca a los 7 días.
--   - Un disparador sobre auth.users: si el alta no trae una invitación válida,
--     se anula entera (no queda ni el usuario). Vale para cualquier forma de
--     alta (contraseña, enlace por correo, anónima o desde el panel).
-- Los usuarios que ya existían no se tocan. La primera invitación se crea desde
-- la base de datos (ver supabase/README.md).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Quién puede invitar
-- -----------------------------------------------------------------------------
create table public.invitadores ( -- Una fila por persona que puede invitar.
  usuario_id uuid primary key references auth.users (id) on delete cascade, -- Quién.
  creado_en timestamptz not null default now() -- Desde cuándo.
); -- Fin de la tabla invitadores.

-- -----------------------------------------------------------------------------
-- Las invitaciones
-- -----------------------------------------------------------------------------
create table public.invitaciones ( -- Una fila por invitación.
  codigo_hash text primary key, -- Huella del código (nunca el código).
  creada_por uuid default auth.uid() references auth.users (id) on delete cascade, -- Quién la creó (vacío = desde la base de datos).
  puede_invitar boolean not null default false, -- ¿La cuenta nueva podrá invitar a otras?
  creada_en timestamptz not null default now(), -- Cuándo se creó.
  caduca_en timestamptz not null default now() + interval '7 days', -- Hasta cuándo vale.
  usada_por uuid references auth.users (id) on delete set null, -- Cuenta que se creó con ella.
  usada_en timestamptz, -- Cuándo se usó (se queda aunque luego se borre la cuenta: no revive).
  constraint invitaciones_huella_valida check (codigo_hash ~ '^[0-9a-f]{64}$') -- 64 cifras hexadecimales.
); -- Fin de la tabla invitaciones.

create index invitaciones_creada_por on public.invitaciones (creada_por); -- Para listar las de cada uno y borrar en cascada.
create index invitaciones_usada_por on public.invitaciones (usada_por); -- Para borrar usuarios sin recorrer la tabla.

-- -----------------------------------------------------------------------------
-- Permisos: primero se quita TODO y luego se da lo mínimo
-- -----------------------------------------------------------------------------
revoke all on table public.invitadores, public.invitaciones from public, anon, authenticated; -- Fuera todo.

grant select on table public.invitadores to authenticated; -- Saber si uno mismo puede invitar (nadie se apunta por la API).

grant select on table public.invitaciones to authenticated; -- Ver las propias.
grant insert (codigo_hash) on table public.invitaciones to authenticated; -- Crear: solo la huella; lo demás se pone solo.
grant delete on table public.invitaciones to authenticated; -- Cancelar (no hay permiso de cambio).

-- -----------------------------------------------------------------------------
-- Seguridad por filas (RLS)
-- -----------------------------------------------------------------------------
alter table public.invitadores enable row level security; -- Activada en invitadores.
alter table public.invitaciones enable row level security; -- Activada en invitaciones.

create policy invitadores_leer on public.invitadores for select to authenticated using ((select auth.uid()) = usuario_id); -- Solo su fila.

create policy invitaciones_leer on public.invitaciones for select to authenticated using ((select auth.uid()) = creada_por); -- Solo las propias.
create policy invitaciones_crear on public.invitaciones for insert to authenticated with check ( -- Crear...
  (select auth.uid()) = creada_por -- ...a su nombre...
  and exists (select 1 from public.invitadores as i where i.usuario_id = (select auth.uid())) -- ...y solo si puede invitar.
); -- Fin de la regla.
create policy invitaciones_cancelar on public.invitaciones for delete to authenticated using ((select auth.uid()) = creada_por and usada_en is null); -- Borrar las propias sin usar.

-- -----------------------------------------------------------------------------
-- El disparador: sin invitación válida no hay cuenta
-- -----------------------------------------------------------------------------
create or replace function interno.exigir_invitacion() returns trigger -- Función del disparador.
language plpgsql -- Lenguaje de procedimientos.
security definer -- Con los permisos del dueño: quien se registra no puede tocar las invitaciones.
set search_path = '' -- Sin rutas implícitas: nadie puede colar objetos con el mismo nombre.
as $$ -- Empieza el cuerpo.
declare -- Variables.
  v_codigo text := new.raw_user_meta_data ->> 'invitacion'; -- Código que manda la app al registrarse.
  v_puede_invitar boolean; -- Lo que concede la invitación (vacío si no vale).
begin -- Inicio.
  update public.invitaciones as i set usada_por = new.id, usada_en = pg_catalog.now() -- Se gasta la invitación...
  where i.codigo_hash = pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to('auren-invitacion-v1|' || v_codigo, 'UTF8')), 'hex') -- ...la de este código...
    and i.usada_en is null -- ...sin usar (dos altas a la vez: la segunda espera y ya la ve usada)...
    and i.caduca_en > pg_catalog.now() -- ...y sin caducar.
  returning i.puede_invitar into v_puede_invitar; -- Qué concede.
  if v_puede_invitar is null then -- Sin código, inventado, usado o caducado: se falla cerrado.
    raise exception 'Hace falta una invitación válida' using errcode = '42501'; -- Se anula el alta entera.
  end if; -- Fin de la comprobación.
  if v_puede_invitar then -- Si la invitación lo concede...
    insert into public.invitadores (usuario_id) values (new.id); -- ...la cuenta nueva puede invitar.
  end if; -- Fin.
  return null; -- En un disparador "after" no se usa la fila devuelta.
end; -- Fin.
$$; -- Termina el cuerpo.

revoke all on function interno.exigir_invitacion() from public, anon, authenticated; -- Nadie la llama a mano.

create trigger exigir_invitacion after insert on auth.users -- Al crearse una cuenta...
for each row execute function interno.exigir_invitacion(); -- ...se exige la invitación.
