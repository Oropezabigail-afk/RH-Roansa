-- ============================================================
-- MIGRACIÓN 18 - Recorridos de supervisión (app del supervisor)
-- Ejecutar en: SQL Editor de Supabase (proyecto RH ROANSA)
--
-- Qué hace:
--  1) Agrega el rol "supervisor" (cada supervisor entra con su propia
--     cuenta; solo ve y captura sus recorridos, NO ve datos de RH).
--  2) Crea las tablas: servicios (con dirección y coordenadas, y la
--     oficina de salida), rutas (el plan del día de cada supervisor),
--     supervisiones (checklist al guardia) y bitacoras_cliente.
--  3) Da permisos (grant + RLS) y permisos de Storage solo para la
--     carpeta recorridos/<id del supervisor>/ del bucket "documentos"
--     (fotos y firmas).
--  4) Crea una función que le entrega al supervisor únicamente nombre,
--     área y empresa de los empleados activos (para elegir al guardia),
--     sin exponerle salarios, CURP, NSS ni nada más.
--
-- No modifica ni borra nada de lo que ya tienes. Las supervisiones
-- que hacías antes en Google Sheets no se migran (empieza limpio).
-- ============================================================

-- ------------------------------------------------------------
-- 1) Rol supervisor
-- ------------------------------------------------------------
alter table public.profiles drop constraint if exists profiles_rol_check;
alter table public.profiles add constraint profiles_rol_check
  check (rol in ('administrador','consulta','supervisor'));

create or replace function public.es_supervisor()
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and rol = 'supervisor'
  );
$$;
grant execute on function public.es_supervisor() to authenticated;

-- ------------------------------------------------------------
-- 2) Servicios (ubicaciones) y oficina
-- ------------------------------------------------------------
create table if not exists public.servicios (
  id text primary key default gen_random_uuid()::text,
  nombre text not null unique,
  direccion text,
  lat double precision,
  lng double precision,
  es_oficina boolean not null default false,
  activo boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index if not exists servicios_una_sola_oficina on public.servicios (es_oficina) where es_oficina;

alter table public.servicios enable row level security;
drop policy if exists "autenticados ven servicios" on public.servicios;
create policy "autenticados ven servicios" on public.servicios for select using ( auth.role() = 'authenticated' );
drop policy if exists "solo admin crea servicios" on public.servicios;
create policy "solo admin crea servicios" on public.servicios for insert with check ( public.is_admin() );
drop policy if exists "solo admin edita servicios" on public.servicios;
create policy "solo admin edita servicios" on public.servicios for update using ( public.is_admin() ) with check ( public.is_admin() );
grant select, insert, update, delete on public.servicios to authenticated;

-- ------------------------------------------------------------
-- 3) Rutas (plan del día de cada supervisor)
-- ------------------------------------------------------------
create table if not exists public.rutas (
  id text primary key default gen_random_uuid()::text,
  supervisor_id uuid references auth.users(id) on delete set null,
  supervisor_nombre text,
  fecha date not null,
  hora_inicio text not null default '09:00',
  hora_fin text not null default '16:00',
  duracion_min int not null default 60,
  paradas jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (supervisor_id, fecha)
);
alter table public.rutas enable row level security;
drop policy if exists "ver rutas propias o admin" on public.rutas;
create policy "ver rutas propias o admin" on public.rutas for select
  using ( supervisor_id = auth.uid() or public.is_admin() );
drop policy if exists "crear rutas propias o admin" on public.rutas;
create policy "crear rutas propias o admin" on public.rutas for insert
  with check ( public.is_admin() or (supervisor_id = auth.uid() and public.es_supervisor()) );
drop policy if exists "editar rutas propias o admin" on public.rutas;
create policy "editar rutas propias o admin" on public.rutas for update
  using ( public.is_admin() or (supervisor_id = auth.uid() and public.es_supervisor()) )
  with check ( public.is_admin() or (supervisor_id = auth.uid() and public.es_supervisor()) );
grant select, insert, update on public.rutas to authenticated;

-- ------------------------------------------------------------
-- 4) Supervisiones al guardia (checklist de 7 secciones)
-- ------------------------------------------------------------
create table if not exists public.supervisiones (
  id text primary key default gen_random_uuid()::text,
  ruta_id text,
  servicio_id text references public.servicios(id) on delete set null,
  servicio_nombre text not null,
  supervisor_id uuid references auth.users(id) on delete set null,
  supervisor_nombre text,
  empleado_id text,
  guardia_nombre text not null,
  fecha timestamptz not null default now(),
  fecha_dia date not null default ((now() at time zone 'America/Mexico_City')::date),
  score int,
  ok int,
  prevencion int,
  atencion int,
  section_scores jsonb not null default '[]'::jsonb,
  answers jsonb not null default '{}'::jsonb,
  notes jsonb not null default '{}'::jsonb,
  obs_general text,
  fotos jsonb not null default '{}'::jsonb,
  firma_path text,
  created_at timestamptz not null default now()
);
create index if not exists supervisiones_fecha_dia_idx on public.supervisiones (fecha_dia);
create index if not exists supervisiones_servicio_idx on public.supervisiones (servicio_id);

alter table public.supervisiones enable row level security;
drop policy if exists "ver supervisiones propias o admin" on public.supervisiones;
create policy "ver supervisiones propias o admin" on public.supervisiones for select
  using ( supervisor_id = auth.uid() or public.is_admin() );
drop policy if exists "crear supervisiones propias o admin" on public.supervisiones;
create policy "crear supervisiones propias o admin" on public.supervisiones for insert
  with check ( public.is_admin() or (supervisor_id = auth.uid() and public.es_supervisor()) );
drop policy if exists "editar supervisiones propias o admin" on public.supervisiones;
create policy "editar supervisiones propias o admin" on public.supervisiones for update
  using ( public.is_admin() or (supervisor_id = auth.uid() and public.es_supervisor()) )
  with check ( public.is_admin() or (supervisor_id = auth.uid() and public.es_supervisor()) );
grant select, insert, update on public.supervisiones to authenticated;

-- ------------------------------------------------------------
-- 5) Bitácoras con cliente
-- ------------------------------------------------------------
create table if not exists public.bitacoras_cliente (
  id text primary key default gen_random_uuid()::text,
  ruta_id text,
  servicio_id text references public.servicios(id) on delete set null,
  servicio_nombre text not null,
  supervisor_id uuid references auth.users(id) on delete set null,
  supervisor_nombre text,
  fecha timestamptz not null default now(),
  fecha_dia date not null default ((now() at time zone 'America/Mexico_City')::date),
  contacto_nombre text,
  contacto_puesto text,
  motivo text,
  comentarios_cliente text,
  acuerdos text,
  calificacion int,
  fotos jsonb not null default '[]'::jsonb,
  firma_path text,
  created_at timestamptz not null default now()
);
create index if not exists bitacoras_cliente_fecha_dia_idx on public.bitacoras_cliente (fecha_dia);

alter table public.bitacoras_cliente enable row level security;
drop policy if exists "ver bitacoras propias o admin" on public.bitacoras_cliente;
create policy "ver bitacoras propias o admin" on public.bitacoras_cliente for select
  using ( supervisor_id = auth.uid() or public.is_admin() );
drop policy if exists "crear bitacoras propias o admin" on public.bitacoras_cliente;
create policy "crear bitacoras propias o admin" on public.bitacoras_cliente for insert
  with check ( public.is_admin() or (supervisor_id = auth.uid() and public.es_supervisor()) );
drop policy if exists "editar bitacoras propias o admin" on public.bitacoras_cliente;
create policy "editar bitacoras propias o admin" on public.bitacoras_cliente for update
  using ( public.is_admin() or (supervisor_id = auth.uid() and public.es_supervisor()) )
  with check ( public.is_admin() or (supervisor_id = auth.uid() and public.es_supervisor()) );
grant select, insert, update on public.bitacoras_cliente to authenticated;

-- ------------------------------------------------------------
-- 6) Lista de guardias para el supervisor (solo datos básicos)
-- ------------------------------------------------------------
create or replace function public.guardias_para_supervision()
returns table (id text, nombre text, area text, empresa text)
language sql
security definer
set search_path = public
as $$
  select e.id, e.nombre, e.area, e.empresa
  from public.empleados e
  where e.status = 'activo'
  order by e.nombre;
$$;
grant execute on function public.guardias_para_supervision() to authenticated;

-- ------------------------------------------------------------
-- 6b) Última visita por servicio (de TODOS los supervisores), para que
--     la ruta priorice los servicios que llevan más días sin visita.
--     Solo devuelve servicio y fecha, ningún contenido de reportes.
-- ------------------------------------------------------------
create or replace function public.ultima_visita_por_servicio()
returns table (servicio_id text, ultima date)
language sql
security definer
set search_path = public
as $$
  select t.servicio_id, max(t.fecha_dia) as ultima
  from (
    select servicio_id, fecha_dia from public.supervisiones where servicio_id is not null
    union all
    select servicio_id, fecha_dia from public.bitacoras_cliente where servicio_id is not null
  ) t
  group by t.servicio_id;
$$;
grant execute on function public.ultima_visita_por_servicio() to authenticated;

-- ------------------------------------------------------------
-- 7) El supervisor NO puede leer datos de RH (aunque lo intente
--    directo contra la API). Política "restrictiva": se suma a las
--    que ya existen y solo le quita acceso al rol supervisor.
-- ------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['empleados','documentos','vacaciones','incapacidades','antidoping_historial','vales','vale_firmas','autos','inventario_items','machotes']
  loop
    if to_regclass('public.' || t) is not null then
      execute format('drop policy if exists "supervisor sin acceso a datos de RH" on public.%I', t);
      execute format('create policy "supervisor sin acceso a datos de RH" on public.%I as restrictive for select using ( not public.es_supervisor() )', t);
    end if;
  end loop;
end $$;

-- ------------------------------------------------------------
-- 8) Storage: el supervisor solo sube y ve su carpeta
--    recorridos/<su id>/...  (fotos y firmas de sus visitas)
-- ------------------------------------------------------------
drop policy if exists "supervisor sube a su carpeta de recorridos" on storage.objects;
create policy "supervisor sube a su carpeta de recorridos"
on storage.objects for insert
with check (
  bucket_id = 'documentos'
  and public.es_supervisor()
  and name like ('recorridos/' || auth.uid()::text || '/%')
);

drop policy if exists "supervisor solo ve su carpeta de recorridos" on storage.objects;
create policy "supervisor solo ve su carpeta de recorridos"
on storage.objects as restrictive for select
using (
  bucket_id <> 'documentos'
  or not public.es_supervisor()
  or name like ('recorridos/' || auth.uid()::text || '/%')
);
