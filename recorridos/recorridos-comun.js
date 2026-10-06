/* ============================================================
   recorridos-comun.js
   Lógica compartida entre la app del supervisor (recorridos.html)
   y la sección "Recorridos" de la app de RH (index.html):
   - Catálogo de secciones/indicadores de la supervisión
   - Cálculo de calificaciones
   - Armado de ruta (orden por cercanía + horario 9:00-16:00)
   - Link de Google Maps y utilidades de ubicación
   ============================================================ */
(function(root){
  "use strict";

  /* ---------- Secciones e indicadores ---------- */
  var SECCIONES = [
    { id:"uniforme", icon:"👔", title:"Uniforme y presentación", foto:{ key:"foto_uniforme", titulo:"Foto del guardia con uniforme", sub:"Toma una foto del guardia mostrando su uniforme completo" }, items:[
      { id:"u1", t:"Camisa reglamentaria", d:"Limpia, planchada, con nombre y logo visible" },
      { id:"u2", t:"Pantalón reglamentario", d:"Limpio y en buen estado" },
      { id:"u3", t:"Botas o zapatos de trabajo", d:"Limpios, con casquillo o reglamentarios" },
      { id:"u4", t:"Cinturón y hebilla", d:"Reglamentario, en buen estado" },
      { id:"u5", t:"Gorra o casco (según servicio)", d:"Limpio y con insignia" },
      { id:"u6", t:"Chaleco / chaqueta (si aplica)", d:"Completo y limpio" },
      { id:"u7", t:"Presentación personal", d:"Afeitado, cabello ordenado, uñas limpias" }
    ]},
    { id:"equipo", icon:"🔦", title:"Equipo y herramientas", items:[
      { id:"e1", t:"Radio de comunicación", d:"Cargado, funcionando y configurado en canal correcto" },
      { id:"e2", t:"Linterna", d:"Funcionando con batería cargada" },
      { id:"e6", t:"Credencial de identificación", d:"Visible y actualizada" },
      { id:"e7", t:"Teléfono o medio de comunicación", d:"Solo para uso de servicio, no personal" },
      { id:"e8", t:"Botón de pánico", d:"Presente, cargado y en funcionamiento" }
    ]},
    { id:"puesto", icon:"🏠", title:"Área de trabajo / Caseta", foto:{ key:"foto_puesto", titulo:"Foto del área de trabajo", sub:"Toma una foto del área o caseta de trabajo" }, items:[
      { id:"p1", t:"Caseta limpia y ordenada", d:"Sin basura, papeles tirados ni desorden" },
      { id:"p2", t:"Sin cables conectados sin uso", d:"Cargadores personales desconectados" },
      { id:"p3", t:"Iluminación del área funcionando", d:"Lámparas y focos operativos" },
      { id:"p4", t:"Sin alimentos o bebidas a la vista", d:"No comer en puesto activo" },
      { id:"p5", t:"Sin uso de celular personal", d:"El elemento no usa celular durante el servicio" },
      { id:"p6", t:"Extintor visible y con fecha vigente", d:"Verificar etiqueta de recarga" },
      { id:"p7", t:"Señalética de emergencia en su lugar", d:"Rutas de evacuación visibles" }
    ]},
    { id:"bitacora", icon:"📋", title:"Bitácora y registros", items:[
      { id:"b1", t:"Bitácora actualizada al momento", d:"Con fecha, hora y novedades registradas" },
      { id:"b2", t:"Letra legible y sin enmendaduras", d:"Registros claros y ordenados" },
      { id:"b3", t:"Registro de ingreso/egreso de vehículos", d:"Placas, modelo, conductor y horario" },
      { id:"b4", t:"Registro de visitas y proveedores", d:"Nombre, empresa, hora de entrada y salida" },
      { id:"b5", t:"Registro de personal de limpieza", d:"Entrada y salida anotadas" },
      { id:"b6", t:"Documentos anteriores archivados", d:"Bitácoras de días previos guardadas" }
    ]},
    { id:"accesos", icon:"🚪", title:"Control de accesos", items:[
      { id:"a1", t:"Pide identificación a visitantes", d:"" },
      { id:"a2", t:"Solicita autorización antes de dar acceso", d:"" },
      { id:"a3", t:"Portón/puerta en buen estado", d:"Sin daños, cerrojo funcionando" },
      { id:"a4", t:"No permite acceso no autorizado", d:"" },
      { id:"a5", t:"Cámaras de seguridad visibles y operando", d:"Lentes limpios" },
      { id:"a6", t:"Conoce los accesos alternativos del inmueble", d:"" }
    ]},
    { id:"recorridos", icon:"🚶", title:"Recorridos y verificaciones", items:[
      { id:"r1", t:"Realiza recorridos periódicos", d:"Mínimo cada hora" },
      { id:"r2", t:"Verifica áreas comunes, bodegas y pasillos", d:"" },
      { id:"r3", t:"Reporta novedades en tiempo y forma", d:"" },
      { id:"r4", t:"Conoce los puntos de vulnerabilidad", d:"" },
      { id:"r5", t:"Verifica eléctrico y cuarto de máquinas", d:"" },
      { id:"r6", t:"No duerme o descansa en puesto activo", d:"" }
    ]},
    { id:"protocolo", icon:"🧠", title:"Protocolos y conocimiento", items:[
      { id:"k1", t:"Conoce el protocolo de incendio", d:"" },
      { id:"k2", t:"Conoce el protocolo de sismo", d:"" },
      { id:"k3", t:"Conoce el protocolo de robo/asalto", d:"" },
      { id:"k4", t:"Conoce los números de emergencia", d:"" },
      { id:"k5", t:"Actitud correcta con personal y visitantes", d:"" },
      { id:"k6", t:"Estado físico y mental adecuado", d:"" }
    ]}
  ];

  /* Respuestas: ok=100, prev=50, atn=0, na=excluida */
  var RESPUESTAS = {
    ok:   { label:"OK",         puntos:100, color:"#27AE60" },
    prev: { label:"Prevención", puntos:50,  color:"#F39C12" },
    atn:  { label:"Atención",   puntos:0,   color:"#C0392B" },
    na:   { label:"N/A",        puntos:null, color:"#5D6D7E" }
  };

  function colorScore(n){ return n >= 80 ? "#27AE60" : (n >= 60 ? "#F39C12" : "#C0392B"); }

  /* Convierte decimales (0.85) o porcentajes (85) a entero 0-100 */
  function fixScore(val){
    var n = parseFloat(String(val === undefined || val === null ? 0 : val).replace("%","").replace(",",".").trim()) || 0;
    return n <= 1 ? Math.round(n * 100) : Math.round(n);
  }

  /* Calcula calificación global, conteos y calificación por sección.
     answers = { u1:"ok", u2:"prev", ... } */
  function calcularScores(answers){
    var ok = 0, prev = 0, atn = 0, na = 0;
    var secciones = [];
    for(var i=0;i<SECCIONES.length;i++){
      var s = SECCIONES[i], sOk = 0, sPrev = 0, sAtn = 0;
      for(var j=0;j<s.items.length;j++){
        var a = answers ? answers[s.items[j].id] : null;
        if(a === "ok") sOk++;
        else if(a === "prev") sPrev++;
        else if(a === "atn") sAtn++;
        else if(a === "na") na++;
      }
      var scored = sOk + sPrev + sAtn;
      var score = scored > 0 ? Math.round(((sOk*100 + sPrev*50) / (scored*100)) * 100) : 0;
      secciones.push({ id:s.id, title:s.title, score:score, evaluados:scored });
      ok += sOk; prev += sPrev; atn += sAtn;
    }
    var total = ok + prev + atn;
    var global = total > 0 ? Math.round(((ok*100 + prev*50) / (total*100)) * 100) : 0;
    return { score:global, ok:ok, prevencion:prev, atencion:atn, na:na, evaluados:total, secciones:secciones };
  }

  /* ---------- Ubicación y tiempos ---------- */
  function rad(x){ return x * Math.PI / 180; }
  function distanciaKm(a, b){
    var R = 6371;
    var dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
    var h = Math.sin(dLat/2)*Math.sin(dLat/2) +
            Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dLng/2)*Math.sin(dLng/2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  /* Tiempo estimado de traslado en minutos: línea recta x 1.35 (calles) a 22 km/h (tráfico CDMX) */
  var FACTOR_CALLES = 1.35, VELOCIDAD_KMH = 22;
  function minutosTraslado(a, b){
    return Math.round(distanciaKm(a, b) * FACTOR_CALLES / VELOCIDAD_KMH * 60);
  }

  function hhmmAMin(s){
    var p = String(s || "09:00").split(":");
    return (parseInt(p[0],10) || 0) * 60 + (parseInt(p[1],10) || 0);
  }
  function minAHhmm(m){
    m = Math.max(0, Math.round(m));
    var h = Math.floor(m / 60) % 24, mm = m % 60;
    return (h < 10 ? "0" : "") + h + ":" + (mm < 10 ? "0" : "") + mm;
  }

  /* Orden óptimo (mínimo traslado total) saliendo de "origen" y terminando donde convenga.
     Exacto (Held-Karp) hasta 12 paradas; vecino más cercano + 2-opt si son más. */
  function ordenOptimo(origen, paradas){
    var n = paradas.length;
    if(n <= 1) return paradas.slice();
    var d = [];
    var i, j;
    for(i=0;i<n;i++){ d[i] = []; for(j=0;j<n;j++){ d[i][j] = minutosTraslado(paradas[i], paradas[j]); } }
    var d0 = []; for(i=0;i<n;i++){ d0[i] = minutosTraslado(origen, paradas[i]); }
    var orden = [];
    if(n <= 12){
      var full = (1 << n) - 1, INF = 1e12;
      var dp = [], par = [];
      for(var m=0;m<=full;m++){ dp[m] = []; par[m] = []; for(j=0;j<n;j++){ dp[m][j] = INF; par[m][j] = -1; } }
      for(j=0;j<n;j++){ dp[1<<j][j] = d0[j]; }
      for(var mask=1; mask<=full; mask++){
        for(var last=0; last<n; last++){
          if(!(mask & (1<<last)) || dp[mask][last] >= INF) continue;
          for(var nx=0; nx<n; nx++){
            if(mask & (1<<nx)) continue;
            var nm = mask | (1<<nx);
            var c = dp[mask][last] + d[last][nx];
            if(c < dp[nm][nx]){ dp[nm][nx] = c; par[nm][nx] = last; }
          }
        }
      }
      var best = INF, bl = 0;
      for(j=0;j<n;j++){ if(dp[full][j] < best){ best = dp[full][j]; bl = j; } }
      var cur = bl, msk = full;
      while(cur !== -1){ orden.unshift(cur); var pr = par[msk][cur]; msk = msk & ~(1<<cur); cur = pr; }
    } else {
      var libres = []; for(i=0;i<n;i++) libres.push(i);
      var actual = -1;
      while(libres.length){
        var mejor = 0, mc = 1e12;
        for(i=0;i<libres.length;i++){
          var cc = actual === -1 ? d0[libres[i]] : d[actual][libres[i]];
          if(cc < mc){ mc = cc; mejor = i; }
        }
        actual = libres.splice(mejor, 1)[0];
        orden.push(actual);
      }
      var mejora = true, guard = 0;
      var costo = function(o){
        var t = d0[o[0]];
        for(var k=0;k<o.length-1;k++) t += d[o[k]][o[k+1]];
        return t;
      };
      while(mejora && guard < 200){
        mejora = false; guard++;
        for(i=0;i<orden.length-1;i++){
          for(j=i+1;j<orden.length;j++){
            var cand = orden.slice(0,i).concat(orden.slice(i,j+1).reverse(), orden.slice(j+1));
            if(costo(cand) < costo(orden)){ orden = cand; mejora = true; }
          }
        }
      }
    }
    var res = [];
    for(i=0;i<orden.length;i++) res.push(paradas[orden[i]]);
    return res;
  }

  /* Planea el día.
     opts: { origen:{lat,lng}, candidatos:[{id,nombre,lat,lng,diasSinVisita}], inicio:"09:00", fin:"16:00",
             duracionMin:60, priorizarAtrasados:true }
     Regresa { paradas:[{servicio_id,nombre,lat,lng,orden,llegada,salida,traslado_min}], pendientes:[...] } */
  function planearRuta(opts){
    var inicio = hhmmAMin(opts.inicio || "09:00");
    var fin = hhmmAMin(opts.fin || "16:00");
    var dur = opts.duracionMin || 60;
    var pos = opts.origen;
    var t = inicio;
    var libres = (opts.candidatos || []).filter(function(c){ return typeof c.lat === "number" && typeof c.lng === "number"; });
    var sinCoord = (opts.candidatos || []).filter(function(c){ return !(typeof c.lat === "number" && typeof c.lng === "number"); });
    var elegidos = [];
    var prioridad = opts.priorizarAtrasados !== false;
    /* 1) Selección: voraz por cercanía (con bono a los servicios que llevan más días sin visita) */
    while(libres.length){
      var mejor = -1, mejorCosto = 1e12;
      for(var i=0;i<libres.length;i++){
        var tr = minutosTraslado(pos, libres[i]);
        if(t + tr + dur > fin) continue;
        var bono = prioridad ? Math.min(libres[i].diasSinVisita || 0, 15) * 2 : 0;
        var costo = tr - bono;
        if(costo < mejorCosto){ mejorCosto = costo; mejor = i; }
      }
      if(mejor === -1) break;
      var c = libres.splice(mejor, 1)[0];
      t += minutosTraslado(pos, c) + dur;
      pos = c;
      elegidos.push(c);
    }
    /* 2) Orden definitivo del subconjunto elegido: mínimo traslado total */
    var ordenados = ordenOptimo(opts.origen, elegidos);
    /* 3) Horarios */
    var paradas = [];
    var reloj = inicio, prev = opts.origen;
    for(var k=0;k<ordenados.length;k++){
      var p = ordenados[k];
      var viaje = minutosTraslado(prev, p);
      reloj += viaje;
      var llegada = reloj;
      reloj += dur;
      paradas.push({
        servicio_id: p.id, nombre: p.nombre, lat: p.lat, lng: p.lng,
        orden: k + 1, llegada: minAHhmm(llegada), salida: minAHhmm(reloj), traslado_min: viaje,
        estado: "pendiente", visitas: []
      });
      prev = p;
    }
    return { paradas: paradas, pendientes: libres.concat(sinCoord) };
  }

  /* ---------- Google Maps ---------- */
  function coord(p){ return p.lat + "," + p.lng; }
  /* Ruta completa en Google Maps (máx. 9 puntos intermedios; si hay más se parte en tramos) */
  function linksGoogleMaps(origen, paradas){
    var links = [];
    var restantes = paradas.slice();
    var desde = origen;
    var MAX_WAYPOINTS = 9;
    while(restantes.length){
      var tramo = restantes.splice(0, MAX_WAYPOINTS + 1);
      var destino = tramo[tramo.length - 1];
      var way = tramo.slice(0, -1).map(coord).join("|");
      var url = "https://www.google.com/maps/dir/?api=1&travelmode=driving" +
        (desde ? "&origin=" + encodeURIComponent(coord(desde)) : "") +
        "&destination=" + encodeURIComponent(coord(destino)) +
        (way ? "&waypoints=" + encodeURIComponent(way) : "");
      links.push(url);
      desde = destino;
    }
    return links;
  }
  /* Navegar a una sola parada desde donde esté el supervisor */
  function linkNavegarA(p){
    return "https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=" + encodeURIComponent(coord(p));
  }
  function linkVerEnMapa(p){
    return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(coord(p));
  }

  /* Intenta sacar coordenadas de un texto: "19.43, -99.13" o un link largo de Google Maps */
  function parsearCoordenadas(texto){
    if(!texto) return null;
    var s = String(texto).trim();
    var m = s.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
    if(!m) m = s.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
    if(!m) m = s.match(/[?&](?:q|query|ll|destination)=(-?\d+\.\d+)(?:,|%2C)(-?\d+\.\d+)/i);
    if(!m) m = s.match(/^(-?\d{1,2}\.\d+)\s*[, ]\s*(-?\d{1,3}\.\d+)$/);
    if(!m) return null;
    var lat = parseFloat(m[1]), lng = parseFloat(m[2]);
    if(isNaN(lat) || isNaN(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
    return { lat: lat, lng: lng };
  }

  /* Días entre una fecha YYYY-MM-DD y hoy */
  function diasDesde(fechaDia, hoyDia){
    if(!fechaDia) return 999;
    var a = new Date(fechaDia + "T00:00:00"), b = new Date((hoyDia || fechaLocalHoy()) + "T00:00:00");
    return Math.max(0, Math.round((b.getTime() - a.getTime()) / 86400000));
  }
  function fechaLocalHoy(){
    var d = new Date();
    return d.getFullYear() + "-" + ("0" + (d.getMonth()+1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  }

  /* Compara nombres de servicio/área sin importar mayúsculas ni acentos */
  function normNombre(s){
    return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();
  }

  /* ---------- Analítica para los gráficos (filas = renglones de la tabla supervisiones) ---------- */
  function promedio(arr){
    if(!arr.length) return 0;
    var t = 0; for(var i=0;i<arr.length;i++) t += arr[i];
    return Math.round(t / arr.length);
  }
  /* Agrupa una fecha YYYY-MM-DD por día, semana (lunes) o mes */
  function claveDia(fechaDia, modo){
    if(modo === "mes") return String(fechaDia).slice(0, 7);
    if(modo === "semana"){
      var d = new Date(fechaDia + "T00:00:00");
      var dow = (d.getDay() + 6) % 7; // lunes = 0
      d.setDate(d.getDate() - dow);
      return d.getFullYear() + "-" + ("0" + (d.getMonth()+1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
    }
    return String(fechaDia);
  }
  function serieTemporal(rows, modo){
    var g = {};
    rows.forEach(function(r){
      var k = claveDia(r.fecha_dia, modo);
      (g[k] = g[k] || []).push(fixScore(r.score));
    });
    return Object.keys(g).sort().map(function(k){ return { clave: k, promedio: promedio(g[k]), cantidad: g[k].length }; });
  }
  function promedioPorServicio(rows){
    var g = {};
    rows.forEach(function(r){
      var k = r.servicio_nombre || "(sin servicio)";
      (g[k] = g[k] || []).push(fixScore(r.score));
    });
    return Object.keys(g).map(function(k){ return { servicio: k, promedio: promedio(g[k]), cantidad: g[k].length }; })
      .sort(function(a,b){ return a.promedio - b.promedio; });
  }
  function promedioPorSeccion(rows){
    var res = [];
    for(var s=0;s<SECCIONES.length;s++){
      var vals = [];
      rows.forEach(function(r){
        var ss = r.section_scores && r.section_scores[s];
        if(ss && (ss.evaluados === undefined || ss.evaluados > 0)) vals.push(fixScore(ss.score));
      });
      res.push(vals.length ? promedio(vals) : 0);
    }
    return res;
  }
  function totalesRespuestas(rows){
    var t = { ok: 0, prevencion: 0, atencion: 0 };
    rows.forEach(function(r){ t.ok += r.ok || 0; t.prevencion += r.prevencion || 0; t.atencion += r.atencion || 0; });
    return t;
  }
  function topIndicadores(rows, n){
    var cuenta = {};
    rows.forEach(function(r){
      var a = r.answers || {};
      Object.keys(a).forEach(function(id){
        if(a[id] === "na") return;
        var c = cuenta[id] = cuenta[id] || { atn: 0, prev: 0, total: 0 };
        c.total++;
        if(a[id] === "atn") c.atn++; else if(a[id] === "prev") c.prev++;
      });
    });
    var lista = [];
    SECCIONES.forEach(function(sec){
      sec.items.forEach(function(it){
        var c = cuenta[it.id];
        if(c && (c.atn + c.prev) > 0){
          lista.push({ id: it.id, texto: it.t, seccion: sec.title, atn: c.atn, prev: c.prev, total: c.total, pct: Math.round((c.atn + c.prev) / c.total * 100) });
        }
      });
    });
    lista.sort(function(a,b){ return (b.atn*2 + b.prev) - (a.atn*2 + a.prev) || b.pct - a.pct; });
    return lista.slice(0, n || 10);
  }
  function matrizServicioSeccion(rows){
    var g = {};
    rows.forEach(function(r){
      var k = r.servicio_nombre || "(sin servicio)";
      g[k] = g[k] || SECCIONES.map(function(){ return []; });
      SECCIONES.forEach(function(sec, i){
        var ss = r.section_scores && r.section_scores[i];
        if(ss && (ss.evaluados === undefined || ss.evaluados > 0)) g[k][i].push(fixScore(ss.score));
      });
    });
    return Object.keys(g).sort().map(function(k){
      return { servicio: k, valores: g[k].map(function(v){ return v.length ? promedio(v) : null; }) };
    });
  }

  var API = {
    claveDia: claveDia, serieTemporal: serieTemporal, promedioPorServicio: promedioPorServicio,
    promedioPorSeccion: promedioPorSeccion, totalesRespuestas: totalesRespuestas,
    topIndicadores: topIndicadores, matrizServicioSeccion: matrizServicioSeccion,
    SECCIONES: SECCIONES, RESPUESTAS: RESPUESTAS, colorScore: colorScore, fixScore: fixScore,
    calcularScores: calcularScores, distanciaKm: distanciaKm, minutosTraslado: minutosTraslado,
    hhmmAMin: hhmmAMin, minAHhmm: minAHhmm, ordenOptimo: ordenOptimo, planearRuta: planearRuta,
    linksGoogleMaps: linksGoogleMaps, linkNavegarA: linkNavegarA, linkVerEnMapa: linkVerEnMapa,
    parsearCoordenadas: parsearCoordenadas, diasDesde: diasDesde, fechaLocalHoy: fechaLocalHoy,
    normNombre: normNombre
  };
  if(typeof module !== "undefined" && module.exports){ module.exports = API; }
  root.RC = API;
})(typeof window !== "undefined" ? window : globalThis);
