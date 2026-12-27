import { compatibleCatalogNames, catalogPackageSizes } from '../../../../lib/catalogNameEvidence';
import { correctSearchQuery, resolveSearchIntentAI, isProductAllowedByIntent } from './searchIntentAI';

/** Desktop normal-search contract, shared by retrieval qualification and display.
 * Synonyms are directional: cola includes Pepsi, Pepsi never means every cola.
 * Unknown brands stay literal; fuzzy correction is only applied to a whole query.
 */
export function searchWords(value: unknown): string[] {
  return String(value ?? '').normalize('NFKC').toLocaleLowerCase('fi-FI')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/(\d)[,.](\d)/g, '$1.$2')
    .match(/[a-z]+|\d+(?:\.\d+)?/g) || [];
}
const petProductType = /caabo[a-z]*|kattovit|jahti vahti|mac s|best in|bestin|kssanherkku|almo nature|purina|whiskas|pedigree|schesir|shelma|cesar|koir|kiss|lemmik/;

export function isDesktopPetProduct(value: unknown): boolean {
  const text = searchWords(value).join(' ');
  return petProductType.test(text) || /\b(?:dog|cat|pet|primadog|latz|sheba|friskies)\b/.test(text);
}

const forms: Record<string, string> = {
  tomattia:'tomaattia', mozarellaa:'mozzarellaa',
  kanan:'kana', kananmunan:'kananmuna', kananmunaa:'kananmuna', broilerin:'broileri', kermat:'kerma',
  maitoa:'maito', maidon:'maito', maidot:'maito', kahvia:'kahvi', kahvin:'kahvi',
  juustoa:'juusto', juuston:'juusto', juustot:'juusto', leipaa:'leipa', leivat:'leipa',
  jogurttia:'jogurtti', jogurtin:'jogurtti', jugurtti:'jogurtti', jugurti:'jogurtti',
  voita:'voi', kermaa:'kerma', kerman:'kerma', jauhelihaa:'jauheliha',
  perunoita:'peruna', perunat:'peruna', perunaa:'peruna', porkkanoita:'porkkana',
  tomaatteja:'tomaatti', tomaatin:'tomaatti', kurkkua:'kurkku', kurkun:'kurkku',
  omenoita:'omena', banaaneja:'banaani', kananmunia:'kananmuna', kananmunat:'kananmuna',
  munia:'kananmuna', munat:'kananmuna', sipsit:'sipsi', ranskikset:'ranskanperuna',
  limsat:'limsa', limut:'limsa', limu:'limsa', limonadi:'limsa', limonadia:'limsa', kokis:'cola', cokis:'cola',
  kaurahiutaleet:'kaurahiutale', ruisleivat:'ruisleipa', makkarat:'makkara', nakit:'nakki',
};
const canonical = (word: string) => forms[word] || word;
const alternatives: Record<string, string[]> = {
  ruispala:['ruispala','ruispalat'],
  ruisleipapala:['ruisleipapala','ruisleipapalat'],
  kotimainen:['kotimainen','kotimaiset'],
  leikkuu:['leikkuu','leikattu'],
  tomaattia:['tomaattia','tomattia'], mozzarellaa:['mozzarellaa','mozarellaa'],
  taysjyvaruisleipa:['taysjyvaruisleipa','taysjyvaruis ruisleipa'],
  siivutettu:['siivutettu','viipaloitu','siivu'],
  keksi:['keksi','leivoskeksi'],
  karkkirasia:['karkkirasia','makeisrasia','marmeladi rasia'],
  pippuripekka:['pippuripekka','pippuri pekka'],
  tomaattiketsuppi:['tomaattiketsuppi','ketsuppi','ketchup'],
  vanilja:['vanilja','vanilla'], sitruuna:['sitruuna','lemon'],
  kauramaito:['kauramaito','kaurajuoma','kaura juoma'],
  // Exact grocery families: accept real cooking oils and vinegars without
  // allowing an ingredient mention in spreads, crisps, cleaners or dressings.
  ruokaoljy:['ruokaoljy','rypsioljy','rapsioljy','oliivioljy','auringonkukkaoljy','kasvioljy','paistooljy','seesamioljy','avokadooljy'],
  etikka:['etikka','vakiviinaetikka','omenaviinietikka','viinietikka','balsamicoetikka','riisiviinietikka','valkoviinietikka','punaviinietikka'],
  maito:['maito','kevytmaito','täysmaito','ykkösmaito','luomumaito','rasvaton maito'],
  kahvi:['kahvi','juhla mokka','kulta katriina'],
  sokeri:['sokeri','taloussokeri'],
  ketsuppi:['ketsuppi','ketchup'], ketsuppia:['ketsuppi','ketchup'],
  zero:['zero','sokeriton','max'], sokeriton:['sokeriton','zero','max'],
  // Frozen vegetables are sold under specific vegetable and mix names.
  pakastevihannes:['pakastevihannes','pakastekasvikset','pakastevihannekset','pakasteherneet','pakasteparsakaali','pakastekukkakaali','wokvihannekset'],
  pepsi:['pepsi'],
  cola:['cola','pepsi','coke'], limsa:['virvoitusjuoma','limonadi','cola','pepsi','fanta','sprite','jaffa'],
  kananfilee:['kananfilee','kanafilee','broilerin filee','broilerinfilee'],
  broileri:['broileri','kana'], kana:['kana','broileri'], jogurtti:['jogurtti','yoghurt','yogurt'],
  sipsi:['sipsi','perunalastu','chips'], kananmuna:['kananmuna','muna'],
};
const compoundPrefixes=new Set(['kevyt','tays','luomu','ruis','kaura','maito','kerma','vuohen','soija','manteli','ykkos','rasvaton','sulate','tuore','rae','proteiini','varhais','ruoka','kesa','pika','jaa','vihrea','musta','yrtti','suodatin','pannu','papu','grilli','lenkki','nakki','juusto','havu','meri','hieno','sormi','puna','kirsikka','mini']);
const units: Record<string, [string, number]> = {
  kg:['g',1000], g:['g',1], l:['ml',1000], dl:['ml',100], cl:['ml',10], ml:['ml',1], kpl:['kpl',1],
};
function parse(value: unknown) {
  const words = searchWords(value).map(canonical);
  const sizes: string[] = [];
  const terms: string[] = [];
  for(let i=0;i<words.length;i++) {
    if (/^\d/.test(words[i]) && units[words[i+1]]) {
      const [unit, factor] = units[words[i+1]];
      sizes.push(`${Math.round(Number(words[i])*factor*1000)/1000}${unit}`); i++;
    } else if(words[i]!=='ja' || words.length===1) terms.push(words[i]);
  }
  return {terms, sizes};
}
export function desktopSearchQuery(raw: string): string {
  // Preserve decimal punctuation and measurement units; the legacy correction
  // normalizer replaces decimal commas with spaces.
  const clean=raw.normalize('NFKC').trim().replace(/\s+/g,' ');
  if (/\d/.test(clean)) return clean;
  const corrected=correctSearchQuery(clean);
  return corrected || clean;
}
// Salmon D-cut is a named preparation attribute, not a synonym for the
// letter D on arbitrary products. See docs/audits/neon-restricted-resolution.md.
function salmonDcutIsBoneless(value: unknown): boolean {
  const text=searchWords(value).join(' ');
  return /(?:^| )(?:kirjo)?lohifilee?(?: |$)/.test(text)
    && /(?:^| )d (?:leikkuu|leikattu|leikattuna|leikkaus|leik)(?: |$)/.test(text)
    && !/(?:^| )ruodollinen(?: |$)/.test(text);
}
export function desktopSearchQueries(raw: string): string[] {
  const q=desktopSearchQuery(raw);
  const words=searchWords(q).map(canonical);
  // No default pack sizes, brands or extra attributes are invented.
  const normalized=/\d/.test(q) ? q : words.join(' ');
  const parsed=parse(q);
  // Expand each requested term, including combinations, without dropping
  // modifiers. E.g. cola zero -> Pepsi Max / cola sokeriton, not plain cola.
  let variants:string[][]=[[]];
  for(const term of parsed.terms) {
    variants=variants.flatMap(prefix=>(alternatives[term] || [term]).map(word=>[...prefix,word])).slice(0,24);
  }
  const retrievalSizes=q.match(/\d+(?:[.,]\d+)?\s*(?:kg|ml|cl|dl|l|g|kpl)\b/gi) || [];
  const family=variants.map(terms=>[...terms,...retrievalSizes].join(' '));
  // Only retrieve without 'ruodoton' when D-cut and salmon fillet remain
  // explicit requirements; final qualification still proves the attribute.
  const dcut=parsed.terms.includes('ruodoton') && parsed.terms.includes('d') && parsed.terms.some(t=>/^(?:kirjo)?lohifilee?$/.test(t))
    ? [[...parsed.terms.filter(t=>t!=='ruodoton'),...retrievalSizes].join(' ')] : [];
  return [...new Set([q, normalized, ...dcut, ...family])].filter(Boolean).slice(0,6);
}
type Row = {name?: string; title?: string; brand?: string; brandName?: string; category?: string; ean?: string; __price?: number | null; quantity?: string; aliases?: string[]};
function desktopSearchNameDecision(query: string, product: Row) {
  if (/^\d{8,14}$/.test(query.trim())) return {accepted: product.ean===query.trim(), score:10000, reason:'exact_ean'};
  const q=parse(desktopSearchQuery(query));
  if(/\b(?:tai|valitse)\b/.test(searchWords(product.name).join(' ')) && !/\b(?:tai|valitse)\b/.test(query))
    return {accepted:false,score:-10000,reason:'ambiguous_product_choice'};
  // A complete product identity (or a sufficiently specific leading name)
  // is stronger evidence than broad, sometimes mixed catalog departments.
  // Keep every requested token and package constraint mandatory.
  const identity = parse(product.name || product.title);
  const exactIdentity = q.terms.length >= 2 && q.terms.length === identity.terms.length && q.terms.every((term, index) => term === identity.terms[index]);
  const namedBrand = parse(product.brandName || product.brand).terms;
  const namedIdentity = q.terms.length >= 3 && namedBrand.length > 0 && namedBrand.every(term=>q.terms.includes(term)) && q.terms.every(term=>identity.terms.includes(term));
  const namedPrefix = q.terms.length >= 4 && q.terms.every((term, index) => term === identity.terms[index]);
  const explicitIdentity=(exactIdentity || namedPrefix || namedIdentity) && q.sizes.every(size => identity.sizes.includes(size) || parse(product.quantity).sizes.includes(size));
  const brand=parse(product.brandName || product.brand).terms;
  let productWords=searchWords(product.name || product.title);
  const knownFamily=q.terms.flatMap(t=>alternatives[t] || []);
  const brandDefinesFamily=(q.terms.includes('cola') && /^coca cola(?: |$)/.test(brand.join(' '))) || knownFamily.some(t=>brand.join(' ')===t || brand.join(' ').startsWith(t+' '));
  if(brand.length && !brand.every(t=>q.terms.includes(t)) && !brandDefinesFamily) {
    const index=productWords.findIndex((_,i)=>brand.every((t,j)=>canonical(productWords[i+j] || '')===t));
    if(index>=0)productWords=[...productWords.slice(0,index),...productWords.slice(index+brand.length)];
  }
  const name=parse(productWords.join(' '));
  const categoryLeaf=String(product.category || '').split('/').at(-1) || '';
  const category=parse(categoryLeaf).terms;
  const intent=resolveSearchIntentAI(q.terms.map(term=>term==='tomaattiketsuppi'?'ketsuppi':term).join(' '));
  // An explicitly requested product form overrides an ingredient-family exclusion.
  // Fruit intent must not reject appelsiinimehu merely because it excludes mehu.
  intent.excludeTerms=intent.excludeTerms.filter(t=>!q.terms.some(w=>w.includes(searchWords(t).join(' '))));
  intent.includeTerms=[...intent.includeTerms,...q.terms.flatMap(t=>alternatives[t] || [])];
  if (!explicitIdentity && !(q.terms.length===1 && q.terms[0]==='sitruuna' && /\bsitruun(?:a|at|oita|an)?\b|\blemon(?:s)?\b/.test(searchWords(product.name || product.title).join(' '))) && !isProductAllowedByIntent({...product, category:categoryLeaf, brandName:product.brandName || product.brand},intent))
    return {accepted:false,score:-10000,reason:'wrong_product_group'};
  if (!q.terms.length) return {accepted:false,score:0,reason:'empty_query'};
  const nameText=productWords.join(' ');
  const identityText=searchWords(product.name || product.title).join(' ');
  const categoryText=searchWords(product.category).join(' ');
  const categoryLeafText=searchWords(categoryLeaf).join(' ');
  const nonfood=['shampoo','hoitoaine','tuoksusuihke','saippua','suihkugeeli','kosmetiikka','pesuaine','huulivoide','vartalovoide','hiusnaamio','oljypuhdistus'];
  if(nonfood.some(t=>(identityText+' '+(explicitIdentity?'':categoryText)).includes(t) && !q.terms.some(w=>w.includes(t))))
    return {accepted:false,score:-10000,reason:'non_food_product'};
  if(q.terms.some(t=>['cola','pepsi','coke','limsa'].includes(t)) && /ene(?:r)?giajuoma/.test(identityText) && !q.terms.some(t=>t.includes('energiajuoma')))
    return {accepted:false,score:-10000,reason:'energy_drink_other_group'};
  const alcohol=['alkoholi','jaloviina','vodka','likoori','rommi','whisky','lonkero'];
  if(q.terms.some(t=>['cola','pepsi','coke','limsa','kahvi'].includes(t)) && alcohol.some(t=>(identityText+' '+categoryText).includes(t) && !q.terms.some(w=>w.includes(t))))
    return {accepted:false,score:-10000,reason:'alcoholic_other_product'};
  // A bare fresh-fruit query must not turn a translated flavour such as
  // "lemon" into evidence for the fruit itself. Check the current product
  // identity and department before consulting aliases or fuzzy synonyms.
  if(q.terms.length===1 && q.terms[0]==='sitruuna') {
    const fruitDepartment=/hedelmat|sitrushedelmat|sitruunat|tuoretuotteet/.test(categoryText);
    const actualFruit=/\bsitruun(?:a|at|oita|an)?\b|\blemon(?:s)?\b/.test(identityText);
    const derivative=/juoma|drink|cider|siideri|lonkero|cocktail|kombucha|limonadi|lemonade|soda|patukka|bar|cake|kakku|dessert|vanukas|koriste|tabletti|magnesium|vitamiini|pepper|pippuri|mauste|keksi|tee|mehu|tiiviste|flavo|maku|aromi|tuoksu|saippua|shampoo|hoitoaine|energia|kuivat|taateli|flakes|vegan|salaatti|kastike|sauce/.test(identityText+' '+categoryText);
    if(!actualFruit || derivative || (categoryText && !fruitDepartment && !/^c[a-z]{8,}$/.test(categoryText)))
      return {accepted:false,score:-10000,reason:'fresh_lemon_not_flavoured_product'};
  }
  // Product type takes precedence over a flavour/ingredient word. These
  // shared classes apply across queries, including catalog categories which
  // contain no usable taxonomy (opaque supplier codes).
  const typeRules: [string, RegExp][] = [
    ['nonfood', /caabu[a-z]*|hankausaine|konetiski|tiskitablet|ilmanraikastin|puhdistusaine|pesuaine|shampoo|hoitoaine|tuoksusuihke|kosmetiikka|kauneus|hygienia|epsom|kylpysuola|eteerinen|hius|palapeli|pyydys|torjunta|ilmapallo|sirotin|pippurimylly|ruoanvalmistusastia|lelu|hiusoljy|elvital/],
    ['pet', petProductType],
    ['spice', /caabgbaak[a-z]*|(?:^| )mausteet(?: |$)|mausteseos|maustesekoitus|spice mix|perunakuorrute|(?:^| )mauste(?: |$)|(?:^| )maus(?: |$)|sipulijauhe|paprikajauhe|sitruunapippuri/],
    ['powder', /[a-z]*jauhe(?: |$)|(?:^| )jauhettu(?: |$)/],
    ['preserve', /hillo|marmeladi|kiisseli/],
    ['oil', /(?:^| )[a-z]*oljy(?: |$)|oljyt/],
    ['grain', /riisi|hiutale|puuro|muro/],
    ['legume', /edamame|(?:^| )pavut(?: |$)|(?:^| )papu(?: |$)|(?:^| )herne(?: |$)/],
    ['olive', /(?:^| )oliivi(?:t|a|en)?(?: |$)/],
    ['seafood', /sinisimpuk|katkarapu|oster/],
    ['snacks', /(?:^| )bites(?: |$)|maissilastu|chips|snacks|snack|sipsi|naksu|puffs|perunalastu|juusto rinkula/],
    ['sauce', /majoneesi|mayonnaise|kastik|sauce|dressing|dippi|dipmix|(?:^| )dipit(?: |$)|pesto|ketsuppi|ketchup/],
    ['bread', /(?:^| )(?:[a-z]*ruispala(?:t|leipa)?|ruisleipapalat?)(?: |$)|(?:^| )[a-z]*leipa(?: |$)|(?:^| )leivat(?: |$)|sampyla|rieska|limppu/],
    ['sour_cream', /creme fraiche|ranskankerma|smetana/],
    ['pasta', /pasta|nuudeli|tagliatelle|lasagne|tortell|spaget|makaron/],
    ['juice', /mehu|smoothie/],
    ['cream_soda', /cream soda|strawberries cream/],
    ['concentrate', /sodastream|juomatiiviste|siirappi/],
    ['additive', /stabilointiaine|hyyteloimisaine|sakeuttamisaine/],
    ['nuts', /pahkina|cashew|pistaasi|(?:^| )manteli(?: |$)|(?:^| )siemen(?: |$)/],
    ['sweets', /candy|gummy|toffee|patukka|suklaa|tryffeli|makeis|karkki|tikkari|konvehti|purukumi|pastilli/],
    ['prepared', /valmisruo|mikroateria|pizza|(?:^| )pitsa|panini|patonki|kanakastike|vegekastike|keitto|ateriat|ateria|salaatti|tahna|perunamuus|kermaperun|sose|pyree|kiusaus|gratiini|bolognese|carbonara|nuudeli|riisipata|risotto|gnocchi|wrap|ciabatta|kolmari|kolmioleipa|evasleipa|pasteija|kana.*pasta|pekoni.*pasta|riisilla|caaag[a-z]*/],
    ['processed_meat', /makkara|nakki|leikkele|kebablastu/],
    ['spread', /muna voi|margariini|rasvalevit|rasvaseos|levite/],
    ['babyfood', /puurojauhe|lastenruo|piltti|vauvanruo|\b[0-9]{1,2} kk\b/],
    ['bakery', /muffin|kaakaopallo|chokladboll|pulla|donitsi|leivonnai|leivos|kakku|keksi|kranssi|wiener|vohveli|pullapitko/],
    ['yogurt', /jogurtti|jogurtit|yoghurt|yogurt|skyr|rahka|mousse|vanukas/],
    ['icecream', /jaatelo|mehujaa|sorbet/],
    ['coffee', /cappuccino|latte|kahvijauhe|kahvi|kaakao/],
    ['drink', /virvoitusjuoma|limonadi|lemonade|radler|hard seltzer|elektrolyyt|(?:^| )olut(?: |$)|kivennais|lahdeves|vitaminoitu vesi|energiajuoma|smoothie|juoma|mehu|(?:^| )[a-z]*tee(?: |$)/],
  ];
  const rawIngredientTerms=new Set(['mehu','vesi','tee','olut','pasta','murot','kaurahiutale','piima','jogurtti','leipa','maito','juusto','kerma','rahka','voi','riisi','jauheliha','kana','broileri','kinkku','lohi','peruna','porkkana','tomaatti','kurkku','banaani','omena','appelsiini','sokeri','suola','oljy','jauho']);
  rawIngredientTerms.add('kananmuna'); rawIngredientTerms.add('muna');
  const rawIntent=intent.intent!=='unknown' || q.terms.some(t=>rawIngredientTerms.has(t) || ['kaakao','oliivioljy','kauramaito','kananmuna','muna','tonnikala','kirjolohi','seiti','makkara','nakki','pekoni','meetvursti','bataatti','sipuli','punasipuli','valkosipuli','paprika','parsakaali','kukkakaali','kesakurpitsa','salaatti','pinaatti','herne','maissi','mandariini','paaryna','sitruuna','avokado','viinirypale','mansikka','mustikka','vadelma','mozzarella','feta','spagetti','makaroni'].includes(t));
  const requestedTypes=new Set(typeRules.filter(([,pattern])=>pattern.test(q.terms.join(' '))).map(([type])=>type));
  if(q.terms.some(t=>['cola','pepsi','coke','limsa','vesi','tee','olut','mehu'].includes(t)))requestedTypes.add('drink');
  if(intent.intent==='coffee' || q.terms.some(t=>/kahvi$|kaakao|jauho|jauhe/.test(t)))requestedTypes.add('powder');
  if(q.terms.includes('kaakao'))requestedTypes.add('drink');
  if(q.terms.includes('suola'))requestedTypes.add('spice');
  if(q.terms.some(t=>/(?:mehu|maito|juoma)$/.test(t)))requestedTypes.add('drink');
  if(q.terms.some(t=>['kinkku','makkara','nakki','leikkele','pekoni','meetvursti'].includes(t)))requestedTypes.add('processed_meat');
  const mixedRequestedDepartment=typeRules.some(([type,pattern])=>requestedTypes.has(type) && pattern.test(categoryLeafText));
  if(rawIntent || requestedTypes.size>0) {
    for(const [type,pattern] of typeRules) {
      // Specific named prepared foods may use an ingredient in their name
      // (e.g. tuna salad). Keep that existing identity policy, while hard
      // household/snack/drink/bakery form conflicts cannot be brand matches.
      if(explicitIdentity && !['nonfood','pet','snacks','drink','bakery'].includes(type))continue;
      // Mixed parent departments (e.g. kahvit-teet-ja-mehut or leivat-keksit)
      // cannot identify a product type. Retain only unambiguous departments.
      const typeCategory=(type==='spice' && /\/mausteet\//.test(String(product.category))) || ['pet','nonfood','processed_meat'].includes(type) || (type==='prepared' && /^valmisruoka\//.test(String(product.category))) ? categoryText : mixedRequestedDepartment ? '' : categoryLeafText;
      if(!pattern.test(identityText+' '+(explicitIdentity?'':typeCategory)) || requestedTypes.has(type))continue;
      if(type==='prepared' && requestedTypes.has('pasta') && /tuorepasta/.test(identityText) && !/bolognese|carbonara|kastike/.test(identityText))continue;
      if(type==='nuts' && requestedTypes.has('sweets') && /suklaalevy|maitosuklaa/.test(identityText))continue;
      if(type==='oil' && requestedTypes.has('spread'))continue;
      if(type==='drink' && q.terms.some(t=>['cola','pepsi','coke','limsa','vesi','tee'].includes(t)))continue;
      // Category "mehu" is unrelated to a fresh orange search, just as a
      // cheese-flavoured snack is unrelated to the cheese shelf.
      return {accepted:false,score:-10000,reason:'different_product_type:'+type};
    }
  }
  // A brand/name match may override a mixed department, but never an
  // incompatible product form actually present in the current name.
  if(explicitIdentity)return {accepted:true,score:q.terms.length*100+q.sizes.length*40,reason:'explicit_product_identity'};
  const nameTypes: [string,RegExp][]=[['cheese',/juusto|edam|gouda|emmental|cheddar|mozzarella|feta|parmesan|brie|halloumi/],['meat',/kana|broileri|naudan|nauta|porsaan|possu|liha|kinkku|lohi|tonnikala|seiti|pekoni|meetvursti|makkara|nakki/]];
  const groupNameText=nameText.replace(/\bhedelmaliha[a-z]*/g,'').replace(/\bjuustoportti(?:n)?\b/g,'');
  for(const [type,pattern] of nameTypes) {
    if((rawIntent || ['cola','pepsi','coke','limsa','kahvi','vesi','tee'].some(t=>q.terms.includes(t))) && !requestedTypes.has('pasta') && pattern.test(groupNameText) && !pattern.test(q.terms.join(' ')))
      return {accepted:false,score:-10000,reason:'different_named_product:'+type};
  }
  const pet=/\b(?:koir|kiss|lemmik|dog|cat|caabo|kattovit|jahti vahti|mac s)/;
  const petRequest=pet.test(q.terms.join(' '));
  if(!petRequest && pet.test(nameText+' '+categoryText))
    return {accepted:false,score:-10000,reason:'pet_product'};
  if(q.terms.includes('kana') && /kananmuna|kananmun|munavalmiste/.test(nameText))
    return {accepted:false,score:-10000,reason:'different_product_group'};
  // A requested ingredient is not automatically the finished product. Keep
  // this guard directional so explicit searches for these products still work.
  // The generic word muna also describes confectionery and fillings. Require
  // a poultry-egg name or an egg department before accepting that synonym.
  if(q.terms.some(t=>['kananmuna','muna'].includes(t))) {
    const eggName=/kananmun|(?:^| )kanan .*?(?:muna|munat)(?: |$)|luomumuna/.test(identityText);
    const eggCategory=/kananmun|(?:^| )munat(?: |$)|munavalmiste|^caaau/.test(categoryLeafText);
    if(!eggName && !eggCategory)return {accepted:false,score:-10000,reason:'unverified_egg_product_type'};
  }
  const accessories=['tutti','pulloharja','suodatinpussi','kahvinsuodatin','avaaja','leipaveitsi','olutlasi','kahvimuki'];
  if(accessories.some(t=>nameText.includes(t) && !q.terms.some(w=>w.includes(t))))
    return {accepted:false,score:-10000,reason:'accessory_not_food'};
  if(q.terms.includes('maito') && ['kondensoitu','tiivistetty','haihdutettu'].some(t=>nameText.includes(t) && !q.terms.includes(t)))
    return {accepted:false,score:-10000,reason:'different_milk_preparation'};
  if(q.terms.includes('maito') && /maitojuoma|maitokahvi|maitokaakao|korvike|maitojauhe|pirtelo/.test(nameText))
    return {accepted:false,score:-10000,reason:'different_milk_product'};
  if(q.terms.includes('cola') && /juomatiiviste|sodastream|siirappi/.test(identityText+' '+categoryText))
    return {accepted:false,score:-10000,reason:'cola_concentrate_not_soft_drink'};
  if(q.terms.length===1 && q.terms[0]==='kahvi' && /jaakahvi|ice coffee|iced coffee|valmiit kahvi|kahvijuoma/.test(identityText+' '+categoryText))
    return {accepted:false,score:-10000,reason:'ready_to_drink_coffee_not_ground_coffee'};
  if(q.terms.includes('kahvi')) {
    const otherCoffeeProducts=['jogurtti','skyr','rahka','vanukas','likoori','jaloviina','olut','kerma','energiajuoma'];
    if(otherCoffeeProducts.some(t=>(identityText+' '+categoryText).includes(t) && !q.terms.some(w=>w.includes(t))))
      return {accepted:false,score:-10000,reason:'coffee_flavoured_other_product'};
  }
  const derived=['jaatelo','suklaa','makeinen','karkki','limppu','sampyla','mauste','kastike','kakku','keksi'];
  if(q.terms.some(t=>['kahvi','maito','piima','juusto','jauheliha'].includes(t)) &&
     derived.some(t=>nameText.includes(t) && !q.terms.some(w=>w.includes(t))))
    return {accepted:false,score:-10000,reason:'ingredient_in_different_product'};
  // For broad ingredient-family searches, synonyms only count when they
  // describe the PRIMARY product. A matching flavour or ingredient is not enough.
  if(q.terms.length===1 && (q.terms[0]==='ruokaoljy' || q.terms[0]==='etikka')) {
    const oil=/^(?:[a-z]+ )*(?:rypsioljy|rapsioljy|oliivioljy|auringonkukkaoljy|kasvioljy|ruokaoljy|paistooljy|seesamioljy|avokadooljy)(?: |$)/;
    const vinegar=/^(?:[a-z]+ )*(?:vakiviinaetikka|omenaviinietikka|viinietikka|balsamicoetikka|riisiviinietikka|valkoviinietikka|punaviinietikka|etikka)(?: |$)/;
    const wrong=/levite|margariini|voi(?= |$)|kastike|salaatti|sipsi|perunalastu|mauste|puhdist|pesuaine|liina|marinadi|tonnikala|sardiini|valmisriisi|pahkina|pahkin|keksi/;
    // Allow product branding and package weights before the ingredient noun.
    const namedOil=/(?:^| )(?:rypsioljy|rapsioljy|oliivioljy|auringonkukkaoljy|kasvioljy|ruokaoljy|paistooljy|seesamioljy|avokadooljy)(?: |$)/.test(identityText);
    const namedVinegar=/(?:^| )(?:vakiviinaetikka|omenaviinietikka|viinietikka|balsamicoetikka|riisiviinietikka|valkoviinietikka|punaviinietikka|etikka)(?: |$)/.test(identityText);
    if(wrong.test(identityText) || !(q.terms[0]==='ruokaoljy' ? namedOil : namedVinegar))
      return {accepted:false,score:-10000,reason:'ingredient_not_primary_product'};
  }
  let score=0;
  for(const term of q.terms) {
    const variants=alternatives[term] || [term];
    const strength=Math.max(0,...variants.map(rawVariant => { const v=searchWords(rawVariant).map(canonical).join(' '); return (name.terms.includes(v) || (v.includes(' ') && (' '+name.terms.join(' ')+' ').includes(' '+v+' '))) ? (v===term?100:80)
      : name.terms.some(w=>v.length>=3 && w.startsWith(v) && ((!rawIngredientTerms.has(v) && !['cola','pepsi','coke','kahvi'].includes(v)) || (['kana','broileri'].includes(v) && /^(?:n)?(?:filee|rinta|reis|siipi|suikale|koipi|paisti|pihvi|jauheliha)/.test(w.slice(v.length))))) ? 65
      : name.terms.some(w=>v.length>=3 && w.endsWith(v) && compoundPrefixes.has(w.slice(0,-v.length))) ? 50 : 0; }));
    if(strength) score+=strength;
    else if(term==='kerma' && /(?:^| )(?:kuohu|vispi|ruoka|kahvi|laktoositon|kasvi)kerma(?: |$)/.test(nameText)) score+=65;
    else if(term==='ketsuppi' && /(?:^| )tomaattiketsuppi(?: |$)/.test(nameText)) score+=65;
    else if(term==='ruodoton' && salmonDcutIsBoneless(product.name || product.title)) score+=60;
    else if(term==='pakaste' && /^pakasteet(?:\/|$)/i.test(String(product.category || ''))) score+=60;
    else if(!alternatives[term] && brand.includes(term) && (q.terms.length>1 || brand.join(" ")===term)) score+=25;
    else return {accepted:false,score:-1000,reason:`missing_term:${term}`};
  }
  // Attributes remain mandatory. Broad category metadata cannot satisfy a
  // missing name token, but supports ranking an already qualified name.
  if(q.sizes.some(size=>!name.sizes.includes(size) && !parse(product.quantity).sizes.includes(size)))
    return {accepted:false,score:-1000,reason:'different_package_size'};
  score+=q.sizes.length*40;
  score+=q.terms.filter(t=>category.some(w=>canonical(w)===t)).length*5;
  return {accepted:true,score,reason:'all_terms_match'};
}
/** Match one complete observed identity at a time; never assemble an identity
 * from unrelated aliases or use another package size to satisfy a query. */
export function desktopSearchDecision(query: string, product: Row) {
  // An alias must not hide the original product's preparation/type.
  // Example: "MySoda Cola sokeriton" cannot turn a concentrate into a ready-to-drink cola.
  const requestedTerms=parse(desktopSearchQuery(query)).terms;
  const originalIdentity=searchWords(product.name || product.title).join(' ');
  // Shared product-form guard: an ingredient or drink name must not qualify
  // confectionery or a substitute as the requested primary product.
  if(requestedTerms.length===1 && requestedTerms[0]==='cola' &&
     /(?:^| )cola kark(?:it|ki)(?: |$)/.test(originalIdentity))
    return {accepted:false,score:-10000,reason:'cola_candy_not_drink'};
  if(requestedTerms.length===1 && requestedTerms[0]==='kananmuna' &&
     /(?:^| )kananmunan? korvike(?: |$)/.test(originalIdentity))
    return {accepted:false,score:-10000,reason:'egg_substitute_not_eggs'};
  if(requestedTerms.includes('cola') && /juomatiiviste|sodastream|siirappi/.test(originalIdentity))
    return {accepted:false,score:-10000,reason:'cola_concentrate_original_identity'};
  // A bare fresh-produce search must not match a drink, flavour or meal
  // only because it contains the requested fruit or vegetable ingredient.
  if(requestedTerms.length===1 && ['appelsiini','banaani','tomaatti','kurkku'].includes(requestedTerms[0])) {
    const incompatible=/lonkero|juoma|drink|tee(?: |$)|rooibos|yrttitee|hauduke|mehu|smoothie|proteiinijuoma|ruokakerma|kaururuoka|kastike|keitto|marinoitu|mauste|keksi|kakku|jogurtti|rahka|vanukas|suklaa|aromi|maku/;
    if(incompatible.test(originalIdentity))
      return {accepted:false,score:-10000,reason:'fresh_produce_not_ingredient_flavour'};
  }
  // Protect primary product identity from ingredient matches in prepared meals.
  // Aliases may clarify a genuine product but cannot turn a muffin, salad or
  // ready meal into the ingredient sought by the shopper.
  const originalName=originalIdentity;
  const ingredientQueries=new Set(['tuorejuusto','gouda','halloumi','vuohenjuusto','sisafilee','porsaanfilee','salami','chorizo','rapu','savukinkku']);
  if(requestedTerms.some(term=>ingredientQueries.has(term)) &&
     /muffin|sandwich|ciabatta|salaatti|keitto|lasagne|piirakka|pasta|ateria|kastikkeella|perunoilla|paneroitu|twist/.test(originalName))
    return {accepted:false,score:-10000,reason:'prepared_food_not_requested_ingredient'};
  // A generic frozen-vegetable search must require a frozen vegetable identity,
  // not a prepared meal merely containing vegetables.
  if(requestedTerms.length===1 && requestedTerms[0]==='pakastevihannes') {
    const identity=searchWords(product.name || product.title).join(' ');
    const category=searchWords(product.category).join(' ');
    const frozen=/(?:pakaste|jaadytetty|jaadytetyt|frozen)/.test(identity+' '+category);
    const vegetable=/(?:vihannes|vihannek|kasvis|kasvik|herne|parsakaal|kukkakaal|porkkan|papu|wok)/.test(identity);
    const excluded=/(?:ateria|keitto|pizza|pitsa|lasagne|kastike|pihvi|pyorykka|nugetti|ranskanperun|perunalastu|mauste|sekoitusmauste|koira|kissa|lemmik)/.test(identity);
    if(!frozen || !vegetable || excluded)return {accepted:false,score:-10000,reason:'not_frozen_vegetable'};
    return {accepted:true,score:100,reason:'frozen_vegetable_identity'};
  }
  const primary=desktopSearchNameDecision(query,product);
  if(primary.accepted || /^\d{8,14}$/.test(query.trim()) || !Array.isArray(product.aliases))return primary;
  // A catalog identity can be phrased differently from the primary name (for
  // example a translated ingredient or shortened product form). Evaluate each
  // independently verified same-EAN alias before deciding the product type;
  // the alias itself must still pass every requested term and safety guard.
  if(/non_food|pet_product|accessory_not_food|different_product_type:snacks|different_product_type:bakery|different_product_type:drink|different_product_type:nonfood|different_product_type:pet/.test(primary.reason))return primary;
  const requested=parse(desktopSearchQuery(query)).sizes;
  const currentSizes=[...catalogPackageSizes(product.name || product.title),...catalogPackageSizes(product.quantity)];
  if(currentSizes.length && requested.some(size=>!currentSizes.includes(size)))return primary;
  for(const alias of product.aliases.slice(0,24)) {
    if(typeof alias!=='string' || !alias.trim())continue;
    const originalTerms=new Set(searchWords(product.name || product.title).filter(t=>t.length>=5));
    const aliasTerms=new Set(searchWords(alias).filter(t=>t.length>=5));
    const sharedDistinctive=[...originalTerms].filter(t=>aliasTerms.has(t));
    // Permit observed same-EAN alternate naming when the producer's core
    // identity is supported by several distinctive original-name words.
    // E.g. "hazel" vs "hasselpähkinä" must not hide an otherwise exact alias.
    const corroboratedAlias=sharedDistinctive.length>=3 &&
      searchWords(product.brand || product.brandName).some(t=>searchWords(alias).includes(t));
    if(!compatibleCatalogNames(product.name || product.title,alias,product.quantity) && !corroboratedAlias)continue;
    const decision=desktopSearchNameDecision(query,{...product,name:alias,aliases:undefined});
    if(decision.accepted)return {...decision,reason:'observed_ean_name:'+decision.reason};
  }
  return primary;
}
/** Add compatible identity evidence to a shop quote, never catalogue prices.
 * Restricted codes need the same current name; EAN alone cannot transfer a
 * different producer or preparation between stores. */
export function withDesktopCatalogEvidence<T extends Row>(product: T, catalog?: Row): T {
  const ean=String(product.ean || '');
  if(!catalog || !/^\d{8,14}$/.test(ean) || ean!==String(catalog.ean || ''))return product;
  // Same-EAN shop quotes can use a shortened brand identity while the catalog
  // carries the complete caffeine-free variant. Check compatible observed
  // aliases as well; never transfer attributes between unrelated EANs.
  const catalogNames=[String(catalog.name || catalog.title || ''),...(catalog.aliases || [])];
  if(!catalogNames.some(name=>compatibleCatalogNames(product.name || product.title,name,product.quantity)))return product;
  if(/^2/.test(ean) && searchWords(product.name || product.title).join(' ')!==searchWords(catalog.name || catalog.title).join(' '))return product;
  const aliases=[...new Set([...(product.aliases || []),String(catalog.name || catalog.title || ''),...(catalog.aliases || [])].filter(Boolean))].slice(0,24);
  return {...product,aliases};
}
export function rankDesktopNormalRows<T extends Row>(query: string, rows: T[], options: {requirePrice?: boolean} = {}): T[] {
  return rows.map((product,index)=>({product,index,...desktopSearchDecision(query,product)}))
    .filter(x=>x.accepted && (!options.requirePrice || (typeof x.product.__price==='number' && Number.isFinite(x.product.__price) && x.product.__price>0)))
    .sort((a,b)=>{
      // Every accepted row matches all requested terms. A price must be a
      // positive finite number; null/zero/NaN never masquerades as a quote.
      const ap=typeof a.product.__price==='number' && Number.isFinite(a.product.__price) && a.product.__price>0;
      const bp=typeof b.product.__price==='number' && Number.isFinite(b.product.__price) && b.product.__price>0;
      return Number(bp)-Number(ap) || (ap && bp ? a.product.__price!-b.product.__price! : 0) || b.score-a.score ||
        (ap&&bp ? a.product.__price!-b.product.__price! : 0) || a.index-b.index;
    }).map(x=>x.product);
}

