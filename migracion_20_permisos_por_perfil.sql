-- ============================================================
-- MIGRACIÓN 20 - Permisos por perfil (qué secciones ve y edita cada quien)
-- Ejecutar en: SQL Editor de Supabase (proyecto RH ROANSA)
-- Requiere haber corrido antes las migraciones 18 y 19.
--
-- PERFILES (valor de la columna "rol" en la tabla profiles):
--   administrador  = Super administrador: ve y edita TODO.
--   consulta       = Observador: solo VE Panel, Empleados, Calendario,
--                    Inventario, Recorridos, Ventas y Reclutamiento.
--   coordinadora   = Coordinadora general: ve y edita Panel, Empleados,
--                    Dar de alta, Calendario, Inventario, Recorridos y
--                    Reclutamiento.
--   auxiliar       = Auxiliar administrativo: ve y edita Panel, Empleados,
--                    Dar de alta, Calendario, Inventario y Reclutamiento.
--   vendedor       = Ventas: solo ve y edita Ventas (sus propios clientes).
--   supervisor     = Supervisor: solo ve y edita Recorridos (los suyos).
--
-- IMPORTANTE: lo que un perfil NO puede ver, tampoco lo puede leer desde
-- la base de datos ni desde Storage (no es solo ocultar el menú).
-- Por ejemplo, la Coordinadora y la Auxiliar no pueden leer clientes ni
-- contratos de Ventas (ni sus importes); la Auxiliar tampoco las
-- supervisiones ni las fotos de Recorridos.
--
-- AVISOS DE VENTAS (caja de notificaciones del Panel): los ven el Super
-- administrador, el Observador, la Coordinadora general y la Auxiliar
-- administrativa. Cuando un vendedor cierra o renueva un contrato, el aviso
-- trae SOLO lo necesario para contratar al personal: servicio, cliente,
-- vendedor, número de guardias y turnos, fecha de inicio y dirección del
-- servicio. NUNCA importes, IVA, semáforo ni datos fiscales. También ven
-- los contratos por vencer en 30 días (igual, sin importes). Cada persona
-- marca sus avisos como "vistos" por separado (Observador solo los lee).
--
-- Los permisos viven en la tabla "permisos_rol". Si algún día quieres
-- cambiar qué ve un perfil, edita esa tabla en el Table Editor
-- (columnas ver / editar) y listo; no hay que tocar código.
-- Esta migración no borra ni modifica datos de la app.
-- ============================================================

-- ------------------------------------------------------------
-- 1) Nuevos perfiles
-- ------------------------------------------------------------
alter table public.profiles drop constraint if exists profiles_rol_check;
alter table public.profiles add constraint profiles_rol_check
  check (rol in ('administrador','consulta','coordinadora','auxiliar','supervisor','vendedor'));

-- ------------------------------------------------------------
-- 2) Tabla de permisos por perfil y sección
-- ------------------------------------------------------------
create table if not exists public.permisos_rol (
  rol text not null,
  modulo text not null,
  ver boolean not null default true,
  editar boolean not null default false,
  primary key (rol, modulo)
);
alter table public.permisos_rol enable row level security;
drop policy if exists "autenticados leen permisos" on public.permisos_rol;
create policy "autenticados leen permisos" on public.permisos_rol for select using ( auth.role() = 'authenticated' );
drop policy if exists "solo admin cambia permisos" on public.permisos_rol;
create policy "solo admin cambia permisos" on public.permisos_rol for all using ( public.is_admin() ) with check ( public.is_admin() );
grant select, insert, update, delete on public.permisos_rol to authenticated;

-- Secciones: panel, empleados, alta, calendario, machotes, inventario,
--            recorridos, ventas, reclutamiento, usuarios
-- Y el permiso especial "avisos_ventas": ver = ve la caja de avisos de
-- Ventas del Panel; editar = puede marcar sus avisos como vistos.
insert into public.permisos_rol (rol, modulo, ver, editar) values
  ('administrador','panel',true,true), ('administrador','empleados',true,true), ('administrador','alta',true,true),
  ('administrador','calendario',true,true), ('administrador','machotes',true,true), ('administrador','inventario',true,true),
  ('administrador','recorridos',true,true), ('administrador','ventas',true,true), ('administrador','reclutamiento',true,true),
  ('administrador','usuarios',true,true), ('administrador','avisos_ventas',true,true),

  ('consulta','panel',true,false), ('consulta','empleados',true,false), ('consulta','calendario',true,false),
  ('consulta','inventario',true,false), ('consulta','recorridos',true,false), ('consulta','ventas',true,false),
  ('consulta','reclutamiento',true,false), ('consulta','avisos_ventas',true,false),

  ('coordinadora','panel',true,true), ('coordinadora','empleados',true,true), ('coordinadora','alta',true,true),
  ('coordinadora','calendario',true,true), ('coordinadora','inventario',true,true), ('coordinadora','recorridos',true,true),
  ('coordinadora','reclutamiento',true,true), ('coordinadora','avisos_ventas',true,true),

  ('auxiliar','panel',true,true), ('auxiliar','empleados',true,true), ('auxiliar','alta',true,true),
  ('auxiliar','calendario',true,true), ('auxiliar','inventario',true,true), ('auxiliar','reclutamiento',true,true), ('auxiliar','avisos_ventas',true,true),

  ('vendedor','ventas',true,true),
  ('supervisor','recorridos',true,true)
on conflict (rol, modulo) do nothing;

-- ------------------------------------------------------------
-- 3) Funciones: ¿mi perfil puede ver / editar esta sección?
-- ------------------------------------------------------------
create or replace function public.puede_ver(m text)
returns boolean language sql security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles p join public.permisos_rol r on r.rol = p.rol
    where p.id = auth.uid() and r.modulo = m and r.ver
  );
$$;
create or replace function public.puede_editar(m text)
returns boolean language sql security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles p join public.permisos_rol r on r.rol = p.rol
    where p.id = auth.uid() and r.modulo = m and r.editar
  );
$$;
grant execute on function public.puede_ver(text) to authenticated;
grant execute on function public.puede_editar(text) to authenticated;

-- ------------------------------------------------------------
-- 4) EDITAR: además del Super administrador, pueden escribir los
--    perfiles que tengan "editar" en la sección correspondiente.
--    (Las políticas se suman a las que ya existen.)
-- ------------------------------------------------------------
do $$
declare
  t text; cond text;
begin
  -- tabla -> condición de edición
  for t, cond in
    select * from (values
      ('empleados',           'public.puede_editar(''empleados'') or public.puede_editar(''alta'')'),
      ('antidoping_historial','public.puede_editar(''empleados'')'),
      ('documentos',          'public.puede_editar(''empleados'')'),
      ('vacaciones',          'public.puede_editar(''calendario'') or public.puede_editar(''empleados'')'),
      ('incapacidades',       'public.puede_editar(''calendario'') or public.puede_editar(''empleados'')'),
      ('inventario_items',    'public.puede_editar(''inventario'')'),
      ('autos',               'public.puede_editar(''inventario'')'),
      ('vale_firmas',         'public.puede_editar(''inventario'') or public.puede_editar(''empleados'')'),
      ('vales',               'public.puede_editar(''inventario'') or public.puede_editar(''empleados'')'),
      ('servicios',           'public.puede_editar(''recorridos'')')
    ) v(t, c)
  loop
    if to_regclass('public.' || t) is not null then
      execute format('drop policy if exists "editar por perfil (insert)" on public.%I', t);
      execute format('create policy "editar por perfil (insert)" on public.%I for insert with check ( %s )', t, cond);
      execute format('drop policy if exists "editar por perfil (update)" on public.%I', t);
      execute format('create policy "editar por perfil (update)" on public.%I for update using ( %s ) with check ( %s )', t, cond, cond);
    end if;
  end loop;

  -- borrados que la app ya hace hoy (quitar vacaciones, incapacidades, artículos de inventario, autos)
  for t, cond in
    select * from (values
      ('vacaciones',       'public.puede_editar(''calendario'') or public.puede_editar(''empleados'')'),
      ('incapacidades',    'public.puede_editar(''calendario'') or public.puede_editar(''empleados'')'),
      ('inventario_items', 'public.puede_editar(''inventario'')'),
      ('autos',            'public.puede_editar(''inventario'')')
    ) v(t, c)
  loop
    if to_regclass('public.' || t) is not null then
      execute format('drop policy if exists "editar por perfil (delete)" on public.%I', t);
      execute format('create policy "editar por perfil (delete)" on public.%I for delete using ( %s )', t, cond);
    end if;
  end loop;
end $$;

-- ------------------------------------------------------------
-- 5) VER: lo que un perfil no tiene en "ver", la base de datos se
--    lo niega (políticas restrictivas: se suman como candado extra).
-- ------------------------------------------------------------
do $$
declare
  t text; cond text;
begin
  for t, cond in
    select * from (values
      ('empleados',           'public.puede_ver(''empleados'') or public.puede_ver(''alta'')'),
      ('antidoping_historial','public.puede_ver(''empleados'') or public.puede_ver(''alta'')'),
      ('documentos',          'public.puede_ver(''empleados'') or public.puede_ver(''alta'')'),
      ('vacaciones',          'public.puede_ver(''calendario'') or public.puede_ver(''empleados'')'),
      ('incapacidades',       'public.puede_ver(''calendario'') or public.puede_ver(''empleados'')'),
      ('inventario_items',    'public.puede_ver(''inventario'')'),
      ('autos',               'public.puede_ver(''inventario'')'),
      ('vales',               'public.puede_ver(''inventario'') or public.puede_ver(''empleados'')'),
      ('vale_firmas',         'public.puede_ver(''inventario'') or public.puede_ver(''empleados'')'),
      ('machotes',            'public.puede_ver(''machotes'') or public.puede_ver(''alta'') or public.puede_ver(''ventas'')'),
      ('rutas',               'public.puede_ver(''recorridos'')'),
      ('supervisiones',       'public.puede_ver(''recorridos'')'),
      ('bitacoras_cliente',   'public.puede_ver(''recorridos'')'),
      ('clientes_ventas',     'public.puede_ver(''ventas'')'),
      ('ventas_actualizaciones','public.puede_ver(''ventas'')'),
      ('notificaciones',      'public.puede_ver(''avisos_ventas'')')
    ) v(t, c)
  loop
    if to_regclass('public.' || t) is not null then
      execute format('drop policy if exists "ver solo si el perfil lo permite" on public.%I', t);
      execute format('create policy "ver solo si el perfil lo permite" on public.%I as restrictive for select using ( %s )', t, cond);
    end if;
  end loop;
end $$;

-- Quienes SÍ ven Recorridos (Observador, Coordinadora, Administrador) leen todo lo de supervisión.
-- El supervisor sigue viendo SOLO lo suyo (las políticas de la migración 18
-- limitan sus filas a las propias; por eso esta lectura abierta excluye al
-- supervisor):
drop policy if exists "ver recorridos por perfil" on public.rutas;
create policy "ver recorridos por perfil" on public.rutas for select using ( public.puede_ver('recorridos') and not public.es_supervisor() );
drop policy if exists "ver recorridos por perfil" on public.supervisiones;
create policy "ver recorridos por perfil" on public.supervisiones for select using ( public.puede_ver('recorridos') and not public.es_supervisor() );
drop policy if exists "ver recorridos por perfil" on public.bitacoras_cliente;
create policy "ver recorridos por perfil" on public.bitacoras_cliente for select using ( public.puede_ver('recorridos') and not public.es_supervisor() );

-- Lo mismo para Ventas: el vendedor ve solo lo suyo; Observador/Admin ven todo
drop policy if exists "ver ventas por perfil" on public.clientes_ventas;
create policy "ver ventas por perfil" on public.clientes_ventas for select using ( public.puede_ver('ventas') and not public.es_vendedor() );
drop policy if exists "ver ventas por perfil" on public.ventas_actualizaciones;
create policy "ver ventas por perfil" on public.ventas_actualizaciones for select using ( public.puede_ver('ventas') and not public.es_vendedor() );


-- ------------------------------------------------------------
-- 5b) AVISOS DE VENTAS para Coordinadora / Auxiliar (y Observador)
--     Sin exponer importes: el aviso lleva su propio "detalle" con
--     solo lo necesario para contratar.
-- ------------------------------------------------------------
alter table public.notificaciones add column if not exists detalle jsonb;

-- Cada persona marca por separado lo que ya vio
create table if not exists public.notificaciones_vistas (
  usuario_id uuid not null references auth.users(id) on delete cascade,
  notificacion_id text not null,
  visto_at timestamptz not null default now(),
  primary key (usuario_id, notificacion_id)
);
alter table public.notificaciones_vistas enable row level security;
drop policy if exists "ver mis avisos vistos" on public.notificaciones_vistas;
create policy "ver mis avisos vistos" on public.notificaciones_vistas for select using ( usuario_id = auth.uid() );
drop policy if exists "marcar mis avisos vistos" on public.notificaciones_vistas;
create policy "marcar mis avisos vistos" on public.notificaciones_vistas for insert
  with check ( usuario_id = auth.uid() and public.puede_editar('avisos_ventas') );
grant select, insert on public.notificaciones_vistas to authenticated;

-- Quien ve los avisos lee la tabla de avisos (que no trae importes)
drop policy if exists "ver avisos por perfil" on public.notificaciones;
create policy "ver avisos por perfil" on public.notificaciones for select using ( public.puede_ver('avisos_ventas') );

-- El trigger de la migración 19 ahora también guarda el detalle sin importes
create or replace function public.ventas_al_cerrar()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  es_nuevo_cierre boolean := false;
  msg text;
  det jsonb;
begin
  if new.estatus = 'cerrado' then
    if tg_op = 'INSERT' then
      es_nuevo_cierre := true;
    elsif old.estatus is distinct from 'cerrado' then
      es_nuevo_cierre := true;
    end if;
  end if;

  if es_nuevo_cierre then
    det := jsonb_build_object(
      'servicio', new.servicio_nombre, 'cliente', new.cliente_nombre, 'vendedor', new.vendedor_nombre,
      'empresa', new.empresa, 'num_guardias', new.num_guardias, 'productos', new.productos,
      'fecha_inicio', new.fecha_inicio, 'fecha_fin', new.fecha_fin, 'indeterminado', new.indeterminado,
      'direccion_servicio', new.direccion_servicio
    );
    if new.tipo_registro = 'renovacion' then
      msg := coalesce(new.vendedor_nombre, 'Un vendedor') || ' acaba de renovar el contrato de ' ||
             new.cliente_nombre || ' (' || new.servicio_nombre || '). Revisa los datos para la contratación.';
      insert into public.notificaciones (tipo, mensaje, cliente_id, vendedor_nombre, detalle)
      values ('renovacion', msg, new.id, new.vendedor_nombre, det);
    else
      msg := coalesce(new.vendedor_nombre, 'Un vendedor') || ' acaba de cerrar el cliente ' ||
             new.cliente_nombre || '. Revisa los datos para la contratación.';
      insert into public.notificaciones (tipo, mensaje, cliente_id, vendedor_nombre, detalle)
      values ('cierre_venta', msg, new.id, new.vendedor_nombre, det);
    end if;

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

-- Contratos por vencer en N días (SIN importes), para quien ve los avisos
create or replace function public.renovaciones_por_vencer(dias int default 30)
returns table (
  cliente_id text, cliente_nombre text, servicio_nombre text, vendedor_nombre text, fecha_fin date,
  renovar text, motivo_no_renueva text, num_guardias int, productos jsonb, direccion_servicio text
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.puede_ver('avisos_ventas') then
    return;
  end if;
  return query
    select c.id, c.cliente_nombre, c.servicio_nombre, c.vendedor_nombre, c.fecha_fin,
           c.renovar, c.motivo_no_renueva, c.num_guardias, c.productos, c.direccion_servicio
    from public.clientes_ventas c
    where c.estatus = 'cerrado' and not c.indeterminado and c.renovado_en is null and c.fecha_fin is not null
      and c.fecha_fin <= ((now() at time zone 'America/Mexico_City')::date + dias)
    order by c.fecha_fin;
end;
$$;
grant execute on function public.renovaciones_por_vencer(int) to authenticated;

-- ------------------------------------------------------------
-- 6) STORAGE (bucket "documentos")
--    - Quien edita Empleados/Alta puede subir a empleados/…; quien edita
--      Inventario puede subir a autos/…
--    - Las carpetas ventas/…, recorridos/… y los machotes solo las puede
--      leer quien tiene esa sección.
-- ------------------------------------------------------------
drop policy if exists "editar empleados por perfil (storage insert)" on storage.objects;
create policy "editar empleados por perfil (storage insert)" on storage.objects for insert
with check (
  bucket_id = 'documentos'
  and (
    (name like 'empleados/%' and (public.puede_editar('empleados') or public.puede_editar('alta')))
    or (name like 'autos/%' and public.puede_editar('inventario'))
  )
);
drop policy if exists "editar empleados por perfil (storage update)" on storage.objects;
create policy "editar empleados por perfil (storage update)" on storage.objects for update
using (
  bucket_id = 'documentos'
  and (
    (name like 'empleados/%' and (public.puede_editar('empleados') or public.puede_editar('alta')))
    or (name like 'autos/%' and public.puede_editar('inventario'))
  )
)
with check (
  bucket_id = 'documentos'
  and (
    (name like 'empleados/%' and (public.puede_editar('empleados') or public.puede_editar('alta')))
    or (name like 'autos/%' and public.puede_editar('inventario'))
  )
);

drop policy if exists "carpetas privadas por perfil (storage select)" on storage.objects;
create policy "carpetas privadas por perfil (storage select)" on storage.objects as restrictive for select
using (
  bucket_id <> 'documentos'
  or (
    (name not like 'ventas/%' or public.puede_ver('ventas'))
    and (name not like 'recorridos/%' or public.puede_ver('recorridos'))
    and (name not like 'machotes/%\_VENTA.docx' or public.puede_ver('ventas') or public.puede_ver('machotes'))
    and (name not like 'machotes/%' or name like 'machotes/%\_VENTA.docx' or public.puede_ver('machotes') or public.puede_ver('alta'))
  )
);

-- ------------------------------------------------------------
-- 7) Tiempo real
-- ------------------------------------------------------------
do $$
begin
  begin alter publication supabase_realtime add table public.permisos_rol; exception when others then null; end;
  begin alter publication supabase_realtime add table public.notificaciones_vistas; exception when others then null; end;
end $$;
