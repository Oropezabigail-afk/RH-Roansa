-- ============================================================
-- MIGRACIÓN 22 - Estado de fuerza: nuevo motivo de vacante
-- "Posición descubierta". Ejecutar en el SQL Editor de Supabase.
-- Requiere la migración 21. Es seguro correrla más de una vez.
-- ============================================================
alter table public.estado_fuerza_vacantes drop constraint if exists estado_fuerza_vacantes_motivo_check;
alter table public.estado_fuerza_vacantes add constraint estado_fuerza_vacantes_motivo_check
  check (motivo in ('cambio','servicio_nuevo','posicion_descubierta'));
