-- ============================================================
-- MIGRACIÓN 19 - Módulo de VENTAS (vendedores, clientes, contratos)
-- Ejecutar en: SQL Editor de Supabase (proyecto RH ROANSA)
-- Requiere haber corrido antes la migración 18 (Recorridos).
--
-- Qué hace:
--  1) Agrega el rol "vendedor": cada vendedor entra con su cuenta, solo
--     ve y captura SUS clientes y NO puede leer datos de RH.
--  2) Crea las tablas: clientes_ventas (alta del cliente, contrato,
--     contratante, renovación), ventas_actualizaciones (historial de
--     cambios de precio / número de elementos) y notificaciones.
--  3) Cuando un vendedor CIERRA un cliente (o renueva un contrato):
--       - le llega una notificación a Recursos Humanos (panel de la app)
--       - el servicio y su dirección se agregan solos al catálogo de
--         "servicios" (de ahí salen la lista de Empleados y Recorridos).
--  4) Permisos (grant + RLS) y Storage: el vendedor solo sube/ve su
--     carpeta ventas/<su id>/ y puede bajar el machote de contrato de
--     venta.
--  5) Repite los permisos (grant) de la migración 18, por si esa tabla
--     marcaba "permission denied for table servicios".
--
-- No modifica ni borra nada de lo que ya tienes.
-- ============================================================

-- ------------------------------------------------------------
-- 0) Permisos de la migración 18 (idempotentes)
-- ------------------------------------------------------------
grant select, insert, update, delete on public.servicios to authenticated;
grant select, insert, update on public.rutas to authenticated;
grant select, insert, update on public.supervisiones to authenticated;
grant select, insert, update on public.bitacoras_cliente to authenticated;
grant execute on function public.guardias_para_supervision() to authenticated;
grant execute on function public.ultima_visita_por_servicio() to authenticated;
grant execute on function public.es_supervisor() to authenticated;

-- ------------------------------------------------------------
-- 1) Rol vendedor
-- ------------------------------------------------------------
alter table public.profiles drop constraint if exists profiles_rol_check;
alter table public.profiles add constraint profiles_rol_check
  check (rol in ('administrador','consulta','supervisor','vendedor'));

create or replace function public.es_vendedor()
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and rol = 'vendedor'
  );
$$;
grant execute on function public.es_vendedor() to authenticated;

-- Administrador o Consulta (observador): ven todo el módulo de ventas
create or replace function public.es_staff()
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and rol in ('administrador','consulta')
  );
$$;
grant execute on function public.es_staff() to authenticated;

-- ------------------------------------------------------------
-- 2) Clientes / contratos de venta
--    Un renglón = un contrato (una renovación crea un renglón nuevo
--    ligado al anterior con renovacion_de).
-- ------------------------------------------------------------
create table if not exists public.clientes_ventas (
  id text primary key default gen_random_uuid()::text,
  vendedor_id uuid references auth.users(id) on delete set null,
  vendedor_nombre text,
  empresa text not null default 'ROANSA',            -- ROANSA | SPG (quien contrata)
  estatus text not null default 'prospecto',         -- prospecto | cerrado
  tipo_registro text not null default 'nuevo',       -- nuevo | renovacion
  renovacion_de text,                                -- id del contrato anterior

  fecha_prospeccion date,
  fecha_cierre date,

  servicio_nombre text not null,
  direccion_servicio text,
  lat double precision,
  lng double precision,

  cliente_nombre text not null,
  contacto_nombre text,
  contacto_correo text,
  contacto_telefono text,
  sitio_web text,
  direccion_fiscal text,

  -- Importe del contrato
  importe_base numeric(14,2) not null default 0,     -- lo que capturó el vendedor
  iva_incluido boolean not null default false,       -- true = lo capturado ya trae IVA
  subtotal numeric(14,2) not null default 0,         -- sin IVA
  iva numeric(14,2) not null default 0,
  total numeric(14,2) not null default 0,            -- con IVA

  -- Producto vendido
  productos jsonb not null default '[]'::jsonb,      -- [{guardias:2, turno:"12 X 12"}, ...]
  num_guardias int not null default 0,
  precio_guardia numeric(14,2) not null default 0,   -- subtotal / guardias (solo para el semáforo)
  semaforo text,                                     -- rojo | amarillo | verde

  -- Periodo
  fecha_inicio date,
  indeterminado boolean not null default false,
  dur_dias int not null default 0,
  dur_meses int not null default 0,
  dur_anios int not null default 0,
  fecha_fin date,

  -- Origen
  origen text,
  estudio_path text,                                 -- PDF del estudio de vulnerabilidad

  -- Contratante (datos para el machote del contrato)
  tipo_persona text not null default 'moral',        -- fisica | moral
  contratante jsonb not null default '{}'::jsonb,

  -- Renovación
  renovar text,                                      -- si | no | null (sin decidir)
  motivo_no_renueva text,
  motivo_no_renueva_otro text,
  mismos_datos boolean,
  renovado_en text,                                  -- id del contrato nuevo

  contrato_generado_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists clientes_ventas_vendedor_idx on public.clientes_ventas (vendedor_id);
create index if not exists clientes_ventas_fin_idx on public.clientes_ventas (fecha_fin);
create index if not exists clientes_ventas_servicio_idx on public.clientes_ventas (servicio_nombre);

alter table public.clientes_ventas enable row level security;
drop policy if exists "ver ventas propias o staff" on public.clientes_ventas;
create policy "ver ventas propias o staff" on public.clientes_ventas for select
  using ( vendedor_id = auth.uid() or public.es_staff() );
drop policy if exists "crear ventas propias o admin" on public.clientes_ventas;
create policy "crear ventas propias o admin" on public.clientes_ventas for insert
  with check ( public.is_admin() or (vendedor_id = auth.uid() and public.es_vendedor()) );
drop policy if exists "editar ventas propias o admin" on public.clientes_ventas;
create policy "editar ventas propias o admin" on public.clientes_ventas for update
  using ( public.is_admin() or (vendedor_id = auth.uid() and public.es_vendedor()) )
  with check ( public.is_admin() or (vendedor_id = auth.uid() and public.es_vendedor()) );
grant select, insert, update on public.clientes_ventas to authenticated;

-- ------------------------------------------------------------
-- 3) Historial de actualizaciones de precio / número de elementos
-- ------------------------------------------------------------
create table if not exists public.ventas_actualizaciones (
  id text primary key default gen_random_uuid()::text,
  cliente_id text not null references public.clientes_ventas(id) on delete cascade,
  fecha date not null default ((now() at time zone 'America/Mexico_City')::date),
  motivo text not null,
  importe_anterior numeric(14,2),
  importe_nuevo numeric(14,2),
  guardias_anterior int,
  guardias_nuevo int,
  usuario_id uuid references auth.users(id) on delete set null,
  usuario_nombre text,
  created_at timestamptz not null default now()
);
create index if not exists ventas_actualizaciones_cliente_idx on public.ventas_actualizaciones (cliente_id);

alter table public.ventas_actualizaciones enable row level security;
drop policy if exists "ver actualizaciones propias o staff" on public.ventas_actualizaciones;
create policy "ver actualizaciones propias o staff" on public.ventas_actualizaciones for select
  using ( public.es_staff() or exists (select 1 from public.clientes_ventas c where c.id = cliente_id and c.vendedor_id = auth.uid()) );
drop policy if exists "crear actualizaciones propias o admin" on public.ventas_actualizaciones;
create policy "crear actualizaciones propias o admin" on public.ventas_actualizaciones for insert
  with check ( public.is_admin() or exists (select 1 from public.clientes_ventas c where c.id = cliente_id and c.vendedor_id = auth.uid()) );
grant select, insert on public.ventas_actualizaciones to authenticated;

-- ------------------------------------------------------------
-- 4) Notificaciones (las ve Recursos Humanos en el Panel)
-- ------------------------------------------------------------
create table if not exists public.notificaciones (
  id text primary key default gen_random_uuid()::text,
  tipo text not null,                 -- cierre_venta | renovacion
  mensaje text not null,
  cliente_id text,
  vendedor_nombre text,
  leida boolean not null default false,
  leida_por text,
  leida_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notificaciones_leida_idx on public.notificaciones (leida, created_at desc);

alter table public.notificaciones enable row level security;
drop policy if exists "staff ve notificaciones" on public.notificaciones;
create policy "staff ve notificaciones" on public.notificaciones for select using ( public.es_staff() );
drop policy if exists "admin marca notificaciones" on public.notificaciones;
create policy "admin marca notificaciones" on public.notificaciones for update
  using ( public.is_admin() ) with check ( public.is_admin() );
grant select, update on public.notificaciones to authenticated;

-- ------------------------------------------------------------
-- 5) Triggers: al cerrar un cliente / renovar
-- ------------------------------------------------------------
create or replace function public.ventas_al_cerrar()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  es_nuevo_cierre boolean := false;
  msg text;
begin
  if new.estatus = 'cerrado' then
    if tg_op = 'INSERT' then
      es_nuevo_cierre := true;
    elsif old.estatus is distinct from 'cerrado' then
      es_nuevo_cierre := true;
    end if;
  end if;

  if es_nuevo_cierre then
    if new.tipo_registro = 'renovacion' then
      msg := coalesce(new.vendedor_nombre, 'Un vendedor') || ' acaba de renovar el contrato de ' ||
             new.cliente_nombre || ' (' || new.servicio_nombre || '). Revisa los datos para la contratación.';
      insert into public.notificaciones (tipo, mensaje, cliente_id, vendedor_nombre)
      values ('renovacion', msg, new.id, new.vendedor_nombre);
    else
      msg := coalesce(new.vendedor_nombre, 'Un vendedor') || ' acaba de cerrar el cliente ' ||
             new.cliente_nombre || '. Revisa los datos para la contratación.';
      insert into public.notificaciones (tipo, mensaje, cliente_id, vendedor_nombre)
      values ('cierre_venta', msg, new.id, new.vendedor_nombre);
    end if;

    -- El servicio entra (o se actualiza) en el catálogo de servicios
    if coalesce(trim(new.servicio_nombre), '') <> '' then
      insert into public.servicios (nombre, direccion, lat, lng, es_oficina, activo)
      values (trim(new.servicio_nombre), new.direccion_servicio, new.lat, new.lng, false, true)
      on conflict (nombre) do update set
        direccion = coalesce(nullif(excluded.direccion, ''), public.servicios.direccion),
        lat = coalesce(excluded.lat, public.servicios.lat),
        lng = coalesce(excluded.lng, public.servicios.lng),
        activo = true;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_ventas_al_cerrar on public.clientes_ventas;
create trigger trg_ventas_al_cerrar
  after insert or update on public.clientes_ventas
  for each row execute function public.ventas_al_cerrar();

create or replace function public.ventas_touch()
returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end;
$$;
drop trigger if exists trg_ventas_touch on public.clientes_ventas;
create trigger trg_ventas_touch before update on public.clientes_ventas
  for each row execute function public.ventas_touch();

-- ------------------------------------------------------------
-- 6) El vendedor NO puede leer datos de RH (aunque lo intente
--    directo contra la API). Se actualiza la política restrictiva
--    de la migración 18 para incluir también al vendedor.
--    "machotes" queda legible (solo plantillas) para el contrato.
-- ------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['empleados','documentos','vacaciones','incapacidades','antidoping_historial','vales','vale_firmas','autos','inventario_items']
  loop
    if to_regclass('public.' || t) is not null then
      execute format('drop policy if exists "supervisor sin acceso a datos de RH" on public.%I', t);
      execute format('create policy "supervisor sin acceso a datos de RH" on public.%I as restrictive for select using ( not public.es_supervisor() and not public.es_vendedor() )', t);
    end if;
  end loop;
  if to_regclass('public.machotes') is not null then
    drop policy if exists "supervisor sin acceso a datos de RH" on public.machotes;
    create policy "supervisor sin acceso a datos de RH" on public.machotes as restrictive for select
      using ( not public.es_supervisor() );
  end if;
end $$;

-- El vendedor no ve rutas, supervisiones ni bitácoras de los supervisores
do $$
declare t text;
begin
  foreach t in array array['rutas','supervisiones','bitacoras_cliente','servicios']
  loop
    if to_regclass('public.' || t) is not null then
      execute format('drop policy if exists "vendedor sin acceso a recorridos" on public.%I', t);
      execute format('create policy "vendedor sin acceso a recorridos" on public.%I as restrictive for select using ( not public.es_vendedor() )', t);
    end if;
  end loop;
end $$;

-- ------------------------------------------------------------
-- 7) Storage: el vendedor solo sube y ve su carpeta
--    ventas/<su id>/...  (estudios de vulnerabilidad, contratos) y
--    puede bajar los machotes de contrato de venta (…_VENTA.docx).
-- ------------------------------------------------------------
drop policy if exists "vendedor sube a su carpeta de ventas" on storage.objects;
create policy "vendedor sube a su carpeta de ventas"
on storage.objects for insert
with check (
  bucket_id = 'documentos'
  and public.es_vendedor()
  and name like ('ventas/' || auth.uid()::text || '/%')
);

drop policy if exists "vendedor solo ve su carpeta de ventas" on storage.objects;
create policy "vendedor solo ve su carpeta de ventas"
on storage.objects as restrictive for select
using (
  bucket_id <> 'documentos'
  or not public.es_vendedor()
  or name like ('ventas/' || auth.uid()::text || '/%')
  or name like 'machotes/%\_VENTA.docx'
);

-- ------------------------------------------------------------
-- 8) Tiempo real para que el Panel se actualice solo
-- ------------------------------------------------------------
do $$
begin
  begin alter publication supabase_realtime add table public.notificaciones; exception when others then null; end;
  begin alter publication supabase_realtime add table public.clientes_ventas; exception when others then null; end;
end $$;
