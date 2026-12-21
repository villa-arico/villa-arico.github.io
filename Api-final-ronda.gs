// ============================================================
// Api.gs — Apprico · Capa API para el front en GitHub Pages
// ------------------------------------------------------------
// Este archivo agrega a la app una puerta JSON pensada para que
// la pantalla viva fuera de Google (villa-arico.github.io):
//
//   · doGet con ?api=1  → despacha la función pedida y responde
//     en formato JSONP (script tag), sin pasar por el marco de
//     Google. Parámetros: fn, args (JSON), cb (nombre del callback).
//   · doPost con api=1  → misma despacho, pero para llamadas con
//     foto (base64 demasiado grande para una URL). Responde una
//     página mínima que entrega el resultado a la ventana padre
//     con postMessage hacia https://villa-arico.github.io.
//
// Sin ?api=1, doGet sirve el portal de siempre (doGetPortal_,
// que es el doGet original de Code.gs renombrado).
//
// La seguridad no cambia: cada función del servidor sigue
// validando el token de sesión como hoy. Aquí solo se despacha
// la lista blanca de funciones que el cliente ya usa.
// ============================================================

var API_ORIGEN_FRONT_ = 'https://villa-arico.github.io';

// Lista blanca: solo NOMBRES (texto). La función se resuelve en
// tiempo de llamada, nunca al cargar el archivo — así un nombre
// mal escrito en esta lista jamás tumba la app entera (lección
// del banco de pruebas, 2026-12-18: un mapa con referencias
// directas reventaba con ReferenceError y TODO devolvía Error).
var API_PERMITIDAS_ = {
  'login': true,
  'registrarApertura': true,
  'datosPublicos': true,
  'datosCasa': true,
  'datosCaseta': true,
  'datosAdmin': true,
  'enviarBuzon': true,
  'responderBuzon': true,
  'registrarPaquete': true,
  'enviarMensajeCaseta': true,
  'confirmarRecepcionPaquete': true,
  'recibirPaqueteVecino': true,
  'subirTicket': true,
  'datosNomina': true,
  'registrarNomina': true,
  'datosTickets': true, 'pagosMes': true, 'fichaCasa': true, 'componentesMes': true, 'aplicacionPago': true, 'baseCuota': true, 'guardarBaseCuota': true, 'saldosRubros': true, 'crearProyectoPlus': true, 'adeudoAlMes': true, 'datosServicios': true, 'datosResponsivas': true, 'subirResponsiva': true, 'subirReciboNomina': true,
  'reportarCerco': true,
  'registrarMascota': true,
  'eliminarMascota': true,
  'reportarObjeto': true,
  'publicarPerdida': true,
  'marcarEntregado': true,
  'marcarPerdidaEncontrada': true,
  'solicitarPalapa': true,
  'confirmarPalapa': true,
  'crearProyecto': true,
  'cargarCotizacion': true,
  'abrirVotacion': true,
  'abrirVotacionProveedor': true,
  'cerrarProyecto': true,
  'votarAprobacion': true,
  'votarProveedor': true,
  'datosProveedores': true,
  'registrarProveedor': true,
  'calificarProveedor': true,
  'datosPetSocialPublico': true,
  'datosPetSocial': true,
  'likeMascota': true,
  'comentarMascota': true,
  'solicitarAmistadMascota': true,
  'responderAmistadMascota': true,
  'reaccionarMascota': true,
  'terminarProyecto': true,
  'bloquearPalapaMantenimiento': true,
  'desbloquearPalapaMantenimiento': true,
  'crearExtraordinario': true,
  'marcarExtraordinario': true,
  'actualizarEstado': true,
  'registrarFactura': true,
  'obtenerReglamentoTexto': true,
  'registrarHallazgo': true,
  'datosHallazgos': true,
  'cambiarEstadoHallazgo': true,
  'datosInventario': true,
  'actualizarInventario': true,
  'enviarComentarioCaseta': true,
  'datosComentariosCaseta': true
};

function apiDespachar_(fn, argsJson) {
  if (!API_PERMITIDAS_[fn]) return { ok: false, error: 'Función no disponible en la API: ' + fn };
  var g = (typeof globalThis !== 'undefined') ? globalThis : (function () { return this; })();
  var f = g ? g[fn] : null;
  if (typeof f !== 'function') return { ok: false, error: 'Función no definida en el servidor: ' + fn };
  var args = [];
  try { args = JSON.parse(argsJson || '[]'); } catch (e) { return { ok: false, error: 'Argumentos inválidos' }; }
  if (!Array.isArray(args)) args = [args];
  try {
    var r = f.apply(null, args);
    return { ok: true, data: (r === undefined ? null : r) };
  } catch (e2) {
    return { ok: false, error: String(e2 && e2.message ? e2.message : e2) };
  }
}

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.api === '1') {
    var cb = String(p.cb || '');
    if (!/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(cb)) cb = 'callback';
    var resp = apiDespachar_(String(p.fn || ''), p.args);
    return ContentService
      .createTextOutput(cb + '(' + JSON.stringify(resp) + ')')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return doGetPortal_(e);
}

function doPost(e) {
  var p = (e && e.parameter) || {};
  var resp = (p.api === '1')
    ? apiDespachar_(String(p.fn || ''), p.args)
    : { ok: false, error: 'POST no reconocido' };
  var html = '<!DOCTYPE html><html><body><script>'
    + 'try { parent.postMessage(' + JSON.stringify(JSON.stringify(resp))
    + ', ' + JSON.stringify(API_ORIGEN_FRONT_) + '); } catch (err) {}'
    + '</' + 'script></body></html>';
  return HtmlService.createHtmlOutput(html);
}

// ------------------------------------------------------------
// «Recibí paquete de mi vecino» (idea de Migmig, 2026-12-18):
// fuera del horario de José Manuel un vecino puede recibir el
// paquete de otro y avisarlo aquí. Nace una fila en Paquetes a
// nombre de la casa DESTINO, con RegistradoPor = la casa que lo
// recibió; la casa destino lo cierra con «Ya lo recibí»
// (confirmarRecepcionPaquete), igual que un paquete de caseta.
// Texto idéntico al guardado en los proyectos (2026-12-18).
// ------------------------------------------------------------
function recibirPaqueteVecino(token, casaDestino, detalle, disposicion) {
  var s = sesionTipo_(token, ['casa']);
  var origen = String(s.casa);
  casaDestino = String(casaDestino || '').replace(/\D/g, '');
  detalle = String(detalle || '').trim();
  if (!/^\d{4}$/.test(casaDestino) || casaDestino === origen) throw new Error('Elige la casa de tu vecino');
  if (!detalle) throw new Error('Describe el paquete');
  disposicion = (disposicion === 'Lo dejo en caseta') ? 'Lo dejo en caseta' : 'Puede pasar por él';
  var hoja = hoja_('Paquetes');
  var datos = hoja.getDataRange().getValues();
  var hoy = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  for (var i = 1; i < datos.length; i++) {
    var f = datos[i][0];
    var fTxt = (f instanceof Date) ? Utilities.formatDate(f, Session.getScriptTimeZone(), 'yyyy-MM-dd') : String(f).slice(0, 10);
    if (String(datos[i][1]) === casaDestino && String(datos[i][3]).trim().toLowerCase() === detalle.toLowerCase() && fTxt === hoy) {
      throw new Error('Ese aviso ya quedó registrado');
    }
  }
  var estado = 'Lo tiene la casa ' + origen + (disposicion === 'Lo dejo en caseta' ? ' · se dejará en caseta' : ' · puede pasar por él');
  hoja.appendRow([ahora_(), casaDestino, estado, detalle, 'Casa ' + origen, '', '']);
  return { mensaje: 'Aviso registrado para la casa ' + casaDestino };
}

// ------------------------------------------------------------
// Proveedores de la privada (idea de Migmig, 2026-12-19):
// Administración da de alta proveedores (INTEC fue el primero:
// es proveedor, no contacto de emergencias). Cada casa los
// consulta desde su vista y los califica con estrellitas
// (1 a 5; una calificación por casa y proveedor, editable).
// Pestañas en el libro: Proveedores y Calificaciones.
// ------------------------------------------------------------
function proveedoresLista_(casaActual) {
  var dp = hoja_('Proveedores').getDataRange().getValues();
  var suma = {}, conteo = {}, mia = {};
  try {
    var dc = hoja_('Calificaciones').getDataRange().getValues();
    for (var j = 1; j < dc.length; j++) {
      var pid = String(dc[j][0]), est = Number(dc[j][2]);
      if (!est) continue;
      suma[pid] = (suma[pid] || 0) + est;
      conteo[pid] = (conteo[pid] || 0) + 1;
      if (casaActual && String(dc[j][1]) === String(casaActual)) mia[pid] = est;
    }
  } catch (e) {}
  var lista = [];
  for (var i = 1; i < dp.length; i++) {
    if (String(dp[i][6]).trim().toLowerCase() === 'no') continue;
    var id = String(dp[i][0]);
    lista.push({
      id: id,
      nombre: String(dp[i][1] || ''),
      giro: String(dp[i][2] || ''),
      contacto: String(dp[i][3] || ''),
      telefono: String(dp[i][4] || ''),
      notas: String(dp[i][5] || ''),
      promedio: conteo[id] ? Math.round((suma[id] / conteo[id]) * 10) / 10 : 0,
      evaluaciones: conteo[id] || 0,
      miCalificacion: mia[id] || 0
    });
  }
  return lista;
}

function datosProveedores(token) {
  var s = sesionTipo_(token, ['casa', 'admin']);
  return { proveedores: proveedoresLista_(s.tipo === 'casa' ? String(s.casa) : '') };
}

function registrarProveedor(token, nombre, giro, contacto, telefono, notas) {
  sesionTipo_(token, ['admin']);
  nombre = String(nombre || '').trim();
  if (!nombre) throw new Error('El proveedor necesita nombre');
  var hoja = hoja_('Proveedores');
  var datos = hoja.getDataRange().getValues();
  var maxId = 0;
  for (var i = 1; i < datos.length; i++) { var n = Number(datos[i][0]); if (n > maxId) maxId = n; }
  hoja.appendRow([maxId + 1, nombre, String(giro || '').trim(), String(contacto || '').trim(), String(telefono || '').trim(), String(notas || '').trim(), 'Sí', ahora_()]);
  return { mensaje: 'Proveedor registrado: ' + nombre };
}

function calificarProveedor(token, proveedorId, estrellas) {
  var s = sesionTipo_(token, ['casa']);
  var casa = String(s.casa);
  proveedorId = String(proveedorId || '').replace(/\D/g, '');
  estrellas = Number(estrellas);
  if (!proveedorId) throw new Error('Elige el proveedor');
  if (!(estrellas >= 1 && estrellas <= 5)) throw new Error('La calificación va de 1 a 5 estrellas');
  var hoja = hoja_('Calificaciones');
  var datos = hoja.getDataRange().getValues();
  for (var i = 1; i < datos.length; i++) {
    if (String(datos[i][0]) === proveedorId && String(datos[i][1]) === casa) {
      hoja.getRange(i + 1, 3).setValue(estrellas);
      hoja.getRange(i + 1, 4).setValue(ahora_());
      return { mensaje: 'Tu calificación quedó actualizada' };
    }
  }
  hoja.appendRow([proveedorId, casa, estrellas, ahora_()]);
  return { mensaje: '¡Gracias por tu calificación!' };
}

// ------------------------------------------------------------
// Pet Social (idea de Migmig, 2026-12-19): la red social de las
// mascotas de la privada. Cada mascota del registro es un
// perfil (su identidad es su fila en la pestaña Mascotas).
// Likes y comentarios son por casa; las amistades son MASCOTA
// a MASCOTA, nunca casa a casa: la solicitud vive en el perfil
// de la mascota que la recibe y ahí se acepta o se rechaza.
// Pestañas: MascotasLikes, MascotasComentarios, MascotasAmistades.
// ------------------------------------------------------------
function mascotasBase_() {
  var dm = hoja_('Mascotas').getDataRange().getValues();
  var lista = [];
  for (var i = 1; i < dm.length; i++) {
    if (!String(dm[i][1] || '').trim()) continue;
    lista.push({ id: i + 1, casa: String(dm[i][0] || ''), nombre: String(dm[i][1] || ''), tipo: String(dm[i][2] || ''), raza: String(dm[i][3] || ''), fotoUrl: String(dm[i][9] || '') });
  }
  return lista;
}

function petSocialPerfiles_(casaSesion) {
  var base = mascotasBase_();
  var porId = {};
  base.forEach(function (m) { porId[m.id] = m; });
  var likes = {}, yoLike = {};
  try {
    var dl = hoja_('MascotasLikes').getDataRange().getValues();
    for (var i = 1; i < dl.length; i++) {
      var mid = String(dl[i][0]);
      likes[mid] = (likes[mid] || 0) + 1;
      if (casaSesion && String(dl[i][1]) === casaSesion) yoLike[mid] = true;
    }
  } catch (e) {}
  var comentarios = {};
  try {
    var dc = hoja_('MascotasComentarios').getDataRange().getValues();
    for (var j = 1; j < dc.length; j++) {
      var mid2 = String(dc[j][1]);
      if (!comentarios[mid2]) comentarios[mid2] = [];
      comentarios[mid2].push({ id: String(dc[j][0]), casa: String(dc[j][2]), texto: String(dc[j][3]), fecha: String(dc[j][4]) });
    }
  } catch (e) {}
  var amigos = {}, pendientes = {}, relaciones = {};
  var mias = {};
  if (casaSesion) base.forEach(function (m) { if (m.casa === casaSesion) mias[m.id] = true; });
  try {
    var da = hoja_('MascotasAmistades').getDataRange().getValues();
    for (var k = 1; k < da.length; k++) {
      var de = String(da[k][1]), para = String(da[k][2]), est = String(da[k][3]);
      if (est === 'aceptada') {
        (amigos[de] = amigos[de] || []).push(Number(para));
        (amigos[para] = amigos[para] || []).push(Number(de));
        if (mias[de]) relaciones[de + '>' + para] = 'amigos';
        if (mias[para]) relaciones[para + '>' + de] = 'amigos';
      } else if (est === 'pendiente') {
        (pendientes[para] = pendientes[para] || []).push({ solicitudId: String(da[k][0]), deId: Number(de) });
        if (mias[de]) relaciones[de + '>' + para] = 'enviada';
        if (mias[para]) relaciones[para + '>' + de] = 'entrante';
      }
    }
  } catch (e) {}
  var reac = {}, misReac = {};
  try {
    var dr = hoja_('MascotasReacciones').getDataRange().getValues();
    for (var r2 = 1; r2 < dr.length; r2++) {
      var midR = String(dr[r2][0]), tipoR = String(dr[r2][2]);
      if (!reac[midR]) reac[midR] = {};
      reac[midR][tipoR] = (reac[midR][tipoR] || 0) + 1;
      if (casaSesion && String(dr[r2][1]) === casaSesion) (misReac[midR] = misReac[midR] || []).push(tipoR);
    }
  } catch (e) {}
  return base.map(function (m) {
    var rel = {};
    Object.keys(relaciones).forEach(function (clave) {
      var partes = clave.split('>');
      if (Number(partes[1]) === m.id) rel[partes[0]] = relaciones[clave];
    });
    return {
      id: m.id, casa: m.casa, nombre: m.nombre, tipo: m.tipo, raza: m.raza, fotoUrl: m.fotoUrl,
      likes: likes[m.id] || 0, yoLike: !!yoLike[m.id],
      reacciones: reac[m.id] || {}, misReacciones: misReac[m.id] || [],
      comentarios: comentarios[m.id] || [],
      amigos: (amigos[m.id] || []).map(function (id) { return { id: id, nombre: porId[id] ? porId[id].nombre : '?' }; }),
      solicitudes: (casaSesion && m.casa === casaSesion) ? (pendientes[m.id] || []).map(function (s) { return { solicitudId: s.solicitudId, deId: s.deId, deNombre: porId[s.deId] ? porId[s.deId].nombre : '?' }; }) : [],
      relaciones: rel
    };
  });
}

function datosPetSocialPublico() {
  return { perfiles: petSocialPerfiles_('') };
}

function datosPetSocial(token) {
  var s = sesionTipo_(token, ['casa']);
  var casa = String(s.casa);
  var mias = mascotasBase_().filter(function (m) { return m.casa === casa; }).map(function (m) { return { id: m.id, nombre: m.nombre }; });
  return { perfiles: petSocialPerfiles_(casa), misMascotas: mias };
}

function mascotaExiste_(id) {
  var b = mascotasBase_();
  for (var i = 0; i < b.length; i++) if (b[i].id === Number(id)) return b[i];
  return null;
}

function likeMascota(token, mascotaId) {
  var s = sesionTipo_(token, ['casa']);
  var casa = String(s.casa);
  mascotaId = String(mascotaId || '').replace(/\D/g, '');
  if (!mascotaExiste_(mascotaId)) throw new Error('Esa mascota ya no está en el registro');
  var hoja = hoja_('MascotasLikes');
  var datos = hoja.getDataRange().getValues();
  for (var i = 1; i < datos.length; i++) {
    if (String(datos[i][0]) === mascotaId && String(datos[i][1]) === casa) {
      hoja.deleteRow(i + 1);
      return { mensaje: 'Like retirado' };
    }
  }
  hoja.appendRow([mascotaId, casa, ahora_()]);
  return { mensaje: '¡Like!' };
}

function comentarMascota(token, mascotaId, texto) {
  var s = sesionTipo_(token, ['casa']);
  var casa = String(s.casa);
  mascotaId = String(mascotaId || '').replace(/\D/g, '');
  texto = String(texto || '').trim().slice(0, 300);
  if (!mascotaExiste_(mascotaId)) throw new Error('Esa mascota ya no está en el registro');
  if (!texto) throw new Error('Escribe algo primero');
  var hoja = hoja_('MascotasComentarios');
  var datos = hoja.getDataRange().getValues();
  var maxId = 0;
  for (var i = 1; i < datos.length; i++) { var n = Number(datos[i][0]); if (n > maxId) maxId = n; }
  hoja.appendRow([maxId + 1, mascotaId, casa, texto, ahora_()]);
  return { mensaje: 'Comentario publicado' };
}

function solicitarAmistadMascota(token, deId, paraId) {
  var s = sesionTipo_(token, ['casa']);
  var casa = String(s.casa);
  deId = String(deId || '').replace(/\D/g, '');
  paraId = String(paraId || '').replace(/\D/g, '');
  var de = mascotaExiste_(deId), para = mascotaExiste_(paraId);
  if (!de || !para) throw new Error('Alguna de las mascotas ya no está en el registro');
  if (de.casa !== casa) throw new Error('Solo puedes enviar solicitudes desde tus propias mascotas');
  if (deId === paraId) throw new Error('Una mascota no puede ser su propia amiga');
  var hoja = hoja_('MascotasAmistades');
  var datos = hoja.getDataRange().getValues();
  var maxId = 0;
  for (var i = 1; i < datos.length; i++) {
    var n = Number(datos[i][0]); if (n > maxId) maxId = n;
    var d2 = String(datos[i][1]), p2 = String(datos[i][2]);
    if ((d2 === deId && p2 === paraId) || (d2 === paraId && p2 === deId)) {
      throw new Error(String(datos[i][3]) === 'aceptada' ? 'Ya son amigos' : 'Ya hay una solicitud en curso entre ellos');
    }
  }
  hoja.appendRow([maxId + 1, deId, paraId, 'pendiente', ahora_(), '']);
  return { mensaje: 'Solicitud enviada a ' + para.nombre };
}

function responderAmistadMascota(token, solicitudId, aceptar) {
  var s = sesionTipo_(token, ['casa']);
  var casa = String(s.casa);
  solicitudId = String(solicitudId || '').replace(/\D/g, '');
  var hoja = hoja_('MascotasAmistades');
  var datos = hoja.getDataRange().getValues();
  for (var i = 1; i < datos.length; i++) {
    if (String(datos[i][0]) === solicitudId) {
      if (String(datos[i][3]) !== 'pendiente') throw new Error('Esa solicitud ya fue respondida');
      var para = mascotaExiste_(String(datos[i][2]));
      if (!para || para.casa !== casa) throw new Error('Esa solicitud no es para una mascota tuya');
      if (aceptar) {
        hoja.getRange(i + 1, 4).setValue('aceptada');
        hoja.getRange(i + 1, 6).setValue(ahora_());
        return { mensaje: '¡Nueva amistad!' };
      }
      hoja.deleteRow(i + 1);
      return { mensaje: 'Solicitud rechazada' };
    }
  }
  throw new Error('No encontré esa solicitud');
}

// Marca un proyecto APROBADO como TERMINADO (petición de
// Migmig, 2026-12-19: Anabel no tenía forma de cerrarlo y el
// proyecto quedaba «Aprobado» para siempre). Los terminados
// salen de «Proyectos vigentes» y se listan en su propio
// apartado. Columnas de Proyectos: Id 1, Estado 5, FechaCierre 9.
function terminarProyecto(token, id) {
  sesionTipo_(token, ['admin']);
  id = String(id || '').replace(/\D/g, '');
  var hoja = hoja_('Proyectos');
  var datos = hoja.getDataRange().getValues();
  for (var i = 1; i < datos.length; i++) {
    if (String(datos[i][0]) === id) {
      if (String(datos[i][4]) !== 'aprobado') throw new Error('Solo un proyecto aprobado puede marcarse terminado');
      hoja.getRange(i + 1, 5).setValue('terminado');
      hoja.getRange(i + 1, 9).setValue(ahora_());
      return { mensaje: 'Proyecto marcado como terminado' };
    }
  }
  throw new Error('No encontré ese proyecto');
}

// Días de mantenimiento de la palapa (petición de Migmig,
// 2026-12-19): Administración bloquea un día y el calendario
// público lo pinta con marco rojo «No disponible por
// mantenimiento». Se guarda como una fila más de Palapa:
// Casa «Administración», Evento «Mantenimiento», Confirmada.
// Columnas de Palapa: FechaEvento 1, Casa 2, Evento 3, Estado 4.
function fechaClave_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  var s = String(v || '');
  var m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? m[1] + '-' + m[2] + '-' + m[3] : s.slice(0, 10);
}
function bloquearPalapaMantenimiento(token, fecha, motivo) {
  sesionTipo_(token, ['admin']);
  fecha = String(fecha || '').trim();
  motivo = String(motivo || '').trim().replace(/[<>]/g, '').slice(0, 60);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) throw new Error('Elige el día a bloquear');
  var hoja = hoja_('Palapa');
  var datos = hoja.getDataRange().getDisplayValues();
  for (var i = 1; i < datos.length; i++) {
    if (fechaClave_(datos[i][0]) === fecha && String(datos[i][3]) === 'Confirmada') {
      throw new Error(/mantenimiento/i.test(String(datos[i][2])) ? 'Ese día ya está bloqueado por mantenimiento' : 'Ese día ya tiene un evento confirmado (' + String(datos[i][2]) + ')');
    }
  }
  hoja.appendRow([fecha, 'Administración', motivo ? 'Mantenimiento — ' + motivo : 'Mantenimiento', 'Confirmada']);
  return { mensaje: 'Día bloqueado por mantenimiento: ' + fecha };
}

function desbloquearPalapaMantenimiento(token, fecha) {
  sesionTipo_(token, ['admin']);
  fecha = String(fecha || '').trim();
  var hoja = hoja_('Palapa');
  var datos = hoja.getDataRange().getDisplayValues();
  for (var i = 1; i < datos.length; i++) {
    if (fechaClave_(datos[i][0]) === fecha && /mantenimiento/i.test(String(datos[i][2] || '')) && String(datos[i][3]) === 'Confirmada') {
      hoja.deleteRow(i + 1);
      return { mensaje: 'Día desbloqueado: ' + fecha };
    }
  }
  throw new Error('Ese día no estaba bloqueado por mantenimiento');
}

// Reacciones de Pet Social (Migmig, 2026-12-19): además del
// like (♥), cada casa puede reaccionar una vez por tipo y
// mascota; tocar de nuevo la quita. Pestaña MascotasReacciones.
var REACCIONES_PS_ = ['🐾', '😄', '😮', '👏'];
function reaccionarMascota(token, mascotaId, reaccion) {
  var s = sesionTipo_(token, ['casa']);
  var casa = String(s.casa);
  mascotaId = String(mascotaId || '').replace(/\D/g, '');
  reaccion = String(reaccion || '');
  if (REACCIONES_PS_.indexOf(reaccion) < 0) throw new Error('Esa reacción no existe');
  if (!mascotaExiste_(mascotaId)) throw new Error('Esa mascota ya no está en el registro');
  var hoja = hoja_('MascotasReacciones');
  var datos = hoja.getDataRange().getValues();
  for (var i = 1; i < datos.length; i++) {
    if (String(datos[i][0]) === mascotaId && String(datos[i][1]) === casa && String(datos[i][2]) === reaccion) {
      hoja.deleteRow(i + 1);
      return { mensaje: 'Reacción retirada' };
    }
  }
  hoja.appendRow([mascotaId, casa, reaccion, ahora_()]);
  return { mensaje: 'Reacción puesta' };
}

// ============================================================
// Reporte financiero del mes para «Así va la privada» (agregado
// de la privada; lo consume datosCasa como d.reporte).
// ============================================================
function reporteFinanciero_(mes) {
  // OJO: leerHoja_ usa los encabezados TAL CUAL como claves ('Casa', 'Mes', 'Cuota'...).
  function v_(o, clave) { return o[clave] !== undefined ? o[clave] : o[clave.charAt(0).toLowerCase() + clave.slice(1)]; }
  var estados = leerHoja_('Estados');
  var partidas = leerHoja_('Partidas');
  var proyectos = leerHoja_('Proyectos');
  var cobradas = 0, porCobrar = 0, pagaron = 0, carteraTotal = 0;
  var adeudoPorCasa = {};
  estados.forEach(function (e) {
    var cuota = Number(v_(e, 'Cuota')) || 0;
    var pagado = String(v_(e, 'Estado')) === 'Pagado';
    if (String(v_(e, 'Mes')) === String(mes)) {
      if (pagado) { cobradas += cuota; pagaron++; } else { porCobrar += cuota; }
    }
    if (!pagado && String(v_(e, 'Mes')) <= String(mes)) {
      carteraTotal += cuota;
      var casa = v_(e, 'Casa');
      adeudoPorCasa[casa] = (adeudoPorCasa[casa] || 0) + cuota;
    }
  });
  var gastos = [];
  var totalGastos = 0;
  partidas.forEach(function (p) {
    if (String(v_(p, 'Mes')) === String(mes)) {
      var m = Number(v_(p, 'Monto')) || 0;
      gastos.push({ concepto: v_(p, 'Concepto'), monto: m });
      totalGastos += m;
    }
  });
  var adeudos = Object.keys(adeudoPorCasa).map(function (c) {
    return { casa: c, monto: adeudoPorCasa[c] };
  }).filter(function (a) { return a.monto > 0; }).sort(function (a, b) { return b.monto - a.monto; });
  var vigentes = 0, terminados = 0;
  proyectos.forEach(function (p) {
    var est = v_(p, 'Estado');
    if (est === 'terminado') { terminados++; }
    else if (est && est !== 'rechazado') { vigentes++; }
  });
  return {
    mes: mes, cuotasCobradas: cobradas, casasPagaron: pagaron, porCobrar: porCobrar,
    gastos: gastos, totalGastos: totalGastos, carteraTotal: carteraTotal, adeudos: adeudos,
    proyectosVigentes: vigentes, proyectosTerminados: terminados
  };
}
// ===== Caseta: Hallazgos, Inventario y Comentarios (José Manuel) =====
var TIPOS_HALLAZGO_ = ['Daño perimetral', 'Portón vehicular', 'Portón peatonal', 'Biométrico', 'Puerta perimetral trasera', 'Luminaria fundida', 'Daño en juegos infantiles', 'Fauna nociva', 'Condiciones de la caseta', 'Otro'];
var ESTADOS_HALLAZGO_ = ['Reportado', 'En atención', 'Resuelto'];
var ESTADOS_INSUMO_ = ['Tiene', 'Se está acabando', 'Le falta'];

function siguienteId_(hoja) {
  var datos = hoja.getDataRange().getValues();
  var max = 0;
  for (var i = 1; i < datos.length; i++) { var n = Number(datos[i][0]) || 0; if (n > max) max = n; }
  return max + 1;
}

function registrarHallazgo(token, tipo, nota, fotoBase64, fotoNombre) {
  sesionTipo_(token, ['caseta']);
  tipo = String(tipo || '');
  if (TIPOS_HALLAZGO_.indexOf(tipo) < 0) throw new Error('Ese tipo de hallazgo no existe');
  nota = String(nota || '').slice(0, 500);
  var fotoUrl = '';
  if (fotoBase64) {
    var bytes = Utilities.base64Decode(String(fotoBase64));
    var nombre = 'hallazgo-' + Utilities.formatDate(new Date(), ZONA_HORARIA, 'yyyyMMdd-HHmmss') + '.jpg';
    var blob = Utilities.newBlob(bytes, 'image/jpeg', String(fotoNombre || nombre));
    var archivo = carpetaFotos_().createFile(blob);
    archivo.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    fotoUrl = archivo.getUrl();
  }
  var hoja = hoja_('Hallazgos');
  hoja.appendRow([siguienteId_(hoja), ahora_(), tipo, nota, fotoUrl, 'Reportado']);
  return { mensaje: 'Hallazgo registrado' };
}

function datosHallazgos(token) {
  sesionTipo_(token, ['caseta', 'admin']);
  var filas = leerHoja_('Hallazgos');
  var lista = filas.map(function (f) {
    return { id: String(f.Id), fecha: String(f.Fecha), tipo: String(f.Tipo), nota: String(f.Nota), fotoUrl: String(f.FotoUrl || ''), estado: String(f.Estado) };
  });
  lista.reverse();
  return { hallazgos: lista };
}

function cambiarEstadoHallazgo(token, id, estado) {
  sesionTipo_(token, ['admin']);
  if (ESTADOS_HALLAZGO_.indexOf(String(estado)) < 0) throw new Error('Ese estado no existe');
  var hoja = hoja_('Hallazgos');
  var datos = hoja.getDataRange().getValues();
  for (var i = 1; i < datos.length; i++) {
    if (String(datos[i][0]) === String(id)) { hoja.getRange(i + 1, 6).setValue(String(estado)); return { mensaje: 'Estado actualizado' }; }
  }
  throw new Error('No se encontró el hallazgo');
}

function datosInventario(token) {
  sesionTipo_(token, ['caseta', 'admin']);
  var filas = leerHoja_('InventarioCaseta');
  return { insumos: filas.map(function (f) {
    return { id: String(f.Id), categoria: String(f.Categoria), insumo: String(f.Insumo), estado: String(f.Estado), fecha: String(f.FechaActualizacion || '') };
  }) };
}

function actualizarInventario(token, id, estado) {
  sesionTipo_(token, ['caseta']);
  if (ESTADOS_INSUMO_.indexOf(String(estado)) < 0) throw new Error('Ese estado no existe');
  var hoja = hoja_('InventarioCaseta');
  var datos = hoja.getDataRange().getValues();
  for (var i = 1; i < datos.length; i++) {
    if (String(datos[i][0]) === String(id)) {
      hoja.getRange(i + 1, 4).setValue(String(estado));
      hoja.getRange(i + 1, 5).setValue(ahora_());
      return { mensaje: 'Inventario actualizado' };
    }
  }
  throw new Error('No se encontró el insumo');
}

function enviarComentarioCaseta(token, texto) {
  sesionTipo_(token, ['caseta']);
  texto = String(texto || '').trim().slice(0, 1000);
  if (!texto) throw new Error('Escribe el comentario');
  var hoja = hoja_('ComentariosCaseta');
  hoja.appendRow([siguienteId_(hoja), ahora_(), texto, 'No']);
  return { mensaje: 'Comentario enviado' };
}

function datosComentariosCaseta(token) {
  sesionTipo_(token, ['admin']);
  var filas = leerHoja_('ComentariosCaseta');
  var lista = filas.map(function (f) {
    return { id: String(f.Id), fecha: String(f.Fecha), texto: String(f.Texto), leido: String(f.Leido) };
  });
  lista.reverse();
  return { comentarios: lista.slice(0, 50) };
}

// ===== Subidor de tickets (Administración) =====
// Anabel sube la foto de un ticket o recibo: el archivo queda en la
// carpeta Tickets/<mes> de Drive con el nombre-regla fecha_concepto,
// el renglón se registra en la pestaña Tickets (el amarre), el gasto
// se suma a Partidas (salvo que se marque como solo comprobante) y,
// si la compra es un artículo durable, se da de alta en el
// InventarioCaseta en el mismo paso.
var CATEGORIAS_TICKET_ = ['Caseta', 'Conserjería', 'Áreas comunes', 'Administración', 'Jardinería', 'Seguridad', 'Otro'];
var CATEGORIAS_INVENTARIO_TICKET_ = ['Limpieza', 'Baño de caseta', 'Seguridad (EPP)', 'Herramienta básica', 'Agua', 'Jardinería ligera', 'Equipo de caseta'];

function carpetaTicketsMes_(mes) {
  var cfg = leerConfig_();
  var raiz = null;
  var id = String(cfg.CarpetaTicketsId || '').trim();
  if (id) { try { raiz = DriveApp.getFolderById(id); } catch (e) { raiz = null; } }
  if (!raiz) {
    var it = DriveApp.getFoldersByName('Tickets');
    raiz = it.hasNext() ? it.next() : DriveApp.createFolder('Tickets');
  }
  var sub = raiz.getFoldersByName(mes);
  return sub.hasNext() ? sub.next() : raiz.createFolder(mes);
}

function slugTicket_(texto) {
  var s = String(texto || '').toLowerCase()
    .replace(/[áàä]/g, 'a').replace(/[éèë]/g, 'e').replace(/[íìï]/g, 'i')
    .replace(/[óòö]/g, 'o').replace(/[úùü]/g, 'u').replace(/ñ/g, 'n')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return s || 'ticket';
}

function subirTicket(token, datos) {
  sesionTipo_(token, ['admin']);
  datos = datos || {};
  var fecha = String(datos.fecha || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) throw new Error('La fecha no es válida');
  var mes = fecha.slice(0, 7);
  var categoria = String(datos.categoria || '');
  if (CATEGORIAS_TICKET_.indexOf(categoria) < 0) throw new Error('Esa categoría no existe');
  var concepto = String(datos.concepto || '').trim().slice(0, 120);
  if (!concepto) throw new Error('Escribe el concepto del ticket');
  var monto = Number(datos.monto);
  if (!monto || monto <= 0) throw new Error('El monto debe ser mayor a cero');
  monto = Math.round(monto * 100) / 100;
  var descripcion = String(datos.descripcion || '').trim().slice(0, 300);
  if (!String(datos.fotoBase64 || '')) throw new Error('Falta la foto del ticket');

  var invCategoria = '', invInsumo = '';
  if (datos.aInventario) {
    invCategoria = String(datos.invCategoria || '');
    invInsumo = String(datos.invInsumo || '').trim().slice(0, 80);
    if (CATEGORIAS_INVENTARIO_TICKET_.indexOf(invCategoria) < 0) throw new Error('Esa categoría de inventario no existe');
    if (!invInsumo) throw new Error('Escribe el nombre del artículo para el inventario');
  }

  var hojaT = hoja_('Tickets');
  var valores = hojaT.getDataRange().getValues();
  var visibles = hojaT.getDataRange().getDisplayValues();
  for (var i = 1; i < valores.length; i++) {
    if (visibles[i][0] === fecha && visibles[i][3] === concepto && Number(valores[i][4]) === monto) {
      throw new Error('Ese ticket ya está registrado (mismo día, concepto y monto)');
    }
  }

  var bytes = Utilities.base64Decode(String(datos.fotoBase64));
  var nombreArchivo = fecha + '_' + slugTicket_(concepto) + '.jpg';
  var blob = Utilities.newBlob(bytes, 'image/jpeg', nombreArchivo);
  var archivo = carpetaTicketsMes_(mes).createFile(blob);
  archivo.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  var urlFoto = archivo.getUrl();

  var urlFotoArticulo = '';
  if (String(datos.fotoArticuloBase64 || '')) {
    var bytesArt = Utilities.base64Decode(String(datos.fotoArticuloBase64));
    var nombreArt = fecha + '_' + slugTicket_(concepto) + '-articulo.jpg';
    var archArt = carpetaTicketsMes_(mes).createFile(Utilities.newBlob(bytesArt, 'image/jpeg', nombreArt));
    archArt.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    urlFotoArticulo = archArt.getUrl();
  }

  hojaT.appendRow([fecha, mes, categoria, concepto, monto, urlFoto, nombreArchivo, descripcion, urlFotoArticulo]);
  hojaT.getRange(hojaT.getLastRow(), 1, 1, 2).setNumberFormat('@STRING@');

  var partida = false;
  if (datos.registrarPartida !== false) {
    var hojaP = hoja_('Partidas');
    hojaP.appendRow([mes, concepto, monto]);
    hojaP.getRange(hojaP.getLastRow(), 1).setNumberFormat('@STRING@');
    partida = true;
  }

  var inventarioId = '';
  if (datos.aInventario) {
    var hojaI = hoja_('InventarioCaseta');
    var nuevoId = siguienteId_(hojaI);
    hojaI.appendRow([nuevoId, invCategoria, invInsumo, 'Tiene', ahora_()]);
    inventarioId = String(nuevoId);
  }
  return { mensaje: 'Ticket registrado', urlFoto: urlFoto, nombreArchivo: nombreArchivo, partida: partida, inventarioId: inventarioId, urlFotoArticulo: urlFotoArticulo };
}

// ===== Nómina de José Manuel (Administración) =====
// Pestaña Nomina: Id | Fecha | Tipo | Concepto | Monto | Notas
// En Vacaciones y Permiso, «Monto» guarda los DÍAS. Resumen calculado al vuelo.
var TIPOS_NOMINA_ = ['Pago quincena', 'Bono', 'Vacaciones', 'Permiso', 'Préstamo', 'Abono a préstamo', 'Otro'];

function nominaFilas_() {
  var h = hoja_('Nomina');
  var rango = h.getDataRange();
  var valores = rango.getValues();
  var visibles = rango.getDisplayValues();
  var out = [];
  for (var i = 1; i < valores.length; i++) {
    if (!valores[i][0] && !valores[i][2]) continue;
    out.push({
      id: Number(valores[i][0]) || 0,
      fecha: String(visibles[i][1] || ''),
      tipo: String(valores[i][2] || ''),
      concepto: String(valores[i][3] || ''),
      monto: Number(valores[i][4]) || 0,
      notas: String(valores[i][5] || ''),
      urlRecibo: String(valores[i][6] || '')
    });
  }
  return out;
}

function datosNomina(token) {
  sesionTipo_(token, ['admin']);
  var movs = nominaFilas_();
  var pagado = 0, saldoPrestamos = 0, diasVac = 0, diasPerm = 0;
  movs.forEach(function (m) {
    if (m.tipo === 'Pago quincena' || m.tipo === 'Bono') pagado += m.monto;
    else if (m.tipo === 'Préstamo') saldoPrestamos += m.monto;
    else if (m.tipo === 'Abono a préstamo') saldoPrestamos -= m.monto;
    else if (m.tipo === 'Vacaciones') diasVac += m.monto;
    else if (m.tipo === 'Permiso') diasPerm += m.monto;
  });
  movs.sort(function (a, b) { return (b.fecha < a.fecha ? -1 : (b.fecha > a.fecha ? 1 : b.id - a.id)); });
  return {
    movimientos: movs.slice(0, 60),
    resumen: { pagadoTotal: pagado, saldoPrestamos: saldoPrestamos, diasVacaciones: diasVac, diasPermisos: diasPerm }
  };
}

function registrarNomina(token, datos) {
  sesionTipo_(token, ['admin']);
  datos = datos || {};
  var fecha = String(datos.fecha || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) throw new Error('La fecha no es válida');
  var tipo = String(datos.tipo || '');
  if (TIPOS_NOMINA_.indexOf(tipo) < 0) throw new Error('Ese tipo de movimiento no existe');
  var concepto = String(datos.concepto || '').trim().slice(0, 140);
  if (!concepto) throw new Error('Escribe el concepto');
  var monto = Number(datos.monto);
  if (!monto || monto <= 0) throw new Error('La cantidad debe ser mayor a cero');
  monto = Math.round(monto * 100) / 100;
  var notas = String(datos.notas || '').trim().slice(0, 300);
  var h = hoja_('Nomina');
  var valores = h.getDataRange().getValues();
  var visibles = h.getDataRange().getDisplayValues();
  for (var i = 1; i < valores.length; i++) {
    if (visibles[i][1] === fecha && String(valores[i][2]) === tipo && String(valores[i][3]) === concepto && Number(valores[i][4]) === monto) {
      throw new Error('Ese movimiento ya está registrado');
    }
  }
  var id = siguienteId_(h);
  h.appendRow([id, fecha, tipo, concepto, monto, notas]);
  h.getRange(h.getLastRow(), 2).setNumberFormat('@STRING@');
  return { mensaje: 'Movimiento registrado', id: String(id) };
}

function datosTickets(token, mes) {
  sesionTipo_(token, ['admin']);
  mes = String(mes || '').trim();
  var h = hoja_('Tickets');
  var rango = h.getDataRange();
  var valores = rango.getValues();
  var visibles = rango.getDisplayValues();
  var lista = [];
  var total = 0;
  var mesesSet = {};
  for (var i = 1; i < valores.length; i++) {
    var m = String(valores[i][1] || '');
    if (m) mesesSet[m] = true;
    if (mes && m !== mes) continue;
    var monto = Number(valores[i][4]) || 0;
    total += monto;
    lista.push({
      fecha: String(visibles[i][0] || ''), mes: m,
      categoria: String(valores[i][2] || ''), concepto: String(valores[i][3] || ''),
      monto: monto, urlFoto: String(valores[i][5] || ''),
      nombreArchivo: String(valores[i][6] || ''), descripcion: String(valores[i][7] || ''), urlFotoArticulo: String(valores[i][8] || '')
    });
  }
  lista.sort(function (a, b) { return (b.fecha < a.fecha ? -1 : (b.fecha > a.fecha ? 1 : 0)); });
  var meses = Object.keys(mesesSet).sort().reverse();
  return { tickets: lista, total: Math.round(total * 100) / 100, meses: meses };
}

// Ficha financiera por casa y pagos del mes (revisión de
// Administración de Migmig, 2026-12-20). La historia vive en la
// pestaña Historial (Casa|Mes|Cargos|Pagos|Saldo), reconstruida de
// los resúmenes de NDOMI y auditada; el saldo de diciembre 2026
// amarra con el adeudo oficial de cada casa.

function cuotaEstandar_(mes) {
  if (mes <= '2025-02') return 1070;
  if (mes < '2026-01') return 1115;
  if (mes <= '2026-02') return 1115;
  if (mes <= '2026-11') return 1237;
  return 1545;
}

// Tramos donde la distribución mensual es reconstruida (los saldos
// están anclados a documentos en ambos extremos). La ficha los marca
// como «reconstruido» para no afirmar de más en una aclaración.
var TRAMOS_RECONSTRUIDOS_ = {
  '3357': [['2025-02', '2025-10']],
  '3354': [['2025-11', '2025-12'], ['2026-02', '2026-03'], ['2026-05', '2026-10']],
  '3353': [['2025-04', '2025-04']]
};

function pagosMes(token, mes) {
  sesionTipo_(token, ['admin']);
  mes = String(mes || '').trim();
  var filas = leerHoja_('Historial');
  var pagos = {};
  for (var i = 0; i < filas.length; i++) {
    if (String(filas[i]['Mes']) === mes) pagos[String(filas[i]['Casa'])] = Number(filas[i]['Pagos']) || 0;
  }
  return { mes: mes, pagos: pagos };
}

function carpetaArchivo_(claveConfig, nombreCarpeta) {
  var cfg = leerHoja_('Config');
  for (var i = 0; i < cfg.length; i++) {
    if (String(cfg[i]['Clave']) === claveConfig && cfg[i]['Valor']) {
      try { return DriveApp.getFolderById(String(cfg[i]['Valor'])); } catch (e) { /* se crea de nuevo */ }
    }
  }
  var carpeta = DriveApp.createFolder(nombreCarpeta);
  escribirConfig_(claveConfig, carpeta.getId());
  return carpeta;
}

function datosServicios(token) {
  sesionTipo_(token, ['admin']);
  var filas = leerHoja_('Servicios');
  var servicios = [];
  for (var i = 0; i < filas.length; i++) {
    servicios.push({
      servicio: String(filas[i]['Servicio'] || ''),
      inicio: String(filas[i]['PeriodoInicio'] || ''),
      fin: String(filas[i]['PeriodoFin'] || ''),
      kwh: filas[i]['ConsumoKwh'] === '' || filas[i]['ConsumoKwh'] == null ? null : Number(filas[i]['ConsumoKwh']),
      total: Number(filas[i]['Total']) || 0,
      limite: String(filas[i]['FechaLimite'] || ''),
      estado: String(filas[i]['Estado'] || ''),
      url: String(filas[i]['UrlRecibo'] || '')
    });
  }
  return { servicios: servicios };
}

function datosResponsivas(token, anio) {
  sesionTipo_(token, ['admin']);
  anio = String(anio || new Date().getFullYear());
  var porCasa = {};
  var filas = leerHoja_('Responsivas');
  for (var i = 0; i < filas.length; i++) {
    if (String(filas[i]['Anio']) === anio) {
      var ff_ = filas[i]['FechaFirma'];
      if (ff_ && String(ff_).indexOf('GMT') >= 0) { try { ff_ = Utilities.formatDate(new Date(ff_), 'GMT', 'yyyy-MM-dd'); } catch (e) { ff_ = String(ff_); } }
      porCasa[String(filas[i]['Casa'])] = {
        fechaFirma: String(ff_ || ''),
        url: String(filas[i]['UrlDocumento'] || ''),
        estado: String(filas[i]['Estado'] || '')
      };
    }
  }
  var casas = [];
  var lista = leerHoja_('Casas');
  for (var j = 0; j < lista.length; j++) {
    var c = String(lista[j]['Casa']);
    var r = porCasa[c];
    casas.push({
      casa: c, nombre: String(lista[j]['Habitantes'] || lista[j]['Nombre'] || ''),
      firmada: !!(r && r.estado === 'Firmada'),
      fechaFirma: r ? r.fechaFirma : '', url: r ? r.url : ''
    });
  }
  casas.sort(function (a, b) { return a.casa < b.casa ? -1 : 1; });
  return { anio: anio, casas: casas };
}

function subirResponsiva(token, datosJson) {
  sesionTipo_(token, ['admin']);
  var d = JSON.parse(datosJson || '{}');
  var casa = String(d.casa || '').replace(/\D/g, '');
  var anio = String(d.anio || new Date().getFullYear());
  if (!casa || !d.base64) throw new Error('Faltan la casa o el documento');
  var carpeta = carpetaArchivo_('CarpetaResponsivasId', 'Responsivas');
  var nombre = 'responsiva-' + casa + '-' + anio + extensionDe_(d.nombreArchivo);
  var archivo = carpeta.createFile(Utilities.newBlob(Utilities.base64Decode(d.base64), d.tipoMime || 'application/octet-stream', nombre));
  var url = archivo.getUrl();
  var hoja = hoja_('Responsivas');
  var datos = hoja.getDataRange().getValues();
  var fila = -1;
  for (var i = 1; i < datos.length; i++) {
    if (String(datos[i][0]) === casa && String(datos[i][1]) === anio) { fila = i + 1; break; }
  }
  var valores = [casa, anio, String(d.fechaFirma || ''), url, 'Firmada'];
  if (fila > 0) hoja.getRange(fila, 1, 1, 5).setValues([valores]);
  else { hoja.appendRow(valores); hoja.getRange(hoja.getLastRow(), 2).setNumberFormat('@STRING@'); }
  return { ok: true, url: url };
}

function subirReciboNomina(token, datosJson) {
  sesionTipo_(token, ['admin']);
  var d = JSON.parse(datosJson || '{}');
  if (!d.id || !d.base64) throw new Error('Faltan el movimiento o el recibo');
  var carpeta = carpetaArchivo_('CarpetaNominaId', 'Recibos de nómina');
  var nombre = 'recibo-nomina-' + d.id + extensionDe_(d.nombreArchivo);
  var archivo = carpeta.createFile(Utilities.newBlob(Utilities.base64Decode(d.base64), d.tipoMime || 'application/octet-stream', nombre));
  var url = archivo.getUrl();
  var hoja = hoja_('Nomina');
  var datos = hoja.getDataRange().getValues();
  for (var i = 1; i < datos.length; i++) {
    if (String(datos[i][0]) === String(d.id)) { hoja.getRange(i + 1, 7).setValue(url); return { ok: true, urlRecibo: url }; }
  }
  throw new Error('No se encontró el movimiento de nómina ' + d.id);
}

function escribirConfig_(clave, valor) {
  var hoja = hoja_('Config');
  var datos = hoja.getDataRange().getValues();
  for (var i = 0; i < datos.length; i++) {
    if (String(datos[i][0]) === clave) { hoja.getRange(i + 1, 2).setValue(valor); return; }
  }
  hoja.appendRow([clave, valor]);
}

function extensionDe_(nombre) {
  var m = String(nombre || '').match(/\.[A-Za-z0-9]{2,5}$/);
  return m ? m[0].toLowerCase() : '.jpg';
}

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


// ---------------------------------------------------------------// Componentes del cargo de un mes para la casa en sesión, para
// desglosar el estado de cuenta: cuota de administración,
// Asociación de Colonos (cuenta aparte) y proyectos del mes.
// Devuelve [] si el mes no tiene nada que desglosar.
// El campo cubierto se CALCULA de la cadena de pagos (misma
// atribución que la ficha: el pago cubre su mes y el excedente los
// pendientes más antiguos), no de una foto fija: si la casa abona
// después, el desglose se actualiza solo.
// ---------------------------------------------------------------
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

// ---------------------------------------------------------------
// Cómo se aplicó el pago de un mes (vista de la casa): si el pago
// del mes cubrió deuda de meses anteriores (regularización),
// detalla qué liquidó la ola de ese mes y qué queda pendiente.
// Siempre devuelve el saldo separado: lo de la Asociación de
// Colonos va en su cuenta aparte y no se mezcla con el adeudo de
// administración (vencidoAdmin / pagoEsperadoAdmin / quedaAsociacion).
// ---------------------------------------------------------------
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

// ---------------------------------------------------------------
// Base de cálculo de la cuota de autogestión (integración oficial
// que envió Migmig el 2026-12-21): las cuotas por casa de basura,
// energía, agua, riego, contingencia y Asociación NO cambian; lo
// único que se reparte es el sueldo fijo de conserjería entre el
// número de casas que aportan (hoy 20, dado de alta a mano en
// Config: CasasBase). Si una casa se regulariza, CasasBase sube y
// la cuota de conserjería por casa baja sola.
// ---------------------------------------------------------------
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

// ---------------------------------------------------------------
// Saldos por rubro para la administración (consulta de Anabel):
// cuánto hay HOY en cada fondo. Las aportaciones salen de aplicar
// los pagos reales (Historial) a los componentes de cada mes de
// la autogestión (desde 2026-12), repartiendo la cuota interna
// según la vigencia de la base de ese mes. Los egresos salen de
// Nómina, Tickets (los que no corresponden a un rubro establecido
// caen al Fondo de contingencia, por regla de Migmig 2026-12-21)
// y el apartado de la Asociación en Partidas. Cada proyecto vivo
// lleva su propia línea. El fondo devuelto por NDOMI ($21,798.14)
// va como saldo inicial sin desglose: su información por rubro
// es limitada.
// ---------------------------------------------------------------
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

// ---------------------------------------------------------------
// Alta de proyecto con mantenimiento programado: envuelve al
// crearProyecto existente y, si el proyecto requiere
// mantenimiento, registra cada cuánto y cómo se cubre. Si se
// cubre sumándolo a las mensualidades, genera los cargos
// mensuales del proyecto (fondo mensual por casa) hasta la fecha
// del primer mantenimiento; si se cubre con extraordinaria, al
// llegar la fecha se dará de alta como proyecto. En ambos casos
// el mantenimiento entra de inmediato al Calendario (24 meses).
// ---------------------------------------------------------------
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

// Adeudo acumulado de las casas AL CIERRE de un mes dado: suma de
// los saldos positivos del Historial en ese mes. (El Balance
// usaba el saldo más reciente de cada casa y mezclaba enero 2027
// en la foto de diciembre; corrección pedida por Migmig el
// 2026-12-21.)
function adeudoAlMes(token, mes) {
  sesionTipo_(token, ['admin']);
  var suma = 0;
  leerHoja_('Historial').forEach(function (r) {
    if (String(r['Mes']) === String(mes)) { var s = Number(r['Saldo']) || 0; if (s > 0) suma += s; }
  });
  return { adeudo: Math.round(suma * 100) / 100 };
}
