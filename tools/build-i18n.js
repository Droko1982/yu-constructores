/* =============================================================================
   YU Constructora · Generador de páginas por idioma
   -----------------------------------------------------------------------------
   Toma index.html (fuente en español) y produce en/index.html y pt/index.html
   con el HTML ya traducido, para que los buscadores indexen contenido real en
   cada idioma en lugar de texto que solo cambia por JavaScript.

   Uso:  node tools/build-i18n.js
   Autor: Dr. Mauricio Rodríguez Herrera
   ============================================================================= */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');

/* -----------------------------------------------------------------------------
   Dirección del sitio. Es el único lugar donde se escribe el dominio: el
   generador propaga este valor al HTML de todas las páginas, al sitemap, al
   robots.txt y a las rutas absolutas del 404. Para mudarse basta con cambiar
   esta línea (o exportar YU_BASE) y volver a ejecutar el generador.

   El dominio propio se conectó el 24/07/2026; el archivo CNAME de la raíz debe
   coincidir con lo que se ponga aquí.
   -------------------------------------------------------------------------- */
const BASE = (process.env.YU_BASE || 'https://yuconstructora.com/')
  .replace(/\/*$/, '/');

/* -----------------------------------------------------------------------------
   Analítica. Vacío = sin medición y sin ninguna etiqueta en el HTML.

   Se usa Cloudflare Web Analytics porque no pone cookies, no recoge datos
   personales y no necesita banner de consentimiento: la política de tratamiento
   de datos del sitio promete justamente eso, y Google Analytics obligaría a
   contradecirla.

   Para activarla: crear el sitio en dash.cloudflare.com → Web Analytics, copiar
   el token del fragmento que entrega y pegarlo aquí.
   -------------------------------------------------------------------------- */
const ANALYTICS_TOKEN = process.env.YU_ANALYTICS || '3d774664bfcf4c329fcb0e9c4f75d5b7';

global.window = {};
// eslint-disable-next-line no-eval
eval(fs.readFileSync(path.join(ROOT, 'tools/i18n.js'), 'utf8'));
const DICT = global.window.YU_I18N;

/* Configuración (12/2026). tools/config/reviews.json es la única fuente de la
   calificación y el número de reseñas de Google: el diccionario solo lleva los
   marcadores {reviews.rating}, {reviews.count} y {reviews.updated}, que aquí se
   sustituyen con el formato de cada idioma («5,0» / «5.0», «octubre de 2026»).
   tools/config/site.json lleva fechas de caducidad de contenido temporal. */
const CONFIG = {
  reviews: JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/config/reviews.json'), 'utf8')),
  site: JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/config/site.json'), 'utf8')),
  costos: JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/config/costos.json'), 'utf8')),
  venta: JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/config/venta.json'), 'utf8'))
};
const INTL = { es: 'es-CO', en: 'en-US', pt: 'pt-BR', fr: 'fr-FR', de: 'de-DE' };
function reviewsFor(lang) {
  const r = CONFIG.reviews;
  const [y, m] = String(r.updated).split('-').map(Number);
  if (!y || !m || !r.count || !r.rating) throw new Error('tools/config/reviews.json incompleto (rating, count, updated AAAA-MM)');
  return {
    rating: Number(r.rating).toLocaleString(INTL[lang], { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    count: String(r.count),
    updated: new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString(INTL[lang], { month: 'long', year: 'numeric', timeZone: 'UTC' })
  };
}
/* Franja del sismo en la portada: la fecha sale de site.json. Pasada la fecha
   no se borra del HTML (la portada fuente se reescribe con cada compilación y
   entonces no se podría volver a mostrar ampliando la fecha): se marca hidden. */
function applyQuake(html) {
  const until = CONFIG.site.sismoBannerUntil;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(until || '')) throw new Error('tools/config/site.json: sismoBannerUntil debe ser AAAA-MM-DD');
  const expired = new Date().toISOString().slice(0, 10) > until;
  return html.replace(/<section class="quake-bar" id="post-sismo"(?: hidden)? data-until="[^"]*"/,
    () => '<section class="quake-bar" id="post-sismo"' + (expired ? ' hidden' : '') + ' data-until="' + until + '"');
}

/* ------------------------------------------- Calculadora de costo (12/2026)
   Los valores por m² viven en tools/config/costos.json y viajan a la página en
   data-calc; el cálculo lo hace app.js. Mientras un valor sea 0 la calculadora
   dice «en configuración»: no se publican cifras inventadas.

   Marcadores en las páginas fuente:
     <!-- calculadora -->                 solo la calculadora
     <!-- calculadora:<tipo> -->          con el tipo de obra preseleccionado
     <!-- cuanto-cuesta:<tipo> -->        «¿Cuánto cuesta?» con los rangos del tipo
                                          y la calculadora debajo
   En index.html va entre <!-- calculadora:home --> y <!-- /calculadora -->,
   porque la portada fuente se reescribe con cada compilación. */
const CALC_TYPES = ['casa_nueva', 'casa_campestre', 'segundo_piso', 'remodelacion', 'sismo'];
const CALC_FINISH = ['basico', 'medio', 'alto'];
function calcReady(type) {
  const t = CONFIG.costos.types[type];
  return !!t && CALC_FINISH.every((f) => t[f] && t[f][0] > 0 && t[f][1] >= t[f][0]);
}
function buildCalc(lang, preset) {
  const type = CALC_TYPES.includes(preset) ? preset : 'casa_nueva';
  const data = { types: CONFIG.costos.types, m: CONFIG.costos.municipios };
  const towns = Object.keys(CONFIG.costos.municipios).filter((k) => k !== 'otro');
  return `<div class="calc" id="calculadora-obra" data-lead-loc="calculadora" data-calc="${escAttr(JSON.stringify(data))}">
  <div class="calc__head">
    <span class="eyebrow" data-i18n="calc.eyebrow">Estimado orientativo</span>
    <h2 data-i18n="calc.title">Calcule un estimado de su obra</h2>
    <p data-i18n="calc.sub">Elija el tipo de obra, el área y el nivel de acabados.</p>
  </div>
  <form class="calc__form quoter quoter--compact" novalidate>
    <div class="field-row">
      <div class="field">
        <label for="calcType" data-i18n="calc.type">Tipo de obra</label>
        <select id="calcType" name="tipo">
${CALC_TYPES.map((t) => `          <option value="${t}"${t === type ? ' selected' : ''} data-i18n="calc.t.${t}">${t}</option>`).join('\n')}
        </select>
      </div>
      <div class="field">
        <label for="calcM2" data-i18n="calc.m2">Área (m²)</label>
        <input type="number" id="calcM2" name="m2" min="10" max="5000" step="1" inputmode="numeric" placeholder="120" data-i18n-ph="calc.m2Ph">
      </div>
    </div>
    <fieldset class="field">
      <legend data-i18n="calc.finish">Nivel de acabados</legend>
      <div class="pills">
${CALC_FINISH.map((f, i) => `        <input type="radio" name="acab" id="calcF${i}" value="${f}"${f === 'medio' ? ' checked' : ''}><label for="calcF${i}" data-i18n="calc.f.${f}">${f}</label>`).join('\n')}
      </div>
    </fieldset>
    <div class="field">
      <label for="calcMun" data-i18n="calc.city">Municipio</label>
      <select id="calcMun" name="mun">
${towns.map((t) => `        <option>${esc(t)}</option>`).join('\n')}
        <option value="otro" data-i18n="visit.cityOther">Otro municipio</option>
      </select>
    </div>
    <div class="calc__out" role="status" aria-live="polite">
      <span class="calc__label" data-i18n="calc.result">Rango estimado</span>
      <strong class="calc__range">—</strong>
      <p class="calc__note" data-i18n="calc.disclaimer">Estimado orientativo.</p>
    </div>
    <a class="btn btn--brand btn--block" data-calc-send href="https://wa.me/" data-wa="quote" target="_blank" rel="noopener"><svg aria-hidden="true"><use href="#i-wa"/></svg><span data-i18n="calc.send">Recibir este estimado y revisarlo con el ingeniero</span></a>
  </form>
</div>`;
}
function buildCostBlock(lang, type) {
  const T = DICT[lang];
  const cop = (n) => n.toLocaleString(INTL[lang], { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
  let body;
  if (calcReady(type)) {
    const rows = CALC_FINISH.map((f) => {
      const [lo, hi] = CONFIG.costos.types[type][f];
      return `      <tr><td>${esc(T['calc.f.' + f])}</td><td>${cop(lo)} – ${cop(hi)}</td></tr>`;
    }).join('\n');
    const upd = CONFIG.costos.updated ? `\n    <p class="note">${esc(T['cost.updated'])} ${esc(CONFIG.costos.updated)}.</p>` : '';
    body = `<table class="cost-table">
      <thead><tr><th scope="col">${esc(T['cost.colFinish'])}</th><th scope="col">${esc(T['cost.colM2'])}</th></tr></thead>
      <tbody>
${rows}
      </tbody>
    </table>${upd}`;
  } else {
    body = `<p class="note">${esc(T['cost.pending'])}</p>`;
  }
  return `<div class="cost">
    <h2>${esc(T['cost.title'])}</h2>
    <p>${esc(T['cost.sub'])}</p>
    ${body}
  </div>
  ${buildCalc(lang, type)}`;
}
function applyCalc(html, lang) {
  html = html.replace(/<!-- calculadora:home -->[\s\S]*?<!-- \/calculadora -->/, () =>
    '<!-- calculadora:home -->\n  <section class="section section--alt" id="calculadora">\n    <div class="wrap">\n' +
    buildCalc(lang, 'casa_nueva') + '\n    </div>\n  </section>\n  <!-- /calculadora -->');
  html = html.replace(/<!-- cuanto-cuesta:([a-z_]+) -->/g, (_m, t) => buildCostBlock(lang, t));
  html = html.replace(/<!-- calculadora(?::(?!home)([a-z_]+))? -->/g, (_m, t) => buildCalc(lang, t));
  return html;
}

for (const lang of Object.keys(DICT)) {
  const R = reviewsFor(lang);
  for (const k of Object.keys(DICT[lang])) {
    if (typeof DICT[lang][k] === 'string' && DICT[lang][k].includes('{reviews.')) {
      DICT[lang][k] = DICT[lang][k].replace(/\{reviews\.(rating|count|updated)\}/g, (_m, f) => R[f]);
    }
  }
}

/* Cuántos servicios y cuántas preguntas hay se cuenta en el diccionario, no se
   escribe a mano: añadir una tarjeta o una pregunta a la portada no debería
   obligar a acordarse de tocar también el generador. El conteo sale del español
   porque es la fuente; si a otro idioma le falta la clave, el generador ya falla
   más adelante por su cuenta. */
const count = (re) => Object.keys(DICT.es).filter((k) => re.test(k)).length;
const N_SERVICES = count(/^svc\.\d+\.t$/);
const N_FAQ = count(/^faq\.q\d+$/);

/* Francés y alemán se añadieron el 07/10/2026 para el cliente extranjero que
   construye o se retira en el Eje Cafetero: Francia, Bélgica, Suiza y Quebec;
   Alemania, Austria y Suiza. El portugués ya cubría Brasil. */
const LOCALES = {
  es: { htmlLang: 'es-CO', ogLocale: 'es_CO', dir: '' },
  en: { htmlLang: 'en', ogLocale: 'en_US', dir: 'en' },
  pt: { htmlLang: 'pt-BR', ogLocale: 'pt_BR', dir: 'pt' },
  fr: { htmlLang: 'fr', ogLocale: 'fr_FR', dir: 'fr' },
  de: { htmlLang: 'de', ogLocale: 'de_DE', dir: 'de' }
};

/* Idioma al que se manda a quien no habla ninguno de los del sitio (hreflang
   x-default). Es el inglés y no el español: el colombiano ya cae en «es» por su
   propio idioma, y al holandés o al italiano le sirve más la versión inglesa. */
const X_DEFAULT = 'en';

/* -------------------------------------------------------- Páginas del sitio
   La portada es index.html. Las páginas secundarias aportan únicamente el
   contenido de <main> —un archivo por idioma, en tools/pages/— y el generador
   las envuelve con la cabecera, el pie y el sprite de iconos de la portada. Así
   la navegación y el estilo existen en un solo lugar.

   El slug cambia según el idioma a propósito: una URL en la lengua del visitante
   posiciona mejor que la misma cadena castellana repetida en las cinco versiones.
   -------------------------------------------------------------------------- */
const PAGES = [
  { id: 'home', slug: { es: '', en: '', pt: '', fr: '', de: '' } },
  {
    id: 'cobertura',
    content: 'tools/pages/cobertura',
    slug: { es: 'cobertura', en: 'coverage', pt: 'cobertura', fr: 'zone-d-intervention', de: 'einsatzgebiet' }
  },
  {
    id: 'privacidad',
    content: 'tools/pages/privacidad',
    slug: { es: 'politica-de-datos', en: 'privacy-policy', pt: 'politica-de-dados',
      fr: 'politique-de-confidentialite', de: 'datenschutz' }
  },
  /* Términos y condiciones (08/10/2026): uso del sitio, alcance de las
     cotizaciones, contenido orientativo, reseñas, propiedad intelectual y la
     autoría del sitio, que el pie de cada página enlaza. */
  {
    id: 'terminos',
    content: 'tools/pages/terminos',
    slug: { es: 'terminos-y-condiciones', en: 'terms-and-conditions', pt: 'termos-e-condicoes',
      fr: 'conditions-generales-d-utilisation', de: 'nutzungsbedingungen' }
  },

  /* Casas en venta (30/10/2026). Toda la sección usa la línea de ventas de
     propiedades (sales: true) en lugar del número general: botones de
     WhatsApp, botón flotante, teléfono del pie. "listing" es la clave de la
     casa en LISTINGS y en el diccionario (sale.s1.t…). Los slugs no llevan
     municipio a propósito: si la ubicación se precisa después, la URL no cambia
     y no se pierde lo que Google ya haya indexado. */
  {
    id: 'venta',
    content: 'tools/pages/venta',
    sales: true,
    slug: { es: 'casas-en-venta', en: 'homes-for-sale', pt: 'casas-a-venda',
      fr: 'maisons-a-vendre', de: 'haeuser-zum-verkauf' }
  },
  {
    id: 'venta-s1',
    content: 'tools/pages/venta-s1',
    sales: true,
    listing: 's1',
    slug: {
      es: 'casas-en-venta/casa-campestre-inteligente-eje-cafetero',
      en: 'homes-for-sale/smart-country-house-coffee-region',
      pt: 'casas-a-venda/casa-de-campo-inteligente-regiao-cafeeira',
      fr: 'maisons-a-vendre/maison-de-campagne-connectee-region-du-cafe',
      de: 'haeuser-zum-verkauf/smart-landhaus-kaffeeregion'
    }
  },
  {
    id: 'venta-s2',
    content: 'tools/pages/venta-s2',
    sales: true,
    listing: 's2',
    slug: {
      es: 'casas-en-venta/casa-campestre-estilo-americano-eje-cafetero',
      en: 'homes-for-sale/american-style-country-house-coffee-region',
      pt: 'casas-a-venda/casa-de-campo-estilo-americano-regiao-cafeeira',
      fr: 'maisons-a-vendre/maison-de-campagne-style-americain-region-du-cafe',
      de: 'haeuser-zum-verkauf/landhaus-amerikanischer-stil-kaffeeregion'
    }
  },

  /* Guía de compra (18/12/2026). Quien busca desde fuera «comprar casa en
     Colombia siendo extranjero» no quiere construir: quiere saber cómo se
     compra. Esta guía responde eso y lleva a las casas, por la línea de ventas. */
  {
    id: 'comprar',
    content: 'tools/pages/comprar',
    sales: true,
    guide: '2026-12-18',
    slug: {
      es: 'comprar-casa-en-colombia-extranjeros',
      en: 'buying-property-in-colombia-as-a-foreigner',
      pt: 'comprar-casa-na-colombia-estrangeiros',
      fr: 'acheter-une-maison-en-colombie-etranger',
      de: 'haus-kaufen-in-kolumbien-auslaender'
    }
  },

  /* Páginas de servicio. "service" es el número de la tarjeta correspondiente en
     la portada: de ahí se toman el nombre y la descripción para el JSON-LD, sin
     duplicar textos. Los slugs incluyen la ciudad o el departamento porque la
     búsqueda real es «constructora en Armenia», no «constructora». */
  {
    id: 'obra-civil',
    content: 'tools/pages/obra-civil',
    service: 1,
    slug: {
      es: 'servicios/construccion-obra-civil-armenia',
      en: 'services/civil-works-construction',
      pt: 'servicos/construcao-de-obras-civis',
      fr: 'services/travaux-de-genie-civil',
      de: 'leistungen/hoch-und-tiefbau'
    }
  },
  {
    id: 'acueducto',
    content: 'tools/pages/acueducto',
    service: 2,
    slug: {
      es: 'servicios/acueducto-alcantarillado-quindio',
      en: 'services/water-and-sewer-networks',
      pt: 'servicos/redes-de-agua-e-esgoto',
      fr: 'services/reseaux-eau-et-assainissement',
      de: 'leistungen/wasser-und-abwassernetze'
    }
  },
  {
    id: 'taludes',
    content: 'tools/pages/taludes',
    service: 3,
    slug: {
      es: 'servicios/estabilizacion-de-taludes-muros-de-contencion',
      en: 'services/slope-stabilisation-retaining-walls',
      pt: 'servicos/estabilizacao-de-taludes-muros-de-contencao',
      fr: 'services/stabilisation-de-talus-murs-de-soutenement',
      de: 'leistungen/hangsicherung-und-stuetzmauern'
    }
  },
  {
    id: 'remodelaciones',
    content: 'tools/pages/remodelaciones',
    service: 4,
    slug: {
      es: 'servicios/remodelaciones-armenia-quindio',
      en: 'services/remodelling-and-refurbishment',
      pt: 'servicos/reformas-e-adequacoes',
      fr: 'services/renovation-et-amenagement',
      de: 'leistungen/umbau-und-renovierung'
    }
  },

  /* Atención por el sismo del 10 de agosto de 2026 (M 7,4, epicentro en San
     José del Palmar, Chocó). El slug lleva «reparacion-danos-sismo» y no la
     fecha ni la palabra «terremoto» a propósito: la página tiene que seguir
     sirviendo cuando la noticia pase, porque el daño sísmico se repara durante
     años y la región es zona de amenaza alta. */
  {
    id: 'sismo',
    content: 'tools/pages/sismo',
    service: 9,
    slug: {
      es: 'servicios/reparacion-danos-sismo-armenia-quindio',
      en: 'services/earthquake-damage-repair',
      pt: 'servicos/reparo-de-danos-por-sismo',
      fr: 'services/reparation-degats-seisme',
      de: 'leistungen/erdbebenschaeden-reparieren'
    }
  },
  {
    id: 'obras-menores',
    content: 'tools/pages/obras-menores',
    service: 10,
    slug: {
      es: 'servicios/reparaciones-menores-arreglos-armenia',
      en: 'services/small-repairs-and-minor-works',
      pt: 'servicos/pequenos-reparos-e-obras-menores',
      fr: 'services/petites-reparations-et-travaux',
      de: 'leistungen/kleinreparaturen'
    }
  },

  /* Cliente de fuera (07/10/2026). La casa campestre es lo que más construye
     quien llega de otro país o vuelve a Colombia, y YU tiene tres obras que lo
     respaldan; por eso es un servicio con tarjeta propia y no una guía. */
  {
    id: 'casas-campestres',
    content: 'tools/pages/casas-campestres',
    service: 11,
    slug: {
      es: 'servicios/casas-campestres-fincas-quindio',
      en: 'services/country-house-construction-colombia',
      pt: 'servicos/casas-de-campo-na-colombia',
      fr: 'services/construction-maison-de-campagne-colombie',
      de: 'leistungen/landhaus-bauen-kolumbien'
    }
  },

  /* Las dos guías responden a búsquedas distintas: el colombiano que vive fuera
     pregunta cómo controlar una obra a distancia; el extranjero, si puede
     comprar y qué trámites hay. Juntas serían una página que no responde bien a
     ninguna de las dos. "guide" es la fecha de publicación: se declaran como
     Article, con autor y fecha. */
  {
    id: 'exterior',
    content: 'tools/pages/exterior',
    guide: '2026-10-07',
    slug: {
      es: 'construir-en-colombia-desde-el-exterior',
      en: 'build-in-colombia-from-abroad',
      pt: 'construir-na-colombia-morando-no-exterior',
      fr: 'construire-en-colombie-depuis-l-etranger',
      de: 'in-kolumbien-bauen-aus-dem-ausland'
    }
  },
  {
    id: 'extranjeros',
    content: 'tools/pages/extranjeros',
    guide: '2026-10-07',
    slug: {
      es: 'guia-construir-en-colombia-extranjeros',
      en: 'building-a-house-in-colombia-as-a-foreigner',
      pt: 'guia-construir-na-colombia-estrangeiros',
      fr: 'guide-construire-en-colombie-etrangers',
      de: 'ratgeber-hausbau-in-kolumbien-auslaender'
    }
  },

  /* Expansión del 8/10/2026: los cuatro servicios que solo tenían tarjeta, la
     página de Pereira —la ciudad grande más cercana, con cuatro obras de YU— y
     tres guías que responden búsquedas de todo el país y de fuera: licencia,
     norma sismorresistente y de qué depende el costo de una casa. */
  {
    id: 'mantenimiento',
    content: 'tools/pages/mantenimiento',
    service: 5,
    slug: {
      es: 'servicios/mantenimiento-de-infraestructura-quindio',
      en: 'services/building-maintenance',
      pt: 'servicos/manutencao-de-infraestrutura',
      fr: 'services/maintenance-des-batiments',
      de: 'leistungen/instandhaltung-von-gebaeuden'
    }
  },
  {
    id: 'estructuras',
    content: 'tools/pages/estructuras',
    service: 6,
    slug: {
      es: 'servicios/estructuras-y-cimentaciones-armenia',
      en: 'services/structures-and-foundations',
      pt: 'servicos/estruturas-e-fundacoes',
      fr: 'services/structures-et-fondations',
      de: 'leistungen/tragwerke-und-fundamente'
    }
  },
  {
    id: 'urbanismo',
    content: 'tools/pages/urbanismo',
    service: 7,
    slug: {
      es: 'servicios/urbanismo-y-obras-exteriores-quindio',
      en: 'services/site-works-and-landscaping',
      pt: 'servicos/urbanismo-e-obras-externas',
      fr: 'services/amenagements-exterieurs-et-voirie',
      de: 'leistungen/aussenanlagen-und-erschliessung'
    }
  },
  {
    id: 'consultoria',
    content: 'tools/pages/consultoria',
    service: 8,
    slug: {
      es: 'servicios/consultoria-y-presupuestos-de-obra',
      en: 'services/construction-consulting-and-estimating',
      pt: 'servicos/consultoria-e-orcamentos-de-obra',
      fr: 'services/conseil-et-chiffrage-de-travaux',
      de: 'leistungen/bauberatung-und-kostenplanung'
    }
  },
  {
    id: 'pereira',
    content: 'tools/pages/pereira',
    slug: {
      es: 'constructora-en-pereira',
      en: 'construction-company-pereira-colombia',
      pt: 'construtora-em-pereira',
      fr: 'entreprise-de-construction-pereira',
      de: 'bauunternehmen-pereira-kolumbien'
    }
  },
  /* Páginas locales (12/2026), una por municipio, con contenido propio de cada
     uno (terreno, clima, norma, obras cercanas, preguntas). Solo en español e
     inglés: quien busca «constructora en Calarcá» lo hace en español, y el
     extranjero que construye en Salento o Filandia, en inglés. Desde PT, FR y
     DE los enlaces llevan a la versión inglesa; hreflang y sitemap declaran
     solo las versiones que existen. `local` es el nombre del municipio (para el
     JSON-LD) y `region` su departamento. */
  ...[
    ['calarca', 'Calarcá', 'Quindío', 'constructora-en-calarca', 'construction-company-calarca-colombia'],
    ['montenegro', 'Montenegro', 'Quindío', 'constructora-en-montenegro-quindio', 'construction-company-montenegro-quindio-colombia'],
    ['la-tebaida', 'La Tebaida', 'Quindío', 'constructora-en-la-tebaida', 'construction-company-la-tebaida-colombia'],
    ['circasia', 'Circasia', 'Quindío', 'constructora-en-circasia', 'construction-company-circasia-colombia'],
    ['quimbaya', 'Quimbaya', 'Quindío', 'constructora-en-quimbaya', 'construction-company-quimbaya-colombia'],
    ['filandia', 'Filandia', 'Quindío', 'constructora-en-filandia', 'construction-company-filandia-colombia'],
    ['salento', 'Salento', 'Quindío', 'constructora-en-salento', 'construction-company-salento-colombia'],
    ['dosquebradas', 'Dosquebradas', 'Risaralda', 'constructora-en-dosquebradas', 'construction-company-dosquebradas-colombia'],
    ['santa-rosa-de-cabal', 'Santa Rosa de Cabal', 'Risaralda', 'constructora-en-santa-rosa-de-cabal', 'construction-company-santa-rosa-de-cabal-colombia'],
    ['manizales', 'Manizales', 'Caldas', 'constructora-en-manizales', 'construction-company-manizales-colombia']
  ].map(([id, local, region, es, en]) => ({
    id: 'local-' + id, content: 'tools/pages/local-' + id, local, region,
    langs: ['es', 'en'], slug: { es, en }
  })),
  {
    id: 'licencia',
    content: 'tools/pages/licencia',
    guide: '2026-10-08',
    slug: {
      es: 'guia-licencia-de-construccion-quindio',
      en: 'building-permit-colombia-guide',
      pt: 'guia-licenca-de-construcao-colombia',
      fr: 'guide-permis-de-construire-colombie',
      de: 'ratgeber-baugenehmigung-kolumbien'
    }
  },
  {
    id: 'nsr10',
    content: 'tools/pages/nsr10',
    guide: '2026-10-08',
    slug: {
      es: 'guia-construccion-sismorresistente-nsr-10',
      en: 'earthquake-resistant-construction-colombia',
      pt: 'construcao-sismo-resistente-colombia',
      fr: 'construction-parasismique-colombie',
      de: 'erdbebensicheres-bauen-kolumbien'
    }
  },
  {
    id: 'costos',
    content: 'tools/pages/costos',
    guide: '2026-10-08',
    slug: {
      es: 'guia-costo-de-construir-una-casa-quindio',
      en: 'cost-of-building-a-house-in-colombia',
      pt: 'custo-de-construir-uma-casa-na-colombia',
      fr: 'cout-construction-maison-colombie',
      de: 'hausbau-kosten-kolumbien'
    }
  }
];

/* Páginas de obra. "project" es la clave del proyecto en el diccionario, de
   donde salen título, ubicación, año y descripción ya traducidos; "slug" lleva
   el municipio porque la búsqueda útil es «constructora en Circasia», no el
   nombre de la obra. La galería se inyecta sola a partir de PROJECTS. */
for (const [key, slug, place] of [
  ['p1', 'casa-campestre-lote-78', 'alcala-valle'],
  ['p2', 'casa-chambery-lote-9c', 'pereira'],
  ['p3', 'casa-del-bosque', 'pereira'],
  ['p4', 'alcantarillado-la-miranda', 'armenia'],
  ['p5', 'planta-frigopork', 'la-victoria-valle'],
  ['p6', 'colegio-libre', 'circasia'],
  ['p7', 'colegio-san-vicente', 'genova'],
  ['p8', 'acueducto-aeropuerto-matecana', 'pereira'],
  ['p9', 'taludes-aeropuerto-matecana', 'pereira']
]) {
  PAGES.push({
    id: 'obra-' + key,
    project: key,
    content: 'tools/pages/obra-' + key,
    slug: {
      es: 'proyectos/' + slug + '-' + place,
      en: 'projects/' + slug + '-' + place,
      pt: 'projetos/' + slug + '-' + place,
      fr: 'projets/' + slug + '-' + place,
      de: 'projekte/' + slug + '-' + place
    }
  });
}

/* Dónde vive una página en un idioma: carpetas, URL absoluta y los prefijos
   relativos hacia la raíz del sitio y hacia la portada de ese idioma. */
/* Idiomas en que existe una página. Casi todas, los cinco; las locales, dos. */
const langsOf = (page) => page.langs || Object.keys(LOCALES);
const hasLang = (page, lang) => langsOf(page).includes(lang);

function locate(page, lang) {
  // Página sin versión en este idioma: se enlaza la inglesa (o la española).
  if (!hasLang(page, lang)) lang = hasLang(page, X_DEFAULT) ? X_DEFAULT : langsOf(page)[0];
  // El slug puede llevar carpetas ("servicios/obra-civil"), así que se parte en
  // segmentos: de la profundidad real dependen todas las rutas relativas.
  const parts = [LOCALES[lang].dir, ...page.slug[lang].split('/')].filter(Boolean);
  const depth = parts.length;
  const toHome = depth - (LOCALES[lang].dir ? 1 : 0);
  return {
    parts,
    url: BASE + (parts.length ? parts.join('/') + '/' : ''),
    up: '../'.repeat(depth),                    // hasta la raíz del sitio
    home: '../'.repeat(toHome) || './',         // hasta la portada de este idioma
    file: path.join(ROOT, ...parts, 'index.html')
  };
}

/* Zona de operación, en un solo sitio: la usan el nodo de la empresa, cada
   servicio y cada obra. La región va antes que el país porque el negocio real
   está en el Eje Cafetero, aunque se ejecute en todo el territorio. */
const AREA_SERVED = [
  { '@type': 'AdministrativeArea', name: 'Eje Cafetero' },
  { '@type': 'AdministrativeArea', name: 'Quindío' },
  { '@type': 'AdministrativeArea', name: 'Risaralda' },
  { '@type': 'AdministrativeArea', name: 'Caldas' },
  { '@type': 'AdministrativeArea', name: 'Valle del Cauca' },
  { '@type': 'Country', name: 'Colombia' }
];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escAttr = (s) => esc(s).replace(/"/g, '&quot;');

/* ------------------------------------------------------- Cambio de dominio
   El HTML fuente lleva la dirección del sitio escrita en medio centenar de
   sitios: hreflang, Open Graph, Twitter y todo el bloque JSON-LD. En lugar de
   enumerarlos uno por uno, se toma la dirección vigente del enlace canónico
   —que por definición apunta a la raíz en español— y se sustituye por BASE.
   Así mudarse de dominio es cambiar una constante, y la operación es idempotente:
   la segunda ejecución ya no encuentra nada que cambiar. */
function rebase(html) {
  const m = html.match(/<link rel="canonical" href="([^"]+)">/);
  if (!m) throw new Error('No se encontró el enlace canónico en index.html');
  const current = m[1];
  if (current === BASE) return html;
  if (!/^https?:\/\/[^/]+\//.test(current)) {
    throw new Error('El enlace canónico no es una dirección absoluta: ' + current);
  }
  console.log('Dominio: ' + current + ' → ' + BASE);
  return html.split(current).join(BASE);
}

/* ---------------------------------------------------- Traducción del cuerpo */
function translateBody(html, lang) {
  const T = DICT[lang];
  const missing = [];
  const get = (k) => {
    if (!Object.prototype.hasOwnProperty.call(T, k)) { missing.push(k); return null; }
    return T[k];
  };

  // Contenido de texto: <tag ... data-i18n="clave">…</tag>
  html = html.replace(
    /<(\w+)((?:[^>]*?)\sdata-i18n="([^"]+)"(?:[^>]*?))>([\s\S]*?)<\/\1>/g,
    (m, tag, attrs, key, inner) => {
      if (new RegExp('<' + tag + '[\\s>]', 'i').test(inner)) {
        throw new Error('Elemento anidado del mismo tipo en data-i18n="' + key + '"');
      }
      const v = get(key);
      return v === null ? m : `<${tag}${attrs}>${esc(v)}</${tag}>`;
    }
  );

  // Contenido con marcado permitido: data-i18n-html
  html = html.replace(
    /<(\w+)((?:[^>]*?)\sdata-i18n-html="([^"]+)"(?:[^>]*?))>([\s\S]*?)<\/\1>/g,
    (m, tag, attrs, key) => {
      const v = get(key);
      return v === null ? m : `<${tag}${attrs}>${v}</${tag}>`;
    }
  );

  // Atributos traducibles
  const ATTRS = [
    ['data-i18n-ph', 'placeholder'],
    ['data-i18n-aria', 'aria-label'],
    ['data-i18n-title', 'title'],
    ['data-i18n-alt', 'alt']
  ];
  for (const [marker, target] of ATTRS) {
    html = html.replace(new RegExp('<\\w+[^>]*\\s' + marker + '="([^"]+)"[^>]*>', 'g'), (tagStr, key) => {
      const v = get(key);
      if (v === null) return tagStr;
      const re = new RegExp('\\s' + target + '="[^"]*"');
      const attr = ` ${target}="${escAttr(v)}"`;
      return re.test(tagStr)
        ? tagStr.replace(re, () => attr)
        : tagStr.replace(/>$/, () => attr + '>');
    });
  }

  if (missing.length) {
    throw new Error('Claves ausentes en "' + lang + '": ' + [...new Set(missing)].join(', '));
  }
  return html;
}

/* --------------------------------------------------- Datos estructurados */
function buildFaqJsonLd(lang, pageUrl) {
  const T = DICT[lang];
  const items = [];
  for (let i = 1; i <= N_FAQ; i++) {
    items.push({
      '@type': 'Question',
      name: T['faq.q' + i],
      acceptedAnswer: { '@type': 'Answer', text: T['faq.a' + i] }
    });
  }
  return { '@type': 'FAQPage', '@id': pageUrl + '#faq', inLanguage: lang, mainEntity: items };
}

function buildServiceList(lang) {
  const T = DICT[lang];
  const out = [];
  for (let i = 1; i <= N_SERVICES; i++) {
    out.push({
      '@type': 'Offer',
      itemOffered: {
        '@type': 'Service',
        name: T['svc.' + i + '.t'],
        description: T['svc.' + i + '.d'],
        serviceType: T['svc.' + i + '.t'],
        provider: { '@id': BASE + '#organizacion' },
        areaServed: AREA_SERVED
      }
    });
  }
  return out;
}

const PROJECTS = [
  ['p1', 'casa-campestre-lote-78'],
  ['p3', 'casa-del-bosque'],
  ['p9', 'taludes-aeropuerto-matecana'],
  ['p4', 'alcantarillado-la-miranda'],
  ['p5', 'planta-frigopork'],
  ['p8', 'acueducto-aeropuerto-matecana'],
  ['p2', 'casa-chambery-lote-9c'],
  ['p6', 'colegio-libre-circasia'],
  ['p7', 'colegio-san-vicente-genova']
];

/* Casas en venta. Las cifras van aquí, una sola vez, porque las usan el JSON-LD
   (RealEstateListing) y el sitemap; el texto de cada página está en
   tools/pages/venta-s*.{idioma}.html. "count" es el número de fotografías en
   assets/img/venta/<slug>-N.jpg; el generador falla si falta alguna.
   Precio en pesos y municipio confirmados por la empresa el 26/11/2026: la casa
   inteligente («casa YU») en el Quindío sin municipio publicado, y la de estilo
   americano en Circasia. El precio visible está en tools/i18n.js (sale.sN.price). */
const LISTINGS = {
  s1: {
    slug: 'casa-inteligente', count: 3, posted: '2026-10-30',
    built: 220, lot: 1000, bedrooms: 4, bathrooms: 5, price: 1300000000,
    video: 'https://www.instagram.com/reel/DeX8dDZM1Px/'
  },
  s2: {
    slug: 'casa-americana', count: 14, posted: '2026-10-30',
    built: 427, lot: 2350, bedrooms: 4, bathrooms: 5, price: 1700000000,
    locality: 'Circasia'
  }
};
for (const [k, l] of Object.entries(LISTINGS)) {
  for (let i = 1; i <= l.count; i++) {
    const f = 'assets/img/venta/' + l.slug + '-' + i + '.jpg';
    if (!fs.existsSync(path.join(ROOT, f))) throw new Error('Falta la foto ' + f + ' de la casa ' + k);
  }
}

/* Galería de una casa: la primera foto grande y hasta cuatro al lado; cualquiera
   abre el visor en esa foto. data-dir, data-slug y data-count le dicen al visor
   de app.js dónde están las imágenes; el título va traducido. */
function buildListingGallery(key, lang) {
  const T = DICT[lang];
  const l = LISTINGS[key];
  const alt = T['sale.' + key + '.alt'];
  const shown = Math.min(l.count, 5);
  const cell = (i, cls, size) => {
    const base = 'assets/img/venta/' + l.slug + '-' + i;
    return `        <button class="${cls}" type="button" data-i="${i - 1}">\n` +
      '          <picture>\n' +
      `            <source type="image/webp" srcset="${base}-${size}.webp">\n` +
      `            <img src="${base}.jpg" ${i === 1 ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async"${dims(base + '.jpg')} alt="${escAttr(alt)} (${i}/${l.count})">\n` +
      '          </picture>\n' +
      '        </button>';
  };
  const cells = [cell(1, 'lgal__main', 1280)];
  for (let i = 2; i <= shown; i++) cells.push(cell(i, 'lgal__cell', 640));
  return `      <div class="lgal lgal--${shown} js-gallery reveal" data-dir="venta" data-slug="${l.slug}" ` +
    `data-count="${l.count}" data-title="${escAttr(T['sale.' + key + '.t'])}" data-loc="${escAttr(T['sale.' + key + '.l'])}">\n` +
    cells.join('\n') + '\n' +
    `        <button class="lgal__all" type="button" data-i="0">${esc(T['sale.photos'].replace('{n}', l.count))}</button>\n` +
    '      </div>';
}

/* ---------------------------------------- Rediseño de la venta (01/11/2026)
   Piezas que el generador pone alrededor del contenido de las páginas de la
   sección: cabecera con cifras, franja de confianza, lo mejor de cada
   casa, miga de pan, otras casas, cierre con WhatsApp y, en el teléfono, una
   barra fija con el botón. Salen del diccionario y de LISTINGS, de modo que
   valen para los cinco idiomas sin retraducir las páginas. */
const fmtNum = (n, lang) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g,
  lang === 'en' ? ',' : lang === 'fr' ? ' ' : '.');

function saleCard(key, lang) {
  const T = DICT[lang];
  const l = LISTINGS[key];
  const img = 'assets/img/venta/' + l.slug + '-1';
  const size = jpegSize(img + '.jpg');
  return `        <a class="sale-card reveal" href="#" data-page="venta-${key}">
          <div class="sale-card__img">
            <picture>
              <source type="image/webp" srcset="${img}-640.webp">
              <img src="${img}.jpg" loading="lazy" decoding="async" width="${size.w}" height="${size.h}" alt="${escAttr(T['sale.' + key + '.alt'])}">
            </picture>
            <span class="sale-card__badge">${esc(T['sale.' + key + '.badge'])}</span>
          </div>
          <div class="sale-card__body">
            <h3>${esc(T['sale.' + key + '.t'])}</h3>
            <p class="sale-card__loc">${esc(T['sale.' + key + '.l'])}</p>
            <ul class="sale-card__facts">
              <li><b>${fmtNum(l.built, lang)} m²</b> <span>${esc(T['sale.built'])}</span></li>
              <li><b>${fmtNum(l.lot, lang)} m²</b> <span>${esc(T['sale.lot'])}</span></li>
              <li><b>${l.bedrooms}</b> <span>${esc(T['sale.beds'])}</span></li>
              <li><b>${l.bathrooms}</b> <span>${esc(T['sale.baths'])}</span></li>
            </ul>
            <div class="sale-card__foot"><span class="sale-card__price">${esc(T['sale.' + key + '.price'] || T['sale.price'])}</span><span class="sale-card__cta">${esc(T['sale.cta'])}</span></div>
          </div>
        </a>`;
}

/* Cabecera de la página general: corta, para que la página arranque con las
   casas (y no se parezca a la portada del sitio). Antetítulo, h1, las cifras
   de la sección en una línea y el botón de la línea de ventas; la introducción
   pasa debajo de las tarjetas, delante de la franja de confianza. */
function saleIntro(lang, body) {
  const T = DICT[lang];
  const m = body.match(/<div class="section-head reveal">\s*<div class="rule"><\/div>\s*<span class="eyebrow">([\s\S]*?)<\/span>\s*<h1>([\s\S]*?)<\/h1>\s*<p>([\s\S]*?)<\/p>\s*<\/div>/);
  if (!m) throw new Error('venta (' + lang + '): no se reconoce la cabecera de la página general');
  if (!body.includes('<div class="legal sale-info reveal">')) throw new Error('venta (' + lang + '): no se encuentra .sale-info');
  const built = Object.values(LISTINGS).map((l) => l.built);
  const intro = `<div class="sale-intro">
      <div>
        <div class="rule"></div>
        <span class="eyebrow">${m[1]}</span>
        <h1>${m[2]}</h1>
        <ul class="sale-intro__stats">
          <li><b>${Object.keys(LISTINGS).length}</b> <span>${esc(T['sale.stat.homes'])}</span></li>
          <li><b>${Math.min(...built)}–${Math.max(...built)} m²</b> <span>${esc(T['sale.built'])}</span></li>
          <li><b>${esc(T['sale.stat.lotv'])}</b> <span>${esc(T['sale.lot'])}</span></li>
          <li><b>${esc(T['sale.stat.place'])}</b></li>
        </ul>
      </div>
      <a class="btn btn--brand sale-intro__cta" href="https://wa.me/${WA_NUMBER}" data-wa="ventas" target="_blank" rel="noopener"><svg aria-hidden="true"><use href="#i-wa"/></svg><span>${esc(T['sale.hero.cta2'])}</span></a>
    </div>`;
  const lead = `<p class="sale-lead reveal">${m[3].trim().replace(/\s+/g, ' ')}</p>\n    `;
  return body.replace('<section class="section listing">', () => '<section class="section listing listing--index">')
    .replace(m[0], () => intro)
    .replace('<div class="legal sale-info reveal">', () => lead + saleTrust(lang) + '<div class="legal sale-info reveal">');
}

function saleTrust(lang) {
  const T = DICT[lang];
  const items = ['i-user-check', 'i-file', 'i-calendar', 'i-globe'].map((ic, i) => {
    const n = i + 1;
    const open = n === 4 ? '<a class="trust__item" href="#" data-page="extranjeros">' : '<div class="trust__item">';
    const close = n === 4 ? '</a>' : '</div>';
    return `      ${open}<span class="trust__ico"><svg aria-hidden="true"><use href="#${ic}"/></svg></span>` +
      `<span><b>${esc(T['sale.trust.' + n + '.t'])}</b>${esc(T['sale.trust.' + n + '.d'])}</span>${close}`;
  });
  return '<div class="trust reveal">\n' + items.join('\n') + '\n    </div>\n\n    ';
}

function saleHighlights(key, lang) {
  const T = DICT[lang];
  const icons = { s1: ['i-phone', 'i-water', 'i-shield', 'i-house'], s2: ['i-map', 'i-layers', 'i-house', 'i-briefcase'] }[key];
  if (!icons) throw new Error('Faltan los iconos de lo mejor de la casa ' + key);
  return '        <div class="hl">\n' + icons.map((ic, i) => {
    const p = 'sale.' + key + '.h' + (i + 1);
    return `          <div class="hl__item"><span class="hl__ico"><svg aria-hidden="true"><use href="#${ic}"/></svg></span>` +
      `<b>${esc(T[p + '.t'])}</b><span>${esc(T[p + '.d'])}</span></div>`;
  }).join('\n') + '\n        </div>\n';
}

/* El primer bloque de una página interna (título, entrada, primeras fotos) es
   lo que se ve al cargar y lo que Google mide como LCP. Con .reveal nace en
   opacity:0 y espera a que app.js —al final del documento— lo destape: el
   título tarda en pintarse lo que tarde el guion. Aquí se pinta de entrada; la
   animación queda para lo que aparece al bajar. */
function showFirstScreen(body) {
  const end = body.indexOf('</section>');
  if (end < 0) return body;
  const first = body.slice(0, end).replace(/\sclass="([^"]*)"/g, (m, cls) => {
    const kept = cls.split(/\s+/).filter((c) => c && c !== 'reveal');
    return kept.length ? ' class="' + kept.join(' ') + '"' : '';
  });
  return first + body.slice(end);
}

function saleCrumbs(key, lang) {
  const T = DICT[lang];
  return `<nav class="crumbs" data-i18n-aria="a11y.crumbs" aria-label="${escAttr(T['a11y.crumbs'])}">` +
    `<a href="#" data-page="home">${esc(T['nav.home'])}</a><span aria-hidden="true">›</span>` +
    `<a href="#" data-page="venta">${esc(T['nav.sale'])}</a><span aria-hidden="true">›</span>` +
    `<span aria-current="page">${esc(T['sale.' + key + '.t'])}</span></nav>\n      `;
}

function saleOthers(key, lang) {
  const others = Object.keys(LISTINGS).filter((k) => k !== key);
  if (!others.length) return '';
  return `<section class="section section--alt sale-others">
  <div class="wrap">
    <h2 class="sale-others__h">${esc(DICT[lang]['sale.others'])}</h2>
    <div class="sale-cards sale-cards--others">
${others.map((k) => saleCard(k, lang)).join('\n')}
    </div>
  </div>
</section>
`;
}

function saleBand(lang, waKey) {
  const T = DICT[lang];
  return `<section class="sale-band">
  <div class="wrap sale-band__inner">
    <div>
      <h2>${esc(T['sale.band.t'])}</h2>
      <p>${esc(T['sale.band.d'])}</p>
    </div>
    <div class="sale-band__cta">
      <a class="btn btn--brand" href="https://wa.me/${WA_NUMBER}" data-wa="${waKey}" target="_blank" rel="noopener"><svg aria-hidden="true"><use href="#i-wa"/></svg><span>${esc(T['sale.band.btn'])}</span></a>
      <span class="sale-band__line">${esc(T['sale.line'])}: ${fmtPhone(SALES_NUMBER)}</span>
    </div>
  </div>
</section>
`;
}

/* Barra fija del teléfono en la ficha de una casa: el precio y el botón,
   siempre a mano. En escritorio no se muestra (está la columna lateral). */
function saleBar(lang, key) {
  const T = DICT[lang];
  return `<div class="sale-bar">
  <span class="sale-bar__price">${esc(T['sale.' + key + '.price'] || T['sale.price'])}</span>
  <a class="btn btn--brand" href="https://wa.me/${WA_NUMBER}" data-wa="venta" target="_blank" rel="noopener"><svg aria-hidden="true"><use href="#i-wa"/></svg><span>${esc(T['sale.ask'])}</span></a>
</div>
`;
}

/* Precio de referencia en dólares (18/12/2026). El comprador de fuera no piensa
   en pesos. La tasa y su fecha viven en tools/config/venta.json; sin tasa no se
   publica nada. Se redondea al millar: es una referencia, no un precio. */
const SALE_TXT = require('./venta-textos.js');
function saleUsd(key, lang) {
  const v = CONFIG.venta || {};
  const rate = Number(v.usdRate);
  const price = LISTINGS[key].price;
  if (!rate || !price) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v.usdDate || '');
  if (!m) throw new Error('tools/config/venta.json: usdDate debe ser AAAA-MM-DD');
  const usd = fmtNum(Math.round(price / rate / 1000) * 1000, lang);
  const date = lang === 'de' ? m[3] + '.' + m[2] + '.' + m[1]
    : lang === 'en' ? Number(m[3]) + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m[2] - 1] + ' ' + m[1]
    : m[3] + '/' + m[2] + '/' + m[1];
  return { usd, date };
}
function saleUsdLine(key, lang) {
  const u = saleUsd(key, lang);
  return u ? SALE_TXT[lang].usd.replace('{usd}', u.usd).replace('{date}', u.date) : '';
}
function saleFaq(key, lang) {
  const X = SALE_TXT[lang];
  const u = saleUsd(key, lang);
  const fill = (t) => t.replace('{price}', DICT[lang]['sale.' + key + '.price'])
    .replace('{phone}', fmtPhone(SALES_NUMBER))
    .replace('{usdSentence}', u ? X.usdSentence.replace('{usd}', u.usd).replace('{date}', u.date) : '');
  return `
        <h2>${esc(X.faqTitle)}</h2>
${X.faq.map(([q, a]) => `        <p class="qa"><b>${esc(q)}</b><br>${fill(a)}</p>`).join('\n')}
`;
}

function decorateSale(page, lang, body) {
  const must = (ok, what) => { if (!ok) throw new Error(page.id + ' (' + lang + '): no se encuentra ' + what); };
  if (page.id === 'venta') {
    return saleIntro(lang, body) + '\n' + saleBand(lang, 'ventas');
  }
  if (page.listing) {
    const k = page.listing;
    must(body.includes('<div class="listing__head reveal">'), '.listing__head');
    body = body.replace('<div class="listing__head reveal">', () => '<div class="listing__head reveal">\n      ' + saleCrumbs(k, lang));
    must(/<ul class="facts">[\s\S]*?<\/ul>\n/.test(body), 'la lista de cifras');
    body = body.replace(/<ul class="facts">[\s\S]*?<\/ul>\n/, (m) => m + saleHighlights(k, lang));
    const usdLine = saleUsdLine(k, lang);
    if (usdLine) {
      must(/<p class="listing__price">[^<]*<\/p>\n/.test(body), '.listing__price');
      body = body.replace(/(<p class="listing__price">[^<]*<\/p>\n)/, (m) => m + '          <p class="listing__usd">' + esc(usdLine) + '</p>\n');
    }
    must(/\n\s*<\/div>\s*<aside class="listing__side/.test(body), 'el cierre de .listing__body');
    body = body.replace(/\n(\s*<\/div>\s*<aside class="listing__side)/, (_m, tail) => saleFaq(k, lang) + tail);
    return body + '\n' + saleOthers(k, lang) + '\n' + saleBand(lang, 'venta') + '\n' + saleBar(lang, k);
  }
  return body;
}

/* Número de fotos sobre cada tarjeta de casa, en cualquier página. Las que ya
   hubiera se quitan antes de poner la nueva: el generador reescribe index.html
   sobre sí mismo y, sin esto, cada compilación apilaba otra insignia. */
function addPhotoCounts(html) {
  return html.replace(/(<a class="sale-card[^"]*"[^>]*\sdata-page="venta-(s\d+)"[^>]*>\s*<div class="sale-card__img">)(?:<span class="sale-card__count">[\s\S]*?<\/span>)*/g, (m, open, key) => {
    if (!LISTINGS[key]) throw new Error('Tarjeta de una casa que no existe: ' + key);
    return open + `<span class="sale-card__count"><svg aria-hidden="true"><use href="#i-images"/></svg>${LISTINGS[key].count}</span>`;
  });
}

function buildProjectList(lang, pageUrl) {
  const T = DICT[lang];
  return {
    '@type': 'ItemList',
    '@id': pageUrl + '#proyectos',
    name: T['prj.title'],
    numberOfItems: PROJECTS.length,
    itemListElement: PROJECTS.map(([key, slug], n) => ({
      '@type': 'ListItem',
      position: n + 1,
      item: {
        '@type': 'CreativeWork',
        name: T['prj.' + key + '.t'],
        temporalCoverage: T['prj.' + key + '.y'].replace('–', '/'),
        description: T['prj.' + key + '.d'],
        locationCreated: { '@type': 'Place', name: T['prj.' + key + '.l'] },
        creator: { '@id': BASE + '#organizacion' },
        image: BASE + 'assets/img/proyectos/' + slug + '-thumb.jpg'
      }
    }))
  };
}

function rebuildJsonLd(html, lang, pageUrl) {
  const m = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  if (!m) throw new Error('No se encontró el bloque JSON-LD');
  const data = JSON.parse(m[1]);
  const T = DICT[lang];

  // Los nodos derivados se regeneran en cada ejecución; si no se purgan primero,
  // el generador los acumularía al reescribir index.html sobre sí mismo.
  const DERIVED = ['FAQPage', 'ItemList', 'WebPage'];
  data['@graph'] = data['@graph'].filter((n) => DERIVED.indexOf(n['@type']) === -1);

  for (const node of data['@graph']) {
    if (node['@type'] === 'GeneralContractor') {
      node.description = T['meta.desc'];
      node.hasOfferCatalog = {
        '@type': 'OfferCatalog',
        name: T['svc.title'],
        itemListElement: buildServiceList(lang)
      };
    }
    if (node['@type'] === 'WebSite') {
      node.inLanguage = LOCALES[lang].htmlLang;
    }
    // Ingeniero: matrícula y foto solo si están en tools/config/site.json.
    if (node['@id'] === BASE + '#ingeniero') {
      const copnia = String(CONFIG.site.copnia || '').trim();
      if (copnia) {
        node.hasCredential = {
          '@type': 'EducationalOccupationalCredential',
          credentialCategory: 'Matrícula profesional',
          identifier: copnia,
          recognizedBy: { '@type': 'Organization', name: 'Consejo Profesional Nacional de Ingeniería (COPNIA)', url: 'https://www.copnia.gov.co/' }
        };
      } else delete node.hasCredential;
      if (CONFIG.site.engineerPhoto) node.image = BASE + CONFIG.site.engineerPhoto; else delete node.image;
    }
  }

  data['@graph'].push({
    '@type': 'WebPage',
    '@id': pageUrl + '#pagina',
    url: pageUrl,
    name: T['meta.title'],
    description: T['meta.desc'],
    inLanguage: LOCALES[lang].htmlLang,
    isPartOf: { '@id': BASE + '#sitio' },
    about: { '@id': BASE + '#organizacion' },
    dateModified: lastmodOf(PAGES[0], lang),
    primaryImageOfPage: BASE + 'assets/img/brand/og-image.jpg'
  });
  data['@graph'].push(buildProjectList(lang, pageUrl));
  data['@graph'].push(buildFaqJsonLd(lang, pageUrl));

  // Reemplazo con función: en una cadena de reemplazo, "$$" significa un "$"
  // literal y "$1" una retrorreferencia, así que el JSON se corrompería.
  const block = '<script type="application/ld+json">\n' + JSON.stringify(data, null, 2) + '\n</script>';
  return html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, () => block);
}

/* --------------------------------- Datos estructurados de páginas secundarias
   Una página legal no necesita el catálogo de servicios ni el portafolio: basta
   con declarar de qué trata, a qué sitio pertenece y en qué punto del árbol
   está. El BreadcrumbList es lo que dibuja la miga de pan bajo el resultado de
   búsqueda. La organización se referencia por @id, ya descrita en la portada. */
function buildSecondaryJsonLd(html, lang, page, at, meta) {
  const T = DICT[lang];
  const homeUrl = BASE + (LOCALES[lang].dir ? LOCALES[lang].dir + '/' : '');

  /* Las páginas de servicio cuelgan de la sección «Servicios» de la portada, de
     modo que la miga de pan tiene tres niveles en lugar de dos. */
  const crumbs = [{ '@type': 'ListItem', position: 1, name: T['nav.home'], item: homeUrl }];
  if (page.service) {
    crumbs.push({ '@type': 'ListItem', position: 2, name: T['nav.services'], item: homeUrl + '#servicios' });
  }
  if (page.project) {
    crumbs.push({ '@type': 'ListItem', position: 2, name: T['nav.projects'], item: homeUrl + '#proyectos' });
  }
  // Las páginas locales cuelgan de «Cobertura»: Inicio › Cobertura › municipio.
  if (page.local) {
    const covAt = locate(PAGES.find((p) => p.id === 'cobertura'), lang);
    crumbs.push({ '@type': 'ListItem', position: 2, name: T['nav.coverage'], item: covAt.url });
  }
  if (page.listing) {
    const ventaAt = locate(PAGES.find((p) => p.id === 'venta'), lang);
    crumbs.push({ '@type': 'ListItem', position: 2, name: T['nav.sale'], item: ventaAt.url });
  }
  /* La miga se dibuja bajo el resultado de búsqueda, así que lleva el nombre de
     la página a secas: el sufijo de marca del <title> ahí sobra. */
  const crumbName = meta.title.split(' | ')[0].trim();
  crumbs.push({ '@type': 'ListItem', position: crumbs.length + 1, name: crumbName, item: at.url });

  const graph = [
    /* El grafo de cada página tiene que sostenerse solo: estos dos nodos son
       los que hacen que publisher, provider y creator apunten a algo. */
    COMPACT.org,
    Object.assign({}, COMPACT.site, { inLanguage: LOCALES[lang].htmlLang }),
    {
      '@type': 'WebPage',
      '@id': at.url + '#pagina',
      url: at.url,
      name: meta.title,
      description: meta.desc,
      inLanguage: LOCALES[lang].htmlLang,
      isPartOf: { '@id': BASE + '#sitio' },
      publisher: { '@id': BASE + '#organizacion' },
      dateModified: lastmodOf(page, lang),
      primaryImageOfPage: pageImage(page, lang).url
    },
    { '@type': 'BreadcrumbList', '@id': at.url + '#miga', itemListElement: crumbs }
  ];

  /* El nombre y la descripción del servicio se toman del diccionario, los mismos
     que ya usa la tarjeta de la portada: así no hay dos versiones del texto que
     puedan quedar desincronizadas. */
  if (page.service) {
    const n = page.service;
    if (!T['svc.' + n + '.t']) throw new Error('No existe la clave svc.' + n + '.t en "' + lang + '"');
    graph.push({
      '@type': 'Service',
      '@id': at.url + '#servicio',
      name: T['svc.' + n + '.t'],
      description: T['svc.' + n + '.d'],
      serviceType: T['svc.' + n + '.t'],
      url: at.url,
      provider: { '@id': BASE + '#organizacion' },
      areaServed: AREA_SERVED
    });
  }

  /* Cada obra se declara como CreativeWork, igual que en el listado de la
     portada, pero aquí con su URL propia y todas sus fotografías. */
  if (page.project) {
    const k = page.project;
    const p = PHOTOS[k];
    const imgs = [];
    for (let i = 1; i <= p.count; i++) {
      imgs.push(BASE + 'assets/img/proyectos/' + p.slug + '-' + i + '.jpg');
    }
    graph.push({
      '@type': 'CreativeWork',
      '@id': at.url + '#obra',
      name: T['prj.' + k + '.t'],
      url: at.url,
      description: T['prj.' + k + '.d'],
      temporalCoverage: T['prj.' + k + '.y'].replace('–', '/'),
      locationCreated: { '@type': 'Place', name: T['prj.' + k + '.l'] },
      creator: { '@id': BASE + '#organizacion' },
      inLanguage: LOCALES[lang].htmlLang,
      image: imgs
    });
  }

  /* Cada casa en venta es un RealEstateListing sobre una vivienda
     unifamiliar, con su precio en pesos; el vendedor es la propia organización. */
  if (page.listing) {
    const k = page.listing;
    const l = LISTINGS[k];
    const imgs = [];
    for (let i = 1; i <= l.count; i++) imgs.push(BASE + 'assets/img/venta/' + l.slug + '-' + i + '.jpg');
    const m2 = (v) => ({ '@type': 'QuantitativeValue', value: v, unitCode: 'MTK' });
    graph.push({
      '@type': 'RealEstateListing',
      '@id': at.url + '#inmueble',
      name: T['sale.' + k + '.t'],
      description: meta.desc,
      url: at.url,
      inLanguage: LOCALES[lang].htmlLang,
      datePosted: l.posted,
      image: imgs,
      offers: {
        '@type': 'Offer',
        businessFunction: 'http://purl.org/goodrelations/v1#Sell',
        ...(l.price ? { price: l.price, priceCurrency: 'COP' } : {}),
        availability: 'https://schema.org/InStock',
        seller: { '@id': BASE + '#organizacion' }
      },
      about: {
        '@type': 'SingleFamilyResidence',
        name: T['sale.' + k + '.t'],
        floorSize: m2(l.built),
        numberOfBedrooms: l.bedrooms,
        numberOfBathroomsTotal: l.bathrooms,
        additionalProperty: [{ '@type': 'PropertyValue', name: 'Lot size', value: l.lot, unitCode: 'MTK' }],
        // Departamento confirmado el 30/10/2026; municipio, donde la empresa lo dio (26/11/2026).
        address: Object.assign({ '@type': 'PostalAddress' },
          l.locality ? { addressLocality: l.locality } : {},
          { addressRegion: 'Quindío', addressCountry: 'CO' })
      }
    });
  }

  /* La página general de venta declara la lista de casas: le dice a Google y a
     los asistentes de IA que es un listado de inmuebles y cuáles son. Cada
     elemento va con su URL, no con @id: el nodo de la casa vive en otra página. */
  if (page.id === 'venta') {
    const keys = Object.keys(LISTINGS);
    graph.push({
      '@type': 'ItemList',
      '@id': at.url + '#casas',
      name: crumbName,
      numberOfItems: keys.length,
      itemListElement: keys.map((k, i) => {
        const lp = PAGES.find((p) => p.listing === k);
        if (!lp) throw new Error('La casa ' + k + ' no tiene página');
        return {
          '@type': 'ListItem',
          position: i + 1,
          url: locate(lp, lang).url,
          name: T['sale.' + k + '.t'],
          image: BASE + 'assets/img/venta/' + LISTINGS[k].slug + '-1.jpg'
        };
      })
    });
  }

  /* Las guías son artículos con autor y fecha: los buscadores y los asistentes
     de IA dan más peso a un texto fechado y firmado que a una página suelta. */
  if (page.guide) {
    graph.push({
      '@type': 'Article',
      '@id': at.url + '#articulo',
      headline: crumbName,
      description: meta.desc,
      url: at.url,
      inLanguage: LOCALES[lang].htmlLang,
      mainEntityOfPage: { '@id': at.url + '#pagina' },
      author: { '@id': BASE + '#organizacion' },
      publisher: { '@id': BASE + '#organizacion' },
      datePublished: page.guide,
      dateModified: lastmodOf(page, lang),
      image: pageImage(page, lang).url,
      spatialCoverage: { '@type': 'Place', name: 'Quindío, Colombia' }
    });
  }

  /* Página local: el servicio de construcción en ese municipio, con su
     areaServed propio (la ciudad dentro de su departamento). */
  if (page.local) {
    graph.push({
      '@type': 'Service',
      '@id': at.url + '#servicio',
      name: crumbName,
      serviceType: T['svc.1.t'],
      url: at.url,
      provider: { '@id': BASE + '#organizacion' },
      areaServed: {
        '@type': 'City', name: page.local,
        containedInPlace: { '@type': 'AdministrativeArea', name: page.region + ', Colombia' }
      }
    });
  }

  /* Preguntas frecuentes de la página (las escritas como
     <p><b>¿Pregunta?</b><br>Respuesta</p>): se declaran como FAQPage. */
  const faq = buildPageFaq(html, at);
  if (faq) graph.push(faq);

  const data = { '@context': 'https://schema.org', '@graph': graph };
  const block = '<script type="application/ld+json">\n' + JSON.stringify(data, null, 2) + '\n</script>';
  return html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, () => block);
}

function buildPageFaq(html, at) {
  const main = (html.match(/<main id="main">([\s\S]*?)<\/main>/) || [])[1] || '';
  const text = (x) => x.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  const qa = [...main.matchAll(/<p(?: class="qa")?><b>([^<]*\?)<\/b><br>([\s\S]*?)<\/p>/g)]
    .map((m) => ({ q: text(m[1]), a: text(m[2]) })).filter((x) => x.q && x.a);
  if (qa.length < 2) return null;
  return {
    '@type': 'FAQPage',
    '@id': at.url + '#faq',
    mainEntity: qa.map((x) => ({ '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } }))
  };
}

/* ------------------------------------------------------ Cabecera del documento */
function rewriteHead(html, lang, page, at, meta) {
  const L = LOCALES[lang];

  // data-pid: el id de la página, para que la medición (app.js) sepa desde qué
  // página llega cada contacto sin depender del slug, que cambia por idioma.
  html = html.replace(/<html lang="[^"]*"(?: data-pid="[^"]*")?/, () => `<html lang="${L.htmlLang}" data-pid="${page.id}"`);
  html = html.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${esc(meta.title)}</title>`);
  html = html.replace(/(<meta name="description" content=")[^"]*(">)/, (_m, a, b) => a + escAttr(meta.desc) + b);
  html = html.replace(/(<link rel="canonical" href=")[^"]*(">)/, (_m, a, b) => a + at.url + b);

  html = html.replace(/(<meta property="og:title" content=")[^"]*(">)/, (_m, a, b) => a + escAttr(meta.title) + b);
  html = html.replace(/(<meta property="og:description" content=")[^"]*(">)/, (_m, a, b) => a + escAttr(meta.desc) + b);
  html = html.replace(/(<meta property="og:url" content=")[^"]*(">)/, (_m, a, b) => a + at.url + b);
  html = html.replace(/(<meta property="og:locale" content=")[^"]*(">)/, (_m, a, b) => a + L.ogLocale + b);
  html = html.replace(/(<meta name="twitter:title" content=")[^"]*(">)/, (_m, a, b) => a + escAttr(meta.title) + b);
  html = html.replace(/(<meta name="twitter:description" content=")[^"]*(">)/, (_m, a, b) => a + escAttr(meta.desc) + b);

  const img = pageImage(page, lang);
  html = html.replace(/(<meta property="og:image" content=")[^"]*(">)/, (_m, a, b) => a + img.url + b);
  html = html.replace(/(<meta property="og:image:width" content=")[^"]*(">)/, (_m, a, b) => a + img.w + b);
  html = html.replace(/(<meta property="og:image:height" content=")[^"]*(">)/, (_m, a, b) => a + img.h + b);
  html = html.replace(/(<meta property="og:image:alt" content=")[^"]*(">)/, (_m, a, b) => a + escAttr(img.alt) + b);
  html = html.replace(/(<meta name="twitter:image" content=")[^"]*(">)/, (_m, a, b) => a + img.url + b);

  const alts = langsOf(page).filter((l) => l !== lang).map((l) => LOCALES[l].ogLocale);
  html = html.replace(/(<meta property="og:locale:alternate" content="[^"]*">\s*)+/,
    alts.map((a) => `<meta property="og:locale:alternate" content="${a}">\n`).join(''));

  /* hreflang: cada versión debe apuntar a la traducción de ESTA página, no a la
     portada. Con slugs distintos por idioma, dejarlos fijos sería un error. */
  const alt = (hasLang(page, 'es') ? [`<link rel="alternate" hreflang="es-CO" href="${locate(page, 'es').url}">`] : [])
    .concat(langsOf(page).map((l) => `<link rel="alternate" hreflang="${l}" href="${locate(page, l).url}">`))
    .concat(`<link rel="alternate" hreflang="x-default" href="${locate(page, X_DEFAULT).url}">`)
    .join('\n') + '\n';
  html = html.replace(/(<link rel="alternate" hreflang="[^"]*" href="[^"]*">\s*)+/, () => alt);

  // Rutas relativas hacia la raíz del sitio
  if (at.up) {
    html = html.replace(/(\s(?:href|src|data-src)=")(assets\/)/g, `$1${at.up}$2`);
    html = html.replace(/(\s(?:href|src)=")(site\.webmanifest)/g, `$1${at.up}$2`);

    // srcset e imagesrcset llevan varias rutas separadas por comas, así que hay
    // que anteponer el prefijo a todas. La primera va pegada a la comilla de
    // apertura, de ahí que las comillas también cuenten como separador.
    html = html.replace(/\s(?:data-)?(?:image)?srcset="([^"]*)"/g, (attr) =>
      attr.replace(/(^|[\s,"])(assets\/)/g, `$1${at.up}$2`));
  }

  /* Conmutador de idioma: lleva a la MISMA página en el otro idioma, respetando
     que cada una tiene su propio slug. */
  for (const l of Object.keys(LOCALES)) {
    const target = l === lang ? './' : at.up + locate(page, l).parts.join('/') + (locate(page, l).parts.length ? '/' : '');
    html = html.replace(
      new RegExp(`(<a href=")[^"]*(" hreflang="${l}" lang="${l}" data-lang="${l}")(?:\\s+aria-current="true")?`),
      (_m, a, b) => a + (target || './') + b + (l === lang ? ' aria-current="true"' : '')
    );
  }
  html = html.replace(/(<span id="langCurrent">)[^<]*(<\/span>)/, (_m, a, b) => a + lang.toUpperCase() + b);

  return page.id === 'home'
    ? rebuildJsonLd(html, lang, at.url)
    : buildSecondaryJsonLd(html, lang, page, at, meta);
}

/* Marca de origen (25/11/2026). Sofy, el asistente conectado al WhatsApp de la
   empresa, la busca para saber que la conversación viene de la página y mandar
   la bienvenida comercial, y no hacerlo en chats personales o de proveedores.
   Todo mensaje a la línea general queda así:

     <saludo «les escribo desde su página web»>

     [YU-WEB]

     <lo que pide esa página o ese botón>

   La marca no prueba nada —se puede copiar o reenviar—: solo es una pista.
   Va una sola vez: si el cuerpo ya la trajera, se quita antes de añadirla.
   app.js arma el cotizador y el rescate del formulario con la misma forma.

   La línea de ventas de casas (26/11/2026) lleva su propia marca, [YU-WEB-VENTAS],
   al final y en su propio párrafo: quien atiende ve primero la casa que le
   preguntan, y la marca dice que el comprador llegó por la página. Es distinta
   a propósito: quien busque «[YU-WEB]» exacto no la confunde con una cotización
   de obra, y la bienvenida de construcción no le llega a un comprador. */
const WA_TAG = '[YU-WEB]';
const WA_TAG_SALES = '[YU-WEB-VENTAS]';
const WA_TAG_RE = /[ \t]*\[\s*yu\s*[-‐‑–—_ ]?\s*web\s*\][ \t]*/gi;
const WA_TAG_SALES_RE = /[ \t]*\[\s*yu\s*[-‐‑–—_ ]?\s*web\s*[-‐‑–—_ ]?\s*ventas\s*\][ \t]*/gi;
const waStrip = (s) => String(s).replace(WA_TAG_SALES_RE, ' ').replace(WA_TAG_RE, ' ').trim();
function waCompose(T, body) {
  if (!T['wa.hello']) throw new Error('Falta la clave wa.hello');
  return T['wa.hello'] + '\n\n' + WA_TAG + '\n\n' + waStrip(body);
}
function waComposeSales(body) {
  return waStrip(body) + '\n\n' + WA_TAG_SALES;
}

/* --------------------------------------------- Mensajes de WhatsApp
   El texto va escrito en el href, no lo pone JavaScript. Así el enlace lleva el
   mensaje aunque el guion no haya cargado todavía, y no depende de que el
   navegador tenga en caché la misma versión del HTML y del guion. */
function writeWhatsAppLinks(html, lang, page) {
  const T = DICT[lang];
  /* Se localiza la etiqueta completa y luego se sustituye su href, igual que en
     rewritePageLinks. Antes se exigía que data-wa fuera pegado al href y en ese
     orden: bastaba meter un class= entre medias para que el enlace se publicara
     sin mensaje, y en silencio. */
  return html.replace(/<a\s[^>]*\sdata-wa="([a-z]+)"[^>]*>/g, (tag, key) => {
    /* En la sección de venta quien escribe es un comprador: el botón flotante,
       el del pie y cualquier otro llevan el mensaje de la casa (o de la sección),
       no el de «tengo un proyecto». */
    if (page && page.sales && key !== 'venta' && key !== 'ventas') key = page.listing ? 'venta' : 'ventas';
    let msg = T['wa.' + key];
    if (!msg) throw new Error('Falta la clave wa.' + key + ' en "' + lang + '"');

    /* {servicio} y {obra} se sustituyen por el nombre traducido de ESTA página:
       una sola clave sirve para las seis páginas de servicio y las nueve de
       obra, y el mensaje llega diciendo de dónde viene. */
    if (msg.indexOf('{servicio}') > -1) {
      if (!page || !page.service) throw new Error('wa.' + key + ' usa {servicio} en una página sin servicio: ' + (page && page.id));
      msg = msg.replace('{servicio}', T['svc.' + page.service + '.t']);
    }
    if (msg.indexOf('{obra}') > -1) {
      if (!page || !page.project) throw new Error('wa.' + key + ' usa {obra} en una página sin obra: ' + (page && page.id));
      msg = msg.replace('{obra}', T['prj.' + page.project + '.t']);
    }

    if (msg.indexOf('{casa}') > -1) {
      if (!page || !page.listing) throw new Error('wa.' + key + ' usa {casa} en una página sin casa: ' + (page && page.id));
      msg = msg.replace('{casa}', T['sale.' + page.listing + '.t']);
    }

    const number = page && page.sales ? SALES_NUMBER : WA_NUMBER;
    msg = number === WA_NUMBER ? waCompose(T, msg) : waComposeSales(msg);
    const href = 'https://wa.me/' + number + '?text=' + encodeURIComponent(msg);
    return /\shref="/.test(tag)
      ? tag.replace(/\shref="[^"]*"/, () => ' href="' + href + '"')
      : tag.replace(/^<a/, '<a href="' + href + '"');
  });
}

/* --------------------------------------------- Diccionario por idioma
   tools/i18n.js es la fuente y lleva los cinco idiomas (134 KB), pero cada
   página solo necesita el suyo: el HTML ya viene traducido y el guion únicamente
   arma el mensaje del cotizador, los títulos de la galería y los avisos del
   formulario. Se emite un archivo por idioma y cada página carga el que le toca,
   con lo que la descarga baja a una quinta parte. El objeto conserva la forma
   { <idioma>: { … } } que espera app.js, así que el guion no cambia. */
function writeLangDict(lang) {
  const out =
    '/* Generado por tools/build-i18n.js a partir de tools/i18n.js — no editar a mano. */\n' +
    'window.YU_I18N = ' + JSON.stringify({ [lang]: DICT[lang] }, null, 2) + ';\n';
  fs.writeFileSync(path.join(ROOT, 'assets/js/i18n.' + lang + '.js'), out, 'utf8');
  return out.length;
}

/* Apunta la etiqueta <script> al diccionario del idioma de la página. Se aplica
   después de rewriteHead, que ya ha antepuesto "../" en /en/ y /pt/. */
function useLangDict(html, lang) {
  // Acepta "i18n.js" y también "i18n.es.js": el generador reescribe index.html
  // sobre sí mismo, así que a partir de la segunda ejecución la etiqueta del
  // documento fuente ya viene sustituida.
  const re = /((?:\.\.\/)*assets\/js\/)i18n(?:\.[a-z]{2})?\.js/;
  if (!re.test(html)) throw new Error('No se encontró la etiqueta de i18n.js');
  return html.replace(re, (_m, dir) => dir + 'i18n.' + lang + '.js');
}

/* ------------------------------------------------------- Rompe-caché
   GitHub Pages sirve los recursos con max-age=600. Sin una marca de versión, un
   visitante puede quedarse con el CSS o el guion viejo junto al HTML nuevo. La
   marca es el hash del contenido: solo cambia cuando el archivo cambia.

   El hash se calcula sobre el texto con saltos de línea normalizados. Git
   entrega los archivos con CRLF en Windows y con LF en Linux, así que hashear
   los bytes crudos daría una huella distinta en cada sistema y el generador
   reescribiría el HTML en cada clon sin que el contenido hubiera cambiado. */
function hashOf(relFromRoot) {
  const file = path.join(ROOT, relFromRoot);
  if (!fs.existsSync(file)) return null;
  const text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  return require('crypto').createHash('sha1').update(text, 'utf8').digest('hex').slice(0, 8);
}

function stampAssets(html) {
  return html.replace(
    /((?:\.\.\/)*assets\/(?:css|js)\/[a-z0-9.-]+\.(?:css|js))(?:\?v=[a-f0-9]+)?/g,
    (m, rel) => {
      // Las páginas secundarias en /en/ y /pt/ están a dos niveles: "../../assets/…"
      const hash = hashOf(rel.replace(/^(?:\.\.\/)+/, ''));
      return hash ? rel + '?v=' + hash : m;
    }
  );
}

/* --------------------------------------------------------------- Analítica
   La etiqueta va justo antes de </body>, con defer, para que no compita con el
   pintado. Si no hay token no se emite nada: el sitio queda exactamente igual
   que antes y la política de datos sigue siendo cierta al pie de la letra.

   La marca <!-- analitica --> permite que la operación sea idempotente: en la
   siguiente ejecución se reemplaza el bloque anterior en lugar de acumularlo. */
function writeAnalytics(html) {
  // Cloudflare Web Analytics entra 2 s después del load: con type="module"
  // seguía ejecutándose dentro de la ventana que Lighthouse mide como TBT. Una
  // analítica sin cookies no necesita llegar antes; el visitante, sí.
  const block = ANALYTICS_TOKEN
    ? '<!-- analitica -->\n<script>addEventListener(\'load\',function(){setTimeout(function(){' +
      'var s=document.createElement(\'script\');s.defer=true;' +
      's.src=\'https://static.cloudflareinsights.com/beacon.min.js\';' +
      's.setAttribute(\'data-cf-beacon\',\'{"token": "' + ANALYTICS_TOKEN + '"}\');' +
      'document.body.appendChild(s);},2000);});</script>\n<!-- /analitica -->\n'
    : '';

  if (/<!-- analitica -->[\s\S]*?<!-- \/analitica -->\n?/.test(html)) {
    return html.replace(/<!-- analitica -->[\s\S]*?<!-- \/analitica -->\n?/, () => block);
  }
  return block ? html.replace('</body>', () => block + '</body>') : html;
}

/* ------------------------------------------------------------------ 404
   GitHub Pages entrega esta página con el contenido de 404.html pero bajo la
   URL que el visitante pidió. Si alguien escribe mal /servicios/obra-civil/,
   una ruta relativa como "assets/css/styles.css" se resolvería contra esa
   carpeta inexistente: la página saldría sin estilos y el botón de volver
   apuntaría a sí misma. Por eso aquí las rutas se dejan absolutas desde la raíz
   del dominio, calculadas a partir de BASE. */
function write404() {
  const file = path.join(ROOT, '404.html');
  if (!fs.existsSync(file)) return false;
  const root = new URL(BASE).pathname;   // p. ej. "/yu-constructores/"
  let h = fs.readFileSync(file, 'utf8');

  h = h.replace(/\s(href|src)="[^"]*?(assets\/[^"?]*)(?:\?v=[a-f0-9]+)?"/g, (m, attr, rel) => {
    const hash = /\.(css|js)$/.test(rel) ? hashOf(rel) : null;
    return ' ' + attr + '="' + root + rel + (hash ? '?v=' + hash : '') + '"';
  });
  /* data-home sin valor es la portada en español; data-home="fr", la de ese
     idioma. Quien llega aquí desde /fr/ con un enlace roto no lee español. */
  h = h.replace(/(<a\b[^>]*?)\shref="[^"]*"([^>]*\sdata-home(?:="([a-z]{2})")?)/g,
    (_m, a, b, l) => a + ' href="' + root + (l ? l + '/' : '') + '"' + b);
  // El botón de WhatsApp lleva el mismo mensaje (y la marca [YU-WEB]) que el resto del sitio.
  h = writeWhatsAppLinks(h, 'es', null);

  fs.writeFileSync(file, h, 'utf8');
  return true;
}

/* ------------------------------------------------------------------ Salida */
const source = rebase(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'));

/* Cascarón compartido: todo lo que rodea a <main> en la portada. Las páginas
   secundarias lo reutilizan tal cual, de modo que la cabecera, el pie y el
   sprite de iconos siguen existiendo en un único sitio. */
const SHELL = (() => {
  const headEnd = source.indexOf('</head>');
  const mainOpen = source.indexOf('<main id="main">');
  const mainEnd = source.indexOf('</main>');
  if (headEnd < 0 || mainOpen < 0 || mainEnd < 0) {
    throw new Error('index.html no tiene la estructura esperada: </head>, <main id="main">, </main>');
  }
  // El visor se recorta de las páginas secundarias por estos marcadores: si
  // faltan, la compilación tiene que fallar antes de escribir nada.
  if (source.indexOf('<!-- visor -->') < 0 || source.indexOf('<!-- /visor -->') < 0) {
    throw new Error('index.html no delimita el visor con <!-- visor --> … <!-- /visor -->');
  }
  return {
    head: source.slice(0, headEnd),
    prelude: source.slice(headEnd, mainOpen),
    postlude: source.slice(mainEnd + '</main>'.length)
  };
})();

/* Secciones de la portada. En una página secundaria "#servicios" tiene que
   apuntar a "../#servicios". Se detectan solas para que añadir una sección
   nueva no obligue a tocar el generador. */
const SECTIONS = [...source.matchAll(/<section[^>]*\sid="([a-z0-9-]+)"/g)].map((m) => m[1]);

function pointAnchorsHome(html, at) {
  return html.replace(/href="#([a-z0-9-]+)"/g, (m, id) =>
    SECTIONS.indexOf(id) > -1 ? `href="${at.home}#${id}"` : m);
}

/* Enlaces entre páginas del sitio. En el HTML se escribe el destino por su
   identificador —data-page="privacidad"— y aquí se resuelve al slug del idioma
   que toca y a la profundidad desde la que se enlaza. Escribir la ruta a mano
   obligaría a mantener nueve variantes sincronizadas. */
function rewritePageLinks(html, lang, at) {
  // Se localiza la etiqueta completa y luego se sustituye su href: el atributo
  // no siempre va primero (en las tarjetas viene después de class) y exigirle
  // una posición fija dejaba enlaces sin resolver.
  // El identificador admite dígitos ("obra-p4"): sin ellos en la clase, los
  // nueve enlaces del portafolio se quedaban en href="#" sin avisar de nada.
  return html.replace(/<a\s[^>]*\sdata-page="([a-z0-9-]+)"[^>]*>/g, (tag, id) => {
    const target = PAGES.find((p) => p.id === id);
    if (!target) throw new Error('data-page desconocido: "' + id + '"');
    const parts = locate(target, lang).parts;
    const href = (at.up + parts.join('/') + (parts.length ? '/' : '')) || './';
    return /\shref="/.test(tag)
      ? tag.replace(/\shref="[^"]*"/, () => ' href="' + href + '"')
      : tag.replace(/^<a/, () => '<a href="' + href + '"');
  });
}

/* Número de fotografías de cada obra. Se lee de index.html en lugar de
   repetirse aquí, para que añadir una foto no obligue a tocar dos sitios. */
/* Fecha de esta compilación. Vive arriba porque la usan tanto el sitemap como
   dateModified, y las funciones de más abajo la necesitan antes de que el
   archivo termine de leerse. */
// Fecha local (Colombia), la misma que usa git en %cs; en UTC la noche ya es «mañana».
const BUILD_DATE = new Date().toLocaleDateString('sv-SE');

/* lastmod real (12/2026): la fecha del último commit que tocó la fuente de
   cada página —o hoy, si la fuente tiene cambios sin confirmar—, en vez de la
   fecha de compilación para las 175 URL a la vez. Un lastmod que cambia en
   todas las páginas cada vez que se compila deja de ser una señal útil para
   Google. Se leen git status y git log una sola vez. */
const GIT = (() => {
  const { execSync } = require('child_process');
  const run = (c) => { try { return execSync(c, { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString(); } catch (e) { return ''; } };
  const dirty = new Set(run('git status --porcelain').split('\n').filter(Boolean).map((l) => l.slice(3).trim()));
  const last = {};
  let cur = '';
  for (const line of run('git log --format=@%cs --name-only').split('\n')) {
    if (line.startsWith('@')) cur = line.slice(1);
    else if (line.trim() && !last[line.trim()]) last[line.trim()] = cur;
  }
  return { dirty, last };
})();
function lastmodOf(page, lang) {
  const files = page.id === 'home' ? ['index.html', 'tools/i18n.js'] : [page.content + '.' + lang + '.html'];
  let best = '';
  for (const f of files) {
    const d = GIT.dirty.has(f) || [...GIT.dirty].some((x) => x.endsWith('/') && f.startsWith(x)) ? BUILD_DATE : (GIT.last[f] || BUILD_DATE);
    if (d > best) best = d;
  }
  return best || BUILD_DATE;
}

/* El número sale del JSON-LD de la portada, que es la fuente única que ya
   vigila tools/check.js. */
const WA_NUMBER = (() => {
  const ld = JSON.parse(source.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const org = ld['@graph'].find((n) => n['@type'] === 'GeneralContractor');
  return org.telephone.replace(/[^\d]/g, '');
})();

/* Línea de ventas de propiedades (30/10/2026). Vive en el mismo JSON-LD, como
   un ContactPoint aparte, y de ahí la toman este generador y tools/check.js.
   Solo la usan las páginas con sales: true. */
const SALES_NUMBER = (() => {
  const ld = JSON.parse(source.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const org = ld['@graph'].find((n) => n['@type'] === 'GeneralContractor');
  const cp = [].concat(org.contactPoint || []).find((c) => c.contactType === 'real estate sales');
  if (!cp) throw new Error('index.html no declara el ContactPoint "real estate sales" con la línea de ventas');
  return cp.telephone.replace(/[^\d]/g, '');
})();

/* "573046557120" → "+57 304 655 7120", como se escribe en el sitio. */
const fmtPhone = (n) => '+' + n.slice(0, 2) + ' ' + n.slice(2, 5) + ' ' + n.slice(5, 8) + ' ' + n.slice(8);

/* En las páginas de venta todo contacto telefónico es la línea de ventas: el
   enlace tel:, el número visible y las etiquetas accesibles que lo nombran. El
   JSON-LD se deja tal cual: describe a la empresa, y su teléfono es el general.
   La marca data-line="ventas" en <body> le dice a check.js qué número esperar. */
function useSalesLine(html) {
  const parts = html.split(/(<script type="application\/ld\+json">[\s\S]*?<\/script>)/);
  for (let i = 0; i < parts.length; i += 2) {
    parts[i] = parts[i]
      .split('wa.me/' + WA_NUMBER).join('wa.me/' + SALES_NUMBER)
      .split('tel:+' + WA_NUMBER).join('tel:+' + SALES_NUMBER)
      .split(fmtPhone(WA_NUMBER)).join(fmtPhone(SALES_NUMBER));
  }
  return parts.join('').replace(/<body([^>]*)>/, (m, a) => '<body' + a + ' data-line="ventas">');
}

/* Anchura y altura reales de un JPEG, leídas de su cabecera. og:image:width y
   og:image:height tienen que coincidir con la imagen: si mienten, WhatsApp y
   Facebook recortan mal la vista previa. Leerlo del archivo evita mantener una
   tabla de medidas a mano. */
/* width/height reales de un JPEG, para que el navegador reserve el hueco antes
   de que llegue la foto (sin saltos de maquetación). */
function dims(rel) { const d = jpegSize(rel); return ` width="${d.w}" height="${d.h}"`; }

function jpegSize(rel) {
  const b = fs.readFileSync(path.join(ROOT, rel));
  let i = 2;
  while (i < b.length - 9) {
    if (b[i] !== 0xFF) { i++; continue; }
    const marker = b[i + 1];
    if (marker >= 0xC0 && marker <= 0xCF && marker !== 0xC4 && marker !== 0xC8 && marker !== 0xCC) {
      return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
    }
    i += 2 + b.readUInt16BE(i + 2);
  }
  throw new Error('No se pudo leer el tamaño de ' + rel);
}

/* Qué fotografía representa a cada página de servicio. El trabajo entra por
   WhatsApp: cuando alguien reenvía el enlace de una obra o de un servicio, la
   vista previa tiene que mostrar ESA obra y no la imagen genérica de la marca.
   Las páginas sin obra propia (sismo, arreglos menores, cobertura y la legal)
   se quedan con la imagen de marca: es preferible a ilustrarlas con algo que
   no les corresponde. */
/* La organización y el sitio, en versión compacta, para las páginas
   secundarias. Un @id que apunta a un nodo definido en OTRA página no lo
   resuelve nadie: hasta ahora el Service de cada página de servicio quedaba
   sin prestador y cada obra sin autor, con toda la señal de negocio local
   concentrada en las tres portadas.

   Se derivan del JSON-LD de index.html —no se copian a mano— para que el NAP
   siga teniendo una sola fuente, la que ya vigila tools/check.js. Se podan las
   propiedades que dependen del idioma (description y hasOfferCatalog, que el
   generador reescribe por idioma en la portada) y las que solo tienen sentido
   en la ficha completa. */
const COMPACT = (() => {
  const ld = JSON.parse(source.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const org = ld['@graph'].find((n) => n['@type'] === 'GeneralContractor');
  const site = ld['@graph'].find((n) => n['@type'] === 'WebSite');
  if (!org || !site) throw new Error('index.html no declara GeneralContractor y WebSite en su JSON-LD');

  const pick = (node, keys) => {
    const out = {};
    for (const k of keys) if (node[k] !== undefined) out[k] = node[k];
    return out;
  };
  return {
    org: pick(org, ['@type', '@id', 'name', 'alternateName', 'url', 'logo', 'image',
      'telephone', 'email', 'taxID', 'vatID', 'address', 'geo', 'hasMap', 'sameAs', 'priceRange']),
    site: pick(site, ['@type', '@id', 'url', 'name', 'publisher'])
  };
})();

const SOCIAL_IMAGE = {
  'obra-civil': 'p1',
  'acueducto': 'p8',
  'taludes': 'p9',
  'remodelaciones': 'p2',
  'casas-campestres': 'p3',
  'exterior': 'p2',
  'extranjeros': 'p1'
};

const PHOTOS = (() => {
  /* Se localiza primero la tarjeta y después se lee cada atributo por separado:
     así reordenarlos —o llegar a la obra número diez— deja de romper nada. */
  const out = {};
  for (const m of source.matchAll(/<article class="project[^"]*"[^>]*>/g)) {
    const tag = m[0];
    const slug = (tag.match(/\sdata-slug="([a-z0-9-]+)"/) || [])[1];
    const count = (tag.match(/\sdata-count="(\d+)"/) || [])[1];
    const key = (tag.match(/\sdata-key="(p\d+)"/) || [])[1];
    if (!slug || !count || !key) {
      throw new Error('Tarjeta de obra incompleta (faltan data-slug, data-count o data-key): ' + tag.slice(0, 120));
    }
    out[key] = { slug, count: Number(count) };
  }
  return out;
})();

/* ------------------------------------------- Confianza (12/2026)
   Todo lo de aquí se publica solo cuando hay un dato real: sin foto del
   ingeniero no hay foto, sin fotos de antes y después no hay comparador, sin ID
   de YouTube no hay video. Nunca un marcador vacío a la vista del visitante. */
const MEDIA = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/config/media.json'), 'utf8'));
const REVIEW_URL = (source.match(/href="(https:\/\/g\.page\/r\/[^"]+\/review)"/) || [])[1];
if (!REVIEW_URL) throw new Error('index.html no tiene el enlace de «dejar reseña» de Google (g.page/r/…/review)');

function buildBeforeAfter(key, lang) {
  const p = PHOTOS[key];
  const base = 'assets/img/proyectos/' + p.slug;
  if (!fs.existsSync(path.join(ROOT, base + '-antes.jpg')) || !fs.existsSync(path.join(ROOT, base + '-despues.jpg'))) return '';
  const T = DICT[lang];
  const name = T['prj.' + key + '.t'];
  const pic = (which, label) => {
    const webp = base + '-' + which + '-1280.webp';
    const src = fs.existsSync(path.join(ROOT, webp)) ? `<source type="image/webp" srcset="${webp}">` : '';
    return `<picture>${src}<img src="${base}-${which}.jpg" loading="lazy" decoding="async"${dims(base + '-' + which + '.jpg')} alt="${escAttr(label + ': ' + name)}"></picture>`;
  };
  return `
      <figure class="ba" data-ba>
        <div class="ba__stage">
          ${pic('despues', T['ba.after'])}
          <div class="ba__before">${pic('antes', T['ba.before'])}</div>
          <span class="ba__tag ba__tag--b" aria-hidden="true">${esc(T['ba.before'])}</span>
          <span class="ba__tag ba__tag--a" aria-hidden="true">${esc(T['ba.after'])}</span>
          <span class="ba__handle" aria-hidden="true"></span>
          <input class="ba__range" type="range" min="0" max="100" value="50" aria-label="${escAttr(T['ba.label'])}">
        </div>
        <figcaption>${esc(T['ba.caption'])}</figcaption>
      </figure>`;
}

function buildVideo(key, lang) {
  const id = String((MEDIA.videos || {})[key] || '').trim();
  if (!id) return '';
  if (!/^[A-Za-z0-9_-]{6,20}$/.test(id)) throw new Error('tools/config/media.json: ID de YouTube no válido para ' + key);
  const T = DICT[lang];
  const poster = 'assets/img/proyectos/' + PHOTOS[key].slug + '-1';
  return `
      <div class="vfacade" data-yt="${id}">
        <button type="button" class="vfacade__btn" aria-label="${escAttr(T['video.play'])}">
          <picture><source type="image/webp" srcset="${poster}-640.webp"><img src="${poster}.jpg" loading="lazy" decoding="async"${dims(poster + '.jpg')} alt=""></picture>
          <span class="vfacade__play" aria-hidden="true"></span>
        </button>
        <p class="note">${esc(T['video.note'])}</p>
      </div>`;
}

function buildReviewCta(lang) {
  const T = DICT[lang];
  return `
      <aside class="review-cta">
        <span class="review-cta__g" aria-hidden="true"><svg><use href="#i-google"/></svg></span>
        <p><b>${esc(T['review.title'])}</b> ${esc(T['review.sub'])}</p>
        <a class="btn btn--brand btn--sm" href="${REVIEW_URL}" target="_blank" rel="noopener">${esc(T['review.cta'])}</a>
      </aside>`;
}

/* --------------------------------------------- Enlaces internos (12/2026)
   Un solo mapa decide qué obras y qué guía se enlazan al final de cada servicio,
   y a qué servicio y a qué zona enlaza cada obra. Así ninguna página queda como
   callejón sin salida y el texto de las fuentes no hay que tocarlo en 5 idiomas. */
const RELATED = {
  services: {
    'obra-civil': { projects: ['p1', 'p3', 'p5'], guide: 'costos' },
    'casas-campestres': { projects: ['p1', 'p3', 'p2'], guide: 'costos' },
    acueducto: { projects: ['p4', 'p8'], guide: 'licencia' },
    taludes: { projects: ['p9', 'p3'], guide: 'nsr10' },
    remodelaciones: { projects: ['p6', 'p7'], guide: 'licencia' },
    sismo: { projects: ['p9'], guide: 'nsr10' },
    'obras-menores': { projects: ['p7', 'p6'], guide: 'costos' },
    mantenimiento: { projects: ['p7', 'p6'], guide: 'licencia' },
    estructuras: { projects: ['p5', 'p3', 'p1'], guide: 'nsr10' },
    urbanismo: { projects: ['p3', 'p1'], guide: 'licencia' },
    consultoria: { projects: ['p5', 'p4'], guide: 'costos' }
  },
  // obra → [servicio, zona]. «home» es Armenia (la portada es la página de Armenia).
  projects: {
    p1: ['casas-campestres', 'cobertura'], p2: ['obra-civil', 'pereira'], p3: ['casas-campestres', 'pereira'],
    p4: ['acueducto', 'home'], p5: ['obra-civil', 'cobertura'], p6: ['remodelaciones', 'local-circasia'],
    p7: ['mantenimiento', 'cobertura'], p8: ['acueducto', 'pereira'], p9: ['taludes', 'pereira']
  }
};
function pageTitle(id, lang) {
  const p = PAGES.find((x) => x.id === id);
  if (!p) throw new Error('RELATED apunta a una página que no existe: ' + id);
  if (p.id === 'home') return DICT[lang]['meta.title'].split(' | ')[0];
  return readContent(p, hasLang(p, lang) ? lang : (hasLang(p, X_DEFAULT) ? X_DEFAULT : 'es')).title.split(' | ')[0];
}
function buildRelated(page, lang) {
  const T = DICT[lang];
  const items = [];
  const svc = RELATED.services[page.id];
  if (svc) {
    for (const k of svc.projects) {
      items.push([T['rel.projects'], `<a href="#" data-page="obra-${k}">${esc(T['prj.' + k + '.t'])}</a> <small>${esc(T['prj.' + k + '.l'])}</small>`]);
    }
    if (svc.guide) items.push([T['rel.guide'], `<a href="#" data-page="${svc.guide}">${esc(pageTitle(svc.guide, lang))}</a>`]);
  }
  const prj = page.project && RELATED.projects[page.project];
  if (prj) {
    items.push([T['rel.service'], `<a href="#" data-page="${prj[0]}">${esc(pageTitle(prj[0], lang))}</a>`]);
    items.push([T['rel.area'], `<a href="#" data-page="${prj[1]}">${esc(pageTitle(prj[1], lang))}</a>`]);
  }
  if (!items.length) return '';
  return `

<section class="section related-sec">
  <div class="wrap">
    <nav class="related" aria-labelledby="rel-title">
      <h2 id="rel-title">${esc(T['rel.title'])}</h2>
      <ul>
${items.map(([k, v]) => `        <li><span>${esc(k)}</span>${v}</li>`).join('\n')}
      </ul>
    </nav>
  </div>
</section>`;
}

/* Bloque del ingeniero en «Nosotros»: foto y matrícula, si existen. */
function applyEngineer(html, lang) {
  const T = DICT[lang];
  const photo = CONFIG.site.engineerPhoto;
  const copnia = String(CONFIG.site.copnia || '').trim();
  if (photo && !fs.existsSync(path.join(ROOT, photo))) throw new Error('tools/config/site.json: no existe ' + photo);
  let card = '';
  if (photo || copnia) {
    card = '\n        <div class="eng">' +
      (photo ? `<img class="eng__photo" src="${photo}" loading="lazy" decoding="async"${dims(photo)} alt="${escAttr(T['contact.engineerName'])}">` : '') +
      `<div><b>${esc(T['contact.engineerName'])}</b><span>${esc(T['contact.engineer'])}</span>` +
      (copnia ? `<span>${esc(T['eng.copnia'])}: ${esc(copnia)}</span>` : '') +
      '</div></div>\n        ';
  }
  return html.replace(/<!-- ingeniero -->[\s\S]*?<!-- \/ingeniero -->/, () => '<!-- ingeniero -->' + card + '<!-- /ingeniero -->');
}

/* Imagen social de una página: la de la obra si la tiene, la de la marca si
   no. El texto alternativo sale del diccionario, así que también viaja
   traducido en /en/ y /pt/. */
function pageImage(page, lang) {
  /* Casas en venta: la foto de portada de la casa. La página general de la
     sección usa la de la primera casa. */
  const sale = page.listing || (page.id === 'venta' ? 's1' : null);
  if (sale) {
    const rel = 'assets/img/venta/' + LISTINGS[sale].slug + '-1-og.jpg';
    if (!fs.existsSync(path.join(ROOT, rel))) {
      throw new Error('Falta la variante social ' + rel + ' — ejecute: node tools/build-images.js');
    }
    const size = jpegSize(rel);
    return { url: BASE + rel, w: size.w, h: size.h, alt: DICT[lang]['sale.' + sale + '.alt'] };
  }
  const key = page.project || SOCIAL_IMAGE[page.id];
  if (!key || !PHOTOS[key]) {
    return {
      url: BASE + 'assets/img/brand/og-image.jpg',
      w: 1200,
      h: 630,
      alt: DICT[lang]['meta.ogAlt']
    };
  }
  /* -1-og.jpg, no -1.jpg: la fotografía original llega a 640 KB y por encima de
     unos 600 KB WhatsApp deja de dibujar la vista previa. La variante social la
     produce tools/build-images.js; si falta, el generador falla en voz alta en
     lugar de publicar una tarjeta que no se ve. */
  const rel = 'assets/img/proyectos/' + PHOTOS[key].slug + '-1-og.jpg';
  if (!fs.existsSync(path.join(ROOT, rel))) {
    throw new Error('Falta la variante social ' + rel + ' — ejecute: node tools/build-images.js');
  }
  const size = jpegSize(rel);
  return { url: BASE + rel, w: size.w, h: size.h, alt: DICT[lang]['prj.' + key + '.alt'] };
}

/* Rejilla de fotografías de una obra. Se sirve la variante de 640 px, que es lo
   que ocupa una celda; el .jpg queda de respaldo. Las rutas se escriben
   relativas a la raíz y rewriteHead les antepone después los "../" que toquen. */
function buildGallery(key, lang) {
  const T = DICT[lang];
  const p = PHOTOS[key];
  if (!p) throw new Error('No se encontró data-count para la obra ' + key);
  const alt = T['prj.' + key + '.alt'] || T['prj.' + key + '.t'];
  const shots = [];
  for (let i = 1; i <= p.count; i++) {
    const base = 'assets/img/proyectos/' + p.slug + '-' + i;
    shots.push(
      '        <figure class="shot">\n' +
      '          <picture>\n' +
      `            <source type="image/webp" srcset="${base}-640.webp">\n` +
      `            <img src="${base}.jpg" loading="lazy" decoding="async"${dims(base + '.jpg')} alt="${escAttr(alt)} (${i}/${p.count})">\n` +
      '          </picture>\n' +
      '        </figure>'
    );
  }
  return '      <div class="shots">\n' + shots.join('\n') + '\n      </div>';
}

/* El contenido de cada página secundaria vive en un archivo por idioma. El
   título y la descripción viajan como comentarios al principio, junto al texto
   que describen, en lugar de en una tabla aparte del generador. */
function readContent(page, lang) {
  const file = path.join(ROOT, page.content + '.' + lang + '.html');
  if (!fs.existsSync(file)) throw new Error('Falta el contenido: ' + path.relative(ROOT, file));
  const raw = fs.readFileSync(file, 'utf8');
  const title = raw.match(/<!--\s*title:\s*([\s\S]*?)\s*-->/);
  const desc = raw.match(/<!--\s*description:\s*([\s\S]*?)\s*-->/);
  if (!title || !desc) {
    throw new Error('Faltan los comentarios "title:" y "description:" en ' + path.relative(ROOT, file));
  }
  return {
    title: title[1].trim(),
    desc: desc[1].trim(),
    // Los TODO-YU son notas para la empresa: se quedan en la fuente, no se publican.
    body: raw.replace(/<!--\s*(?:title|description):[\s\S]*?-->\s*/g, '')
      .replace(/[ \t]*<!--\s*TODO-YU[\s\S]*?-->[ \t]*\n?/g, '').trim()
  };
}

const built = [];

// El diccionario se escribe antes de sellar, para que la huella de caché se
// calcule sobre el archivo recién generado y no sobre el de la vuelta anterior.
const dictBytes = {};
for (const lang of Object.keys(LOCALES)) dictBytes[lang] = writeLangDict(lang);

for (const page of PAGES) {
  for (const lang of langsOf(page)) {
    const at = locate(page, lang);
    let meta;
    let out;

    if (page.id === 'home') {
      meta = { title: DICT[lang]['meta.title'], desc: DICT[lang]['meta.desc'] };
      out = applyEngineer(applyCalc(applyQuake(source), lang), lang);
    } else {
      const content = readContent(page, lang);
      meta = { title: content.title, desc: content.desc };
      let body = content.body;
      if (page.project) {
        if (!body.includes('<!-- galeria -->')) {
          throw new Error('Falta el marcador <!-- galeria --> en ' + page.content + '.' + lang + '.html');
        }
        body = body.replace('<!-- galeria -->', () => buildGallery(page.project, lang) +
          buildBeforeAfter(page.project, lang) + buildVideo(page.project, lang) + buildReviewCta(lang));
      }
      if (page.listing) {
        if (!body.includes('<!-- galeria-venta -->')) {
          throw new Error('Falta el marcador <!-- galeria-venta --> en ' + page.content + '.' + lang + '.html');
        }
        body = body.replace('<!-- galeria-venta -->', () => buildListingGallery(page.listing, lang));
      }
      if (page.sales) body = decorateSale(page, lang, body);
      body = applyCalc(body, lang);
      body = showFirstScreen(body);
      body += buildRelated(page, lang);
      out = SHELL.head + SHELL.prelude + '<main id="main">\n' + body + '\n</main>' + SHELL.postlude;

      // Aquí no hay héroe: precargarlo descargaría cientos de KB que no se pintan.
      out = out.replace(/\n?\s*<link rel="preload" as="image"[^>]*>/, '');

      // Ni galería: el visor sobra (salvo en las casas en venta, que sí lo usan).
      // app.js ya comprueba que exista antes de usarlo.
      if (!page.listing) out = out.replace(/<!-- visor -->[\s\S]*?<!-- \/visor -->\n?/, '');
    }

    out = addPhotoCounts(out);
    out = translateBody(out, lang);
    out = rewriteHead(out, lang, page, at, meta);
    out = writeWhatsAppLinks(out, lang, page);
    if (page.sales) out = useSalesLine(out);
    if (page.id !== 'home') out = pointAnchorsHome(out, at);
    out = rewritePageLinks(out, lang, at);
    out = useLangDict(out, lang);
    out = writeAnalytics(out);
    out = stampAssets(out);

    fs.mkdirSync(path.dirname(at.file), { recursive: true });
    fs.writeFileSync(at.file, out, 'utf8');
    built.push(('/' + at.parts.join('/') + (at.parts.length ? '/' : '')).padEnd(26) +
      (out.length / 1024).toFixed(0).padStart(3) + ' KB');
  }
}

/* ------------------------------------------------- sitemap.xml y robots.txt
   Se generan a partir de BASE en lugar de mantenerse a mano: así el dominio
   vive en un solo sitio y las cinco versiones de idioma declaran sus imágenes
   con el título traducido, no solo la española. */
const today = BUILD_DATE;

function sitemapAlternates(page) {
  return langsOf(page)
    .map((l) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${locate(page, l).url}"/>`)
    .concat(`    <xhtml:link rel="alternate" hreflang="x-default" href="${locate(page, X_DEFAULT).url}"/>`)
    .join('\n');
}

function sitemapImages(lang) {
  const T = DICT[lang];
  return PROJECTS.map(([key, slug]) =>
    '    <image:image>\n' +
    `      <image:loc>${BASE}assets/img/proyectos/${slug}-thumb.jpg</image:loc>\n` +
    `      <image:title>${esc(T['prj.' + key + '.t'] + ' — ' + T['prj.' + key + '.l'])}</image:title>\n` +
    '    </image:image>'
  ).join('\n');
}

/* Las fotografías de una obra son la prueba del trabajo hecho, y la búsqueda de
   imágenes trae visitas propias. Cada página de obra declara las suyas —todas,
   no solo la miniatura— con el título traducido de esa obra. */
function sitemapProjectImages(key, lang) {
  const T = DICT[lang];
  const p = PHOTOS[key];
  const shots = [];
  for (let i = 1; i <= p.count; i++) {
    shots.push(
      '    <image:image>\n' +
      `      <image:loc>${BASE}assets/img/proyectos/${p.slug}-${i}.jpg</image:loc>\n` +
      `      <image:title>${esc(T['prj.' + key + '.t'] + ' — ' + T['prj.' + key + '.l'])}</image:title>\n` +
      '    </image:image>'
    );
  }
  return shots.join('\n');
}

/* Fotos de una casa en venta, con su nombre y ubicación traducidos. */
function sitemapListingImages(key, lang) {
  const T = DICT[lang];
  const l = LISTINGS[key];
  const shots = [];
  for (let i = 1; i <= l.count; i++) {
    shots.push(
      '    <image:image>\n' +
      `      <image:loc>${BASE}assets/img/venta/${l.slug}-${i}.jpg</image:loc>\n` +
      `      <image:title>${esc(T['sale.' + key + '.t'] + ' — ' + T['sale.' + key + '.l'])}</image:title>\n` +
      '    </image:image>'
    );
  }
  return shots.join('\n');
}

const sitemap =
  '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n' +
  '        xmlns:xhtml="http://www.w3.org/1999/xhtml"\n' +
  '        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n\n' +
  PAGES.flatMap((page) => langsOf(page).map((lang) => {
    const at = locate(page, lang);
    const home = page.id === 'home';
    /* Jerarquía real del sitio: la portada primero; después las páginas de
       servicio, que son las que compiten por «constructora en Armenia»; luego
       las obras que las respaldan, y al final cobertura y la página legal.
       Antes todo lo que no fuera la portada valía 0.3, lo que dejaba la página
       de reparación de daños por sismo al mismo nivel que la política de
       datos. */
    const priority = home
      ? (LOCALES[lang].dir ? '0.9' : '1.0')
      : page.service || page.sales ? '0.8'
        : page.guide ? '0.7'
          : page.project ? '0.6'
            : page.local || page.id === 'pereira' ? '0.6'
              : page.id === 'cobertura' ? '0.5'
              : '0.2';
    // Las casas en venta cambian (precio, disponibilidad): se revisan cada semana.
    const changefreq = page.sales ? 'weekly' : home || page.service || page.guide ? 'monthly' : 'yearly';
    return '  <url>\n' +
      `    <loc>${at.url}</loc>\n` +
      `    <lastmod>${lastmodOf(page, lang)}</lastmod>\n` +
      `    <changefreq>${changefreq}</changefreq>\n` +
      `    <priority>${priority}</priority>\n` +
      sitemapAlternates(page) + '\n' +
      (home ? sitemapImages(lang) + '\n' : '') +
      (page.project ? sitemapProjectImages(page.project, lang) + '\n' : '') +
      (page.listing ? sitemapListingImages(page.listing, lang) + '\n' : '') +
      '  </url>';
  })).join('\n\n') +
  '\n\n</urlset>\n';

fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), sitemap, 'utf8');

const robots =
  'User-agent: *\n' +
  'Allow: /\n\n' +
  'Sitemap: ' + BASE + 'sitemap.xml\n';

fs.writeFileSync(path.join(ROOT, 'robots.txt'), robots, 'utf8');

/* ---------------------------------------------------------------- llms.txt
   Resumen en texto plano para los asistentes de IA (ChatGPT, Perplexity,
   Gemini…), que cada vez más responden «¿qué constructora hay en Armenia,
   Quindío?» sin pasar por el buscador. Se genera desde las mismas fuentes que
   el resto del sitio —NAP del JSON-LD, nombres del diccionario, rutas de
   PAGES— para que no pueda quedar desactualizado.

   Va en inglés, que es el idioma en el que esos sistemas resumen mejor, y
   aclara de entrada que Armenia es la ciudad colombiana: fuera de Colombia la
   palabra sola se lee como el país. */
function writeLlmsTxt() {
  const T = DICT.en;
  const org = COMPACT.org;
  const a = org.address;
  const url = (id, lang) => locate(PAGES.find((p) => p.id === id), lang).url;
  const line = (id, name, desc) => '- [' + name + '](' + url(id, 'en') + ')' + (desc ? ': ' + desc : '');

  const services = PAGES.filter((p) => p.service)
    .map((p) => line(p.id, T['svc.' + p.service + '.t'], T['svc.' + p.service + '.d']));
  const guides = PAGES.filter((p) => p.guide)
    .map((p) => line(p.id, readContent(p, 'en').title.split(' | ')[0]));
  const projects = PAGES.filter((p) => p.project)
    .map((p) => line(p.id, T['prj.' + p.project + '.t'] + ' — ' + T['prj.' + p.project + '.l']));
  const sales = PAGES.filter((p) => p.listing)
    .map((p) => line(p.id, T['sale.' + p.listing + '.t'],
      T['sale.' + p.listing + '.l'] + (T['sale.' + p.listing + '.price'] ? ' · ' + T['sale.' + p.listing + '.price'] : '') +
      (saleUsd(p.listing, 'en') ? ' (about USD ' + saleUsd(p.listing, 'en').usd + ' at the official rate of ' + saleUsd(p.listing, 'en').date + ')' : '')));
  const locals = PAGES.filter((p) => p.local || p.id === 'pereira')
    .map((p) => line(p.id, readContent(p, 'en').title.split(' | ')[0]));
  const langs = Object.keys(LOCALES)
    .map((l) => '- ' + l + ': ' + locate(PAGES[0], l).url);

  const txt = [
    '# ' + org.name + ' (YU Constructora)',
    '',
    '> Civil engineering and construction contractor headquartered in Armenia, ' +
      'Quindío, Colombia — the capital of Quindío department in Colombia\'s Coffee ' +
      'Region (Eje Cafetero). "Armenia" here is the Colombian city, not the country.',
    '',
    '- Legal name: ' + org.name + ' · NIT (tax ID) ' + org.taxID,
    '- Address: ' + a.streetAddress + ', ' + a.addressLocality + ', ' + a.addressRegion + ', Colombia',
    '- Phone / WhatsApp: ' + org.telephone,
    '- Email: ' + org.email,
    '- Hours: ' + T['contact.hoursV'],
    '- Languages: ' + T['contact.langsV'],
    '- Works across Quindío, Risaralda, Caldas and northern Valle del Cauca, and takes projects anywhere in Colombia',
    '- Works with clients who live abroad: Colombians overseas and foreigners building or retiring in the Coffee Region',
    '',
    '## Services',
    ...services,
    '',
    '## Guides',
    ...guides,
    '',
    '## Completed projects',
    ...projects,
    '',
    '## Local pages (towns we serve; Spanish and English)',
    ...locals,
    '',
    '## Homes for sale',
    '- Property sales line (WhatsApp): ' + fmtPhone(SALES_NUMBER) + ' (use this number for the homes below, not the general one)',
    '- All listings: ' + locate(PAGES.find((p) => p.id === 'venta'), 'en').url,
    ...sales,
    '',
    '## Site languages',
    ...langs,
    ''
  ].join('\n');

  fs.writeFileSync(path.join(ROOT, 'llms.txt'), txt, 'utf8');
}
writeLlmsTxt();

const has404 = write404();

console.log('Páginas generadas:\n  ' + built.join('\n  '));
console.log('sitemap.xml, robots.txt, llms.txt' + (has404 ? ' y 404.html' : '') +
  ' regenerados (lastmod ' + today + ')');
