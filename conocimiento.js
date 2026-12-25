/* ============================================================
   Apprico — Asistente «Rico» v1 · BASE DE CONOCIMIENTO
   Editable por la administración sin tocar el motor (asistente.js).
   Regla de oro: solo se responde lo que está aquí, con su fuente.
   Si algo no está, el asistente deriva al Buzón. NO inventar datos.
   Versión: 2026-12-25.1 · Fuentes: diseño cerrado 2026-12-21,
   Reglamento Interno, módulos y textos ya publicados en Apprico.
   ============================================================ */
window.APPRICO_CONOCIMIENTO = {
  version: '2026-12-25.1',
  nombre: 'Rico',

  /* ---------- Datos operativos verificados (vista Casa) ---------- */
  cuota: {
    normal: 1345,
    diciembre: 1545,
    diasPago: 'del 1 al 5 de cada mes',
    recargo: '5% después del día 5',
    fuente: 'Reglamento, art. 42 · Base de la cuota de Apprico'
  },
  basura: {
    dias: 'lunes, miércoles y viernes',
    proveedor: 'Silvano Martínez',
    telefono: '729 386 6897',
    excepciones: 'Sin recolección el 25 de diciembre de 2026 ni el 1 de enero de 2027: la recolección se recorre al lunes siguiente (lunes 28 de diciembre y lunes 4 de enero).',
    fuente: 'Módulo Basura / Servicios de Apprico'
  },
  conserjeria: {
    nombre: 'José Manuel Quiñonez Ávila',
    celular: '722 724 4079',
    horario: 'Lun y vie 8:00–16:00 (comida 13:00–14:00) · Mar y jue 9:00–17:00 (comida 14:00–15:00) · Mié 8:00–13:00 · Sáb 10:00–15:00 · Domingo: descanso',
    funciones: 'Su oficina es la caseta de la entrada: ahí recibe la paquetería y atiende el portón y las cámaras.',
    fuente: 'Módulo Conserjería de Apprico'
  },
  proyectosNota: 'Si tienes duda sobre el proyecto, acércate al administrador.',
  sds: 'Las fallas de portón, cerco eléctrico o biométrico son con SDS (antes INTEC) y se reportan por el Buzón.',

  /* ---------- Intenciones vista Casa ----------
     claves: frases/palabras (sin acentos, minúsculas) que activan la intención.
     accion: módulo que se abre tras responder (título exacto de la tarjeta). */
  intencionesCasa: [
    {
      id: 'saldo', claves: ['saldo', 'cuanto debo', 'mi deuda', 'adeudo', 'estado de cuenta', 'mi cuenta', 'debo algo', 'debo', 'debe', 'voy al corriente', 'estoy al corriente'],
      texto: 'Tu saldo y tus pagos están en <b>Mi Cuenta</b>: ahí ves el mes, tus pagos aplicados y si tienes saldo vencido o a favor. Te lo abro.',
      accion: { vista: 'vista-casa', titulo: 'Cuenta', clave: 'casa' }
    },
    {
      id: 'pagos', claves: ['cuando pague', 'mis pagos', 'pago registrado', 'ya pague', 'se aplico mi pago', 'comprobante de pago', 'historial de pagos'],
      texto: 'Tus pagos aplicados están en <b>Mi Cuenta</b>, en la sección de pagos del mes y en el historial. Si pagaste y no se refleja, mándalo por el Buzón con la fecha y el monto para que la administración lo revise. Te abro Mi Cuenta.',
      accion: { vista: 'vista-casa', titulo: 'Cuenta', clave: 'casa' }
    },
    {
      id: 'cuota', claves: ['cuota', 'cuanto es la mensualidad', 'cuanto se paga', 'fecha de pago', 'cuando se paga', 'dias de pago', 'despues del dia 5', 'pago despues', 'recargo', 'mora', 'pago tarde', 'pago vencido'],
      texto: 'La cuota normal es de <b>$1,345 al mes</b> (diciembre de 2026 fue $1,545, con el bono de conserjería). Se paga <b>del 1 al 5 de cada mes</b>; después del día 5 se aplica un <b>recargo del 5%</b> (Reglamento, art. 42).',
      fuente: 'Reglamento, art. 42'
    },
    {
      id: 'basura', claves: ['basura', 'recoleccion', 'cuando pasa la basura', 'camion de la basura', 'sacar la basura'],
      texto: 'La recolección de basura es <b>lunes, miércoles y viernes</b>, con Silvano Martínez. <b>Sin recolección el 25 de diciembre de 2026 ni el 1 de enero de 2027</b>: se recorre al lunes siguiente (28 de diciembre y 4 de enero).',
      fuente: 'Calendario de la privada'
    },
    {
      id: 'palapa', claves: ['palapa', 'apartar la palapa', 'reservar la palapa', 'fiesta', 'evento en la palapa', 'kiosco'],
      texto: 'La Palapa se aparta en su módulo: ahí ves el calendario, los días ocupados y las reglas. Si un día aparece en <b>mantenimiento</b>, no está disponible y el propio calendario muestra el motivo. Te lo abro.',
      accion: { vista: 'vista-casa', titulo: 'Palapa', clave: 'casa' }
    },
    {
      id: 'reglamento', claves: ['reglamento', 'articulo', 'norma', 'esta permitido', 'se puede', 'prohibido', 'sancion', 'multa'],
      texto: 'El Reglamento completo está en su módulo, con buscador por palabra o artículo: son 105 artículos (97 + 6 bis + 2 anexos) y cada respuesta cita el artículo. Las sugerencias sobre el Reglamento se envían por el Buzón, tipo «Reglamento». Te lo abro.',
      accion: { vista: 'vista-casa', titulo: 'Reglamento', clave: 'casa' }
    },
    {
      id: 'conserjeria', claves: ['conserje', 'conserjeria', 'jose manuel', 'horario de caseta', 'telefono de jose', 'celular del conserje', 'paquete', 'paqueteria', 'recoger un paquete'],
      texto: '<b>José Manuel Quiñonez Ávila</b>, conserje de planta. Horario: lun y vie 8:00–16:00 (comida 13:00–14:00), mar y jue 9:00–17:00 (comida 14:00–15:00), mié 8:00–13:00, sáb 10:00–15:00; domingo descansa. Celular: <b>722 724 4079</b>. Su oficina es la caseta: ahí recibe la paquetería y atiende el portón y las cámaras. Te abro Conserjería.',
      accion: { vista: 'vista-casa', titulo: 'Conserjería', clave: 'casa' },
      fuente: 'Módulo Conserjería'
    },
    {
      id: 'emergencias', claves: ['emergencia', 'emergencias', '911', 'ambulancia', 'bomberos', 'policia', 'telefono de emergencia'],
      texto: 'En una emergencia marca <b>911</b>. Los contactos de emergencia de la privada están en la pantalla de bienvenida de Apprico, botón «Emergencias» (no necesitas entrar a tu cuenta).'
    },
    {
      id: 'proveedores', claves: ['proveedor', 'proveedores', 'porton', 'cerco', 'biometrico', 'falla', 'no abre el porton', 'sds', 'intec', 'camara'],
      texto: 'El directorio está en <b>Proveedores</b>. Las fallas de portón, cerco eléctrico o biométrico son con <b>SDS</b> (antes INTEC) y se reportan por el <b>Buzón</b> para que la administración les dé seguimiento. Te abro Proveedores.',
      accion: { vista: 'vista-casa', titulo: 'Proveedores de la privada', clave: 'casa' }
    },
    {
      id: 'proyectos', claves: ['proyecto', 'proyectos', 'votar', 'votacion', 'obra', 'mejora', 'como voto'],
      texto: 'En <b>Proyectos</b> ves las propuestas, su fase y la votación: votas dentro del propio módulo mientras la ventana de votación esté abierta. Si tienes duda sobre el proyecto, acércate al administrador. Te lo abro.',
      accion: { vista: 'vista-casa', titulo: 'Proyectos', clave: 'casa' }
    },
    {
      id: 'mascotas', claves: ['mascota', 'mascotas', 'perro', 'gato', 'pet social', 'registrar mi perro'],
      texto: 'Tus mascotas se registran en <b>Mascotas</b> (Pet Social). Recuerda que, por Reglamento, las mascotas deben traer <b>placa de identificación</b>. Te lo abro.',
      accion: { vista: 'vista-casa', titulo: 'Mascotas', clave: 'casa' }
    },
    {
      id: 'facturas', claves: ['factura', 'facturas', 'comprobante fiscal', 'rfc'],
      texto: 'Tus facturas están en <b>Mis Finanzas → Facturas</b>. Si falta alguna o necesitas una corrección, pídesela a la administración por el Buzón. Te abro Facturas.',
      accion: { vista: 'vista-casa', titulo: 'Facturas', clave: 'casa' }
    },
    {
      id: 'avisos', claves: ['aviso', 'avisos', 'comunicado', 'comunicados', 'noticias de la privada', 'asi va la privada', 'como va la privada'],
      texto: 'Los comunicados están en <b>Avisos</b> y el resumen de la privada (cartera, gastos y casas al corriente, solo agregados) en <b>Así va la privada</b>. Te abro Avisos.',
      accion: { vista: 'vista-casa', titulo: 'Avisos', clave: 'casa' }
    },
    {
      id: 'buzon', claves: ['buzon', 'mensaje a la administracion', 'contactar a la administracion', 'escribir a anabel', 'reportar', 'queja', 'sugerencia'],
      texto: 'El <b>Buzón</b> es el canal con la administración: eliges el tipo de mensaje, lo escribes y queda registrado para tu casa. Te lo abro.',
      accion: { vista: 'vista-casa', titulo: 'Buzón', clave: 'casa' }
    }
  ],

  /* ---------- Intenciones vista Administración (Anabel) ---------- */
  intencionesAdmin: [
    {
      id: 'ticket', claves: ['ticket', 'tickets', 'subir un ticket', 'registrar una compra', 'registre una compra', 'comprobante de compra', 'comprobante', 'gasto'],
      texto: 'Los tickets se suben <b>uno por uno</b> en Finanzas → Egresos → Tickets: cada uno con su descripción y la <b>foto del artículo comprado</b> (nunca collages ni solo el total). Se consultan por mes y categoría en el mismo módulo. Te lo abro.',
      accion: { vista: 'vista-admin', titulo: 'Tickets', clave: 'admin' }
    },
    {
      id: 'facturas-admin', claves: ['factura', 'facturas', 'registrar factura'],
      texto: 'Las facturas se registran y consultan en <b>Documentos → Facturas</b>, por mes y por casa. Te lo abro.',
      accion: { vista: 'vista-admin', titulo: 'Facturas', clave: 'admin' }
    },
    {
      id: 'responsivas', claves: ['responsiva', 'responsivas', 'jardineria'],
      texto: 'Las responsivas de jardinería están en <b>Documentos → Responsivas</b>: ahí ves cuáles casas ya firmaron y cuáles faltan. Las casas también pueden subir la suya desde su vista, en Procedimientos. Te lo abro.',
      accion: { vista: 'vista-admin', titulo: 'Responsivas', clave: 'admin' }
    },
    {
      id: 'finanzas', claves: ['finanzas', 'ingresos', 'egresos', 'balance', 'dinero de la privada', 'resumen mensual', 'reporte mensual'],
      texto: 'Finanzas tiene tres cajones: <b>Ingresos</b>, <b>Egresos</b> y <b>Balance</b> (el Balance es la versión web del reporte mensual). Recuerda: el <b>reporte mensual nombra deudores</b>; la vista de cada casa, no. Te abro Finanzas.',
      accion: { vista: 'vista-admin', titulo: 'Categoría Finanzas', clave: 'admin' }
    },
    {
      id: 'palapa-mantenimiento', claves: ['bloquear la palapa', 'mantenimiento de la palapa', 'cerrar la palapa', 'palapa'],
      texto: 'Para bloquear la Palapa por <b>mantenimiento</b>: entra al módulo de La Palapa en Administración, elige el día y márcalo como mantenimiento <b>con su motivo</b>; así se muestra en el calendario de las casas. Te lo abro.',
      accion: { vista: 'vista-admin', titulo: 'Palapa', clave: 'admin' }
    },
    {
      id: 'ficha', claves: ['ficha', 'ficha de casa', 'estado de una casa', 'extracto', 'cuanto debe la casa', 'cartera'],
      texto: 'La <b>ficha por casa v2</b> está en Finanzas → Cartera por casa: eliges la casa y ves Mensualidades, Recargos y Proyectos, más el extracto histórico. Ojo: el detalle por casa es solo de administración; a las casas solo se les muestran agregados. Te lo abro.',
      accion: { vista: 'vista-admin', titulo: 'Cartera por casa', clave: 'admin' }
    },
    {
      id: 'buzones-admin', claves: ['buzon', 'buzones', 'mensajes de las casas', 'mensajes'],
      texto: 'Los mensajes de las casas están en <b>Buzones</b>: mensajes del Buzón, comentarios de caseta, reportes de cerco y hallazgos, cada uno en su cajón. Te lo abro.',
      accion: { vista: 'vista-admin', titulo: 'Buzones', clave: 'admin' }
    },
    {
      id: 'documentos', claves: ['documentos', 'documento', 'archivo', 'visor'],
      texto: 'Los documentos de la privada están en <b>Documentos</b>, con su visor dentro del portal (facturas y responsivas viven ahí). Te lo abro.',
      accion: { vista: 'vista-admin', titulo: 'Categoría Documentos', clave: 'admin' }
    }
  ],

  fallback: 'Eso no lo tengo en mi base de conocimiento y no quiero inventarte una respuesta. Mándalo por el <b>Buzón</b> y la administración te lo resuelve.',
  rechazoOtraCasa: 'Solo puedo mostrarte la información de <b>tu propia casa</b> y los agregados de «Así va la privada». Los datos de otras casas son privados, también para mí.'
};
