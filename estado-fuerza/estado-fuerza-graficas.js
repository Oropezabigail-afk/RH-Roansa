/* ROANSA · Estado de fuerza — gráficas con desglose (solo app de RH).
   Se calculan sobre los estados de fuerza ENVIADOS (tabla estado_fuerza_historial).
   Niveles: General (incidencias) > Empresa > Servicio > Empleado (con las fechas).
   Uso: EstadoFuerzaGraficas.mount(elemento, { sb }) — requiere Chart.js y window.EF. */
(function(root){
  "use strict";
  var EF = root.EF;
  var PALETA = ["#C0392B", "#2980B9", "#27AE60", "#F39C12", "#8E44AD", "#16A085", "#34495E", "#D35400", "#7F8C8D", "#2C3E50", "#E67E22", "#1ABC9C"];

  function esc(s){ return String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }

  function mount(host, ctx){
    var sb = ctx.sb;
    var G = { periodo: EF.periodo("mes", EF.hoyMX()), ruta: {}, eventos: [], dias: 0, chart: null, empleadoSel: "", completo: false, charts: [] };
    var COLOR_EMPRESA = { ROANSA: "#C0392B", SPG: "#2C3E50" };
    function colorEmpresa(n, i){ return COLOR_EMPRESA[n] || PALETA[(i + 4) % PALETA.length]; }
    var LIMITE_GUARDIAS = 15;
    /* Parte un nombre largo en renglones para que no se corte en la gráfica */
    function envolver(txt, max){
      var pal = String(txt || "").split(/\s+/), lineas = [], act = "";
      pal.forEach(function(w){
        if(act && (act + " " + w).length > max){ lineas.push(act); act = w; }
        else act = act ? act + " " + w : w;
      });
      if(act) lineas.push(act);
      return lineas.length ? lineas : [""];
    }
    function altoBarras(items){
      var filas = 0; items.forEach(function(i){ filas += Math.max(1, i.lineas); });
      return Math.max(130, filas * 17 + items.length * 16 + 40);
    }

    function css(){
      if(document.getElementById("efg-css")) return;
      var st = document.createElement("style"); st.id = "efg-css";
      st.textContent =
".efg-bar{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:10px;} .efg-bar input[type=date]{padding:8px 9px;border:1px solid #D5D8DC;border-radius:8px;font-size:13.5px;font-family:inherit;}" +
".efg-at{border:none;background:#eef1f2;border-radius:99px;padding:7px 13px;font-weight:700;font-size:12.5px;cursor:pointer;font-family:inherit;color:#2C3E50;} .efg-at.on{background:#2C3E50;color:#fff;}" +
".efg-crumb{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:4px 0 10px;font-size:14px;} .efg-crumb button{border:none;background:none;color:#C0392B;font-weight:800;cursor:pointer;font-family:inherit;font-size:14px;padding:2px 0;} .efg-crumb span{color:#95a5a6;} .efg-crumb b{color:#2C3E50;}" +
".efg-main{display:grid;grid-template-columns:minmax(240px,340px) 1fr;gap:16px;align-items:start;} @media(max-width:700px){.efg-main{grid-template-columns:1fr;}}" +
".efg-cv{position:relative;height:300px;} .efg-leg .r{display:flex;align-items:center;gap:8px;padding:8px 6px;border-top:1px solid #f0f2f3;font-size:14px;cursor:pointer;} .efg-leg .r:hover{background:#fafbfb;} .efg-leg .r.cero{opacity:.45;cursor:default;} .efg-leg .d{width:12px;height:12px;border-radius:50%;flex:none;} .efg-leg .n{flex:1;font-weight:600;} .efg-leg .c{font-weight:800;} .efg-leg .p{color:#7f8c8d;font-size:12px;width:46px;text-align:right;}" +
".efg-tot{text-align:center;font-size:13px;color:#5D6D7E;margin-top:6px;} .efg-tot b{font-size:22px;color:#2C3E50;display:block;}" +
".efg-fechas{margin-top:10px;padding:10px 12px;background:#f6f7f8;border-radius:10px;font-size:13.5px;} .efg-det{display:flex;gap:10px;align-items:baseline;padding:5px 0;border-top:1px solid #e5e8e8;font-size:13.5px;} .efg-det .f{font-weight:700;white-space:nowrap;} .efg-det .e{font-weight:600;min-width:140px;} .efg-det .nt{color:#2C3E50;} .efg-det i{color:#aab2b7;}" +
".efg-nota{font-size:12px;color:#7f8c8d;margin-top:10px;}" +
".efg-modo{margin-left:auto;} .efg-at.full{background:#C0392B;color:#fff;}" +
".efg-card{background:#fff;border:1px solid #E5E8E8;border-radius:12px;padding:12px 14px;margin-bottom:14px;box-shadow:0 1px 4px rgba(0,0,0,.05);} .efg-card h3{margin:0 0 8px;font-size:16px;display:flex;align-items:center;gap:8px;} .efg-card h3 .d{width:12px;height:12px;border-radius:50%;} .efg-card h3 small{color:#7f8c8d;font-weight:600;font-size:12.5px;} .efg-card h3 button{margin-left:auto;border:none;background:#eef1f2;border-radius:99px;padding:5px 11px;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit;color:#2C3E50;}" +
".efg-tres{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px;} .efg-tres h4{margin:0 0 4px;font-size:12px;text-transform:uppercase;letter-spacing:.4px;color:#5D6D7E;} .efg-tres .cv{position:relative;}" +
".efg-ley{display:flex;gap:12px;flex-wrap:wrap;font-size:12.5px;margin:0 0 10px;} .efg-ley span i{display:inline-block;width:11px;height:11px;border-radius:3px;margin-right:5px;vertical-align:-1px;}";
      document.head.appendChild(st);
    }
    function q(sel){ return host.querySelector(sel); }

    function cargar(){
      G.ruta = {}; G.empleadoSel = "";
      host.querySelector("#efg-body").innerHTML = '<div class="ef-vacio">Calculando...</div>';
      return sb.from("estado_fuerza_historial").select("fecha,datos").gte("fecha", G.periodo.desde).lte("fecha", G.periodo.hasta).order("fecha", { ascending: true }).then(function(r){
        if(r.error){ host.querySelector("#efg-body").innerHTML = '<div class="ef-card" style="color:#C0392B;">No se pudo cargar: ' + esc(r.error.message) + '. ¿Ya se corrió la migración 23?</div>'; return; }
        G.dias = (r.data || []).length;
        G.eventos = EF.eventosDe(r.data || []);
        pintar();
      });
    }

    function migas(){
      var r = G.ruta, h = '<div class="efg-crumb">';
      h += '<button data-nivel="0">General</button>';
      if(r.cat) h += '<span>›</span>' + (r.empresa ? '<button data-nivel="1">' : '<b>') + esc(EF.etiquetaCategoria(r.cat)) + (r.empresa ? '</button>' : '</b>');
      if(r.empresa) h += '<span>›</span>' + (r.servicio ? '<button data-nivel="2">' : '<b>') + esc(r.empresa) + (r.servicio ? '</button>' : '</b>');
      if(r.servicio) h += '<span>›</span><b>' + esc(r.servicio) + '</b>';
      return h + '</div>';
    }

    function dibujar(datos){
      if(G.chart){ try { G.chart.destroy(); } catch(e){} G.chart = null; }
      var cv = q("#efg-cv"); if(!cv || !root.Chart) return;
      var colores = datos.items.map(function(it, i){ return it.color || PALETA[i % PALETA.length]; });
      var tiene = datos.items.some(function(it){ return it.total > 0; });
      G.chart = new root.Chart(cv.getContext("2d"), {
        type: "doughnut",
        data: { labels: datos.items.map(function(it){ return it.nombre; }),
                datasets: [{ data: tiene ? datos.items.map(function(it){ return it.total; }) : [1], backgroundColor: tiene ? colores : ["#E5E8E8"], borderWidth: 2, borderColor: "#fff" }] },
        options: {
          responsive: true, maintainAspectRatio: false, cutout: "58%",
          plugins: { legend: { display: false }, tooltip: { enabled: tiene } },
          onClick: function(ev, els){ if(els && els.length && tiene){ bajar(datos.items[els[0].index]); } },
          onHover: function(ev, els){ if(ev && ev.native && ev.native.target) ev.native.target.style.cursor = (els && els.length && tiene) ? "pointer" : "default"; }
        }
      });
    }

    function bajar(item){
      if(!item || item.total <= 0) return;
      var r = G.ruta, n = EF.agrupar(G.eventos, r).nivel;
      if(n === 0) r.cat = item.clave;
      else if(n === 1) r.empresa = item.clave;
      else if(n === 2) r.servicio = item.clave;
      else { G.empleadoSel = (G.empleadoSel === item.clave) ? "" : item.clave; }
      pintar();
    }
    function subir(nivel){
      var r = G.ruta;
      if(nivel <= 2) r.servicio = undefined;
      if(nivel <= 1) r.empresa = undefined;
      if(nivel <= 0) r.cat = undefined;
      G.empleadoSel = "";
      pintar();
    }

    function destruirTodas(){
      if(G.chart){ try { G.chart.destroy(); } catch(e){} G.chart = null; }
      G.charts.forEach(function(c){ try { c.destroy(); } catch(e){} }); G.charts = [];
    }
    /* Despliegue completo: todas las incidencias, cada una por empresa, servicio y guardia */
    function pintarCompleto(){
      var body = q("#efg-body");
      destruirTodas();
      var empresas = {}; G.eventos.forEach(function(e){ empresas[e.empresa] = 1; });
      var nombresE = Object.keys(empresas).sort();
      var h = '<div class="efg-ley">' + nombresE.map(function(n, i){ return '<span><i style="background:' + colorEmpresa(n, i) + ';"></i>' + esc(n) + '</span>'; }).join("") + '<span style="color:#7f8c8d;">El color de las barras indica la empresa.</span></div>';
      var pendientes = [];
      EF.CATEGORIAS.forEach(function(c){
        var d = EF.desglosePlano(G.eventos, c.k);
        h += '<div class="efg-card"><h3><span class="d" style="background:' + c.color + ';"></span>' + esc(c.label) + ' <small>' + d.total + ' en el periodo</small>' +
          (d.total ? '<button data-cat="' + c.k + '">Ver por niveles</button>' : '') + '</h3>';
        if(!d.total){ h += '<div style="color:#95a5a6;font-size:13px;">Sin incidencias en este periodo.</div></div>'; return; }
        var gua = d.guardias.slice(0, LIMITE_GUARDIAS);
        var hS = altoBarras(d.servicios.map(function(x){ return { lineas: envolver(x.nombre, 22).length }; }));
        var hG = altoBarras(gua.map(function(x){ return { lineas: envolver(x.nombre, 22).length }; }));
        h += '<div class="efg-tres">' +
          '<div><h4>Por empresa</h4><div class="cv" style="height:220px;"><canvas id="efg-e-' + c.k + '"></canvas></div></div>' +
          '<div><h4>Por servicio (' + d.servicios.length + ')</h4><div class="cv" style="height:' + hS + 'px;"><canvas id="efg-s-' + c.k + '"></canvas></div></div>' +
          '<div><h4>Por guardia' + (d.guardias.length > LIMITE_GUARDIAS ? ' (' + LIMITE_GUARDIAS + ' con más de ' + d.guardias.length + ')' : ' (' + d.guardias.length + ')') + '</h4><div class="cv" style="height:' + hG + 'px;"><canvas id="efg-g-' + c.k + '"></canvas></div></div></div></div>';
        pendientes.push({ c: c, d: d, gua: gua });
      });
      body.innerHTML = h;
      if(!root.Chart) return;
      var idx = function(n){ return Math.max(0, nombresE.indexOf(n)); };
      pendientes.forEach(function(p){
        var cE = q("#efg-e-" + p.c.k), cS = q("#efg-s-" + p.c.k), cG = q("#efg-g-" + p.c.k);
        function barras(cv, items, etiqueta, conDias){
          return new root.Chart(cv.getContext("2d"), {
            type: "bar",
            data: { labels: items.map(function(i){ return envolver(etiqueta(i), 22); }), datasets: [{ data: items.map(function(i){ return i.total; }), backgroundColor: items.map(function(i){ return colorEmpresa(i.empresa, idx(i.empresa)); }), borderRadius: 4 }] },
            options: { indexAxis: "y", responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { title: function(it){ return etiqueta(items[it[0].dataIndex]); }, afterBody: function(it){
            var x = items[it[0].dataIndex]; if(!conDias || !x.dias) return [];
            return x.dias.slice().sort(function(a, b){ return a.fecha < b.fecha ? -1 : 1; }).map(function(d){ return EF.fechaCorta(d.fecha) + (d.nota ? ": " + d.nota : ""); });
          } } } }, scales: { x: { beginAtZero: true, ticks: { precision: 0 } }, y: { ticks: { autoSkip: false, font: { size: 11 } } } } }
          });
        }
        G.charts.push(new root.Chart(cE.getContext("2d"), {
          type: "doughnut",
          data: { labels: p.d.empresas.map(function(e){ return e.nombre; }), datasets: [{ data: p.d.empresas.map(function(e){ return e.total; }), backgroundColor: p.d.empresas.map(function(e){ return colorEmpresa(e.nombre, idx(e.nombre)); }), borderWidth: 2, borderColor: "#fff" }] },
          options: { responsive: true, maintainAspectRatio: false, cutout: "55%", plugins: { legend: { position: "bottom" } } }
        }));
        G.charts.push(barras(cS, p.d.servicios, function(s){ return s.nombre; }));
        G.charts.push(barras(cG, p.gua, function(g){ return g.nombre; }, true));
      });
    }

    function pintar(){
      if(G.completo && G.dias){ pintarCompleto(); return; }
      G.charts.forEach(function(c){ try { c.destroy(); } catch(e){} }); G.charts = [];
      var datos = EF.agrupar(G.eventos, G.ruta);
      var body = q("#efg-body");
      if(!G.dias){
        body.innerHTML = '<div class="ef-vacio">No hay estados de fuerza enviados en este periodo. Se cuentan los días en que copiaste o enviaste el texto.</div>';
        if(G.chart){ try { G.chart.destroy(); } catch(e){} G.chart = null; }
        return;
      }
      var titulo = ["Incidencias del periodo", "Por empresa", "Por servicio", "Por empleado"][datos.nivel];
      var h = migas();
      h += '<div class="efg-main"><div><div class="efg-cv"><canvas id="efg-cv"></canvas></div><div class="efg-tot"><b>' + datos.total + '</b>' + (datos.nivel === 0 ? 'incidencias' : 'días-persona') + ' · ' + G.dias + ' estado(s) enviado(s)</div></div>';
      h += '<div class="efg-leg"><div style="font-weight:800;margin-bottom:4px;">' + titulo + (datos.nivel < 3 ? ' <span style="font-weight:500;color:#7f8c8d;font-size:12px;">(toca una para ver el detalle)</span>' : '') + '</div>';
      datos.items.forEach(function(it, i){
        var pct = datos.total ? Math.round(it.total * 100 / datos.total) : 0;
        var col = it.color || PALETA[i % PALETA.length];
        h += '<div class="r' + (it.total ? "" : " cero") + '" data-i="' + i + '"><span class="d" style="background:' + col + ';"></span><span class="n">' + esc(it.nombre) + '</span><span class="c">' + it.total + '</span><span class="p">' + pct + '%</span></div>';
      });
      if(!datos.items.length) h += '<div class="ef-vacio">Sin datos en este nivel.</div>';
      h += '</div></div>';
      if(datos.nivel === 3){
        var det = EF.detalleDe(G.eventos, { cat: G.ruta.cat, empresa: G.ruta.empresa, servicio: G.ruta.servicio, empleado: G.empleadoSel || undefined });
        h += '<div class="efg-fechas"><b>' + (G.empleadoSel ? esc(G.empleadoSel) + ' · ' : 'Detalle · ') + esc(EF.etiquetaCategoria(G.ruta.cat)) + '</b>';
        h += det.map(function(x){ return '<div class="efg-det"><span class="f">' + EF.fechaCorta(x.fecha) + '</span>' + (G.empleadoSel ? '' : '<span class="e">' + esc(x.empleado) + '</span>') + '<span class="nt">' + (x.nota ? esc(x.nota) : '<i>sin nota</i>') + '</span></div>'; }).join("");
        h += '</div>';
      }
      h += '<div class="efg-nota">Cada incidencia cuenta 1 por persona por día enviado. Vacaciones e incapacidades vienen del Calendario al momento de enviar el estado.</div>';
      body.innerHTML = h;
      dibujar(datos);
      body._datos = datos;
    }

    function pintarBase(){
      var h = '<div class="efg-bar">';
      [["7dias", "Últimos 7 días"], ["mes", "Este mes"], ["mesAnt", "Mes anterior"], ["anio", "Este año"]].forEach(function(a){
        h += '<button class="efg-at" data-at="' + a[0] + '">' + a[1] + '</button>';
      });
      h += '<input type="date" id="efg-desde" value="' + G.periodo.desde + '"><span>a</span><input type="date" id="efg-hasta" value="' + G.periodo.hasta + '"><button class="efg-at" id="efg-ok">Aplicar</button>' +
        '<button class="efg-at efg-modo' + (G.completo ? " full" : "") + '" id="efg-modo">' + (G.completo ? "Volver a vista por niveles" : "Despliegue completo") + '</button></div><div id="efg-body"></div>';
      host.innerHTML = h;
    }

    css();
    pintarBase();
    host.addEventListener("click", function(ev){
      var t = ev.target, n = t;
      while(n && n !== host && !(n.getAttribute && (n.hasAttribute("data-nivel") || n.hasAttribute("data-at") || n.hasAttribute("data-i") || n.hasAttribute("data-cat") || n.id === "efg-ok" || n.id === "efg-modo"))) n = n.parentNode;
      if(!n || n === host) return;
      if(n.id === "efg-modo"){ G.completo = !G.completo; G.ruta = {}; G.empleadoSel = ""; var b = q("#efg-modo"); b.textContent = G.completo ? "Volver a vista por niveles" : "Despliegue completo"; b.classList.toggle("full", G.completo); pintar(); return; }
      if(n.hasAttribute("data-cat")){ G.completo = false; G.ruta = { cat: n.getAttribute("data-cat") }; G.empleadoSel = ""; var b2 = q("#efg-modo"); b2.textContent = "Despliegue completo"; b2.classList.remove("full"); pintar(); return; }
      if(n.hasAttribute("data-nivel")){ subir(parseInt(n.getAttribute("data-nivel"), 10)); return; }
      if(n.hasAttribute("data-at")){
        G.periodo = EF.periodo(n.getAttribute("data-at"), EF.hoyMX());
        pintarBase(); cargar(); return;
      }
      if(n.id === "efg-ok"){
        var d = q("#efg-desde").value, h2 = q("#efg-hasta").value;
        if(!d || !h2 || d > h2){ q("#efg-body").innerHTML = '<div class="ef-card" style="color:#C0392B;">Revisa las fechas: "desde" no puede ser posterior a "hasta".</div>'; return; }
        G.periodo = { desde: d, hasta: h2 }; cargar(); return;
      }
      if(n.hasAttribute("data-i")){
        var datos = q("#efg-body")._datos; if(datos) bajar(datos.items[parseInt(n.getAttribute("data-i"), 10)]);
      }
    });
    return cargar();
  }
  root.EstadoFuerzaGraficas = { mount: mount };
})(typeof window !== "undefined" ? window : globalThis);
