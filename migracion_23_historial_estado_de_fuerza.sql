-- ============================================================
-- MIGRACIÓN 23 - Historial de estados de fuerza (lista de asistencia)
-- Ejecutar en: SQL Editor de Supabase (proyecto RH ROANSA)
-- Requiere la migración 21. Es seguro correrla más de una vez.
--
-- Cuando se genera y envía un estado de fuerza, se guarda una copia fija
-- del día (la lista completa de asistencia y el texto enviado) para
-- consultarla después sin volver a la pantalla de captura.
-- Una sola copia por fecha (si se vuelve a generar ese día, se actualiza).
-- Ven el historial quienes ven Estado de fuerza; lo guardan quienes lo
-- editan. No hay borrado.
-- ============================================================
create table if not exists public.estado_fuerza_historial (
  id text primary key default gen_random_uuid()::text,
  fecha date not null unique,
  texto text not null,
  datos jsonb not null default '{}'::jsonb,
  generado_por uuid default auth.uid(),
  generado_nombre text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.estado_fuerza_historial_touch()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  new.generado_por := auth.uid();
  return new;
end $$;
drop trigger if exists estado_fuerza_historial_touch on public.estado_fuerza_historial;
create trigger estado_fuerza_historial_touch before update on public.estado_fuerza_historial
  for each row execute function public.estado_fuerza_historial_touch();

alter table public.estado_fuerza_historial enable row level security;
drop policy if exists "ver historial estado de fuerza" on public.estado_fuerza_historial;
create policy "ver historial estado de fuerza" on public.estado_fuerza_historial for select using ( public.puede_ver('estado_fuerza') );
drop policy if exists "guardar historial estado de fuerza" on public.estado_fuerza_historial;
create policy "guardar historial estado de fuerza" on public.estado_fuerza_historial for insert with check ( public.puede_editar('estado_fuerza') );
drop policy if exists "actualizar historial estado de fuerza" on public.estado_fuerza_historial;
create policy "actualizar historial estado de fuerza" on public.estado_fuerza_historial for update
  using ( public.puede_editar('estado_fuerza') ) with check ( public.puede_editar('estado_fuerza') );
grant select, insert, update on public.estado_fuerza_historial to authenticated;

do $$
begin
  begin alter publication supabase_realtime add table public.estado_fuerza_historial; exception when others then null; end;
end $$;
