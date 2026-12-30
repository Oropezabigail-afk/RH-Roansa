-- ============================================================
-- MIGRACIÓN 26 - Ventas: archivos de contrato y ADENDUMS por cliente
-- Ejecutar en: SQL Editor de Supabase (proyecto RH ROANSA)
-- Requiere la migración 19 (Ventas). Es idempotente.
--
--  * ventas_contratos_archivos: contratos firmados adjuntos (varios por cliente)
--  * ventas_adendums: cada adendum con su archivo (opcional), el motivo y
--    lo que cambió (antes / después: monto, guardias, horas, fecha de fin).
--  Permisos igual que Ventas: admin y vendedor dueño del cliente crean;
--  admin, observador y el vendedor dueño consultan. Sin borrado desde la app.
-- ============================================================

create table if not exists public.ventas_contratos_archivos (
  id text primary key default gen_random_uuid()::text,
  cliente_id text not null references public.clientes_ventas(id) on delete cascade,
  nombre_archivo text not null,
  storage_path text not null,
  usuario_id uuid references auth.users(id) on delete set null,
  usuario_nombre text,
  created_at timestamptz not null default now()
);
create index if not exists ventas_ctos_cliente_idx on public.ventas_contratos_archivos (cliente_id);

create table if not exists public.ventas_adendums (
  id text primary key default gen_random_uuid()::text,
  cliente_id text not null references public.clientes_ventas(id) on delete cascade,
  fecha date not null default ((now() at time zone 'America/Mexico_City')::date),
  motivo text not null,
  archivo_nombre text,
  archivo_path text,
  antes jsonb not null default '{}'::jsonb,
  despues jsonb not null default '{}'::jsonb,
  usuario_id uuid references auth.users(id) on delete set null,
  usuario_nombre text,
  created_at timestamptz not null default now()
);
create index if not exists ventas_adendums_cliente_idx on public.ventas_adendums (cliente_id);

do $$
declare t text;
begin
  foreach t in array array['ventas_contratos_archivos','ventas_adendums']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "ver %1$s propios o staff" on public.%1$I', t);
    execute format('create policy "ver %1$s propios o staff" on public.%1$I for select using ( public.es_staff() or exists (select 1 from public.clientes_ventas c where c.id = cliente_id and c.vendedor_id = auth.uid()) )', t);
    execute format('drop policy if exists "crear %1$s propios o admin" on public.%1$I', t);
    execute format('create policy "crear %1$s propios o admin" on public.%1$I for insert with check ( public.is_admin() or exists (select 1 from public.clientes_ventas c where c.id = cliente_id and c.vendedor_id = auth.uid()) )', t);
    execute format('grant select, insert on public.%I to authenticated', t);
  end loop;
end $$;
