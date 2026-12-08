# Medición de clientes · yuconstructora.com

Cómo se cuentan los contactos que llegan desde la web y cómo se conectan con Google Ads.
Última revisión: 8 de diciembre de 2026.

## 1. La conversión clave: `generate_lead`

Todo contacto dispara **un único evento**, `generate_lead`, desde la función `trackLead()` de
`assets/js/app.js`. Lo que cambia entre un WhatsApp, una llamada o un formulario va en los
parámetros, no en eventos distintos: así hay una sola conversión que marcar y comparar.

| Parámetro | Valores | Para qué sirve |
|---|---|---|
| `method` | `whatsapp` · `phone` · `email` · `form` · `directions` | Canal del contacto |
| `lead_location` | `hero`, `sismo`, `servicios`, `casas`, `cotizador`, `contacto`, `footer`, `flotante`, `barra_movil`, `menu`, `agendar_visita`, `calculadora`, `pagina:<id>` (p. ej. `pagina:sismo`, `pagina:local-circasia`) | Qué botón funciona y cuál sobra |
| `project_type` | `sismo`, `menores`, `quote`, `obra_nueva`, `casa_campestre`, `remodelacion`, id de la página… | Qué tipo de obra se pide |
| `page_path`, `page_lang` | ruta e idioma | Página e idioma desde los que se escribió |

Dónde se dispara:

- **Clic en cualquier enlace `wa.me`**: botones, barra del celular, botón flotante, cotizador, rescate
  del formulario, modal de visita y calculadora.
- **Clic en `tel:` y `mailto:`.**
- **Clic en «Cómo llegar»** (enlaces con `data-lead="directions"`).
- **Envío correcto del formulario de contacto**, solo cuando FormSubmit confirma `success: true`.
  Si el envío falla se registra otro evento, `form_error`, que **no** es conversión: sirve para
  enterarse de que el formulario dejó de funcionar.

Un doble toque en el mismo botón, dentro de 2 segundos, cuenta una sola vez.

> **Clic ≠ mensaje enviado.** Se mide el clic en el botón de WhatsApp, no el mensaje que la
> persona finalmente envía dentro de la aplicación. Es la mejor señal que una página web puede
> medir. Los clientes reales se confirman en el propio WhatsApp: ver el apartado 5.

## 2. Pasos en Google Analytics 4 (una sola vez)

1. **Marcar `generate_lead` como evento clave**: *Administrar → Visualización de datos → Eventos
   clave → Nuevo evento clave → `generate_lead`*. El evento aparece en la lista unas horas
   después del primer contacto, pero se puede crear a mano antes.
2. **Registrar los parámetros como dimensiones personalizadas** (*Administrar → Definiciones
   personalizadas → Crear dimensión personalizada*, ámbito «Evento»): `method`,
   `lead_location` y `project_type`. Sin este paso los parámetros llegan pero no se pueden ver en
   los informes.
3. **Comprobar que funciona**: abrir el sitio con la extensión *Tag Assistant* (o *Administrar →
   DebugView*), aceptar las cookies, pulsar un botón de WhatsApp y ver llegar `generate_lead`
   con sus parámetros.
4. Opcional: en *Administrar → Recopilación de datos → Retención de datos*, subir la retención a
   14 meses.

## 3. Vincular GA4 con Google Ads

1. En GA4: *Administrar → Vinculaciones de productos → Vinculaciones con Google Ads → Vincular*,
   elegir la cuenta de Ads y activar «Habilitar publicidad personalizada» solo si se va a usar
   remarketing (ver apartado 6).
2. En Google Ads: *Configuración de la cuenta → Etiquetado automático → activado*. Así cada clic
   en un anuncio llega con `gclid` y GA4 lo atribuye solo.
3. En Google Ads: *Objetivos → Conversiones → Nueva acción de conversión → Importar → Propiedades
   de Google Analytics 4 → Web → `generate_lead`*.
   - Recuento: **«Una»** (una persona que escribe dos veces es un solo cliente potencial).
   - Usar como acción **principal**, para que las campañas optimicen hacia ella.
   - Valor: sin valor, o un valor fijo estimado por contacto, cuando la empresa lo tenga.
4. Esperar 24–48 h y revisar en Ads que la conversión pase de «Sin conversiones recientes» a
   «Registrando conversiones».

**«Cómo llegar» también es `generate_lead`.** Si en Ads se quiere optimizar solo hacia WhatsApp,
llamada y formulario, en GA4 se crea un evento derivado: *Administrar → Eventos → Crear evento*,
`lead_contacto` cuando `event_name = generate_lead` y `method ≠ directions`. Ese es el que se
importaría a Ads.

## 4. Consentimiento (Ley 1581 de 2012) y Consent Mode v2

- Al entrar, **todo arranca denegado**: `analytics_storage`, `ad_storage`, `ad_user_data` y
  `ad_personalization`. El fragmento está en el `<head>` de `index.html` y el generador lo
  copia en todas las páginas.
- El aviso (en los 5 idiomas, claves `ck.*` de `tools/i18n.js`) ofrece **Aceptar** y
  **Rechazar**. La respuesta se guarda en `localStorage` como `yu-consent` (`all` o `none`). El
  enlace «Cookies» del pie vuelve a abrir el aviso.
- **Aceptar activa solo la analítica.** La publicidad sigue denegada mientras `ADS_ENABLED`
  valga `false` en `app.js`.
- Con la analítica rechazada, GA4 solo recibe avisos sin cookies (modo avanzado). Google los usa
  para *modelar* conversiones, así que el informe no se queda en cero.
- `gtag.js` ya no se descarga con la página. Entra 3 s después del `load` o con la primera
  interacción, y `trackLead` lo fuerza al primer contacto. Los eventos anteriores esperan en
  `dataLayer` y no se pierden.

## 5. De dónde viene cada cliente (atribución en WhatsApp y formulario)

En la primera página de la visita, `app.js` guarda en `sessionStorage` (`yu-origen`):
`utm_source`, `utm_medium`, `utm_campaign`, `gclid`, `fbclid`, la página de entrada y el dominio
de referencia. No guarda ningún dato personal, y se borra al cerrar la pestaña.

- **WhatsApp**: al final del mensaje prellenado se añade una línea corta, por ejemplo:

  ```
  [origen: google/cpc · sismo-dic · reparacion-danos-sismo-armenia-quindio]
  ```

  Se lee así: **fuente/medio · campaña · página de entrada**. Sin parámetros, el origen se deduce
  del referrer: `google/organic`, `facebook.com/social`, `chatgpt.com/ia`, `directo`… La línea
  **no** lleva la palabra `YU-WEB`, para que la marca de Sofy siga saliendo una sola vez. En la
  línea de ventas va justo **antes** de `[YU-WEB-VENTAS]`, que sigue siendo lo último del mensaje.
  El `gclid` **no** viaja en el WhatsApp: no aporta nada a quien contesta.
- **Formulario**: los mismos datos llegan en el correo de FormSubmit, en los campos `origen`,
  `utm_*`, `gclid`, `fbclid`, `pagina_entrada` y `referrer`.

**Recomendación:** quien atiende el WhatsApp debería anotar en una hoja, por cada chat, la línea
`[origen: …]` y si terminó en visita técnica o en contrato. Con eso se sabe cuánto cuesta un
cliente real por canal, no solo un clic. Con el `gclid` de los formularios se pueden además
subir a Google Ads las **conversiones sin conexión** («contrato firmado»).

### Etiquetar las campañas

| Dónde | Parámetros |
|---|---|
| Google Ads | Nada: el etiquetado automático pone `gclid` |
| Meta (Facebook/Instagram) | `?utm_source=facebook&utm_medium=cpc&utm_campaign=<nombre>` |
| Publicación orgánica en Instagram o TikTok | `?utm_source=instagram&utm_medium=social&utm_campaign=<nombre>` |
| Perfil de Google (botón «Sitio web») | `?utm_source=google&utm_medium=gbp&utm_campaign=perfil` |
| Volantes con QR | `?utm_source=volante&utm_medium=qr&utm_campaign=<zona-o-fecha>` |

Use siempre minúsculas y guiones en lugar de espacios.

## 6. Meta Pixel y remarketing (preparado, apagado)

En `assets/js/app.js`:

1. `META_PIXEL_ID = ''` → poner el ID del píxel (*Administrador de eventos de Meta → Orígenes de
   datos*). **TODO-YU**
2. `ADS_ENABLED = false` → `true`.
3. **Antes de activarlo**, actualizar el texto del aviso (`ck.text` en los 5 idiomas de
   `tools/i18n.js`) y la política de datos (apartados 2 y 4) para mencionar la publicidad.

Con eso, «Aceptar» guarda `ads`, el píxel se carga solo con ese consentimiento y cada
`generate_lead` envía también el evento `Lead` de Meta. A quien solo había aceptado la analítica
se le vuelve a mostrar el aviso.

## 7. Cloudflare Web Analytics

Sigue activo, sin cookies y sin consentimiento. Entra 2 s después del `load`. Cuenta visitas,
pero no conversiones: la fuente de verdad para los contactos es GA4.
