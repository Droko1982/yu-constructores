/* =============================================================================
   YU Constructora · Generador de imágenes WebP
   -----------------------------------------------------------------------------
   Los JPEG del sitio ya venían optimizados, así que cambiar de formato apenas
   ahorraba un 20%. Lo que sí pesa es el tamaño: el héroe mide 1920 px y se le
   estaba enviando entero a teléfonos de 390 px, unas seis veces más datos de los
   necesarios, justo en la imagen que Google mide como LCP. El mismo héroe a
   768 px baja de 739 KB a 109 KB.

   Por eso aquí se generan varias anchuras en WebP y el HTML las ofrece con
   srcset, para que cada dispositivo descargue la que le corresponde. El .jpg
   original se conserva como respaldo dentro de <picture>: ningún navegador se
   queda sin imagen.

   No se toca assets/img/brand/og-image.jpg: las miniaturas de WhatsApp, Facebook
   y X las generan rastreadores que no siempre entienden WebP, y ahí el formato
   antiguo sigue siendo la apuesta segura.

   Uso:
     npm install --no-save sharp
     node tools/build-images.js [--force]

   "--no-save" instala en node_modules sin crear package.json: el repositorio
   sigue sin dependencias declaradas y la carpeta puede borrarse al terminar.

   Autor: Dr. Mauricio Rodríguez Herrera
   ============================================================================= */
'use strict';

const fs = require('fs');
const path = require('path');

let sharp;
try {
  sharp = require('sharp');
} catch (e) {
  console.error(
    'Falta el codificador de imágenes.\n\n' +
    '  npm install --no-save sharp\n' +
    '  node tools/build-images.js\n'
  );
  process.exit(1);
}

const ROOT = path.join(__dirname, '..');
const QUALITY = 78;
/* La imagen social se sirve aparte y en JPEG. WhatsApp —que es por donde entra
   el trabajo— deja de dibujar la vista previa cuando la imagen pasa de ~600 KB,
   y la primera fotografía de una obra pesa hasta 640 KB en su tamaño original.
   1200 px es la anchura que recomiendan Facebook y WhatsApp para la tarjeta. */
const OG_WIDTH = 1200;
const OG_QUALITY = 72;
const FORCE = process.argv.includes('--force');

/* Anchuras por tipo de imagen. Se descartan las que superen el original: no
   tiene sentido ampliar un archivo para que ocupe más sin ganar detalle.

   · heroes    — ocupan el ancho completo de la ventana
   · nosotros  — media columna en escritorio
   · thumb     — rejilla de tres columnas, una sola en teléfono
   · galería   — se abre bajo demanda en el visor, no afecta a la primera carga
*/
const RULES = [
  /* Héroes (12/2026): cuatro anchuras para que cada pantalla baje la suya
     (640 un teléfono sencillo, 960 uno de gama media, 1280 uno de 3x o una
     tableta, 1920 el escritorio) y además AVIF, que pesa bastante menos que
     WebP con la misma calidad visible. Calidad más baja que el resto del sitio:
     la foto va detrás de un velo oscuro al 50–94 %, y ahí la compresión no se
     nota. Meta: menos de 200 KB por archivo. */
  { test: /brand[/\\]hero-\d+\.jpe?g$/i, widths: [640, 960, 1280, 1920], quality: 62, avif: 48,
    soften: 0.8, maxBytes: 200 * 1024 },
  { test: /brand[/\\]nosotros\.jpe?g$/i, widths: [640, 1200] },
  { test: /-thumb\.jpe?g$/i, widths: [450, 900] },
  /* Fotos de obra: 640 para la rejilla de la página de proyecto, 1280 para el
     visor a pantalla completa. La rejilla las muestra a un tercio de ancho, así
     que servirlas a 1280 sería descargar cuatro veces los píxeles necesarios.

     "nominal" significa que el número del nombre es una etiqueta, no una medida:
     estas dos variantes se piden por nombre exacto —desde el guion del visor y
     desde el <source> de la rejilla— así que deben existir siempre, incluso para
     las pocas fotos que son más angostas que 640 px. withoutEnlargement evita
     que se amplíen: se quedan en su tamaño y conservan el nombre acordado. */
  { test: /(?:proyectos|venta)[/\\][a-z0-9-]+-\d+\.jpe?g$/i, widths: [640, 1280], nominal: true },
  { test: /.*/, widths: [1280] }
];

/* og-image.jpg queda fuera a propósito (ver cabecera). */
const SKIP = new Set(['og-image.jpg']);
/* venta: fotos de las casas en venta (30/10/2026), con las mismas variantes que las obras. */
const DIRS = ['assets/img/brand', 'assets/img/proyectos', 'assets/img/venta'];

function sources() {
  const out = [];
  for (const dir of DIRS) {
    const abs = path.join(ROOT, dir);
    if (!fs.existsSync(abs)) continue;
    for (const name of fs.readdirSync(abs)) {
      // Las -og.jpg son variantes que produce este mismo guion, no originales:
      // convertirlas otra vez dejaba un -og-1280.webp que nada usa.
      if (!/\.jpe?g$/i.test(name) || SKIP.has(name) || /-og\.jpe?g$/i.test(name)) continue;
      out.push(path.join(abs, name));
    }
  }
  return out.sort();
}

function ruleFor(file) {
  const rel = path.relative(ROOT, file);
  return RULES.find((r) => r.test.test(rel));
}

/* Regenera solo lo que haga falta: si la variante existe y es más reciente que
   el original, se deja. Volver a ejecutar tras añadir una foto cuesta segundos
   en lugar de reconvertirlo todo. */
function fresh(src, dest) {
  return !FORCE && fs.existsSync(dest) && fs.statSync(dest).mtimeMs >= fs.statSync(src).mtimeMs;
}

/* Codifica una variante. soften: desenfoque leve que quita el ruido fino (el
   pasto de una ladera, la grava) que es lo que más pesa y lo que menos se ve
   detrás del velo del héroe. maxBytes: si el archivo se pasa, se baja la
   calidad de 6 en 6 hasta caber o llegar a 40. */
async function encode(src, w, rule, fmt, dest) {
  let q = fmt === 'avif' ? rule.avif : (rule.quality || QUALITY);
  for (;;) {
    let img = sharp(src).resize({ width: w, withoutEnlargement: true });
    if (rule.soften) img = img.blur(rule.soften);
    const buf = await (fmt === 'avif' ? img.avif({ quality: q, effort: 6 }) : img.webp({ quality: q, effort: 6 })).toBuffer();
    if (!rule.maxBytes || buf.length <= rule.maxBytes || q - 6 < (fmt === 'avif' ? 30 : 40)) {
      fs.writeFileSync(dest, buf);
      return;
    }
    q -= 6;
  }
}

const kb = (n) => (n / 1024).toFixed(0).padStart(5) + ' KB';
const mb = (n) => (n / 1024 / 1024).toFixed(2) + ' MB';

(async () => {
  const files = sources();
  if (!files.length) {
    console.error('No se encontró ninguna imagen .jpg en ' + DIRS.join(' ni '));
    process.exit(1);
  }

  let built = 0;
  let kept = 0;
  let jpgBytes = 0;
  let smallestWebp = 0;

  for (const src of files) {
    const meta = await sharp(src).metadata();
    const rel = path.relative(ROOT, src).replace(/\\/g, '/');
    const base = rel.replace(/\.jpe?g$/i, '');
    const srcBytes = fs.statSync(src).size;
    jpgBytes += srcBytes;

    /* El nombre de archivo puede ser una medida o una etiqueta:

       · Sin "nominal" y con varias anchuras, los archivos alimentan un srcset y
         el descriptor "1280w" debe corresponder a píxeles reales, así que se
         descartan las anchuras que superen el original.
       · Con "nominal", o con una sola anchura, el archivo se pide por su nombre
         exacto desde el HTML o el guion: tiene que existir siempre.
         withoutEnlargement evita ampliarlo, así que se queda en su tamaño real
         y conserva el nombre acordado. */
    const rule = ruleFor(src);
    let widths = rule.widths;
    if (!rule.nominal && widths.length > 1) {
      const fit = widths.filter((w) => w <= meta.width);
      widths = fit.length ? fit : [meta.width];
    }

    const made = [];
    for (const w of widths) {
      const dest = path.join(ROOT, base + '-' + w + '.webp');
      if (fresh(src, dest)) {
        kept++;
      } else {
        await encode(src, w, rule, 'webp', dest);
        built++;
      }
      made.push({ w, bytes: fs.statSync(dest).size });
      if (rule.avif) {
        const destA = path.join(ROOT, base + '-' + w + '.avif');
        if (fresh(src, destA)) {
          kept++;
        } else {
          await encode(src, w, rule, 'avif', destA);
          built++;
        }
        made.push({ w: w + ' avif', bytes: fs.statSync(destA).size });
      }
    }

    smallestWebp += made[0].bytes;

    /* Variante social de la primera fotografía de cada obra: es la que viaja en
       og:image cuando alguien reenvía el enlace de esa obra o del servicio que
       la usa de referencia. */
    let ogNota = '';
    if (/(?:proyectos|venta)\/[a-z0-9-]+-1\.jpe?g$/i.test(rel)) {
      const dest = path.join(ROOT, base + '-og.jpg');
      if (fresh(src, dest)) {
        kept++;
      } else {
        await sharp(src).resize({ width: OG_WIDTH, withoutEnlargement: true })
          .jpeg({ quality: OG_QUALITY, mozjpeg: true }).toFile(dest);
        built++;
      }
      ogNota = ' · social ' + kb(fs.statSync(dest).size).trim();
    }

    console.log(
      rel.padEnd(50) + kb(srcBytes) + ' →  ' +
      made.map((m) => m.w + 'px ' + kb(m.bytes).trim()).join(' · ') + ogNota
    );
  }

  console.log(
    '\n' + files.length + ' originales · ' + built + ' variantes generadas, ' + kept + ' ya al día\n' +
    'Primera carga en teléfono: ' + mb(jpgBytes) + ' en JPEG  →  ' + mb(smallestWebp) +
    ' con la variante más pequeña (' + (100 - (smallestWebp / jpgBytes) * 100).toFixed(0) + '% menos)'
  );
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
