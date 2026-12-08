-- ============================================================
-- MIGRACIÓN 21 - Estado de fuerza (asistencia diaria)
-- Ejecutar en: SQL Editor de Supabase (proyecto RH ROANSA)
-- Requiere haber corrido antes la migración 20.
--
-- QUÉ AGREGA
--   1) empleados.tipo_personal: guardia | comodin | administrativo | campo
--      (todos los empleados actuales quedan como "guardia"; cambia a los
--      comodines, administrativos y de campo desde su ficha).
--   2) estado_fuerza_registros: una fila por empleado por día SOLO cuando
--      hay algo que anotar (falta, descanso, permiso, retardo, capacitación,
--      doblete) o cuando el empleado cubre en otro servicio ese día.
--      Quien no tiene fila se considera PRESENTE en su servicio.
--      Vacaciones e incapacidades NO se guardan aquí: salen del Calendario
--      (tablas vacaciones e incapacidades) y no se pueden cambiar desde
--      Estado de fuerza.
--      Columna "origen" (manual / reloj): lista para cuando se conecte el
--      reloj checador.
--   3) estado_fuerza_vacantes: vacantes actuales y próximas.
--   4) estado_fuerza_plantilla(fecha): función que entrega SOLO los datos
--      necesarios de los empleados activos (sin salario, CURP, etc.), para
--      que el Supervisor pueda armar el estado de fuerza sin tener acceso
--      al módulo Empleados.
--   5) Permisos de la nueva sección "estado_fuerza":
--        administrador = ve y edita      coordinadora = ve y edita
--        supervisor    = ve y edita      auxiliar     = NO la ve
--        consulta (observador) = solo ve
--      El Supervisor deja de ver Recorridos (su única sección es Estado
--      de fuerza). Para devolvérselo: en permisos_rol, fila supervisor /
--      recorridos, pon ver y editar en true.
--   No se crean botones ni políticas de borrado: lo que se quita se marca
--   (presente / vacante inactiva).
-- Es seguro correrla más de una vez.
-- ============================================================

-- ------------------------------------------------------------
-- 1) Tipo de personal
-- ------------------------------------------------------------
alter table public.empleados add column if not exists tipo_personal text not null default 'guardia';
alter table public.empleados drop constraint if exists empleados_tipo_personal_check;
alter table public.empleados add constraint empleados_tipo_personal_check
  check (tipo_personal in ('guardia','comodin','administrativo','campo'));

-- ------------------------------------------------------------
-- 2) Registros diarios
-- ------------------------------------------------------------
create table if not exists public.estado_fuerza_registros (
  id text primary key default gen_random_uuid()::text,
  fecha date not null,
  empleado_id text not null references public.empleados(id) on delete cascade,
  estatus text not null default 'presente'
    check (estatus in ('presente','falta','descanso','permiso','retardo','capacitacion','doblete')),
  servicio text,                    -- servicio donde trabaja ESE día (vacío = el de su ficha)
  horas int check (horas in (12,24)), -- solo para doblete
  cubre_empleado_id text references public.empleados(id) on delete set null,
  cubre_nombre text,                -- a quién cubre (texto, por si luego cambia)
  cubre_servicio text,              -- en qué servicio cubre
  nota text,
  origen text not null default 'manual' check (origen in ('manual','reloj')),
  hora_registro timestamptz,        -- reservado para el reloj checador
  actualizado_por uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (fecha, empleado_id),
  check (estatus <> 'doblete' or horas is not null)
);
create index if not exists estado_fuerza_registros_fecha on public.estado_fuerza_registros (fecha);

-- ------------------------------------------------------------
-- 3) Vacantes
-- ------------------------------------------------------------
create table if not exists public.estado_fuerza_vacantes (
  id text primary key default gen_random_uuid()::text,
  tipo text not null default 'actual' check (tipo in ('actual','proxima')),
  empresa text,
  servicio text not null,
  turno text,
  cantidad int not null default 1 check (cantidad >= 1),
  motivo text not null default 'cambio' check (motivo in ('cambio','servicio_nuevo')),
  fecha_estimada date,
  nota text,
  activa boolean not null default true,
  actualizado_por uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.estado_fuerza_touch()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  new.actualizado_por := auth.uid();
  return new;
end $$;
drop trigger if exists estado_fuerza_registros_touch on public.estado_fuerza_registros;
create trigger estado_fuerza_registros_touch before update on public.estado_fuerza_registros
  for each row execute function public.estado_fuerza_touch();
drop trigger if exists estado_fuerza_vacantes_touch on public.estado_fuerza_vacantes;
create trigger estado_fuerza_vacantes_touch before update on public.estado_fuerza_vacantes
  for each row execute function public.estado_fuerza_touch();

-- ------------------------------------------------------------
-- 4) Permisos de la sección
-- ------------------------------------------------------------
insert into public.permisos_rol (rol, modulo, ver, editar) values
  ('administrador','estado_fuerza',true,true),
  ('coordinadora','estado_fuerza',true,true),
  ('supervisor','estado_fuerza',true,true),
  ('auxiliar','estado_fuerza',false,false),
  ('consulta','estado_fuerza',true,false)
on conflict (rol, modulo) do update set ver = excluded.ver, editar = excluded.editar;

-- El supervisor ahora solo usa Estado de fuerza
update public.permisos_rol set ver = false, editar = false
 where rol = 'supervisor' and modulo = 'recorridos';

-- ------------------------------------------------------------
-- 5) Seguridad (RLS) y grants
-- ------------------------------------------------------------
alter table public.estado_fuerza_registros enable row level security;
alter table public.estado_fuerza_vacantes enable row level security;

drop policy if exists "ver estado de fuerza" on public.estado_fuerza_registros;
create policy "ver estado de fuerza" on public.estado_fuerza_registros for select using ( public.puede_ver('estado_fuerza') );
drop policy if exists "crear estado de fuerza" on public.estado_fuerza_registros;
create policy "crear estado de fuerza" on public.estado_fuerza_registros for insert with check ( public.puede_editar('estado_fuerza') );
drop policy if exists "editar estado de fuerza" on public.estado_fuerza_registros;
create policy "editar estado de fuerza" on public.estado_fuerza_registros for update
  using ( public.puede_editar('estado_fuerza') ) with check ( public.puede_editar('estado_fuerza') );

drop policy if exists "ver vacantes" on public.estado_fuerza_vacantes;
create policy "ver vacantes" on public.estado_fuerza_vacantes for select using ( public.puede_ver('estado_fuerza') );
drop policy if exists "crear vacantes" on public.estado_fuerza_vacantes;
create policy "crear vacantes" on public.estado_fuerza_vacantes for insert with check ( public.puede_editar('estado_fuerza') );
drop policy if exists "editar vacantes" on public.estado_fuerza_vacantes;
create policy "editar vacantes" on public.estado_fuerza_vacantes for update
  using ( public.puede_editar('estado_fuerza') ) with check ( public.puede_editar('estado_fuerza') );

grant select, insert, update on public.estado_fuerza_registros to authenticated;
grant select, insert, update on public.estado_fuerza_vacantes to authenticated;

-- ------------------------------------------------------------
-- 6) Plantilla del día (solo lo necesario de cada empleado activo)
--    calendario = 'incapacidad' | 'vacaciones' | null, tomado del Calendario
-- ------------------------------------------------------------
create or replace function public.estado_fuerza_plantilla(p_fecha date)
returns table (
  id text, nombre text, puesto text, area text, empresa text,
  tipo_personal text, calendario text
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.puede_ver('estado_fuerza') then
    return;
  end if;
  return query
    select e.id, e.nombre, e.puesto, e.area, e.empresa, e.tipo_personal,
      case
        when exists (select 1 from public.incapacidades i
                     where i.empleado_id = e.id and p_fecha between i.fecha_inicio and i.fecha_fin) then 'incapacidad'
        when exists (select 1 from public.vacaciones v
                     where v.empleado_id = e.id and p_fecha between v.fecha_inicio and v.fecha_fin) then 'vacaciones'
        else null
      end
    from public.empleados e
    where e.status = 'activo'
    order by e.empresa, e.area, e.nombre;
end;
$$;
grant execute on function public.estado_fuerza_plantilla(date) to authenticated;

-- Nombres de servicios activos (catálogo) para elegir dónde se cubre / vacantes.
-- El supervisor no ve Recorridos, pero el catálogo es de lectura abierta.

-- ------------------------------------------------------------
-- 7) Tiempo real
-- ------------------------------------------------------------
do $$
begin
  begin alter publication supabase_realtime add table public.estado_fuerza_registros; exception when others then null; end;
  begin alter publication supabase_realtime add table public.estado_fuerza_vacantes; exception when others then null; end;
end $$;
