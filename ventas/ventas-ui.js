/* ROANSA · Ventas — interfaz del módulo.
   Se usa en la app de RH (administrador / observador) y en la app instalable del vendedor (ventas/).
   Uso: VentasUI.mount(elemento, { sb, user:{id,nombre}, rol, empresas }) */
(function(root){
  "use strict";
  var VC = root.VC;
  var X = null;                       /* contexto */
  var S = { host: null, clientes: [], vista: "lista", tab: "clientes", filtro: { q: "", estatus: "", semaforo: "", vendedor: "" }, actual: null, cargando: false };

  /* ---------- utilidades ---------- */
  function esc(s){ return String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
  function uuid(){
    if(root.crypto && root.crypto.randomUUID) return root.crypto.randomUUID();
    return "v" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  }
  function $(sel, ctx){ return (ctx || S.host).querySelector(sel); }
  function $$(sel, ctx){ return Array.prototype.slice.call((ctx || S.host).querySelectorAll(sel)); }
  function val(sel, ctx){ var e = $(sel, ctx); return e ? String(e.value).trim() : ""; }
  function esAdmin(){ return X.rol === "administrador"; }
  function puedeCrear(){ return X.rol === "administrador" || X.rol === "vendedor"; }
  function puedeEditar(c){ return X.rol === "administrador" || (X.rol === "vendedor" && c.vendedor_id === X.user.id); }
  function esStaff(){ return X.rol === "administrador" || X.rol === "consulta"; }
  function clone(o){ return JSON.parse(JSON.stringify(o)); }
  function aviso(msg, error){
    var el = $("#vt-msg"); if(!el) { if(error) alert(msg); return; }
    el.style.color = error ? "#C0392B" : "#1e8a4c"; el.textContent = msg || "";
  }
  function numIn(v){ var n = parseFloat(String(v).replace(/,/g, "")); return isNaN(n) ? 0 : n; }

  function inyectarCSS(){
    if(document.getElementById("vt-css")) return;
    var st = document.createElement("style"); st.id = "vt-css";
    st.textContent =
".vt{font-family:inherit;color:#2C3E50;max-width:1100px;margin:0 auto;}" +
".vt *{box-sizing:border-box;}" +
".vt h2{margin:4px 0 4px;font-size:22px;} .vt h3{margin:18px 0 8px;font-size:15px;text-transform:uppercase;letter-spacing:.5px;color:#5D6D7E;}" +
".vt .sub{color:#5D6D7E;font-size:13.5px;margin:0 0 14px;}" +
".vt-card{background:#fff;border:1px solid #E5E8E8;border-radius:12px;padding:14px;margin-bottom:12px;box-shadow:0 1px 4px rgba(0,0,0,.05);}" +
".vt-hero{display:block;width:100%;background:linear-gradient(135deg,#C0392B,#922B21);color:#fff;border:none;border-radius:14px;padding:18px;font-size:18px;font-weight:800;cursor:pointer;margin:6px 0 14px;text-align:left;font-family:inherit;}" +
".vt-hero small{display:block;font-weight:500;font-size:12.5px;opacity:.92;margin-top:3px;}" +
".vt-btn{border:none;border-radius:9px;padding:11px 16px;font-size:14px;font-weight:700;cursor:pointer;background:#2C3E50;color:#fff;font-family:inherit;margin:4px 6px 4px 0;}" +
".vt-btn.red{background:#C0392B;} .vt-btn.green{background:#27AE60;} .vt-btn.ghost{background:#fff;color:#2C3E50;border:1px solid #D5D8DC;} .vt-btn.sm{padding:7px 11px;font-size:12.5px;} .vt-btn:disabled{opacity:.55;cursor:default;}" +
".vt-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;}" +
".vt-grid3{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;}" +
".vt-f{margin-bottom:10px;} .vt-f label{display:block;font-size:11.5px;font-weight:700;color:#5D6D7E;margin-bottom:3px;text-transform:uppercase;letter-spacing:.3px;}" +
".vt-f input,.vt-f select,.vt-f textarea{width:100%;padding:10px 11px;border:1px solid #D5D8DC;border-radius:8px;font-size:14.5px;background:#fff;color:#2C3E50;font-family:inherit;}" +
".vt-f textarea{min-height:64px;resize:vertical;} .vt-f .hint{font-size:11.5px;color:#7f8c8d;margin-top:3px;}" +
".vt-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:12px;}" +
".vt-kpi{background:#fff;border:1px solid #E5E8E8;border-radius:12px;padding:12px;text-align:center;} .vt-kpi b{display:block;font-size:22px;} .vt-kpi span{font-size:11.5px;color:#5D6D7E;}" +
".vt-dot{display:inline-block;width:14px;height:14px;border-radius:50%;vertical-align:middle;margin-right:6px;border:1px solid rgba(0,0,0,.15);}" +
".vt-pill{display:inline-block;font-size:11px;font-weight:700;padding:3px 9px;border-radius:99px;background:#eef1f2;color:#5D6D7E;margin-right:4px;}" +
".vt-pill.ok{background:#e6f6ec;color:#1e8a4c;} .vt-pill.warn{background:#fff3df;color:#b9770e;} .vt-pill.bad{background:#fbe5e2;color:#C0392B;}" +
".vt-row{display:flex;gap:10px;align-items:center;justify-content:space-between;padding:11px 12px;border:1px solid #E5E8E8;border-radius:12px;background:#fff;margin-bottom:8px;cursor:pointer;}" +
".vt-row:hover{border-color:#C0392B;} .vt-row .t{font-weight:800;} .vt-row .s{font-size:12.5px;color:#5D6D7E;margin-top:2px;} .vt-row .r{text-align:right;white-space:nowrap;font-size:13px;}" +
".vt-tabs{display:flex;gap:6px;margin-bottom:12px;flex-wrap:wrap;} .vt-tabs button{border:none;background:#eef1f2;border-radius:99px;padding:8px 16px;font-weight:700;font-size:13.5px;cursor:pointer;font-family:inherit;color:#2C3E50;} .vt-tabs button.on{background:#C0392B;color:#fff;}" +
".vt-sem{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:10px;background:#f6f7f8;margin:6px 0 10px;font-size:14px;}" +
".vt-sem .dot{width:22px;height:22px;border-radius:50%;border:1px solid rgba(0,0,0,.2);flex:none;}" +
".vt-desg{background:#f6f7f8;border-radius:10px;padding:10px 12px;font-size:14px;} .vt-desg div{display:flex;justify-content:space-between;padding:2px 0;} .vt-desg .tot{font-weight:800;border-top:1px solid #d5d8dc;margin-top:4px;padding-top:5px;}" +
".vt-prod{display:grid;grid-template-columns:110px minmax(0,1fr) 40px;gap:8px;margin-bottom:6px;align-items:center;} .vt-prod input,.vt-prod select{width:100%;min-width:0;padding:10px 11px;border:1px solid #D5D8DC;border-radius:8px;font-size:14.5px;background:#fff;color:#2C3E50;font-family:inherit;height:42px;}" +
".vt-title{font-size:24px;font-weight:800;line-height:1.15;margin:4px 0 2px;} .vt-tl{border-left:3px solid #D5D8DC;margin-left:6px;padding-left:14px;} .vt-tl .it{position:relative;padding:6px 0 12px;font-size:13.5px;} .vt-tl .it:before{content:\"\";position:absolute;left:-21px;top:11px;width:11px;height:11px;border-radius:50%;background:#C0392B;border:2px solid #fff;box-shadow:0 0 0 1px #C0392B;} .vt-tl .it.upd:before{background:#F39C12;box-shadow:0 0 0 1px #F39C12;} .vt-tl .it.cur{font-weight:700;} .vt-tl .clic{cursor:pointer;} .vt-tl .clic:hover{color:#C0392B;}" + +
".vt-kv{display:grid;grid-template-columns:150px 1fr;gap:4px 10px;font-size:14px;} .vt-kv dt{color:#7f8c8d;font-size:12.5px;} .vt-kv dd{margin:0;font-weight:600;word-break:break-word;}" +
".vt-back{background:none;border:none;color:#C0392B;font-weight:700;cursor:pointer;padding:4px 0;font-size:14px;font-family:inherit;}" +
".vt-empty{text-align:center;color:#95a5a6;padding:26px 10px;}" +
"@media(max-width:560px){.vt-kv{grid-template-columns:1fr;} .vt-prod{grid-template-columns:84px minmax(0,1fr) 36px;}}";
    document.head.appendChild(st);
  }

  /* ---------- datos ---------- */
  function traerTodo(){
    var out = [], paso = 1000;
    function pagina(desde){
      return X.sb.from("clientes_ventas").select("*").order("created_at", { ascending: false }).range(desde, desde + paso - 1).then(function(r){
        if(r.error) throw new Error(r.error.message);
        out = out.concat(r.data || []);
        if((r.data || []).length === paso) return pagina(desde + paso);
        return out;
      });
    }
    return pagina(0);
  }
  function cargar(){
    S.cargando = true;
    return traerTodo().then(function(rows){ S.clientes = rows; S.cargando = false; }).catch(function(e){
      S.cargando = false; S.error = e.message || String(e);
    });
  }
  function porId(id){ for(var i = 0; i < S.clientes.length; i++){ if(S.clientes[i].id === id) return S.clientes[i]; } return null; }
  /* Todos los contratos de un mismo cliente/servicio (inicial + renovaciones), del más viejo al más nuevo */
  function cadena(c){
    var cur = c, n = 0;
    while(cur && cur.renovacion_de && porId(cur.renovacion_de) && n++ < 100) cur = porId(cur.renovacion_de);
    var arr = []; n = 0;
    while(cur && n++ < 100){ arr.push(cur); cur = cur.renovado_en ? porId(cur.renovado_en) : null; }
    return arr;
  }
  /* Un cliente = su contrato más reciente (los anteriores viven en su línea de tiempo) */
  function actuales(){ return S.clientes.filter(function(c){ return !c.renovado_en || !porId(c.renovado_en); }); }
  function recargarYVer(vista, id){
    return cargar().then(function(){ S.vista = vista; S.actual = id || null; render(); if(X.onChange) X.onChange(S.clientes); });
  }

  /* ---------- API pública ---------- */
  function mount(host, ctx){
    X = ctx; S.host = host; S.vista = "lista"; S.tab = "clientes";
    inyectarCSS();
    host.innerHTML = '<div class="vt"><div class="vt-empty">Cargando ventas...</div></div>';
    return cargar().then(render);
  }

  function render(){
    if(!S.host) return;
    if(S.error){
      S.host.innerHTML = '<div class="vt"><div class="vt-card"><b>No se pudieron cargar las ventas.</b><div class="sub">' + esc(S.error) + '<br>¿Ya corriste la migración 19 en Supabase?</div></div></div>';
      return;
    }
    if(S.vista === "lista") return vistaLista();
    if(S.vista === "form") return vistaForm(S.formCtx);
    if(S.vista === "detalle") return vistaDetalle(porId(S.actual));
    if(S.vista === "actualizar") return vistaActualizar(porId(S.actual));
    if(S.vista === "adendum") return vistaAdendum(porId(S.actual));
    if(S.vista === "renovar") return vistaRenovar(porId(S.actual), S.renModo);
  }

  /* ================= LISTA ================= */
  function filtrar(){
    var f = S.filtro, q = f.q.toLowerCase();
    return actuales().filter(function(c){
      if(f.estatus && c.estatus !== f.estatus) return false;
      if(f.semaforo && c.semaforo !== f.semaforo) return false;
      if(f.vendedor && c.vendedor_nombre !== f.vendedor) return false;
      if(q){
        var t = (c.cliente_nombre + " " + c.servicio_nombre + " " + (c.vendedor_nombre || "") + " " + (c.direccion_servicio || "")).toLowerCase();
        if(t.indexOf(q) === -1) return false;
      }
      return true;
    });
  }
  function vigente(c){
    if(c.estatus !== "cerrado") return false;
    if(c.renovado_en) return false;
    if(c.indeterminado) return true;
    return !c.fecha_fin || VC.diasEntre(VC.hoy(), c.fecha_fin) >= 0;
  }
  function pillVigencia(c){
    if(c.estatus !== "cerrado") return '<span class="vt-pill">Prospecto</span>';
    if(c.renovado_en) return '<span class="vt-pill ok">Renovado</span>';
    if(c.indeterminado) return '<span class="vt-pill ok">Indeterminado</span>';
    var d = VC.diasEntre(VC.hoy(), c.fecha_fin);
    if(d === null) return '<span class="vt-pill">Sin fecha</span>';
    if(d < 0) return '<span class="vt-pill bad">Vencido hace ' + (-d) + ' d</span>';
    if(d <= 30) return '<span class="vt-pill warn">Vence en ' + d + ' d</span>';
    return '<span class="vt-pill ok">Vigente · ' + VC.fmtFechaCorta(c.fecha_fin) + '</span>';
  }
  function vistaLista(){
    var ren = VC.renovacionesPendientes(S.clientes, 30);
    var cerrados = actuales().filter(vigente);
    var fact = 0, gdias = 0;
    cerrados.forEach(function(c){ fact += Number(c.subtotal) || 0; gdias += Number(c.num_guardias) || 0; });
    var prospectos = actuales().filter(function(c){ return c.estatus !== "cerrado"; }).length;

    var h = '<div class="vt"><h2>Ventas</h2><p class="sub">' + (esStaff() ? "Todos los clientes y contratos de ventas." : "Tus clientes y contratos.") + '</p>';
    if(puedeCrear()){
      h += '<button class="vt-hero" data-a="nuevo">➕ Dar de alta nuevo cliente<small>Prospecto o cliente cerrado, con contrato, contratante y origen.</small></button>';
    }
    h += '<div class="vt-kpis">' +
      '<div class="vt-kpi"><b>' + cerrados.length + '</b><span>Contratos vigentes</span></div>' +
      '<div class="vt-kpi"><b>' + gdias + '</b><span>Guardias vendidos</span></div>' +
      '<div class="vt-kpi"><b>' + VC.money(fact) + '</b><span>Facturación mensual (sin IVA)</span></div>' +
      '<div class="vt-kpi"><b>' + prospectos + '</b><span>Prospectos</span></div>' +
      '<div class="vt-kpi"><b style="color:' + (ren.length ? "#C0392B" : "#27AE60") + ';">' + ren.length + '</b><span>Renovar en 30 días</span></div></div>';

    h += '<div class="vt-tabs"><button data-tab="clientes" class="' + (S.tab === "clientes" ? "on" : "") + '">Clientes</button>' +
         '<button data-tab="renovaciones" class="' + (S.tab === "renovaciones" ? "on" : "") + '">Renovaciones' + (ren.length ? " (" + ren.length + ")" : "") + '</button></div>';

    if(S.tab === "renovaciones"){
      h += '<div id="vt-lista">';
      if(!ren.length) h += '<div class="vt-empty">Ningún contrato vence en los próximos 30 días. ✓</div>';
      ren.forEach(function(r){
        var c = r.cliente;
        var pill = r.dias < 0 ? '<span class="vt-pill bad">Vencido hace ' + (-r.dias) + ' d</span>' : '<span class="vt-pill warn">En ' + r.dias + ' d</span>';
        var dec = r.decision === "no" ? '<span class="vt-pill bad">No renueva</span>' : (r.decision === "si" ? '<span class="vt-pill ok">Dijo que sí</span>' : '<span class="vt-pill">Sin decisión</span>');
        h += '<div class="vt-row" data-id="' + esc(c.id) + '"><div><div class="t" style="font-size:16px;"><span class="vt-dot" style="background:' + VC.semaforoColor(c.semaforo) + ';"></span>' + esc(c.servicio_nombre) + '</div><div class="s">' + esc(c.cliente_nombre) + ' · ' + esc(c.vendedor_nombre || "") + ' · ' + (c.num_guardias || 0) + ' guardia(s) · termina ' + VC.fmtFechaCorta(c.fecha_fin) + '</div></div><div class="r">' + pill + dec + '</div></div>';
      });
      h += '</div></div>';
    } else {
      var vendedores = []; S.clientes.forEach(function(c){ if(c.vendedor_nombre && vendedores.indexOf(c.vendedor_nombre) === -1) vendedores.push(c.vendedor_nombre); });
      vendedores.sort();
      h += '<div class="vt-grid" style="margin-bottom:6px;">' +
        '<div class="vt-f"><input id="vt-q" type="text" placeholder="Buscar cliente, servicio o dirección..." value="' + esc(S.filtro.q) + '"></div>' +
        '<div class="vt-f"><select id="vt-fe"><option value="">Todos los estatus</option><option value="prospecto"' + (S.filtro.estatus === "prospecto" ? " selected" : "") + '>Prospecto</option><option value="cerrado"' + (S.filtro.estatus === "cerrado" ? " selected" : "") + '>Cerrado</option></select></div>' +
        '<div class="vt-f"><select id="vt-fs"><option value="">Todos los semáforos</option><option value="verde"' + (S.filtro.semaforo === "verde" ? " selected" : "") + '>🟢 Verde</option><option value="amarillo"' + (S.filtro.semaforo === "amarillo" ? " selected" : "") + '>🟡 Amarillo</option><option value="rojo"' + (S.filtro.semaforo === "rojo" ? " selected" : "") + '>🔴 Rojo</option></select></div>';
      if(esStaff()){
        h += '<div class="vt-f"><select id="vt-fv"><option value="">Todos los vendedores</option>' + vendedores.map(function(v){ return '<option value="' + esc(v) + '"' + (S.filtro.vendedor === v ? " selected" : "") + '>' + esc(v) + '</option>'; }).join("") + '</select></div>';
      }
      h += '</div><div id="vt-lista"></div></div>';
    }
    S.host.innerHTML = h;

    var hero = $('[data-a="nuevo"]'); if(hero) hero.addEventListener("click", function(){ abrirForm(null, "nuevo"); });
    $$("[data-tab]").forEach(function(b){ b.addEventListener("click", function(){ S.tab = b.getAttribute("data-tab"); render(); }); });
    if(S.tab === "renovaciones"){ $$(".vt-row").forEach(function(r){ r.addEventListener("click", function(){ S.vista = "detalle"; S.actual = r.getAttribute("data-id"); render(); }); }); return; }
    function pintar(){
      var lista = filtrar(), box = $("#vt-lista");
      if(!lista.length){ box.innerHTML = '<div class="vt-empty">' + (S.clientes.length ? "Sin resultados con esos filtros." : "Todavía no hay clientes. Da de alta el primero con el botón rojo.") + '</div>'; return; }
      box.innerHTML = lista.map(function(c){
        return '<div class="vt-row" data-id="' + esc(c.id) + '"><div><div class="t" style="font-size:16px;"><span class="vt-dot" style="background:' + VC.semaforoColor(c.semaforo) + ';" title="' + VC.semaforoTexto(c.semaforo) + '"></span>' + esc(c.servicio_nombre) +
          (cadena(c).length > 1 ? ' <span class="vt-pill">Contrato ' + cadena(c).length + '</span>' : '') + '</div><div class="s">' + esc(c.cliente_nombre) + ' · ' + esc(c.vendedor_nombre || "") + ' · ' + (c.num_guardias || 0) + ' guardia(s)</div></div>' +
          '<div class="r"><div><b>' + VC.money(c.subtotal) + '</b> <span class="s">+ IVA</span></div><div style="margin-top:4px;">' + pillVigencia(c) + '</div></div></div>';
      }).join("");
      $$(".vt-row", box).forEach(function(r){ r.addEventListener("click", function(){ S.vista = "detalle"; S.actual = r.getAttribute("data-id"); render(); }); });
    }
    pintar();
    $("#vt-q").addEventListener("input", function(){ S.filtro.q = this.value; pintar(); });
    $("#vt-fe").addEventListener("change", function(){ S.filtro.estatus = this.value; pintar(); });
    $("#vt-fs").addEventListener("change", function(){ S.filtro.semaforo = this.value; pintar(); });
    var fv = $("#vt-fv"); if(fv) fv.addEventListener("change", function(){ S.filtro.vendedor = this.value; pintar(); });
  }

  /* ================= BLOQUES REUTILIZABLES ================= */
  /* Importe + productos (guardias y turno) + desglose de IVA + semáforo */
  function bloqueImporte(host, ini){
    var st = {
      importe_base: ini.importe_base || "", iva_incluido: !!ini.iva_incluido,
      productos: (ini.productos && ini.productos.length) ? clone(ini.productos) : [{ guardias: "", horas: "" }]
    };
    function pintar(){
      var h = '<div class="vt-grid"><div class="vt-f"><label>Importe mensual del contrato ($)</label><input type="number" inputmode="decimal" step="0.01" min="0" data-k="importe" value="' + esc(st.importe_base) + '"></div>' +
        '<div class="vt-f"><label>El importe capturado es</label><select data-k="ivamodo"><option value="0"' + (!st.iva_incluido ? " selected" : "") + '>Antes de IVA (sin IVA)</option><option value="1"' + (st.iva_incluido ? " selected" : "") + '>Con IVA incluido</option></select></div></div>' +
        '<div class="vt-desg" data-k="desglose"></div>' +
        '<h3>Producto vendido</h3><div data-k="prods"></div>' +
        '<button type="button" class="vt-btn ghost sm" data-k="addprod">+ Agregar otro producto</button>' +
        '<div class="vt-sem" data-k="sem"></div>';
      host.innerHTML = h;
      pintarProductos(); pintarCalculo();
      host.querySelector('[data-k="importe"]').addEventListener("input", function(){ st.importe_base = this.value; pintarCalculo(); });
      host.querySelector('[data-k="ivamodo"]').addEventListener("change", function(){ st.iva_incluido = this.value === "1"; pintarCalculo(); });
      host.querySelector('[data-k="addprod"]').addEventListener("click", function(){ st.productos.push({ guardias: "", horas: "" }); pintarProductos(); });
    }
    function pintarProductos(){
      var box = host.querySelector('[data-k="prods"]');
      box.innerHTML = st.productos.map(function(p, i){
        var porHoras = parseFloat(p.horas) > 0 || p._ph;
        var opts = '<option value="">Turno / horas…</option>' + VC.TURNOS.map(function(t){ return '<option' + (!porHoras && p.turno === t ? " selected" : "") + '>' + t + '</option>'; }).join("") +
          '<option value="__horas"' + (porHoras ? " selected" : "") + '>Por horas…</option>';
        var viejo = !porHoras && p.turno && VC.TURNOS.indexOf(p.turno) < 0 ? '<option selected>' + esc(p.turno) + '</option>' : "";
        return '<div class="vt-prod"><input type="number" min="1" step="1" inputmode="numeric" placeholder="Guardias" data-i="' + i + '" data-f="guardias" value="' + esc(p.guardias) + '">' +
          '<div><select data-i="' + i + '" data-sel="1">' + opts.replace('<option value="__horas"', viejo + '<option value="__horas"') + '</select>' +
          '<input type="number" min="1" step="any" inputmode="decimal" placeholder="¿Cuántas horas?" data-i="' + i + '" data-f="horas" value="' + esc(p.horas) + '" style="margin-top:6px;' + (porHoras ? "" : "display:none;") + '"></div>' +
          (st.productos.length > 1 ? '<button type="button" class="vt-btn ghost sm" data-quitar="' + i + '" title="Quitar" style="margin:0;">✕</button>' : '<span></span>') + '</div>';
      }).join("");
      Array.prototype.forEach.call(box.querySelectorAll("[data-f]"), function(inp){
        inp.addEventListener("input", function(){
          st.productos[+inp.getAttribute("data-i")][inp.getAttribute("data-f")] = inp.value; pintarCalculo();
        });
      });
      Array.prototype.forEach.call(box.querySelectorAll("[data-sel]"), function(sel){
        sel.addEventListener("change", function(){
          var p = st.productos[+sel.getAttribute("data-i")];
          var hi = sel.parentNode.querySelector('[data-f="horas"]');
          if(sel.value === "__horas"){ p._ph = true; p.turno = ""; hi.style.display = ""; hi.focus(); }
          else { p._ph = false; p.turno = sel.value; p.horas = ""; hi.value = ""; hi.style.display = "none"; }
          pintarCalculo();
        });
      });
      Array.prototype.forEach.call(box.querySelectorAll("[data-quitar]"), function(b){
        b.addEventListener("click", function(){ st.productos.splice(+b.getAttribute("data-quitar"), 1); pintarProductos(); pintarCalculo(); });
      });
    }
    function calculo(){
      var imp = VC.calcularImporte(st.importe_base, st.iva_incluido);
      var g = VC.totalGuardias(st.productos);
      var pg = VC.precioPorGuardia(imp.subtotal, g);
      return { imp: imp, guardias: g, precio: pg, sem: VC.semaforo(pg) };
    }
    function pintarCalculo(){
      var c = calculo();
      host.querySelector('[data-k="desglose"]').innerHTML =
        '<div><span>Importe sin IVA</span><span>' + VC.money(c.imp.subtotal) + '</span></div><div><span>IVA (16%)</span><span>' + VC.money(c.imp.iva) + '</span></div><div class="tot"><span>Total con IVA</span><span>' + VC.money(c.imp.total) + '</span></div>';
      var sem = host.querySelector('[data-k="sem"]');
      sem.innerHTML = '<span class="dot" style="background:' + VC.semaforoColor(c.sem) + ';"></span><div><b>Semáforo: ' + VC.semaforoTexto(c.sem) + '</b><div style="font-size:12.5px;color:#5D6D7E;">' +
        (c.guardias ? c.guardias + ' guardia(s) · precio por guardia ' + VC.money(c.precio) + ' (sin IVA)' : 'Captura el importe y el número de guardias.') + '</div></div>';
    }
    pintar();
    return {
      valores: function(){
        var c = calculo();
        var prods = st.productos.filter(function(p){ return (parseInt(p.guardias, 10) || 0) > 0 || parseFloat(p.horas) > 0 || p.turno; })
          .map(function(p){
            var h = parseFloat(p.horas) > 0 ? parseFloat(p.horas) : 0;
            return { guardias: parseInt(p.guardias, 10) || 0, horas: h || "", turno: h ? "" : (p.turno || "") };
          });
        return { importe_base: numIn(st.importe_base), iva_incluido: st.iva_incluido, subtotal: c.imp.subtotal, iva: c.imp.iva, total: c.imp.total,
                 productos: prods, num_guardias: VC.totalGuardias(prods), precio_guardia: c.precio, semaforo: c.sem };
      }
    };
  }

  /* Periodo: inicio, indeterminado o duración (días/meses/años) con fecha de término automática */
  function bloquePeriodo(host, ini){
    var st = { inicio: ini.fecha_inicio || "", ind: !!ini.indeterminado, d: ini.dur_dias || 0, m: ini.dur_meses || 0, a: ini.dur_anios || 0, tocado: !!ini.fecha_inicio };
    function opts(max, v){ var o = ""; for(var i = 0; i <= max; i++) o += '<option value="' + i + '"' + (i === +v ? " selected" : "") + '>' + i + '</option>'; return o; }
    host.innerHTML = '<div class="vt-grid"><div class="vt-f"><label>Inicio del contrato</label><input type="date" data-k="inicio" value="' + esc(st.inicio) + '"><div class="hint">Por defecto es la fecha de cierre.</div></div>' +
      '<div class="vt-f"><label>Fecha de término</label><select data-k="modo"><option value="d"' + (!st.ind ? " selected" : "") + '>Por duración (se calcula sola)</option><option value="i"' + (st.ind ? " selected" : "") + '>Indeterminado</option></select></div></div>' +
      '<div data-k="dur"><div class="vt-grid3"><div class="vt-f"><label>Días</label><select data-k="d">' + opts(30, st.d) + '</select></div><div class="vt-f"><label>Meses</label><select data-k="m">' + opts(12, st.m) + '</select></div><div class="vt-f"><label>Años</label><select data-k="a">' + opts(12, st.a) + '</select></div></div></div>' +
      '<div class="vt-sem" data-k="fin"></div>';
    function actualizar(){
      host.querySelector('[data-k="dur"]').style.display = st.ind ? "none" : "";
      var fin = st.ind ? null : VC.calcularFin(st.inicio, st.a, st.m, st.d);
      host.querySelector('[data-k="fin"]').innerHTML = st.ind ? '<b>Contrato por tiempo indeterminado</b>' :
        (fin ? '<div><b>Termina el ' + VC.fmtFecha(fin) + '</b><div style="font-size:12.5px;color:#5D6D7E;">' + esc(VC.textoDuracion(st.a, st.m, st.d)) + ' a partir del ' + VC.fmtFecha(st.inicio) + '</div></div>' :
         '<span style="color:#5D6D7E;">Elige el inicio y cuántos días / meses / años dura el contrato.</span>');
    }
    host.querySelector('[data-k="inicio"]').addEventListener("input", function(){ st.inicio = this.value; st.tocado = true; actualizar(); });
    host.querySelector('[data-k="modo"]').addEventListener("change", function(){ st.ind = this.value === "i"; actualizar(); });
    ["d", "m", "a"].forEach(function(k){ host.querySelector('select[data-k="' + k + '"]').addEventListener("change", function(){ st[k] = parseInt(this.value, 10) || 0; actualizar(); }); });
    actualizar();
    return {
      setInicioSiNoTocado: function(iso){
        if(st.tocado) return;
        st.inicio = iso || ""; host.querySelector('[data-k="inicio"]').value = st.inicio; actualizar();
      },
      valores: function(){
        return { fecha_inicio: st.inicio || null, indeterminado: st.ind, dur_dias: st.ind ? 0 : st.d, dur_meses: st.ind ? 0 : st.m, dur_anios: st.ind ? 0 : st.a,
                 fecha_fin: st.ind ? null : VC.calcularFin(st.inicio, st.a, st.m, st.d) };
      }
    };
  }

  /* ================= FORMULARIO (nuevo / editar / renovación completa) ================= */
  function abrirForm(c, modo){ S.formCtx = { c: c, modo: modo }; S.vista = "form"; render(); window.scrollTo && window.scrollTo(0, 0); }

  function opcionesSimple(lista, actual, vacio){
    return (vacio ? '<option value="">' + vacio + '</option>' : "") + lista.map(function(x){ return '<option' + (x === actual ? " selected" : "") + '>' + esc(x) + '</option>'; }).join("");
  }

  function vistaForm(fc){
    var modo = fc.modo, c = fc.c ? clone(fc.c) : null;
    var d;
    if(modo === "editar"){ d = c; }
    else if(modo === "renovacion" && c){
      d = clone(c);
      d.fecha_inicio = c.fecha_fin ? VC.sumarDias(c.fecha_fin, 1) : VC.hoy();
      d.dur_dias = d.dur_meses = d.dur_anios = 0; d.indeterminado = false; d.fecha_fin = null;
      d.estudio_path = null;
    } else if(fc.dup && c){
      /* Duplicar cliente: solo datos generales del cliente; el servicio nuevo se captura desde cero */
      d = { empresa: c.empresa, tipo_persona: c.tipo_persona, contratante: clone(c.contratante || {}), productos: [], iva_incluido: false,
            fecha_prospeccion: VC.hoy(), cliente_nombre: c.cliente_nombre, contacto_nombre: c.contacto_nombre, contacto_correo: c.contacto_correo,
            contacto_telefono: c.contacto_telefono, sitio_web: c.sitio_web, direccion_fiscal: c.direccion_fiscal, origen: c.origen };
    } else {
      d = { empresa: "ROANSA", tipo_persona: "moral", contratante: {}, productos: [], iva_incluido: false, fecha_prospeccion: VC.hoy() };
    }
    var ct = clone(d.contratante || {});
    var titulo = (modo === "nuevo" && fc.dup) ? "Nuevo servicio para " + esc(c.cliente_nombre) : modo === "nuevo" ? "Nuevo cliente" : (modo === "editar" ? "Editar cliente" : "Renovación: datos del nuevo contrato");
    var empresas = Object.keys(X.empresas || { ROANSA: 1, SPG: 1 });

    var h = '<div class="vt"><button class="vt-back" data-a="volver">← Volver</button><h2>' + titulo + '</h2>';
    if(modo === "nuevo" && fc.dup) h += '<p class="sub">Se copiaron los <b>datos generales del cliente</b> (contacto, dirección fiscal, contratante, origen). Captura el nombre, la dirección, el importe, los guardias y el periodo del servicio nuevo.</p>';
    if(modo === "renovacion") h += '<p class="sub">Se copiaron los datos del contrato anterior. Corrige lo que haya cambiado (la fecha de prospección y de cierre no aplican en renovaciones).</p>';
    h += '<div id="vt-msg" style="min-height:18px;font-size:13.5px;font-weight:600;margin:4px 0;"></div>';

    if(modo !== "renovacion"){
      h += '<div class="vt-card"><h3 style="margin-top:0;">Fechas</h3><div class="vt-grid">' +
        '<div class="vt-f"><label>Fecha de prospección</label><input type="date" id="f-prosp" value="' + esc(d.fecha_prospeccion || "") + '"></div>' +
        '<div class="vt-f"><label>Fecha de cierre</label><input type="date" id="f-cierre" value="' + esc(d.fecha_cierre || "") + '"><div class="hint">Al capturarla, el cliente queda CERRADO, se avisa a Recursos Humanos y el servicio se da de alta.</div></div></div></div>';
    }

    h += '<div class="vt-card"><h3 style="margin-top:0;">Servicio y cliente</h3><div class="vt-grid">' +
      '<div class="vt-f"><label>Empresa que contrata el servicio</label><select id="f-empresa">' + opcionesSimple(empresas, d.empresa) + '</select></div>' +
      '<div class="vt-f"><label>Nombre del servicio *</label><input type="text" id="f-servicio" value="' + esc(d.servicio_nombre || "") + '" placeholder="Ej. Aldisan Logistic - Planta Toluca"><div class="hint">Este nombre se usará en Empleados y Recorridos.</div></div>' +
      '<div class="vt-f"><label>Nombre del cliente *</label><input type="text" id="f-cliente" value="' + esc(d.cliente_nombre || "") + '"></div></div>' +
      '<div class="vt-grid"><div class="vt-f"><label>Contacto (nombre)</label><input type="text" id="f-contacto" value="' + esc(d.contacto_nombre || "") + '"></div>' +
      '<div class="vt-f"><label>Correo</label><input type="email" id="f-correo" value="' + esc(d.contacto_correo || "") + '"></div>' +
      '<div class="vt-f"><label>Teléfono</label><input type="tel" id="f-tel" value="' + esc(d.contacto_telefono || "") + '"></div>' +
      '<div class="vt-f"><label>Sitio web</label><input type="text" id="f-web" value="' + esc(d.sitio_web || "") + '" placeholder="https://"></div></div>' +
      '<div class="vt-f"><label>Dirección del servicio</label><textarea id="f-dirserv" placeholder="Calle, número, colonia, alcaldía/municipio, estado, C.P.">' + esc(d.direccion_servicio || "") + '</textarea></div>' +
      '<div class="vt-grid"><div class="vt-f"><label>Ubicación (coordenadas o link de Google Maps)</label><input type="text" id="f-coord" value="' + (d.lat != null && d.lng != null ? esc(d.lat + ", " + d.lng) : "") + '" placeholder="Se llena sola con “Ubicar”"></div>' +
      '<div class="vt-f"><label>&nbsp;</label><button type="button" class="vt-btn ghost" id="f-ubicar" style="margin:0;width:100%;">📍 Ubicar dirección</button></div></div>' +
      '<div id="f-ubic-msg" style="font-size:12.5px;color:#5D6D7E;min-height:16px;"></div>' +
      '<div class="vt-f"><label>Dirección fiscal de facturación</label><textarea id="f-dirfiscal" placeholder="Calle, número, colonia, alcaldía/municipio, estado, C.P.">' + esc(d.direccion_fiscal || "") + '</textarea></div></div>';

    h += '<div class="vt-card"><h3 style="margin-top:0;">Importe del contrato y producto vendido</h3><div id="vt-imp"></div></div>';
    h += '<div class="vt-card"><h3 style="margin-top:0;">Periodo del contrato</h3><div id="vt-per"></div></div>';

    h += '<div class="vt-card"><h3 style="margin-top:0;">Origen del cliente</h3><div class="vt-grid">' +
      '<div class="vt-f"><label>Origen</label><select id="f-origen">' + opcionesSimple(VC.ORIGENES, d.origen, "Selecciona...") + '</select></div>' +
      '<div class="vt-f"><label>Estudio de vulnerabilidad (PDF)</label><input type="file" id="f-estudio" accept="application/pdf,.pdf">' +
      (d.estudio_path && modo === "editar" ? '<div class="hint">Ya hay un PDF cargado; si subes otro lo reemplaza.</div>' : '') + '</div></div></div>';

    h += '<div class="vt-card"><h3 style="margin-top:0;">Datos del contratante (para el contrato)</h3>' +
      '<div class="vt-f" style="max-width:360px;"><label>Tipo de contratante</label><select id="f-tipo"><option value="moral"' + (d.tipo_persona !== "fisica" ? " selected" : "") + '>Persona moral (empresa)</option><option value="fisica"' + (d.tipo_persona === "fisica" ? " selected" : "") + '>Persona física</option></select></div>' +
      '<div id="vt-ct"></div></div>';

    h += '<button class="vt-btn red" id="f-guardar">' + (modo === "renovacion" ? "Crear renovación" : "Guardar cliente") + '</button><button class="vt-btn ghost" data-a="volver">Cancelar</button></div>';
    S.host.innerHTML = h;

    var bImp = bloqueImporte($("#vt-imp"), d);
    var bPer = bloquePeriodo($("#vt-per"), d);
    var cierreEl = $("#f-cierre");
    if(cierreEl){
      if(!d.fecha_inicio && d.fecha_cierre) bPer.setInicioSiNoTocado(d.fecha_cierre);
      cierreEl.addEventListener("input", function(){ bPer.setInicioSiNoTocado(this.value); });
    }

    function pintarContratante(){
      var campos = $("#f-tipo").value === "fisica" ? VC.CAMPOS_FISICA : VC.CAMPOS_MORAL;
      var tit = $("#f-tipo").value === "fisica" ? "SOLO PARA PERSONAS FÍSICAS" : "SOLO PARA PERSONA MORAL";
      $("#vt-ct").innerHTML = '<div style="font-size:12px;font-weight:700;color:#C0392B;margin-bottom:8px;">' + tit + '</div><div class="vt-grid">' +
        campos.map(function(k){
          var esFecha = k[0] === "fecha_constitucion";
          return '<div class="vt-f"><label>' + esc(k[1]) + '</label><input type="' + (esFecha ? "date" : "text") + '" data-ct="' + k[0] + '" value="' + esc(ct[k[0]] || "") + '"></div>';
        }).join("") + '</div>';
      $$("[data-ct]").forEach(function(i){ i.addEventListener("input", function(){ ct[i.getAttribute("data-ct")] = i.value; }); });
    }
    pintarContratante();
    $("#f-tipo").addEventListener("change", pintarContratante);

    $$('[data-a="volver"]').forEach(function(b){ b.addEventListener("click", function(){ S.vista = fc.c ? "detalle" : "lista"; S.actual = fc.c ? fc.c.id : null; render(); }); });

    $("#f-ubicar").addEventListener("click", function(){
      var dir = val("#f-dirserv"), um = $("#f-ubic-msg");
      var pegado = VC.parsearCoordenadas(val("#f-coord"));
      if(pegado){ $("#f-coord").value = pegado.lat.toFixed(6) + ", " + pegado.lng.toFixed(6); um.style.color = "#1e8a4c"; um.textContent = "Coordenadas listas ✓"; return; }
      if(!dir){ um.style.color = "#C0392B"; um.textContent = "Primero captura la dirección del servicio."; return; }
      um.style.color = "#5D6D7E"; um.textContent = "Buscando ubicación...";
      VC.geocodificar(dir).then(function(g){
        if(!g){ um.style.color = "#C0392B"; um.textContent = "No se encontró. Agrega colonia, alcaldía y estado, o pega las coordenadas / link de Google Maps."; return; }
        $("#f-coord").value = g.lat.toFixed(6) + ", " + g.lng.toFixed(6);
        um.style.color = "#1e8a4c"; um.textContent = "Ubicado ✓ " + g.nombre;
      }).catch(function(){ um.style.color = "#C0392B"; um.textContent = "No se pudo consultar el mapa. Revisa tu internet."; });
    });

    $("#f-guardar").addEventListener("click", function(){ guardarForm(fc, d, bImp, bPer, ct, this); });
  }

  function guardarForm(fc, d, bImp, bPer, ct, btn){
    var modo = fc.modo;
    var servicio = val("#f-servicio"), cliente = val("#f-cliente");
    if(!servicio || !cliente){ aviso("Captura el nombre del servicio y el nombre del cliente.", true); return; }
    var cierre = $("#f-cierre") ? val("#f-cierre") : "";
    var imp = bImp.valores(), per = bPer.valores();
    var cerrado = modo === "renovacion" || !!cierre || (modo === "editar" && d.estatus === "cerrado");
    if(modo === "editar" && d.estatus === "cerrado" && !cierre){ aviso("Este cliente ya está cerrado: la fecha de cierre es obligatoria.", true); return; }
    if(cerrado){
      if(!(imp.importe_base > 0)){ aviso("Para cerrar, captura el importe del contrato.", true); return; }
      if(!imp.productos.length || imp.productos.some(function(p){ return !VC.productoValido(p); })){ aviso("Para cerrar, captura número de guardias y horas de cada producto.", true); return; }
      if(!per.fecha_inicio){ aviso("Para cerrar, captura el inicio del contrato.", true); return; }
      if(!per.indeterminado && !per.fecha_fin){ aviso("Para cerrar, elige “Indeterminado” o la duración del contrato (días, meses o años).", true); return; }
      if(!val("#f-dirserv")){ aviso("Para cerrar, captura la dirección del servicio.", true); return; }
    }
    btn.disabled = true; aviso("Guardando...", false);

    var id = (modo === "editar") ? d.id : uuid();
    var vendedorId = (modo === "editar") ? d.vendedor_id : X.user.id;
    var fila = {
      empresa: val("#f-empresa") || "ROANSA",
      estatus: cerrado ? "cerrado" : "prospecto",
      fecha_prospeccion: $("#f-prosp") ? (val("#f-prosp") || null) : null,
      fecha_cierre: modo === "renovacion" ? null : (cierre || null),
      servicio_nombre: servicio, direccion_servicio: val("#f-dirserv") || null,
      cliente_nombre: cliente, contacto_nombre: val("#f-contacto") || null, contacto_correo: val("#f-correo") || null,
      contacto_telefono: val("#f-tel") || null, sitio_web: val("#f-web") || null, direccion_fiscal: val("#f-dirfiscal") || null,
      importe_base: imp.importe_base, iva_incluido: imp.iva_incluido, subtotal: imp.subtotal, iva: imp.iva, total: imp.total,
      productos: imp.productos, num_guardias: imp.num_guardias, precio_guardia: imp.precio_guardia, semaforo: imp.semaforo,
      fecha_inicio: per.fecha_inicio, indeterminado: per.indeterminado, dur_dias: per.dur_dias, dur_meses: per.dur_meses, dur_anios: per.dur_anios, fecha_fin: per.fecha_fin,
      origen: val("#f-origen") || null,
      tipo_persona: val("#f-tipo") || "moral", contratante: ct
    };
    var co = VC.parsearCoordenadas(val("#f-coord"));
    fila.lat = co ? co.lat : null; fila.lng = co ? co.lng : null;
    if(modo === "nuevo"){ fila.id = id; fila.vendedor_id = vendedorId; fila.vendedor_nombre = X.user.nombre; fila.tipo_registro = "nuevo"; }
    if(modo === "renovacion"){
      fila.id = id; fila.vendedor_id = fc.c.vendedor_id; fila.vendedor_nombre = fc.c.vendedor_nombre; fila.tipo_registro = "renovacion"; fila.renovacion_de = fc.c.id;
    }

    var archivo = $("#f-estudio") && $("#f-estudio").files[0];
    var pSubida = Promise.resolve(null);
    if(archivo){
      var ruta = "ventas/" + (modo === "editar" ? vendedorId : (modo === "renovacion" ? fc.c.vendedor_id : X.user.id)) + "/" + id + "/estudio_vulnerabilidad_" + Date.now() + ".pdf";
      pSubida = X.sb.storage.from("documentos").upload(ruta, archivo, { contentType: "application/pdf", upsert: false }).then(function(r){
        if(r.error) throw new Error("No se pudo subir el PDF: " + r.error.message);
        return ruta;
      });
    }
    var pGeo = Promise.resolve();
    if(fila.lat == null && fila.direccion_servicio){
      pGeo = VC.geocodificar(fila.direccion_servicio).then(function(g){ if(g){ fila.lat = g.lat; fila.lng = g.lng; } }).catch(function(){});
    }
    Promise.all([pSubida, pGeo]).then(function(res){
      if(res[0]) fila.estudio_path = res[0];
      var op = (modo === "editar") ? X.sb.from("clientes_ventas").update(fila).eq("id", id) : X.sb.from("clientes_ventas").insert(fila);
      return op;
    }).then(function(r){
      if(r.error) throw new Error(r.error.message);
      if(modo === "renovacion"){
        return X.sb.from("clientes_ventas").update({ renovar: "si", mismos_datos: !!fc.mismos, renovado_en: id }).eq("id", fc.c.id).then(function(r2){
          if(r2.error) throw new Error(r2.error.message);
        });
      }
    }).then(function(){ return recargarYVer("detalle", id); })
      .catch(function(e){ btn.disabled = false; aviso(e.message || String(e), true); });
  }

  /* ================= DETALLE ================= */
  function kv(k, v){ return (v === null || v === undefined || v === "") ? "" : '<dt>' + esc(k) + '</dt><dd>' + v + '</dd>'; }
  function vistaDetalle(c){
    if(!c){ S.vista = "lista"; return render(); }
    var editable = puedeEditar(c);
    var ct = c.contratante || {};
    var h = '<div class="vt"><button class="vt-back" data-a="lista">← Todos los clientes</button>';
    var cad = cadena(c), esVigente = !c.renovado_en;
    h += '<div class="vt-title"><span class="vt-dot" style="background:' + VC.semaforoColor(c.semaforo) + ';width:18px;height:18px;"></span>' + esc(c.servicio_nombre) + '</div>';
    h += '<p class="sub">' + esc(c.cliente_nombre) + ' · ' + esc(c.vendedor_nombre || "") + ' · ' + (c.estatus === "cerrado" ? "Cliente cerrado" : "Prospecto") + ' · ' + esc(c.empresa || "") + (cad.length > 1 ? " · Contrato " + (cad.indexOf(c) + 1) + " de " + cad.length : "") + '</p>';
    if(!esVigente) h += '<div class="vt-card" style="background:#fff8e6;border-color:#f3d28a;">Estás viendo un <b>contrato anterior</b> de este cliente. <a href="#" data-a="ir-actual">Ir al contrato actual</a></div>';
    h += '<div id="vt-msg" style="min-height:18px;font-size:13.5px;font-weight:600;margin:4px 0;"></div>';

    h += '<div style="margin-bottom:8px;">';
    if(editable){
      h += '<button class="vt-btn red" data-a="editar">✏️ Editar datos</button>';
      if(c.estatus === "cerrado" && esVigente) h += '<button class="vt-btn" data-a="actualizar">💲 Actualizar precio / elementos</button>';
    }
    if(puedeCrear()) h += '<button class="vt-btn ghost" data-a="duplicar" title="Mismo cliente, otro servicio">📑 Duplicar cliente (nuevo servicio)</button>';
    if(c.estatus === "cerrado") h += '<button class="vt-btn green" data-a="contrato">📄 Generar contrato (Word)</button>';
    h += '</div>';

    h += '<div class="vt-sem"><span class="dot" style="background:' + VC.semaforoColor(c.semaforo) + ';"></span><div><b>Semáforo: ' + VC.semaforoTexto(c.semaforo) + '</b><div style="font-size:12.5px;color:#5D6D7E;">' +
      (c.num_guardias ? c.num_guardias + ' guardia(s) · precio por guardia ' + VC.money(c.precio_guardia) + ' (sin IVA)' : 'Sin guardias capturados') + '</div></div></div>';

    h += '<div class="vt-card"><h3 style="margin-top:0;">Contrato</h3><dl class="vt-kv">' +
      kv("Vendedor", esc(c.vendedor_nombre)) + kv("Prospección", VC.fmtFecha(c.fecha_prospeccion)) + kv("Cierre", VC.fmtFecha(c.fecha_cierre)) +
      kv("Importe sin IVA", VC.money(c.subtotal)) + kv("IVA", VC.money(c.iva)) + kv("Total con IVA", "<b>" + VC.money(c.total) + "</b>") +
      kv("Producto", (c.productos || []).map(function(p){ return esc(VC.descProducto(p)); }).join("<br>")) +
      kv("Inicio", VC.fmtFecha(c.fecha_inicio)) +
      kv("Término", c.indeterminado ? "Indeterminado" : VC.fmtFecha(c.fecha_fin)) +
      kv("Vigencia", c.indeterminado ? "" : esc(VC.textoDuracion(c.dur_anios, c.dur_meses, c.dur_dias))) +
      kv("Estado", pillVigencia(c)) + '</dl></div>';

    h += '<div class="vt-card"><h3 style="margin-top:0;">Contrato firmado (archivos)</h3><div id="vt-ctos" class="sub">Cargando...</div>' +
      (editable ? '<div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap;align-items:center;"><input type="file" id="ct-file" accept=".pdf,.doc,.docx,image/*"><button class="vt-btn sm" data-a="subir-ct" style="margin:0;">Adjuntar contrato</button></div>' : '') + '</div>';
    h += '<div class="vt-card"><h3 style="margin-top:0;">Adendums</h3><div id="vt-adds" class="sub">Cargando...</div>' +
      (editable && c.estatus === "cerrado" && esVigente ? '<div style="margin-top:8px;"><button class="vt-btn red" data-a="adendum" style="margin:0;">➕ Nuevo adendum</button></div>' : '') + '</div>';
    h += '<div class="vt-card"><h3 style="margin-top:0;">Cliente y servicio</h3><dl class="vt-kv">' +
      kv("Contacto", esc(c.contacto_nombre)) + kv("Correo", esc(c.contacto_correo)) + kv("Teléfono", esc(c.contacto_telefono)) + kv("Sitio web", esc(c.sitio_web)) +
      kv("Dirección del servicio", esc(c.direccion_servicio)) +
      kv("Ubicación", (c.lat != null && c.lng != null) ? '<a href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(c.lat + "," + c.lng) + '" target="_blank" rel="noopener">Ver en mapa</a>' : '<span style="color:#b9770e;">Sin ubicar</span>') +
      kv("Dirección fiscal", esc(c.direccion_fiscal)) + kv("Origen", esc(c.origen)) +
      kv("Estudio de vulnerabilidad", c.estudio_path ? '<a href="#" data-a="estudio">Abrir PDF</a>' : "") + '</dl></div>';

    var campos = c.tipo_persona === "fisica" ? VC.CAMPOS_FISICA : VC.CAMPOS_MORAL;
    var filas = campos.map(function(k){ return kv(k[1], esc(ct[k[0]])); }).join("");
    h += '<div class="vt-card"><h3 style="margin-top:0;">Contratante · ' + (c.tipo_persona === "fisica" ? "Persona física" : "Persona moral") + '</h3>' +
      (filas ? '<dl class="vt-kv">' + filas + '</dl>' : '<div class="sub">Sin datos del contratante. Edita el cliente para capturarlos.</div>') + '</div>';

    /* Renovación */
    if(c.estatus === "cerrado" && !c.indeterminado && esVigente){
      h += '<div class="vt-card" id="vt-renov"><h3 style="margin-top:0;">Renovación del contrato</h3>';
      {
        var d = VC.diasEntre(VC.hoy(), c.fecha_fin);
        h += '<div class="sub">' + (d === null ? "" : (d < 0 ? "Venció hace " + (-d) + " día(s)." : "Faltan " + d + " día(s) para que termine.")) + '</div>';
        if(editable){
          h += '<div class="vt-grid"><div class="vt-f"><label>¿Renovar contrato?</label><select id="r-renovar"><option value="">Sin decisión</option><option value="si"' + (c.renovar === "si" ? " selected" : "") + '>Sí</option><option value="no"' + (c.renovar === "no" ? " selected" : "") + '>No</option></select></div></div><div id="r-extra"></div>';
        } else {
          h += '<div>' + (c.renovar === "no" ? '<span class="vt-pill bad">No renueva</span> ' + esc(c.motivo_no_renueva === "Otro" ? (c.motivo_no_renueva_otro || "Otro") : (c.motivo_no_renueva || "")) : (c.renovar === "si" ? '<span class="vt-pill ok">Va a renovar</span>' : '<span class="vt-pill">Sin decisión</span>')) + '</div>';
        }
      }
      h += '</div>';
    }
    h += '<div class="vt-card"><h3 style="margin-top:0;">Línea de tiempo del cliente</h3><div id="vt-hist" class="vt-tl"></div></div></div>';
    S.host.innerHTML = h;

    $('[data-a="lista"]').addEventListener("click", function(){ S.vista = "lista"; render(); });
    var be = $('[data-a="editar"]'); if(be) be.addEventListener("click", function(){ abrirForm(c, "editar"); });
    var bd = $('[data-a="duplicar"]'); if(bd) bd.addEventListener("click", function(){ S.formCtx = { c: c, modo: "nuevo", dup: true }; S.vista = "form"; render(); window.scrollTo && window.scrollTo(0, 0); });
    var ba = $('[data-a="actualizar"]'); if(ba) ba.addEventListener("click", function(){ S.vista = "actualizar"; render(); });
    var bad = $('[data-a="adendum"]'); if(bad) bad.addEventListener("click", function(){ S.vista = "adendum"; render(); window.scrollTo && window.scrollTo(0, 0); });
    var bsc = $('[data-a="subir-ct"]'); if(bsc) bsc.addEventListener("click", function(){ subirContrato(c, bsc); });
    var bc = $('[data-a="contrato"]'); if(bc) bc.addEventListener("click", function(){ generarContrato(c, bc); });
    var bs = $('[data-a="estudio"]'); if(bs) bs.addEventListener("click", function(ev){
      ev.preventDefault();
      X.sb.storage.from("documentos").createSignedUrl(c.estudio_path, 600).then(function(r){
        if(r.error || !r.data){ aviso("No se pudo abrir el PDF: " + (r.error ? r.error.message : ""), true); return; }
        root.open(r.data.signedUrl, "_blank");
      });
    });
    var ia = $('[data-a="ir-actual"]'); if(ia) ia.addEventListener("click", function(ev){ ev.preventDefault(); S.actual = cad[cad.length - 1].id; render(); });
    cargarHistorial(c, cad);
    var sel = $("#r-renovar"); if(sel){ sel.addEventListener("change", function(){ pintarRenovacion(c); }); pintarRenovacion(c); }
  }

  /* Línea de tiempo: contratos (inicial y renovaciones) + actualizaciones de precio/elementos */
  function pintarLinea(c, cad, ups, adds){
    var box = $("#vt-hist"); if(!box) return;
    var ev = [];
    cad.forEach(function(k, i){
      var fin = k.indeterminado ? "Indeterminado" : (VC.fmtFechaCorta(k.fecha_fin) || "sin fecha");
      var txt = '<b>' + (i === 0 ? "Contrato inicial" : "Renovación · contrato " + (i + 1)) + '</b>' + (k.id === c.id ? ' <span class="vt-pill ok">Estás aquí</span>' : '') +
        '<br>' + (VC.fmtFechaCorta(k.fecha_inicio) || "") + ' → ' + fin + ' · ' + VC.money(k.subtotal) + ' + IVA · ' + (k.num_guardias || 0) + ' guardia(s)';
      if(k.renovar === "no" && !k.renovado_en) txt += '<br><span style="color:#C0392B;">No renueva: ' + esc(k.motivo_no_renueva === "Otro" ? (k.motivo_no_renueva_otro || "Otro") : (k.motivo_no_renueva || "")) + '</span>';
      ev.push({ f: k.fecha_inicio || k.fecha_cierre || (k.created_at || "").slice(0, 10), html: txt, id: k.id, tipo: "c", o: i });
    });
    (ups || []).forEach(function(a){
      ev.push({ f: a.fecha, tipo: "u", o: 0, html: '<b>Actualización de precio / elementos</b> · ' + VC.fmtFechaCorta(a.fecha) + ' · ' + esc(a.usuario_nombre || "") +
        '<br>Importe: ' + VC.money(a.importe_anterior) + ' → <b>' + VC.money(a.importe_nuevo) + '</b> · Guardias: ' + (a.guardias_anterior == null ? "-" : a.guardias_anterior) + ' → <b>' + (a.guardias_nuevo == null ? "-" : a.guardias_nuevo) +
        '</b><br><span style="color:#5D6D7E;">Razón: ' + esc(a.motivo) + '</span>' });
    });
    (adds || []).forEach(function(a){
      ev.push({ f: a.fecha, tipo: "u", o: 1, html: htmlAdendum(a, false) });
    });
    ev.sort(function(x, y){ return (y.f || "").localeCompare(x.f || "") || (y.o - x.o); });
    box.innerHTML = ev.map(function(e){
      return '<div class="it ' + (e.tipo === "u" ? "upd" : "") + (e.id === c.id ? " cur" : "") + '"><div' + (e.tipo === "c" && e.id !== c.id ? ' class="clic" data-ir="' + esc(e.id) + '"' : "") + '>' + e.html + '</div></div>';
    }).join("") || '<div class="sub">Sin movimientos.</div>';
    $$("[data-ir]", box).forEach(function(n){ n.addEventListener("click", function(){ S.actual = n.getAttribute("data-ir"); render(); }); });
  }
  function cargarHistorial(c, cad){
    pintarLinea(c, cad, [], []);
    var ids = cad.map(function(k){ return k.id; });
    var pUp = X.sb.from("ventas_actualizaciones").select("*").in("cliente_id", ids).order("created_at", { ascending: false });
    var pAd = X.sb.from("ventas_adendums").select("*").in("cliente_id", ids).order("created_at", { ascending: false });
    var pCt = X.sb.from("ventas_contratos_archivos").select("*").eq("cliente_id", c.id).order("created_at", { ascending: false });
    Promise.all([pUp, pAd, pCt]).then(function(res){
      var ups = res[0].error ? [] : (res[0].data || []);
      var adds = res[1].error ? [] : (res[1].data || []);
      var ctos = res[2].error ? [] : (res[2].data || []);
      pintarLinea(c, cad, ups, adds);
      pintarArchivos(c, ctos, adds.filter(function(a){ return a.cliente_id === c.id; }), !!(res[1].error || res[2].error));
    });
  }

  /* ---- contrato adjunto y adendums ---- */
  function nombreSeguro(n){ return String(n || "archivo").replace(/[^A-Za-z0-9._-]+/g, "_").slice(-80); }
  function subirArchivo(c, carpeta, archivo){
    var ruta = "ventas/" + (c.vendedor_id || X.user.id) + "/" + c.id + "/" + carpeta + "_" + Date.now() + "_" + nombreSeguro(archivo.name);
    return X.sb.storage.from("documentos").upload(ruta, archivo, { contentType: archivo.type || "application/octet-stream", upsert: false }).then(function(r){
      if(r.error) throw new Error("No se pudo subir el archivo: " + r.error.message);
      return ruta;
    });
  }
  function enlaceArchivo(path, nombre){
    return '<a href="#" data-abrir="' + esc(path) + '">📎 ' + esc(nombre || "Abrir archivo") + '</a>';
  }
  function cambiosAdendum(a){
    var an = a.antes || {}, de = a.despues || {}, l = [];
    function fin(o){ return o.indeterminado ? "Indeterminado" : (VC.fmtFechaCorta(o.fecha_fin) || "sin fecha"); }
    function prods(o){ return (o.productos || []).map(function(p){ return VC.descProducto(p); }).join(" + ") || "-"; }
    if(an.subtotal !== de.subtotal) l.push("Importe sin IVA: " + VC.money(an.subtotal) + " → <b>" + VC.money(de.subtotal) + "</b>");
    if(an.num_guardias !== de.num_guardias) l.push("Guardias: " + (an.num_guardias == null ? "-" : an.num_guardias) + " → <b>" + (de.num_guardias == null ? "-" : de.num_guardias) + "</b>");
    if(prods(an) !== prods(de)) l.push("Servicio / horas: " + esc(prods(an)) + " → <b>" + esc(prods(de)) + "</b>");
    if(fin(an) !== fin(de)) l.push("Fecha de finalización: " + fin(an) + " → <b>" + fin(de) + "</b>");
    return l;
  }
  function htmlAdendum(a, enTarjeta){
    var l = cambiosAdendum(a);
    return '<b>Adendum</b> · ' + VC.fmtFechaCorta(a.fecha) + ' · ' + esc(a.usuario_nombre || "") +
      (l.length ? '<br>' + l.join("<br>") : "") +
      '<br><span style="color:#5D6D7E;">' + esc(a.motivo) + '</span>' +
      (a.archivo_path ? '<br>' + enlaceArchivo(a.archivo_path, a.archivo_nombre) : "");
  }
  function pintarArchivos(c, ctos, adds, fallo){
    var bc = $("#vt-ctos"), ba = $("#vt-adds");
    if(fallo){
      var m = '<span style="color:#b9770e;">No se pudo leer esta sección. ¿Ya corriste la migración 26 en Supabase?</span>';
      if(bc) bc.innerHTML = m; if(ba) ba.innerHTML = m; return;
    }
    if(bc) bc.innerHTML = ctos.length ? ctos.map(function(k){
      return '<div style="margin:3px 0;">' + enlaceArchivo(k.storage_path, k.nombre_archivo) + ' <span style="color:#7f8c8d;font-size:12px;">· ' + VC.fmtFechaCorta((k.created_at || "").slice(0, 10)) + ' · ' + esc(k.usuario_nombre || "") + '</span></div>';
    }).join("") : "Sin contrato adjunto.";
    if(ba) ba.innerHTML = adds.length ? adds.map(function(a){ return '<div style="margin:0 0 10px;font-size:13.5px;color:#2c3e50;">' + htmlAdendum(a, true) + '</div>'; }).join("") : "Sin adendums.";
    $$("[data-abrir]").forEach(function(n){
      n.addEventListener("click", function(ev){
        ev.preventDefault();
        X.sb.storage.from("documentos").createSignedUrl(n.getAttribute("data-abrir"), 600).then(function(r){
          if(r.error || !r.data){ aviso("No se pudo abrir el archivo: " + (r.error ? r.error.message : ""), true); return; }
          root.open(r.data.signedUrl, "_blank");
        });
      });
    });
  }
  function subirContrato(c, btn){
    var f = $("#ct-file") && $("#ct-file").files[0];
    if(!f){ aviso("Elige primero el archivo del contrato.", true); return; }
    btn.disabled = true; aviso("Subiendo...", false);
    subirArchivo(c, "contrato", f).then(function(ruta){
      return X.sb.from("ventas_contratos_archivos").insert({ cliente_id: c.id, nombre_archivo: f.name, storage_path: ruta, usuario_id: X.user.id, usuario_nombre: X.user.nombre });
    }).then(function(r){
      if(r.error) throw new Error(r.error.message);
      return recargarYVer("detalle", c.id);
    }).then(function(){ aviso("Contrato adjuntado.", false); })
      .catch(function(e){ btn.disabled = false; aviso(e.message || String(e), true); });
  }
  function vistaAdendum(c){
    if(!c){ S.vista = "lista"; return render(); }
    var h = '<div class="vt"><button class="vt-back" data-a="volver">← Volver</button><h2>Nuevo adendum</h2>' +
      '<p class="sub">' + esc(c.cliente_nombre) + ' · ' + esc(c.servicio_nombre) + '. Modifica solo lo que cambia; al guardar, el cliente queda con los nuevos datos y el adendum con su historial.</p>' +
      '<div class="vt-card"><div class="sub">Actual: <b>' + VC.money(c.subtotal) + '</b> sin IVA · ' + (c.productos || []).map(function(p){ return esc(VC.descProducto(p)); }).join(" + ") +
      ' · Termina: <b>' + (c.indeterminado ? "Indeterminado" : (VC.fmtFecha(c.fecha_fin) || "sin fecha")) + '</b></div></div>' +
      '<div id="vt-msg" style="min-height:18px;font-size:13.5px;font-weight:600;"></div>' +
      '<div class="vt-card"><h3 style="margin-top:0;">Monto, guardias y horas</h3><div id="vt-imp"></div></div>' +
      '<div class="vt-card"><h3 style="margin-top:0;">Fecha de finalización</h3><div class="vt-grid">' +
      '<div class="vt-f"><label>Nueva fecha de finalización</label><input type="date" id="a-fin" value="' + esc(c.fecha_fin || "") + '"></div>' +
      '<div class="vt-f"><label>&nbsp;</label><label style="font-weight:600;"><input type="checkbox" id="a-ind"' + (c.indeterminado ? " checked" : "") + '> Contrato indeterminado</label></div></div></div>' +
      '<div class="vt-card"><div class="vt-grid"><div class="vt-f"><label>Fecha del adendum</label><input type="date" id="a-fecha" value="' + VC.hoy() + '"></div>' +
      '<div class="vt-f"><label>Archivo del adendum (PDF, Word o imagen)</label><input type="file" id="a-file" accept=".pdf,.doc,.docx,image/*"></div>' +
      '<div class="vt-f"><label>Motivo / descripción del adendum *</label><textarea id="a-motivo" placeholder="Ej. Se amplía el servicio a 2 guardias de 12 horas y se extiende la vigencia."></textarea></div></div></div>' +
      '<button class="vt-btn red" id="a-guardar">Guardar adendum</button><button class="vt-btn ghost" data-a="volver">Cancelar</button></div>';
    S.host.innerHTML = h;
    var bImp = bloqueImporte($("#vt-imp"), c);
    function sincronizar(){ $("#a-fin").disabled = $("#a-ind").checked; }
    $("#a-ind").addEventListener("change", sincronizar); sincronizar();
    $$('[data-a="volver"]').forEach(function(b){ b.addEventListener("click", function(){ S.vista = "detalle"; render(); }); });
    $("#a-guardar").addEventListener("click", function(){
      var btn = this, imp = bImp.valores(), motivo = val("#a-motivo"), archivo = $("#a-file").files[0];
      var ind = $("#a-ind").checked, fin = ind ? null : (val("#a-fin") || null);
      if(!(imp.importe_base > 0)){ aviso("Captura el importe del contrato.", true); return; }
      if(!imp.productos.length || imp.productos.some(function(p){ return !VC.productoValido(p); })){ aviso("Captura guardias y horas de cada producto.", true); return; }
      if(!ind && !fin){ aviso("Elige la fecha de finalización o marca “indeterminado”.", true); return; }
      if(!motivo){ aviso("Escribe el motivo o descripción del adendum.", true); return; }
      var antes = { importe_base: c.importe_base, subtotal: c.subtotal, iva: c.iva, total: c.total, productos: c.productos || [], num_guardias: c.num_guardias, fecha_fin: c.fecha_fin || null, indeterminado: !!c.indeterminado };
      var despues = { importe_base: imp.importe_base, subtotal: imp.subtotal, iva: imp.iva, total: imp.total, productos: imp.productos, num_guardias: imp.num_guardias, fecha_fin: fin, indeterminado: ind };
      if(!archivo && !cambiosAdendum({ antes: antes, despues: despues }).length){ aviso("No hay cambios ni archivo: modifica algo o adjunta el adendum.", true); return; }
      btn.disabled = true; aviso("Guardando...", false);
      var pSub = archivo ? subirArchivo(c, "adendum", archivo) : Promise.resolve(null);
      pSub.then(function(ruta){
        return X.sb.from("ventas_adendums").insert({ cliente_id: c.id, fecha: val("#a-fecha") || VC.hoy(), motivo: motivo,
          archivo_nombre: archivo ? archivo.name : null, archivo_path: ruta, antes: antes, despues: despues, usuario_id: X.user.id, usuario_nombre: X.user.nombre });
      }).then(function(r){
        if(r.error) throw new Error(r.error.message);
        var cambios = clone(imp); cambios.fecha_fin = fin; cambios.indeterminado = ind;
        if(ind){ cambios.dur_dias = 0; cambios.dur_meses = 0; cambios.dur_anios = 0; }
        return X.sb.from("clientes_ventas").update(cambios).eq("id", c.id);
      }).then(function(r2){
        if(r2.error) throw new Error(r2.error.message);
        return recargarYVer("detalle", c.id);
      }).catch(function(e){ btn.disabled = false; aviso(e.message || String(e), true); });
    });
  }

  /* ---- decisión de renovación ---- */
  function pintarRenovacion(c){
    var sel = $("#r-renovar").value, box = $("#r-extra");
    if(sel === "no"){
      box.innerHTML = '<div class="vt-grid"><div class="vt-f"><label>¿Por qué no se renueva?</label><select id="r-motivo">' + opcionesSimple(VC.MOTIVOS_NO_RENUEVA, c.motivo_no_renueva, "Selecciona el motivo...") + '</select></div>' +
        '<div class="vt-f" id="r-otro-box" style="display:none;"><label>Especifica</label><input type="text" id="r-otro" value="' + esc(c.motivo_no_renueva_otro || "") + '"></div></div>' +
        '<button class="vt-btn red" id="r-guardar-no">Guardar decisión</button>';
      var mot = $("#r-motivo");
      function otro(){ $("#r-otro-box").style.display = mot.value === "Otro" ? "" : "none"; }
      mot.addEventListener("change", otro); otro();
      $("#r-guardar-no").addEventListener("click", function(){
        if(!mot.value){ aviso("Elige el motivo por el que no se renueva.", true); return; }
        if(mot.value === "Otro" && !val("#r-otro")){ aviso("Especifica el motivo.", true); return; }
        X.sb.from("clientes_ventas").update({ renovar: "no", motivo_no_renueva: mot.value, motivo_no_renueva_otro: mot.value === "Otro" ? val("#r-otro") : null }).eq("id", c.id).then(function(r){
          if(r.error){ aviso(r.error.message, true); return; }
          recargarYVer("detalle", c.id);
        });
      });
    } else if(sel === "si"){
      box.innerHTML = '<div class="vt-grid"><div class="vt-f"><label>¿Se confirman los mismos datos?</label><select id="r-mismos"><option value="">Selecciona...</option><option value="si">Sí, todo igual (solo cambia precio y número de elementos)</option><option value="no">No, hay datos que cambian</option></select></div></div><div id="r-mismos-extra"></div>';
      $("#r-mismos").addEventListener("change", function(){
        if(this.value === "si"){ S.renModo = "rapida"; S.vista = "renovar"; render(); }
        else if(this.value === "no"){ S.formCtx = { c: c, modo: "renovacion", mismos: false }; S.vista = "form"; render(); }
      });
    } else { box.innerHTML = ""; }
  }

  /* ---- renovación rápida: mismos datos, solo precio, elementos y periodo ---- */
  function vistaRenovar(c){
    var d = clone(c);
    d.fecha_inicio = c.fecha_fin ? VC.sumarDias(c.fecha_fin, 1) : VC.hoy();
    d.dur_dias = d.dur_meses = d.dur_anios = 0; d.indeterminado = false;
    var h = '<div class="vt"><button class="vt-back" data-a="volver">← Volver</button><h2>Renovar: ' + esc(c.cliente_nombre) + '</h2>' +
      '<p class="sub">Todo queda igual que el contrato anterior. Captura el precio, el número de elementos y el nuevo periodo.</p><div id="vt-msg" style="min-height:18px;font-size:13.5px;font-weight:600;"></div>' +
      '<div class="vt-card"><h3 style="margin-top:0;">Importe y producto</h3><div id="vt-imp"></div></div>' +
      '<div class="vt-card"><h3 style="margin-top:0;">Nuevo periodo</h3><div id="vt-per"></div></div>' +
      '<button class="vt-btn red" id="r-crear">Crear renovación</button><button class="vt-btn ghost" data-a="volver">Cancelar</button></div>';
    S.host.innerHTML = h;
    var bImp = bloqueImporte($("#vt-imp"), d), bPer = bloquePeriodo($("#vt-per"), d);
    $$('[data-a="volver"]').forEach(function(b){ b.addEventListener("click", function(){ S.vista = "detalle"; render(); }); });
    $("#r-crear").addEventListener("click", function(){
      var btn = this, imp = bImp.valores(), per = bPer.valores();
      if(!(imp.importe_base > 0)){ aviso("Captura el importe.", true); return; }
      if(!imp.productos.length || imp.productos.some(function(p){ return !VC.productoValido(p); })){ aviso("Captura guardias y horas de cada producto.", true); return; }
      if(!per.fecha_inicio || (!per.indeterminado && !per.fecha_fin)){ aviso("Captura el inicio y la duración (o indeterminado).", true); return; }
      btn.disabled = true; aviso("Guardando...", false);
      var nuevo = clone(c);
      ["created_at", "updated_at", "contrato_generado_at", "renovado_en", "renovar", "mismos_datos", "motivo_no_renueva", "motivo_no_renueva_otro", "estudio_path"].forEach(function(k){ delete nuevo[k]; });
      var id = uuid();
      Object.assign(nuevo, imp, per, { id: id, estatus: "cerrado", tipo_registro: "renovacion", renovacion_de: c.id, fecha_prospeccion: null, fecha_cierre: null,
        vendedor_id: c.vendedor_id, vendedor_nombre: c.vendedor_nombre });
      X.sb.from("clientes_ventas").insert(nuevo).then(function(r){
        if(r.error) throw new Error(r.error.message);
        return X.sb.from("clientes_ventas").update({ renovar: "si", mismos_datos: true, renovado_en: id }).eq("id", c.id);
      }).then(function(r2){
        if(r2.error) throw new Error(r2.error.message);
        return recargarYVer("detalle", id);
      }).catch(function(e){ btn.disabled = false; aviso(e.message || String(e), true); });
    });
  }

  /* ================= ACTUALIZAR PRECIO / ELEMENTOS ================= */
  function vistaActualizar(c){
    var h = '<div class="vt"><button class="vt-back" data-a="volver">← Volver</button><h2>Actualizar precio y número de elementos</h2>' +
      '<p class="sub">' + esc(c.cliente_nombre) + ' · ' + esc(c.servicio_nombre) + '. Queda registrado con fecha y razón.</p>' +
      '<div class="vt-card"><div class="sub">Actual: <b>' + VC.money(c.subtotal) + '</b> sin IVA · <b>' + (c.num_guardias || 0) + '</b> guardia(s)</div></div>' +
      '<div id="vt-msg" style="min-height:18px;font-size:13.5px;font-weight:600;"></div>' +
      '<div class="vt-card"><div id="vt-imp"></div></div>' +
      '<div class="vt-card"><div class="vt-grid"><div class="vt-f"><label>Fecha de la actualización</label><input type="date" id="u-fecha" value="' + VC.hoy() + '"></div>' +
      '<div class="vt-f"><label>Razón de la actualización *</label><textarea id="u-motivo" placeholder="Ej. Incremento anual pactado, se agregó un guardia de 12 horas..."></textarea></div></div></div>' +
      '<button class="vt-btn red" id="u-guardar">Guardar actualización</button><button class="vt-btn ghost" data-a="volver">Cancelar</button></div>';
    S.host.innerHTML = h;
    var bImp = bloqueImporte($("#vt-imp"), c);
    $$('[data-a="volver"]').forEach(function(b){ b.addEventListener("click", function(){ S.vista = "detalle"; render(); }); });
    $("#u-guardar").addEventListener("click", function(){
      var btn = this, imp = bImp.valores(), motivo = val("#u-motivo");
      if(!(imp.importe_base > 0)){ aviso("Captura el nuevo importe.", true); return; }
      if(!imp.productos.length || imp.productos.some(function(p){ return !VC.productoValido(p); })){ aviso("Captura guardias y horas de cada producto.", true); return; }
      if(!motivo){ aviso("Escribe la razón de la actualización.", true); return; }
      btn.disabled = true; aviso("Guardando...", false);
      var hist = { cliente_id: c.id, fecha: val("#u-fecha") || VC.hoy(), motivo: motivo, importe_anterior: c.subtotal, importe_nuevo: imp.subtotal,
        guardias_anterior: c.num_guardias, guardias_nuevo: imp.num_guardias, usuario_id: X.user.id, usuario_nombre: X.user.nombre };
      X.sb.from("ventas_actualizaciones").insert(hist).then(function(r){
        if(r.error) throw new Error(r.error.message);
        return X.sb.from("clientes_ventas").update(imp).eq("id", c.id);
      }).then(function(r2){
        if(r2.error) throw new Error(r2.error.message);
        return recargarYVer("detalle", c.id);
      }).catch(function(e){ btn.disabled = false; aviso(e.message || String(e), true); });
    });
  }

  /* ================= CONTRATO (Word desde el machote) ================= */
  function cargarLibsDocx(){
    if(root.PizZip && root.docxtemplater) return Promise.resolve();
    function js(url){ return new Promise(function(ok, no){ var s = document.createElement("script"); s.src = url; s.onload = ok; s.onerror = function(){ no(new Error("No se pudo cargar " + url)); }; document.head.appendChild(s); }); }
    return js("https://cdn.jsdelivr.net/npm/pizzip@3.1.4/dist/pizzip.min.js").then(function(){ return js("https://cdn.jsdelivr.net/npm/docxtemplater@3.37.11/build/docxtemplater.js"); });
  }
  function generarContrato(c, btn){
    var emp = (X.empresas || {})[c.empresa] || {};
    btn.disabled = true; aviso("Generando contrato...", false);
    function frescoMachote(path){
      return X.sb.storage.from("documentos").createSignedUrl(path, 120).then(function(r){
        if(r.error || !r.data) return { data: null, error: r.error || { message: "No se pudo preparar la descarga." } };
        return fetch(r.data.signedUrl, { cache: "no-store" }).then(function(resp){
          if(!resp.ok) return { data: null, error: { message: "Object not found" } };
          return resp.blob().then(function(b){ return { data: b, error: null }; });
        });
      }).catch(function(err){ return { data: null, error: { message: (err && err.message) || String(err) } }; });
    }
    Promise.all([cargarLibsDocx(), frescoMachote("machotes/" + c.empresa + "_VENTA.docx")]).then(function(res){
      var dl = res[1];
      if(dl.error || !dl.data) throw new Error("Todavía no hay un machote de contrato de venta cargado para " + c.empresa + ". Pídele a Recursos Humanos que lo suba en la sección Machotes.");
      return dl.data.arrayBuffer();
    }).then(function(buffer){
      var Ctor = root.docxtemplater.default || root.docxtemplater;
      var doc = new Ctor(new root.PizZip(buffer), { paragraphLoop: true, linebreaks: true, delimiters: { start: "{{", end: "}}" }, nullGetter: function(){ return ""; } });
      doc.render(VC.variablesContrato(c, emp));
      var blob = doc.getZip().generate({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
      var nombre = "Contrato_" + (c.cliente_nombre || "cliente").replace(/[^a-zA-Z0-9]+/g, "_") + ".docx";
      var url = URL.createObjectURL(blob), a = document.createElement("a");
      a.href = url; a.download = nombre; document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function(){ URL.revokeObjectURL(url); }, 4000);
      aviso("Contrato generado: " + nombre, false);
      X.sb.from("clientes_ventas").update({ contrato_generado_at: new Date().toISOString() }).eq("id", c.id).then(function(){});
    }).catch(function(e){
      var msg = e.message || String(e);
      if(e.properties && e.properties.errors && e.properties.errors.length) msg = e.properties.errors.map(function(x){ return x.message; }).join(" | ");
      aviso(msg, true);
    }).then(function(){ btn.disabled = false; });
  }

  function abrir(id){ if(porId(id)){ S.vista = "detalle"; S.actual = id; render(); } }
  root.VentasUI = { mount: mount, abrir: abrir, _estado: S };
})(typeof window !== "undefined" ? window : globalThis);
