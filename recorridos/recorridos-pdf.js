/* ============================================================
   recorridos-pdf.js
   Genera el PDF del reporte de supervisión (jsPDF). Lo usan tanto
   la app del supervisor como la sección Recorridos de la app de RH.
   Requiere: jsPDF (window.jspdf.jsPDF) y recorridos-comun.js (window.RC)
   ============================================================ */
(function(root){
  "use strict";

  var ROJO = [192,57,43], OSCURO = [44,62,80], GRIS = [93,109,126];
  function rgbScore(n){ return n >= 80 ? [39,174,96] : (n >= 60 ? [243,156,18] : [192,57,43]); }
  function sinEmoji(s){ return String(s == null ? "" : s).replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}]/gu, "").replace(/\s+/g, " ").trim(); }

  function fmtFechaLarga(iso){
    var d = iso ? new Date(iso) : new Date();
    if(isNaN(d.getTime())) d = new Date();
    var meses = ["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
    var hh = ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2);
    return d.getDate() + " de " + meses[d.getMonth()] + " de " + d.getFullYear() + ", " + hh;
  }

  /* reporte: { supervisor, servicio, guardia, fecha, scores:{score,ok,prevencion,atencion,evaluados,secciones[]},
                answers:{}, notes:{}, obs_general }
     extras:  { radar: dataURL|null, fotos:[{label,data,w,h}], firma: dataURL|null } */
  function generarPDF(reporte, extras){
    var jsPDF = root.jspdf.jsPDF;
    var RC = root.RC;
    extras = extras || {};
    var doc = new jsPDF({ unit:"mm", format:"a4" });
    var W = 210, M = 14, y = 0;
    var sc = reporte.scores;

    function nuevaPagina(){ doc.addPage(); y = 16; }
    function asegurar(h){ if(y + h > 280) nuevaPagina(); }

    /* Encabezado */
    doc.setFillColor(ROJO[0], ROJO[1], ROJO[2]); doc.rect(0, 0, W, 28, "F");
    doc.setTextColor(255,255,255); doc.setFont("helvetica","bold"); doc.setFontSize(16);
    doc.text("ROANSA - Reporte de Supervision", M, 12);
    doc.setFont("helvetica","normal"); doc.setFontSize(9);
    doc.text(sinEmoji(reporte.supervisor) + "  -  " + sinEmoji(reporte.servicio) + "  -  " + fmtFechaLarga(reporte.fecha), M, 19);
    doc.text("Guardia: " + sinEmoji(reporte.guardia), M, 24.5);
    y = 36;

    /* Resumen */
    doc.setTextColor(OSCURO[0],OSCURO[1],OSCURO[2]); doc.setFont("helvetica","bold"); doc.setFontSize(11);
    doc.text("RESUMEN GENERAL", M, y); y += 4;
    var cards = [
      { v: sc.score + "%", l: "Calificacion global", c: rgbScore(sc.score) },
      { v: String(sc.evaluados), l: "Indicadores evaluados", c: OSCURO },
      { v: String(sc.ok), l: "Satisfactorios", c: [39,174,96] },
      { v: String(sc.atencion), l: "Atencion requerida", c: [192,57,43] }
    ];
    var cw = (W - 2*M - 9) / 4;
    for(var i=0;i<cards.length;i++){
      var cx = M + i*(cw+3);
      doc.setFillColor(248,249,250); doc.setDrawColor(229,232,232); doc.roundedRect(cx, y, cw, 20, 2, 2, "FD");
      doc.setTextColor(cards[i].c[0],cards[i].c[1],cards[i].c[2]); doc.setFont("helvetica","bold"); doc.setFontSize(16);
      doc.text(cards[i].v, cx + cw/2, y + 10, { align:"center" });
      doc.setTextColor(GRIS[0],GRIS[1],GRIS[2]); doc.setFont("helvetica","normal"); doc.setFontSize(7);
      doc.text(cards[i].l, cx + cw/2, y + 16, { align:"center" });
    }
    y += 26;

    /* Radar */
    if(extras.radar){
      asegurar(80);
      doc.setTextColor(OSCURO[0],OSCURO[1],OSCURO[2]); doc.setFont("helvetica","bold"); doc.setFontSize(11);
      doc.text("DESEMPENO POR INDICADOR", M, y); y += 3;
      try{ doc.addImage(extras.radar, "PNG", (W - 90)/2, y, 90, 70); }catch(e){}
      y += 74;
    }

    /* Detalle por sección */
    asegurar(14);
    doc.setTextColor(OSCURO[0],OSCURO[1],OSCURO[2]); doc.setFont("helvetica","bold"); doc.setFontSize(11);
    doc.text("DETALLE POR SECCION", M, y); y += 5;
    var etiquetas = { ok:"OK", prev:"Prevencion", atn:"Atencion", na:"N/A" };
    var colores = { ok:[39,174,96], prev:[243,156,18], atn:[192,57,43], na:[93,109,126] };
    for(var s=0;s<RC.SECCIONES.length;s++){
      var sec = RC.SECCIONES[s];
      var ss = sc.secciones[s] ? sc.secciones[s].score : 0;
      asegurar(14);
      doc.setFillColor(OSCURO[0],OSCURO[1],OSCURO[2]); doc.rect(M, y, W - 2*M - 28, 7, "F");
      var cs = rgbScore(ss);
      doc.setFillColor(cs[0],cs[1],cs[2]); doc.rect(W - M - 28, y, 28, 7, "F");
      doc.setTextColor(255,255,255); doc.setFont("helvetica","bold"); doc.setFontSize(9);
      doc.text((s+1) + ". " + sinEmoji(sec.title), M + 2, y + 4.8);
      doc.text(ss + "%", W - M - 14, y + 4.8, { align:"center" });
      y += 9;
      for(var k=0;k<sec.items.length;k++){
        var it = sec.items[k];
        var a = reporte.answers ? reporte.answers[it.id] : null;
        if(!a) continue;
        var nota = reporte.notes ? reporte.notes[it.id] : "";
        var lineasT = doc.splitTextToSize(sinEmoji(it.t), W - 2*M - 34);
        var lineasN = nota ? doc.splitTextToSize("Obs: " + sinEmoji(nota), W - 2*M - 6) : [];
        asegurar(lineasT.length * 4.2 + lineasN.length * 3.8 + 3);
        doc.setFont("helvetica","normal"); doc.setFontSize(8.5); doc.setTextColor(OSCURO[0],OSCURO[1],OSCURO[2]);
        doc.text(lineasT, M + 2, y + 3);
        var c2 = colores[a] || GRIS;
        doc.setFont("helvetica","bold"); doc.setTextColor(c2[0],c2[1],c2[2]);
        doc.text(etiquetas[a] || a, W - M - 2, y + 3, { align:"right" });
        y += lineasT.length * 4.2 + 1;
        if(lineasN.length){
          doc.setFillColor(255,248,240); doc.rect(M + 2, y - 0.5, W - 2*M - 4, lineasN.length * 3.8 + 1.5, "F");
          doc.setFont("helvetica","italic"); doc.setFontSize(8); doc.setTextColor(120,80,20);
          doc.text(lineasN, M + 4, y + 2.5);
          y += lineasN.length * 3.8 + 2;
        }
        doc.setDrawColor(236,240,241); doc.line(M, y, W - M, y); y += 1.5;
      }
      y += 3;
    }

    /* Observación general */
    if(reporte.obs_general){
      var lg = doc.splitTextToSize(sinEmoji(reporte.obs_general), W - 2*M - 4);
      asegurar(lg.length * 4.5 + 14);
      doc.setTextColor(OSCURO[0],OSCURO[1],OSCURO[2]); doc.setFont("helvetica","bold"); doc.setFontSize(11);
      doc.text("OBSERVACION GENERAL", M, y); y += 5;
      doc.setFont("helvetica","normal"); doc.setFontSize(9);
      doc.text(lg, M + 2, y); y += lg.length * 4.5 + 4;
    }

    /* Evidencia fotográfica */
    if(extras.fotos && extras.fotos.length){
      for(var f=0;f<extras.fotos.length;f++){
        var ft = extras.fotos[f];
        var ratio = (ft.h && ft.w) ? ft.h / ft.w : 0.75;
        var pw = 110, ph = Math.round(pw * ratio);
        if(ph > 100){ ph = 100; pw = Math.round(ph / ratio); }
        asegurar(ph + 14);
        if(f === 0){
          doc.setTextColor(OSCURO[0],OSCURO[1],OSCURO[2]); doc.setFont("helvetica","bold"); doc.setFontSize(11);
          doc.text("EVIDENCIA FOTOGRAFICA", M, y); y += 5;
        }
        doc.setFont("helvetica","normal"); doc.setFontSize(8.5); doc.setTextColor(GRIS[0],GRIS[1],GRIS[2]);
        doc.text(sinEmoji(ft.label), M, y); y += 2;
        try{ doc.addImage(ft.data, "JPEG", M, y, pw, ph); }catch(e){}
        y += ph + 6;
      }
    }

    /* Firma */
    if(extras.firma){
      asegurar(44);
      doc.setTextColor(OSCURO[0],OSCURO[1],OSCURO[2]); doc.setFont("helvetica","bold"); doc.setFontSize(11);
      doc.text("FIRMA DE ENTERADO", M, y); y += 3;
      try{ doc.addImage(extras.firma, "PNG", M, y, 70, 28); }catch(e){}
      y += 30;
      doc.setDrawColor(150,150,150); doc.line(M, y, M + 70, y);
      doc.setFont("helvetica","normal"); doc.setFontSize(8); doc.setTextColor(GRIS[0],GRIS[1],GRIS[2]);
      doc.text(sinEmoji(reporte.guardia), M, y + 4); y += 8;
    }

    /* Pie de página en todas las hojas */
    var total = doc.internal.getNumberOfPages();
    for(var p=1;p<=total;p++){
      doc.setPage(p);
      doc.setFillColor(ROJO[0],ROJO[1],ROJO[2]); doc.rect(0, 287, W, 10, "F");
      doc.setTextColor(255,255,255); doc.setFont("helvetica","normal"); doc.setFontSize(8);
      doc.text("ROANSA - Pag. " + p + " de " + total, W/2, 293, { align:"center" });
    }
    return doc;
  }

  /* Descarga compatible con iPhone/Safari y Android */
  function descargarPDF(doc, nombre){
    try{
      var blob = doc.output("blob");
      var url = URL.createObjectURL(blob);
      var link = document.createElement("a");
      link.href = url; link.download = nombre; link.target = "_blank";
      document.body.appendChild(link); link.click(); document.body.removeChild(link);
      setTimeout(function(){ URL.revokeObjectURL(url); }, 3000);
    }catch(e){
      try{ window.open(doc.output("datauristring"), "_blank"); }
      catch(e2){ doc.save(nombre); }
    }
  }

  /* Radar (Chart.js) a imagen PNG, dibujado fuera de pantalla */
  function radarADataUrl(scores){
    return new Promise(function(resolve){
      try{
        var cv = document.createElement("canvas");
        cv.width = 540; cv.height = 420;
        cv.style.position = "fixed"; cv.style.left = "-9999px";
        document.body.appendChild(cv);
        var labels = root.RC.SECCIONES.map(function(s){ return sinEmoji(s.title); });
        var ch = new root.Chart(cv, {
          type:"radar",
          data:{ labels:labels, datasets:[
            { data:scores, fill:true, backgroundColor:"rgba(192,57,43,0.15)", borderColor:"#C0392B", pointRadius:4 },
            { data:scores.map(function(){ return 100; }), fill:false, borderColor:"#BDC3C7", borderDash:[5,5], pointRadius:0 }
          ]},
          options:{ responsive:false, animation:false, scales:{ r:{ min:0, max:100, ticks:{ display:false } } }, plugins:{ legend:{ display:false } } }
        });
        var img = cv.toDataURL("image/png");
        ch.destroy(); document.body.removeChild(cv);
        resolve(img);
      }catch(e){ resolve(null); }
    });
  }

  root.RCPDF = { generarPDF: generarPDF, descargarPDF: descargarPDF, radarADataUrl: radarADataUrl, fmtFechaLarga: fmtFechaLarga };
})(window);
