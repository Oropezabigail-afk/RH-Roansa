/* ============================================================
   recorridos-admin.js
   Sección "Recorridos" de la app de RH (solo Administrador):
   gráficos por fechas y servicios, historial de supervisiones y
   bitácoras, y catálogo de servicios con dirección/ubicación.
   Se carga solo cuando se abre la sección (para no alentar el login).
   Usa las globales de index.html: sb, state, byId, esc, isConsulta.
   ============================================================ */
(function(root){
  "use strict";
  var RC = root.RC;
  var RA = { tab: "graficos", servicios: [], perfiles: [], charts: [], f: null, host: null };

  function E(s){ return String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
  function $(id){ return document.getElementById(id); }
  function hoyStr(){ return RC.fechaLocalHoy(); }
  function haceDias(n){
    var d = new Date(); d.setDate(d.getDate() - n);
    return d.getFullYear() + "-" + ("0" + (d.getMonth()+1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  }
  function fmtFecha(iso){
    var d = new Date(iso); if(isNaN(d.getTime())) return "";
    var m = ["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"];
    return d.getDate() + " " + m[d.getMonth()] + " " + d.getFullYear() + " " + ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2);
  }
  function colorSem(n){ return n >= 80 ? "#27AE60" : (n >= 60 ? "#F39C12" : "#C0392B"); }
  function bgSem(n){ return n === null ? "#f3f3f3" : (n >= 80 ? "#d9f2e3" : (n >= 60 ? "#fdebc8" : "#f8d7d3")); }

  /* Trae todas las filas (Supabase entrega máx. 1000 por consulta) */
  function traerTodo(construir){
    var todas = [], desde = 0, paso = 1000;
    function pagina(){
      return construir().range(desde, desde + paso - 1).then(function(r){
        if(r.error) throw new Error(r.error.message);
        todas = todas.concat(r.data || []);
        if(r.data && r.data.length === paso){ desde += paso; return pagina(); }
        return todas;
      });
    }
    return pagina();
  }
  function destruirGraficas(){
    RA.charts.forEach(function(c){ try{ c.destroy(); }catch(e){} });
    RA.charts = [];
  }

  /* ---------------- estructura ---------------- */
  function render(el){
    RA.host = el;
    if(!RA.f){ RA.f = { desde: haceDias(30), hasta: hoyStr(), servicio: "", supervisor: "", modo: "dia" }; }
    var h = '<h1 class="view-title">Recorridos</h1><p class="view-sub">Supervisiones, bitácoras con cliente y ubicaciones de los servicios.</p>';
    h += '<div style="display:flex;gap:8px;margin-bottom:18px;flex-wrap:wrap;">';
    [["graficos","Gráficos"],["historial","Historial"],["servicios","Servicios y ubicaciones"]].forEach(function(t){
      h += '<button class="btn ' + (RA.tab === t[0] ? "" : "secondary") + ' small" data-ra-tab="' + t[0] + '">' + t[1] + '</button>';
    });
    h += '</div><div id="ra-body"><div class="empty-msg">Cargando...</div></div>';
    el.innerHTML = h;
    var bs = el.querySelectorAll("[data-ra-tab]");
    for(var i=0;i<bs.length;i++){ bs[i].addEventListener("click", function(){ RA.tab = this.getAttribute("data-ra-tab"); render(el); }); }
    destruirGraficas();
    Promise.all([cargarServicios(), cargarPerfiles()]).then(function(){
      if(RA.tab === "servicios") return tabServicios();
      if(RA.tab === "historial") return tabHistorial();
      return tabGraficos();
    }).catch(function(e){ $("ra-body").innerHTML = '<div class="empty-msg">Error: ' + E(e.message || e) + '<br><br>¿Ya corriste la migración 18 en Supabase?</div>'; });
  }
  /* Mantiene al día la lista desplegable de Servicio en Empleados (sin recargar la página) */
  function sincronizarEstado(){
    if(root.state){
      state.servicios = RA.servicios.filter(function(s){ return s.activo !== false && !s.es_oficina; })
        .map(function(s){ return s.nombre; }).sort(function(a,b){ return String(a).localeCompare(String(b)); });
    }
  }
  function cargarServicios(){
    return sb.from("servicios").select("*").order("nombre").then(function(r){
      if(r.error) throw new Error(r.error.message);
      RA.servicios = r.data || [];
      sincronizarEstado();
    });
  }
  function cargarPerfiles(){
    return sb.from("profiles").select("id,nombre,rol").then(function(r){
      RA.perfiles = (r.data || []).filter(function(p){ return p.rol === "supervisor" || p.rol === "administrador"; });
    });
  }
  function filtrosHTML(conAgrupar){
    var f = RA.f;
    var h = '<div class="panel-box"><div class="form-grid" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr));">';
    h += '<div class="form-field"><label>Desde</label><input type="date" id="raf-desde" value="' + E(f.desde) + '"></div>';
    h += '<div class="form-field"><label>Hasta</label><input type="date" id="raf-hasta" value="' + E(f.hasta) + '"></div>';
    h += '<div class="form-field"><label>Servicio</label><select id="raf-servicio"><option value="">Todos</option>';
    RA.servicios.filter(function(s){ return !s.es_oficina; }).forEach(function(s){ h += '<option value="' + E(s.id) + '"' + (f.servicio === s.id ? " selected" : "") + '>' + E(s.nombre) + '</option>'; });
    h += '</select></div><div class="form-field"><label>Supervisor</label><select id="raf-supervisor"><option value="">Todos</option>';
    RA.perfiles.forEach(function(p){ h += '<option value="' + E(p.id) + '"' + (f.supervisor === p.id ? " selected" : "") + '>' + E(p.nombre) + '</option>'; });
    h += '</select></div>';
    if(conAgrupar){
      h += '<div class="form-field"><label>Agrupar por</label><select id="raf-modo">' +
        [["dia","Día"],["semana","Semana"],["mes","Mes"]].map(function(m){ return '<option value="' + m[0] + '"' + (f.modo === m[0] ? " selected" : "") + '>' + m[1] + '</option>'; }).join("") + '</select></div>';
    }
    h += '</div><div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap;">' +
      '<button class="btn small" id="raf-aplicar">Aplicar</button>' +
      '<button class="btn secondary small" data-rango="7">Últimos 7 días</button>' +
      '<button class="btn secondary small" data-rango="30">Últimos 30 días</button>' +
      '<button class="btn secondary small" data-rango="90">Últimos 90 días</button></div></div>';
    return h;
  }
  function leerFiltros(){
    var f = RA.f;
    if($("raf-desde")) f.desde = $("raf-desde").value;
    if($("raf-hasta")) f.hasta = $("raf-hasta").value;
    if($("raf-servicio")) f.servicio = $("raf-servicio").value;
    if($("raf-supervisor")) f.supervisor = $("raf-supervisor").value;
    if($("raf-modo")) f.modo = $("raf-modo").value;
  }
  function conectarFiltros(recargar){
    $("raf-aplicar").addEventListener("click", function(){ leerFiltros(); recargar(); });
    var rs = RA.host.querySelectorAll("[data-rango]");
    for(var i=0;i<rs.length;i++){
      rs[i].addEventListener("click", function(){
        leerFiltros(); RA.f.desde = haceDias(parseInt(this.getAttribute("data-rango"), 10)); RA.f.hasta = hoyStr(); recargar();
      });
    }
  }
  function aplicarFiltros(qy){
    var f = RA.f;
    if(f.desde) qy = qy.gte("fecha_dia", f.desde);
    if(f.hasta) qy = qy.lte("fecha_dia", f.hasta);
    if(f.servicio) qy = qy.eq("servicio_id", f.servicio);
    if(f.supervisor) qy = qy.eq("supervisor_id", f.supervisor);
    return qy;
  }

  /* ---------------- GRÁFICOS ---------------- */
  function tabGraficos(){
    var body = $("ra-body");
    body.innerHTML = filtrosHTML(true) + '<div id="ra-graf"><div class="empty-msg">Cargando datos...</div></div>';
    conectarFiltros(function(){ render(RA.host); });
    var colsSup = "id,servicio_id,servicio_nombre,supervisor_nombre,guardia_nombre,fecha,fecha_dia,score,ok,prevencion,atencion,section_scores,answers";
    Promise.all([
      traerTodo(function(){ return aplicarFiltros(sb.from("supervisiones").select(colsSup).order("fecha", { ascending: true })); }),
      traerTodo(function(){ return aplicarFiltros(sb.from("bitacoras_cliente").select("id,servicio_id,servicio_nombre,fecha_dia,calificacion").order("fecha", { ascending: true })); })
    ]).then(function(r){ dibujarGraficos(r[0], r[1]); })
      .catch(function(e){ $("ra-graf").innerHTML = '<div class="empty-msg">No se pudieron cargar los datos: ' + E(e.message || e) + '</div>'; });
  }
  function kpi(num, lbl, color){ return '<div class="stat-card"><div class="num"' + (color ? ' style="color:' + color + '"' : '') + '>' + num + '</div><div class="lbl">' + lbl + '</div></div>'; }
  function dibujarGraficos(sup, bit){
    var box = $("ra-graf");
    if(!sup.length && !bit.length){ box.innerHTML = '<div class="empty-msg">No hay supervisiones ni bitácoras en ese periodo.</div>'; return; }
    var scores = sup.map(function(r){ return RC.fixScore(r.score); });
    var prom = scores.length ? Math.round(scores.reduce(function(a,b){ return a + b; }, 0) / scores.length) : 0;
    var tot = RC.totalesRespuestas(sup);
    var evaluados = tot.ok + tot.prevencion + tot.atencion;
    var servVisitados = {};
    sup.concat(bit).forEach(function(r){ servVisitados[r.servicio_nombre] = 1; });
    var h = '<div class="cards-grid">' +
      kpi(sup.length, "Supervisiones") + kpi(prom + "%", "Calificación promedio", colorSem(prom)) +
      kpi(bit.length, "Bitácoras con cliente") + kpi(Object.keys(servVisitados).length, "Servicios visitados") +
      kpi(evaluados ? Math.round(tot.atencion / evaluados * 100) + "%" : "0%", "Indicadores en Atención", "#C0392B") + '</div>';
    h += '<div class="panel-box"><h3>Calificación promedio y número de supervisiones por periodo</h3><div style="height:300px;"><canvas id="ch-serie"></canvas></div></div>';
    h += '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:20px;">';
    h += '<div class="panel-box"><h3>Calificación promedio por servicio</h3><div id="ch-serv-wrap"><canvas id="ch-serv"></canvas></div></div>';
    h += '<div class="panel-box"><h3>Promedio por sección</h3><div style="height:340px;"><canvas id="ch-radar"></canvas></div></div>';
    h += '<div class="panel-box"><h3>Distribución de respuestas</h3><div style="height:300px;"><canvas id="ch-dona"></canvas></div></div>';
    h += '<div class="panel-box"><h3>Visitas por servicio</h3><div id="ch-vis-wrap"><canvas id="ch-vis"></canvas></div></div></div>';

    var top = RC.topIndicadores(sup, 10);
    h += '<div class="panel-box"><h3>Indicadores con más Atención / Prevención</h3>';
    if(!top.length){ h += '<div class="empty-msg" style="padding:14px 0;">Sin observaciones en este periodo.</div>'; }
    else {
      h += '<table style="width:100%;border-collapse:collapse;font-size:13px;"><tr style="text-align:left;color:#777;"><th style="padding:6px 4px;">Indicador</th><th>Sección</th><th style="text-align:center;">Atención</th><th style="text-align:center;">Prevención</th><th style="text-align:center;">% de evaluaciones</th></tr>';
      top.forEach(function(t){ h += '<tr style="border-top:1px solid #eee;"><td style="padding:7px 4px;">' + E(t.texto) + '</td><td>' + E(t.seccion) + '</td><td style="text-align:center;color:#C0392B;font-weight:700;">' + t.atn + '</td><td style="text-align:center;color:#b9770e;font-weight:700;">' + t.prev + '</td><td style="text-align:center;">' + t.pct + '%</td></tr>'; });
      h += '</table>';
    }
    h += '</div>';

    var mat = RC.matrizServicioSeccion(sup);
    h += '<div class="panel-box"><h3>Mapa de calor: servicio por sección</h3><div style="overflow-x:auto;"><table style="border-collapse:collapse;font-size:12.5px;min-width:100%;"><tr><th style="text-align:left;padding:6px;">Servicio</th>';
    RC.SECCIONES.forEach(function(s){ h += '<th style="padding:6px 4px;font-size:11px;max-width:90px;">' + E(s.title) + '</th>'; });
    h += '</tr>';
    mat.forEach(function(m){
      h += '<tr style="border-top:1px solid #fff;"><td style="padding:6px;font-weight:600;white-space:nowrap;">' + E(m.servicio) + '</td>';
      m.valores.forEach(function(v){ h += '<td style="text-align:center;padding:6px;background:' + bgSem(v) + ';font-weight:700;">' + (v === null ? "–" : v + "%") + '</td>'; });
      h += '</tr>';
    });
    h += '</table></div></div>';
    box.innerHTML = h;
    if(!root.Chart) return;

    var serie = RC.serieTemporal(sup, RA.f.modo);
    RA.charts.push(new Chart($("ch-serie"), {
      data: { labels: serie.map(function(x){ return x.clave; }), datasets: [
        { type: "line", label: "Calificación promedio (%)", data: serie.map(function(x){ return x.promedio; }), borderColor: "#C0392B", backgroundColor: "#C0392B", tension: .25, yAxisID: "y", pointRadius: 4 },
        { type: "bar", label: "Supervisiones", data: serie.map(function(x){ return x.cantidad; }), backgroundColor: "rgba(31,95,168,.35)", yAxisID: "y2" }
      ]},
      options: { responsive: true, maintainAspectRatio: false, scales: { y: { min: 0, max: 100, title: { display: true, text: "%" } }, y2: { position: "right", beginAtZero: true, grid: { drawOnChartArea: false }, ticks: { precision: 0 } } } }
    }));

    var ps = RC.promedioPorServicio(sup);
    $("ch-serv-wrap").style.height = Math.max(200, ps.length * 30 + 60) + "px";
    RA.charts.push(new Chart($("ch-serv"), {
      type: "bar",
      data: { labels: ps.map(function(x){ return x.servicio + " (" + x.cantidad + ")"; }), datasets: [{ data: ps.map(function(x){ return x.promedio; }), backgroundColor: ps.map(function(x){ return colorSem(x.promedio); }) }] },
      options: { indexAxis: "y", responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { min: 0, max: 100 } } }
    }));

    var rad = RC.promedioPorSeccion(sup);
    RA.charts.push(new Chart($("ch-radar"), {
      type: "radar",
      data: { labels: RC.SECCIONES.map(function(s){ return s.title; }), datasets: [
        { data: rad, fill: true, backgroundColor: "rgba(192,57,43,0.15)", borderColor: "#C0392B", pointRadius: 4 },
        { data: rad.map(function(){ return 100; }), fill: false, borderColor: "#BDC3C7", borderDash: [5,5], pointRadius: 0 }
      ]},
      options: { responsive: true, maintainAspectRatio: false, scales: { r: { min: 0, max: 100, ticks: { display: false }, pointLabels: { font: { size: 10 } } } }, plugins: { legend: { display: false } } }
    }));

    RA.charts.push(new Chart($("ch-dona"), {
      type: "doughnut",
      data: { labels: ["OK", "Prevención", "Atención"], datasets: [{ data: [tot.ok, tot.prevencion, tot.atencion], backgroundColor: ["#27AE60", "#F39C12", "#C0392B"] }] },
      options: { responsive: true, maintainAspectRatio: false }
    }));

    var cuentaS = {}, cuentaB = {};
    sup.forEach(function(r){ cuentaS[r.servicio_nombre] = (cuentaS[r.servicio_nombre] || 0) + 1; });
    bit.forEach(function(r){ cuentaB[r.servicio_nombre] = (cuentaB[r.servicio_nombre] || 0) + 1; });
    var nombres = Object.keys(Object.assign({}, cuentaS, cuentaB)).sort(function(a,b){ return ((cuentaS[b]||0)+(cuentaB[b]||0)) - ((cuentaS[a]||0)+(cuentaB[a]||0)); });
    $("ch-vis-wrap").style.height = Math.max(200, nombres.length * 30 + 60) + "px";
    RA.charts.push(new Chart($("ch-vis"), {
      type: "bar",
      data: { labels: nombres, datasets: [
        { label: "Supervisiones", data: nombres.map(function(n){ return cuentaS[n] || 0; }), backgroundColor: "#C0392B" },
        { label: "Bitácoras con cliente", data: nombres.map(function(n){ return cuentaB[n] || 0; }), backgroundColor: "#1f5fa8" }
      ]},
      options: { indexAxis: "y", responsive: true, maintainAspectRatio: false, scales: { x: { stacked: true, ticks: { precision: 0 } }, y: { stacked: true } } }
    }));
  }

  /* ---------------- HISTORIAL ---------------- */
  function tabHistorial(){
    var body = $("ra-body");
    body.innerHTML = filtrosHTML(false) + '<div id="ra-lista"><div class="empty-msg">Cargando...</div></div>';
    conectarFiltros(function(){ render(RA.host); });
    Promise.all([
      traerTodo(function(){ return aplicarFiltros(sb.from("supervisiones").select("id,servicio_nombre,guardia_nombre,supervisor_nombre,fecha,score,firma_path").order("fecha", { ascending: false })); }),
      traerTodo(function(){ return aplicarFiltros(sb.from("bitacoras_cliente").select("id,servicio_nombre,contacto_nombre,motivo,supervisor_nombre,fecha,calificacion").order("fecha", { ascending: false })); })
    ]).then(function(r){
      var items = r[0].map(function(x){ x._t = "sup"; return x; }).concat(r[1].map(function(x){ x._t = "bit"; return x; }));
      items.sort(function(a,b){ return a.fecha < b.fecha ? 1 : -1; });
      var box = $("ra-lista");
      if(!items.length){ box.innerHTML = '<div class="empty-msg">Sin registros en ese periodo.</div>'; return; }
      var h = '<div class="panel-box">';
      items.forEach(function(x){
        if(x._t === "sup"){
          h += '<div class="list-row" style="cursor:pointer;" data-ra-ver="sup|' + E(x.id) + '"><span><b>' + E(x.servicio_nombre) + '</b> <span style="font-size:11px;background:#fbe5e2;color:#C0392B;padding:2px 8px;border-radius:99px;font-weight:700;">Supervisión</span><br><span style="color:#777;font-size:12.5px;">' + E(x.guardia_nombre) + ' · ' + E(x.supervisor_nombre || "") + ' · ' + E(fmtFecha(x.fecha)) + (x.firma_path ? ' · firmado' : '') + '</span></span><span style="font-size:20px;font-weight:800;color:' + colorSem(RC.fixScore(x.score)) + ';">' + RC.fixScore(x.score) + '%</span></div>';
        } else {
          h += '<div class="list-row" style="cursor:pointer;" data-ra-ver="bit|' + E(x.id) + '"><span><b>' + E(x.servicio_nombre) + '</b> <span style="font-size:11px;background:#e3eefa;color:#1f5fa8;padding:2px 8px;border-radius:99px;font-weight:700;">Bitácora con cliente</span><br><span style="color:#777;font-size:12.5px;">' + E(x.contacto_nombre || "") + ' · ' + E(x.motivo || "") + ' · ' + E(x.supervisor_nombre || "") + ' · ' + E(fmtFecha(x.fecha)) + '</span></span><span>' + (x.calificacion ? x.calificacion + '★' : '') + '</span></div>';
        }
      });
      box.innerHTML = h + '</div>';
      var cs = box.querySelectorAll("[data-ra-ver]");
      for(var i=0;i<cs.length;i++){ cs[i].addEventListener("click", function(){ var p = this.getAttribute("data-ra-ver").split("|"); verDetalle(p[0], p[1]); }); }
    }).catch(function(e){ $("ra-lista").innerHTML = '<div class="empty-msg">No se pudo cargar: ' + E(e.message || e) + '</div>'; });
  }
  function urlsFirmadas(paths){
    var lim = paths.filter(Boolean);
    if(!lim.length) return Promise.resolve({});
    return sb.storage.from("documentos").createSignedUrls(lim, 3600).then(function(r){
      var m = {}; (r.data || []).forEach(function(x){ if(x.signedUrl) m[x.path] = x.signedUrl; }); return m;
    });
  }
  function urlADataUrl(url){
    return fetch(url).then(function(r){ return r.blob(); }).then(function(b){
      return new Promise(function(resolve){ var fr = new FileReader(); fr.onload = function(){ resolve(fr.result); }; fr.readAsDataURL(b); });
    });
  }
  function dimsDe(data){
    return new Promise(function(resolve){ var i = new Image(); i.onload = function(){ resolve({ w: i.naturalWidth, h: i.naturalHeight }); }; i.onerror = function(){ resolve({ w: 4, h: 3 }); }; i.src = data; });
  }
  var ETIQ = { ok: "OK", prev: "Prevención", atn: "Atención", na: "N/A" };
  var COL = { ok: "#27AE60", prev: "#F39C12", atn: "#C0392B", na: "#5D6D7E" };
  var LABEL_FOTO = { foto_uniforme: "Uniforme del guardia", foto_puesto: "Area de trabajo" };

  function verDetalle(tipo, id){
    var body = $("ra-body");
    body.innerHTML = '<div class="empty-msg">Cargando registro...</div>';
    var volver = '<button class="btn secondary small" id="ra-volver" style="margin-bottom:14px;">&larr; Volver al historial</button>';
    function conectarVolver(){ $("ra-volver").addEventListener("click", function(){ tabHistorial(); }); }
    if(tipo === "sup"){
      sb.from("supervisiones").select("*").eq("id", id).single().then(function(r){
        if(r.error || !r.data){ body.innerHTML = volver + '<div class="empty-msg">No se pudo abrir.</div>'; conectarVolver(); return; }
        var x = r.data, sc = RC.calcularScores(x.answers || {});
        var fotoKeys = Object.keys(x.fotos || {});
        urlsFirmadas(fotoKeys.map(function(k){ return x.fotos[k]; }).concat([x.firma_path])).then(function(m){
          var h = volver + '<div class="panel-box"><h3>' + E(x.servicio_nombre) + ' · Guardia: ' + E(x.guardia_nombre) + '</h3><div style="color:#777;font-size:13px;">Supervisor: ' + E(x.supervisor_nombre || "") + ' · ' + E(fmtFecha(x.fecha)) + '</div>' +
            '<div style="font-size:34px;font-weight:800;color:' + colorSem(sc.score) + ';margin:8px 0;">' + sc.score + '%</div>' +
            '<div style="font-size:13px;">OK: <b style="color:#27AE60">' + sc.ok + '</b> · Prevención: <b style="color:#b9770e">' + sc.prevencion + '</b> · Atención: <b style="color:#C0392B">' + sc.atencion + '</b></div>' +
            '<div style="margin-top:12px;"><button class="btn small" id="ra-pdf">Descargar reporte PDF</button></div></div>';
          RC.SECCIONES.forEach(function(sec, si){
            h += '<div class="panel-box"><h3>' + E(sec.title) + ' <span style="float:right;color:' + colorSem(sc.secciones[si].score) + ';">' + sc.secciones[si].score + '%</span></h3>';
            sec.items.forEach(function(it){
              var a = (x.answers || {})[it.id]; if(!a) return;
              h += '<div class="list-row"><span>' + E(it.t) + '</span><b style="color:' + COL[a] + ';">' + ETIQ[a] + '</b></div>';
              var nota = (x.notes || {})[it.id];
              if(nota){ h += '<div style="background:#fff8f0;color:#7a5014;font-style:italic;padding:6px 10px;font-size:12.5px;border-radius:6px;margin:2px 0 6px;">' + E(nota) + '</div>'; }
            });
            h += '</div>';
          });
          if(x.obs_general){ h += '<div class="panel-box"><h3>Observación general</h3><div>' + E(x.obs_general) + '</div></div>'; }
          var fotos = fotoKeys.filter(function(k){ return m[x.fotos[k]]; });
          if(fotos.length){
            h += '<div class="panel-box"><h3>Evidencia fotográfica</h3><div style="display:flex;gap:14px;flex-wrap:wrap;">';
            fotos.forEach(function(k){ h += '<div><div style="font-size:12px;color:#777;">' + E(LABEL_FOTO[k] || k) + '</div><img src="' + E(m[x.fotos[k]]) + '" style="max-width:320px;max-height:320px;border-radius:8px;" alt=""></div>'; });
            h += '</div></div>';
          }
          if(x.firma_path && m[x.firma_path]){ h += '<div class="panel-box"><h3>Firma de enterado</h3><img src="' + E(m[x.firma_path]) + '" style="max-width:300px;" alt=""></div>'; }
          body.innerHTML = h; conectarVolver();
          $("ra-pdf").addEventListener("click", function(){
            var btn = this, orig = btn.textContent; btn.disabled = true; btn.textContent = "Generando PDF...";
            var fp = fotos.map(function(k){ return urlADataUrl(m[x.fotos[k]]).then(function(d){ return dimsDe(d).then(function(dm){ return { label: LABEL_FOTO[k] || k, data: d, w: dm.w, h: dm.h }; }); }); });
            var firmaP = (x.firma_path && m[x.firma_path]) ? urlADataUrl(m[x.firma_path]) : Promise.resolve(null);
            Promise.all([RCPDF.radarADataUrl(sc.secciones.map(function(s){ return s.score; })), Promise.all(fp), firmaP]).then(function(rr){
              var doc = RCPDF.generarPDF({ supervisor: x.supervisor_nombre || "", servicio: x.servicio_nombre, guardia: x.guardia_nombre, fecha: x.fecha, scores: sc, answers: x.answers || {}, notes: x.notes || {}, obs_general: x.obs_general || "" }, { radar: rr[0], fotos: rr[1], firma: rr[2] });
              RCPDF.descargarPDF(doc, "Supervision_" + String(x.servicio_nombre).replace(/[^a-zA-Z0-9]+/g, "_") + "_" + String(x.fecha).slice(0, 10) + ".pdf");
            }).catch(function(e){ alert("No se pudo generar el PDF: " + (e && e.message ? e.message : e)); })
              .then(function(){ btn.disabled = false; btn.textContent = orig; });
          });
        });
      });
    } else {
      sb.from("bitacoras_cliente").select("*").eq("id", id).single().then(function(r){
        if(r.error || !r.data){ body.innerHTML = volver + '<div class="empty-msg">No se pudo abrir.</div>'; conectarVolver(); return; }
        var x = r.data;
        urlsFirmadasBit(x).then(function(m){
          var h = volver + '<div class="panel-box"><h3>Bitácora con cliente · ' + E(x.servicio_nombre) + '</h3><div style="color:#777;font-size:13px;margin-bottom:10px;">Supervisor: ' + E(x.supervisor_nombre || "") + ' · ' + E(fmtFecha(x.fecha)) + '</div>' +
            '<p><b>Contacto:</b> ' + E(x.contacto_nombre || "") + (x.contacto_puesto ? ' (' + E(x.contacto_puesto) + ')' : '') + '</p><p><b>Motivo:</b> ' + E(x.motivo || "") + '</p>' +
            '<p><b>Comentarios del cliente:</b><br>' + E(x.comentarios_cliente || "—") + '</p><p><b>Acuerdos / seguimiento:</b><br>' + E(x.acuerdos || "—") + '</p>' +
            (x.calificacion ? '<p><b>Calificación del cliente:</b> ' + x.calificacion + ' / 5</p>' : '') + '</div>';
          (x.fotos || []).forEach(function(p){ if(m[p]) h += '<img src="' + E(m[p]) + '" style="max-width:320px;border-radius:8px;margin:0 10px 10px 0;" alt="">'; });
          if(x.firma_path && m[x.firma_path]){ h += '<div class="panel-box"><h3>Firma del cliente</h3><img src="' + E(m[x.firma_path]) + '" style="max-width:300px;" alt=""></div>'; }
          body.innerHTML = h; conectarVolver();
        });
      });
    }
  }
  function urlsFirmadasBit(x){ return urlsFirmadas((x.fotos || []).concat([x.firma_path])); }

  /* ---------------- SERVICIOS Y UBICACIONES ---------------- */
  function coordTexto(s){ return (typeof s.lat === "number" && typeof s.lng === "number") ? (s.lat.toFixed(6) + ", " + s.lng.toFixed(6)) : ""; }
  function tabServicios(){
    var body = $("ra-body");
    var h = '<div class="note-box">Captura la <b>dirección</b> de la oficina (punto de salida) y de cada servicio, y da clic en <b>Ubicar</b>: la app obtiene las coordenadas con OpenStreetMap. Revisa con <b>Ver en mapa</b> que el punto sea el correcto; si no, pega las coordenadas o un link largo de Google Maps en el campo Coordenadas. Los supervisores solo ven la ruta de los servicios con ubicación.</div>';
    h += '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px;">' +
      '<button class="btn small" id="sv-importar">Importar servicios desde las áreas de mis empleados</button>' +
      '<button class="btn secondary small" id="sv-nuevo">+ Agregar servicio</button>' +
      (RA.servicios.some(function(s){ return s.es_oficina; }) ? '' : '<button class="btn secondary small" id="sv-oficina">+ Agregar oficina (salida)</button>') +
      '<button class="btn blue small" id="sv-ubicar-todos">Ubicar todos los que faltan</button></div>';
    h += '<div id="sv-estado" style="font-size:13px;color:#2e9e4c;margin-bottom:10px;min-height:18px;"></div>';
    h += '<div class="panel-box" id="sv-tabla">' + tablaServiciosHTML() + '</div>';
    body.innerHTML = h;
    $("sv-importar").addEventListener("click", importarDesdeEmpleados);
    $("sv-nuevo").addEventListener("click", function(){ agregarFila(false); });
    var bo = $("sv-oficina"); if(bo) bo.addEventListener("click", function(){ agregarFila(true); });
    $("sv-ubicar-todos").addEventListener("click", ubicarTodos);
    conectarTabla();
  }
  function filaHTML(s){
    var ubic = typeof s.lat === "number" && typeof s.lng === "number";
    return '<tr data-sid="' + E(s.id) + '" style="border-top:1px solid #eee;vertical-align:top;">' +
      '<td style="padding:8px 4px;min-width:150px;"><input type="text" data-f="nombre" value="' + E(s.nombre) + '" style="width:100%;padding:7px;border:1px solid #ddd;border-radius:6px;">' +
        (s.es_oficina ? '<div style="font-size:11px;color:#C0392B;font-weight:700;margin-top:3px;">OFICINA (punto de salida)</div>' : '') + '</td>' +
      '<td style="padding:8px 4px;min-width:220px;"><textarea data-f="direccion" rows="2" style="width:100%;padding:7px;border:1px solid #ddd;border-radius:6px;font-family:inherit;font-size:13px;" placeholder="Calle, número, colonia, alcaldía/municipio, estado">' + E(s.direccion || "") + '</textarea></td>' +
      '<td style="padding:8px 4px;min-width:180px;"><input type="text" data-f="coord" value="' + E(coordTexto(s)) + '" placeholder="19.4326, -99.1332 o link de Maps" style="width:100%;padding:7px;border:1px solid #ddd;border-radius:6px;">' +
        '<div data-ubic-estado style="font-size:11.5px;margin-top:3px;color:' + (ubic ? '#27AE60' : '#C0392B') + ';font-weight:700;">' + (ubic ? '✓ Ubicado' : 'Sin ubicación') + '</div></td>' +
      '<td style="padding:8px 4px;text-align:center;"><input type="checkbox" data-f="activo" ' + (s.activo === false ? '' : 'checked') + '></td>' +
      '<td style="padding:8px 4px;white-space:nowrap;"><button class="btn secondary small" data-a="ubicar">Ubicar</button> <button class="btn secondary small" data-a="mapa">Ver en mapa</button> <button class="btn small" data-a="guardar">Guardar</button></td></tr>';
  }
  function tablaServiciosHTML(){
    if(!RA.servicios.length){ return '<div class="empty-msg">Aún no hay servicios. Usa "Importar servicios desde las áreas de mis empleados".</div>'; }
    var lista = RA.servicios.slice().sort(function(a,b){ return (b.es_oficina ? 1 : 0) - (a.es_oficina ? 1 : 0) || String(a.nombre).localeCompare(String(b.nombre)); });
    var h = '<div style="overflow-x:auto;"><table style="width:100%;border-collapse:collapse;font-size:13.5px;"><tr style="text-align:left;color:#777;font-size:12px;"><th style="padding:6px 4px;">Servicio</th><th>Dirección</th><th>Coordenadas</th><th style="text-align:center;">Activo</th><th></th></tr>';
    lista.forEach(function(s){ h += filaHTML(s); });
    return h + '</table></div>';
  }
  function msg(t, error){ var e = $("sv-estado"); if(e){ e.style.color = error ? "#C0392B" : "#2e9e4c"; e.textContent = t; } }
  function leerFila(tr){
    var id = tr.getAttribute("data-sid");
    var s = RA.servicios.filter(function(x){ return x.id === id; })[0] || { id: id };
    var f = function(n){ return tr.querySelector('[data-f="' + n + '"]'); };
    var coord = f("coord").value.trim(), pos = RC.parsearCoordenadas(coord);
    return {
      row: { id: id, nombre: f("nombre").value.trim(), direccion: f("direccion").value.trim(), lat: pos ? pos.lat : null, lng: pos ? pos.lng : null, es_oficina: !!s.es_oficina, activo: f("activo").checked },
      coordTexto: coord, coordValida: !!pos
    };
  }
  function guardarFila(tr){
    var d = leerFila(tr);
    if(!d.row.nombre){ msg("Captura el nombre del servicio.", true); return Promise.resolve(false); }
    if(d.coordTexto && !d.coordValida){ msg("Las coordenadas no se entienden. Usa el formato 19.4326, -99.1332 o pega un link largo de Google Maps.", true); return Promise.resolve(false); }
    return sb.from("servicios").upsert(d.row).then(function(r){
      if(r.error){ msg("No se pudo guardar: " + r.error.message, true); return false; }
      var i = -1; RA.servicios.forEach(function(x, k){ if(x.id === d.row.id) i = k; });
      var nuevo = Object.assign({}, RA.servicios[i] || {}, d.row);
      if(i === -1) RA.servicios.push(nuevo); else RA.servicios[i] = nuevo;
      sincronizarEstado();
      var est = tr.querySelector("[data-ubic-estado]");
      if(est){ est.style.color = d.coordValida ? "#27AE60" : "#C0392B"; est.textContent = d.coordValida ? "✓ Ubicado" : "Sin ubicación"; }
      return true;
    });
  }
  function geocodificar(direccion){
    var url = "https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=mx&q=" + encodeURIComponent(direccion);
    return fetch(url, { headers: { "Accept-Language": "es" } }).then(function(r){ return r.json(); }).then(function(a){
      return (a && a[0]) ? { lat: parseFloat(a[0].lat), lng: parseFloat(a[0].lon), nombre: a[0].display_name } : null;
    });
  }
  function ubicarFila(tr, guardar){
    var dir = tr.querySelector('[data-f="direccion"]').value.trim();
    if(!dir){ msg("Primero captura la dirección de este servicio.", true); return Promise.resolve(false); }
    msg("Buscando ubicación...", false);
    return geocodificar(dir).then(function(g){
      if(!g){ msg("No se encontró esa dirección. Agrega colonia, alcaldía y estado, o pega las coordenadas / link de Google Maps.", true); return false; }
      tr.querySelector('[data-f="coord"]').value = g.lat.toFixed(6) + ", " + g.lng.toFixed(6);
      msg("Ubicado: " + g.nombre + ". Revisa con \"Ver en mapa\" y da Guardar.", false);
      return guardar ? guardarFila(tr) : true;
    }).catch(function(){ msg("No se pudo consultar el servicio de mapas. Revisa tu internet.", true); return false; });
  }
  function conectarTabla(){
    var trs = RA.host.querySelectorAll("tr[data-sid]");
    for(var i=0;i<trs.length;i++){
      (function(tr){
        tr.querySelector('[data-a="guardar"]').addEventListener("click", function(){ guardarFila(tr).then(function(ok){ if(ok) msg("Guardado ✓", false); }); });
        tr.querySelector('[data-a="ubicar"]').addEventListener("click", function(){ ubicarFila(tr, false); });
        tr.querySelector('[data-a="mapa"]').addEventListener("click", function(){
          var d = leerFila(tr);
          if(d.coordValida){ window.open(RC.linkVerEnMapa({ lat: d.row.lat, lng: d.row.lng }), "_blank"); }
          else if(d.row.direccion){ window.open("https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(d.row.direccion), "_blank"); }
          else { msg("Captura una dirección o coordenadas primero.", true); }
        });
      })(trs[i]);
    }
  }
  function ubicarTodos(){
    var trs = Array.prototype.slice.call(RA.host.querySelectorAll("tr[data-sid]")).filter(function(tr){
      var d = leerFila(tr); return !d.coordValida && d.row.direccion;
    });
    if(!trs.length){ msg("No hay servicios con dirección pendientes de ubicar.", false); return; }
    var i = 0, ok = 0;
    function siguiente(){
      if(i >= trs.length){ msg("Listo: " + ok + " de " + trs.length + " ubicados y guardados. Revisa los que falten con \"Ver en mapa\".", false); return; }
      msg("Ubicando " + (i + 1) + " de " + trs.length + "...", false);
      ubicarFila(trs[i], true).then(function(r){ if(r) ok++; i++; setTimeout(siguiente, 1200); });
    }
    siguiente();
  }
  function nuevoId(){ return (root.crypto && crypto.randomUUID) ? crypto.randomUUID() : "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function agregarFila(esOficina){
    var s = { id: nuevoId(), nombre: esOficina ? "Oficina ROANSA" : "", direccion: "", lat: null, lng: null, es_oficina: esOficina, activo: true };
    RA.servicios.push(s);
    $("sv-tabla").innerHTML = tablaServiciosHTML();
    conectarTabla();
    var tr = RA.host.querySelector('tr[data-sid="' + s.id + '"]'); if(tr) tr.scrollIntoView({ block: "center" });
    msg("Captura el nombre y la dirección, da Ubicar y luego Guardar.", false);
  }
  function importarDesdeEmpleados(){
    var existentes = {}; RA.servicios.forEach(function(s){ existentes[RC.normNombre(s.nombre)] = 1; });
    var nuevos = {}, emps = (root.state && state.employees) || [];
    emps.forEach(function(e){
      if(e.status !== "Activo") return;
      var a = String(e.area || "").trim(); if(!a) return;
      var k = RC.normNombre(a);
      if(!existentes[k] && !nuevos[k]) nuevos[k] = a;
    });
    var filas = Object.keys(nuevos).map(function(k){ return { id: nuevoId(), nombre: nuevos[k], es_oficina: false, activo: true }; });
    if(!filas.length){ msg("Todas las áreas de tus empleados activos ya están en la lista.", false); return; }
    if(!confirm("Se agregarán " + filas.length + " servicios tomados del campo Área de tus empleados activos. ¿Continuar?")) return;
    sb.from("servicios").insert(filas).then(function(r){
      if(r.error){ msg("No se pudo importar: " + r.error.message, true); return; }
      return cargarServicios().then(function(){ tabServicios(); msg(filas.length + " servicios importados. Ahora captura la dirección de cada uno y da Ubicar.", false); });
    });
  }

  root.RecAdmin = { render: render };
})(window);
