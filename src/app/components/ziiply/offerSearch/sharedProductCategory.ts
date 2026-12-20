// Product forms whose names can contain a misleading grocery word.
const durableProduct = /lihashuoltovasar|hierontavasar|lattiakaivonsuoja|öljykynttilä|smoothiekone|tehosekoitin|juomasekoitin|kahvinkeitin|vedenkeitin|leivänpaahdin|kananmunakeitin|monitoimileikkuri|ruokalämmitin|lämmitysalusta|keittiökone|keittiötarvikesetti|leikkiruoka|pöytägrilli|leipomosetti|pehmolelu|keräilyhahmo|avaimenperä|jäätelökärry|makeiskoju|(?:^|\s)(?:kukkia|kukkakimpp\p{L}*|ruusukimpp\p{L}*|krysanteemikimpp\p{L}*)(?=\s|$)/u;

const specificGroceryForms: Array<[RegExp, string]> = [
  [/(?:^|\s)\p{L}*proteiinirahk\p{L}*(?=\s|$)/u, "Maitotuotteet"],
  [/(?:^|\s)\p{L}*(?:rahkaohuk|mikroateria)\p{L}*(?=\s|$)/u, "Valmisruoka"],
  [/(?:^|\s)(?:mynthon|läkerol\s+dents|piparit?)(?=\s|$)/u, "Makeiset & keksit"],
  [/(?:^|\s)(?:jauhetut\s+kahvit|jauhettu\s+kahvi|suodatinkahvi\p{L}*|kahvipavut|kahvipapu|kahvikapseli\p{L}*|kaupunkikahvit?|kahvit?)(?=\s|$)/u, "Kahvi & tee"],
  [/(?:^|\s)\p{L}*glögi\p{L}*(?=\s|$)/u, "Juomat"],
  [/nenäliina/u, "Kodinhoito"],
  [/raastesalaat|majoneesisalaat|perunasalaat|italiansalaat/u, "Valmisruoka"],
  [/(?:^|\s)\p{L}*(?:sipulisilli|sinappisilli|matjessilli|kalapyöryk|savulohifilee)\p{L}*(?=\s|$)/u, "Kala"],
  [/(?:^|\s)\p{L}*(?:kaurasydän|kaurasydäme)\p{L}*(?=\s|$)/u, "Leipomo"],
  [/(?:^|\s)barista\s+kaurajuom\p{L}*(?=\s|$)/u, "Maitotuotteet"],
  [/(?:^|\s)\p{L}*fileeviipale\p{L}*(?=\s|$)/u, "Liha & makkarat"],
  [/(?:muikun|siian|kirjolohen|lohen)\s*mäti/u, "Kala"],
  [/uunifilee/u, "Liha & makkarat"],
  [/(?:^|\s)\p{L}*(?:leivoskeksi|leivoskeks|täytekeksi|täytekeks)\p{L}*(?=\s|$)/u, "Makeiset & keksit"],
  [/perunalastu|juustosnacks/u, "Makeiset & keksit"],
  [/(?:^|\s)(?:pakaste\p{L}*|pakastettu\p{L}*)(?=\s|$)|duchesseperun|jäätelökak/u, "Pakasteet"],
  [/(?:^|\s)\p{L}*(?:joulu|toffee)kranssi\s+\d+\s*g\b|(?:^|\s)\p{L}*(?:kaurapuikula|ruispuikula|voicroissant)\p{L}*(?=\s|$)/u, "Leipomo"],
  [/(?:^|\s)bataat\p{L}*(?=\s|$)/u, "Hevi"],
  [/(?:^|\s)(?:sokerikuorrut\p{L}*|sokerihelme\p{L}*|sokerimass\p{L}*|lakkahill\p{L}*|majoneesi\p{L}*|(?:tumma\s+)?siirappi|italianpata|havaijinpata|meksikonpata)(?=\s|$)/u, "Kuivatuotteet"],
  [/(?:^|\s)(?:lihapullat?|lihapyöryk\p{L}*|jauhelihapihvit?|possunuggetit?)(?=\s|$)/u, "Liha & makkarat"],
  [/(?:^|\s)\p{L}*(?:pizza|gratiini|lanttusose|porkkanasose|perunasose|rosolli|kiusaukset|valmisateria|jouluateria|sienisalaatti|punajuurisalaatti|joululaatiko|joululaatikko|lanttulaatiko|lanttulaatikko|porkkanalaatiko|porkkanalaatikko|perunalaatiko|perunalaatikko)\p{L}*(?=\s|$)|(?:peruna|porkkana|lanttu)\s+laatiko\p{L}*/u, "Valmisruoka"],
  [/(?:^|\s)\p{L}*(?:joulutorttu|tähtitorttu|juustorulla|viineri|joulupitko|pavlova|kermapulla|juustokakku|kermakakku|pähkinäkakku|jogurttipulla|sämpylä|minipuusti|ruisviipale)\p{L}*(?=\s|$)/u, "Leipomo"],
  [/(?:^|\s)(?:meijerivoi\p{L}*|\p{L}*homejuusto\p{L}*)(?=\s|$)/u, "Maitotuotteet"],
  [/(?:^|\s)(?:persimon\p{L}*)(?=\s|$)/u, "Hevi"],
  [/(?:^|\s)(?:tv mix|aakkoset|\p{L}*konveh(?:ti|d)\p{L}*|marmeladi\p{L}*)(?=\s|$)/u, "Makeiset & keksit"],
  [/(?:^|\s)(?:korppujauho\p{L}*|nonparelli\p{L}*|(?:penne|fusilli|rigatoni)\b.*\bkastikkeessa|strösseli\p{L}*|vaniljatanko\p{L}*|elintarvikeväri\p{L}*|koristerae\p{L}*|koristerake\p{L}*|suolasieni\p{L}*|kuivattu\s+(?:viikuna|aprikoosi|taateli|hedelmä)\p{L}*)(?=\s|$)/u, "Kuivatuotteet"],
  [/(?:^|\s)(?:kebabateria\p{L}*)(?=\s|$)|(?:^|\s)(?:porkkana|lanttu|peruna)\s+(?:ja\s+)?(?:porkkana|lanttu|peruna)?sose\p{L}*(?=\s|$)/u, "Valmisruoka"],
  [/(?:^|\s)(?:mäti|sillifilee\p{L}*|matjessillifilee\p{L}*|graavisiika\p{L}*|rapuviettelys)(?=\s|$)/u, "Kala"],
  [/(?:^|\s)(?:peruna|persimon|ruusukaali|munakoiso|jääsalaatti|porkkana|lanttu|punajuuri|pensasmustikka)(?=\s|$)/u, "Hevi"],
  [/(?:^|\s)(?:kinder bueno|suklaalevy\p{L}*|marmeladimakeinen\p{L}*|pallopipari\p{L}*)(?=\s|$)/u, "Makeiset & keksit"],
  [/(?:^|\s)(?:pringles|\p{L}*sadonkorjuupuuro\p{L}*|sadonkorjuu puuro|duo levite|puurohiutale\p{L}*)(?=\s|$)/u, "Kuivatuotteet"],
  [/(?:^|\s)(?:oivariini|aura gold|kerros viili|kerrosviili)(?=\s|$)/u, "Maitotuotteet"],
  [/(?:^|\s)(?:pepsi|pommac|jaffa|lemonade)(?=\s|$)/u, "Juomat"],
  [/(?:^|\s)(?:\p{L}*karjalanpaisti|\p{L}*ulkofileepala|\p{L}*fileeleike|\p{L}*wieninleike|\p{L}*leikkelelajitelma|\p{L}*aitonakki|leikkeleet)(?=\s|$)/u, "Liha & makkarat"],
  [/jäätelö|kalapuik|paneroidut? katkarav|(?:pakaste|pakastettu).*torttutaikina|torttutaikinalevy|perunakuvio/u, "Pakasteet"],
  [/kuha(?:filee)?|katkarapu ?skagen|kalafile|kalanuget|kala kasvisnuget|savukalasalaat|jäämerensalaat/u, "Kala"],
  [/salaattiateria|riisipuuro|kananugetit dipillä|munariisipasteij/u, "Valmisruoka"],
  [/piparkak|lebkuchen|maustekeks|täytetty maustesydän|irtomakeis|\baakkoset\b|nougat|krokanttipatuk/u, "Makeiset & keksit"],
  [/marenkikääretorttu|cronitsi|muffinssi|ministollen/u, "Leipomo"],
  [/(?:^|\s)\p{L}*(?:leipäjuusto|oltermanni|margariini|oivariini)(?=\s|$)/u, "Maitotuotteet"],
  [/(?:^|\s)\p{L}*(?:juustorulla|ruispuikula)(?=\s|$)/u, "Leipomo"],
  [/(?:^|\s)(?:\p{L}*käristys|\p{L}*fileerulla|lenkit)(?=\s|$)/u, "Liha & makkarat"],
  [/(?:^|\s)(?:\p{L}*juuressose|lanttusose|porkkanasose|perunasose)(?=\s|$)/u, "Valmisruoka"],
  [/(?:^|\s)(?:viinirypäle\p{L}*|rypäle\p{L}*)(?=\s|$)/u, "Hevi"],
  [/(?:^|\s)cookies?(?=\s|$)/u, "Makeiset & keksit"],
  [/(?:^|\s)pikakahvi(?=\s|$)/u, "Kahvi & tee"],
  [/edam|mozzarella|cheddar|proteiini(?:vanukas|juoma)/u, "Maitotuotteet"],
  [/fileejauheliha|minuuttifilee|minuuttisuikale|kanan fileepihvi|fileepihvi|lihasuikale|kassler|kannuswursti|kylmäsavupaisti|pororouhe|ankanrinta|\bpatee\b|maksapatee|\bleikkele\b/u, "Liha & makkarat"],
  [/(?:^|\s)(?:mango|sitruuna|päärynä|kirsikkatomaatti|pikkutomaatti)(?:\s+(?:irto|\d+\s*(?:g|kg)))?$/u, "Hevi"],
  [/(?:^|\s)taateli(?:t|a|ta)?(?=\s|$)|viipalekurkku|oliiviöljy|\boliivit\b/u, "Kuivatuotteet"],
  [/\b(?:vichy|sprite|coca cola|fanta|pils|olut)\b/u, "Juomat"],
  [/huuhteluaine|tahranpoistoaine/u, "Kodinhoito"],
  [/misellivesi/u, "Hygienia & kosmetiikka"],
];

const everydayOfferCategories = new Set([
  "Hevi", "Kala", "Liha & makkarat", "Maitotuotteet", "Leipomo",
  "Kuivatuotteet", "Makeiset & keksit", "Juomat", "Pakasteet", "Valmisruoka",
  "Lastenruoat", "Hygienia & kosmetiikka", "Kodinhoito", "Kahvi & tee", "Vitamiinit & ravinteet",
]);

export function classifyUnambiguousOfferForm(title: string): string | null {
  const normalized = title.normalize("NFKC").toLocaleLowerCase("fi-FI")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  if (/^(?:hevin\s+)?euron päivät$/u.test(normalized)) return null;
  if (durableProduct.test(normalized) || /(?:^|\s)(?:amaryllis|hyasintti|joulutähti|orkidea)(?=\s|$)/u.test(normalized)) return "Koti & vapaa-aika";
  if (/(?:^|\s)(?:koiran|kissan|lemmikin)(?:\s+|\p{L}*)(?:ruoka|herkku)\p{L}*(?=\s|$)/u.test(normalized)) return "Lemmikit";
  for (const [pattern, category] of specificGroceryForms) {
    if (pattern.test(normalized)) return category;
  }
  return null;
}

// Chain-independent classification of product FORM, not ingredients or landing URLs.
// Ordered rules prevent e.g. cheese cake, meatballs and oat bread being classified
// from the incidental words cheese, milk or oat.
export function classifySharedProductCategory(value: unknown): string | null {
  const exactForm = classifyUnambiguousOfferForm(String(value ?? ""));
  if (exactForm) return exactForm;
  const s = String(value ?? "").normalize("NFKC").toLocaleLowerCase("fi-FI").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  if (!s) return null;
  // Product audience and non-food purpose outrank incidental food words.
  if (/(?:^|\s)(?:airfryer|höyrysilitysrauta|silitysrauta|neulemekko|nilkkurit|jeggingsit|pesukoneen|päällyshylly|mohairsekoiteneule)(?=\s|$)/u.test(s)) return "Koti & vapaa-aika";
  if (/(?:^|\s)(?:koiran|kissan|lemmikin|koirille|kissoille|lemmikeille)(?=\s|$)/u.test(s)) {
    if (/(?:^|\s)\p{L}*(?:asu|puku|lelu|talutin|panta|peti|ruoka|herkku|öljy|ravinne|vitamiini)(?=\s|$)/u.test(s) ||
        /(?:koiran|kissan|lemmikin)(?:ruoka|herkku|lelu|asu|puku|panta|peti)/u.test(s)) return "Lemmikit";
  }
  if (/(?:^|\s)(?:halloween|naamiais|koiran|kissan)(?:\s|\p{L})*(?:asu|puku)(?=\s|$)/u.test(s)) return "Koti & vapaa-aika";
  // Explicit non-grocery product forms must be excluded before food terms.
  // Brand alone is not evidence: classify the actual item, not Parkside/Esmara.
  if (/(?:^|\s)\p{L}*(?:pölynimuri|rikkaimuri|kuivaimuri|märkäimuri|ruuvinväännin|toppatakki|turvaken(?:kä|g)|poranterä|kuljetusvaunu|taloustikkaat|kiinnityskoukku|kiinnityskouku|hiomapaperi|hiomakone|työvalo|punosvyö|kiintolenkkiavain|ruuvipuristin|asennustyökalu|kulmapuristin|lämpöpuhallin|haarotuspistorasia|haaroituspistorasia|hiustenmuotoilija|neulepaita|pyjama|farkut|tekoturkisliivi|tohveli|bokserit|pitkähihainen)\p{L}*(?=\s|$)/u.test(s)) return "Koti & vapaa-aika";
  if (/(?:^|\s)\p{L}*(?:joulukaktus|joulutähti|amaryllis|hyasintti|lasiruukku|istutus)\p{L}*(?=\s|$)/u.test(s)) return "Koti & vapaa-aika";
  // Distinct food forms: do not treat the generic Christmas or winter prefix
  // as evidence, and never classify by a brand name.
  if (/(?:^|\s)\p{L}*(?:glögi|talvilimonadi|jouluolut)\p{L}*(?=\s|$)/u.test(s)) return "Juomat";
  if (/(?:^|\s)\p{L}*(?:suodatinkahvi|kauragurtti)\p{L}*(?=\s|$)/u.test(s)) return /gurtti/u.test(s) ? "Maitotuotteet" : "Kahvi & tee";
  if (/(?:^|\s)\p{L}*(?:manteli|rusinasekoitus|pähkinäsekoitus)\p{L}*(?=\s|$)/u.test(s)) return "Kuivatuotteet";
  if (/(?:^|\s)\p{L}*(?:lumiukko|lumiukot)\p{L}*(?=\s|$)/u.test(s) && /kreemi|täyte/u.test(s)) return "Makeiset & keksit";
  // Toy shop fixtures are not edible ice cream or sweets. Check before frozen-food rules.
  if (/(?:^|\s)\p{L}*(?:jäätelökärry|makeiskoju)\p{L}*(?=\s|$)/u.test(s)) return "Koti & vapaa-aika";
  // Clothing and children's toy product forms, independently of retailer brand.
  // Check before grocery tokens such as "ruoka" in "leikkiruokasetti".
  if (/(?:^|\s)\p{L}*(?:poolopaita|kauluspaita|aluspaita|pehmolelu|motoriikkalelu|nukke|nukenvaunu|roolileikkisetti|taikataulu|rakennussarja|leikkiruokasetti|rakennuspalikka|rakennuspali)\p{L}*(?=\s|$)/u.test(s)) return "Koti & vapaa-aika";
  // Frozen product form takes precedence over pizza, vegetables or meat.
  // This is a product-form rule, not a Lidl-specific exception.
  if (/(?:^|\s)(?:pakaste|pakastettu|pakastetut)\p{L}*(?=\s|$)/u.test(s) ||
      /(?:^|\s)pakaste\p{L}*(?:pizza|vihannes|marja|peruna|pulla)(?=\s|$)/u.test(s)) return "Pakasteet";
  // Finished product form outranks incidental ingredient words.
  // Frozen product forms remain higher priority.
  if (/(?:^|\s)\p{L}*(?:limonadi|täysmehu)(?=\s|$)/u.test(s)) return "Juomat";
  if (/(?:^|\s)\p{L}*(?:pizza|perunapaistos)(?=\s|$)/u.test(s)) return "Valmisruoka";
  if (/(?:^|\s)\p{L}*panini(?=\s|$)/u.test(s)) return "Leipomo";
  if (/(?:^|\s)\p{L}*moussejälkiruoka(?=\s|$)/u.test(s)) return "Maitotuotteet";
  // Compound grocery names in Finnish frequently prepend the meat, milk or
  // fruit qualifier. A concrete ending is stronger than the preceding words.
  if (/(?:^|\s)\p{L}*(?:jauheliha|jogurtti|sisäfilee|kananfilee|kaurarypsiöljymargariini)\p{L}*(?=\s|$)/u.test(s)) {
    if (/(?:^|\s)\p{L}*jogurtti\p{L}*(?=\s|$)/u.test(s) || /margariini/u.test(s)) return "Maitotuotteet";
    return "Liha & makkarat";
  }
  // A bakery product containing dairy must stay in the bakery category.
  if (/(?:^|\s)\p{L}*(?:rahkapulla|juustokakku|rahkapiirakka)(?=\s|$)/u.test(s)) return "Leipomo";
  // Product type may be the final component of a Finnish compound or a
  // inflected form; do not require a word boundary before that final type.
  const compoundForms: Array<[RegExp, string]> = [
    [/(?:^|\s)\p{L}*(?:jauheliha|fileesuikale|sisäfilee|koipipala|kylkipala|hunajasiipi|liekkisiipi|wienerleike|kinkku|salami|prosciutto|bresaola|carpaccio)\p{L}*(?=\s|$)/u, "Liha & makkarat"],
    [/(?:^|\s)\p{L}*(?:jogurtti|margariini|tuorejuusto|kerma|rahka)\p{L}*(?=\s|$)/u, "Maitotuotteet"],
    [/(?:^|\s)\p{L}*(?:jäätelö|pakastetaikina)\p{L}*(?=\s|$)/u, "Pakasteet"],
    [/(?:^|\s)\p{L}*(?:joulukeksi|pistaasikeksi|florentiini|vaahtotikkari|joulumakeinen)\p{L}*(?=\s|$)/u, "Makeiset & keksit"],
    [/(?:^|\s)\p{L}*(?:torttutaikina|piparitaikina|tähtitorttu|panini|ahvenkukko)\p{L}*(?=\s|$)/u, "Leipomo"],
    [/(?:^|\s)\p{L}*(?:lähdevesi|kivennäisvesi|mehujuoma)\p{L}*(?=\s|$)/u, "Juomat"],
    [/(?:^|\s)\p{L}*(?:avokado|granaattiomena|yleisperuna|uuniperuna|suippopaprika|punajuuri)\p{L}*(?=\s|$)/u, "Hevi"],
  ];
  for (const [pattern, category] of compoundForms) if (pattern.test(s)) return category;
  // Recognition by the main product type also handles adjective and brand
  // prefixes in the actual weekly offer feed; never use an ingredient alone.
  if (/(?:^|\s)(?:mineraali|vitamiini|omega[-\s]?\d+|vitanallet|ravintolisä)\p{L}*(?=\s|$)/u.test(s)) return "Vitamiinit & ravinteet";
  if (/(?:^|\s)(?:avokado|granaattiomena)\p{L}*(?=\s|$)/u.test(s)) return "Hevi";
  if (/(?:^|\s)(?:carpaccio|bresaola|prosciutto|salami|fileesuikale|hunajasiivet|koipipala|liekkisiivet|wienerleike|kylkipala|uunikana)\p{L}*(?=\s|$)/u.test(s)) return "Liha & makkarat";
  if (/(?:^|\s)(?:moussejälkiruoka|florentiini|vaahtotikkari|joulumakeiset)\p{L}*(?=\s|$)/u.test(s)) return "Makeiset & keksit";
  if (/(?:^|\s)(?:panini|torttutaikina|piparitaikina|tähtitorttu|uuniperuna|ahvenkukko)\p{L}*(?=\s|$)/u.test(s)) return "Leipomo";
  if (/(?:^|\s)(?:lähdevesi|vesi)(?=\s|$)/u.test(s)) return "Juomat";
  // Compound words: the final product form outranks an ingredient prefix.
  // These rules apply identically to every chain.
  if (/(?:^|\s)\p{L}*(?:maitojuoma|kaakaojuoma|suklaajuoma)\p{L}*(?=\s|$)/u.test(s)) return "Juomat";
  if (/(?:^|\s)\p{L}*(?:suklaa|konvehti|karkki|makeinen)\p{L}*(?=\s|$)/u.test(s)) return "Makeiset & keksit";
  if (/(?:^|\s)\p{L}*(?:pizza|perunalaatikko|makaronilaatikko|maksalaatikko|porkkanalaatikko|lanttulaatikko|lasagne|keitto)\p{L}*(?=\s|$)/u.test(s)) return "Valmisruoka";
  const rules: Array<[RegExp, string]> = [
    [/(?:^|\s)(?:kirja|kirjat|paistinpannu|kattila|säilytyslaatikko|muovilaatikko|työkalulaatikko|lelu|vaate|takki|housut|kenkä|valaisin|lamppu|työkalu|kalenteri|grilli|muki|lakana|pyyhe|sisustustyyny)\p{L}*(?=\s|$)/u, "Koti & vapaa-aika"],
    [/(?:^|\s)(?:koiranruoka|kissanruoka|koiranherkku|kissanherkku|lemmikinruoka)\p{L}*(?=\s|$)/u, "Lemmikit"],
    [/(?:^|\s)(?:wc paperi|talouspaperi|astianpesu|pyykinpesu|pesuaine|siivousliina|puhdistusaine|konetiskitabletti|siivousetikka|siivoussuopa|pyykinpesuneste)\p{L}*(?=\s|$)/u, "Kodinhoito"],
    [/(?:^|\s)(?:shampoo|saippua|hammastahna|hammasharja|deodorantti|kasvovoide|kosteusvoide|suihkugeeli|suihkusaippua|vaippa)\p{L}*(?=\s|$)/u, "Hygienia & kosmetiikka"],
    [/(?:^|\s)\p{L}*(?:juustokakku|täytekakku|kakku|leivos|rahkapulla|pulla|croissant|munkki|piirakka|sämpylä|leipä|patonki|rieska|näkkileipä|karjalanpiirakka)\p{L}*(?=\s|$)/u, "Leipomo"],
    [/(?:^|\s)(?:lihapull|lihapyöry|lihapyor|jauheliha|makkara|nakki|pekoni|kinkku|broileri|kanasuikale|porsaan|naudan)\p{L}*(?=\s|$)/u, "Liha & makkarat"],
    [/(?:^|\s)(?:kylmäsavulohi|lämminsavulohi|graavilohi|lohi|kirjolohi|tonnikala|silakka|seiti|katkarapu|kalafile|kalapuikko)\p{L}*(?=\s|$)/u, "Kala"],
    [/(?:^|\s)(?:pizza|lasagne|valmisateria|valmisruoka|keitto|salaattiateria|risotto|lihapata|wokki)\p{L}*(?=\s|$)/u, "Valmisruoka"],
    [/(?:^|\s)(?:jäätelö|pakaste|pakastettu|pakastevihannes|pakastemarj)\p{L}*(?=\s|$)/u, "Pakasteet"],
    [/(?:^|\s)(?:suklaa|karkki|makeinen|keksi|lakritsi|salmiakki|konvehti|piparkakku)\p{L}*(?=\s|$)/u, "Makeiset & keksit"],
    [/(?:^|\s)(?:mehu|smoothie|limonadi|virvoitusjuoma|energiajuoma|kivennäisvesi|nektari)\p{L}*(?=\s|$)/u, "Juomat"],
    [/(?:^|\s)(?:kahvi|espresso|teepussi|teejuoma)\p{L}*(?=\s|$)/u, "Kahvi & tee"],
    [/(?:^|\s)(?:jogurtti|rahka|maito|juusto|tuorejuusto|kerma|piimä|viili|raejuusto|voi|margariini|kananmunat)\p{L}*(?=\s|$)/u, "Maitotuotteet"],
    [/(?:^|\s)(?:pasta|spagetti|riisi|jauho|kaurahiutale|mysli|muro|säilyke|mauste|ketsuppi|öljy|kastike|nuudeli)\p{L}*(?=\s|$)/u, "Kuivatuotteet"],
    [/(?:^|\s)(?:omena|banaani|tomaatti|kurkku|paprika|peruna|sipuli|porkkana|parsakaali|salaatti|mandariini|klementiini|luumu|kiivi|appelsiini|minivesimeloni|vesimeloni)\p{L}*(?=\s|$)/u, "Hevi"],
  ];
  for (const [pattern, category] of rules) if (pattern.test(s)) return category;
  return null;
}

export function isEverydayOfferCategory(category: string): boolean {
  return everydayOfferCategories.has(category);
}
