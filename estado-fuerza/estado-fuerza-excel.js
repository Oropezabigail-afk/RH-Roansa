/* ROANSA · Estado de fuerza — reporte de asistencia en Excel (solo app de RH).
   Una hoja: un renglón por colaborador, una columna por día, con letras como en el control de asistencia:
   F falta · I incapacidad · V vacaciones · P permiso · C capacitación · R retardo (con la hora) ·
   12 / 24 doblete en horas · D descanso. Día sin estado enviado: gris.
   Se calcula sobre el historial (días enviados). Requiere ExcelJS y window.EF. */
(function(root){
  "use strict";
  var EF = root.EF;
  function esc(s){ return String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }

  /* ---- libro de Excel (ExcelJS se recibe como parámetro para poder probarlo) ---- */
  var AZUL = "FF2F5C9E";
  function colLetra(n){ var s = ""; while(n > 0){ var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }
  function relleno(hex){ return { type: "pattern", pattern: "solid", fgColor: { argb: hex } }; }
  function estiloCelda(cel, cod, estatus){
    cel.alignment = { horizontal: "center", vertical: "middle" };
    cel.font = { bold: true, size: 10 };
    if(cod === "F"){ cel.fill = relleno(AZUL); cel.font = { bold: true, size: 10, color: { argb: "FFFFFFFF" } }; }
    else if(typeof cod === "number"){ cel.fill = relleno(AZUL); cel.font = { bold: true, size: 10, color: { argb: "FFFFFFFF" } }; }
    else if(cod === "I"){ cel.fill = relleno("FFDDE3F5"); cel.font = { bold: true, size: 10, color: { argb: "FFC00000" } }; }
    else if(cod === "V"){ cel.fill = relleno("FFCFE2F3"); cel.font = { bold: true, size: 10, color: { argb: "FF5B7DB1" } }; }
    else if(cod === "P"){ cel.fill = relleno("FFE2EFDA"); cel.font = { bold: true, size: 10, color: { argb: "FF375623" } }; }
    else if(cod === "C"){ cel.fill = relleno("FFFFF2CC"); cel.font = { bold: true, size: 10, color: { argb: "FF7F6000" } }; }
    else if(cod === "D"){ cel.fill = relleno("FFEDEDED"); cel.font = { bold: true, size: 10, color: { argb: "FF7F7F7F" } }; }
    else if(typeof cod === "string" && cod.charAt(0) === "R"){ cel.font = { bold: true, size: 9, color: { argb: "FFC00000" } }; }
  }

  function construir(ExcelJS, matriz, desde, hasta, precios){
    var wb = new ExcelJS.Workbook();
    wb.creator = "RH ROANSA";
    var ws = wb.addWorksheet("Asistencia", { views: [{ state: "frozen", xSplit: 3, ySplit: 4 }] });
    var dias = matriz.dias, nd = dias.length, PRIMERA = 4, ULT = PRIMERA + nd - 1;
    var multiMes = dias.length && dias[0].mes !== dias[dias.length - 1].mes;
    var TOT = [["Faltas", '"F"'], ["Retardos", '"R*"'], ["Incap.", '"I"'], ["Vacac.", '"V"'], ["Permisos", '"P"'], ["Capac.", '"C"'], ["Dobl. 12 h", "12"], ["Dobl. 24 h", "24"]];
    var ultCol = ULT + TOT.length + 1;          /* +1: costo de dobletes */
    var COSTO = ULT + TOT.length + 1;
    var pc = EF.preciosConstantes(precios, dias);
    var n = matriz.filas.length;
    var finDatos = 4 + n, filaTot = finDatos + 2, filaP12 = filaTot + 2, filaP24 = filaTot + 3;
    var FMT = '"$"#,##0';

    ws.getCell(1, 1).value = "Estado de fuerza · Asistencia del " + EF.fechaCorta(desde) + " al " + EF.fechaCorta(hasta);
    ws.getCell(1, 1).font = { bold: true, size: 14 };
    ws.getCell(2, 1).value = "F falta · I incapacidad · V vacaciones · P permiso · C capacitación · R retardo (hora) · 12 / 24 doblete en horas · D descanso · gris = día sin estado enviado · pasa el cursor sobre una celda para ver la nota · el costo de dobletes está en la última columna y los precios al final de la tabla";
    ws.getCell(2, 1).font = { italic: true, size: 9, color: { argb: "FF5D6D7E" } };

    /* más ancho si algún retardo trae la hora (R 8:43 am) */
    var conHora = matriz.filas.some(function(f){ return Object.keys(f.celdas).some(function(k){ return typeof f.celdas[k].cod === "string" && f.celdas[k].cod.length > 1 && f.celdas[k].cod.charAt(0) === "R"; }); });
    var anchoDia = conHora ? 9 : (multiMes ? 6 : 4.6);
    var cab = ["Empresa", "Servicio", "Colaborador"];
    cab.forEach(function(t, i){
      ws.mergeCells(3, i + 1, 4, i + 1);
      var c = ws.getCell(3, i + 1); c.value = t;
      c.font = { bold: true, color: { argb: "FFFFFFFF" } }; c.fill = relleno("FF2C3E50"); c.alignment = { vertical: "middle", horizontal: "left" };
    });
    dias.forEach(function(d, i){
      var c1 = ws.getCell(3, PRIMERA + i), c2 = ws.getCell(4, PRIMERA + i);
      c1.value = d.nombreDia; c2.value = multiMes ? (("0" + d.dia).slice(-2) + "/" + ("0" + d.mes).slice(-2)) : d.dia;
      [c1, c2].forEach(function(c){ c.font = { bold: true, size: 9, color: { argb: "FFFFFFFF" } }; c.fill = relleno(d.dow === 0 || d.dow === 6 ? "FF4A6076" : "FF2C3E50"); c.alignment = { horizontal: "center", vertical: "middle" }; });
      ws.getColumn(PRIMERA + i).width = anchoDia;
    });
    TOT.forEach(function(t, i){
      var col = ULT + 1 + i;
      ws.mergeCells(3, col, 4, col);
      var c = ws.getCell(3, col); c.value = t[0];
      c.font = { bold: true, size: 9, color: { argb: "FFFFFFFF" } }; c.fill = relleno("FF8E1B24"); c.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      ws.getColumn(col).width = 9;
    });
    ws.mergeCells(3, COSTO, 4, COSTO);
    var cc = ws.getCell(3, COSTO); cc.value = "Costo dobletes";
    cc.font = { bold: true, size: 9, color: { argb: "FFFFFFFF" } }; cc.fill = relleno("FF1E6B3A"); cc.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    ws.getColumn(COSTO).width = 14;
    ws.getColumn(1).width = 10; ws.getColumn(2).width = 28; ws.getColumn(3).width = 36;
    ws.getRow(3).height = 16; ws.getRow(4).height = 18;

    var enviado = {}; dias.forEach(function(d){ enviado[d.fecha] = d.enviado; });
    matriz.filas.forEach(function(f, r){
      var fila = 5 + r;
      ws.getCell(fila, 1).value = f.empresa; ws.getCell(fila, 2).value = f.servicio; ws.getCell(fila, 3).value = f.nombre;
      for(var c = 1; c <= 3; c++){ ws.getCell(fila, c).font = { size: 10, bold: c === 3 }; ws.getCell(fila, c).border = { bottom: { style: "hair", color: { argb: "FFBFC5CA" } } }; }
      dias.forEach(function(d, i){
        var cel = ws.getCell(fila, PRIMERA + i);
        cel.border = { top: { style: "hair", color: { argb: "FFD0D5D9" } }, left: { style: "hair", color: { argb: "FFD0D5D9" } }, bottom: { style: "hair", color: { argb: "FFD0D5D9" } }, right: { style: "hair", color: { argb: "FFD0D5D9" } } };
        if(!enviado[d.fecha]){ cel.fill = relleno("FFD9D9D9"); return; }
        var dato = f.celdas[d.fecha];
        if(!dato || dato.cod === "") return;
        cel.value = dato.cod;
        estiloCelda(cel, dato.cod, dato.estatus);
        if(dato.nota) cel.note = dato.nota;
      });
      var rng = colLetra(PRIMERA) + fila + ":" + colLetra(ULT) + fila;
      TOT.forEach(function(t, i){
        var cel = ws.getCell(fila, ULT + 1 + i);
        cel.value = { formula: "COUNTIF(" + rng + "," + t[1] + ")" };
        cel.alignment = { horizontal: "center" }; cel.font = { size: 10 };
      });
      var cel$ = ws.getCell(fila, COSTO);
      if(pc.constante){
        cel$.value = { formula: "COUNTIF(" + rng + ",12)*$D$" + filaP12 + "+COUNTIF(" + rng + ",24)*$D$" + filaP24 };
      } else {
        cel$.value = EF.costoFila(f, dias, precios);   /* el precio cambió dentro del periodo: cada día con su precio */
      }
      cel$.numFmt = FMT; cel$.alignment = { horizontal: "right" }; cel$.font = { size: 10, bold: true };
    });
    if(n){
      var tc = ws.getCell(filaTot, 3); tc.value = "TOTAL"; tc.font = { bold: true }; tc.alignment = { horizontal: "right" };
      for(var k = 0; k <= TOT.length; k++){
        var col = ULT + 1 + k, L = colLetra(col);
        var ct = ws.getCell(filaTot, col);
        ct.value = { formula: "SUM(" + L + "5:" + L + finDatos + ")" };
        ct.font = { bold: true }; ct.alignment = { horizontal: k === TOT.length ? "right" : "center" };
        ct.border = { top: { style: "thin" } };
        if(k === TOT.length){ ct.numFmt = FMT; ct.fill = relleno("FFE2F0D9"); }
      }
      var l12 = ws.getCell(filaP12, 3), l24 = ws.getCell(filaP24, 3);
      l12.value = "Precio doblete 12 h"; l24.value = "Precio doblete 24 h";
      [l12, l24].forEach(function(c){ c.font = { italic: true, size: 10 }; c.alignment = { horizontal: "right" }; });
      var v12 = ws.getCell(filaP12, 4), v24 = ws.getCell(filaP24, 4);
      if(pc.constante){
        v12.value = pc.doblete12; v24.value = pc.doblete24;
        v12.numFmt = FMT; v24.numFmt = FMT;
      } else {
        v12.value = "cambió en el periodo"; v24.value = "cambió en el periodo";
        ws.getCell(filaP24 + 1, 3).value = "El costo de cada día usa el precio vigente en esa fecha.";
        ws.getCell(filaP24 + 1, 3).font = { italic: true, size: 9, color: { argb: "FF7F7F7F" } };
      }
      [v12, v24].forEach(function(c){ c.font = { bold: true, size: 10 }; c.alignment = { horizontal: "left" }; });
    }
    if(matriz.filas.length){
      ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4 + matriz.filas.length, column: 3 } };
    }
    ws.pageSetup = { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
    return wb;
  }

  /* ---- pantalla ---- */
  function mount(host, ctx){
    var sb = ctx.sb, P = EF.periodo("mes", EF.hoyMX());
    function css(){
      if(document.getElementById("efx-css")) return;
      var st = document.createElement("style"); st.id = "efx-css";
      st.textContent = ".efx-at{border:none;background:#eef1f2;border-radius:99px;padding:7px 13px;font-weight:700;font-size:12.5px;cursor:pointer;font-family:inherit;color:#2C3E50;} .efx-bar{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:10px;} .efx-bar input[type=date]{padding:8px 9px;border:1px solid #D5D8DC;border-radius:8px;font-size:13.5px;font-family:inherit;} .efx-card{background:#fff;border:1px solid #E5E8E8;border-radius:12px;padding:14px;margin-bottom:12px;} .efx-go{border:none;border-radius:9px;padding:12px 18px;font-size:15px;font-weight:800;cursor:pointer;background:#27AE60;color:#fff;font-family:inherit;} .efx-go:disabled{opacity:.6;} .efx-leg span{display:inline-block;margin:2px 10px 2px 0;font-size:13px;} .efx-leg b{display:inline-block;min-width:22px;text-align:center;border-radius:4px;padding:1px 4px;color:#fff;margin-right:4px;}";
      document.head.appendChild(st);
    }
    css();
    function q(sel){ return host.querySelector(sel); }
    function pintar(){
      host.innerHTML = '<div class="efx-card"><h3 style="margin:0 0 4px;">Reporte de asistencia en Excel</h3>' +
        '<p style="margin:0 0 10px;color:#5D6D7E;font-size:13.5px;">Un renglón por colaborador y una columna por día, para copiar y pegar o modificar. Usa los estados de fuerza <b>enviados</b>; los días sin estado quedan en gris.</p>' +
        '<div class="efx-bar">' + [["7dias", "Últimos 7 días"], ["mes", "Este mes"], ["mesAnt", "Mes anterior"], ["anio", "Este año"]].map(function(a){ return '<button class="efx-at" data-at="' + a[0] + '">' + a[1] + '</button>'; }).join("") +
        '<input type="date" id="efx-d" value="' + P.desde + '"><span>a</span><input type="date" id="efx-h" value="' + P.hasta + '"></div>' +
        '<div class="efx-leg" style="margin:6px 0 12px;"><span><b style="background:#2F5C9E">F</b>falta</span><span><b style="background:#C00000;">I</b>incapacidad</span><span><b style="background:#5B7DB1;">V</b>vacaciones</span><span><b style="background:#375623;">P</b>permiso</span><span><b style="background:#7F6000;">C</b>capacitación</span><span><b style="background:#C00000;">R</b>retardo (con la hora)</span><span><b style="background:#2F5C9E">12</b><b style="background:#2F5C9E">24</b>doblete en horas</span><span><b style="background:#7F7F7F;">D</b>descanso</span></div>' +
        '<button class="efx-go" id="efx-go">Descargar Excel</button> <span id="efx-msg" style="font-size:13px;margin-left:8px;"></span></div>' +
        (ctx.puedePrecios ? '<div id="efx-precios"></div>' : '');
      if(ctx.puedePrecios) cargarPrecios();
    }
    /* ---- precios de dobletes: solo los cambia el Super administrador ---- */
    var PRE = [];
    function dinero(n){ return "$" + Number(n).toLocaleString("es-MX", { minimumFractionDigits: 0, maximumFractionDigits: 2 }); }
    function pintarPrecios(){
      var box = q("#efx-precios"); if(!box) return;
      var hoy = EF.hoyMX();
      var v12 = EF.precioEn(PRE, "doblete12", hoy), v24 = EF.precioEn(PRE, "doblete24", hoy);
      var hist = PRE.slice().sort(function(a, b){ return a.vigente_desde < b.vigente_desde ? 1 : (a.vigente_desde > b.vigente_desde ? -1 : (a.concepto < b.concepto ? -1 : 1)); });
      box.innerHTML = '<div class="efx-card"><h3 style="margin:0 0 4px;">Precios de dobletes <span style="font-size:12px;font-weight:600;color:#7f8c8d;">(solo Super administrador)</span></h3>' +
        '<p style="margin:0 0 10px;color:#5D6D7E;font-size:13.5px;">Se usan para calcular el costo en el Excel. Si cambias un precio, los periodos anteriores se siguen calculando con el precio que tenían.</p>' +
        '<div class="efx-bar"><label>12 h $ <input type="number" min="0" step="1" id="efx-p12" value="' + v12 + '" style="width:90px;padding:8px;border:1px solid #D5D8DC;border-radius:8px;"></label>' +
        '<label>24 h $ <input type="number" min="0" step="1" id="efx-p24" value="' + v24 + '" style="width:90px;padding:8px;border:1px solid #D5D8DC;border-radius:8px;"></label>' +
        '<label>vigente desde <input type="date" id="efx-pf" value="' + hoy + '"></label><button class="efx-at" id="efx-pg" style="background:#2C3E50;color:#fff;">Guardar precios</button> <span id="efx-pm" style="font-size:13px;"></span></div>' +
        '<div style="font-size:13px;color:#5D6D7E;">Vigentes hoy: 12 h <b>' + dinero(v12) + '</b> · 24 h <b>' + dinero(v24) + '</b></div>' +
        (hist.length > 2 ? '<details style="margin-top:8px;font-size:13px;"><summary style="cursor:pointer;">Historial de cambios</summary>' + hist.map(function(p){ return '<div>' + EF.fechaCorta(p.vigente_desde) + ' · ' + (p.concepto === "doblete12" ? "12 h" : "24 h") + ' · ' + dinero(p.monto) + '</div>'; }).join("") + '</details>' : '') + '</div>';
    }
    function cargarPrecios(){
      return sb.from("estado_fuerza_precios").select("concepto,vigente_desde,monto").then(function(r){
        PRE = (r && !r.error && r.data && r.data.length) ? r.data : EF.PRECIOS_BASE.slice();
        pintarPrecios();
      });
    }
    function guardarPrecios(){
      var a = parseFloat(q("#efx-p12").value), b = parseFloat(q("#efx-p24").value), f = q("#efx-pf").value, m = q("#efx-pm");
      function dec(t, err){ m.style.color = err ? "#C0392B" : "#1e8a4c"; m.textContent = t; }
      if(!(a >= 0) || !(b >= 0) || !f){ dec("Captura los dos montos y la fecha desde la que aplican.", true); return; }
      dec("Guardando...");
      sb.from("estado_fuerza_precios").upsert([
        { concepto: "doblete12", vigente_desde: f, monto: a }, { concepto: "doblete24", vigente_desde: f, monto: b }
      ], { onConflict: "concepto,vigente_desde" }).then(function(r){
        if(r.error){ dec("No se pudo guardar: " + r.error.message, true); return; }
        cargarPrecios().then(function(){ var mm = q("#efx-pm"); if(mm){ mm.style.color = "#1e8a4c"; mm.textContent = "Precios guardados."; } });
      });
    }
    function msg(t, err){ var m = q("#efx-msg"); if(m){ m.style.color = err ? "#C0392B" : "#1e8a4c"; m.textContent = t || ""; } }
    function descargar(wb, nombre){
      return wb.xlsx.writeBuffer().then(function(buf){
        var blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
        var url = URL.createObjectURL(blob), a = document.createElement("a");
        a.href = url; a.download = nombre; document.body.appendChild(a); a.click();
        setTimeout(function(){ document.body.removeChild(a); URL.revokeObjectURL(url); }, 500);
      });
    }
    function generar(){
      var d = q("#efx-d").value, h = q("#efx-h").value;
      if(!d || !h || d > h){ msg('Revisa las fechas: "desde" no puede ser posterior a "hasta".', true); return; }
      if(EF.diasDelPeriodo(d, h).length > 366){ msg("El periodo máximo es de un año.", true); return; }
      if(!root.ExcelJS){ msg("No se pudo cargar el generador de Excel. Revisa tu conexión e intenta de nuevo.", true); return; }
      var btn = q("#efx-go"); btn.disabled = true; msg("Generando...");
      Promise.all([
        sb.from("estado_fuerza_historial").select("fecha,datos").gte("fecha", d).lte("fecha", h).order("fecha", { ascending: true }),
        sb.from("estado_fuerza_precios").select("concepto,vigente_desde,monto")
      ]).then(function(rr){
        var r = rr[0];
        if(r.error) throw new Error(r.error.message);
        var precios = (rr[1] && !rr[1].error && rr[1].data && rr[1].data.length) ? rr[1].data : EF.PRECIOS_BASE;
        var m = EF.matrizAsistencia(r.data || [], d, h);
        if(!m.enviados){ msg("No hay estados de fuerza enviados en este periodo.", true); btn.disabled = false; return; }
        var wb = construir(root.ExcelJS, m, d, h, precios);
        return descargar(wb, "Estado_de_fuerza_" + d + "_a_" + h + ".xlsx").then(function(){
          msg("Listo: " + m.filas.length + " colaboradores, " + m.enviados + " día(s) con estado enviado.");
          btn.disabled = false;
        });
      }).catch(function(e){ msg("No se pudo generar: " + (e.message || e), true); btn.disabled = false; });
    }
    pintar();
    host.addEventListener("click", function(ev){
      var n = ev.target;
      while(n && n !== host && !(n.getAttribute && (n.hasAttribute("data-at") || n.id === "efx-go" || n.id === "efx-pg"))) n = n.parentNode;
      if(!n || n === host) return;
      if(n.id === "efx-go"){ generar(); return; }
      if(n.id === "efx-pg"){ guardarPrecios(); return; }
      P = EF.periodo(n.getAttribute("data-at"), EF.hoyMX());
      q("#efx-d").value = P.desde; q("#efx-h").value = P.hasta;
    });
  }
  root.EstadoFuerzaExcel = { mount: mount, construir: construir };
})(typeof window !== "undefined" ? window : globalThis);
