/* =============================================================================
   YU Constructora · Lógica del sitio
   Autor: Dr. Mauricio Rodríguez Herrera
   ============================================================================= */
(function () {
  'use strict';

  var WA_NUMBER = '573046557120';
  /* Marca de origen para Sofy, el asistente del WhatsApp de la empresa. Es la
     misma forma que escribe tools/build-i18n.js (waCompose): saludo, la marca
     sola en su párrafo y luego el cuerpo. Lo que teclea el visitante pasa por
     sinMarca, para que la marca no salga dos veces aunque alguien la escriba. */
  var WA_TAG = '[YU-WEB]';
  var SUPPORTED = ['es', 'en', 'pt', 'fr', 'de'];
  var DICT = window.YU_I18N || {};
  var lang = 'es';

  /*
    Las páginas de idioma viven en subcarpetas (/en/, /pt/), así que las rutas
    que arma el guion deben partir de la raíz del sitio y no de la página actual.
    La deducimos de la ruta de este mismo archivo.
  */
  var ASSET_BASE = (function () {
    var s = document.currentScript;
    if (s && s.src) return s.src.replace(/assets\/js\/app\.js(?:[?#].*)?$/, '');
    return '';
  })();

  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  // requestIdleCallback no existe en Safari anterior a 17.4
  var idle = window.requestIdleCallback ? window.requestIdleCallback.bind(window)
    : function (f) { return setTimeout(f, 1); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };

  /* ---------------------------------------------------------------- Tema -- */
  function setTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem('yu-theme', t); } catch (e) {}
  }

  var themeBtn = $('#themeBtn');
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var current = document.documentElement.getAttribute('data-theme');
      setTheme(current === 'dark' ? 'light' : 'dark');
    });
  }

  /* ------------------------------------------------------------- Idiomas -- */
  function t(key) {
    var table = DICT[lang] || DICT.es || {};
    return Object.prototype.hasOwnProperty.call(table, key) ? table[key] : ((DICT.es || {})[key] || '');
  }

  /*
    Cada idioma se sirve como página estática propia (/, /en/, /pt/), de modo que
    los buscadores indexan HTML ya traducido en lugar de texto que cambia por JS.
    Aquí solo se lee el idioma del documento para los textos que genera el guion
    (mensaje del cotizador, títulos de la galería y avisos del formulario).
  */
  function readLang() {
    var l = (document.documentElement.lang || 'es').slice(0, 2).toLowerCase();
    return SUPPORTED.indexOf(l) > -1 ? l : 'es';
  }

  var langBox = $('#lang');
  var langBtn = $('#langBtn');
  if (langBtn && langBox) {
    langBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = langBox.classList.toggle('is-open');
      langBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    document.addEventListener('click', function () {
      langBox.classList.remove('is-open');
      langBtn.setAttribute('aria-expanded', 'false');
    });
    langBox.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        langBox.classList.remove('is-open');
        langBtn.setAttribute('aria-expanded', 'false');
        langBtn.focus();
      }
    });
  }

  /* -------------------------------------------------------- Menú y scroll -- */
  var header = $('#header');
  var burger = $('#burger');
  var mobileNav = $('#mobileNav');
  var toTop = $('#toTop');

  if (burger && mobileNav) {
    var setMenu = function (open) {
      mobileNav.classList.toggle('is-open', open);
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
      burger.setAttribute('aria-label', t(open ? 'a11y.menuClose' : 'a11y.menu'));
      document.body.classList.toggle('is-locked', open);
      burger.querySelector('use').setAttribute('href', open ? '#i-close' : '#i-menu');
      if (open) mobileNav.scrollTop = 0;
    };

    burger.addEventListener('click', function () {
      setMenu(!mobileNav.classList.contains('is-open'));
    });
    $$('a', mobileNav).forEach(function (a) {
      a.addEventListener('click', function () { setMenu(false); });
    });
    /* Escape cierra y devuelve el foco al botón, como cualquier diálogo. */
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && mobileNav.classList.contains('is-open')) {
        setMenu(false);
        burger.focus();
      }
    });
    /*
      Al pasar a escritorio el botón desaparece: si el menú se quedara abierto,
      el cuerpo seguiría bloqueado y la página no se podría desplazar.
    */
    window.addEventListener('resize', function () {
      if (mobileNav.classList.contains('is-open') && getComputedStyle(burger).display === 'none') {
        setMenu(false);
      }
    });
  }

  function onScroll() {
    var y = window.scrollY || window.pageYOffset;
    if (header) header.classList.toggle('is-stuck', y > 12);
    if (toTop) toTop.classList.toggle('is-visible', y > 600);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  /* Leer scrollY mientras el guion arranca obliga a calcular estilos y
     maquetación de toda la página en ese momento (Lighthouse lo marcaba como
     «forced reflow»). Se lee después del primer fotograma, cuando ya están. */
  requestAnimationFrame(function () { setTimeout(onScroll, 0); });

  if (toTop) {
    toTop.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  /* ------------------------------------------------- Enlace activo del menú */
  /*
    En las páginas secundarias los enlaces del menú apuntan a la portada
    ("../#servicios"), que no es un selector CSS válido: pasárselo a
    querySelector lanza una excepción y detendría el resto del guion. Solo se
    consultan los que son anclas de esta misma página.
  */
  var navLinks = $$('#nav a');
  var sections = navLinks
    .map(function (a) {
      var href = a.getAttribute('href') || '';
      return href.charAt(0) === '#' && href.length > 1 ? document.querySelector(href) : null;
    })
    .filter(Boolean);

  if ('IntersectionObserver' in window && sections.length) {
    var navObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        navLinks.forEach(function (a) {
          a.classList.toggle('is-active', a.getAttribute('href') === '#' + en.target.id);
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach(function (s) { navObs.observe(s); });
  }

  /* ----------------------------------------------------- Aparición suave -- */
  if ('IntersectionObserver' in window) {
    var revObs = new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add('is-in');
        obs.unobserve(en.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    $$('.reveal').forEach(function (el) { revObs.observe(el); });
  } else {
    $$('.reveal').forEach(function (el) { el.classList.add('is-in'); });
  }

  /* --------------------------------------------------- Carrusel del héroe -- */
  var heroImgs = $$('.hero__media img');
  var heroDots = $$('#heroDots button');
  var heroIx = 0;
  var heroTimer = null;

  /*
    Activa una diapositiva aplazada. El srcset del <source> debe escribirse
    ANTES que el src del <img>: el navegador resuelve <picture> en cuanto la
    imagen recibe una fuente, así que al revés ya habría elegido el JPEG y la
    variante WebP no se usaría.
  */
  function heroLoad(img) {
    if (!img || img.src) return;
    var pic = img.parentNode;
    if (pic && pic.tagName === 'PICTURE') {
      $$('source[data-srcset]', pic).forEach(function (s) {
        s.setAttribute('srcset', s.getAttribute('data-srcset'));
        s.removeAttribute('data-srcset');
      });
    }
    if (img.dataset.src) img.src = img.dataset.src;
  }

  function heroGo(i) {
    if (!heroImgs.length) return;
    heroIx = (i + heroImgs.length) % heroImgs.length;
    heroImgs.forEach(function (img, n) {
      if (n === heroIx) heroLoad(img);
      img.classList.toggle('is-active', n === heroIx);
    });
    heroDots.forEach(function (d, n) { d.setAttribute('aria-current', n === heroIx ? 'true' : 'false'); });

    /*
      La siguiente diapositiva se precarga cuando el navegador esté ocioso, no
      a la vez que la actual: si las dos peticiones salen juntas compiten por
      el ancho de banda con lo que el visitante sí está viendo.
    */
    idle(function () { heroLoad(heroImgs[(heroIx + 1) % heroImgs.length]); });
  }

  function heroPlay() {
    if (heroTimer) clearInterval(heroTimer);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    heroTimer = setInterval(function () { heroGo(heroIx + 1); }, 6500);
  }

  heroDots.forEach(function (d, n) {
    d.addEventListener('click', function () { heroGo(n); heroPlay(); });
  });

  /*
    El carrusel arranca cuando la página ha terminado de cargar y el navegador
    queda ocioso, no a los 4 s de reloj: ese número fijo caía justo dentro de
    la ventana del LCP y ponía a bajar la segunda y la tercera fotografía
    mientras el teléfono aún estaba pintando la primera.
    Con ahorro de datos o con red 2G no arranca solo; los puntos siguen ahí
    para quien quiera pasar las fotos a mano.
  */
  /*
    Diciembre de 2026: la primera foto se queda 6 s completos después del load
    (antes, 0,6 s). Ese medio segundo ponía a bajar la segunda foto mientras el
    teléfono aún terminaba de pintar, y Lighthouse la medía como LCP. Con
    movimiento reducido no hay pase automático: solo los puntos.
  */
  if (heroImgs.length > 1 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    var con = navigator.connection;
    var ahorra = con && (con.saveData || /(^|-)2g$/.test(con.effectiveType || ''));
    if (!ahorra) {
      var arranca = function () { idle(function () { heroGo(1); heroPlay(); }); };
      if (document.readyState === 'complete') setTimeout(arranca, 6000);
      else window.addEventListener('load', function () { setTimeout(arranca, 6000); });
    }
  }

  /* -------------------------------------------------- Filtros de proyectos -- */
  var filterBtns = $$('#filters button');
  var projectEls = $$('#projects .project');

  filterBtns.forEach(function (b) {
    b.addEventListener('click', function () {
      var f = b.getAttribute('data-filter');
      filterBtns.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      projectEls.forEach(function (p) {
        p.classList.toggle('is-hidden', f !== 'all' && p.getAttribute('data-cat') !== f);
      });
    });
  });

  /* ------------------------------------------------------ Visor de galería -- */
  var lb = $('#lightbox');
  var lbImg = $('#lbImg');
  var lbTitle = $('#lbTitle');
  var lbMeta = $('#lbMeta');
  var lbThumbs = $('#lbThumbs');
  var lbState = { imgs: [], i: 0, key: '', loc: '' };
  var lastFocus = null;

  /*
    Las fotos del visor se piden en WebP (variante de 1280 px, en torno a la
    mitad de peso). Si el navegador no la trae —formato no soportado o archivo
    ausente porque la foto es nueva y no se ha generado— se cae al .jpg
    original. Se marca el nodo para no reintentar en bucle.
  */
  function swapToJpeg(img) {
    // Al cerrar el visor se vacía el src, y eso también dispara "error".
    if (img.dataset.fallback === 'done' || !/-(?:640|1280)\.webp$/.test(img.src)) return;
    img.dataset.fallback = 'done';
    img.src = img.src.replace(/-(?:640|1280)\.webp$/, '.jpg');
  }

  function lbRender() {
    if (!lbState.imgs.length) return;
    delete lbImg.dataset.fallback;
    lbImg.src = lbState.imgs[lbState.i];
    lbImg.alt = lbState.title + ' — ' + (lbState.i + 1) + '/' + lbState.imgs.length;
    lbTitle.textContent = lbState.title;
    lbMeta.textContent = lbState.loc + ' · ' + (lbState.i + 1) + '/' + lbState.imgs.length;
    $$('button', lbThumbs).forEach(function (b, n) {
      b.setAttribute('aria-current', n === lbState.i ? 'true' : 'false');
    });
  }

  /*
    dir, title y start son para las galerías que no son obras —las casas en
    venta—: carpeta de las fotos, título ya traducido y foto con la que abrir.
    Sin ellos se comporta como siempre con las obras del portafolio.
  */
  function lbOpen(slug, count, key, loc, dir, title, start) {
    lbState.imgs = [];
    lbState.thumbs = [];
    for (var i = 1; i <= count; i++) {
      var base = ASSET_BASE + 'assets/img/' + (dir || 'proyectos') + '/' + slug + '-' + i;
      lbState.imgs.push(base + '-1280.webp');
      // La tira de miniaturas se pinta a 74 px: pedirlas a 1280 costaba ~0,9 MB
      // en el primer toque de una obra de seis fotografías.
      lbState.thumbs.push(base + '-640.webp');
    }
    lbState.i = Math.min(Math.max(start || 0, 0), count - 1);
    lbState.key = key;
    lbState.title = title || t('prj.' + key + '.t');
    lbState.loc = loc;

    lbThumbs.innerHTML = '';
    lbState.thumbs.forEach(function (src, n) {
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-label', String(n + 1));
      var im = document.createElement('img');
      im.addEventListener('error', function () { swapToJpeg(im); });
      // loading ANTES que src: al revés la descarga ya se ha disparado
      im.loading = 'lazy';
      im.alt = '';
      im.src = src;
      b.appendChild(im);
      b.addEventListener('click', function () { lbState.i = n; lbRender(); });
      lbThumbs.appendChild(b);
    });

    lastFocus = document.activeElement;
    lb.classList.add('is-open');
    document.body.classList.add('is-locked');
    lbRender();
    $('#lbClose').focus();
  }

  function lbClose() {
    lb.classList.remove('is-open');
    document.body.classList.remove('is-locked');
    lbImg.removeAttribute('src');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  projectEls.forEach(function (p) {
    p.addEventListener('click', function (e) {
      /*
        La tarjeta abre el visor, pero también contiene el enlace a la página de
        la obra. Sin esta comprobación, pulsar el enlace dispararía las dos
        cosas: se abriría la galería y acto seguido el navegador cambiaría de
        página, dejando el visor abierto al volver atrás.
      */
      if (e.target.closest && e.target.closest('a')) return;

      var locEl = $('.project__loc span', p);
      lbOpen(
        p.getAttribute('data-slug'),
        parseInt(p.getAttribute('data-count'), 10) || 1,
        p.getAttribute('data-key'),
        locEl ? locEl.textContent : ''
      );
    });
  });

  /*
    Galerías de las casas en venta: la foto grande, las de al lado y el botón
    «Ver las N fotos» abren el visor en la foto que se tocó.
  */
  if (lb) {
    $$('.js-gallery').forEach(function (g) {
      g.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('[data-i]') : null;
        if (!b || !g.contains(b)) return;
        lbOpen(
          g.getAttribute('data-slug'),
          parseInt(g.getAttribute('data-count'), 10) || 1,
          '',
          g.getAttribute('data-loc') || '',
          g.getAttribute('data-dir') || 'proyectos',
          g.getAttribute('data-title') || '',
          parseInt(b.getAttribute('data-i'), 10) || 0
        );
      });
    });
  }

  if (lb) {
    lbImg.addEventListener('error', function () { swapToJpeg(lbImg); });
    $('#lbClose').addEventListener('click', lbClose);
    $('#lbPrev').addEventListener('click', function () {
      lbState.i = (lbState.i - 1 + lbState.imgs.length) % lbState.imgs.length;
      lbRender();
    });
    $('#lbNext').addEventListener('click', function () {
      lbState.i = (lbState.i + 1) % lbState.imgs.length;
      lbRender();
    });
    /*
      Se cierra tocando el marco negro. Se incluye .lightbox__stage porque en
      Safari de iOS el toque sobre una zona sin nada interactivo no siempre
      llega hasta el contenedor exterior.
    */
    lb.addEventListener('click', function (e) {
      if (e.target === lb || (e.target.classList && e.target.classList.contains('lightbox__stage'))) lbClose();
    });
    document.addEventListener('keydown', function (e) {
      if (!lb.classList.contains('is-open')) return;
      if (e.key === 'Escape') lbClose();
      if (e.key === 'ArrowLeft') { lbState.i = (lbState.i - 1 + lbState.imgs.length) % lbState.imgs.length; lbRender(); }
      if (e.key === 'ArrowRight') { lbState.i = (lbState.i + 1) % lbState.imgs.length; lbRender(); }
    });
  }

  /* ---------------------------------------------------- Cotizador rápido --- */
  var quoteForm = $('#quoteForm');
  var quotePreview = $('#quotePreview');
  var quoteSend = $('#quoteSend');

  // Cada pregunta puede ser un grupo de botones o una lista desplegable.
  function pick(name, prefix) {
    if (!quoteForm) return '';
    var el = quoteForm.querySelector('input[name="' + name + '"]:checked')
      || quoteForm.querySelector('select[name="' + name + '"]');
    return el && el.value ? t(prefix + el.value) : '';
  }

  // Quita también variantes tecleadas a mano: [yu-web], [ YU-WEB ], [YU‑WEB]…
  var WA_TAG_RE = /[ \t]*\[\s*yu\s*[-‐‑–—_ ]?\s*web\s*\][ \t]*/gi;
  function sinMarca(s) { return String(s == null ? '' : s).replace(WA_TAG_RE, ' ').trim(); }
  function waText(body) { return t('wa.hello') + '\n\n' + WA_TAG + '\n\n' + sinMarca(body); }

  function buildQuote() {
    var lines = [t('wa.hello'), '', WA_TAG, '', t('quote.msgIntro'), ''];
    var tipo = pick('tipo', 'quote.type');
    var estado = pick('estado', 'quote.stage');
    var inicio = pick('inicio', 'quote.when');
    var vive = pick('vive', 'quote.live');
    var area = ($('#qArea') || {}).value;
    var city = sinMarca(($('#qCity') || {}).value);
    var name = sinMarca(($('#qName') || {}).value);
    var detail = sinMarca(($('#qDetail') || {}).value);

    if (tipo) lines.push('• ' + t('quote.msgType') + ': ' + tipo);
    if (area) lines.push('• ' + t('quote.msgArea') + ': ' + area + ' m²');
    if (city) lines.push('• ' + t('quote.msgCity') + ': ' + city);
    if (vive) lines.push('• ' + t('quote.msgLive') + ': ' + vive);
    if (estado) lines.push('• ' + t('quote.msgStage') + ': ' + estado);
    if (inicio) lines.push('• ' + t('quote.msgWhen') + ': ' + inicio);
    if (name) lines.push('• ' + t('quote.msgName') + ': ' + name);
    if (detail) lines.push('• ' + t('quote.msgDetail') + ': ' + detail);

    // Sin ningún dato todavía, «…con estos datos:» quedaría colgando: se envía
    // el mensaje principal de cotización, el mismo del botón flotante.
    if (lines.length === 6) return waText(t('wa.quote'));
    return lines.join('\n');
  }

  /* Tipo de obra en un nombre estable para la analítica, igual en los cinco
     idiomas (el texto visible cambia; el informe de GA4 no debe partirse). */
  var QUOTE_TYPES = { 1: 'obra_nueva', 2: 'remodelacion', 3: 'infraestructura', 4: 'mantenimiento',
    5: 'consultoria', 6: 'sismo', 7: 'arreglo_pequeno', 8: 'casa_campestre' };
  function quoteType() {
    var el = quoteForm && quoteForm.querySelector('input[name="tipo"]:checked');
    return el ? (QUOTE_TYPES[el.value] || el.value) : '';
  }

  function updateQuote() {
    if (!quoteForm || !quotePreview || !quoteSend) return;
    var msg = buildQuote();
    quotePreview.textContent = msg;
    quoteSend.href = 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(msg);
  }

  if (quoteForm) {
    quoteForm.addEventListener('input', updateQuote);
    quoteForm.addEventListener('change', updateQuote);
    /* «Solo estoy explorando»: además del WhatsApp, las dos guías que más
       resuelven a esa altura, para no perder el contacto. */
    var explore = $('#quoteExplore');
    var whenSel = $('#qWhen');
    if (explore && whenSel) {
      whenSel.addEventListener('change', function () {
        explore.hidden = whenSel.value !== '4';
        if (!explore.hidden) track('quote_exploring', { page_path: location.pathname });
      });
    }
    quoteForm.addEventListener('submit', function (e) { e.preventDefault(); });
  }

  /* ------------------------------------------------------------- Medición --
     Un único evento de conversión para todo el sitio: generate_lead, el que GA4
     reconoce como «cliente potencial» y el que se importa a Google Ads. Lo que
     cambia entre un WhatsApp, una llamada o un formulario va en sus parámetros
     (method, lead_location, project_type), no en eventos distintos: así hay una
     sola conversión clave que marcar y comparar. Ver docs/medicion.md.

     Si la analítica no carga —o la bloquea el navegador— nada de esto falla:
     la medición jamás puede interrumpir un contacto. */
  function track(evento, detalle) {
    try {
      if (typeof window.yuLoadGA === 'function') window.yuLoadGA();
      if (typeof window.gtag === 'function') window.gtag('event', evento, detalle || {});
    } catch (e) { /* la medición jamás debe interrumpir al visitante */ }
  }

  /* Origen de la visita. Se guarda la PRIMERA entrada de la sesión y solo se
     reemplaza si llega una nueva visita etiquetada (otro anuncio, otra
     campaña). Va en sessionStorage: muere al cerrar la pestaña y no es una
     cookie. Nunca guarda datos personales: solo de dónde vino la visita. */
  var ORIGIN_KEY = 'yu-origen';
  var origin = (function () {
    var o = null;
    try { o = JSON.parse(sessionStorage.getItem(ORIGIN_KEY) || 'null'); } catch (e) {}
    var q = null;
    try { q = new URLSearchParams(location.search); } catch (e) {}
    var get = function (k) { return q ? String(q.get(k) || '').replace(/[\r\n[\]]/g, '').slice(0, 100) : ''; };
    var fresh = {
      utm_source: get('utm_source'), utm_medium: get('utm_medium'), utm_campaign: get('utm_campaign'),
      gclid: get('gclid'), fbclid: get('fbclid')
    };
    if (!o || fresh.utm_source || fresh.gclid || fresh.fbclid) {
      var ref = '';
      try {
        var r = document.referrer ? new URL(document.referrer) : null;
        if (r && r.host !== location.host) ref = r.host.replace(/^www\./, '');
      } catch (e) {}
      fresh.landing = location.pathname;
      fresh.referrer = ref;
      o = fresh;
      try { sessionStorage.setItem(ORIGIN_KEY, JSON.stringify(o)); } catch (e) {}
    }
    return o || {};
  })();

  /* «google/cpc · campaña · página-de-entrada», corto y legible para quien
     contesta el WhatsApp. Sin parámetros se deduce del referrer. */
  function originLabel() {
    var o = origin, src = o.utm_source, med = o.utm_medium;
    if (!src) {
      var h = o.referrer || '';
      var se = /(?:^|\.)(google|bing|yahoo|duckduckgo|ecosia|yandex)\./.exec(h);
      if (o.gclid) { src = 'google'; med = 'cpc'; }
      else if (o.fbclid) { src = 'facebook'; med = 'social'; }
      else if (se) { src = se[1]; med = 'organic'; }
      else if (/facebook|instagram|tiktok|linkedin|youtube|whatsapp|(^|\.)t\.co$|(^|\.)x\.com$/.test(h)) { src = h; med = 'social'; }
      else if (/chatgpt|openai|perplexity|copilot|gemini|claude/.test(h)) { src = h; med = 'ia'; }
      else if (h) { src = h; med = 'referral'; }
      else { src = 'directo'; }
    }
    var parts = [src + (med ? '/' + med : '')];
    if (o.utm_campaign) parts.push(o.utm_campaign);
    parts.push((o.landing || '/').replace(/\/+$/, '').split('/').pop() || 'inicio');
    return parts.join(' · ').replace(/[\r\n[\]]/g, '');
  }

  /* Añade al final del mensaje de WhatsApp una línea con el origen. No lleva
     la palabra YU-WEB: la marca de Sofy sigue saliendo una sola vez. En la
     línea de ventas la marca [YU-WEB-VENTAS] tiene que seguir siendo lo último,
     así que el origen se mete justo antes. */
  var ORIGIN_LINE = '[origen: ';
  function withOrigin(href) {
    var m = /^(https:\/\/wa\.me\/\d+)\?text=([^#]*)$/.exec(href);
    if (!m) return href;
    try {
      var txt = decodeURIComponent(m[2]);
      if (txt.indexOf(ORIGIN_LINE) > -1) return href;
      var line = ORIGIN_LINE + originLabel() + ']';
      var sales = /\n*\[YU-WEB-VENTAS\]\s*$/;
      txt = sales.test(txt) ? txt.replace(sales, '\n\n' + line + '\n\n[YU-WEB-VENTAS]') : txt + '\n\n' + line;
      return m[1] + '?text=' + encodeURIComponent(txt);
    } catch (e) { return href; }
  }

  /* Dónde estaba el botón. En la portada, el id de la sección (con nombres
     legibles para las principales); en las demás páginas, «pagina:<id>». */
  var SECTION_NAMES = { inicio: 'hero', 'post-sismo': 'sismo', venta: 'casas', cotizar: 'cotizador' };
  var PAGE_ID = document.documentElement.getAttribute('data-pid') || 'home';
  function leadLocation(el) {
    var tagged = el.closest('[data-lead-loc]');
    if (tagged) return tagged.getAttribute('data-lead-loc');
    if (el.closest('.fab-wa')) return 'flotante';
    if (el.closest('.mbar')) return 'barra_movil';
    if (el.closest('.sale-bar')) return 'barra_venta';
    if (el.closest('.footer')) return 'footer';
    if (el.closest('.mobile-nav')) return 'menu';
    if (el.closest('.header')) return 'cabecera';
    var sec = el.closest('section[id]');
    if (PAGE_ID !== 'home') return 'pagina:' + PAGE_ID;
    return sec ? (SECTION_NAMES[sec.id] || sec.id) : 'contenido';
  }

  /* Tipo de obra que se deduce del botón: data-wa dice el motivo del mensaje
     (sismo, menores, quote…); en páginas de servicio u obra, la propia página. */
  function projectType(a) {
    // data-lead-type manda (la calculadora lo actualiza con el tipo elegido).
    var k = a.getAttribute('data-lead-type') || a.getAttribute('data-wa') || '';
    if (k === 'servicio' || k === 'obra' || k === 'cobertura') return PAGE_ID;
    return k;
  }

  var lastLead = { key: '', at: 0 };
  function trackLead(method, where, extra) {
    // Un doble toque no son dos clientes.
    var key = method + '|' + where;
    var now = Date.now();
    if (key === lastLead.key && now - lastLead.at < 2000) return;
    lastLead = { key: key, at: now };

    var p = {
      method: method,
      lead_location: where,
      page_path: location.pathname,
      page_lang: lang,
      transport_type: 'beacon'
    };
    if (extra) for (var k in extra) if (extra[k] != null && extra[k] !== '') p[k] = extra[k];
    track('generate_lead', p);
    try { if (typeof window.fbq === 'function') window.fbq('track', 'Lead', { content_category: p.project_type || method }); } catch (e) {}
  }
  window.yuTrackLead = trackLead;

  /* Un solo oyente en el documento, en fase de captura: capta también los
     enlaces que el guion crea después (visor, rescate del formulario, modal). */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var href = a.getAttribute('href') || '';
    var where = leadLocation(a);
    if (href.indexOf('wa.me/') > -1) {
      a.setAttribute('href', withOrigin(href));
      if (a.id === 'quoteSend') {
        trackLead('whatsapp', 'cotizador', { project_type: quoteType() });
      } else {
        trackLead('whatsapp', where, { project_type: projectType(a), m2: a.getAttribute('data-m2') || '' });
      }
    } else if (href.indexOf('tel:') === 0) {
      trackLead('phone', where);
    } else if (href.indexOf('mailto:') === 0) {
      trackLead('email', where);
    } else if (a.getAttribute('data-lead') === 'directions') {
      trackLead('directions', where);
    }
  }, true);

  /* ------------------------------------------- Consentimiento de cookies --
     Ley 1581 de 2012: Google Analytics y, en el futuro, la publicidad solo
     escriben cookies si la persona acepta. El estado por defecto (todo
     denegado) lo fija el fragmento del <head> con Consent Mode v2 antes de que
     cargue gtag.js; aquí solo se pregunta y se actualiza. */
  var CONSENT_KEY = 'yu-consent';
  /* TODO-YU: ID del Meta Pixel (Administrador de eventos de Meta → Orígenes de
     datos). Mientras esté vacío el píxel no existe: no se descarga nada de
     Meta. Con el ID, solo se carga si la persona aceptó las cookies, y cada
     generate_lead envía también el evento Lead de Meta. */
  var META_PIXEL_ID = '';
  /* TODO-YU: poner en true el día que se use publicidad con remarketing (Meta
     Pixel o audiencias de Google Ads). Antes hay que actualizar el texto del
     aviso (ck.text en tools/i18n.js) y la política de datos para mencionarla.
     Al activarlo, «Aceptar» pasa a guardar «ads» y a quien solo había aceptado
     la analítica se le vuelve a preguntar. */
  var ADS_ENABLED = false;

  function getConsent() { try { return localStorage.getItem(CONSENT_KEY) || ''; } catch (e) { return ''; } }

  function loadMetaPixel() {
    if (!META_PIXEL_ID || window.fbq) return;
    /* eslint-disable */
    !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    /* eslint-enable */
    window.fbq('init', META_PIXEL_ID);
    window.fbq('track', 'PageView');
  }

  function applyConsent(v) {
    var an = (v === 'all' || v === 'ads') ? 'granted' : 'denied';
    var ad = v === 'ads' ? 'granted' : 'denied';
    try {
      if (typeof window.gtag === 'function') {
        window.gtag('consent', 'update', { ad_storage: ad, ad_user_data: ad, ad_personalization: ad, analytics_storage: an });
      }
    } catch (e) {}
    if (v === 'ads') loadMetaPixel();
  }

  function consentBanner() {
    var old = $('.ck');
    if (old) old.parentNode.removeChild(old);
    var box = document.createElement('div');
    box.className = 'ck';
    box.setAttribute('role', 'region');
    box.setAttribute('aria-label', t('ck.label'));

    var p = document.createElement('p');
    p.textContent = t('ck.text') + ' ';
    var pol = $('a[data-page="privacidad"]');
    var more = document.createElement('a');
    more.href = pol ? pol.getAttribute('href') : '#';
    more.textContent = t('ck.more');
    p.appendChild(more);

    var row = document.createElement('div');
    row.className = 'ck__btns';
    [['none', 'ck.reject', 'btn btn--ghost btn--sm'], [ADS_ENABLED ? 'ads' : 'all', 'ck.accept', 'btn btn--brand btn--sm']].forEach(function (o) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = o[2];
      b.textContent = t(o[1]);
      b.addEventListener('click', function () {
        try { localStorage.setItem(CONSENT_KEY, o[0]); } catch (e) {}
        applyConsent(o[0]);
        box.parentNode.removeChild(box);
      });
      row.appendChild(b);
    });
    box.appendChild(p);
    box.appendChild(row);
    document.body.appendChild(box);
  }

  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('[data-consent-open]')) consentBanner();
  });

  /* ------------------------------------------------------------- Mapa -- */
  /*
    El mapa de Google se carga solo cuando alguien lo pide. Mientras tanto no
    sale ni una petición hacia Google, que es lo que promete la política de
    datos del sitio, y la portada se ahorra el marco más pesado que tenía.
  */
  var mapAsk = $('#mapAsk');
  if (mapAsk) {
    mapAsk.addEventListener('click', function () {
      var f = document.createElement('iframe');
      f.src = mapAsk.getAttribute('data-map');
      f.loading = 'lazy';
      f.referrerPolicy = 'origin';
      f.title = mapAsk.getAttribute('aria-label') || '';
      f.setAttribute('allowfullscreen', '');
      mapAsk.parentNode.replaceChild(f, mapAsk);
      track('mapa', { origen: 'cobertura' });
    });
  }

  /* ------------------------------------- Validación accesible del formulario --
     Los globos nativos del navegador desaparecen solos, no siempre los anuncia
     el lector de pantalla y no se pueden traducir. Aquí cada error queda escrito
     debajo de su campo, enlazado con aria-describedby y marcado con
     aria-invalid, y el foco va al primero que falta. */
  function fieldError(input, msg) {
    var id = input.id + 'Err';
    var p = document.getElementById(id);
    if (!p) {
      p = document.createElement('p');
      p.id = id;
      p.className = 'field-err';
      if (input.type === 'checkbox') {
        var lab = input.closest('label');
        lab.parentNode.insertBefore(p, lab.nextSibling);
      } else {
        (input.closest('.field') || input.parentNode).appendChild(p);
      }
    }
    var described = (input.getAttribute('aria-describedby') || '').split(' ').filter(function (x) { return x && x !== id; });
    if (msg) {
      p.textContent = msg;
      p.hidden = false;
      input.setAttribute('aria-invalid', 'true');
      described.push(id);
    } else {
      p.textContent = '';
      p.hidden = true;
      input.removeAttribute('aria-invalid');
    }
    if (described.length) input.setAttribute('aria-describedby', described.join(' '));
    else input.removeAttribute('aria-describedby');
  }

  function validateContact() {
    var checks = [
      ['#cName', function (v) { return v.trim().length >= 2 ? '' : t('form.errName'); }],
      ['#cPhone', function (v) { return (v.match(/\d/g) || []).length >= 7 ? '' : t('form.errPhone'); }],
      ['#cEmail', function (v, el) { return v.trim() && !el.validity.typeMismatch ? '' : t('form.errEmail'); }],
      ['#cMsg', function (v) { return v.trim().length >= 3 ? '' : t('form.errMsg'); }],
      ['#cConsent', function (v, el) { return el.checked ? '' : t('form.consentErr'); }]
    ];
    var first = null;
    checks.forEach(function (c) {
      var el = $(c[0]);
      if (!el) return;
      var msg = c[1](el.value || '', el);
      fieldError(el, msg);
      if (msg && !first) first = el;
    });
    return first;
  }

  /* ------------------------------------------------ Formulario de contacto -- */
  var contactForm = $('#contactForm');
  var formStatus = $('#formStatus');
  var contactSubmit = $('#contactSubmit');

  if (contactForm) {
    // Los campos ocultos llevan el origen también si alguien envía el
    // formulario sin JavaScript (FormSubmit acepta el envío clásico).
    $$('input[data-origin]', contactForm).forEach(function (i) {
      i.value = i.name === 'origen' ? originLabel() : (origin[i.getAttribute('data-origin')] || '');
    });
    // Tras el primer intento, cada error se corrige en cuanto se corrige el campo.
    ['input', 'change'].forEach(function (ev) {
      contactForm.addEventListener(ev, function () {
        if (contactForm.getAttribute('data-tried')) validateContact();
      });
    });
    contactForm.addEventListener('submit', function (e) {
      e.preventDefault();
      contactForm.setAttribute('data-tried', '1');
      var firstBad = validateContact();
      if (firstBad) {
        formStatus.textContent = t('form.errSummary');
        formStatus.className = 'form-status err';
        firstBad.focus();
        return;
      }

      /*
        Señuelo antispam: el campo está oculto, así que una persona nunca lo
        rellena. Si viene con algo, se finge el envío correcto y no se manda
        nada. Va ANTES de deshabilitar el botón para no dejarlo colgado.
      */
      var honey = contactForm.querySelector('[name="_honey"]');
      if (honey && honey.value) {
        formStatus.textContent = t('form.ok');
        formStatus.className = 'form-status ok';
        contactForm.reset();
        return;
      }

      var label = contactSubmit.querySelector('span');
      var original = label.textContent;
      label.textContent = t('form.sending');
      contactSubmit.disabled = true;
      contactForm.setAttribute('aria-busy', 'true');
      formStatus.textContent = '';
      formStatus.className = 'form-status';

      /*
        Sin límite de tiempo, una conexión mala deja el botón en «Enviando…»
        para siempre y el visitante no ve ni el error ni el número de rescate.
      */
      var ac = ('AbortController' in window) ? new AbortController() : null;
      var corte = setTimeout(function () { if (ac) ac.abort(); }, 12000);

      var opciones = {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          nombre: $('#cName').value,
          telefono: $('#cPhone').value,
          email: $('#cEmail').value,
          mensaje: $('#cMsg').value,
          // Queda constancia del consentimiento en el propio correo: la Ley 1581
          // exige poder probar que el titular autorizó el tratamiento.
          autorizacion: $('#cConsent').checked
            ? 'Autorizó el tratamiento de datos el ' + new Date().toLocaleString('es-CO')
            : 'NO autorizó',
          // El asunto dice de quién es y en qué idioma escribió, y el cuerpo
          // añade la página de origen: con veinte correos iguales en la
          // bandeja no se sabe cuál atender primero ni de dónde salió.
          _subject: 'Solicitud web · '
            + String($('#cName').value).replace(/[\r\n]+/g, ' ').trim().slice(0, 60)
            + ' · ' + (document.documentElement.lang || 'es').toUpperCase(),
          pagina: location.pathname,
          idioma: document.documentElement.lang || 'es',
          // De dónde vino la visita (campos ocultos del formulario): campaña,
          // buscador o red social, y la página por la que entró.
          origen: originLabel(),
          utm_source: origin.utm_source || '',
          utm_medium: origin.utm_medium || '',
          utm_campaign: origin.utm_campaign || '',
          gclid: origin.gclid || '',
          fbclid: origin.fbclid || '',
          pagina_entrada: origin.landing || '',
          referrer: origin.referrer || '',
          _honey: honey ? honey.value : '',
          _template: 'table',
          _captcha: 'false'
        })
      };
      if (ac) opciones.signal = ac.signal;

      /*
        FormSubmit contesta 200 también cuando NO envía nada —por ejemplo, si el
        formulario necesita activarse de nuevo— y lo dice en «success». Antes se
        daba por bueno cualquier 200: el visitante leía «enviado» y el correo no
        llegaba. Pasó tras el cambio de dominio. Ahora solo cuenta success true.
      */
      fetch(contactForm.action, opciones)
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (data) {
          if (!data || String(data.success) !== 'true') throw new Error((data && data.message) || 'sin confirmación');
        })
        .then(function () {
          formStatus.textContent = t('form.ok');
          formStatus.className = 'form-status ok';
          // Quien ya fue cliente puede dejar su reseña desde aquí mismo.
          var g = $('.footer__g');
          if (g) {
            var ask = document.createElement('span');
            ask.className = 'form-status__review';
            ask.textContent = ' ' + t('review.formAsk') + ' ';
            var rv = document.createElement('a');
            rv.href = g.getAttribute('href');
            rv.target = '_blank';
            rv.rel = 'noopener';
            rv.textContent = t('review.cta');
            ask.appendChild(rv);
            formStatus.appendChild(ask);
          }
          contactForm.reset();
          trackLead('form', leadLocation(contactForm), { project_type: 'contacto' });
        })
        .catch(function () {
          formStatus.textContent = t('form.err') + ' ';
          formStatus.className = 'form-status err';
          /*
            El rescate deja de ser una frase y pasa a ser un enlace que ya
            lleva escrito lo que la persona acababa de teclear: si el envío
            falla, no se le pide que lo repita. Se construye con createElement
            y textContent, nunca con innerHTML: el contenido es del visitante.
          */
          var rescate = document.createElement('a');
          rescate.href = 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(waText(
            t('wa.general') + '\n\n'
            + sinMarca($('#cName').value) + ' · ' + sinMarca($('#cPhone').value)
            + (sinMarca($('#cEmail').value) ? ' · ' + sinMarca($('#cEmail').value) : '') + '\n'
            + sinMarca($('#cMsg').value)
          ));
          rescate.target = '_blank';
          rescate.rel = 'noopener';
          rescate.textContent = t('form.errCta');
          // Con forma de botón: es la salida principal cuando el envío falla.
          rescate.className = 'btn btn--brand btn--sm form-status__cta';
          formStatus.appendChild(rescate);
          // Un fallo de envío es una solicitud perdida: interesa tanto o más
          // que un envío correcto, porque avisa de que algo dejó de funcionar.
          track('form_error', { lead_location: leadLocation(contactForm), page_path: location.pathname });
        })
        .finally(function () {
          clearTimeout(corte);
          label.textContent = original;
          contactSubmit.disabled = false;
          contactForm.removeAttribute('aria-busy');
        });
    });
  }


  /* --------------------------------------- Sugerencia de idioma al visitante */
  /*
    Si el navegador no está en español y el visitante nunca ha elegido idioma,
    se ofrece el cambio con un aviso discreto. El contenido servido no cambia:
    solo se propone, para no afectar el posicionamiento en español.
  */
  var OFFERS = {
    en: { text: 'This site is available in English', cta: 'View in English' },
    pt: { text: 'Este site está disponível em português', cta: 'Ver em português' },
    fr: { text: 'Ce site est disponible en français', cta: 'Voir en français' },
    de: { text: 'Diese Website gibt es auch auf Deutsch', cta: 'Auf Deutsch ansehen' }
  };

  function maybeOfferLanguage() {
    if (lang !== 'es') return;
    try { if (localStorage.getItem('yu-lang-hint') === 'off') return; } catch (e) {}

    /*
      Se recorre la lista completa de idiomas del navegador, no solo el primero:
      un holandés con «nl, en» o un suizo con «de-CH, fr» también tienen una
      versión que les sirve. Si el español aparece antes que cualquiera de los
      ofrecidos, no se propone nada: esa persona ya está en su idioma.
    */
    var prefs = navigator.languages && navigator.languages.length
      ? navigator.languages : [navigator.language || 'es'];
    var nav = null;
    for (var i = 0; i < prefs.length; i++) {
      var code = String(prefs[i]).slice(0, 2).toLowerCase();
      if (code === 'es') return;
      if (OFFERS[code]) { nav = code; break; }
    }
    var offer = nav && OFFERS[nav];
    if (!offer) return;

    var link = $('#lang [data-lang="' + nav + '"]');
    if (!link) return;

    var box = document.createElement('div');
    box.className = 'lang-hint';
    box.setAttribute('role', 'status');
    box.innerHTML =
      '<span>' + offer.text + '</span>' +
      '<a class="lang-hint__go" href="' + link.getAttribute('href') + '" hreflang="' + nav + '">' + offer.cta + '</a>' +
      '<button type="button" class="lang-hint__x" aria-label="Close">&times;</button>';
    document.body.appendChild(box);

    function dismiss() {
      box.classList.remove('is-in');
      try { localStorage.setItem('yu-lang-hint', 'off'); } catch (e) {}
      setTimeout(function () { box.remove(); }, 300);
    }

    box.querySelector('.lang-hint__x').addEventListener('click', dismiss);
    setTimeout(function () { box.classList.add('is-in'); }, 1200);
    setTimeout(function () { if (box.isConnected) dismiss(); }, 14000);
  }

  /* ---------------------------------------------------- Reseñas (carrusel) --
    Una fila que se desliza con el dedo o el trackpad; las flechas avanzan de
    tarjeta en tarjeta y se apagan en los extremos.
  */
  var revTrack = $('#revTrack');
  if (revTrack) {
    var revBtns = $$('[data-rev]');
    var revStep = function () {
      var card = revTrack.querySelector('.review');
      var gap = parseFloat(getComputedStyle(revTrack).columnGap) || 16;
      return card ? card.getBoundingClientRect().width + gap : revTrack.clientWidth;
    };
    var revSync = function () {
      var max = revTrack.scrollWidth - revTrack.clientWidth - 2;
      revBtns.forEach(function (b) {
        b.disabled = +b.getAttribute('data-rev') < 0 ? revTrack.scrollLeft <= 2 : revTrack.scrollLeft >= max;
      });
    };
    revBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        revTrack.scrollBy({ left: +b.getAttribute('data-rev') * revStep(), behavior: still ? 'auto' : 'smooth' });
      });
    });
    revTrack.addEventListener('scroll', revSync, { passive: true });
    window.addEventListener('resize', revSync);
    /* Medir anchos al arrancar forzaba una maquetación completa de la página en
       pleno arranque; las flechas pueden esperar a que el navegador esté libre. */
    idle(revSync);
  }

  /* ------------------------------------- Botón de WhatsApp junto al pie --
    Al llegar a la franja inferior se queda en círculo para no tapar los
    enlaces legales.
  */
  var fab = $('.fab-wa');
  var footBar = $('.footer__bottom');
  if (fab && footBar && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      fab.classList.toggle('is-compact', entries[0].isIntersecting);
      document.body.classList.toggle('is-at-footer', entries[0].isIntersecting);
    }, { rootMargin: '0px 0px 40px 0px' }).observe(footBar);
  }

  /*
    Barra fija de la venta (móvil): se retira cuando aparece la franja de
    cierre, que ya tiene su propio botón de WhatsApp, y no vuelve en el pie.
  */
  var saleBand = $('.sale-band');
  if ($('.sale-bar') && saleBand && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      var e = entries[0];
      document.body.classList.toggle('is-past-band', e.isIntersecting || e.boundingClientRect.top < 0);
    }).observe(saleBand);
  }

  /* --------------------------------------------- Agendar visita técnica --
     Modal nativo (<dialog>): atrapa el foco y Escape lo cierra. Arma el mismo
     tipo de mensaje que el cotizador y lo abre en WhatsApp; no envía nada a
     ningún servidor. Cualquier botón con data-visit-open lo abre, y
     data-visit-type="<n>" preselecciona el tipo de obra (página de servicio). */
  var visitDlg = $('#visitDlg');
  var visitForm = $('#visitForm');
  var visitOpener = null;
  var INTL_LOCALE = { es: 'es-CO', en: 'en-US', pt: 'pt-BR', fr: 'fr-FR', de: 'de-DE' };

  function colombiaNow() { return new Date(Date.now() - 5 * 3600e3); } // UTC−5, sin horario de verano

  function visitOpen(btn) {
    var hasDialog = visitDlg && typeof visitDlg.showModal === 'function';
    if (!hasDialog) {
      // Navegador sin <dialog>: directo a WhatsApp con el mensaje general.
      window.location.href = withOrigin('https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(waText(t('wa.quote'))));
      return;
    }
    visitOpener = btn;
    var tomorrow = new Date(colombiaNow().getTime() + 864e5).toISOString().slice(0, 10);
    ['#vD1', '#vD2'].forEach(function (id) { var d = $(id); if (d) d.min = tomorrow; });
    var preset = btn && btn.getAttribute('data-visit-type');
    if (preset && $('#vType') && !$('#vType').value) $('#vType').value = preset;
    $('#visitStatus').textContent = '';
    visitDlg.showModal();
    document.body.classList.add('is-locked');
  }

  if (visitDlg && visitForm) {
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-visit-open]');
      if (b) { e.preventDefault(); visitOpen(b); }
    });
    $$('[data-dlg-close]', visitDlg).forEach(function (b) {
      b.addEventListener('click', function () { visitDlg.close(); });
    });
    // Un toque en el fondo oscuro (fuera de la caja) también cierra.
    visitDlg.addEventListener('click', function (e) { if (e.target === visitDlg) visitDlg.close(); });
    visitDlg.addEventListener('close', function () {
      document.body.classList.remove('is-locked');
      if (visitOpener && visitOpener.focus) visitOpener.focus();
    });

    var fmtDay = function (iso) {
      try {
        return new Date(iso + 'T12:00:00').toLocaleDateString(INTL_LOCALE[lang] || 'es-CO',
          { weekday: 'long', day: 'numeric', month: 'long' });
      } catch (e) { return iso; }
    };
    // «mañana (8:00–12:00)» va a mitad de frase; en alemán los sustantivos van con mayúscula.
    var slot = function (v) {
      var x = t(v === 'pm' ? 'visit.pm' : 'visit.am');
      return lang === 'de' ? x : x.charAt(0).toLowerCase() + x.slice(1);
    };

    visitForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var city = $('#vCity').value;
      var type = $('#vType').value;
      var d1 = $('#vD1').value;
      var d2 = $('#vD2').value;
      var name = sinMarca($('#vName').value);
      var status = $('#visitStatus');
      if (!city || !type || !d1 || !name) {
        status.textContent = t('visit.err');
        var first = !city ? '#vCity' : (!type ? '#vType' : (!d1 ? '#vD1' : '#vName'));
        $(first).focus();
        return;
      }
      status.textContent = '';
      var lines = [t('wa.hello'), '', WA_TAG, '', t('visit.msgIntro'), '',
        '• ' + t('visit.city') + ': ' + (city === 'otro' ? t('visit.cityOther') : city),
        '• ' + t('quote.msgType') + ': ' + t('quote.type' + type),
        '• ' + t('visit.msgOpt1') + ': ' + fmtDay(d1) + ', ' + slot($('#vT1').value)];
      if (d2) lines.push('• ' + t('visit.msgOpt2') + ': ' + fmtDay(d2) + ', ' + slot($('#vT2').value));
      lines.push('• ' + t('quote.msgName') + ': ' + name);
      var url = withOrigin('https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(lines.join('\n')));

      trackLead('whatsapp', 'agendar_visita', {
        project_type: QUOTE_TYPES[type] || type,
        opened_from: visitOpener ? leadLocation(visitOpener) : ''
      });
      var w = window.open(url, '_blank');
      if (w) { try { w.opener = null; } catch (err) {} } else { window.location.href = url; }
      visitDlg.close();
    });
  }

  /* ------------------------------------------------ Franja del sismo -- */
  var quakeX = $('[data-quake-close]');
  if (quakeX) {
    quakeX.addEventListener('click', function () {
      var bar = $('#post-sismo');
      if (bar) bar.hidden = true;
      try { localStorage.setItem('yu-quake-off', '1'); } catch (e) {}
    });
  }

  /* ------------------------------------------------- Fuera de horario --
     Lunes a viernes de 8:00 a 18:00, hora de Colombia. Fuera de ese horario,
     junto a los botones se avisa cuándo llegará la respuesta: quien escribe a
     las 21:00 y no recibe nada piensa que nadie atiende.
     TODO-YU: los festivos de Colombia no se contemplan (se tratan como día
     hábil); si se quiere, añadir aquí la lista de festivos del año. */
  (function () {
    var co = colombiaNow();
    var d = co.getUTCDay();
    var h = co.getUTCHours();
    // Normalmente ya lo decidió el <head>; esto es solo el respaldo.
    if (d === 0 || d === 6 || h < 8 || h >= 18) document.documentElement.classList.add('is-ooh');
  })();

  /* ------------------------------------------------- Antes y después --
     El control es un <input type="range"> nativo: se maneja con el dedo, con
     el ratón y con las flechas del teclado, y el lector de pantalla lo anuncia
     con su etiqueta. Sin JavaScript se ve la mitad de cada foto. */
  $$('[data-ba]').forEach(function (fig) {
    var stage = fig.querySelector('.ba__stage');
    var range = fig.querySelector('.ba__range');
    if (!stage || !range) return;
    var set = function () { stage.style.setProperty('--pos', range.value + '%'); };
    range.addEventListener('input', set);
    set();
  });

  /* ------------------------------------------------ Video con fachada --
     Hasta que alguien pulsa, solo hay una foto local y un botón: ni una
     petición a YouTube (ni cookies, ni 500 KB de reproductor). Al pulsar se
     cambia por el reproductor de youtube-nocookie. */
  $$('.vfacade').forEach(function (box) {
    var btn = box.querySelector('.vfacade__btn');
    var id = box.getAttribute('data-yt');
    if (!btn || !/^[A-Za-z0-9_-]{6,20}$/.test(id || '')) return;
    btn.addEventListener('click', function () {
      var f = document.createElement('iframe');
      f.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0&playsinline=1';
      f.title = btn.getAttribute('aria-label') || 'Video';
      f.allow = 'autoplay; encrypted-media; picture-in-picture';
      f.setAttribute('allowfullscreen', '');
      f.className = 'vfacade__frame';
      btn.parentNode.replaceChild(f, btn);
      track('video_play', { page_path: location.pathname, video_id: id });
    });
  });

  /* ------------------------------------------------------ Calculadora --
     Los valores por m² llegan en data-calc desde tools/config/costos.json.
     Mientras un valor sea 0 muestra «en configuración»: nunca una cifra
     inventada. El botón arma el WhatsApp con los datos y el rango. */
  function initCalc() {
    $$('.calc').forEach(function (box) {
      var cfg;
      try { cfg = JSON.parse(box.getAttribute('data-calc')); } catch (e) { return; }
      var form = box.querySelector('form');
      var out = box.querySelector('.calc__range');
      var send = box.querySelector('[data-calc-send]');
      if (!form || !out || !send) return;
      var money = function (n) {
        try {
          return new Intl.NumberFormat(INTL_LOCALE[lang] || 'es-CO',
            { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(n);
        } catch (e) { return '$' + Math.round(n); }
      };
      // Redondeo a cifras que no aparenten una precisión que no hay.
      var round = function (n) { var u = n >= 1e8 ? 1e6 : 1e5; return Math.round(n / u) * u; };
      var label = function (sel) { var o = sel.options[sel.selectedIndex]; return o ? o.textContent.trim() : ''; };

      function update() {
        var type = form.tipo.value;
        var m2 = parseFloat(form.m2.value);
        var finEl = form.querySelector('input[name="acab"]:checked');
        var fin = finEl ? finEl.value : 'medio';
        var r = cfg.types[type] && cfg.types[type][fin];
        var factor = cfg.m[form.mun.value] || 1;
        var ready = !!(r && r[0] > 0 && r[1] >= r[0]);
        var range = '';
        if (!ready) out.textContent = t('calc.pending');
        else if (!(m2 > 0)) out.textContent = t('calc.empty');
        else {
          range = money(round(m2 * r[0] * factor)) + ' – ' + money(round(m2 * r[1] * factor));
          out.textContent = range;
        }
        box.classList.toggle('is-pending', !ready);

        var finLabel = finEl ? (box.querySelector('label[for="' + finEl.id + '"]') || {}).textContent : '';
        var lines = [t('calc.msgIntro'), '',
          '• ' + t('calc.type') + ': ' + label(form.tipo)];
        if (m2 > 0) lines.push('• ' + t('calc.m2') + ': ' + m2);
        lines.push('• ' + t('calc.finish') + ': ' + (finLabel || fin));
        lines.push('• ' + t('calc.city') + ': ' + label(form.mun));
        if (range) lines.push('• ' + t('calc.msgRange') + ': ' + range);
        send.href = 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(waText(lines.join('\n')));
        send.setAttribute('data-lead-type', type);
        send.setAttribute('data-m2', m2 > 0 ? String(m2) : '');
      }
      form.addEventListener('input', update);
      form.addEventListener('change', update);
      form.addEventListener('submit', function (e) { e.preventDefault(); });
      update();
    });
  }

  /* ------------------------------------------------------------- Arranque -- */
  var y = $('#year');
  if (y) y.textContent = String(new Date().getFullYear());

  lang = readLang();
  updateQuote();
  maybeOfferLanguage();
  initCalc();

  /* El aviso de cookies espera a que la página haya cargado: no compite con
     la foto principal ni la tapa mientras el visitante decide si se queda. */
  var consent = getConsent();
  var afterLoad = function (f) {
    if (document.readyState === 'complete') idle(f);
    else window.addEventListener('load', function () { idle(f); });
  };
  if (!consent || (ADS_ENABLED && consent === 'all')) afterLoad(consentBanner);
  else if (consent === 'ads') afterLoad(loadMetaPixel);
})();
