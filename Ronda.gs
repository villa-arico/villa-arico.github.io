// Ficha de casa v2 (pedido de Migmig, 2026-12-20, 23:28): resumen por
// cajones (Mensualidades, Recargos, Extraordinarias) + extracto con la
// frase de cada adeudo y el link al resumen de NDOMI que lo acredita.
// Sustituye a fichaCasa (misma firma y nombre; la respuesta crece).
//
// Modelo de atribución (validado contra la cartera verificada):
// · Cada mes se descompone: cuota estándar + extraordinaria conocida
//   (Agua $1,478 en ene-2026; Biométrico $391 en jun-2026) + recargo
//   (excedente igual al 5% de la cuota) + adicional (resto, genérico).
// · El pago del mes cubre primero los cargos de su propio mes, en
//   orden [cuota, extraordinaria, recargo, adicional]; el excedente
//   cubre pendientes anteriores, del más antiguo; si no hay
//   pendientes, queda como crédito para el mes siguiente.
// · Lo que no cuadra con la cadena (roturas documentadas de los
//   resúmenes de NDOMI) se reporta como residuo, sin inventar origen.

var _vigCache_ = null;
// Vigencia de la base de la cuota aplicable a un mes: la última
// cuyo MesDesde sea <= mes, de la pestaña BaseCuotaHist (la edita
// la administración; cada cambio lleva su «a partir de cuándo»
// para que quede el antecedente histórico). Sin filas: null.
function baseVigencia_(mes) {
  if (_vigCache_ === null) {
    _vigCache_ = [];
    try {
      leerHoja_('BaseCuotaHist').forEach(function (r) {
        var casas = Number(r['Casas']) || 0, sueldo = Number(r['SueldoConserjeria']) || 0;
        if (!r['MesDesde'] || casas < 1 || sueldo <= 0) return;
        var cons = Math.round(sueldo / casas * 100) / 100;
        var b = Number(r['Basura']) || 0, e = Number(r['Energia']) || 0, a = Number(r['Agua']) || 0, ri = Number(r['Riego']) || 0, co = Number(r['Contingencia']) || 0, ac = Number(r['AC']) || 0;
        var admin = Math.round((cons + b + e + a + ri + co) * 100) / 100;
        _vigCache_.push({ desde: String(r['MesDesde']), casas: casas, sueldo: sueldo, conserjeria: cons, basura: b, energia: e, agua: a, riego: ri, contingencia: co, ac: ac, admin: admin, total: Math.round((admin + ac) * 100) / 100 });
      });
      _vigCache_.sort(function (x, y) { return x.desde < y.desde ? -1 : 1; });
    } catch (e) { _vigCache_ = []; }
  }
  var mejor = null;
  for (var i = 0; i < _vigCache_.length; i++) { if (_vigCache_[i].desde <= mes) mejor = _vigCache_[i]; }
  return mejor;
}

function descomponerMes_(mes, cargo, proyMes) {
  var vig = mes >= '2026-12' ? baseVigencia_(mes) : null;
  var cuota = vig ? vig.total : cuotaEstandar_(mes);
  var montoAC = vig ? vig.ac : 500;
  var exc = Math.round((cargo - cuota) * 100) / 100;
  var comps = [];
  var resto = exc;
  if (cuota > montoAC) {
    // La cuota siempre se separa: $500 son de la Asociación de
    // Colonos (cuenta aparte; $500 por mes desde 2025, sin cambio)
    // y el resto es deuda interna de Villa Arico (administración).
    // En la autogestión: 845 + 500 = 1,345. La Asociación va
    // PRIMERO en el orden de aplicación: es la obligación externa;
    // un pago parcial cubre primero la AC y el faltante queda como
    // deuda interna. Los recargos son de Villa Arico.
    comps.push({ tipo: 'asociacion', monto: montoAC, detalle: '' });
    comps.push({ tipo: 'cuota', monto: Math.round((cuota - montoAC) * 100) / 100, detalle: '' });
  } else {
    comps.push({ tipo: 'cuota', monto: cuota, detalle: '' });
  }
  (proyMes || []).forEach(function (pr) {
    if (resto >= pr.monto - 0.004) { comps.push({ tipo: 'proyecto', monto: pr.monto, detalle: pr.nombre }); resto = Math.round((resto - pr.monto) * 100) / 100; }
  });
  if (resto >= 1478) { comps.push({ tipo: 'extraordinaria', monto: 1478, detalle: 'Agua' }); resto = Math.round((resto - 1478) * 100) / 100; }
  if (resto >= 391 && mes === '2026-06') { comps.push({ tipo: 'extraordinaria', monto: 391, detalle: 'Biométrico' }); resto = Math.round((resto - 391) * 100) / 100; }
  if (resto > 0 && Math.abs(resto - Math.round(0.05 * cuota * 100) / 100) < 0.011) { comps.push({ tipo: 'recargo', monto: resto, detalle: '' }); resto = 0; }
  if (resto > 0.004) comps.push({ tipo: 'adicional', monto: resto, detalle: '' });
  else if (resto < -0.004) comps.push({ tipo: 'ajuste', monto: resto, detalle: '' });
  return comps;
}

function fichaCasa(token, casa) {
  sesionTipo_(token, ['admin']);
  casa = String(casa || '').replace(/\D/g, '');
  var casas = leerHoja_('Casas');
  var nombre = '';
  for (var i = 0; i < casas.length; i++) if (String(casas[i]['Casa']) === casa) nombre = String(casas[i]['Habitantes'] || casas[i]['Nombre'] || '');

  var respaldo = {};
  var resp = leerHoja_('RespaldoNDOMI');
  for (var r = 0; r < resp.length; r++) respaldo[String(resp[r]['Mes'])] = String(resp[r]['Url'] || '');

  var proyPorMes = {};
  try {
    var titulosP = {};
    leerHoja_('Proyectos').forEach(function (p) { titulosP[String(p['Id'])] = String(p['Titulo'] || ''); });
    leerHoja_('CargosProyecto').forEach(function (r) {
      if (String(r['Casa']) === casa) {
        var mm = String(r['Mes']);
        if (!proyPorMes[mm]) proyPorMes[mm] = [];
        proyPorMes[mm].push({ nombre: titulosP[String(r['ProyectoId'])] || 'Proyecto', monto: Number(r['Monto']) || 0 });
      }
    });
  } catch (e) { proyPorMes = {}; }

  var filasH = leerHoja_('Historial');
  var meses = [];
  for (var h = 0; h < filasH.length; h++) {
    if (String(filasH[h]['Casa']) === casa) {
      meses.push({ mes: String(filasH[h]['Mes']), cargos: Number(filasH[h]['Cargos']) || 0, pagos: Number(filasH[h]['Pagos']) || 0, saldo: Number(filasH[h]['Saldo']) || 0 });
    }
  }
  meses.sort(function (a, b) { return a.mes < b.mes ? -1 : 1; });

  var pendientes = []; // {mes, tipo, monto, detalle} del más antiguo al más nuevo
  var credito = 0;
  var extracto = [];
  for (var m = 0; m < meses.length; m++) {
    var fila = meses[m];
    var comps = descomponerMes_(fila.mes, fila.cargos, proyPorMes[fila.mes] || []);
    var pago = Math.round((fila.pagos + credito) * 100) / 100;
    credito = 0;
    var restantes = [];
    for (var c = 0; c < comps.length; c++) {
      var comp = comps[c];
      if (pago >= comp.monto - 0.004) pago = Math.round((pago - comp.monto) * 100) / 100;
      else if (pago > 0) { restantes.push({ mes: fila.mes, tipo: comp.tipo, monto: Math.round((comp.monto - pago) * 100) / 100, detalle: comp.detalle, parcial: true }); pago = 0; }
      else restantes.push({ mes: fila.mes, tipo: comp.tipo, monto: comp.monto, detalle: comp.detalle, parcial: false });
    }
    var viejos = pendientes.length;
    pendientes = pendientes.concat(restantes);
    while (pago > 0.004 && pendientes.length > restantes.length) {
      var frente = pendientes[0];
      if (frente.monto <= pago + 0.004) { pago = Math.round((pago - frente.monto) * 100) / 100; pendientes.shift(); }
      else { frente.monto = Math.round((frente.monto - pago) * 100) / 100; frente.parcial = true; pago = 0; }
    }
    credito = pago;
    extracto.push({ mes: fila.mes, cargos: fila.cargos, pagos: fila.pagos, saldo: fila.saldo, respaldo: respaldo[fila.mes] || '', reconstruido: false });
  }

  var sumaPend = 0;
  for (var p = 0; p < pendientes.length; p++) sumaPend += pendientes[p].monto;
  sumaPend = Math.round((sumaPend - credito) * 100) / 100;
  var saldoFinal = meses.length ? meses[meses.length - 1].saldo : 0;
  var residuo = Math.round((saldoFinal - sumaPend) * 100) / 100;

  var cajones = { mensualidades: [], recargos: [], extraordinarias: [], adicionales: [], ajustes: [], asociacion: [] };
  for (var q = 0; q < pendientes.length; q++) {
    var pd = pendientes[q];
    var linea = { mes: pd.mes, monto: pd.monto, detalle: pd.detalle, parcial: !!pd.parcial, respaldo: respaldo[pd.mes] || '', tipo: pd.tipo };
    if (pd.tipo === 'cuota') cajones.mensualidades.push(linea);
    else if (pd.tipo === 'recargo') cajones.recargos.push(linea);
    else if (pd.tipo === 'asociacion') cajones.asociacion.push(linea);
    else if (pd.tipo === 'extraordinaria' || pd.tipo === 'proyecto') cajones.extraordinarias.push(linea);
    else if (pd.tipo === 'adicional') cajones.adicionales.push(linea);
    else cajones.ajustes.push(linea);
  }

  // Cruce con la entrega de NDOMI (pestaña Extraordinarios)
  var entrega = null;
  var ext = leerHoja_('Extraordinarios');
  for (var e = 0; e < ext.length; e++) {
    if (String(ext[e]['Casa']) === casa && String(ext[e]['Estado']) !== 'Pagado') {
      entrega = { monto: Number(ext[e]['Monto']) || 0, concepto: String(ext[e]['Concepto'] || '') };
    }
  }

  var tramos_ = TRAMOS_RECONSTRUIDOS_[casa] || [];
  for (var t = 0; t < extracto.length; t++) {
    for (var u = 0; u < tramos_.length; u++) {
      if (extracto[t].mes >= tramos_[u][0] && extracto[t].mes <= tramos_[u][1]) extracto[t].reconstruido = true;
    }
  }

  return {
    casa: casa, nombre: nombre,
    adeudoTotal: Math.max(0, saldoFinal),
    saldoFinal: saldoFinal,
    cajones: cajones,
    residuo: residuo,
    entrega: entrega,
    discrepanciaEntrega: !!(entrega && Math.abs(entrega.monto - Math.max(0, saldoFinal)) > 0.01),
    extracto: extracto.reverse(),
    mesesConSaldo: pendientes.length ? pendientes[0].mes : ''
  };
}

function baseCuota(token, mes) {
  sesionTipo_(token, ['casa', 'admin', 'caseta']);
  mes = String(mes || '');
  var vig = mes ? baseVigencia_(mes) : baseVigencia_('9999-99');
  if (!vig) vig = { desde: '2026-12', casas: 20, sueldo: 10000, conserjeria: 500, basura: 100, energia: 77, agua: 7, riego: 100, contingencia: 61, ac: 500, admin: 845, total: 1345 };
  var hist = (_vigCache_ || []).map(function (v) { return { desde: v.desde, casas: v.casas, sueldo: v.sueldo, total: v.total }; });
  return { n: vig.casas, sueldo: vig.sueldo, conserjeria: vig.conserjeria, basura: vig.basura, energia: vig.energia, agua: vig.agua, riego: vig.riego, contingencia: vig.contingencia, ac: vig.ac, admin: vig.admin, total: vig.total, desde: vig.desde, historial: hist };
}

function guardarBaseCuota(token, datosJson) {
  sesionTipo_(token, ['admin']);
  var d;
  try { d = JSON.parse(String(datosJson || '{}')); } catch (e) { return { ok: false, error: 'Datos no válidos.' }; }
  var desde = String(d.desde || '');
  if (!/^\d{4}-\d{2}$/.test(desde)) return { ok: false, error: 'Indica a partir de qué mes aplica el cambio (AAAA-MM).' };
  var n = Math.round(Number(d.n) || 0), sueldo = Number(d.sueldo) || 0;
  var basura = Number(d.basura), energia = Number(d.energia), agua = Number(d.agua), riego = Number(d.riego), contingencia = Number(d.contingencia), ac = Number(d.ac);
  if (n < 1 || n > 22) return { ok: false, error: 'El número de casas debe estar entre 1 y 22.' };
  if (sueldo <= 0) return { ok: false, error: 'El sueldo de conserjería debe ser mayor a cero.' };
  if ([basura, energia, agua, riego, contingencia, ac].some(function (v) { return !isFinite(v) || v < 0; })) return { ok: false, error: 'Las cuotas por casa no pueden ser negativas.' };
  var sh = hoja_('BaseCuotaHist');
  var vals = sh.getDataRange().getValues();
  var fila = -1;
  for (var i = 1; i < vals.length; i++) { if (String(vals[i][0]) === desde) { fila = i + 1; break; } }
  var hoy = Utilities.formatDate(new Date(), 'GMT', 'yyyy-MM-dd');
  var reg = [desde, n, sueldo, basura, energia, agua, riego, contingencia, ac, hoy];
  if (fila > 0) sh.getRange(fila, 1, 1, reg.length).setValues([reg]);
  else sh.appendRow(reg);
  _vigCache_ = null;
  var mejor = baseVigencia_('9999-99');
  if (mejor) {
    escribirConfig_('CasasBase', String(mejor.casas));
    escribirConfig_('SueldoConserjeria', String(mejor.sueldo));
    escribirConfig_('CuotaBasura', String(mejor.basura));
    escribirConfig_('CuotaEnergia', String(mejor.energia));
    escribirConfig_('CuotaAgua', String(mejor.agua));
    escribirConfig_('CuotaRiego', String(mejor.riego));
    escribirConfig_('CuotaContingencia', String(mejor.contingencia));
    escribirConfig_('CuotaAC', String(mejor.ac));
  }
  return { ok: true };
}

function saldosRubros(token) {
  sesionTipo_(token, ['admin']);
  function R2(x) { return Math.round(x * 100) / 100; }
  var fondos = {
    conserjeria: { nombre: 'Conserjería, jardinería e intendencia', aportado: 0, egresos: 0 },
    basura: { nombre: 'Recolección de basura', aportado: 0, egresos: 0 },
    energia: { nombre: 'Fondo de luz (energía eléctrica)', aportado: 0, egresos: 0 },
    agua: { nombre: 'Fondo de agua', aportado: 0, egresos: 0 },
    riego: { nombre: 'Fondo de riego (pipas)', aportado: 0, egresos: 0 },
    contingencia: { nombre: 'Fondo de contingencia', aportado: 0, egresos: 0 }
  };
  var ac = { aportado: 0, egresos: 0 };
  var recargos = 0;
  var proyAport = {}, proyGasto = {}, estadosP = {};
  var titulosP = {};
  leerHoja_('Proyectos').forEach(function (p) { titulosP[String(p['Id'])] = String(p['Titulo'] || ''); estadosP[String(p['Titulo'] || '')] = String(p['Estado'] || ''); });
  var cargosPorCasa = {};
  try {
    leerHoja_('CargosProyecto').forEach(function (r) {
      var cc = String(r['Casa']), mm = String(r['Mes']);
      if (!cargosPorCasa[cc]) cargosPorCasa[cc] = {};
      if (!cargosPorCasa[cc][mm]) cargosPorCasa[cc][mm] = [];
      cargosPorCasa[cc][mm].push({ nombre: titulosP[String(r['ProyectoId'])] || 'Proyecto', monto: Number(r['Monto']) || 0 });
    });
  } catch (e) { cargosPorCasa = {}; }

  function registrar_(mesOrigen, tipo, detalle, monto) {
    if (mesOrigen < '2026-12' || monto <= 0) return;
    if (tipo === 'asociacion') ac.aportado = R2(ac.aportado + monto);
    else if (tipo === 'recargo') recargos = R2(recargos + monto);
    else if (tipo === 'proyecto') proyAport[detalle] = R2((proyAport[detalle] || 0) + monto);
    else if (tipo === 'cuota') {
      var vig = baseVigencia_(mesOrigen) || { conserjeria: 500, basura: 100, energia: 77, agua: 7, riego: 100, contingencia: 61, admin: 845 };
      if (vig.admin > 0) {
        fondos.conserjeria.aportado = R2(fondos.conserjeria.aportado + monto * vig.conserjeria / vig.admin);
        fondos.basura.aportado = R2(fondos.basura.aportado + monto * vig.basura / vig.admin);
        fondos.energia.aportado = R2(fondos.energia.aportado + monto * vig.energia / vig.admin);
        fondos.agua.aportado = R2(fondos.agua.aportado + monto * vig.agua / vig.admin);
        fondos.riego.aportado = R2(fondos.riego.aportado + monto * vig.riego / vig.admin);
        fondos.contingencia.aportado = R2(fondos.contingencia.aportado + monto * vig.contingencia / vig.admin);
      }
    }
  }

  var hist = leerHoja_('Historial');
  var porCasa = {};
  hist.forEach(function (r) {
    var cc = String(r['Casa']);
    if (!porCasa[cc]) porCasa[cc] = [];
    porCasa[cc].push({ mes: String(r['Mes']), cargos: Number(r['Cargos']) || 0, pagos: Number(r['Pagos']) || 0 });
  });
  Object.keys(porCasa).forEach(function (casa) {
    var filas = porCasa[casa].sort(function (x, y) { return x.mes < y.mes ? -1 : 1; });
    var pendientes = [], credito = 0;
    filas.forEach(function (f) {
      var comps = descomponerMes_(f.mes, f.cargos, (cargosPorCasa[casa] || {})[f.mes] || []);
      var pago = R2(f.pagos + credito); credito = 0;
      var restantes = [];
      comps.forEach(function (comp) {
        if (pago >= comp.monto - 0.004) { registrar_(f.mes, comp.tipo, comp.detalle, comp.monto); pago = R2(pago - comp.monto); }
        else if (pago > 0) { registrar_(f.mes, comp.tipo, comp.detalle, pago); restantes.push({ mes: f.mes, tipo: comp.tipo, monto: R2(comp.monto - pago), detalle: comp.detalle }); pago = 0; }
        else restantes.push({ mes: f.mes, tipo: comp.tipo, monto: comp.monto, detalle: comp.detalle });
      });
      pendientes = pendientes.concat(restantes);
      while (pago > 0.004 && pendientes.length > restantes.length) {
        var fr = pendientes[0];
        if (fr.monto <= pago + 0.004) { registrar_(fr.mes, fr.tipo, fr.detalle, fr.monto); pago = R2(pago - fr.monto); pendientes.shift(); }
        else { registrar_(fr.mes, fr.tipo, fr.detalle, pago); fr.monto = R2(fr.monto - pago); pago = 0; }
      }
      credito = pago;
    });
  });

  function fechaStr_(f) { if (f instanceof Date) return Utilities.formatDate(f, 'GMT', 'yyyy-MM-dd'); return String(f || '').slice(0, 10); }
  leerHoja_('Nomina').forEach(function (r) {
    if (fechaStr_(r['Fecha']) < '2026-12-01') return;
    var m = Number(r['Monto']) || 0;
    if (/bono/i.test(String(r['Concepto'] || ''))) proyGasto['Bono de bienvenida de José Manuel'] = R2((proyGasto['Bono de bienvenida de José Manuel'] || 0) + m);
    else fondos.conserjeria.egresos = R2(fondos.conserjeria.egresos + m);
  });
  var mapaTicket = { 'Luz': 'energia', 'Energía eléctrica': 'energia', 'Agua': 'agua', 'Riego': 'riego', 'Basura': 'basura', 'Conserjería': 'conserjeria' };
  leerHoja_('Tickets').forEach(function (r) {
    if (String(r['Mes']) < '2026-12') return;
    var clave = mapaTicket[String(r['Categoría'] || '')] || 'contingencia';
    fondos[clave].egresos = R2(fondos[clave].egresos + (Number(r['Monto']) || 0));
  });
  leerHoja_('Partidas').forEach(function (r) {
    if (String(r['Mes']) < '2026-12') return;
    if (/asociaci/i.test(String(r['Concepto'] || ''))) ac.egresos = R2(ac.egresos + (Number(r['Monto']) || 0));
  });

  var lista = Object.keys(fondos).map(function (k) { var f = fondos[k]; return { clave: k, nombre: f.nombre, aportado: R2(f.aportado), egresos: R2(f.egresos), saldo: R2(f.aportado - f.egresos) }; });
  var nombresP = {};
  Object.keys(proyAport).forEach(function (n) { nombresP[n] = 1; });
  Object.keys(proyGasto).forEach(function (n) { nombresP[n] = 1; });
  var proyectos = Object.keys(nombresP).map(function (n) { var ap = proyAport[n] || 0, eg = proyGasto[n] || 0; return { nombre: n, estado: estadosP[n] || '', aportado: R2(ap), egresos: R2(eg), saldo: R2(ap - eg) }; });
  var total = 21798.14 + recargos + R2(ac.aportado - ac.egresos);
  lista.forEach(function (f) { total += f.saldo; });
  proyectos.forEach(function (p) { total += p.saldo; });
  return { fondos: lista, ac: { aportado: R2(ac.aportado), egresos: R2(ac.egresos), saldo: R2(ac.aportado - ac.egresos) }, proyectos: proyectos, recargosCobrados: R2(recargos), saldoInicial: 21798.14, total: R2(total) };
}

function crearProyectoPlus(token, datosJson) {
  sesionTipo_(token, ['admin']);
  var d;
  try { d = JSON.parse(String(datosJson || '{}')); } catch (e) { return { ok: false, error: 'Datos no válidos.' }; }
  var r = crearProyecto(token, String(d.titulo || ''), String(d.descripcion || ''), d.minimo, String(d.mantenimiento || 'no'), String(d.extraordinario || 'no'));
  var id = r && r.id ? Number(r.id) : 0;
  if (!id) return { ok: false, error: 'No se pudo crear el proyecto.' };
  var periodicidad = Math.round(Number(d.periodicidad) || 0);
  var cobertura = String(d.cobertura || '');
  var costo = Number(d.costo) || 0;
  if (String(d.mantenimiento) === 'si' && periodicidad > 0) {
    var hoy = new Date();
    var prox = new Date(hoy.getFullYear(), hoy.getMonth() + periodicidad, hoy.getDate());
    var proxStr = Utilities.formatDate(prox, 'America/Mexico_City', 'yyyy-MM-dd');
    var sh = hoja_('Proyectos');
    var vals = sh.getDataRange().getValues();
    for (var i = 1; i < vals.length; i++) {
      if (Number(vals[i][0]) === id) { sh.getRange(i + 1, 11, 1, 4).setValues([[periodicidad, cobertura, costo, proxStr]]); break; }
    }
    var cal = hoja_('Calendario');
    var f = new Date(prox.getTime());
    var limite = new Date(hoy.getFullYear(), hoy.getMonth() + 24, hoy.getDate());
    while (f <= limite) {
      cal.appendRow([Utilities.formatDate(f, 'America/Mexico_City', 'yyyy-MM-dd'), 'Mantenimiento: ' + String(d.titulo || ''), cobertura === 'mensualidad' ? 'Mantenimiento programado; se cubre con el fondo mensual del proyecto.' : 'Mantenimiento programado; se cubrirá con cuota extraordinaria o dándolo de alta como proyecto.']);
      f = new Date(f.getFullYear(), f.getMonth() + periodicidad, f.getDate());
    }
    if (cobertura === 'mensualidad' && costo > 0) {
      var vig = baseVigencia_(Utilities.formatDate(hoy, 'GMT', 'yyyy-MM')) || { casas: 20 };
      var mensual = Math.round(costo / periodicidad / (vig.casas || 20) * 100) / 100;
      var shC = hoja_('CargosProyecto');
      var filasN = [];
      for (var m = 1; m <= periodicidad; m++) {
        var fm = new Date(hoy.getFullYear(), hoy.getMonth() + m, 1);
        var mesStr = Utilities.formatDate(fm, 'GMT', 'yyyy-MM');
        leerHoja_('Casas').forEach(function (c) { filasN.push([id, String(c['Casa']), mesStr, mensual, 'no']); });
      }
      if (filasN.length) shC.getRange(shC.getLastRow() + 1, 1, filasN.length, 5).setValues(filasN);
    }
  }
  return { ok: true, id: id };
}

function adeudoAlMes(token, mes) {
  sesionTipo_(token, ['admin']);
  var suma = 0;
  leerHoja_('Historial').forEach(function (r) {
    if (String(r['Mes']) === String(mes)) { var s = Number(r['Saldo']) || 0; if (s > 0) suma += s; }
  });
  return { adeudo: Math.round(suma * 100) / 100 };
}
