/* ROANSA · Ventas — lógica compartida (semáforo, importes, fechas, variables del contrato).
   Se usa tanto en la app de RH (index.html) como en la app instalable del vendedor (ventas/). */
(function(root){
  "use strict";

  var IVA_TASA = 0.16;
  /* Semáforo por precio de cada guardia (subtotal sin IVA / número de guardias) */
  var SEMAFORO_AMARILLO = 23000;  /* desde aquí amarillo (abajo de esto, rojo: ej. 21,000) */
  var SEMAFORO_VERDE = 25000;     /* desde aquí verde */

  var TURNOS = ["12 X 24", "12 X 12", "24 X 24", "12 X 36", "48 X 48", "48 X 48 X 72", "24 X 48"];
  var ORIGENES = ["Recomendación exterior", "Recomendación interior", "Redes sociales", "Sitio web", "Networking"];
  var MOTIVOS_NO_RENUEVA = ["Mal servicio", "Término de servicio", "Costos", "Cambio de proveedor", "El cliente cierra operaciones", "Cambio de administración del cliente", "Contrató seguridad interna", "Otro"];

  function r2(n){ return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }
  function num(n){ var v = parseFloat(n); return isNaN(v) ? 0 : v; }

  /* Importe: si "iva incluido", lo capturado es el total; si no, es el subtotal */
  function calcularImporte(base, ivaIncluido){
    base = num(base);
    var subtotal, iva, total;
    if(ivaIncluido){ total = r2(base); subtotal = r2(total / (1 + IVA_TASA)); iva = r2(total - subtotal); }
    else{ subtotal = r2(base); iva = r2(subtotal * IVA_TASA); total = r2(subtotal + iva); }
    return { subtotal: subtotal, iva: iva, total: total };
  }

  /* Horas / turno de un producto: ahora se capturan horas (8, 12, 24...); los contratos viejos conservan su turno */
  function textoHoras(p){
    var h = parseFloat(p && p.horas);
    if(h > 0) return h + (h === 1 ? " hora" : " horas");
    return (p && p.turno) ? "turno " + p.turno : "";
  }
  function productoValido(p){
    return (parseInt(p && p.guardias, 10) || 0) > 0 && (parseFloat(p && p.horas) > 0 || !!(p && p.turno));
  }
  function descProducto(p){
    var t = textoHoras(p);
    return (p.guardias || 0) + " guardia(s)" + (t ? " · " + t : "");
  }
  function totalGuardias(productos){
    var t = 0;
    (productos || []).forEach(function(p){ t += parseInt(p.guardias, 10) || 0; });
    return t;
  }
  /* Solo para colorear el semáforo; NO modifica el monto de facturación */
  function precioPorGuardia(subtotal, guardias){
    guardias = parseInt(guardias, 10) || 0;
    if(guardias <= 0) return 0;
    return r2(num(subtotal) / guardias);
  }
  function semaforo(precio){
    precio = num(precio);
    if(precio <= 0) return null;
    if(precio >= SEMAFORO_VERDE) return "verde";
    if(precio >= SEMAFORO_AMARILLO) return "amarillo";
    return "rojo";
  }
  function semaforoColor(s){ return s === "verde" ? "#27AE60" : (s === "amarillo" ? "#F1C40F" : (s === "rojo" ? "#C0392B" : "#BDC3C7")); }
  function semaforoTexto(s){ return s === "verde" ? "Verde" : (s === "amarillo" ? "Amarillo" : (s === "rojo" ? "Rojo" : "Sin dato")); }

  /* ---- Fechas (siempre YYYY-MM-DD, sin zona horaria) ---- */
  function pad(n){ return (n < 10 ? "0" : "") + n; }
  function iso(y, m, d){ return y + "-" + pad(m) + "-" + pad(d); }
  function hoy(){ var d = new Date(); return iso(d.getFullYear(), d.getMonth() + 1, d.getDate()); }
  function parse(s){
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ""); if(!m) return null;
    return { y: +m[1], m: +m[2], d: +m[3] };
  }
  function diasEnMes(y, m){ return new Date(y, m, 0).getDate(); }
  function sumarDias(isoStr, n){
    var p = parse(isoStr); if(!p) return null;
    var d = new Date(p.y, p.m - 1, p.d + n);
    return iso(d.getFullYear(), d.getMonth() + 1, d.getDate());
  }
  /* Fecha de término = inicio + (años, meses, días) − 1 día.
     Ej.: inicio 01/01/2026 + 1 año = 31/12/2026. Si el mes destino es más corto, se ajusta al último día. */
  function calcularFin(inicioISO, anios, meses, dias){
    var p = parse(inicioISO); if(!p) return null;
    anios = parseInt(anios, 10) || 0; meses = parseInt(meses, 10) || 0; dias = parseInt(dias, 10) || 0;
    if(anios + meses + dias <= 0) return null;
    var totalMeses = (p.y * 12 + (p.m - 1)) + anios * 12 + meses;
    var y = Math.floor(totalMeses / 12), m = (totalMeses % 12) + 1;
    var d = Math.min(p.d, diasEnMes(y, m));
    return sumarDias(iso(y, m, d), dias - 1);
  }
  function diasEntre(aISO, bISO){
    var a = parse(aISO), b = parse(bISO); if(!a || !b) return null;
    return Math.round((Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d)) / 86400000);
  }
  var MESES = ["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
  function fmtFecha(s){
    var p = parse(s); if(!p) return "";
    return p.d + " de " + MESES[p.m - 1] + " de " + p.y;
  }
  function fmtFechaCorta(s){
    var p = parse(s); if(!p) return "";
    return pad(p.d) + "/" + pad(p.m) + "/" + p.y;
  }
  function money(n){
    return "$" + num(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function textoDuracion(a, m, d){
    var out = [];
    a = parseInt(a,10)||0; m = parseInt(m,10)||0; d = parseInt(d,10)||0;
    if(a) out.push(a + (a === 1 ? " año" : " años"));
    if(m) out.push(m + (m === 1 ? " mes" : " meses"));
    if(d) out.push(d + (d === 1 ? " día" : " días"));
    return out.join(", ");
  }

  /* ---- Renovaciones ---- */
  /* Contratos que vencen en `ventana` días (o ya vencidos) y aún no se renuevan ni se marcaron como "no renueva" */
  function renovacionesPendientes(clientes, ventana, hoyISO){
    ventana = ventana == null ? 30 : ventana; hoyISO = hoyISO || hoy();
    var out = [];
    (clientes || []).forEach(function(c){
      if(c.estatus !== "cerrado" || c.indeterminado || !c.fecha_fin) return;
      if(c.renovado_en) return;
      var dias = diasEntre(hoyISO, c.fecha_fin);
      if(dias === null || dias > ventana) return;
      out.push({ cliente: c, dias: dias, decision: c.renovar || null });
    });
    out.sort(function(a, b){ return a.dias - b.dias; });
    return out;
  }

  /* ---- Contratante: campos (numeración igual al machote) ---- */
  var CAMPOS_FISICA = [
    ["nombre","2.1 Nombre"], ["domicilio","2.2 Domicilio"], ["colonia","2.3 Colonia"], ["alcaldia","2.4 Alcaldía o municipio"],
    ["cp","2.5 C.P."], ["estado","2.6 Estado"], ["actividad","2.7 Actividad principal"], ["rfc","2.8 RFC"],
    ["profesion","2.9 Profesión"], ["email","2.10 E-mail"], ["tel","2.11 Tel"], ["movil","2.12 Móvil"], ["movil2","2.13 Móvil 2"]
  ];
  var CAMPOS_MORAL = [
    ["razon_social","3.1 Razón o Denominación Social"], ["representante","3.2 Nombre del representante legal"], ["domicilio","3.3 Domicilio"],
    ["colonia","3.4 Colonia"], ["alcaldia","3.5 Alcaldía o municipio"], ["cp","3.6 C.P."], ["estado","3.7 Estado"], ["rfc","3.8 RFC"],
    ["email","3.9 E-mail 1"], ["email2","3.10 E-mail 2"], ["tel","3.11 Tel"], ["movil","3.12 Móvil"], ["movil2","3.13 Móvil 2"],
    ["actividad","3.14 Actividad principal"], ["fecha_constitucion","3.15 Fecha de Constitución"], ["notaria","3.16 Notaría/Correduría"],
    ["testimonio","3.17 No. de Testimonio"], ["registro_publico","3.18 Registro Público"], ["poder","3.19 Poder Representantes Legales"]
  ];
  var VARIABLES_CONTRATO_VENTA = [
    "empresa_nombre","empresa_rfc","empresa_escritura","empresa_direccion","representante",
    "cliente_nombre","contratante_nombre","contratante_rfc","contratante_domicilio","tipo_persona",
    "servicio","direccion_servicio","direccion_fiscal","contacto_nombre","contacto_correo","contacto_telefono","sitio_web",
    "importe_sin_iva","iva","importe_total","importe_total_letra","importe_sin_iva_letra",
    "num_guardias","productos","turnos","fecha_inicio","fecha_fin","vigencia","fecha_cierre",
    "dia","mes","mes_num","anio",
    "pf_nombre","pf_domicilio","pf_colonia","pf_alcaldia","pf_cp","pf_estado","pf_actividad","pf_rfc","pf_profesion","pf_email","pf_tel","pf_movil","pf_movil2",
    "pm_razon_social","pm_representante","pm_domicilio","pm_colonia","pm_alcaldia","pm_cp","pm_estado","pm_rfc","pm_email","pm_email2","pm_tel","pm_movil","pm_movil2","pm_actividad","pm_fecha_constitucion","pm_notaria","pm_testimonio","pm_registro_publico","pm_poder"
  ];

  /* Variables para el machote de Word. `emp` = datos de la empresa que contrata (ROANSA/SPG) */
  function variablesContrato(c, emp){
    emp = emp || {};
    var ct = c.contratante || {};
    var f = c.fecha_cierre || c.fecha_inicio || hoy();
    var p = parse(f) || parse(hoy());
    var v = {};
    VARIABLES_CONTRATO_VENTA.forEach(function(k){ v[k] = ""; });
    var prods = c.productos || [];
    v.empresa_nombre = emp.nombre || ""; v.empresa_rfc = emp.rfc || ""; v.empresa_escritura = emp.escritura || "";
    v.empresa_direccion = emp.direccion || ""; v.representante = emp.representante || "";
    v.cliente_nombre = c.cliente_nombre || "";
    v.tipo_persona = c.tipo_persona === "fisica" ? "Persona física" : "Persona moral";
    v.contratante_nombre = c.tipo_persona === "fisica" ? (ct.nombre || c.cliente_nombre || "") : (ct.razon_social || c.cliente_nombre || "");
    v.contratante_rfc = ct.rfc || "";
    v.contratante_domicilio = ct.domicilio || "";
    v.servicio = c.servicio_nombre || ""; v.direccion_servicio = c.direccion_servicio || "";
    v.direccion_fiscal = c.direccion_fiscal || "";
    v.contacto_nombre = c.contacto_nombre || ""; v.contacto_correo = c.contacto_correo || "";
    v.contacto_telefono = c.contacto_telefono || ""; v.sitio_web = c.sitio_web || "";
    v.importe_sin_iva = money(c.subtotal); v.iva = money(c.iva); v.importe_total = money(c.total);
    v.importe_total_letra = montoALetras(c.total); v.importe_sin_iva_letra = montoALetras(c.subtotal);
    v.num_guardias = String(c.num_guardias || totalGuardias(prods));
    v.productos = prods.map(function(x){
      var h = parseFloat(x.horas), g = (x.guardias || 0) + (parseInt(x.guardias,10) === 1 ? " elemento" : " elementos");
      return g + (h > 0 ? " de " + textoHoras(x) : " turno " + x.turno);
    }).join("; ");
    var turnos = []; prods.forEach(function(x){ var t = parseFloat(x.horas) > 0 ? textoHoras(x) : x.turno; if(t && turnos.indexOf(t) === -1) turnos.push(t); });
    v.turnos = turnos.join(", ");
    v.fecha_inicio = fmtFecha(c.fecha_inicio);
    v.fecha_fin = c.indeterminado ? "INDETERMINADO" : fmtFecha(c.fecha_fin);
    v.vigencia = c.indeterminado ? "indeterminada" : textoDuracion(c.dur_anios, c.dur_meses, c.dur_dias);
    v.fecha_cierre = fmtFecha(c.fecha_cierre);
    v.dia = String(p.d); v.mes = MESES[p.m - 1]; v.mes_num = pad(p.m); v.anio = String(p.y);
    CAMPOS_FISICA.forEach(function(k){ v["pf_" + k[0]] = (c.tipo_persona === "fisica" ? ct[k[0]] : "") || ""; });
    CAMPOS_MORAL.forEach(function(k){
      var campo = k[0] === "email" ? "email" : k[0];
      v["pm_" + k[0]] = (c.tipo_persona !== "fisica" ? ct[campo] : "") || "";
    });
    return v;
  }

  /* ---- Ubicación ---- */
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
  function geocodificar(direccion){
    var url = "https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=mx&q=" + encodeURIComponent(direccion);
    return fetch(url, { headers: { "Accept-Language": "es" } }).then(function(r){ return r.json(); }).then(function(a){
      return (a && a[0]) ? { lat: parseFloat(a[0].lat), lng: parseFloat(a[0].lon), nombre: a[0].display_name } : null;
    });
  }

function numeroALetras(n){
  n = Math.floor(n);
  if(n === 0) return "CERO";
  var UNIDADES = ["", "UNO", "DOS", "TRES", "CUATRO", "CINCO", "SEIS", "SIETE", "OCHO", "NUEVE"];
  var DIEZ_A_DIECINUEVE = ["DIEZ", "ONCE", "DOCE", "TRECE", "CATORCE", "QUINCE", "DIECISEIS", "DIECISIETE", "DIECIOCHO", "DIECINUEVE"];
  var DECENAS = ["", "", "VEINTE", "TREINTA", "CUARENTA", "CINCUENTA", "SESENTA", "SETENTA", "OCHENTA", "NOVENTA"];
  var VEINTES = ["VEINTE", "VEINTIUNO", "VEINTIDOS", "VEINTITRES", "VEINTICUATRO", "VEINTICINCO", "VEINTISEIS", "VEINTISIETE", "VEINTIOCHO", "VEINTINUEVE"];
  var CENTENAS = ["", "CIENTO", "DOSCIENTOS", "TRESCIENTOS", "CUATROCIENTOS", "QUINIENTOS", "SEISCIENTOS", "SETECIENTOS", "OCHOCIENTOS", "NOVECIENTOS"];
  function tresDigitos(num){
    num = num % 1000;
    var c = Math.floor(num / 100);
    var resto = num % 100;
    var out = "";
    if(num === 100){ return "CIEN"; }
    if(c > 0){ out += CENTENAS[c]; }
    if(resto > 0){
      if(out) out += " ";
      if(resto < 10){ out += UNIDADES[resto]; }
      else if(resto < 20){ out += DIEZ_A_DIECINUEVE[resto - 10]; }
      else if(resto < 30){ out += VEINTES[resto - 20]; }
      else{
        var d = Math.floor(resto / 10);
        var u = resto % 10;
        out += DECENAS[d];
        if(u > 0){ out += " Y " + UNIDADES[u]; }
      }
    }
    return out;
  }
  function seccion(num, divisor, singular, plural){
    var cientos = Math.floor(num / divisor);
    var resto = num % divisor;
    var out = "";
    if(cientos > 0){
      if(cientos === 1){ out = singular; }
      else{ out = tresDigitos(cientos) + " " + plural; }
    }
    return { texto: out, resto: resto };
  }
  var millones = seccion(n, 1000000, "UN MILLON", "MILLONES");
  var miles = seccion(millones.resto, 1000, "MIL", "MIL");
  var centenas = tresDigitos(miles.resto);
  var partes = [];
  if(millones.texto) partes.push(millones.texto);
  if(miles.texto) partes.push(miles.texto);
  if(centenas) partes.push(centenas);
  return partes.join(" ").replace(/\s+/g, " ").trim();
}
function montoALetras(monto){
  monto = parseFloat(monto) || 0;
  var entero = Math.floor(monto);
  var centavos = Math.round((monto - entero) * 100);
  if(centavos >= 100){ entero += 1; centavos -= 100; }
  var letras = numeroALetras(entero);
  if(/UNO$/.test(letras)){ letras = letras.replace(/UNO$/, "UN"); }
  var centavosStr = (centavos < 10 ? "0" : "") + centavos;
  return letras + " PESOS " + centavosStr + "/100 M.N.";
}

  root.VC = {
    IVA_TASA: IVA_TASA, SEMAFORO_AMARILLO: SEMAFORO_AMARILLO, SEMAFORO_VERDE: SEMAFORO_VERDE,
    TURNOS: TURNOS, ORIGENES: ORIGENES, MOTIVOS_NO_RENUEVA: MOTIVOS_NO_RENUEVA,
    CAMPOS_FISICA: CAMPOS_FISICA, CAMPOS_MORAL: CAMPOS_MORAL, VARIABLES_CONTRATO_VENTA: VARIABLES_CONTRATO_VENTA, MESES: MESES,
    calcularImporte: calcularImporte, totalGuardias: totalGuardias, textoHoras: textoHoras, productoValido: productoValido, descProducto: descProducto, precioPorGuardia: precioPorGuardia,
    semaforo: semaforo, semaforoColor: semaforoColor, semaforoTexto: semaforoTexto,
    hoy: hoy, sumarDias: sumarDias, calcularFin: calcularFin, diasEntre: diasEntre,
    fmtFecha: fmtFecha, fmtFechaCorta: fmtFechaCorta, money: money, textoDuracion: textoDuracion,
    renovacionesPendientes: renovacionesPendientes, variablesContrato: variablesContrato,
    montoALetras: montoALetras, numeroALetras: numeroALetras,
    parsearCoordenadas: parsearCoordenadas, geocodificar: geocodificar
  };
})(typeof window !== "undefined" ? window : globalThis);
