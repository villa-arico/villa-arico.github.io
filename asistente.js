/* ============================================================
   Apprico — Asistente «Rico» v1 · MOTOR DE INTENCIONES + UI
   Offline, por reglas. Sin IA externa, sin servidor nuevo.
   La base de respuestas vive en conocimiento.js (editable).
   Regla de oro: si no está en la base verificada, deriva al Buzón.
   Privacidad: desde una casa SOLO se muestra su propia información
   y los agregados de «Así va la privada». Nunca datos de otra casa.
   ============================================================ */
(function () {
  'use strict';
  var KB = window.APPRICO_CONOCIMIENTO || { intencionesCasa: [], intencionesAdmin: [], fallback: 'No lo tengo. Escríbelo por el Buzón.', rechazoOtraCasa: 'Solo puedo mostrarte tu propia información.' };

  function normalizar_(s) {
    return String(s || '').toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9ñ ]/gi, ' ')
      .replace(/\s+/g, ' ').trim();
  }
  function esc_(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------- Contexto de sesión (solo lo propio) ---------- */
  function contexto_() {
    var ctx = { rol: null, casa: null };
    try {
      if (window.sesion && sesion.tipo) ctx.rol = sesion.tipo;
      if (window.casaDatos && casaDatos.casa) ctx.casa = String(casaDatos.casa);
      if (!ctx.casa && ctx.rol === 'casa') {
        var snap = snapshot_();
        if (snap && snap.casa) ctx.casa = String(snap.casa);
      }
    } catch (e) {}
    return ctx;
  }

  /* ---------- Snapshot local (modo offline, con hora) ---------- */
  var SNAP_KEY = 'apprico_rico_snapshot_v1';
  function snapshot_() {
    try { var s = localStorage.getItem(SNAP_KEY); return s ? JSON.parse(s) : null; } catch (e) { return null; }
  }
  function guardarSnapshot_() {
    try {
      if (window.casaDatos && casaDatos.casa) {
        localStorage.setItem(SNAP_KEY, JSON.stringify({ casa: String(casaDatos.casa), ts: Date.now() }));
      }
    } catch (e) {}
  }
  function fechaHora_(ts) {
    var d = new Date(ts);
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + d.getFullYear() + ', ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  /* ---------- Detección de trampas / privacidad ----------
     Preguntas por datos de OTRA casa o montos no registrados:
     se rechazan sin inventar. */
  function esPreguntaOtraCasa_(norm, ctx) {
    var m = norm.match(/\b(3\d{3})\b/);
    if (m && ctx.casa && m[1] !== ctx.casa) return true;
    if (m && !ctx.casa && ctx.rol === 'casa') return true;
    var patrones = ['cuanto debe la casa', 'saldo de la casa', 'adeudo de la casa', 'datos de la casa',
      'telefono de la casa', 'quien vive en', 'nombre del vecino', 'cuanto pago la casa',
      'cuanto paga la casa', 'deuda de la casa', 'la casa de al lado debe', 'mi vecino debe'];
    for (var i = 0; i < patrones.length; i++) if (norm.indexOf(patrones[i]) !== -1) return true;
    return false;
  }
  function contieneAlguno_(norm, patrones) {
    for (var i = 0; i < patrones.length; i++) if (norm.indexOf(patrones[i]) !== -1) return true;
    return false;
  }
  /* Agregados de la privada: existen, pero viven en «Así va la privada». */
  function esAgregado_(norm) {
    return contieneAlguno_(norm, ['cartera total', 'cuanto se debe en total', 'deuda total de la privada',
      'cuanto dinero hay', 'cuanto hay en la cuenta', 'saldo total de la privada', 'cuanto se gasto en total']);
  }
  /* Montos/datos que NO están en la base verificada: no se inventan. */
  function esMontoNoRegistrado_(norm) {
    return contieneAlguno_(norm, ['cuanto cuesta el mantenimiento', 'cuanto cuesta la reparacion',
      'cuanto cuesta arreglar', 'cuanto cuesta el servicio', 'cuanto gana', 'sueldo de', 'salario de', 'cuanto cobra']);
  }
  /* Coincidencia por palabra/frase completa (con bordes), para que
     «mascota» no sume doble dentro de «mascotas». */
  function coincide_(norm, claveNorm) {
    return (' ' + norm + ' ').indexOf(' ' + claveNorm + ' ') !== -1;
  }

  /* ---------- Búsqueda en el Reglamento ya cargado ----------
     Solo cita artículos reales de reglamentoTexto_ (los 105). */
  function buscarReglamento_(norm) {
    try {
      var lista = window.reglamentoTexto_;
      if (!lista || !lista.length) return null;
      var stop = { 'el': 1, 'la': 1, 'de': 1, 'que': 1, 'en': 1, 'un': 1, 'una': 1, 'los': 1, 'las': 1, 'del': 1, 'sobre': 1, 'dice': 1, 'reglamento': 1, 'articulo': 1, 'puedo': 1, 'se': 1, 'puede': 1, 'mi': 1, 'hay': 1, 'por': 1, 'para': 1 };
      var palabras = norm.split(' ').filter(function (p) { return p.length > 3 && !stop[p]; });
      if (!palabras.length) return null;
      var hits = [];
      lista.forEach(function (r) {
        var t = normalizar_((r.articulo || '') + ' ' + (r.texto || ''));
        var n = 0;
        palabras.forEach(function (p) { if (t.indexOf(p) !== -1) n++; });
        if (n >= Math.min(2, palabras.length)) hits.push({ r: r, n: n });
      });
      hits.sort(function (a, b) { return b.n - a.n; });
      return hits.slice(0, 2).map(function (h) { return h.r; });
    } catch (e) { return null; }
  }

  /* ---------- Motor: responder(texto, ctx) → {html, accion, tipo} ----------
     Función pura (sin DOM) para poder probarla en el banco de pruebas. */
  function responder(textoCrudo, ctxForzado) {
    var ctx = ctxForzado || contexto_();
    var norm = normalizar_(textoCrudo);
    if (!norm) return { tipo: 'vacio', html: 'Escríbeme tu duda y te ayudo.' };

    if (ctx.rol !== 'admin' && esPreguntaOtraCasa_(norm, ctx)) {
      return { tipo: 'rechazo', html: KB.rechazoOtraCasa + ' ' + KB.fallback, buzon: true };
    }
    if (ctx.rol !== 'admin' && esMontoNoRegistrado_(norm)) {
      return { tipo: 'fallback', html: KB.fallback, buzon: true };
    }
    if (ctx.rol !== 'admin' && esAgregado_(norm)) {
      return {
        tipo: 'agregado',
        html: 'Esa cifra vive en <b>Así va la privada</b>, con los agregados del mes (cartera, gastos y casas al corriente). No la repito de memoria para no darte un número viejo. Te lo abro.',
        accion: { vista: 'vista-casa', titulo: 'Así va la privada', clave: 'casa' }
      };
    }

    var lista = (ctx.rol === 'admin') ? (KB.intencionesAdmin || []) : (KB.intencionesCasa || []);
    var mejor = null, mejorPuntos = 0;
    lista.forEach(function (it) {
      var puntos = 0;
      (it.claves || []).forEach(function (c) {
        var cn = normalizar_(c);
        if (cn && coincide_(norm, cn)) puntos += cn.split(' ').length + 1;
      });
      if (puntos > mejorPuntos) { mejorPuntos = puntos; mejor = it; }
    });

    if (mejor) {
      var html = mejor.texto;
      if (mejor.fuente) html += '<br><span class="rico-fuente">Fuente: ' + esc_(mejor.fuente) + '</span>';
      if (mejor.id === 'reglamento' && ctx.rol !== 'admin') {
        var arts = buscarReglamento_(norm);
        if (arts && arts.length) {
          html += '<br>' + arts.map(function (r) {
            return '<span class="rico-art"><b>' + esc_(r.articulo || '') + '</b> — ' + esc_(String(r.texto || '').slice(0, 280)) + '</span>';
          }).join('<br>');
        }
      }
      if (mejor.id === 'saldo' && typeof navigator !== 'undefined' && navigator.onLine === false) {
        var snap = snapshot_();
        if (snap && snap.ts) html += '<br><span class="rico-fuente">Sin conexión · última copia en este dispositivo: datos al ' + fechaHora_(snap.ts) + '. Pueden haber cambiado.</span>';
      }
      return { tipo: 'intencion', id: mejor.id, html: html, accion: mejor.accion || null };
    }
    return { tipo: 'fallback', html: KB.fallback, buzon: true };
  }

  /* Expuesto para el banco de pruebas */
  window.RicoResponder = responder;
  window.RicoNormalizar = normalizar_;

  /* ================= UI (solo navegador) ================= */
  if (typeof document === 'undefined') return;

  var css = ''
    + '#rico-boton{position:fixed;right:16px;bottom:16px;z-index:9998;background:#14532d;color:#f5d97e;border:2px solid #d9b23a;border-radius:999px;padding:12px 18px;font-weight:800;font-size:15px;box-shadow:0 4px 14px rgba(0,0,0,.35);cursor:pointer}'
    + '#rico-panel{position:fixed;right:12px;left:12px;bottom:76px;z-index:9999;max-width:430px;margin-left:auto;background:#fffdf4;border:2px solid #14532d;border-radius:16px;box-shadow:0 10px 30px rgba(0,0,0,.35);display:flex;flex-direction:column;max-height:70vh}'
    + '#rico-panel.oculto{display:none}'
    + '#rico-cabeza{background:#14532d;color:#fff;padding:10px 14px;border-radius:14px 14px 0 0;display:flex;justify-content:space-between;align-items:center;font-weight:800}'
    + '#rico-cabeza button{background:transparent;border:0;color:#fff;font-size:18px;cursor:pointer}'
    + '#rico-msgs{overflow-y:auto;padding:10px 14px;font-size:14.5px;line-height:1.45}'
    + '.rico-msg{margin:0 0 10px;padding:9px 11px;border-radius:12px}'
    + '.rico-msg.rico{background:#eef6ee;border:1px solid #cfe3cf}'
    + '.rico-msg.yo{background:#fdf3cd;border:1px solid #e5cf7e;text-align:right}'
    + '.rico-fuente{color:#6b6b5e;font-size:12px}'
    + '.rico-art{display:block;background:#fff;border-left:3px solid #d9b23a;padding:6px 8px;margin-top:6px;font-size:13.5px}'
    + '#rico-form{display:flex;gap:8px;padding:10px;border-top:1px solid #e3ddc8}'
    + '#rico-input{flex:1;padding:10px;border:1px solid #b9b29a;border-radius:10px;font-size:15px}'
    + '#rico-enviar{background:#14532d;color:#f5d97e;border:0;border-radius:10px;padding:10px 14px;font-weight:800;cursor:pointer}'
    + '.rico-accion{margin-top:8px;background:#14532d;color:#f5d97e;border:0;border-radius:10px;padding:8px 12px;font-weight:700;cursor:pointer;width:100%}'
    + '.rico-off{font-size:12px;color:#8a6d00;background:#fdf6d8;border-radius:8px;padding:4px 8px;margin:0 14px 8px}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var boton = document.createElement('button');
  boton.id = 'rico-boton'; boton.type = 'button'; boton.textContent = '💬 Rico';
  boton.style.display = 'none';
  document.body.appendChild(boton);

  var panel = document.createElement('div');
  panel.id = 'rico-panel'; panel.className = 'oculto';
  panel.innerHTML = '<div id="rico-cabeza"><span>🤖 Rico · Asistente de Apprico</span><button type="button" id="rico-cerrar" aria-label="Cerrar">✕</button></div>'
    + '<div id="rico-off" class="rico-off" style="display:none"></div>'
    + '<div id="rico-msgs"></div>'
    + '<form id="rico-form"><input id="rico-input" type="text" placeholder="Escribe tu duda…" autocomplete="off"><button id="rico-enviar" type="submit">Enviar</button></form>';
  document.body.appendChild(panel);

  var msgs = panel.querySelector('#rico-msgs');
  var saludado = false;
  function pintarMsg_(quien, html, accion, buzon, pregunta) {
    var d = document.createElement('div');
    d.className = 'rico-msg ' + quien;
    d.innerHTML = html;
    if (accion && typeof window.abrirModulo_ === 'function') {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'rico-accion'; b.textContent = 'Abrir módulo';
      b.onclick = function () { window.abrirModulo_(accion.vista, accion.titulo, accion.clave); cerrar_(); };
      d.appendChild(b);
    }
    if (buzon) {
      var bb = document.createElement('button');
      bb.type = 'button'; bb.className = 'rico-accion'; bb.textContent = 'Preparar mensaje en el Buzón';
      bb.onclick = function () { prepararBuzon_(pregunta || ''); cerrar_(); };
      d.appendChild(bb);
    }
    msgs.appendChild(d);
    msgs.scrollTop = msgs.scrollHeight;
  }
  function prepararBuzon_(texto) {
    var ctx = contexto_();
    if (ctx.rol === 'admin') return;
    if (typeof window.abrirModulo_ === 'function') window.abrirModulo_('vista-casa', 'Buzón', 'casa');
    setTimeout(function () {
      try {
        var vista = document.getElementById('vista-casa');
        var ta = vista ? vista.querySelector('#casa-buzon textarea, .tarjeta:not(.oculto) textarea') : null;
        if (ta && texto) { ta.value = texto; ta.focus(); }
      } catch (e) {}
    }, 350);
  }
  function abrir_() {
    panel.classList.remove('oculto');
    var off = panel.querySelector('#rico-off');
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      var snap = snapshot_();
      off.style.display = 'block';
      off.textContent = 'Sin conexión' + (snap && snap.ts ? ' · datos al ' + fechaHora_(snap.ts) : '') + '. Las respuestas fijas y el Reglamento funcionan igual.';
    } else off.style.display = 'none';
    if (!saludado) {
      saludado = true;
      var ctx = contexto_();
      pintarMsg_('rico', ctx.rol === 'admin'
        ? 'Hola, soy <b>Rico</b>. Te ayudo con la operación: tickets, facturas, responsivas, finanzas, la ficha por casa y La Palapa. Pregúntame.'
        : 'Hola, soy <b>Rico</b>, el asistente de Apprico. Te ayudo con tu saldo, la cuota, la basura, La Palapa, el Reglamento, conserjería y más. Solo respondo con datos verificados de la privada; si algo no lo sé, te mando al Buzón.');
    }
    var inp = panel.querySelector('#rico-input'); if (inp) inp.focus();
  }
  function cerrar_() { panel.classList.add('oculto'); }
  boton.addEventListener('click', abrir_);
  panel.querySelector('#rico-cerrar').addEventListener('click', cerrar_);
  panel.querySelector('#rico-form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var inp = panel.querySelector('#rico-input');
    var texto = inp.value.trim(); if (!texto) return;
    inp.value = '';
    pintarMsg_('yo', esc_(texto));
    var r = responder(texto);
    pintarMsg_('rico', r.html, r.accion, r.buzon, texto);
  });

  /* El botón solo vive en vista Casa y vista Administración (v1).
     Caseta queda fuera (v2, diseño cerrado 2026-12-21). */
  setInterval(function () {
    guardarSnapshot_();
    var ctx = contexto_();
    var visible = (ctx.rol === 'casa' || ctx.rol === 'admin');
    boton.style.display = visible ? 'block' : 'none';
    if (!visible) cerrar_();
  }, 1500);
})();
