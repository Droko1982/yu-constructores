/* Textos de compra de las casas en venta (18/12/2026).

   Van aquí y no en tools/i18n.js porque solo los usa el generador: i18n.js se
   sirve entero al navegador en cada página, y estas preguntas solo salen en las
   fichas de las casas.

   · usd          línea bajo el precio: {usd} y {date} salen de tools/config/venta.json.
   · usdSentence  frase que se añade a la primera respuesta cuando hay tasa.
   · faq          [pregunta, respuesta]. La pregunta debe terminar en «?»: así la
                  recoge el FAQPage del JSON-LD. La respuesta admite HTML.
                  {price} es el precio visible de la casa y {phone}, la línea de ventas.

   Lo jurídico es orientación general y así se dice: los requisitos de visa los
   fija la Cancillería. Si cambia el mínimo de 350 salarios, se cambia aquí. */
module.exports = {
  es: {
    usd: '≈ USD {usd} · referencia a la TRM del {date}',
    usdSentence: ' Como referencia, son cerca de USD {usd} a la tasa oficial (TRM) del {date}; el valor en dólares cambia cada día con la tasa.',
    faqTitle: 'Preguntas frecuentes sobre la compra',
    faq: [
      ['¿Cuánto cuesta esta casa?',
        'El precio es {price}, en pesos colombianos (COP).{usdSentence}'],
      ['¿Puede comprarla un extranjero o alguien que vive fuera de Colombia?',
        'Sí. Un extranjero compra con los mismos derechos que un colombiano y le basta el pasaporte: no necesita visa. Si no puede viajar, la escritura la firma un apoderado con un poder. El dinero que llega del exterior debe entrar por un banco, con su declaración de cambio, para que la inversión quede registrada ante el Banco de la República. Lo explicamos en la <a href="#" data-page="comprar">guía para comprar casa en Colombia desde el exterior</a>.'],
      ['¿Esta compra sirve para pedir la visa de inversionista?',
        'El precio de esta casa está por encima de los 350 salarios mínimos mensuales que la Cancillería exige como inversión en inmuebles para la visa M de inversionista. La visa no es automática: los requisitos los fija la Cancillería y cambian con el tiempo, así que revíselos con un abogado de migración antes de comprar.'],
      ['¿Cómo puedo visitar la casa?',
        'Escríbanos por WhatsApp a la línea de ventas, {phone}, y coordinamos la visita. Si vive fuera, puede ir un familiar o un apoderado en su nombre.'],
      ['¿Qué gastos hay además del precio?',
        'Al escriturar se pagan los gastos de notaría, el impuesto de registro y los derechos de registro; la notaría le da el valor exacto antes de firmar. Después, cada año, el impuesto predial, y cada mes la administración del conjunto.']
    ]
  },
  en: {
    usd: '≈ USD {usd} · reference at the official rate of {date}',
    usdSentence: ' For reference, that is about USD {usd} at Colombia\'s official exchange rate (TRM) of {date}; the dollar figure moves every day with the rate.',
    faqTitle: 'Frequently asked questions about buying',
    faq: [
      ['How much does this house cost?',
        'The price is {price} (Colombian pesos).{usdSentence}'],
      ['Can a foreigner, or someone living outside Colombia, buy it?',
        'Yes. A foreigner buys with the same rights as a Colombian and only needs a passport: no visa is required. If you cannot travel, the deed is signed by a representative holding your power of attorney. Money arriving from abroad must come in through a bank, with its exchange declaration, so that the investment is registered with Colombia\'s central bank (Banco de la República). We explain it in the <a href="#" data-page="comprar">guide to buying property in Colombia as a foreigner</a>.'],
      ['Does this purchase qualify for the investor visa?',
        'The price of this house is above the 350 monthly minimum wages that Colombia\'s Ministry of Foreign Affairs requires as a real estate investment for the M investor visa. The visa is not automatic: the Ministry sets the requirements and they change over time, so check them with an immigration lawyer before you buy.'],
      ['How can I visit the house?',
        'Message our sales line on WhatsApp, {phone}, and we will arrange the visit. If you live abroad, a relative or a representative can go on your behalf.'],
      ['What costs are there on top of the price?',
        'On signing the deed you pay notary fees, the registration tax and the registry fees; the notary gives you the exact amount before you sign. After that, property tax once a year and the estate\'s administration fee every month.']
    ]
  },
  pt: {
    usd: '≈ USD {usd} · referência pela taxa oficial de {date}',
    usdSentence: ' Como referência, são cerca de USD {usd} pela taxa de câmbio oficial da Colômbia (TRM) de {date}; o valor em dólares muda todos os dias com a taxa.',
    faqTitle: 'Perguntas frequentes sobre a compra',
    faq: [
      ['Quanto custa esta casa?',
        'O preço é {price} (pesos colombianos).{usdSentence}'],
      ['Um estrangeiro, ou quem mora fora da Colômbia, pode comprá-la?',
        'Sim. Um estrangeiro compra com os mesmos direitos de um colombiano e só precisa do passaporte: não é necessário visto. Se você não puder viajar, a escritura é assinada por um procurador com uma procuração. O dinheiro que vem do exterior deve entrar por um banco, com a declaração de câmbio, para que o investimento fique registrado no banco central da Colômbia (Banco de la República). Explicamos tudo no <a href="#" data-page="comprar">guia para comprar casa na Colômbia sendo estrangeiro</a>.'],
      ['Esta compra serve para pedir o visto de investidor?',
        'O preço desta casa está acima dos 350 salários mínimos mensais que o Ministério das Relações Exteriores da Colômbia exige como investimento em imóveis para o visto M de investidor. O visto não é automático: os requisitos são definidos pelo Ministério e mudam com o tempo; confira-os com um advogado de imigração antes de comprar.'],
      ['Como posso visitar a casa?',
        'Escreva pelo WhatsApp para a linha de vendas, {phone}, e combinamos a visita. Se você mora fora, um familiar ou um procurador pode ir em seu nome.'],
      ['Que despesas existem além do preço?',
        'Na escritura pagam-se as despesas de cartório, o imposto de registro e as taxas de registro; o cartório informa o valor exato antes da assinatura. Depois, todo ano, o imposto predial e, todo mês, a taxa de administração do condomínio.']
    ]
  },
  fr: {
    usd: '≈ {usd} USD · à titre indicatif, au taux officiel du {date}',
    usdSentence: ' À titre indicatif, cela représente environ {usd} USD au taux de change officiel colombien (TRM) du {date} ; le montant en dollars varie chaque jour avec le taux.',
    faqTitle: 'Questions fréquentes sur l\'achat',
    faq: [
      ['Combien coûte cette maison ?',
        'Le prix est de {price} (pesos colombiens).{usdSentence}'],
      ['Un étranger, ou une personne vivant hors de Colombie, peut-il l\'acheter ?',
        'Oui. Un étranger achète avec les mêmes droits qu\'un Colombien et son passeport suffit : aucun visa n\'est nécessaire. Si vous ne pouvez pas vous déplacer, l\'acte est signé par un mandataire muni d\'une procuration. L\'argent venant de l\'étranger doit entrer par une banque, avec sa déclaration de change, afin que l\'investissement soit enregistré auprès de la banque centrale de Colombie (Banco de la República). Nous l\'expliquons dans le <a href="#" data-page="comprar">guide pour acheter une maison en Colombie en tant qu\'étranger</a>.'],
      ['Cet achat permet-il de demander le visa d\'investisseur ?',
        'Le prix de cette maison dépasse les 350 salaires minimums mensuels que le ministère colombien des Affaires étrangères exige comme investissement immobilier pour le visa M d\'investisseur. Le visa n\'est pas automatique : les conditions sont fixées par le ministère et évoluent ; vérifiez-les avec un avocat en droit de l\'immigration avant d\'acheter.'],
      ['Comment visiter la maison ?',
        'Écrivez sur WhatsApp à notre ligne des ventes, {phone}, et nous organisons la visite. Si vous vivez à l\'étranger, un proche ou un mandataire peut s\'y rendre à votre place.'],
      ['Quels frais s\'ajoutent au prix ?',
        'À la signature de l\'acte, vous réglez les frais de notaire, la taxe d\'enregistrement et les droits d\'inscription au registre ; le notaire vous communique le montant exact avant la signature. Ensuite, la taxe foncière chaque année et les charges de la résidence chaque mois.']
    ]
  },
  de: {
    usd: '≈ {usd} USD · Richtwert zum amtlichen Kurs vom {date}',
    usdSentence: ' Zur Orientierung: Das sind rund {usd} USD zum amtlichen kolumbianischen Wechselkurs (TRM) vom {date}; der Dollarbetrag ändert sich täglich mit dem Kurs.',
    faqTitle: 'Häufige Fragen zum Kauf',
    faq: [
      ['Was kostet dieses Haus?',
        'Der Preis beträgt {price} (kolumbianische Pesos).{usdSentence}'],
      ['Kann ein Ausländer oder jemand, der außerhalb Kolumbiens lebt, es kaufen?',
        'Ja. Ausländer kaufen mit denselben Rechten wie Kolumbianer, und der Reisepass genügt: Ein Visum ist nicht nötig. Wenn Sie nicht anreisen können, unterzeichnet ein Bevollmächtigter die Urkunde mit einer Vollmacht. Geld aus dem Ausland muss über eine Bank mit Devisenerklärung ins Land kommen, damit die Investition bei der kolumbianischen Zentralbank (Banco de la República) registriert wird. Das erklären wir im <a href="#" data-page="comprar">Ratgeber zum Hauskauf in Kolumbien als Ausländer</a>.'],
      ['Eignet sich dieser Kauf für das Investorenvisum?',
        'Der Preis dieses Hauses liegt über den 350 monatlichen Mindestlöhnen, die das kolumbianische Außenministerium als Immobilieninvestition für das M-Investorenvisum verlangt. Das Visum wird nicht automatisch erteilt: Die Voraussetzungen legt das Ministerium fest, und sie ändern sich; prüfen Sie sie vor dem Kauf mit einem Anwalt für Migrationsrecht.'],
      ['Wie kann ich das Haus besichtigen?',
        'Schreiben Sie unserer Verkaufsnummer per WhatsApp, {phone}; wir vereinbaren die Besichtigung. Wenn Sie im Ausland leben, kann ein Angehöriger oder ein Bevollmächtigter für Sie hingehen.'],
      ['Welche Kosten kommen zum Preis hinzu?',
        'Bei der Beurkundung zahlen Sie die Notargebühren, die Registersteuer und die Eintragungsgebühren; das Notariat nennt Ihnen den genauen Betrag vor der Unterzeichnung. Danach fallen jährlich die Grundsteuer und monatlich die Verwaltungsgebühr der Wohnanlage an.']
    ]
  }
};
