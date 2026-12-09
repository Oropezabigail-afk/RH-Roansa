-- ============================================================
-- MIGRACIÓN 24 - La app de Recorridos para quien edita Recorridos
-- Ejecutar en: SQL Editor de Supabase (proyecto RH ROANSA)
-- Requiere las migraciones 18 y 20. Es seguro correrla más de una vez.
--
-- Hasta ahora solo el Supervisor y el Super administrador podían guardar
-- rutas, supervisiones y bitácoras desde la app de Recorridos. Ahora
-- también puede cualquier perfil con "editar" en Recorridos
-- (por ejemplo la Coordinadora general), siempre sobre SUS PROPIOS
-- registros. Lo que hagan los demás sigue siendo de solo lectura para ella
-- desde la sección Recorridos de la app de RH.
-- ============================================================
do $$
declare t text;
begin
  foreach t in array array['rutas','supervisiones','bitacoras_cliente']
  loop
    if to_regclass('public.' || t) is not null then
      execute format('drop policy if exists "crear propios por perfil" on public.%I', t);
      execute format('create policy "crear propios por perfil" on public.%I for insert with check ( supervisor_id = auth.uid() and public.puede_editar(''recorridos'') )', t);
      execute format('drop policy if exists "editar propios por perfil" on public.%I', t);
      execute format('create policy "editar propios por perfil" on public.%I for update using ( supervisor_id = auth.uid() and public.puede_editar(''recorridos'') ) with check ( supervisor_id = auth.uid() and public.puede_editar(''recorridos'') )', t);
    end if;
  end loop;
end $$;

-- Fotos y firmas: subir a su propia carpeta recorridos/<su id>/...
drop policy if exists "editor de recorridos sube a su carpeta" on storage.objects;
create policy "editor de recorridos sube a su carpeta"
on storage.objects for insert
with check (
  bucket_id = 'documentos'
  and public.puede_editar('recorridos')
  and name like ('recorridos/' || auth.uid()::text || '/%')
);
