-- ============================================================
-- MIGRACIÓN 25 - Precios de dobletes (para el costo en el Excel)
-- Ejecutar en: SQL Editor de Supabase (proyecto RH ROANSA)
-- Requiere la migración 21. Es seguro correrla más de una vez.
--
-- Los precios se guardan con fecha de vigencia: si un día suben, el
-- Super administrador captura el monto nuevo con su fecha y los reportes de
-- periodos anteriores siguen calculándose con el precio que tenían.
--   - Los cambia SOLO el Super administrador.
--   - Los leen quienes ven Estado de fuerza en la app de RH (para el Excel),
--     NO el Supervisor.
--   - No hay borrado.
-- ============================================================
create table if not exists public.estado_fuerza_precios (
  concepto text not null check (concepto in ('doblete12','doblete24')),
  vigente_desde date not null,
  monto numeric(12,2) not null check (monto >= 0),
  actualizado_por uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  primary key (concepto, vigente_desde)
);

alter table public.estado_fuerza_precios enable row level security;
drop policy if exists "ver precios de dobletes" on public.estado_fuerza_precios;
create policy "ver precios de dobletes" on public.estado_fuerza_precios for select
  using ( public.puede_ver('estado_fuerza') and not public.es_supervisor() );
drop policy if exists "admin crea precios de dobletes" on public.estado_fuerza_precios;
create policy "admin crea precios de dobletes" on public.estado_fuerza_precios for insert with check ( public.is_admin() );
drop policy if exists "admin edita precios de dobletes" on public.estado_fuerza_precios;
create policy "admin edita precios de dobletes" on public.estado_fuerza_precios for update
  using ( public.is_admin() ) with check ( public.is_admin() );
grant select, insert, update on public.estado_fuerza_precios to authenticated;

-- Precios iniciales (vigentes desde siempre)
insert into public.estado_fuerza_precios (concepto, vigente_desde, monto) values
  ('doblete12', '2000-01-01', 400),
  ('doblete24', '2000-01-01', 800)
on conflict (concepto, vigente_desde) do nothing;
