/**
 * Rifa — registro de boletos con folio y código QR.
 *
 * Sin servidor: los boletos se guardan en localStorage del navegador que los
 * generó. Ver README.md para las implicaciones y cómo pasar a un backend.
 */
(function () {
  'use strict';

  var CFG = window.RIFA_CONFIG || {};
  var MIN = Number(CFG.folioMin) || 1;
  var MAX = Number(CFG.folioMax) || 1000;
  var PREFIJO = CFG.prefijo || 'RIFA';
  var SERIE = String(CFG.serie || new Date().getFullYear());
  var RELLENO = String(MAX).length;
  var CLAVE = 'rifa:' + PREFIJO + '-' + SERIE + ':boletos';

  var $ = function (id) { return document.getElementById(id); };

  // ------------------------------------------------------------------
  // Almacenamiento
  // ------------------------------------------------------------------
  function leerBoletos() {
    try {
      var crudo = localStorage.getItem(CLAVE);
      var datos = crudo ? JSON.parse(crudo) : {};
      return datos && typeof datos === 'object' ? datos : {};
    } catch (e) {
      return {};
    }
  }

  function guardarBoletos(datos) {
    try {
      localStorage.setItem(CLAVE, JSON.stringify(datos));
      return true;
    } catch (e) {
      return false;
    }
  }

  // ------------------------------------------------------------------
  // Folios
  // ------------------------------------------------------------------
  function armarFolio(numero) {
    return PREFIJO + '-' + SERIE + '-' + String(numero).padStart(RELLENO, '0');
  }

  /** Acepta "KPR-2026-0734", "0734" o "734" y devuelve el número o null. */
  function extraerNumero(entrada) {
    if (entrada == null) { return null; }
    var texto = String(entrada).trim().toUpperCase();
    if (!texto) { return null; }
    var partes = texto.split('-');
    var ultima = partes[partes.length - 1];
    if (!/^\d+$/.test(ultima)) { return null; }
    var numero = parseInt(ultima, 10);
    if (numero < MIN || numero > MAX) { return null; }
    return numero;
  }

  function numeroAleatorioLibre() {
    var boletos = leerBoletos();
    var total = MAX - MIN + 1;
    var usados = Object.keys(boletos).length;
    if (usados >= total) { return null; }

    // Sorteo directo mientras queden bastantes libres; barrido si quedan pocos.
    for (var i = 0; i < 200; i++) {
      var n = MIN + Math.floor(Math.random() * total);
      if (!boletos[n]) { return n; }
    }
    var libres = [];
    for (var k = MIN; k <= MAX; k++) {
      if (!boletos[k]) { libres.push(k); }
    }
    if (!libres.length) { return null; }
    return libres[Math.floor(Math.random() * libres.length)];
  }

  // ------------------------------------------------------------------
  // Códigos QR
  // ------------------------------------------------------------------
  /** Dibuja el QR de `texto` dentro de `contenedor`. Devuelve el canvas. */
  function pintarQR(contenedor, texto, ladoPx) {
    contenedor.innerHTML = '';
    var qr;
    try {
      qr = qrcode(0, 'M');          // 0 = versión automática
      qr.addData(texto);
      qr.make();
    } catch (e) {
      contenedor.textContent = 'No se pudo generar el QR';
      return null;
    }

    var modulos = qr.getModuleCount();
    var margen = 4;                  // zona silenciosa mínima del estándar
    var celdas = modulos + margen * 2;
    var escala = Math.max(2, Math.floor((ladoPx || 200) / celdas));
    var lado = celdas * escala;

    var canvas = document.createElement('canvas');
    canvas.width = lado;
    canvas.height = lado;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'Código QR: ' + texto);

    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, lado, lado);
    ctx.fillStyle = '#000000';
    for (var f = 0; f < modulos; f++) {
      for (var c = 0; c < modulos; c++) {
        if (qr.isDark(f, c)) {
          ctx.fillRect((c + margen) * escala, (f + margen) * escala, escala, escala);
        }
      }
    }
    contenedor.appendChild(canvas);
    return canvas;
  }

  /** URL base pública de esta página (sin parámetros). */
  function urlPagina() {
    if (location.protocol === 'file:') {
      return CFG.urlBase || '';
    }
    return location.origin + location.pathname;
  }

  /** Contenido del QR del boleto: URL de verificación si la hay, si no el folio. */
  function contenidoQRBoleto(folio) {
    var base = urlPagina();
    return base ? base + '?folio=' + encodeURIComponent(folio) : folio;
  }

  // ------------------------------------------------------------------
  // Descargas
  // ------------------------------------------------------------------
  /** Descarga directa: funciona en cualquier hosting normal. */
  function descargaDirecta(nombreArchivo, blob) {
    var url = URL.createObjectURL(blob);
    var enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombreArchivo;
    document.body.appendChild(enlace);
    enlace.click();
    document.body.removeChild(enlace);
    URL.revokeObjectURL(url);
  }

  /**
   * Guarda un archivo. Dentro del visor de Artifacts de claude.ai los enlaces
   * de descarga no hacen nada, así que ahí se pide el guardado al anfitrión.
   */
  function guardarArchivo(nombreArchivo, blob) {
    if (window.claude && typeof window.claude.use === 'function') {
      window.claude.use('downloads').then(function (descargas) {
        if (descargas && typeof descargas.save === 'function') {
          descargas.save({ filename: nombreArchivo, data: blob }).catch(function () { /* cancelado */ });
        } else {
          descargaDirecta(nombreArchivo, blob);
        }
      }).catch(function () { descargaDirecta(nombreArchivo, blob); });
      return;
    }
    descargaDirecta(nombreArchivo, blob);
  }

  // ------------------------------------------------------------------
  // Vistas
  // ------------------------------------------------------------------
  var VISTAS = ['vistaRegistro', 'vistaBoleto', 'vistaVerificar', 'vistaAdmin'];

  function mostrar(id) {
    VISTAS.forEach(function (v) { $(v).hidden = (v !== id); });
    $('tarjetaAcceso').hidden = (id === 'vistaBoleto');
    window.scrollTo(0, 0);
  }

  function mensaje(texto, tipo) {
    var el = $('mensaje');
    el.textContent = texto || '';
    el.className = 'mensaje' + (tipo ? ' ' + tipo : '');
  }

  function formatearFecha(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) { return iso || '—'; }
    return d.toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' }) +
      ', ' + d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
  }

  function formatearFechaSorteo() {
    if (!CFG.fechaSorteo) { return 'Por anunciar'; }
    var d = new Date(CFG.fechaSorteo + 'T12:00:00');
    if (isNaN(d.getTime())) { return String(CFG.fechaSorteo); }
    return d.toLocaleDateString('es-MX', { day: '2-digit', month: 'long', year: 'numeric' });
  }

  // ------------------------------------------------------------------
  // Boleto
  // ------------------------------------------------------------------
  var boletoActual = null;

  function mostrarBoleto(boleto, esNuevo) {
    boletoActual = boleto;
    $('boletoFolio').textContent = boleto.folio;
    $('boletoNumero').textContent = boleto.numero;
    $('boletoNombre').textContent = boleto.nombre || 'Sin nombre';
    $('boletoContacto').textContent = boleto.contacto || '—';
    $('boletoFecha').textContent = formatearFecha(boleto.fecha);
    $('boletoSorteo').textContent = formatearFechaSorteo();
    $('boletoAyuda').textContent = esNuevo
      ? 'Listo. Guarda o imprime este boleto: el QR contiene tu folio para verificarlo el día del sorteo.'
      : 'Boleto ya registrado. El QR contiene el folio para verificarlo el día del sorteo.';
    pintarQR($('qrBoleto'), contenidoQRBoleto(boleto.folio), 296);
    $('btnCompartir').hidden = !navigator.share;
    mostrar('vistaBoleto');
  }

  function registrar(numero, nombre, contacto) {
    var boletos = leerBoletos();
    if (boletos[numero]) { return { ok: false, boleto: boletos[numero] }; }

    var boleto = {
      folio: armarFolio(numero),
      numero: numero,
      nombre: nombre || '',
      contacto: contacto || '',
      fecha: new Date().toISOString(),
    };
    boletos[numero] = boleto;
    var guardado = guardarBoletos(boletos);
    return { ok: true, boleto: boleto, guardado: guardado };
  }

  // ------------------------------------------------------------------
  // Eventos: registro
  // ------------------------------------------------------------------
  $('btnAleatorio').addEventListener('click', function () {
    var n = numeroAleatorioLibre();
    if (n === null) {
      mensaje('Ya no quedan números libres en este dispositivo.', 'error');
      return;
    }
    $('numero').value = n;
    mensaje('Número ' + n + ' elegido al azar. Puedes cambiarlo antes de continuar.', 'ok');
  });

  $('formulario').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var crudo = $('numero').value.trim();
    if (!crudo) {
      mensaje('Escribe un número o toca «Aleatorio».', 'error');
      return;
    }
    var numero = extraerNumero(crudo);
    if (numero === null) {
      mensaje('El número debe ser un entero entre ' + MIN + ' y ' + MAX + '.', 'error');
      return;
    }

    var resultado = registrar(numero, $('nombre').value.trim(), $('contacto').value.trim());
    if (!resultado.ok) {
      mensaje('El número ' + numero + ' (' + resultado.boleto.folio + ') ya está tomado' +
        (resultado.boleto.nombre ? ' por ' + resultado.boleto.nombre : '') + '. Elige otro.', 'aviso');
      return;
    }
    if (!resultado.guardado) {
      mensaje('El boleto se generó, pero no se pudo guardar en este navegador. Imprímelo o guarda una captura.', 'aviso');
    } else {
      mensaje('');
    }
    mostrarBoleto(resultado.boleto, true);
  });

  // ------------------------------------------------------------------
  // Eventos: boleto
  // ------------------------------------------------------------------
  $('btnImprimir').addEventListener('click', function () { window.print(); });

  $('btnDescargarQR').addEventListener('click', function () {
    var canvas = $('qrBoleto').querySelector('canvas');
    if (!canvas || !boletoActual) { return; }
    var nombreArchivo = boletoActual.folio + '.png';
    canvas.toBlob(function (blob) {
      if (blob) { guardarArchivo(nombreArchivo, blob); }
    }, 'image/png');
  });

  $('btnCompartir').addEventListener('click', function () {
    if (!navigator.share || !boletoActual) { return; }
    navigator.share({
      title: CFG.nombre || 'Rifa',
      text: 'Mi boleto de la rifa: ' + boletoActual.folio + ' (número ' + boletoActual.numero + ')',
      url: contenidoQRBoleto(boletoActual.folio),
    }).catch(function () { /* el usuario canceló */ });
  });

  $('btnOtro').addEventListener('click', function () {
    $('numero').value = '';
    mensaje('');
    mostrar('vistaRegistro');
    $('numero').focus();
  });

  // ------------------------------------------------------------------
  // Eventos: verificación
  // ------------------------------------------------------------------
  function verificar(entrada) {
    var caja = $('resultadoVerificacion');
    var numero = extraerNumero(entrada);
    if (numero === null) {
      caja.innerHTML = '<div class="caja libre"><p>Folio o número no válido. Usa un valor entre ' +
        MIN + ' y ' + MAX + '.</p></div>';
      return;
    }
    var boleto = leerBoletos()[numero];
    if (!boleto) {
      caja.innerHTML = '<div class="caja libre">' +
        '<p class="folio-linea">' + armarFolio(numero) + '</p>' +
        '<p>Sin registrar en este dispositivo. Está libre o se registró en otro teléfono.</p>' +
        '</div>';
      return;
    }
    caja.innerHTML = '<div class="caja ok">' +
      '<p class="folio-linea">' + boleto.folio + '</p>' +
      '<p><strong>Registrado</strong> a nombre de ' + escapar(boleto.nombre || 'participante sin nombre') + '.</p>' +
      (boleto.contacto ? '<p>Contacto: ' + escapar(boleto.contacto) + '</p>' : '') +
      '<p>Fecha: ' + formatearFecha(boleto.fecha) + '</p>' +
      '</div>';
  }

  function escapar(texto) {
    return String(texto).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  $('btnBuscar').addEventListener('click', function () { verificar($('folioBuscar').value); });
  $('folioBuscar').addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter') { ev.preventDefault(); verificar($('folioBuscar').value); }
  });
  $('btnIrVerificar').addEventListener('click', function () { mostrar('vistaVerificar'); });
  $('btnVolverRegistro').addEventListener('click', function () { mostrar('vistaRegistro'); });
  $('btnVolverRegistro2').addEventListener('click', function () { mostrar('vistaRegistro'); });

  // ------------------------------------------------------------------
  // Eventos: administración
  // ------------------------------------------------------------------
  function listaBoletos() {
    var boletos = leerBoletos();
    return Object.keys(boletos)
      .map(function (k) { return boletos[k]; })
      .sort(function (a, b) { return a.numero - b.numero; });
  }

  function pintarAdmin() {
    var lista = listaBoletos();
    var total = MAX - MIN + 1;
    $('resumenAdmin').textContent = lista.length + ' de ' + total + ' boletos registrados en este dispositivo.';
    var cuerpo = $('cuerpoTabla');
    if (!lista.length) {
      cuerpo.innerHTML = '<tr><td colspan="5" class="vacio">Todavía no hay boletos.</td></tr>';
      return;
    }
    cuerpo.innerHTML = lista.map(function (b) {
      return '<tr><td>' + b.folio + '</td><td>' + b.numero + '</td><td>' +
        escapar(b.nombre || '—') + '</td><td>' + escapar(b.contacto || '—') + '</td><td>' +
        formatearFecha(b.fecha) + '</td></tr>';
    }).join('');
  }

  $('btnIrAdmin').addEventListener('click', function () {
    pintarAdmin();
    $('resultadoSorteo').innerHTML = '';
    mostrar('vistaAdmin');
  });

  $('btnSortear').addEventListener('click', function () {
    var lista = listaBoletos();
    var caja = $('resultadoSorteo');
    if (!lista.length) {
      caja.innerHTML = '<div class="caja libre"><p>No hay boletos registrados para sortear.</p></div>';
      return;
    }
    var ganador = lista[Math.floor(Math.random() * lista.length)];
    caja.innerHTML = '<div class="caja ok"><p><strong>Boleto ganador</strong></p>' +
      '<p class="folio-linea">' + ganador.folio + '</p>' +
      '<p>' + escapar(ganador.nombre || 'Participante sin nombre') +
      (ganador.contacto ? ' — ' + escapar(ganador.contacto) : '') + '</p></div>';
  });

  $('btnExportar').addEventListener('click', function () {
    var lista = listaBoletos();
    if (!lista.length) { return; }
    var comilla = function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; };
    var filas = [['folio', 'numero', 'nombre', 'contacto', 'fecha'].join(',')];
    lista.forEach(function (b) {
      filas.push([b.folio, b.numero, b.nombre, b.contacto, b.fecha].map(comilla).join(','));
    });
    var blob = new Blob(['\ufeff' + filas.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    guardarArchivo('boletos-' + PREFIJO + '-' + SERIE + '.csv', blob);
  });

  // Borrado en dos pasos: el primer clic pide confirmación en el propio botón.
  var borradoPendiente = null;

  function reponerBotonBorrar(boton) {
    borradoPendiente = null;
    boton.textContent = 'Borrar todo';
    boton.classList.remove('peligro');
  }

  $('btnBorrar').addEventListener('click', function () {
    var boton = $('btnBorrar');
    if (borradoPendiente === null) {
      boton.textContent = 'Confirmar borrado';
      boton.classList.add('peligro');
      borradoPendiente = setTimeout(function () { reponerBotonBorrar(boton); }, 6000);
      return;
    }
    clearTimeout(borradoPendiente);
    reponerBotonBorrar(boton);
    try { localStorage.removeItem(CLAVE); } catch (e) { /* nada que hacer */ }
    pintarAdmin();
    $('resultadoSorteo').innerHTML =
      '<div class="caja libre"><p>Se borraron los boletos de este dispositivo.</p></div>';
  });

  // ------------------------------------------------------------------
  // Arranque
  // ------------------------------------------------------------------
  function iniciar() {
    $('tituloRifa').textContent = CFG.nombre || 'Rifa';
    $('etiquetaOrganizador').textContent = CFG.organizador || '';
    document.title = CFG.nombre || 'Rifa';
    $('infoPremio').textContent = CFG.premio || '';
    $('infoSorteo').textContent = 'Sorteo: ' + formatearFechaSorteo();
    $('rangoMin').textContent = MIN;
    $('rangoMax').textContent = MAX;
    $('numero').min = MIN;
    $('numero').max = MAX;
    $('folioBuscar').placeholder = armarFolio(Math.min(MAX, 734)) + ' o 734';

    var base = urlPagina();
    if (base) {
      pintarQR($('qrAcceso'), base, 392);
      $('urlAcceso').textContent = base;
    } else {
      $('qrAcceso').textContent = 'Publica la página (o define urlBase en config.js) para generar el QR de acceso.';
      $('qrAcceso').classList.remove('qr');
    }

    var params = new URLSearchParams(location.search);
    var folioParam = params.get('folio') || params.get('f');
    if (folioParam) {
      var numero = extraerNumero(folioParam);
      var boleto = numero === null ? null : leerBoletos()[numero];
      if (boleto) {
        mostrarBoleto(boleto, false);
      } else {
        $('folioBuscar').value = folioParam;
        verificar(folioParam);
        mostrar('vistaVerificar');
      }
      return;
    }
    if (params.get('admin')) {
      pintarAdmin();
      mostrar('vistaAdmin');
      return;
    }
    mostrar('vistaRegistro');
  }

  iniciar();
})();
