// ============================================================
// apprico-api.js — Transporte API de Apprico
// ------------------------------------------------------------
// La pantalla de Apprico vive en GitHub Pages (villa-arico.github.io)
// y los datos siguen en Google (Apps Script + el libro). Este archivo
// sustituye a google.script.run con una capa compatible: el Index no
// cambia ni una línea de sus pintados; cada llamada
//   google.script.run.withSuccessHandler(f).withFailureHandler(g).fn(args)
// se traduce al transporte nuevo definido en Api.gs:
//
//   · Lecturas y acciones SIN foto → JSONP:
//       GET <EXEC>?api=1&fn=<fn>&args=<JSON>&cb=<callback>
//     La API responde cb({ok:true,data:...}) o cb({ok:false,error:'...'}).
//   · Llamadas CON foto (registrarMascota, reportarObjeto, reportarCerco;
//     el base64 no cabe en una URL) → form POST oculto a <EXEC> con
//     campos api=1, fn, args. La API responde una página que entrega el
//     resultado con parent.postMessage(..., 'https://villa-arico.github.io');
//     aquí se escucha ese mensaje una sola vez por llamada, con timeout.
//
// La seguridad no cambia: el token de sesión viaja como primer argumento
// de cada función, igual que hoy, y el servidor lo valida como siempre.
// ============================================================

// >>> CONFIGURACIÓN — URL /exec de la API (una sola constante) <<<
// Banco de pruebas: piloto en la cuenta de Migmig.
var APPRICO_EXEC_PILOTO_ = 'https://script.google.com/macros/s/AKfycbyG9SkPEcpiCXgnL2BPrpQeptEkCT-xCRq4kwv_jf5Slw5c_gEhJHCiOJrl1a-HuSGSZA/exec';
// Producción: app en la cuenta de Anabel (admon.villa.arico).
var APPRICO_EXEC_PRODUCCION_ = 'https://script.google.com/macros/s/AKfycbxweE1sRcZ5mTjMz1GdEkRueWrpNHkDX-PjFt0B-Bkmk3H8subc-6RARXeE-2pfFK6P1Q/exec';
// >>> CORTE A PRODUCCIÓN aplicado la noche del 2026-12-18/19,
// tras el despliegue de la versión nueva en el proyecto de Anabel.
var APPRICO_EXEC = APPRICO_EXEC_PRODUCCION_;

// Funciones que viajan por POST (llevan foto en base64).
var APPRICO_FNS_FOTO_ = { registrarMascota: true, reportarObjeto: true, reportarCerco: true, registrarHallazgo: true, subirTicket: true, subirResponsiva: true, subirResponsivaCasa: true, subirReciboNomina: true };
// Apps Script en frío puede tardar; el timeout es generoso.
var APPRICO_TIMEOUT_MS_ = 60000;
var appricoSeq_ = 0;

// ---------- Núcleo: entrega de resultados a los handlers ----------
function appricoEntregar_(handlers, resp) {
  if (resp && resp.ok) {
    if (handlers.success) handlers.success(resp.data === undefined ? null : resp.data, handlers.userObject);
  } else {
    var msg = (resp && resp.error) ? String(resp.error) : 'Error de la API';
    if (handlers.failure) handlers.failure(new Error(msg), handlers.userObject);
    else if (window.console && console.error) console.error('Apprico API:', msg);
  }
}

function appricoFalloLocal_(handlers, mensaje) {
  if (handlers.failure) handlers.failure(new Error(mensaje), handlers.userObject);
  else if (window.console && console.error) console.error('Apprico API:', mensaje);
}

// ---------- Transporte JSONP (lecturas y acciones sin foto) ----------
function appricoJsonp_(fn, argsJson, handlers) {
  var cb = '__appricoCb_' + (++appricoSeq_) + '_' + Date.now();
  var script = document.createElement('script');
  var terminado = false;
  function terminar(resp, errorLocal) {
    if (terminado) return;
    terminado = true;
    clearTimeout(reloj);
    try { delete window[cb]; } catch (e) { window[cb] = undefined; }
    if (script.parentNode) script.parentNode.removeChild(script);
    if (errorLocal) appricoFalloLocal_(handlers, errorLocal);
    else appricoEntregar_(handlers, resp);
  }
  var reloj = setTimeout(function () {
    terminar(null, 'La API no respondió a tiempo. Intenta de nuevo.');
  }, APPRICO_TIMEOUT_MS_);
  window[cb] = function (resp) { terminar(resp, null); };
  script.onerror = function () { terminar(null, 'No se pudo contactar la API. Revisa tu conexión.'); };
  script.async = true;
  script.src = APPRICO_EXEC
    + '?api=1&fn=' + encodeURIComponent(fn)
    + '&args=' + encodeURIComponent(argsJson)
    + '&cb=' + encodeURIComponent(cb);
  document.head.appendChild(script);
}

// ---------- Transporte POST (llamadas con foto) ----------
// La interfaz bloquea el botón mientras una llamada está en curso
// (conCandado / bloquearEnvio_), así que las llamadas con foto son
// secuenciales: un solo listener por llamada es suficiente.
function appricoPost_(fn, argsJson, handlers) {
  var id = '__appricoPost_' + (++appricoSeq_);
  var iframe = document.createElement('iframe');
  iframe.name = id;
  iframe.style.display = 'none';
  var form = document.createElement('form');
  form.method = 'POST';
  form.action = APPRICO_EXEC;
  form.target = id;
  form.style.display = 'none';
  [['api', '1'], ['fn', fn], ['args', argsJson]].forEach(function (par) {
    var input = document.createElement('input');
    input.type = 'hidden';
    input.name = par[0];
    input.value = par[1];
    form.appendChild(input);
  });
  var terminado = false;
  function limpiar() {
    window.removeEventListener('message', alMensaje);
    if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    if (form.parentNode) form.parentNode.removeChild(form);
  }
  function terminar(resp, errorLocal) {
    if (terminado) return;
    terminado = true;
    clearTimeout(reloj);
    limpiar();
    if (errorLocal) appricoFalloLocal_(handlers, errorLocal);
    else appricoEntregar_(handlers, resp);
  }
  function alMensaje(ev) {
    // La API responde postMessage con el resultado como cadena JSON.
    if (typeof ev.data !== 'string') return;
    if (!/(^|\.)(script\.google\.com|script\.googleusercontent\.com|googleusercontent\.com)$/.test(ev.origin || '')) return;
    var resp = null;
    try { resp = JSON.parse(ev.data); } catch (e) { return; }
    if (!resp || typeof resp.ok !== 'boolean') return;
    terminar(resp, null);
  }
  var reloj = setTimeout(function () {
    terminar(null, 'La API no respondió a tiempo. Intenta de nuevo.');
  }, APPRICO_TIMEOUT_MS_);
  window.addEventListener('message', alMensaje);
  document.body.appendChild(iframe);
  document.body.appendChild(form);
  form.submit();
}

// ---------- Despacho ----------
function appricoLlamar_(fn, args, handlers) {
  var argsJson;
  try { argsJson = JSON.stringify(args); }
  catch (e) { appricoFalloLocal_(handlers, 'Argumentos inválidos para ' + fn); return; }
  if (APPRICO_FNS_FOTO_[fn]) appricoPost_(fn, argsJson, handlers);
  else appricoJsonp_(fn, argsJson, handlers);
}

// ---------- Runner compatible con google.script.run ----------
// Cada acceso a google.script.run crea un runner nuevo, igual que el
// original: los handlers se encadenan y al final se invoca el método.
function appricoRunner_() {
  var handlers = { success: null, failure: null, userObject: undefined };
  var runner = new Proxy({}, {
    get: function (_objetivo, prop) {
      if (prop === 'withSuccessHandler') return function (f) { handlers.success = f; return runner; };
      if (prop === 'withFailureHandler') return function (f) { handlers.failure = f; return runner; };
      if (prop === 'withUserObject') return function (o) { handlers.userObject = o; return runner; };
      if (typeof prop !== 'string') return undefined;
      var fn = prop;
      return function () {
        appricoLlamar_(fn, Array.prototype.slice.call(arguments), handlers);
        return runner;
      };
    }
  });
  return runner;
}

window.google = window.google || {};
window.google.script = window.google.script || {};
Object.defineProperty(window.google.script, 'run', {
  configurable: true,
  get: function () { return appricoRunner_(); }
});
