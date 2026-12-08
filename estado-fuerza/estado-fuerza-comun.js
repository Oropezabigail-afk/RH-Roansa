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
    if(norm(r.nota)) marcas.push(norm(r.nota));
    return marcas;
  }
  /* Una línea por persona: asistió (solo nombre) o con su incidencia entre paréntesis */
  function lineaPersona(m){
    var marcas = marcasDe(m);
    return "- " + norm(m.emp.nombre) + (marcas.length ? " (" + marcas.join("; ") + ")" : "");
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
                return { nombre: norm(m.emp.nombre), puesto: norm(m.emp.puesto), estatus: m.estatus, detalle: marcasDe(m).join("; ") };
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

  root.EF = {
    ESTATUS: ESTATUS, ESTATUS_EDITABLES: ESTATUS_EDITABLES, TIPOS_PERSONAL: TIPOS_PERSONAL, TURNOS: TURNOS,
    hoyMX: hoyMX, sumarDias: sumarDias, fechaCorta: fechaCorta,
    estatusDe: estatusDe, bloqueado: bloqueado, ubicacion: ubicacion,
    calcular: calcular, lineaPersona: lineaPersona, snapshot: snapshot, lineaVacante: lineaVacante,
    generarTexto: generarTexto, validarRegistro: validarRegistro, filaRegistro: filaRegistro
  };
  if(typeof module !== "undefined" && module.exports) module.exports = root.EF;
})(typeof window !== "undefined" ? window : globalThis);
