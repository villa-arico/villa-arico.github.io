function componentesMes(token, mes) {
  var s = sesionTipo_(token, ['casa', 'admin']);
  var casa = s.tipo === 'casa' ? String(s.casa || '') : '';
  if (!casa) return [];
  mes = String(mes || '');
  var titulos = {};
  leerHoja_('Proyectos').forEach(function (p) { titulos[String(p['Id'])] = String(p['Titulo'] || ''); });
  var proyPorMes = {};
  var hayProy = false;
  try {
    leerHoja_('CargosProyecto').forEach(function (r) {
      if (String(r['Casa']) !== casa) return;
      var mm = String(r['Mes']);
      if (!proyPorMes[mm]) proyPorMes[mm] = [];
      proyPorMes[mm].push({ nombre: titulos[String(r['ProyectoId'])] || 'Proyecto', monto: Number(r['Monto']) || 0 });
      if (mm === mes) hayProy = true;
    });
  } catch (e) { proyPorMes = {}; }
  var cargoReal = cuotaEstandar_(mes);
  leerHoja_('Historial').forEach(function (f) { if (String(f['Casa']) === casa && String(f['Mes']) === mes) cargoReal = Number(f['Cargos']) || 0; });
  var comps = descomponerMes_(mes, cargoReal, proyPorMes[mes] || []);
  var tieneAdmin = comps.some(function (c) { return c.tipo === 'asociacion'; });
  if (!hayProy && !tieneAdmin) return [];
  var pendSet = {};
  try {
    var meses = [];
    leerHoja_('Historial').forEach(function (f) {
      if (String(f['Casa']) === casa) meses.push({ mes: String(f['Mes']), cargos: Number(f['Cargos']) || 0, pagos: Number(f['Pagos']) || 0 });
    });
    meses.sort(function (a, b) { return a.mes < b.mes ? -1 : 1; });
    var pendientes = [];
    var credito = 0;
    meses.forEach(function (fila) {
      var cs = descomponerMes_(fila.mes, fila.cargos, proyPorMes[fila.mes] || []);
      var pago = Math.round((fila.pagos + credito) * 100) / 100;
      credito = 0;
      var restantes = [];
      cs.forEach(function (comp) {
        if (pago >= comp.monto - 0.004) pago = Math.round((pago - comp.monto) * 100) / 100;
        else if (pago > 0) { restantes.push({ mes: fila.mes, tipo: comp.tipo, monto: Math.round((comp.monto - pago) * 100) / 100, detalle: comp.detalle || '' }); pago = 0; }
        else restantes.push({ mes: fila.mes, tipo: comp.tipo, monto: comp.monto, detalle: comp.detalle || '' });
      });
      pendientes = pendientes.concat(restantes);
      while (pago > 0.004 && pendientes.length > restantes.length) {
        var frente = pendientes[0];
        if (frente.monto <= pago + 0.004) { pago = Math.round((pago - frente.monto) * 100) / 100; pendientes.shift(); }
        else { frente.monto = Math.round((frente.monto - pago) * 100) / 100; pago = 0; }
      }
      credito = pago;
    });
    pendientes.forEach(function (p) { pendSet[p.mes + '|' + p.tipo + '|' + (p.detalle || '')] = true; });
  } catch (e) { pendSet = {}; }
  return comps.map(function (c) {
    return { tipo: c.tipo, nombre: c.tipo === 'proyecto' ? c.detalle : (c.tipo === 'asociacion' ? 'Asociación de Colonos' : (c.tipo === 'cuota' ? 'Cuota de administración' : c.detalle)), monto: c.monto, cubierto: !pendSet[mes + '|' + c.tipo + '|' + (c.tipo === 'proyecto' ? c.detalle : '')] };
  });
}

function aplicacionPago(token, mes) {
  var s = sesionTipo_(token, ['casa', 'admin']);
  var casa = s.tipo === 'casa' ? String(s.casa || '') : '';
  if (!casa) return { pago: 0 };
  mes = String(mes || '');
  var titulos = {};
  leerHoja_('Proyectos').forEach(function (p) { titulos[String(p['Id'])] = String(p['Titulo'] || ''); });
  var proyPorMes = {};
  try {
    leerHoja_('CargosProyecto').forEach(function (r) {
      if (String(r['Casa']) !== casa) return;
      var mm = String(r['Mes']);
      if (!proyPorMes[mm]) proyPorMes[mm] = [];
      proyPorMes[mm].push({ nombre: titulos[String(r['ProyectoId'])] || 'Proyecto', monto: Number(r['Monto']) || 0 });
    });
  } catch (e) { proyPorMes = {}; }
  var meses = [];
  leerHoja_('Historial').forEach(function (f) {
    if (String(f['Casa']) === casa) meses.push({ mes: String(f['Mes']), cargos: Number(f['Cargos']) || 0, pagos: Number(f['Pagos']) || 0, saldo: Number(f['Saldo']) || 0 });
  });
  meses.sort(function (a, b) { return a.mes < b.mes ? -1 : 1; });
  var pendientes = [];
  var credito = 0;
  var resultado = { pago: 0 };
  for (var i = 0; i < meses.length; i++) {
    var fila = meses[i];
    var comps = descomponerMes_(fila.mes, fila.cargos, proyPorMes[fila.mes] || []);
    var esObjetivo = fila.mes === mes;
    var pagoMes = fila.pagos;
    var ola = Math.round((fila.pagos + credito) * 100) / 100;
    credito = 0;
    var aplicaciones = [];
    function aplicar_(comp, origenMes) {
      if (ola >= comp.monto - 0.004) { aplicaciones.push({ tipo: comp.tipo, detalle: comp.detalle || '', origen: origenMes, monto: comp.monto, completo: true }); ola = Math.round((ola - comp.monto) * 100) / 100; return null; }
      if (ola > 0) { aplicaciones.push({ tipo: comp.tipo, detalle: comp.detalle || '', origen: origenMes, monto: ola, completo: false, queda: Math.round((comp.monto - ola) * 100) / 100 }); var r = { mes: origenMes, tipo: comp.tipo, monto: Math.round((comp.monto - ola) * 100) / 100, detalle: comp.detalle || '' }; ola = 0; return r; }
      return { mes: origenMes, tipo: comp.tipo, monto: comp.monto, detalle: comp.detalle || '' };
    }
    var restantes = [];
    comps.forEach(function (comp) { var r = aplicar_(comp, fila.mes); if (r) restantes.push(r); });
    var viejos = pendientes.slice();
    pendientes = pendientes.concat(restantes);
    var nNuevos = restantes.length;
    var idx = 0;
    while (ola > 0.004 && idx < pendientes.length - nNuevos) {
      var frente = pendientes[idx];
      var r2 = aplicar_(frente, frente.mes);
      if (r2) { pendientes[idx] = r2; idx++; } else { pendientes.splice(idx, 1); }
    }
    credito = ola;
    if (esObjetivo) {
      var res = { pago: pagoMes, aplicoADeudaVieja: false, mensLiquidadas: 0, mensEnJuego: 0, recargosLiquidados: 0, acAplicado: 0, proyAplicados: [], cuotaParcial: null, extraAplicado: 0, adicionalAplicado: 0, quedaMensualidades: 0, quedaRecargos: 0, quedaAsociacion: 0, vencidoAsociacion: 0, acDelMes: 0, quedaProyectos: [], vencidoAdmin: 0, pagoEsperadoAdmin: 0, saldoDespues: fila.saldo };
      res.mensEnJuego = viejos.filter(function (p) { return p.tipo === 'cuota'; }).length + comps.filter(function (c) { return c.tipo === 'cuota'; }).length;
      aplicaciones.forEach(function (ap) {
        if (ap.origen !== mes) res.aplicoADeudaVieja = true;
        if (ap.tipo === 'cuota' && ap.completo) res.mensLiquidadas++;
        else if (ap.tipo === 'cuota' && !ap.completo) res.cuotaParcial = { mes: ap.origen, aplicado: ap.monto, queda: ap.queda };
        else if (ap.tipo === 'recargo') res.recargosLiquidados = Math.round((res.recargosLiquidados + ap.monto) * 100) / 100;
        else if (ap.tipo === 'asociacion') res.acAplicado = Math.round((res.acAplicado + ap.monto) * 100) / 100;
        else if (ap.tipo === 'proyecto') res.proyAplicados.push({ nombre: ap.detalle, monto: ap.monto, completo: ap.completo, queda: ap.queda || 0 });
        else if (ap.tipo === 'extraordinaria') res.extraAplicado = Math.round((res.extraAplicado + ap.monto) * 100) / 100;
        else if (ap.tipo === 'adicional') res.adicionalAplicado = Math.round((res.adicionalAplicado + ap.monto) * 100) / 100;
      });
      var qp = {};
      var sumaPend = 0, adminPend = 0, cuotaDelMes = 0, otrosDelMes = 0;
      pendientes.forEach(function (p) {
        sumaPend = Math.round((sumaPend + p.monto) * 100) / 100;
        if (p.tipo === 'asociacion') {
          res.quedaAsociacion = Math.round((res.quedaAsociacion + p.monto) * 100) / 100;
          if (p.mes < mes) res.vencidoAsociacion = Math.round((res.vencidoAsociacion + p.monto) * 100) / 100;
          else res.acDelMes = Math.round((res.acDelMes + p.monto) * 100) / 100;
        } else {
          adminPend = Math.round((adminPend + p.monto) * 100) / 100;
          if (p.mes === mes) { if (p.tipo === 'cuota') cuotaDelMes = Math.round((cuotaDelMes + p.monto) * 100) / 100; else otrosDelMes = Math.round((otrosDelMes + p.monto) * 100) / 100; }
        }
        if (p.tipo === 'cuota') res.quedaMensualidades = Math.round((res.quedaMensualidades + p.monto) * 100) / 100;
        else if (p.tipo === 'recargo') res.quedaRecargos = Math.round((res.quedaRecargos + p.monto) * 100) / 100;
        else if (p.tipo === 'proyecto') { qp[p.detalle] = Math.round(((qp[p.detalle] || 0) + p.monto) * 100) / 100; }
      });
      Object.keys(qp).forEach(function (k) { res.quedaProyectos.push({ nombre: k, monto: qp[k] }); });
      var residuo = Math.round((fila.saldo - sumaPend) * 100) / 100;
      res.vencidoAdmin = Math.round((adminPend - cuotaDelMes - otrosDelMes + residuo) * 100) / 100;
      res.pagoEsperadoAdmin = Math.round((res.vencidoAdmin + cuotaDelMes + otrosDelMes) * 100) / 100;
      resultado = res;
    }
  }
  return resultado;
}
