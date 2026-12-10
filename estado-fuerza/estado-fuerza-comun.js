/* ROANSA · Estado de fuerza — lógica pura (sin pantalla).
   La usan la app de RH, la app instalable estado-fuerza/ y las pruebas. Expone window.EF. */
(function(root){
  "use strict";

  var ESTATUS = {
    presente:     { label: "Presente",     texto: "" },
    falta:        { label: "Falta",        texto: "FALTA" },
    descanso:     { label: "Descanso",     texto: "DESCANSO" },
    permiso:      { label: "Permiso",      texto: "PERMISO" },
    retardo:      { label: "Retardo",      texto: "RETARDO" },
    capacitacion: { label: "Capacitación", texto: "CAPACITACIÓN" },
    doblete:      { label: "Doblete (tiempo extra)", texto: "DOBLETE" },
    incapacidad:  { label: "Incapacidad",  texto: "INCAPACIDAD" },
    vacaciones:   { label: "Vacaciones",   texto: "VACACIONES" }
  };
  /* Estatus que el supervisor / coordinadora pueden elegir (incapacidad y vacaciones vienen del Calendario) */
  var ESTATUS_EDITABLES = ["presente", "falta", "descanso", "permiso", "retardo", "capacitacion", "doblete"];
  /* Cuentan como "en servicio" */
  var CUENTA_PRESENTE = { presente: 1, retardo: 1, doblete: 1 };

  var TIPOS_PERSONAL = {
    guardia: "Guardia", comodin: "Comodín", administrativo: "Administrativo", campo: "Campo"
  };
  var SECCION_TIPO = { comodin: "COMODINES", administrativo: "ADMINISTRATIVOS", campo: "CAMPO" };
  var TURNOS = ["12 X 24", "12 X 12", "24 X 24", "12 X 36", "48 X 48", "48 X 48 X 72", "24 X 48"];

  function hoyMX(){
    try {
      return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    } catch(e){
      var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
    }
  }
  function sumarDias(iso, n){
    var p = iso.split("-"); var d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n));
    return d.getUTCFullYear() + "-" + ("0" + (d.getUTCMonth() + 1)).slice(-2) + "-" + ("0" + d.getUTCDate()).slice(-2);
  }
  function fechaCorta(iso){ if(!iso) return ""; var p = String(iso).slice(0, 10).split("-"); return p[2] + "/" + p[1] + "/" + p[0]; }

  function norm(s){ return String(s == null ? "" : s).trim(); }
  function llave(s){ return norm(s).toLowerCase(); }

  /* Estatus efectivo del día: el Calendario manda sobre cualquier captura */
  function estatusDe(emp, reg){
    if(emp.calendario === "incapacidad") return "incapacidad";
    if(emp.calendario === "vacaciones") return "vacaciones";
    return (reg && reg.estatus) ? reg.estatus : "presente";
  }
  function bloqueado(emp){ return emp.calendario === "incapacidad" || emp.calendario === "vacaciones"; }

  /* Dónde cuenta el empleado ese día: { empresa, grupo, esServicio } */
  function ubicacion(emp, reg){
    var tipo = emp.tipo_personal || "guardia";
    var srv = norm(reg && reg.servicio);
    var area = norm(emp.area);
    var empresa = norm(emp.empresa) || "SIN EMPRESA";
    if(srv) return { empresa: empresa, grupo: srv, esServicio: true, prestado: llave(srv) !== llave(area) };
    if(tipo === "guardia") return { empresa: empresa, grupo: area || "SIN SERVICIO ASIGNADO", esServicio: true, prestado: false };
    return { empresa: empresa, grupo: SECCION_TIPO[tipo] || "OTROS", esServicio: false, prestado: false };
  }

  /* Arma el estado del día.
     plantilla: [{id,nombre,puesto,area,empresa,tipo_personal,calendario}]
     registros: [{empleado_id,estatus,servicio,horas,cubre_empleado_id,cubre_nombre,cubre_servicio,nota}] */
  function calcular(plantilla, registros){
    var porEmp = {};
    (registros || []).forEach(function(r){ porEmp[r.empleado_id] = r; });
    var empresas = {};
    (plantilla || []).forEach(function(emp){
      var reg = porEmp[emp.id] || null;
      var st = estatusDe(emp, reg);
      var u = ubicacion(emp, reg);
      var E = empresas[u.empresa] || (empresas[u.empresa] = { nombre: u.empresa, grupos: {}, plantilla: 0, presentes: 0 });
      var G = E.grupos[u.grupo] || (E.grupos[u.grupo] = { nombre: u.grupo, esServicio: u.esServicio, miembros: [], plantilla: 0, presentes: 0 });
      var m = { emp: emp, reg: reg, estatus: st, prestado: u.prestado, bloqueado: bloqueado(emp) };
      G.miembros.push(m);
      if(st !== "descanso"){
        G.plantilla++; E.plantilla++;
        if(CUENTA_PRESENTE[st]){ G.presentes++; E.presentes++; }
      }
    });
    var lista = Object.keys(empresas).map(function(k){ return empresas[k]; });
    var orden = { "ROANSA": 0, "SPG": 1 };
    lista.sort(function(a, b){
      var oa = orden[a.nombre] != null ? orden[a.nombre] : 9, ob = orden[b.nombre] != null ? orden[b.nombre] : 9;
      return oa !== ob ? oa - ob : a.nombre.localeCompare(b.nombre, "es");
    });
    var fijas = ["COMODINES", "ADMINISTRATIVOS", "CAMPO"];
    lista.forEach(function(E){
      var gs = Object.keys(E.grupos).map(function(k){ return E.grupos[k]; });
      gs.sort(function(a, b){
        var ia = fijas.indexOf(a.nombre), ib = fijas.indexOf(b.nombre);
        if(ia === -1 && ib === -1) return a.nombre.localeCompare(b.nombre, "es");
        if(ia === -1) return -1; if(ib === -1) return 1; return ia - ib;
      });
      gs.forEach(function(g){ g.miembros.sort(function(a, b){ return norm(a.emp.nombre).localeCompare(norm(b.emp.nombre), "es"); }); });
      E.listaGrupos = gs;
    });
    var tot = { plantilla: 0, presentes: 0 };
    lista.forEach(function(E){ tot.plantilla += E.plantilla; tot.presentes += E.presentes; });
    return { empresas: lista, total: tot };
  }

  /* Marcas de una persona (incidencia, doblete, refuerzo, nota) */
  function marcasDe(m){
    var st = m.estatus, r = m.reg || {};
    var marcas = [];
    if(st === "doblete"){
      var d = "DOBLETE " + (r.horas || "") + "h";
      var quien = norm(r.cubre_nombre);
      if(quien){ var donde = norm(r.cubre_servicio); d += ", cubre a " + quien + (donde ? " en " + donde : ""); }
      marcas.push(d);
    } else if(st !== "presente"){
      marcas.push(ESTATUS[st] ? ESTATUS[st].texto : st.toUpperCase());
    }
    if(m.prestado){
      marcas.push(norm(m.emp.area) ? "REFUERZO, de " + norm(m.emp.area) : "REFUERZO" + (m.emp.tipo_personal === "comodin" ? " (comodín)" : ""));
    }
    return marcas;
  }
  /* Una línea por persona: asistió (solo nombre) o con su incidencia entre paréntesis */
  function textoDetalle(m){
    var marcas = marcasDe(m), nota = norm((m.reg || {}).nota);
    var t = marcas.join("; ");
    if(nota) t += (t ? " - " : "") + nota;
    return t;
  }
  function lineaPersona(m){
    var t = textoDetalle(m);
    return "- " + norm(m.emp.nombre) + (t ? " (" + t + ")" : "");
  }

  /* Copia fija del día para el historial (lista de asistencia completa, incluye descansos) */
  function snapshot(plantilla, registros, vacantes){
    var est = calcular(plantilla, registros);
    return {
      total: est.total,
      empresas: est.empresas.map(function(E){
        return {
          nombre: E.nombre, presentes: E.presentes, plantilla: E.plantilla,
          grupos: E.listaGrupos.map(function(g){
            return {
              nombre: g.nombre, presentes: g.presentes, plantilla: g.plantilla,
              miembros: g.miembros.map(function(m){
                return { nombre: norm(m.emp.nombre), puesto: norm(m.emp.puesto), estatus: m.estatus, detalle: textoDetalle(m), nota: norm((m.reg || {}).nota) };
              })
            };
          })
        };
      }),
      vacantes: (vacantes || []).filter(function(v){ return v.activa !== false; }).map(function(v){
        return { tipo: v.tipo, empresa: v.empresa, texto: lineaVacante(v).replace(/^- /, "") };
      })
    };
  }

  var MOTIVO = { cambio: "cambio", servicio_nuevo: "servicio nuevo", posicion_descubierta: "posición descubierta" };
  function lineaVacante(v){
    var n = +v.cantidad || 1;
    var s = "- " + norm(v.servicio) + ": " + n + (n === 1 ? " guardia" : " guardias") + (norm(v.turno) ? " " + norm(v.turno) : "");
    var extra = [];
    if(v.motivo && MOTIVO[v.motivo]) extra.push(MOTIVO[v.motivo]);
    if(v.fecha_estimada) extra.push((v.tipo === "proxima" ? "inicia " : "para ") + fechaCorta(v.fecha_estimada));
    if(norm(v.nota)) extra.push(norm(v.nota));
    if(extra.length) s += " (" + extra.join(", ") + ")";
    return s;
  }

  /* Texto listo para WhatsApp:
     EMPRESA / Servicio / lista de guardias (con asistencia, y con su incidencia si la hay) / vacantes */
  function generarTexto(fecha, plantilla, registros, vacantes){
    var est = calcular(plantilla, registros);
    var out = ["*ESTADO DE FUERZA* " + fechaCorta(fecha), ""];
    est.empresas.forEach(function(E){
      out.push("*" + E.nombre + "*");
      E.listaGrupos.forEach(function(g){
        /* los que están de descanso no se anotan en el texto */
        var ms = g.miembros.filter(function(m){ return m.estatus !== "descanso"; });
        if(!ms.length) return;
        out.push("*" + g.nombre + "*");
        ms.forEach(function(m){ out.push(lineaPersona(m)); });
        out.push("");
      });
    });
    var vs = (vacantes || []).filter(function(v){ return v.activa !== false; });
    var act = vs.filter(function(v){ return v.tipo !== "proxima"; });
    var prox = vs.filter(function(v){ return v.tipo === "proxima"; });
    if(act.length){ out.push("*VACANTES ACTUALES*"); act.forEach(function(v){ out.push(lineaVacante(v)); }); out.push(""); }
    if(prox.length){ out.push("*PRÓXIMAS VACANTES*"); prox.forEach(function(v){ out.push(lineaVacante(v)); }); out.push(""); }
    while(out.length && out[out.length - 1] === "") out.pop();
    return out.join("\n");
  }

  /* Valida lo que se va a guardar en un registro; devuelve texto de error o "" */
  function validarRegistro(r){
    if(ESTATUS_EDITABLES.indexOf(r.estatus) === -1) return "Estatus no válido.";
    if(r.estatus === "doblete" && [12, 24].indexOf(+r.horas) === -1) return "El doblete debe ser de 12 o 24 horas.";
    return "";
  }
  /* Fila lista para guardar */
  function filaRegistro(fecha, empId, f){
    var st = f.estatus;
    var fila = {
      fecha: fecha, empleado_id: empId, estatus: st,
      servicio: norm(f.servicio) || null,
      horas: st === "doblete" ? +f.horas : null,
      cubre_empleado_id: st === "doblete" && f.cubre_empleado_id ? f.cubre_empleado_id : null,
      cubre_nombre: st === "doblete" && norm(f.cubre_nombre) ? norm(f.cubre_nombre) : null,
      cubre_servicio: st === "doblete" && norm(f.cubre_servicio) ? norm(f.cubre_servicio) : null,
      nota: norm(f.nota) || null,
      origen: "manual"
    };
    return fila;
  }

  /* ================= GRÁFICAS (se calculan sobre el historial de días enviados) ================= */
  var CATEGORIAS = [
    { k: "falta",        label: "Faltas",            color: "#C0392B" },
    { k: "retardo",      label: "Retardos",          color: "#F39C12" },
    { k: "incapacidad",  label: "Incapacidades",     color: "#8E44AD" },
    { k: "vacaciones",   label: "Vacaciones",        color: "#2980B9" },
    { k: "permiso",      label: "Permisos",          color: "#16A085" },
    { k: "capacitacion", label: "Capacitación",      color: "#27AE60" },
    { k: "doblete12",    label: "Doblete 12 h",      color: "#34495E" },
    { k: "doblete24",    label: "Doblete 24 h",      color: "#7F8C8D" }
  ];
  function categoriaDe(m){
    var st = m.estatus;
    if(st === "doblete"){
      var h = /DOBLETE\s*(12|24)\s*h/i.exec(m.detalle || "");
      return h ? "doblete" + h[1] : null;
    }
    return ({ falta: 1, retardo: 1, incapacidad: 1, vacaciones: 1, permiso: 1, capacitacion: 1 })[st] ? st : null;
  }
  var MARCA_SOLA = /^(FALTA|RETARDO|PERMISO|DESCANSO|CAPACITACI[ÓO]N|INCAPACIDAD|VACACIONES|DOBLETE.*|REFUERZO.*)$/i;
  /* Nota de una persona; los días guardados antes de existir el campo "nota" la sacan del detalle */
  function notaDe(m){
    if(m.nota != null) return String(m.nota);
    var d = String(m.detalle || "");
    if(!d) return "";
    var i = d.indexOf(" - ");
    if(i !== -1) return d.slice(i + 3);
    var partes = d.split("; ").filter(function(x){ return !MARCA_SOLA.test(x.trim()); });
    return partes.join("; ");
  }
  /* rows: [{fecha, datos}] del historial -> una fila por incidencia */
  function eventosDe(rows){
    var out = [];
    (rows || []).forEach(function(row){
      var d = row.datos || {};
      (d.empresas || []).forEach(function(E){
        (E.grupos || []).forEach(function(g){
          (g.miembros || []).forEach(function(m){
            var c = categoriaDe(m);
            if(c) out.push({ fecha: String(row.fecha).slice(0, 10), empresa: E.nombre, servicio: g.nombre, empleado: m.nombre, puesto: m.puesto || "", cat: c, nota: notaDe(m) });
          });
        });
      });
    });
    return out;
  }
  function filtrarRuta(eventos, ruta){
    return eventos.filter(function(e){
      return (!ruta.cat || e.cat === ruta.cat) && (!ruta.empresa || e.empresa === ruta.empresa) &&
             (!ruta.servicio || e.servicio === ruta.servicio) && (!ruta.empleado || e.empleado === ruta.empleado);
    });
  }
  /* ruta = {cat, empresa, servicio, empleado}: devuelve el siguiente nivel del desglose */
  function agrupar(eventos, ruta){
    ruta = ruta || {};
    var nivel = !ruta.cat ? 0 : (!ruta.empresa ? 1 : (!ruta.servicio ? 2 : 3));
    var llaveNivel = ["cat", "empresa", "servicio", "empleado"][nivel];
    var fil = filtrarRuta(eventos, ruta);
    var cuenta = {};
    fil.forEach(function(e){ cuenta[e[llaveNivel]] = (cuenta[e[llaveNivel]] || 0) + 1; });
    var items;
    if(nivel === 0){
      items = CATEGORIAS.map(function(c){ return { clave: c.k, nombre: c.label, color: c.color, total: cuenta[c.k] || 0 }; });
    } else {
      items = Object.keys(cuenta).map(function(k){ return { clave: k, nombre: k, total: cuenta[k] }; });
      items.sort(function(a, b){ return b.total - a.total || a.nombre.localeCompare(b.nombre, "es"); });
    }
    return { nivel: nivel, items: items, total: fil.length };
  }
  /* Desglose plano de una categoría: por empresa, por servicio y por guardia (todo a la vez) */
  function desglosePlano(eventos, cat){
    var fil = eventos.filter(function(e){ return e.cat === cat; });
    var E = {}, S = {}, G = {};
    fil.forEach(function(e){
      E[e.empresa] = (E[e.empresa] || 0) + 1;
      var ks = e.empresa + "|" + e.servicio; S[ks] = S[ks] || { empresa: e.empresa, nombre: e.servicio, total: 0 }; S[ks].total++;
      var kg = e.empresa + "|" + e.servicio + "|" + e.empleado; G[kg] = G[kg] || { empresa: e.empresa, servicio: e.servicio, nombre: e.empleado, total: 0, dias: [] }; G[kg].total++; G[kg].dias.push({ fecha: e.fecha, nota: e.nota || "" });
    });
    function ord(a, b){ return b.total - a.total || String(a.nombre).localeCompare(String(b.nombre), "es"); }
    return {
      total: fil.length,
      empresas: Object.keys(E).map(function(k){ return { nombre: k, total: E[k] }; }).sort(ord),
      servicios: Object.keys(S).map(function(k){ return S[k]; }).sort(ord),
      guardias: Object.keys(G).map(function(k){ return G[k]; }).sort(ord)
    };
  }
  function fechasDe(eventos, ruta){
    return filtrarRuta(eventos, ruta).map(function(e){ return e.fecha; }).sort();
  }
  /* Detalle (fecha, empleado, nota) de una ruta, ordenado por fecha */
  function detalleDe(eventos, ruta){
    return filtrarRuta(eventos, ruta).map(function(e){ return { fecha: e.fecha, empleado: e.empleado, servicio: e.servicio, empresa: e.empresa, nota: e.nota || "" }; })
      .sort(function(a, b){ return a.fecha < b.fecha ? -1 : (a.fecha > b.fecha ? 1 : a.empleado.localeCompare(b.empleado, "es")); });
  }
  function etiquetaCategoria(k){ for(var i = 0; i < CATEGORIAS.length; i++){ if(CATEGORIAS[i].k === k) return CATEGORIAS[i].label; } return k; }
  /* Atajos de periodo a partir de una fecha ISO */
  function periodo(clave, hoy){
    var p = hoy.split("-"), y = +p[0], m = +p[1];
    function iso(yy, mm, dd){ return yy + "-" + ("0" + mm).slice(-2) + "-" + ("0" + dd).slice(-2); }
    function finMes(yy, mm){ return new Date(Date.UTC(yy, mm, 0)).getUTCDate(); }
    if(clave === "7dias") return { desde: sumarDias(hoy, -6), hasta: hoy };
    if(clave === "mes") return { desde: iso(y, m, 1), hasta: hoy };
    if(clave === "mesAnt"){ var yy = m === 1 ? y - 1 : y, mm = m === 1 ? 12 : m - 1; return { desde: iso(yy, mm, 1), hasta: iso(yy, mm, finMes(yy, mm)) }; }
    if(clave === "anio") return { desde: iso(y, 1, 1), hasta: hoy };
    return { desde: iso(y, m, 1), hasta: hoy };
  }

  /* ================= REPORTE EN EXCEL (matriz colaborador x día) ================= */
  var NOMBRES_DIA = ["dom.", "lun.", "mar.", "mié.", "jue.", "vie.", "sáb."];
  function diasDelPeriodo(desde, hasta){
    var out = [], f = desde, n = 0;
    while(f <= hasta && n < 400){
      var p = f.split("-"), dow = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).getUTCDay();
      out.push({ fecha: f, dia: +p[2], mes: +p[1], dow: dow, nombreDia: NOMBRES_DIA[dow] });
      f = sumarDias(f, 1); n++;
    }
    return out;
  }
  var HORA_RE = /\b\d{1,2}:\d{2}(\s*[ap]\.?\s?m\.?)?/i;
  /* Texto de la celda para una persona ese día: F, I, V, P, C, R (+hora), 12/24 (doblete), D (descanso) */
  function codigoCelda(m){
    switch(m.estatus){
      case "falta": return "F";
      case "incapacidad": return "I";
      case "vacaciones": return "V";
      case "permiso": return "P";
      case "capacitacion": return "C";
      case "descanso": return "D";
      case "retardo": { var h = HORA_RE.exec(notaDe(m) || ""); return h ? "R " + h[0].replace(/\s+/g, " ").trim() : "R"; }
      case "doblete": { var c = categoriaDe(m); return c === "doblete12" ? 12 : (c === "doblete24" ? 24 : "D"); }
      default: return "";
    }
  }
  /* Precios de dobletes (tabla estado_fuerza_precios: concepto, vigente_desde, monto) */
  var PRECIOS_BASE = [{ concepto: "doblete12", vigente_desde: "2000-01-01", monto: 400 }, { concepto: "doblete24", vigente_desde: "2000-01-01", monto: 800 }];
  function precioEn(lista, concepto, fecha){
    var v = (lista && lista.length ? lista : PRECIOS_BASE).filter(function(p){ return p.concepto === concepto; }).sort(function(a, b){ return a.vigente_desde < b.vigente_desde ? -1 : 1; });
    var m = null;
    v.forEach(function(p){ if(p.vigente_desde <= fecha) m = +p.monto; });
    return m != null ? m : (v.length ? +v[0].monto : 0);
  }
  /* ¿el precio es el mismo todos los días del periodo? */
  function preciosConstantes(lista, dias){
    var r = { doblete12: null, doblete24: null, constante: true };
    ["doblete12", "doblete24"].forEach(function(c){
      dias.forEach(function(d){
        var p = precioEn(lista, c, d.fecha);
        if(r[c] == null) r[c] = p; else if(r[c] !== p) r.constante = false;
      });
    });
    return r;
  }
  /* Costo de dobletes de una fila (cada día con el precio vigente ese día) */
  function costoFila(fila, dias, lista){
    var t = 0;
    dias.forEach(function(d){
      var c = fila.celdas[d.fecha];
      if(!c) return;
      if(c.cod === 12) t += precioEn(lista, "doblete12", d.fecha);
      else if(c.cod === 24) t += precioEn(lista, "doblete24", d.fecha);
    });
    return t;
  }
  /* rows: [{fecha, datos}] -> matriz para el Excel */
  function matrizAsistencia(rows, desde, hasta){
    var dias = diasDelPeriodo(desde, hasta);
    var enviados = {}, gente = {};
    (rows || []).forEach(function(row){
      var f = String(row.fecha).slice(0, 10); enviados[f] = true;
      var d = row.datos || {};
      (d.empresas || []).forEach(function(E){
        (E.grupos || []).forEach(function(g){
          (g.miembros || []).forEach(function(m){
            var k = E.nombre + "|" + m.nombre;
            var P = gente[k] || (gente[k] = { empresa: E.nombre, servicio: g.nombre, nombre: m.nombre, puesto: m.puesto || "", celdas: {}, ult: "" });
            if(f >= P.ult){ P.ult = f; P.servicio = g.nombre; P.puesto = m.puesto || P.puesto; }
            var cod = codigoCelda(m);
            P.celdas[f] = { cod: cod, estatus: m.estatus, nota: m.detalle || "" };
          });
        });
      });
    });
    var orden = { ROANSA: 0, SPG: 1 }, fijas = ["COMODINES", "ADMINISTRATIVOS", "CAMPO"];
    var filas = Object.keys(gente).map(function(k){ return gente[k]; });
    filas.sort(function(a, b){
      var oa = orden[a.empresa] != null ? orden[a.empresa] : 9, ob = orden[b.empresa] != null ? orden[b.empresa] : 9;
      if(oa !== ob) return oa - ob;
      if(a.empresa !== b.empresa) return a.empresa.localeCompare(b.empresa, "es");
      var ia = fijas.indexOf(a.servicio), ib = fijas.indexOf(b.servicio);
      if(ia !== ib){ if(ia === -1) return -1; if(ib === -1) return 1; return ia - ib; }
      if(a.servicio !== b.servicio) return a.servicio.localeCompare(b.servicio, "es");
      return a.nombre.localeCompare(b.nombre, "es");
    });
    return { dias: dias.map(function(d){ d.enviado = !!enviados[d.fecha]; return d; }), filas: filas, enviados: Object.keys(enviados).length };
  }

  root.EF = {
    ESTATUS: ESTATUS, ESTATUS_EDITABLES: ESTATUS_EDITABLES, TIPOS_PERSONAL: TIPOS_PERSONAL, TURNOS: TURNOS,
    hoyMX: hoyMX, sumarDias: sumarDias, fechaCorta: fechaCorta,
    estatusDe: estatusDe, bloqueado: bloqueado, ubicacion: ubicacion,
    calcular: calcular, lineaPersona: lineaPersona, snapshot: snapshot, lineaVacante: lineaVacante,
    generarTexto: generarTexto, validarRegistro: validarRegistro, filaRegistro: filaRegistro,
    matrizAsistencia: matrizAsistencia, precioEn: precioEn, preciosConstantes: preciosConstantes, costoFila: costoFila, PRECIOS_BASE: PRECIOS_BASE, codigoCelda: codigoCelda, diasDelPeriodo: diasDelPeriodo,
    CATEGORIAS: CATEGORIAS, categoriaDe: categoriaDe, eventosDe: eventosDe, agrupar: agrupar, desglosePlano: desglosePlano, fechasDe: fechasDe, detalleDe: detalleDe, etiquetaCategoria: etiquetaCategoria, periodo: periodo
  };
  if(typeof module !== "undefined" && module.exports) module.exports = root.EF;
})(typeof window !== "undefined" ? window : globalThis);
