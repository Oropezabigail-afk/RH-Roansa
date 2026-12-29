/* ROANSA · Estado de fuerza — pantalla.
   Se usa en la app de RH y en la app instalable estado-fuerza/.
   Uso: EstadoFuerzaUI.mount(elemento, { sb, user:{id,nombre}, puedeEditar:true|false }) */
(function(root){
  "use strict";
  var EF = root.EF;
  var X = null;
  var S = null;
  var recarga = null;

  function esc(s){ return String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
  function $(sel){ return S.host.querySelector(sel); }
  function $$(sel){ return Array.prototype.slice.call(S.host.querySelectorAll(sel)); }
  function val(sel){ var e = $(sel); return e ? String(e.value).trim() : ""; }
  function msg(t, error){ var el = $("#ef-msg"); if(!el) return; el.style.color = error ? "#C0392B" : "#1e8a4c"; el.textContent = t || ""; }

  function css(){
    if(document.getElementById("ef-css")) return;
    var st = document.createElement("style"); st.id = "ef-css";
    st.textContent =
".ef{max-width:1000px;margin:0 auto;color:#2C3E50;font-family:inherit;} .ef *{box-sizing:border-box;}" +
".ef h2{margin:4px 0 4px;font-size:22px;} .ef .sub{color:#5D6D7E;font-size:13.5px;margin:0 0 12px;}" +
".ef-bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px;}" +
".ef-bar input[type=date],.ef-bar select,.ef-bar input[type=search]{padding:9px 10px;border:1px solid #D5D8DC;border-radius:8px;font-size:14px;background:#fff;font-family:inherit;color:#2C3E50;}" +
".ef-btn{border:none;border-radius:9px;padding:10px 15px;font-size:14px;font-weight:700;cursor:pointer;background:#2C3E50;color:#fff;font-family:inherit;} .ef-btn.red{background:#C0392B;} .ef-btn.green{background:#27AE60;} .ef-btn.ghost{background:#fff;color:#2C3E50;border:1px solid #D5D8DC;} .ef-btn.sm{padding:6px 10px;font-size:12.5px;} .ef-btn:disabled{opacity:.55;cursor:default;}" +
".ef-tabs{display:flex;gap:6px;margin:6px 0 12px;flex-wrap:wrap;} .ef-tabs button{border:none;background:#eef1f2;border-radius:99px;padding:8px 16px;font-weight:700;font-size:13.5px;cursor:pointer;font-family:inherit;color:#2C3E50;} .ef-tabs button.on{background:#C0392B;color:#fff;}" +
".ef-card{background:#fff;border:1px solid #E5E8E8;border-radius:12px;padding:12px 14px;margin-bottom:12px;box-shadow:0 1px 4px rgba(0,0,0,.05);}" +
".ef-emp{display:flex;justify-content:space-between;align-items:baseline;border-bottom:2px solid #C0392B;margin:18px 0 8px;padding-bottom:4px;} .ef-emp b{font-size:17px;letter-spacing:.5px;} .ef-emp span{font-size:13px;color:#5D6D7E;font-weight:700;}" +
".ef-grp{display:flex;justify-content:space-between;align-items:center;font-weight:800;margin-bottom:6px;} .ef-grp small{font-weight:700;color:#5D6D7E;}" +
".ef-row{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 6px;border-top:1px solid #f0f2f3;font-size:14px;} .ef-row.can{cursor:pointer;} .ef-row.can:hover{background:#fafbfb;} .ef-row .n{font-weight:600;} .ef-row .p{font-size:12px;color:#7f8c8d;}" +
".ef-pill{display:inline-block;font-size:11px;font-weight:800;padding:3px 9px;border-radius:99px;background:#e6f6ec;color:#1e8a4c;white-space:nowrap;} .ef-pill.warn{background:#fff3df;color:#b9770e;} .ef-pill.bad{background:#fbe5e2;color:#C0392B;} .ef-pill.info{background:#e8f0fa;color:#2a5d9f;} .ef-pill.gris{background:#eef1f2;color:#5D6D7E;}" +
".ef-edit{background:#f6f7f8;border-radius:10px;padding:10px 12px;margin:4px 0 8px;} .ef-edit .g{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:8px;}" +
".ef-f label{display:block;font-size:11px;font-weight:700;color:#5D6D7E;margin:6px 0 2px;text-transform:uppercase;} .ef-f input,.ef-f select,.ef-f textarea{width:100%;padding:9px 10px;border:1px solid #D5D8DC;border-radius:8px;font-size:14px;background:#fff;color:#2C3E50;font-family:inherit;}" +
".ef-txt{width:100%;min-height:340px;padding:12px;border:1px solid #D5D8DC;border-radius:10px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:13.5px;line-height:1.45;white-space:pre;}" +
".ef-vac{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:9px 4px;border-top:1px solid #f0f2f3;font-size:14px;}" +
".ef-vacio{text-align:center;color:#95a5a6;padding:22px 8px;} .ef-lock{font-size:11.5px;color:#7f8c8d;}";
    document.head.appendChild(st);
  }

  /* ---------- datos ---------- */
  function cargar(){
    var f = S.fecha;
    S.cargando = true;
    return Promise.all([
      X.sb.rpc("estado_fuerza_plantilla", { p_fecha: f }),
      X.sb.from("estado_fuerza_registros").select("*").eq("fecha", f),
      X.sb.from("estado_fuerza_vacantes").select("*").eq("activa", true).order("created_at", { ascending: true }),
      X.sb.from("servicios").select("nombre").eq("activo", true).eq("es_oficina", false).order("nombre"),
      X.sb.from("estado_fuerza_historial").select("*").eq("fecha", f).limit(1),
      X.sb.from("estado_fuerza_historial").select("fecha,generado_nombre,updated_at").order("fecha", { ascending: false }).limit(120)
    ]).then(function(r){
      S.cargando = false;
      if(r[0].error){ throw new Error(r[0].error.message); }
      S.plantilla = r[0].data || [];
      S.registros = r[1].data || [];
      S.vacantes = r[2].data || [];
      S.snapshot = (!r[4].error && r[4].data && r[4].data[0]) ? r[4].data[0] : null;
      S.historial = (!r[5].error && r[5].data) ? r[5].data : [];
      var nombres = {};
      (r[3].data || []).forEach(function(s){ nombres[s.nombre] = 1; });
      S.plantilla.forEach(function(e){ if(e.area && (e.tipo_personal || "guardia") === "guardia") nombres[e.area] = 1; });
      S.servicios = Object.keys(nombres).sort(function(a, b){ return a.localeCompare(b, "es"); });
      pintar();
    }).catch(function(e){
      S.cargando = false;
      S.host.innerHTML = '<div class="ef"><div class="ef-card" style="color:#C0392B;">No se pudo cargar el estado de fuerza: ' + esc(e.message || e) + '. ¿Ya se corrió la migración 21?</div></div>';
    });
  }

  /* ---------- pantalla ---------- */
  function pillDe(st){
    var l = EF.ESTATUS[st] ? EF.ESTATUS[st].label : st;
    var cls = { presente: "", retardo: "warn", doblete: "info", descanso: "gris", falta: "bad", permiso: "warn", capacitacion: "info", incapacidad: "bad", vacaciones: "info" }[st] || "";
    return '<span class="ef-pill ' + cls + '">' + esc(l) + '</span>';
  }
  function opcionesServicio(sel, vacioTxt){
    var o = '<option value="">' + esc(vacioTxt) + '</option>';
    var lista = S.servicios.slice();
    if(sel && lista.indexOf(sel) === -1) lista.push(sel);
    lista.forEach(function(s){ o += '<option value="' + esc(s) + '"' + (s === sel ? " selected" : "") + '>' + esc(s) + '</option>'; });
    return o;
  }

  function formEdicion(m){
    var r = m.reg || {};
    var st = r.estatus || "presente";
    var ausentes = S.plantilla.filter(function(e){
      if(e.id === m.emp.id) return false;
      var rg = S.registros.filter(function(x){ return x.empleado_id === e.id; })[0];
      var s2 = EF.estatusDe(e, rg);
      return ["falta", "permiso", "capacitacion", "incapacidad", "vacaciones"].indexOf(s2) !== -1;
    });
    var h = '<div class="ef-edit" data-edit-panel="' + esc(m.emp.id) + '"><div class="g">';
    h += '<div class="ef-f"><label>Estatus</label><select id="ef-st">';
    EF.ESTATUS_EDITABLES.forEach(function(k){ h += '<option value="' + k + '"' + (k === st ? " selected" : "") + '>' + esc(EF.ESTATUS[k].label) + '</option>'; });
    h += '</select></div>';
    h += '<div class="ef-f"><label>Servicio donde está hoy</label><select id="ef-srv">' + opcionesServicio(r.servicio || "", "Su servicio (" + (m.emp.area || "sin asignar") + ")") + '</select></div>';
    h += '<div class="ef-f ef-dob"><label>Horas del doblete</label><select id="ef-hrs"><option value="12"' + (+r.horas === 12 ? " selected" : "") + '>12 horas</option><option value="24"' + (+r.horas === 24 ? " selected" : "") + '>24 horas</option></select></div>';
    h += '<div class="ef-f ef-dob"><label>A quién cubre</label><select id="ef-cub"><option value="">— nadie / vacante —</option>';
    ausentes.forEach(function(a){ h += '<option value="' + esc(a.id) + '" data-n="' + esc(a.nombre) + '" data-s="' + esc(a.area || "") + '"' + (r.cubre_empleado_id === a.id ? " selected" : "") + '>' + esc(a.nombre) + (a.area ? " · " + esc(a.area) : "") + '</option>'; });
    h += '</select></div>';
    h += '<div class="ef-f ef-dob"><label>O escribe a quién cubre</label><input id="ef-cubtxt" value="' + esc(r.cubre_empleado_id ? "" : (r.cubre_nombre || "")) + '" placeholder="Ej. vacante"></div>';
    h += '<div class="ef-f ef-dob"><label>Servicio que cubre</label><select id="ef-cubsrv">' + opcionesServicio(r.cubre_servicio || "", "— el mismo —") + '</select></div>';
    h += '<div class="ef-f" style="grid-column:1/-1;"><label>Nota (opcional)</label><input id="ef-nota" value="' + esc(r.nota || "") + '" placeholder="Motivo o comentario"></div>';
    h += '</div><div style="margin-top:8px;"><button class="ef-btn green sm" data-guardar="' + esc(m.emp.id) + '">Guardar</button> <button class="ef-btn ghost sm" data-cancelar="1">Cancelar</button></div></div>';
    return h;
  }

  function modoLectura(){ return !!(S.snapshot && !S.reabrir); }
  /* Lista de asistencia guardada (solo consulta) */
  function listaGuardada(){
    var d = S.snapshot.datos || {};
    var quien = S.snapshot.generado_nombre ? " por " + esc(S.snapshot.generado_nombre) : "";
    var h = '<div class="ef-card" style="border-color:#27AE60;"><b>Lista de asistencia del ' + EF.fechaCorta(S.fecha) + '</b><div class="sub" style="margin:2px 0 0;">Estado de fuerza enviado' + quien + '. Solo consulta.</div>';
    if(X.puedeEditar) h += '<div style="margin-top:8px;"><button class="ef-btn ghost sm" data-reabrir="1">Reabrir para corregir</button></div>';
    h += '</div>';
    (d.empresas || []).forEach(function(E){
      h += '<div class="ef-emp"><b>' + esc(E.nombre) + '</b><span>' + E.presentes + ' / ' + E.plantilla + '</span></div>';
      (E.grupos || []).forEach(function(g){
        h += '<div class="ef-card"><div class="ef-grp"><span>' + esc(g.nombre) + '</span><small>' + g.presentes + '/' + g.plantilla + '</small></div>';
        (g.miembros || []).forEach(function(m){
          h += '<div class="ef-row"><div><div class="n">' + esc(m.nombre) + '</div><div class="p">' + esc(m.puesto || "") + (m.detalle ? " · " + esc(m.detalle) : "") + '</div></div><div>' + pillDe(m.estatus) + '</div></div>';
        });
        h += '</div>';
      });
    });
    if((d.vacantes || []).length){
      h += '<div class="ef-card"><div class="ef-grp"><span>Vacantes de ese día</span></div>';
      d.vacantes.forEach(function(v){ h += '<div class="ef-vac"><div><b>' + esc(v.empresa || "") + '</b> ' + esc(v.texto) + ' <span class="ef-pill gris">' + (v.tipo === "proxima" ? "próxima" : "actual") + '</span></div></div>'; });
      h += '</div>';
    }
    if(d.total) h += '<div class="ef-emp"><b>TOTAL GENERAL</b><span>' + d.total.presentes + ' / ' + d.total.plantilla + '</span></div>';
    return h;
  }
  function tabHistorial(){
    var h = '<div class="ef-card"><div class="ef-grp"><span>Estados de fuerza enviados</span><small>' + S.historial.length + '</small></div>';
    if(!S.historial.length) h += '<div class="ef-vacio">Aún no hay estados guardados. Se guardan al copiar o enviar el texto.</div>';
    S.historial.forEach(function(x){
      h += '<div class="ef-row can" data-hist="' + esc(x.fecha) + '"><div><div class="n">' + EF.fechaCorta(x.fecha) + '</div><div class="p">' + esc(x.generado_nombre || "") + '</div></div><div><span class="ef-pill gris">Ver lista</span></div></div>';
    });
    return h + '</div>';
  }
  function tabPersonal(){
    if(modoLectura()) return listaGuardada();
    var est = EF.calcular(S.plantilla, S.registros);
    var q = (S.q || "").toLowerCase();
    var h = '<div class="ef-bar"><select id="ef-fe"><option value="">ROANSA y SPG</option>';
    ["ROANSA", "SPG"].forEach(function(e){ h += '<option' + (S.fEmp === e ? " selected" : "") + '>' + e + '</option>'; });
    h += '</select><input type="search" id="ef-q" placeholder="Buscar guardia o servicio" value="' + esc(S.q || "") + '" style="flex:1;min-width:160px;"></div>';
    var hay = false;
    est.empresas.forEach(function(E){
      if(S.fEmp && E.nombre !== S.fEmp) return;
      var bloques = "";
      E.listaGrupos.forEach(function(g){
        var ms = g.miembros.filter(function(m){
          if(!q) return true;
          return (m.emp.nombre || "").toLowerCase().indexOf(q) !== -1 || g.nombre.toLowerCase().indexOf(q) !== -1;
        });
        if(!ms.length) return;
        bloques += '<div class="ef-card"><div class="ef-grp"><span>' + esc(g.nombre) + '</span><small>' + g.presentes + '/' + g.plantilla + '</small></div>';
        ms.forEach(function(m){
          var puede = X.puedeEditar && !m.bloqueado;
          bloques += '<div class="ef-row' + (puede ? " can" : "") + '"' + (puede ? ' data-edit="' + esc(m.emp.id) + '"' : "") + '><div><div class="n">' + esc(m.emp.nombre) + '</div><div class="p">' + esc(m.emp.puesto || "") + (m.prestado ? " · de " + esc(m.emp.area || "otro servicio") : "") + (m.bloqueado ? ' · <span class="ef-lock">viene de Calendario</span>' : "") + '</div></div><div>' + pillDe(m.estatus) + (m.estatus === "doblete" && m.reg ? ' <span class="ef-pill info">' + esc(m.reg.horas) + 'h</span>' : "") + '</div></div>';
          if(S.editId === m.emp.id) bloques += formEdicion(m);
        });
        bloques += '</div>';
      });
      if(!bloques) return;
      hay = true;
      h += '<div class="ef-emp"><b>' + esc(E.nombre) + '</b><span>' + E.presentes + ' / ' + E.plantilla + '</span></div>' + bloques;
    });
    if(!hay) h += '<div class="ef-vacio">No hay empleados activos que mostrar.</div>';
    h += '<div class="ef-emp"><b>TOTAL GENERAL</b><span>' + est.total.presentes + ' / ' + est.total.plantilla + '</span></div>';
    return h;
  }

  function tabVacantes(){
    var h = "";
    if(X.puedeEditar){
      h += '<div class="ef-card"><div class="ef-grp"><span>Agregar vacante</span></div><div class="ef-edit" style="margin:0;"><div class="g">' +
        '<div class="ef-f"><label>Tipo</label><select id="vf-tipo"><option value="actual">Vacante actual</option><option value="proxima">Próxima vacante</option></select></div>' +
        '<div class="ef-f"><label>Empresa</label><select id="vf-emp"><option>ROANSA</option><option>SPG</option></select></div>' +
        '<div class="ef-f"><label>Servicio</label><input id="vf-srv" list="vf-srvs" placeholder="Elige o escribe"><datalist id="vf-srvs">' + S.servicios.map(function(s){ return '<option value="' + esc(s) + '">'; }).join("") + '</datalist></div>' +
        '<div class="ef-f"><label>Turno</label><select id="vf-turno"><option value="">—</option>' + EF.TURNOS.map(function(t){ return '<option>' + t + '</option>'; }).join("") + '<option value="__horas">Por horas…</option></select>' +
          '<input id="vf-horas" type="number" min="1" step="0.5" placeholder="¿Cuántas horas?" style="display:none;margin-top:6px;"></div>' +
        '<div class="ef-f"><label>Cantidad de guardias</label><input id="vf-cant" type="number" min="1" value="1"></div>' +
        '<div class="ef-f"><label>Motivo</label><select id="vf-mot"><option value="cambio">Cambio</option><option value="servicio_nuevo">Servicio nuevo</option><option value="posicion_descubierta">Posición descubierta</option></select></div>' +
        '<div class="ef-f"><label>Fecha estimada de inicio</label><input id="vf-fecha" type="date"></div>' +
        '<div class="ef-f"><label>Nota (opcional)</label><input id="vf-nota"></div>' +
        '</div><div style="margin-top:8px;"><button class="ef-btn green sm" data-vguardar="1">Guardar vacante</button></div></div></div>';
    }
    [["actual", "Vacantes actuales"], ["proxima", "Próximas vacantes"]].forEach(function(par){
      var l = S.vacantes.filter(function(v){ return v.tipo === par[0]; });
      h += '<div class="ef-card"><div class="ef-grp"><span>' + par[1] + '</span><small>' + l.length + '</small></div>';
      if(!l.length) h += '<div class="ef-vacio">Sin vacantes.</div>';
      l.forEach(function(v){
        h += '<div class="ef-vac"><div><b>' + esc(v.empresa || "") + '</b> ' + esc(EF.lineaVacante(v).replace(/^- /, "")) + '</div>';
        if(X.puedeEditar){
          h += '<div>' + (v.tipo === "proxima" ? '<button class="ef-btn ghost sm" data-vactual="' + esc(v.id) + '">Pasar a actual</button> ' : "") + '<button class="ef-btn ghost sm" data-vcubierta="' + esc(v.id) + '">Cubierta</button></div>';
        }
        h += '</div>';
      });
      h += '</div>';
    });
    return h;
  }

  function tabTexto(){
    var t = (modoLectura() && !S.pendienteAvance) ? S.snapshot.texto : EF.generarTexto(S.fecha, S.plantilla, S.registros, S.vacantes);
    S.texto = t;
    var aviso = S.pendienteAvance ? '<p class="sub" style="margin:0 0 8px;">Cuando copies o envíes el texto y salgas de esta pantalla, el estado pasará al día siguiente en blanco. Las vacantes se quedan hasta que las marques como cubiertas. Puedes regresar al día con ‹.</p>' : "";
    return '<div class="ef-card">' + aviso + '<div class="ef-bar"><button class="ef-btn green" data-copiar="1">Copiar texto</button>' +
      '<a class="ef-btn red" data-wa="1" style="text-decoration:none;display:inline-block;" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(t) + '">Abrir en WhatsApp</a></div>' +
      '<textarea class="ef-txt" id="ef-texto" readonly>' + esc(t) + '</textarea></div>';
  }

  function pintar(){
    var h = '<div class="ef"><h2>Estado de fuerza</h2><p class="sub">Asistencia del día. Vacaciones e incapacidades vienen del Calendario.</p>';
    h += '<div class="ef-bar"><button class="ef-btn ghost sm" data-dia="-1">‹</button><input type="date" id="ef-fecha" value="' + S.fecha + '"><button class="ef-btn ghost sm" data-dia="1">›</button><button class="ef-btn ghost sm" data-dia="hoy">Hoy</button>' +
      '<button class="ef-btn red" data-generar="1" style="margin-left:auto;">Generar estado de fuerza</button></div>';
    if(!X.puedeEditar) h += '<div class="ef-card" style="border-color:#F39C12;background:#fff8ec;font-size:13.5px;">Estás en <b>modo solo consulta</b>: tu perfil no tiene permiso para editar Estado de fuerza.</div>';
    else if(modoLectura() && S.tab === "personal") h += '<div class="ef-card" style="border-color:#F39C12;background:#fff8ec;font-size:13.5px;">Este día ya se envió y quedó guardado. Para cambiarlo, toca <b>Reabrir para corregir</b>.</div>';
    h += '<div id="ef-msg" style="min-height:18px;font-size:13px;margin-bottom:4px;"></div>';
    h += '<div class="ef-tabs">' + [["personal", "Personal"], ["vacantes", "Vacantes"], ["texto", "Texto para WhatsApp"], ["historial", "Historial"]].concat(X.graficas ? [["graficas", "Gráficas"]] : []).concat(X.excel ? [["excel", "Reporte Excel"]] : []).map(function(t){ return '<button data-tab="' + t[0] + '"' + (S.tab === t[0] ? ' class="on"' : "") + '>' + t[1] + '</button>'; }).join("") + '</div>';
    if(S.tab === "excel" && X.excel) h += '<div id="ef-excel"></div>';
    else if(S.tab === "graficas" && X.graficas) h += '<div id="ef-graf"></div>';
    else h += S.tab === "vacantes" ? tabVacantes() : (S.tab === "texto" ? tabTexto() : (S.tab === "historial" ? tabHistorial() : tabPersonal()));
    h += '</div>';
    S.host.innerHTML = h;
    if(S.tab === "graficas" && X.graficas){ X.graficas(S.host.querySelector("#ef-graf")); }
    if(S.tab === "excel" && X.excel){ X.excel(S.host.querySelector("#ef-excel")); }
    ajustarDoblete();
  }
  function ajustarDoblete(){
    var sel = $("#ef-st"); if(!sel) return;
    var mostrar = sel.value === "doblete";
    $$(".ef-dob").forEach(function(e){ e.style.display = mostrar ? "" : "none"; });
  }

  /* ---------- acciones ---------- */
  function guardarRegistro(empId){
    var emp = S.plantilla.filter(function(e){ return e.id === empId; })[0];
    if(!emp) return;
    var cub = $("#ef-cub"), op = cub && cub.options[cub.selectedIndex];
    var f = {
      estatus: val("#ef-st"), servicio: val("#ef-srv"), horas: val("#ef-hrs"),
      cubre_empleado_id: cub ? cub.value : "", cubre_nombre: (op && op.value) ? op.getAttribute("data-n") : val("#ef-cubtxt"),
      cubre_servicio: val("#ef-cubsrv") || ((op && op.value) ? op.getAttribute("data-s") : ""),
      nota: val("#ef-nota")
    };
    var err = EF.validarRegistro(f);
    if(err){ msg(err, true); return; }
    var fila = EF.filaRegistro(S.fecha, empId, f);
    msg("Guardando...");
    X.sb.from("estado_fuerza_registros").upsert(fila, { onConflict: "fecha,empleado_id" }).then(function(r){
      if(r.error){ msg("No se pudo guardar: " + r.error.message, true); return; }
      S.editId = null;
      cargar().then(function(){ msg("Guardado."); });
    });
  }
  function guardarVacante(){
    var srv = val("#vf-srv");
    if(!srv){ msg("Escribe o elige el servicio.", true); return; }
    var cant = parseInt(val("#vf-cant"), 10);
    if(!(cant >= 1)){ msg("La cantidad debe ser 1 o más.", true); return; }
    var turno = val("#vf-turno") || null;
    if(turno === "__horas"){
      var hrs = parseFloat(val("#vf-horas"));
      if(!(hrs > 0)){ msg("Escribe cuántas horas dura el turno.", true); return; }
      turno = String(hrs).replace(/\.0$/, "") + (hrs === 1 ? " hora" : " horas");
    }
    var fila = {
      tipo: val("#vf-tipo"), empresa: val("#vf-emp"), servicio: srv, turno: turno,
      cantidad: cant, motivo: val("#vf-mot"), fecha_estimada: val("#vf-fecha") || null, nota: val("#vf-nota") || null, activa: true
    };
    msg("Guardando...");
    X.sb.from("estado_fuerza_vacantes").insert(fila).then(function(r){
      if(r.error){ msg("No se pudo guardar: " + r.error.message, true); return; }
      cargar().then(function(){ msg("Vacante guardada."); });
    });
  }
  function actualizarVacante(id, cambios, ok){
    X.sb.from("estado_fuerza_vacantes").update(cambios).eq("id", id).then(function(r){
      if(r.error){ msg("No se pudo guardar: " + r.error.message, true); return; }
      cargar().then(function(){ msg(ok); });
    });
  }
  function guardarHistorial(){
    var datos = EF.snapshot(S.plantilla, S.registros, S.vacantes);
    var texto = EF.generarTexto(S.fecha, S.plantilla, S.registros, S.vacantes);
    return Promise.resolve(X.sb.from("estado_fuerza_historial").upsert(
      { fecha: S.fecha, texto: texto, datos: datos, generado_nombre: (X.user && X.user.nombre) || null }, { onConflict: "fecha" }
    )).then(function(r){
      if(r && r.error){ msg("No se pudo guardar el historial: " + r.error.message, true); return false; }
      return true;
    }).catch(function(){ return false; });
  }
  function marcarEnviado(){
    if(S.enviado) return;
    S.enviado = true;
    if(X.puedeEditar && S.pendienteAvance) S.guardando = guardarHistorial();
  }
  function copiar(){
    marcarEnviado();
    var t = S.texto || "";
    function ok(){ msg("Texto copiado. Pégalo en WhatsApp."); }
    function plan2(){
      var ta = $("#ef-texto"); if(!ta) return;
      ta.select();
      try { document.execCommand("copy"); ok(); } catch(e){ msg("Selecciona el texto y cópialo manualmente.", true); }
    }
    if(navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(t).then(ok).catch(plan2); }
    else plan2();
  }
  function cambiarFecha(f){
    S.fecha = f; S.editId = null; S.pendienteAvance = false; S.enviado = false; S.reabrir = false; S.guardando = null;
    return cargar();
  }
  /* Después de generar y enviar: el día siguiente arranca en blanco (las vacantes siguen activas) */
  function avanzarDia(tabNuevo){
    var sig = EF.sumarDias(S.fecha, 1);
    return Promise.resolve(S.guardando).then(function(){
      S.tab = tabNuevo;
      return cambiarFecha(sig);
    }).then(function(){ msg("Nuevo día en blanco: " + EF.fechaCorta(sig) + ". Las vacantes siguen."); });
  }

  function eventos(){
    S.host.addEventListener("click", function(ev){
      var t = ev.target;
      function cerca(attr){ var n = t; while(n && n !== S.host){ if(n.getAttribute && n.hasAttribute(attr)) return n; n = n.parentNode; } return null; }
      var b;
      if((b = cerca("data-guardar"))){ guardarRegistro(b.getAttribute("data-guardar")); return; }
      if(cerca("data-cancelar")){ S.editId = null; pintar(); return; }
      if((b = cerca("data-vguardar"))){ guardarVacante(); return; }
      if((b = cerca("data-vactual"))){ actualizarVacante(b.getAttribute("data-vactual"), { tipo: "actual" }, "Pasó a vacante actual."); return; }
      if((b = cerca("data-vcubierta"))){ actualizarVacante(b.getAttribute("data-vcubierta"), { activa: false }, "Vacante marcada como cubierta."); return; }
      if(cerca("data-copiar")){ copiar(); return; }
      if(cerca("data-generar")){ S.tab = "texto"; S.pendienteAvance = true; S.enviado = false; S.guardando = null; S.editId = null; pintar(); return; }
      if(cerca("data-wa")){ marcarEnviado(); return; }
      if(cerca("data-reabrir")){ S.reabrir = true; pintar(); return; }
      if((b = cerca("data-hist"))){ S.tab = "personal"; cambiarFecha(b.getAttribute("data-hist")); return; }
      if((b = cerca("data-tab"))){
        var nuevo = b.getAttribute("data-tab");
        if(S.tab === "texto" && nuevo !== "texto" && S.pendienteAvance){
          if(S.enviado){ avanzarDia(nuevo); return; }
          S.pendienteAvance = false;
        }
        S.tab = nuevo; S.editId = null; pintar(); return;
      }
      if((b = cerca("data-dia"))){
        var d = b.getAttribute("data-dia");
        cambiarFecha(d === "hoy" ? EF.hoyMX() : EF.sumarDias(S.fecha, parseInt(d, 10)));
        return;
      }
      if(cerca("data-edit-panel")) return;
      if((b = cerca("data-edit"))){
        var id = b.getAttribute("data-edit");
        S.editId = (S.editId === id) ? null : id;
        pintar();
        return;
      }
    });
    S.host.addEventListener("change", function(ev){
      var t = ev.target;
      if(t.id === "ef-st"){ ajustarDoblete(); }
      else if(t.id === "vf-turno"){
        var hi = S.host.querySelector("#vf-horas");
        if(hi){ hi.style.display = t.value === "__horas" ? "" : "none"; if(t.value === "__horas") hi.focus(); }
      }
      else if(t.id === "ef-fecha"){ if(t.value) cambiarFecha(t.value); }
      else if(t.id === "ef-fe"){ S.fEmp = t.value; pintar(); }
      else if(t.id === "ef-cub"){
        var op = t.options[t.selectedIndex];
        var cs = S.host.querySelector("#ef-cubsrv");
        if(op && op.value && cs && !cs.value){ cs.value = op.getAttribute("data-s") || ""; }
      }
    });
    S.host.addEventListener("input", function(ev){
      if(ev.target.id === "ef-q"){
        S.q = ev.target.value;
        var pos = ev.target.selectionStart;
        pintar();
        var n = S.host.querySelector("#ef-q"); if(n){ n.focus(); try { n.setSelectionRange(pos, pos); } catch(e){} }
      }
    });
  }

  function enVivo(){
    try {
      if(!X.sb.channel) return;
      var ch = X.sb.channel("ef-live")
        .on("postgres_changes", { event: "*", schema: "public", table: "estado_fuerza_registros" }, programar)
        .on("postgres_changes", { event: "*", schema: "public", table: "estado_fuerza_vacantes" }, programar)
        .on("postgres_changes", { event: "*", schema: "public", table: "vacaciones" }, programar)
        .on("postgres_changes", { event: "*", schema: "public", table: "incapacidades" }, programar);
      ch.subscribe();
      S.canal = ch;
    } catch(e){}
  }
  function programar(){
    if(S.editId || S.tab === "graficas" || S.tab === "excel") return;
    clearTimeout(recarga);
    recarga = setTimeout(function(){ if(!S.editId && S.host && S.host.isConnected !== false) cargar(); }, 600);
  }

  function mount(host, ctx){
    X = ctx; css();
    if(S && S.canal && X.sb.removeChannel){ try { X.sb.removeChannel(S.canal); } catch(e){} }
    S = { host: host, fecha: EF.hoyMX(), tab: "personal", plantilla: [], registros: [], vacantes: [], servicios: [], q: "", fEmp: "", editId: null, texto: "" };
    host.innerHTML = '<div class="ef"><div class="ef-vacio">Cargando estado de fuerza...</div></div>';
    eventos();
    enVivo();
    return cargar();
  }
  root.EstadoFuerzaUI = { mount: mount, recargar: function(){ return S ? cargar() : null; } };
})(typeof window !== "undefined" ? window : globalThis);
