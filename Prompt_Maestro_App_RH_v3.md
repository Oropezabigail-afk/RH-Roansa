# Prompt maestro v3 — "RH ROANSA" completo (RH + Recorridos + Ventas + permisos por perfil)

Copia y pega TODO el bloque de "Mensaje para copiar y pegar" como primer mensaje de un proyecto nuevo. Describe la aplicación completa tal como quedó: Recursos Humanos, Inventario, Vales con firma digital, Autos, Calendario, Machotes de contrato, **Recorridos de supervisión** (app instalable), **Ventas** (app instalable), **Reclutamiento** (sección en preparación), notificaciones, gráficos y los **seis perfiles con permisos por sección**.

---

## Mensaje para copiar y pegar

Quiero que construyas desde cero una plataforma interna para una empresa de seguridad privada mexicana con dos razones sociales (**ROANSA** y **SPG**), operada por mí (Abigail, super administradora) desde varias computadoras y por mi equipo (coordinadora, auxiliares, observadores, supervisores y vendedores) desde computadora o celular. Toda la información vive en la nube. Está compuesta por **una app principal de Recursos Humanos** y **dos apps instalables en el celular (PWA)**: Recorridos (supervisores) y Ventas (vendedores). Todo en español de México.

### 0. Reglas de trabajo (aplican a todo el proyecto)

1. **Antes de empezar cualquier trabajo**, hazme preguntas de opción múltiple sobre lo que esté ambiguo; no asumas en silencio.
2. **Nunca pongas botones de "eliminar" definitivos** dentro de la app para datos importantes (empleados, vales, clientes, contratos, servicios, etc.). Si algo se debe borrar, lo hago yo a mano desde el *Table Editor* de Supabase. Para quitar acceso a una persona uso **Ban user** en Supabase Authentication (no se borra a nadie). Es una regla de diseño, no un olvido. (Excepción ya existente: quitar vacaciones, incapacidades, artículos de inventario y autos.)
3. Antes de entregar cualquier cambio: (a) verifica sintaxis de todos los scripts (`node --check` sobre los `<script>` extraídos); (b) si es cambio de lógica, **pruébalo de verdad** con un script que simule el flujo (jsdom + un Supabase falso) y revisa visualmente con captura cuando sea interfaz; (c) publica y dime **exactamente qué archivos cambiaron y si debo correr algún SQL en Supabase**.
4. Cada cambio de base de datos va en un archivo `migracion_NN_nombre.sql` **idempotente** (`if not exists`, `drop policy if exists`, `create or replace`), numerado y comentado en español explicando qué hace y que no borra nada. Valida que el SQL parsea antes de dármelo.
5. **No incluyas columnas "heredadas" en un `upsert`** si el objeto local no las carga (ej. la columna vieja `foto`): un upsert que manda `null` en esa columna borra el dato. Un upsert que omite una columna la deja intacta.
6. **No uses `select("*")` pesado en el login.** Carga empleados con una lista de columnas ligeras y deja fotos/archivos pesados para carga diferida. Los módulos de Recorridos y Ventas se cargan **solo cuando se abren** (scripts lazy-load) para que el login sea rápido.
7. Los textos del programa, errores y avisos van en español claro, sin tecnicismos. Si una consulta falla por no haber corrido una migración, el mensaje debe decir "¿ya corriste la migración N en Supabase?".
8. No me pidas ni guardes mi token de GitHub en el código. Para publicar usaré un token fino temporal (permiso *Contents: Read and write* solo al repo) que te pego en el chat y luego borro.

### 1. Stack técnico y despliegue

- Frontend: HTML/CSS/JS **sin frameworks**, la app principal en **un solo `index.html`** (con `pizzip` y `docxtemplater` embebidos para generar Word sin depender de internet). Cliente `@supabase/supabase-js` v2 por CDN (jsdelivr).
- Backend: **Supabase** (Postgres + Auth + Storage + Realtime). Sin servidor propio. Un bucket **privado** llamado `documentos`.
- Publicación: **GitHub Pages** (repo `oropezabigail-afk/RH-Roansa`, rama `main`, raíz). URL: `https://oropezabigail-afk.github.io/RH-Roansa/`.
- Estructura del repositorio:
  - `index.html` (app RH), `firmar.html` (página pública de firma de vales), `manifest.json`, `sw.js`, `icons/` (PWA de la app RH).
  - `recorridos/` → `index.html` (app del supervisor), `recorridos-comun.js`, `recorridos-pdf.js`, `recorridos-admin.js` (módulo del administrador), `sw.js`, `manifest.webmanifest`, iconos.
  - `ventas/` → `index.html` (app del vendedor), `ventas-comun.js` (lógica pura), `ventas-ui.js` (interfaz compartida), `sw.js`, `manifest.webmanifest`, iconos.
  - Archivos `migracion_NN_*.sql` y `schema_rh_roansa.sql`.
- **Cada PWA vive en su propia carpeta con su propio `sw.js` y `manifest.webmanifest`** (`scope` y `start_url` = `./`) para que no choquen con el service worker de la app RH (el `sw.js` de la raíz no se toca).
- Service worker de cada PWA: archivos propios **red primero** (siempre la versión nueva; caché si no hay señal), librerías de CDN **caché primero**, y **nunca cachear `supabase.co`**.
- Librerías por CDN en los módulos: Chart.js 4.4.1 (jsdelivr), jsPDF 2.5.1 (cdnjs), `pizzip@3.1.4` y `docxtemplater@3.37.11` (jsdelivr, solo en la app de Ventas; la app RH ya los trae embebidos).
- Conexión: URL y *publishable key* del proyecto Supabase van en el JS (la llave publishable es pública por diseño; la seguridad la dan RLS y los permisos).
- Publicar: clonar el repo limpio en una carpeta temporal, copiar solo los archivos cambiados, `git commit` con mensaje en español y `git push` a la URL del repo con el token. No dependas de la API de GitHub.

### 2. Marca e identidad visual

- Nombre en dos colores: "ROA" en rojo `#c8202f` + "NSA" en gris oscuro `#231f20`; debajo "SEGURIDAD PRIVADA" en mayúsculas pequeñas con espaciado entre letras.
- Logo: mosaico de cuatro triángulos (rojo `#c8202f` y gris `#c9c9c9`) reutilizado igual en barra lateral, credencial, login, documentos y PDF. Pídeme el archivo de mi logo real al empezar; no inventes uno provisional. Versión "sutil" del logo = misma forma y mismo rojo, solo el gris más claro; nunca cambies la geometría.
- Empresas (datos para contratos y credenciales):
  - **ROANSA**: razón social "PROMOTORA DE SEGURIDAD PRIVADA ROANSA, S.A. DE C.V.", RFC `PSP181226LV3`, registro IMSS `1551980396786268437469`, STPS `AR80365/2022`, escritura `90,554`, color `#c8202f`.
  - **SPG**: "PROMOTORA DE SEGURIDAD PRIVADA SPG, S.A. DE C.V.", RFC `CSP181226N68`, IMSS `Y5058500108`, STPS `AR94020/2022`, escritura `90,555`, color `#1f5fa8`.
  - Dirección fiscal común: Fray Servando Teresa de Mier 840 int. 203, Jardín Balbuena, Venustiano Carranza, CDMX C.P. 15900. Representante legal: Eduardo Romero Suárez. Coordinación: "Coordinación de Factor Humano". Tel. 55 6843 0373.
- Colores por app: RH y Recorridos usan rojo `#C0392B` como principal (Recorridos: verde `#27AE60`, ámbar `#F39C12`, texto `#2C3E50`, fondo `#F8F9FA`); Ventas usa azul marino `#1B4F72` en la barra superior con botones rojos.

### 3. Perfiles, usuarios y permisos por sección

Seis perfiles, guardados en `profiles.rol` (check constraint): `administrador`, `consulta`, `coordinadora`, `auxiliar`, `vendedor`, `supervisor`. **Lo que un perfil no puede ver tampoco lo puede leer de la base de datos ni de Storage** (no basta con ocultar el menú).

| Perfil (`rol`) | Qué ve y edita |
|---|---|
| **Super administrador** (`administrador`, el mío) | **Todo**, ver y editar: Panel, Empleados, Dar de alta, Calendario, Machotes, Inventario, Recorridos, Ventas, Reclutamiento y Usuarios. Es el único con Machotes, Usuarios, respaldo (exportar/importar) y subida de machotes. |
| **Observador** (`consulta`) | Solo **ver** (nada editable): Panel, Empleados, Calendario, Inventario, Recorridos, Ventas y Reclutamiento. No ve Dar de alta, Machotes ni Usuarios. |
| **Coordinadora general** (`coordinadora`) | **Ver y editar**: Panel, Empleados, Dar de alta, Calendario, Inventario, Recorridos y Reclutamiento. No ve Ventas (clientes, contratos ni importes), Machotes ni Usuarios; **sí ve y marca los avisos de Ventas** (caja de notificaciones del Panel). |
| **Auxiliar administrativo** (`auxiliar`) | **Ver y editar**: Panel, Empleados, Dar de alta, Calendario, Inventario y Reclutamiento. No ve Recorridos, Ventas (clientes, contratos ni importes), Machotes ni Usuarios; **sí ve y marca los avisos de Ventas** (caja de notificaciones del Panel). |
| **Ventas** (`vendedor`) | Solo **Ventas** (ver y editar), y solo **sus propios clientes**. Usa la app instalable `ventas/`; si abre la URL de RH se redirige solo. |
| **Supervisor** (`supervisor`) | Solo **Recorridos** (ver y editar), solo lo suyo. Usa la app instalable `recorridos/`; si abre la URL de RH se redirige solo. |

- **Los permisos viven en la tabla `permisos_rol`** (`rol`, `modulo`, `ver`, `editar`) con las secciones `panel, empleados, alta, calendario, machotes, inventario, recorridos, ventas, reclutamiento, usuarios` y el permiso especial **`avisos_ventas`** (ver = ve la caja de avisos de Ventas del Panel; editar = puede marcar sus avisos como vistos; lo tienen administrador, observador [solo ver], coordinadora y auxiliar). Cambiar qué ve un perfil es editar esa tabla en Supabase, sin tocar código. Funciones `SECURITY DEFINER` con `set search_path = public`: `puede_ver(modulo)` y `puede_editar(modulo)`; también `is_admin()`, `es_supervisor()`, `es_vendedor()` y `es_staff()` (administrador u observador).
- **En la app:** al entrar se cargan los permisos del perfil (con un respaldo local idéntico por si la tabla aún no existe). Se oculta del menú lo que no se ve; si alguien intenta abrir una pantalla no permitida se le manda al Panel; cualquier pantalla de una sección donde no hay "editar" se muestra en **solo lectura** (se ocultan botones de editar/crear y subida de archivos). El "solo lectura" se decide por la sección donde estás, no por un rol global. Cada pantalla pertenece a una sección: ficha → empleados; credencial y contrato → dar de alta; vale, autos y uniformes → inventario. Botones condicionados: "+ Dar de alta", "credencial" y "contrato" (sección Dar de alta), "Vale de uniforme" (editar Inventario), "Ir a Machotes" (ver Machotes), caja de notificaciones de Ventas del Panel (ver `avisos_ventas`), "Marcar como vista" (editar `avisos_ventas`), respaldo exportar/importar (solo super administrador), avatar → Usuarios (solo con Usuarios). En la barra lateral aparece "Perfil: <nombre del perfil>". Etiquetas: Super administrador, Observador, Coordinadora general, Auxiliar administrativo, Ventas, Supervisor.
- **Candados en la base de datos:** políticas **restrictivas de lectura** por sección (`empleados`, `antidoping_historial`, `documentos` → empleados/alta; `vacaciones`, `incapacidades` → calendario/empleados; `inventario_items`, `autos` → inventario; `vales`, `vale_firmas` → inventario/empleados; `rutas`, `supervisiones`, `bitacoras_cliente` → recorridos; `clientes_ventas`, `ventas_actualizaciones` → ventas; `notificaciones` → avisos_ventas; `machotes` → machotes/alta/ventas) y políticas **permisivas de escritura** para quien tenga "editar" en la sección (insert/update en esas tablas y en `servicios` para Recorridos; delete solo en vacaciones, incapacidades, inventario y autos). El observador y la coordinadora leen todo Recorridos; el supervisor solo lo suyo; el observador y el administrador leen todo Ventas; el vendedor solo lo suyo. **Storage:** subir/actualizar en `empleados/…` (empleados/alta) y `autos/…` (inventario); leer `ventas/…` solo con Ventas, `recorridos/…` solo con Recorridos, `machotes/*_VENTA.docx` solo con Ventas/Machotes y los demás machotes solo con Machotes/Alta; el supervisor solo `recorridos/<su uid>/…` y el vendedor solo `ventas/<su uid>/…`.
- Para el supervisor, el guardia se elige mediante la función `guardias_para_supervision()` (devuelve solo `id, nombre, area, empresa` de empleados activos, sin salarios/CURP/NSS). `ultima_visita_por_servicio()` devuelve solo servicio y fecha de última visita (de todos los supervisores) para priorizar la ruta.
- Login con correo/contraseña de Supabase Auth. Cada cuenta tiene un renglón en `profiles` (`id` = UID del usuario, `nombre` completo, `rol`, `avatar_path`). El `nombre` es el que aparece en avisos ("Abigail Oropeza acaba de cerrar...").
- Alta de usuario (la hago yo en Supabase): Authentication → Users → Add user (con *Auto Confirm User*) → copiar UID → Table Editor `profiles` (insertar/editar `id`, `nombre`, `rol`). Cambiar permisos = cambiar `rol` (o editar `permisos_rol`). Desactivar = *Ban user*.
- Pantalla **Usuarios** (solo super administrador): lista de cuentas con nombre y perfil, y subida de foto de perfil; la foto se muestra como avatar en la barra lateral (clic en el avatar abre Usuarios).

### 4. Seguridad base (desde el inicio)

- RLS activado en **todas** las tablas. Regla base: cualquier cuenta con sesión lee, solo el super administrador crea/edita/borra con `is_admin()`; encima se aplican los permisos por sección del punto 3.
- El proyecto tiene desactivado "exponer automáticamente nuevas tablas": **cada tabla nueva necesita su propio `grant select, insert, update[, delete] on public.<tabla> to authenticated;`** (y `grant execute` en funciones), además de las políticas. Si no, aparece "permission denied for table X". Cada migración nueva debe incluir sus `grant`.
- Storage `documentos` privado; los archivos se leen con **URLs firmadas** (`createSignedUrl`, y `createSignedUrls` por lote para el directorio, con caché de ~55 min).
- Página pública de firma: acceso solo por token único (`crypto.randomUUID`), sin política `anon` en la tabla real; solo dos funciones RPC `SECURITY DEFINER` muy acotadas (leer el vale de ese token; marcarlo firmado **una sola vez**). La política de Storage para subir el PDF firmado **no hace subconsulta directa** a la tabla protegida: usa otra función `SECURITY DEFINER` que devuelve verdadero/falso, y solo permite escribir en `firmas-publicas/<token>/` mientras no esté firmado.
- Tiempo real: publicar en `supabase_realtime` las tablas que se escuchan (`empleados, vacaciones, incapacidades, inventario_items, autos, vale_firmas, machotes, servicios, notificaciones, clientes_ventas, permisos_rol`).

### 5. App RH (index.html) — módulos

Barra lateral (cada perfil solo ve las secciones que le tocan): **Panel, Empleados, Dar de alta, Calendario, Machotes, Inventario, Recorridos, Ventas, Reclutamiento**. Pie con nombre, perfil y "Cerrar sesión". Todo se sincroniza en vivo con `postgres_changes`.

**5.1 Panel.**
- **Recuadro principal "🔔 Notificaciones" (arriba de todo, borde rojo)**, visible para quien tenga `avisos_ventas` (super administrador, observador, coordinadora general y auxiliar administrativo), con contador: (a) **avisos de Ventas** (tabla `notificaciones`), ejemplo exacto: "Abigail Oropeza acaba de cerrar el cliente Aldisan Logistic. Revisa los datos para la contratación." y para renovaciones "… acaba de renovar el contrato de …". Cada aviso trae un **detalle sin importes** (guardado en la columna `detalle jsonb` por el trigger): personal (guardias y turnos), fecha de inicio y dirección del servicio; **nunca** importes, IVA, semáforo ni datos fiscales. (b) **Contratos que vencen en 30 días o ya vencidos** (cerrados, no indeterminados, sin renovación hecha), obtenidos con la función `renovaciones_por_vencer(dias)` (`SECURITY DEFINER`, valida `avisos_ventas`, sin importes), con días restantes, decisión del cliente ("Dijo que sí", "No renueva (motivo)", "sin decisión") y su personal/dirección. **"Marcar como vista"**: cada persona marca por separado sus avisos (tabla `notificaciones_vistas` con `usuario_id` + `notificacion_id`, RLS: solo los propios); el observador solo los lee. Quien ve la sección Ventas (super administrador, observador) puede abrir la ficha del cliente con un clic; coordinadora y auxiliar solo ven el aviso y su detalle. Se actualiza en vivo.
- Tarjetas: total de empleados activos, bajas, ROANSA, SPG. Botón a la carpeta de Drive.
- Próximos cumpleaños y aniversarios (30 días), recordatorio de pruebas proyectivas (aniversario), antidoping cada 6 meses (30 días), expedientes con documentos pendientes (clic abre la ficha), inventario con stock bajo (≤2 piezas, con etiqueta de empresa), vencimientos de autos (póliza/licencia, 30 días).
- Respaldo: exportar/importar JSON (solo super administrador).

**5.2 Empleados.** Directorio con tarjetas con foto, búsqueda por nombre, filtros por empresa, **servicio** y estatus (Activo/Baja). Fotos en Storage (campo `foto_path`), cargadas por lote con URLs firmadas.
- **Alta en pasos (wizard):** datos generales (nombres y apellidos por separado, puesto, **SERVICIO**, empresa, status, fechas de ingreso/nacimiento, CURP, RFC, NSS, nacionalidad, estado civil, tipo de sangre, domicilio: calle, no. exterior, colonia, CP, estado, país, salario mensual y diario, días de vacaciones, SSPC), checklist de documentos y confirmación.
- **SERVICIO es una lista desplegable (siempre)** cuyas opciones salen de la tabla `servicios` (activos, sin la oficina), que a su vez se alimenta **solo desde Ventas** (ver 7.8). Opción "Sin servicio asignado". Si un empleado trae un nombre viejo que no está en el catálogo, se muestra "Nombre (no está en el catálogo)" sin perderlo. Si el catálogo está vacío, la lista sale vacía con el aviso "Aún no hay servicios en el catálogo. Se dan de alta en Ventas al cerrar un cliente." Se actualiza en vivo cuando cambia `servicios`. **No existe** la función de importar servicios desde las áreas de los empleados.
- **Ficha del empleado** (editable por quien tenga "editar" en Empleados): datos, foto, **documentos del expediente** (archivos reales en Storage; ver/reemplazar/descargar; lista fija: Ficha técnica, Ficha de identificación, Solicitud de empleo, Acta de nacimiento, Comprobante de estudios, Cartilla, Comprobante de domicilio, INE, CURP, Constancia de situación fiscal, Número de seguridad social, Estado de cuenta, Estudio socioeconómico, Prueba antidoping, Cartas de recomendación, Antecedentes no penales [opcional], Alta IMSS, Pruebas proyectivas, Contrato a prueba, Contrato indeterminado), **historial de cambio de empresa** (comentario obligatorio + fecha), **historial de antidoping**, vigencia de credencial (editable), vacaciones, incapacidades y sus vales.
- Baja de empleado con fecha y motivo (no se borra).

**5.3 Credencial (gafete).** Frente y reverso listos para imprimir en 5.5"×8.5": logo, razón social, foto, nombre, puesto, empresa, folio, vigencia (mes/año); reverso con datos de identificación, SSC/expediente, coordinación, teléfono y **línea de firma física justo arriba del pie** con espacio suficiente.

**5.4 Machotes y contratos (Word).**
- Pantalla Machotes (solo super administrador) con **tres machotes por empresa** (ROANSA y SPG): *Contrato a prueba*, *Contrato indeterminado* y *Contrato de venta (cliente)*. Se suben como `.docx` con variables `{{variable}}`, se guardan en Storage (`machotes/<EMPRESA>_<TIPO>.docx`, tipos `PRUEBA`, `INDETERMINADO`, `VENTA`) y se registran en la tabla `machotes` (`id = EMPRESA_TIPO`, `empresa`, `tipo`, `storage_path`, `nombre_original`). Botones: subir, descargar el actual, "usar ejemplo"/"descargar plantilla de ejemplo" (no aplican al de venta).
- Variables de empleado: nombre, nombres, apellidos, curp, rfc, nss, puesto, area, contrato, fecha_ingreso, fecha_contrato, fecha_termino_prueba (+30 días), fecha_nacimiento, edad, nacionalidad, estado_civil, calle, no_exterior, colonia, cp, estado, pais, salario_mensual, salario_diario, salario_mensual_letra, salario_diario_letra (monto en letra: "… PESOS 00/100 M.N."), dia, mes, mes_num, anio, id_contrato (CTR-ROA-AAAA-0001 / CTR-SPG-…), empresa_nombre, empresa_rfc, empresa_imss, empresa_stps, empresa_escritura, empresa_direccion, representante.
- Variables del contrato de venta (las llena Ventas): empresa_nombre, empresa_rfc, empresa_escritura, empresa_direccion, representante, cliente_nombre, contratante_nombre, contratante_rfc, contratante_domicilio, tipo_persona, servicio, direccion_servicio, direccion_fiscal, contacto_nombre, contacto_correo, contacto_telefono, sitio_web, importe_sin_iva, iva, importe_total, importe_total_letra, importe_sin_iva_letra, num_guardias, productos, turnos, fecha_inicio, fecha_fin ("INDETERMINADO" si aplica), vigencia, fecha_cierre, dia, mes, mes_num, anio; **personas físicas** `pf_nombre, pf_domicilio, pf_colonia, pf_alcaldia, pf_cp, pf_estado, pf_actividad, pf_rfc, pf_profesion, pf_email, pf_tel, pf_movil, pf_movil2`; **personas morales** `pm_razon_social, pm_representante, pm_domicilio, pm_colonia, pm_alcaldia, pm_cp, pm_estado, pm_rfc, pm_email, pm_email2, pm_tel, pm_movil, pm_movil2, pm_actividad, pm_fecha_constitucion, pm_notaria, pm_testimonio, pm_registro_publico, pm_poder`. Las variables del tipo que no aplica salen vacías. Docxtemplater con delimitadores `{{ }}`, `paragraphLoop`, `linebreaks` y `nullGetter` que devuelve texto vacío.
- Vista "Contrato" de empleado (sección Dar de alta): elijo tipo (prueba/indeterminado) y fecha; genera y descarga el Word con el machote de su empresa; guarda `fecha_contrato`, `id_contrato` y `tipo_contrato`. Quien no ve Machotes recibe el aviso "Pídele a la administradora que cargue el machote" si falta uno.

**5.5 Calendario.** Calendario mensual con vacaciones e incapacidades (periodos por empleado, con motivo en incapacidades), cumpleaños y aniversarios; listas de vacaciones e incapacidades.

**5.6 Inventario** (pestañas Uniformes, Complementos, Antidoping, Autos).
- Catálogo fijo: PANTALÓN COMANDO NEGRO; PANTALÓN COMANDO GRIS C/SINTILLO; PLAYERA TIPO POLO GRIS; PLAYERA MANGA LARGA ROJA CON LOGOS; CAMISOLA BLANCA; CHAMARRA ROMPEVIENTOS NEGRA; CHAMARRA DESMONTABLE NEGRA; CHALECO NEGRO CON GRIS; CHALECO NEGRO TÁCTICO; GORRA NEGRA y GORRA ROJA (talla ÚNICA); CORBATA NEGRA (ÚNICA); BOTA TÁCTICA NEGRA. Algunas sin bordado. Complementos: FORNITURA, PR-24, GAS PIMIENTA, MANGA IMPERMEABLE, BOTAS IMPERMEABLES, LÁMPARA DE MANO, PARRILLA ELÉCTRICA, HORNO DE MICROONDAS. Antidoping: KIT DE PRUEBA ANTIDOPING (talla N/A).
- Talla y estado (NUEVO/USADO). **Camisola blanca con tallas 32,34,…,50.**
- **Stock separado por empresa (ROANSA/SPG)** solo para playeras, camisola y chamarras (columna `empresa`, '' para lo compartido). Restricción única `(categoria, tipo, talla, estado, empresa)`. Si ya existe stock sin empresa para esa prenda/talla/estado (datos viejos), el sistema usa ese renglón como respaldo (`empresaEfectivaInventario`) para no bloquear vales.
- **Ajustes de cantidad con función atómica de Postgres** `ajustar_inventario(p_categoria,p_tipo,p_talla,p_estado,p_delta,p_empresa default '')` con `insert … on conflict … do update set cantidad = greatest(cantidad + delta, 0)`. Nunca leer-y-escribir desde el navegador.
- Alertas de stock bajo (≤2) en el Panel.
- **Autos (flotilla):** ficha con placas, marca/modelo y asignado a; documentos fijos **por año** (Contrato de arrendamiento, Factura 1-3, Póliza anual, Tenencia 1-2, Verificación 1-2, Factura de mantenimiento 1-4, Tarjeta de circulación, Licencia de conducir) con posibilidad de agregar años anteriores; Póliza anual y Licencia llevan fecha de vencimiento (alerta a 30 días en el Panel); hasta **10 fotos por auto** (máximo aplicado de verdad).

**5.7 Reclutamiento.** Sección nueva del menú. De momento solo una pantalla "Esta sección se está preparando" (vacantes, candidatos y seguimiento de contratación se construirán más adelante). Ya respeta permisos: el Observador la ve; la Coordinadora general y la Auxiliar administrativa la ven y editan.

**5.8 Vales de uniforme con firma digital.**
- Al entregar uniforme/equipo: vale con folio, fecha, empleado, servicio, artículos y cantidades; **descuenta inventario con la función atómica** (usa la empresa del empleado para las prendas por empresa).
- **Liga única de firma**: se copia y se envía (WhatsApp). Abre `firmar.html` (sin cuenta): resumen del vale, recuadro para firmar con dedo/mouse, confirmar. Se genera un **PDF** (vale + firma, con logo sutil arriba) que se guarda en Storage; el vale queda "firmado digitalmente" con fecha/hora; la liga **solo sirve una vez**.
- Estado en la ficha del empleado: sin liga / liga enviada esperando firma / firmado digitalmente (botón para ver el PDF).

### 6. Recorridos (app instalable del supervisor + módulo dentro de RH)

**6.1 Base de datos (migración 18).** Tablas con `grant` + RLS: `servicios` (`id text`, `nombre` único, `direccion`, `lat`, `lng`, `es_oficina` [índice único parcial: una sola oficina], `activo`; todos leen; escriben el super administrador y quien edite Recorridos), `rutas` (única por `supervisor_id + fecha`; `hora_inicio`, `hora_fin`, `duracion_min`, `paradas jsonb`), `supervisiones` (servicio, supervisor, guardia/empleado, `fecha`, `fecha_dia`, `score`, `ok`, `prevencion`, `atencion`, `section_scores`, `answers`, `notes`, `obs_general`, `fotos`, `firma_path`), `bitacoras_cliente` (servicio, supervisor, contacto nombre/puesto, motivo, comentarios del cliente, acuerdos, calificación 1–5, fotos, firma). Cada supervisor ve y escribe solo lo suyo; quienes ven Recorridos (administrador, observador, coordinadora) leen todo.

**6.2 App del supervisor (`recorridos/`)**, móvil, máx. 480 px, login propio (cada supervisor con su correo; roles permitidos supervisor y administrador), botón "Instalar app" y tip para iPhone ("Compartir → Agregar a pantalla de inicio"), banner sin conexión, barra inferior (Mi ruta / Historial / Salir).
- **Mi ruta de hoy / planeación:** horario por defecto **9:00 a 16:00**, **~1 hora por servicio** (configurable), sale de la **oficina** (servicio marcado `es_oficina`). Casillas de servicios con "días desde la última visita". El planificador elige los servicios y los ordena **del más cercano al más lejano con un orden óptimo**: distancia haversine × 1.35 a 22 km/h; selección voraz con bonus por días sin visita (`min(días,15) × 2 min`); orden exacto con Held-Karp hasta 12 paradas y NN + 2-opt en más; programación hora por hora dentro del horario. Se guarda en `rutas` (upsert por supervisor+fecha). "Recalcular pendientes".
- **Google Maps:** botones que abren la ruta completa o cada tramo en Google Maps (`https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=…&destination=…&waypoints=a|b`, máx. 9 paradas por enlace; si hay más se divide en tramos), "Navegar" a cada parada y "Ver en mapa". Solo entran a la ruta los servicios con ubicación.
- **Tarjeta por parada:** Navegar / Visitar / Otra visita; al visitar se marca *check* con hora (`estado:"visitado"`, `check_at`). En cada parada se elige **"Supervisión al guardia"** o **"Bitácora con cliente"**; se puede hacer varias visitas por parada.
- **Supervisión al guardia:** selección del guardia (buscador + lista de `guardias_para_supervision`, agrupados "De este servicio" y "Otros empleados"; los nombres vienen de los empleados registrados en RH, el servicio viene del catálogo de servicios). Checklist de **7 secciones** con respuestas de 4 botones (OK / Prevención / Atención / N/A) y observación obligatoria al elegir Prevención/Atención:
  1. 👔 Uniforme y presentación (Camisa reglamentaria; Pantalón reglamentario; Botas o zapatos de trabajo; Cinturón y hebilla; Gorra o casco; Chaleco/chaqueta; Presentación personal) + **foto del guardia con uniforme**.
  2. 🔦 Equipo y herramientas (Radio de comunicación; Linterna; Credencial de identificación; Teléfono o medio de comunicación; Botón de pánico).
  3. 🏠 Área de trabajo / Caseta (Caseta limpia y ordenada; Sin cables conectados sin uso; Iluminación funcionando; Sin alimentos o bebidas a la vista; Sin uso de celular personal; Extintor visible y vigente; Señalética de emergencia) + **foto del área de trabajo**.
  4. 📋 Bitácora y registros (Bitácora actualizada; Letra legible sin enmendaduras; Registro de ingreso/egreso de vehículos; Registro de visitas y proveedores; Registro de personal de limpieza; Documentos anteriores archivados).
  5. 🚪 Control de accesos (Pide identificación; Solicita autorización; Portón/puerta en buen estado; No permite acceso no autorizado; Cámaras visibles y operando; Conoce accesos alternativos).
  6. 🚶 Recorridos y verificaciones (Recorridos periódicos mínimo cada hora; Verifica áreas comunes/bodegas/pasillos; Reporta novedades; Conoce puntos de vulnerabilidad; Verifica eléctrico y cuarto de máquinas; No duerme en puesto activo).
  7. 🧠 Protocolos y conocimiento (Protocolo de incendio; de sismo; de robo/asalto; Números de emergencia; Actitud correcta; Estado físico y mental adecuado).
  Cada indicador lleva título y descripción corta. Fotos tras las secciones 1 y 3 (comprimidas en el celular). **Autoguardado** del borrador en `localStorage` por 12 h.
- **Puntaje:** OK = 100, Prevención = 50, Atención = 0, **N/A se excluye**. Puntaje por sección y global = `(ok×100 + prev×50) / (evaluados×100)` redondeado; semáforo de color por puntaje.
- **Reporte/dashboard:** gráfica **radar** por sección (Chart.js), métricas (puntaje, OK, Prevención, Atención), detalle por sección con barras y observaciones, **observación general**, **firma de enterado** del guardia (canvas táctil) y evidencia fotográfica. **PDF** (jsPDF, compatible con iOS) con logo, datos, radar, secciones, observaciones, fotos y firma. Al guardar: sube fotos y firma a Storage (`recorridos/<uid>/<fecha>/<id>_…`), inserta en `supervisiones` y marca la parada como visitada.
- **Bitácora con cliente:** contacto (nombre y puesto), motivo (lista), comentarios del cliente, acuerdos, calificación 1–5 estrellas, hasta 3 fotos y firma del cliente; PDF.
- **Historial:** pestañas Supervisiones y Bitácoras con filtros, detalle y PDF.
- **Ya no se guarda nada en Google Sheets**; todo vive en Supabase.

**6.3 Módulo "Recorridos" dentro de RH (`recorridos-admin.js`, carga diferida).** Lo ven y editan el super administrador y la coordinadora general; el observador lo ve en solo lectura. Pestañas:
- **Gráficos** (por fechas y por servicios): KPIs (supervisiones, puntaje promedio, bitácoras, calificación promedio…), líneas+barras por día/semana/mes, barras de puntaje por servicio, radar por sección, dona de respuestas, visitas apiladas por servicio, tabla de indicadores con más fallas, mapa de calor servicio × sección. Filtros de fecha/servicio/supervisor.
- **Historial** unificado (supervisiones + bitácoras) con detalle y PDF.
- **Servicios y ubicaciones:** el catálogo se **alimenta solo desde Ventas** (al cerrar un cliente); aquí se **revisa y completa la ubicación**: edición en línea de nombre, dirección, coordenadas y activo; **Ubicar** (geocodifica con Nominatim/OpenStreetMap, país MX), **Ver en mapa**, **Guardar**, "Ubicar todos los que faltan", agregar servicio manual y **agregar la oficina (punto de salida)**. Acepta coordenadas pegadas o un link largo de Google Maps. Al guardar se refresca la lista desplegable de Empleados. En solo lectura se muestran los datos con los controles desactivados y un aviso.
- Lectura paginada (`.range`) para no perder registros.

### 7. Ventas (app instalable del vendedor + módulo dentro de RH)

Un mismo módulo de interfaz (`ventas-ui.js`, con lógica en `ventas-comun.js`) se usa en la app del vendedor (`ventas/`, con login propio; roles permitidos vendedor, administrador y observador) y dentro de RH (menú **Ventas**). Cada vendedor ve solo sus clientes; el super administrador y el observador ven todos (el observador sin botones de editar).

**7.1 Base de datos (migración 19).** `clientes_ventas` (un renglón = un contrato; los campos listados abajo), `ventas_actualizaciones` (historial de cambios de precio/elementos), `notificaciones`. RLS: vendedor ve/crea/edita lo propio; staff ve todo; administrador edita todo. Triggers `SECURITY DEFINER`: al pasar a `cerrado` (alta o renovación) crea la notificación para RH **y hace upsert del servicio en `servicios`** (nombre, dirección, lat, lng; reactiva si estaba inactivo).

**7.2 Pantalla inicial:** abre con el botón grande rojo **"➕ Dar de alta nuevo cliente"**, KPIs (contratos vigentes, guardias vendidos, facturación mensual sin IVA, prospectos, renovar en 30 días) y pestañas **Clientes / Renovaciones**.

**7.3 Lista de clientes (un renglón por cliente = su contrato más reciente):** **el nombre del SERVICIO en grande**; debajo, en pequeño, **cliente · vendedor · número de guardias**; punto de semáforo de color; a la derecha importe sin IVA y etiqueta de vigencia (Prospecto / Vigente con fecha / Vence en N d / Vencido hace N d / Indeterminado / Renovado); etiqueta "Contrato N" si ya se renovó. Filtros: búsqueda, estatus, semáforo y vendedor (staff).

**7.4 Formulario de alta/edición** (secciones):
1. **Fechas:** fecha de prospección (por defecto hoy) y **fecha de cierre** (opcional). Al capturar el cierre el cliente queda **CERRADO**, se avisa a RH y el servicio entra al catálogo; sin cierre queda como *prospecto*. Un cliente ya cerrado exige fecha de cierre.
2. **Servicio y cliente:** empresa que contrata (ROANSA/SPG), **nombre del servicio** (alimenta Empleados y Recorridos), nombre del cliente, contacto (nombre, correo, teléfono, sitio web), **dirección del servicio** (texto) con botón **"📍 Ubicar dirección"** (Nominatim; acepta coordenadas o link de Google Maps; si no se ubicó, se intenta al guardar), **dirección fiscal de facturación**.
3. **Importe y producto vendido:** importe mensual del contrato con selector "antes de IVA / con IVA incluido" y **desglose automático** (IVA 16%: sin IVA, IVA, total). **Producto vendido** = una o más líneas de **número de guardias + turno**; turnos en lista: `12 X 24`, `12 X 12`, `24 X 24`, `12 X 36`, `48 X 48`, `48 X 48 X 72`, `24 X 48`. Botón "+ Agregar otro producto". El campo de turno debe verse igual que el de guardias (grid con `minmax(0,1fr)`, mismo alto y estilo de input).
4. **Semáforo (solo colorea, nunca divide la facturación):** precio por guardia = **importe sin IVA ÷ total de guardias**. **Rojo** menos de $23,000 (ej. 21,000); **Amarillo** de $23,000 a $24,999.99; **Verde** desde $25,000. Se ve en vivo en el formulario, en la lista y en la ficha.
5. **Periodo del contrato:** inicio = **fecha de cierre por defecto** (se sincroniza mientras no lo cambie a mano). Término: **"Por duración" o "Indeterminado"**; la duración se captura con tres listas desplegables: **días 0–30, meses 0–12, años 0–12**, y la **fecha de término se calcula sola** = inicio + duración − 1 día (ej. 1-ene + 1 año = 31-dic; si el mes destino es más corto se ajusta al último día). Se muestra "Termina el … ".
6. **Origen del cliente:** lista (Recomendación exterior, Recomendación interior, Redes sociales, Sitio web, Networking) y **subida del PDF del estudio de vulnerabilidad** (Storage `ventas/<uid del vendedor>/<id>/estudio_vulnerabilidad_….pdf`, con enlace "Abrir PDF" firmado).
7. **Datos del contratante (para el contrato):** selector **Persona moral / Persona física**.
   - Física (2.x): 2.1 Nombre, 2.2 Domicilio, 2.3 Colonia, 2.4 Alcaldía o municipio, 2.5 C.P., 2.6 Estado, 2.7 Actividad principal, 2.8 RFC, 2.9 Profesión, 2.10 E-mail, 2.11 Tel, 2.12 Móvil, 2.13 Móvil 2.
   - Moral (3.x): 3.1 Razón o Denominación Social, 3.2 Nombre del representante legal, 3.3 Domicilio, 3.4 Colonia, 3.5 Alcaldía o municipio, 3.6 C.P., 3.7 Estado, 3.8 RFC, 3.9 E-mail 1, 3.10 E-mail 2, 3.11 Tel, 3.12 Móvil, 3.13 Móvil 2, 3.14 Actividad principal, 3.15 Fecha de Constitución, 3.16 Notaría/Correduría, 3.17 No. de Testimonio, 3.18 Registro Público, 3.19 Poder Representantes Legales.
   Se guardan en el JSON `contratante` y alimentan las variables `pf_*` / `pm_*` del machote.
- Validación **para cerrar**: importe, al menos un producto con guardias y turno, inicio, duración o indeterminado, y dirección del servicio.

**7.5 Ficha del cliente:** título grande = **nombre del servicio**; debajo cliente · vendedor · estatus · empresa · "Contrato N de M". Botones: **Editar datos**, **💲 Actualizar precio / elementos**, **📄 Generar contrato (Word)**, **📑 Duplicar cliente (nuevo servicio)**. Tarjetas: semáforo, contrato (vendedor, fechas, importes, producto, inicio, término, vigencia, estado), cliente y servicio (contacto, dirección, "Ver en mapa", dirección fiscal, origen, estudio PDF), contratante (con los campos numerados), renovación y **línea de tiempo**.

**7.6 Renovación (todo bajo el MISMO cliente, como línea de tiempo; nunca aparece como cliente nuevo).** En la ficha del contrato vigente: **"¿Renovar contrato?" Sin decisión / Sí / No**.
- **No:** lista "¿Por qué no se renueva?" (Mal servicio, Término de servicio, Costos, Cambio de proveedor, El cliente cierra operaciones, Cambio de administración del cliente, Contrató seguridad interna, Otro + texto). Se guarda la decisión y el motivo.
- **Sí:** pregunta **"¿Se confirman los mismos datos?"**.
  - **Sí, todo igual:** pantalla corta donde solo se captura nuevo importe, número de guardias/turnos y nuevo periodo (inicio = día siguiente al término anterior).
  - **No:** se abre el formulario completo precargado con los datos anteriores, **sin fecha de prospección ni de cierre**.
- La renovación crea un contrato nuevo ligado al anterior (`renovacion_de` / `renovado_en`, `tipo_registro='renovacion'`, estatus cerrado) que **conserva al vendedor original**; el anterior queda marcado como renovado. Notifica a RH ("… acaba de renovar el contrato de …").
- **Línea de tiempo:** contrato inicial, renovaciones, **actualizaciones de precio/elementos con fecha, importes antes→después, guardias antes→después y razón**, y la decisión de "No renueva" con su motivo; se puede abrir un contrato anterior (con aviso "contrato anterior" y enlace al actual).
- **Actualizar precio y número de elementos** (si dentro del contrato hay un incremento o cambio): captura nuevo importe, guardias/turnos, fecha y **razón obligatoria**; guarda registro en `ventas_actualizaciones` y actualiza el contrato y su semáforo. Solo en el contrato vigente.

**7.7 Duplicar cliente.** Botón en la ficha: abre el formulario "Nuevo servicio para [cliente]" copiando **solo los datos generales** (nombre del cliente, contacto, correo, teléfono, sitio web, dirección fiscal, empresa, tipo y datos del contratante, origen). El nombre del servicio, dirección/ubicación, importe, productos, periodo, fechas y estudio se capturan de cero. Crea un servicio/contrato nuevo e independiente (con su propio semáforo, renovaciones y alta en el catálogo al cerrarse) para clientes con varios servicios.

**7.8 Flujo de servicios (fuente única).** Los servicios se **dan de alta solo en Ventas**. Al cerrar un cliente, el trigger crea/actualiza el servicio (nombre, dirección, coordenadas) en `servicios`; de ahí salen (1) la lista desplegable SERVICIO de Empleados, (2) los servicios y ubicaciones de Recorridos y la ruta del supervisor, y (3) los nombres en los gráficos. Así no hay nombres escritos distintos.

**7.9 Contrato (Word).** "Generar contrato" descarga `machotes/<EMPRESA>_VENTA.docx` de la empresa que contrata, lo rellena con las variables del punto 5.4 y lo entrega como `Contrato_<cliente>.docx` (guarda `contrato_generado_at`). Si no hay machote, avisa que el super administrador debe subirlo en Machotes.

**7.10 Notificaciones a RH.** Al cerrar un cliente o renovar, llega el aviso en el Panel a quien tiene `avisos_ventas` (super administrador, observador, coordinadora general y auxiliar administrativo; ver 5.1), para que puedan contratar al personal del servicio. Aviso de renovación a **30 días** de la fecha de término de cada contrato (con la decisión registrada).

**7.11 Pendiente futuro (no construir hasta que lo pida):** reporte de gráficos sencillos y KPIs de vendedores según las metas de venta y de tiempo que defina la empresa (metas en pesos/guardias/contratos por periodo, días de prospección a cierre, semáforo, origen, renovaciones y motivos de no renovación). Los datos para calcularlo ya se capturan.

### 8. Módulo Estado de fuerza (asistencia diaria)

**8.1 Qué es.** Un estado de fuerza **por día** de todo el personal activo, separado por empresa (ROANSA y SPG), que termina en un **texto formateado para WhatsApp**. Vive como pestaña "Estado de fuerza" en la app de RH y como app instalable aparte (`estado-fuerza/`, mismo patrón que Ventas y Recorridos). Archivos: `estado-fuerza-comun.js` (lógica y texto, `window.EF`) y `estado-fuerza-ui.js` (`EstadoFuerzaUI.mount(host,{sb,user,puedeEditar})`).

**8.2 Base de datos (migración 21).** `empleados.tipo_personal` (guardia / comodin / administrativo / campo; por defecto guardia). `estado_fuerza_registros` (única por `fecha + empleado_id`; solo hay fila cuando hay algo que anotar; estatus presente, falta, descanso, permiso, retardo, capacitacion, doblete; `servicio` del día, `horas` 12/24 solo en doblete, `cubre_empleado_id/cubre_nombre/cubre_servicio`, `nota`, `origen` manual|reloj y `hora_registro` reservados para el reloj checador). `estado_fuerza_vacantes` (tipo actual|proxima, empresa, servicio, turno, cantidad, motivo cambio|servicio_nuevo, fecha_estimada, nota, `activa`; se cierra con "Cubierta", sin borrar). Función `SECURITY DEFINER estado_fuerza_plantilla(fecha)`: entrega solo id, nombre, puesto, área, empresa, tipo y si ese día tiene incapacidad o vacaciones en Calendario (así el supervisor no necesita acceso a Empleados ni ve salarios o CURP). No hay botones ni políticas de borrado.

**8.3 Reglas.** Vacaciones e incapacidades vienen del Calendario y están **bloqueadas** (el Calendario manda aunque haya captura). Se puede marcar: falta, descanso, permiso, retardo, capacitación y doblete (12 o 24 h; anota quién lo hace, a quién cubre y en qué servicio). Cada empleado puede indicar el **servicio donde está ese día** (coberturas/refuerzos). Los guardias se agrupan por su SERVICIO; comodines, administrativos y de campo salen en secciones aparte (COMODINES, ADMINISTRATIVO, CAMPO) y un comodín puesto en un servicio cuenta ahí. Conteo "presentes/plantilla": presente, retardo y doblete cuentan como presentes; descanso no entra a la plantilla.

**8.4 Texto de WhatsApp.** Encabezado `*ESTADO DE FUERZA* dd/mm/aaaa`; luego `*EMPRESA*`, y por cada servicio `*Servicio*` con la lista de su personal: solo el nombre si tiene asistencia, o con su incidencia entre paréntesis (`- Nombre (INCAPACIDAD)`, `(RETARDO)`, `(CAPACITACIÓN)`, `(DOBLETE 12h, cubre a X en Servicio)`, `(REFUERZO, de Servicio)`). Sin conteos ni totales; los que están de descanso no se anotan. Al final `*VACANTES ACTUALES*` y `*PRÓXIMAS VACANTES*` (solo si hay). "ADMINISTRATIVOS" y "COMODINES" son opciones más de la lista SERVICIO de Empleados y sale como un servicio más. Motivos de vacante: cambio, servicio nuevo, posición descubierta (migración 22). Botones Copiar y Abrir en WhatsApp. **Nuevo día en blanco:** al generar, copiar/enviar el texto y salir de esa pantalla, el estado pasa al día siguiente con todos presentes (el día anterior queda como historial y se puede consultar con ‹); las vacantes siguen activas hasta marcarlas como cubiertas; vacaciones e incapacidades siguen viniendo del Calendario.

**8.5 Permisos (`estado_fuerza` en `permisos_rol`).** Super administrador, coordinadora general y **supervisor** ven y editan; el observador solo ve; el auxiliar administrativo y ventas no lo ven. El supervisor entra directo a `estado-fuerza/` y ya no usa Recorridos (se puede devolver cambiando su fila en `permisos_rol`).

**8.6 Pendiente futuro (no construir hasta que lo pida):** reloj checador, app aparte descargable en los equipos de los guardias; llenará retardos y faltas con `origen = 'reloj'` y `hora_registro`.

### 8. Orden recomendado de construcción

1. Proyecto Supabase + `schema_rh_roansa.sql` (profiles, empleados, documentos, vacaciones, incapacidades, inventario_items, autos, antidoping_historial, vales, machotes) con RLS, `is_admin()`, grants y bucket `documentos` + políticas de Storage (migración 04).
2. App RH: login, perfiles, Empleados (alta, ficha, documentos en Storage, fotos), Panel, Calendario.
3. Inventario con función atómica; vales; firma digital pública (migraciones 11–13); autos; credencial; machotes y contratos Word (migración 14); tipo de sangre; `foto_path` y fotos por lote; inventario por empresa y tallas de camisola (16–17).
4. Migración 18 (rol supervisor, servicios, rutas, supervisiones, bitácoras, funciones, políticas restrictivas) → app `recorridos/` → módulo de Recorridos dentro de RH.
5. Migración 19 (rol vendedor, ventas, notificaciones, triggers, políticas) → módulo y app `ventas/` → notificaciones del Panel → machote de venta → lista desplegable SERVICIO en Empleados.
6. Migración 20 (perfiles coordinadora y auxiliar, tabla `permisos_rol`, funciones `puede_ver/puede_editar`, políticas de lectura restrictivas y de escritura por sección, Storage por carpeta) → menú, pantallas y botones según permisos → sección Reclutamiento (pantalla provisional).
7. Pruebas automatizadas, revisión visual con capturas, publicación en GitHub Pages, y checklist de seguridad y respaldos.

### 9. Lecciones que ya aprendimos (para no repetir errores)

- Un `upsert` que incluye una columna heredada con `null` borra datos (pasó con `foto`). Migrar fotos a Storage conservando `foto_path`; no mandar `foto` en el upsert.
- Cargar empleados con columnas ligeras; las fotos por `createSignedUrls` en lote; el directorio debe abrir rápido.
- Tablas nuevas sin `grant` dan "permission denied" aunque tengan RLS bien. Incluir `grant` en cada migración.
- Después de partir inventario por empresa, el stock viejo (empresa '') bloqueó vales: mantener el respaldo `empresaEfectivaInventario`.
- Los `sw.js`/`manifest` de cada PWA deben vivir en su carpeta; copiar uno sobre el de la raíz rompe la app RH.
- Los scripts de módulos pesados se cargan solo al abrir su pantalla.
- Los permisos se guardan en una tabla (`permisos_rol`) y se aplican **tanto en la pantalla como en la base de datos**; ocultar un botón nunca es suficiente. Las políticas restrictivas de lectura se suman a las existentes (no hace falta conocer sus nombres), y las de escritura por perfil se agregan como políticas permisivas adicionales.
- En pruebas con jsdom: no hay `matchMedia` ni `canvas`, los arreglos de otro "realm" se comparan con `JSON.stringify`, y las excepciones en listeners son asíncronas (registrar avisos en vez de lanzar). Usar `matchMedia` de forma defensiva en el código real.
- El token de GitHub nunca va en el código; se pega en el chat solo para publicar y se borra después.

### 10. Entrega

Cuando termines cada bloque: dime qué archivos cambiaron, qué migración SQL debo correr (en orden), cómo lo pruebo paso a paso y qué supuestos tomaste. Al final entrégame el `schema` completo, todas las migraciones, un checklist de seguridad/respaldos y las instrucciones para crear usuarios y asignar perfiles.

---

## Notas para ti, Abigail (no forman parte del prompt)

- Guarda este archivo. Para recrear la plataforma en un proyecto nuevo, pega solo el bloque "Mensaje para copiar y pegar".
- Lo único que debes cambiar en un proyecto nuevo es la URL y la *publishable key* de Supabase, y subir tu logo real.
- Esta versión reemplaza a `Prompt_Maestro_App_RH.md` y a la v2: ya incluye Recorridos, Ventas, los seis perfiles con permisos por sección (Super administrador, Observador, Coordinadora general, Auxiliar administrativo, Ventas y Supervisor), Reclutamiento, las notificaciones, el machote de venta, la renovación como línea de tiempo, el duplicado de cliente y la lista desplegable de SERVICIO.
