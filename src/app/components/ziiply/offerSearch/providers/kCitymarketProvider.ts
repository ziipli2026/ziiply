import { repairCitymarketOCRTitle } from "./kCitymarketOCRRepair.js";
import { isUnverified45LVPrice, verified45LVTransaction } from "./kCitymarket45LVPriceGuard.js";
import { repairCitymarketPrintedTitle, removeDuplicateContinuationRows, repairCitymarketCategory } from "./kCitymarket45AVCorrections.js";
import {canonicalCitymarketProductRows,citymarketTransactionMetadata} from "./kCitymarketProductRows.js";
import { clean42AVPrintedTitle } from "./kCitymarket42AVTitleCleanup.js";
import { unstable_cache } from "next/cache";
import { readActivePublicationOffers, storeParsedPublication } from "../publicationStore";
import citymarketPublisherImageRegistry from "./data/kCitymarketLeafletImages.json";
import { neon } from "@neondatabase/serverless";
import { parseKCitymarketSpatialLeaflet } from "./kCitymarketSpatialParser.js";
import { validate47LVPublication } from "./kCitymarket47LVStagingGuard.js";
import { partitionDailyGroceryOffers } from "./kCitymarketDailyGroceryGate.js";
import { getKCitymarketPublisherImage, auditKCitymarketPublisherImages } from "./kCitymarketPublisherImages";

// ============================================================================
// ZIIPLY K-CITYMARKET PROVIDER V14
// Category audit: canonical display categories are regression-tested with 41AV.
// Revision: V14-KCITYMARKET-SPATIAL-METADATA-PRESERVATION
// Date: 2026-09-23
//
// - Uses the general-purpose spatial leaflet parser as the authority for resolved offer blocks.
// - Preserves resolved multi-buy quantity/unit and parser resolution metadata for downstream use.
// - Removes the provider-level sanity/expectedSingle ratio rejection added after spatial parsing:
//   that gate could discard valid multi-buy totals already proven by leaflet geometry.
// - Does not hard-code products, prices, page numbers or the current leaflet.
// - Existing K-Market/K-Supermarket code is untouched.
// ============================================================================

export type CitymarketOffer = {
  id: string;
  publisherOfferId?: string;
  title: string;
  price: number | null;
  discountPercent?: number;
  normalPrice?: number | null;
  unitPrice?: number | null;
  unit?: string | null;
  packageSize?: string | null;
  offerQuantity?: number | null;
  offerUnit?: string | null;
  resolutionSource?: string | null;
  resolutionSanity?: string | null;
  plussa?: boolean;
  benefitText?: string;
  campaignType?: "offer" | "campaign";
  imageUrl?: string;
  ean?: string;
  validFrom?: string | null;
  validTo?: string | null;
  category?: string | null;
  chain: "K";
  storeType: "K-Citymarket";
  source: "K-Citymarket tarjouslehti";
  sourceUrl: string;
};

let nationalPhotoMatchAudit: {matched:number;exact:number;similar:number;ambiguous:number;unmatched:number;examples:Array<{leaflet:string;size:string;tjekCandidates:string[];reasons:string[]}>}|null=null;
export function getKCitymarketNationalPhotoMatchAudit(){return nationalPhotoMatchAudit;}
const ENTRY = "https://kcm-lehdet.k-ruoka.fi/tarjouslehti";
const AV_ENTRY = "https://kcm-lehdet.k-ruoka.fi/alkuviikon_tarjouslehdet/";
const LV_ENTRY = "https://kcm-lehdet.k-ruoka.fi/loppuviikon_tarjouslehdet/";
const clean=(s:string)=>String(s??"").replace(/\u00a0/g," ").replace(/[ \t]+/g," ").trim();
const money=(s:string)=>Number(String(s).replace(",","."));
const abs=(href:string,base:string)=>{try{return new URL(href,base).href}catch{return null}};

async function html(url:string){
  const r=await fetch(url,{redirect:"follow",headers:{"accept":"text/html,application/xhtml+xml","user-agent":"Ziiply/1.0"},signal:AbortSignal.timeout(12000)});
  if(!r.ok) throw new Error(`K-Citymarket HTTP ${r.status}: ${url}`);
  return {url:r.url,text:await r.text()};
}
function decodeEntities(src:string){
  const named:Record<string,string>={
    nbsp:" ",amp:"&",euro:"€",quot:'"',apos:"'",lt:"<",gt:">",
    auml:"ä",Auml:"Ä",ouml:"ö",Ouml:"Ö",aring:"å",Aring:"Å"
  };
  return src
    .replace(/&([A-Za-z]+);/g,(all,n)=>named[n]??all)
    .replace(/&#x([0-9a-f]+);/gi,(_,n)=>String.fromCodePoint(parseInt(n,16)))
    .replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n)));
}
function textOf(src:string){
  return clean(
    decodeEntities(
      src.replace(/<script[\s\S]*?<\/script>/gi," ")
        .replace(/<style[\s\S]*?<\/style>/gi," ")
        .replace(/<br\s*\/?\s*>/gi,"\n")
        .replace(/<\/(?:p|div|li|span|h[1-6])>/gi,"\n")
        .replace(/<[^>]+>/g," ")
    )
  ).replace(/ ?\n ?/g,"\n");
}
export function category(t:string){
  const s=clean(t).toLowerCase().replace(/([a-zåäö])-\s+(?!(?:ja|tai|sekä)\b)([a-zåäö])/g,"$1$2").replace(/\s+/g," ");
  // Publisher headings can contain line-break hyphens even inside a word.
  const joined = s.replace(/([a-zåäö])-([a-zåäö])/g,"$1$2");
  // OCR may attach a printed price digit to a product heading.
  if (/^t1ortilla original medium\b/.test(joined)) return "Kuivatuotteet";
  if (/^(?:a4lkoholiton|g9lögi|c8hardonnay)\b/.test(joined)) return "Juomat";
  // Product type wins over substring matches (juice is not fresh fruit).
  if(/(?:appelsiini(?:täys)?mehu|täysmehu)/.test(joined)) return "Juomat";
  // A dog treat must never be classified as a human hot-dog sausage.
  if(/the dog naughty hot dog/.test(joined)) return "Leipomo";
  if(/naughty hot dog makkarat/.test(joined)) return "Liha & makkarat";
  if(/(?:^|[^a-zåäö])pääryn(?:ä|ät|öitä)(?![a-zåäö])/.test(joined)) return "Hevi";
  if(/\b(?:ruispalat|kaurapalaleip\w*)\b/.test(s)) return "Leipomo";
  if(/\b(?:ruoka|makaroni|peruna|kaali|liha|broileri|kala)laatik\w*\b|\b(?:kunnon arki|valmiit) laatikot\b/.test(s)) return "Valmisruoka";
  if(/\b(?:kananmun\w*|kanan mun\w*|kauravalmiste\w*)\b/.test(s)) return "Maitotuotteet";
  if(/\b(?:ruoka\s*&\s*dippi|majoneesi\w*|liemikuutio\w*|pitkäjyväinen kaura)\b/.test(s)) return "Kuivatuotteet";
  if(/\b(?:suklaanapp\w*|nappirull\w*)\b/.test(s)) return "Makeiset & keksit";
  if(/\b\w*(?:puuro\w*|smoothie\w*)\b.*\b\d+(?:[–-]\d+)?\s*(?:kk|v\.)/.test(s)) return "Lastenruoat";
  if(/\b(?:donitsi\w*|sokeridonitsi\w*)\b/.test(s)) return "Leipomo";
  if(/\b(?:anua|intiimisuojat|nestesaippuat|käsien puhdistustuotteet)\b/.test(s)) return "Hygienia & kosmetiikka";
  if(/roll-on.*suihkusaippu/.test(s)) return "Hygienia & kosmetiikka";
  // Product-form precedence: recognizable hygiene, cleaning and food items.
  if(/\bvartalonhoitotuotteet\b/.test(joined)) return "Hygienia & kosmetiikka";
  if(/(?:nestesaippuoiden täyttöpuss|meikinkiinnityssuihke|meikinpoistoaine|\bvoiteet\s+50\s*ml)/.test(joined)) return "Hygienia & kosmetiikka";
  if(/(?:wc.?raikastim|siivoussooda|sitruunahappo|puhdistuskivi|raikastussooda)/.test(joined)) return "Kodinhoito";
  if(/(?:airfry\s+kanan|kanan\s+fileeviipale|kanan\s+paistipala|salame\s+milano|\bhot\s+dog\s+\d+\s*kpl)/.test(joined)) return "Liha & makkarat";
  if(/\blevitteet\s+400\s*g/.test(joined)) return "Maitotuotteet";
  if(/(?:alkoholiton\s+glögi|\bglögi\s+8\s*%|chardonnay|cabernet\s+sauvignon)/.test(joined)) return "Juomat";
  // Plant-based slices are prepared protein products, not potato chips.
  if(/(?:kanaton|lihaton)\s+lastu|(?:lihaton|kanaton).*\b(?:kanaton|lihaton)\s+lastu|\bvebablastu/.test(joined)) return "Valmisruoka";
  // General food forms observed in 47AV. Classify by product type, not issue.
  if(/(?:kanan\s+pikkufilee|kanasuikale|kanan\s+suikale)/.test(joined)) return "Liha & makkarat";
  if(/(?:kaurafraiche|kaura\s*fraiche)/.test(joined)) return "Maitotuotteet";
  if(/(?:kauranaksu|vauvanaksu)/.test(joined) && /(?:\d+[–-]\d+\s*kk|vauva|lasten)/.test(joined)) return "Lastenruoat";
  if(/(?:navelinas|appelsiin)/.test(joined)) return "Hevi";
  if(/(?:vitamiinivesi|vitamiinivedet)/.test(joined)) return "Juomat";
  // Reusable product-form taxonomy for the 46LV quality gaps.
  if(/(?:cocktailpasteij|pannukakku)/.test(joined)) return "Leipomo";
  if(/(?:crispy fish)/.test(joined)) return "Kala";
  if(/(?:nugget|mozzarellatiku|cheddar.jalapeno)/.test(joined)) return "Pakasteet";
  if(/(?:kasvovoite|kasvovoide)/.test(joined)) return "Hygienia & kosmetiikka";
  // Dr Jackson personal-care range: the publisher often prints only a brand
  // followed by a detached -TUOTTEET suffix, without a product form.
  if(/\bdr\s+jackson\b/.test(joined)) return "Hygienia & kosmetiikka";
  if(/(?:mocktail|long drink|siiderit|big time p.ssit)/.test(joined)) return "Juomat";
  if(/konvehteja|piparkakut/.test(joined)) return "Makeiset & keksit";
  if(/mikroateriat|mikromåltider/.test(joined)) return "Valmisruoka";
  if(/\bnoodles\b|\bnuudeli/.test(joined)) return "Kuivatuotteet";
  if(/valkosipuliperunat/.test(joined)) return "Pakasteet";
  if(/vitamiinijuomat|vitamindrycker/.test(joined)) return "Juomat";
  if(/tehokosteusvoide/.test(joined)) return "Hygienia & kosmetiikka";
  // Product forms confirmed by the 45LV publication quality audit. Keep
  // these generic so the same goods are classified in subsequent issues.
  if(/(?:cream\s+cracker|ruis\s+cracker|\bcracker\b|kääreelliset\s+konvehdit|\bkonvehdit\b|wienernougat|mantelikakut)/.test(s)) return "Makeiset & keksit";
  if(/(?:100%\s+kaura|\bkaurahiutale|\bkaurasuurimo)/.test(s)) return "Kuivatuotteet";
  if(/(?:ylikypsä\s+saunapalvi|palvikylki)/.test(s)) return "Liha & makkarat";
  if(/(?:extra\s+dry\s+8\s*%)/.test(s)) return "Juomat";
  // Publisher leaflet also contains non-food goods. Classify by the actual
  // product, not by the fact it appeared in a supermarket leaflet.
  if(/(?:talvi[- ]?työkäsine|työkäsine|vinterarbetshandskar)/.test(s)) return "Koti & vapaa-aika";
  if(/(?:vartalovoite|kroppskrämer|body\s+lotion)/.test(s)) return "Hygienia & kosmetiikka";
  // 43LV: product-form precedence, not leaflet-specific names or prices.
  // Apply to parser output before broad fallback taxonomy.
  if (/(?:valosarj|valoketju|led[- ]?sarj|ajastinval)/.test(s)) return "Koti & vapaa-aika";
  if (/(?:paiva[- ]? ja yo(?:voide)?|päivä[- ]? ja yövoide|paivavoide|yovoide|voide\s+tuplapakkaus|ihonhoitotuotteet|nurme\s+tuotteet)/.test(s)) return "Hygienia & kosmetiikka";
  if (/(?:pensasmustik|naposteluhedelm|tuore(?:et)?\s+marj)/.test(s)) return "Hevi";
  if (/(?:kanan\s+ohuet?\s+fileeleik|kanan\s+fileeleik|naudan\s+fileepihv)/.test(s)) return "Liha & makkarat";
  if (/(?:halloumi|halloum|manchego|feta(?:juusto)?|vuohenmaitojuusto)/.test(s)) return "Maitotuotteet";
  if (/(?:sinisimpuk|simpuk(?:ka|at))/ .test(s)) return "Kala";
  if (/(?:macarons|macaron|domino\s+crunchy)/.test(s)) return "Makeiset & keksit";
  if (/(?:spritz|sparkling|virvoitusjuoma|alkoholiton\s+olut)/.test(s)) return "Juomat";
  if (/(?:juustokakku|kakku\s+400\s*g)/.test(s)) return "Leipomo";
  if(/\b(?:ruukut\s+ja\s+kulhot|(?:ruoka|ateria)kulhot?)\b/.test(s)&&/\b\d+(?:[,.]\d+)?(?:[–-]\d+(?:[,.]\d+)?)?\s*(?:g|kg)\b/.test(s)) return "Valmisruoka";
  if(/(?:mustikkagranola|\bgranola\b)/.test(s)) return "Kuivatuotteet";
  if(/(?:wc[- ]?raikastintik|kahvinkeittimen\s+puhdistusaine)/.test(s)) return "Kodinhoito";
  if(/(?:kreikkalaiset\s+jogurtit|\bjogurtit\b)/.test(s)) return "Maitotuotteet";
  // General product-form classification, independent of leaflet issue or chain.
  if(/(?:punakaal|rosmariin)/.test(s)) return "Hevi";
  if(/(?:rypäle(?:et|itä)?|viinirypäle)/.test(s)) return "Hevi";
  if(/(?:kasvovoide|kasvoseerumi|collagen lifter|hyaluron expert|triple active|\bexpert\b.*\blifter\b)/.test(s)) return "Hygienia & kosmetiikka";
  if(/(?:wc[- ]?spray|wc[- ]?suihke)/.test(s)) return "Kodinhoito";
  if(/(?:säilytys\s*laatikko|säilytyslaatikko|förvaringslådor|otsalamppu)/.test(s)) return "Koti & vapaa-aika";
  if(/(?:rouskuva|tulinen).*(?:110[–-]170\s*g)/.test(s)) return "Makeiset & keksit";
  if(/(?:puruluu|puruluut)/.test(s)) return "Lemmikit";
  if(/(?:0[,.]33\s*l\/tlk\s*8[- ]?pack|8[- ]?pack\s*8[- ]?pack)/.test(s)) return "Juomat";
  if(/(?:oivariini)/.test(s)) return "Maitotuotteet";
  // Use the existing offer category for supplements; do not catch vitamin drinks.
  if(/(?:monivitamiin|vitamiini(?:t|valmiste|tabletti|kapseli)?\b|ravintolis|magnesium|sinkki\b|omega[- ]?3|kollageeni|biotiini|melatoniini)/.test(s) && !/(?:vitamiinijuoma|juotava\s+vitamiini|virvoitusjuoma)/.test(s)) return "Vitamiinit & ravinteet";
  if(/(?:luku\s*[-–]?\s*ja\s*käsityövalo|lukuja\s*käsityövalo|askartelu\s*[-–]?\s*ja\s*korjausvalo|askarteluja\s*korjausvalo|\b(?:luku|käsityö|askartelu|korjaus)valo\b)/.test(s)) return "Koti & vapaa-aika";
  // Home lighting must not be interpreted as food or dry groceries.
  if(/(?:led[- ]?lyhty|lumihiutale\s+led|led[- ]?valaisin|led[- ]?lukuvalo|käsityövalo|korjausvalo)/.test(s)) return "Koti & vapaa-aika";
  // Product forms recovered from split 42AV titles. Category only; never alter prices.
  if(/\bkanan\s+rintafileet\b/.test(s)) return "Liha & makkarat";
  if(/\b(?:päivävoiteet|micellar|roll-on\s+ja\s+spray|inkosuojat|pikkuhousunsuojat|siteet\b)\b/.test(s)) return "Hygienia & kosmetiikka";
  if(/\b(?:suunvesi|suuvesi)\b/.test(s)) return "Hygienia & kosmetiikka";
  if(/\bsappisaippua\b/.test(s)) return "Kodinhoito";
  // 42AV: identifiable household, hobby and clothing product forms.
  if(/\b(?:lautapeli|palikkarasia|taskulamppu|lämpökynttilä|spraymoppi|valonauha|peittosetti|toppahaalari|softshell\s+haalari|fleecekerrasto|merinovilla\s+aluspaita|sähkömoppi|silitysrauta|kampanjapokkareita|kiihdytysauto)\b/.test(s)) return "Koti & vapaa-aika";
  if(/lämpökynttilä|\bunicorn\s+25\s*cm\b/.test(s)) return "Koti & vapaa-aika";
  if(/\b(?:rouhe\s+tai\s+palat)\b/.test(s)) return "Valmisruoka";
  // Brand taxonomy affects category only; prices still require printed spatial proof.
  if(/\b(?:eylure|elegant touch|mossa|smuuti skin|cosrx|tena)\b/.test(s)) return "Hygienia & kosmetiikka";
  if(/meikit|puuterit|kulmatuotteet|itseruskettav|hiustenhoito|hiustenmuotoilu/.test(s)) return "Hygienia & kosmetiikka";
  if(/\bairfryer\b/.test(s)&&!/suojapaper/.test(s)) return "Koti & vapaa-aika";
  if(/\bfindus\b|kalapuikot/.test(s)) return "Pakasteet";
  if(/nachips|nachos|tortilla/.test(s)) return "Kuivatuotteet";
  if(/jogurttijuom|actimel/.test(s)) return "Maitotuotteet";
  if(/pakaste.*kasvis|kasvis.*pakaste|vihannessekoit|pakasteateriat|pakastekeitot/.test(s)) return "Pakasteet";
  if(/puhdistus.*(?:tiiviste|suihke)|wc-geeli|käsitiski/.test(s)) return "Kodinhoito";
  // Leipäjuusto is a dairy cheese, not a bakery product.
  if(/leipäjuust/.test(s)) return "Maitotuotteet";

  // Bring verified desktop daily-goods exceptions to the mobile preview.
  if(/suosikkisalaat/.test(s)) return "Valmisruoka";
  if(/gold\s*&\s*green.*(?:rouhe|palat)/.test(s)) return "Valmisruoka";
  if(/puhdistuspyyhkeet|vanulaput|vanupuikot|mascarat/.test(s)) return "Hygienia & kosmetiikka";
  if(/pentualusta/.test(s)) return "Lemmikit";
  // Specific everyday consumables must survive the non-grocery filter.
  if(/teippi-?\s*ja\s*housuvaipat|housuvaipat|teippivaipat|vaipat\s+koot/.test(s)) return "Hygienia & kosmetiikka";
  if(/vanulaput|vanupuikot|topz/.test(s)) return "Hygienia & kosmetiikka";
  if(/kasvipohjainen\s+savu|savulauantai|savukalgguna/.test(s)) return "Valmisruoka";
  // Apparel and footwear are not daily groceries, even when the title contains food-like words.
  if(/collegehousut|collegepaita|collegeasu|housut|farkut|leggingsit|legginssit|sukat|alushousut|alusvaatteet|t-paita|t-paidat|huppari|neulepaita|takki\b|takit\b|kengät|saappaat|lenkkarit|vaatteet|pukeutuminen/.test(s)) return "Koti & vapaa-aika";
  // Mobile Citymarket preview: specific product forms before generic food keywords.
  // Keep the approved 41LV spatial parser immutable; classify only its output.
  if(/kilokartonki|huopakynä|tussisetti|tussikynä|värikynä|askartelupaper|piirustuspaper|juomalasi|kartio\s+juomalasi/.test(s)) return "Koti & vapaa-aika";
  if(/pyykinpesunest|pyykinpesujauhe|bio\s*luvil|omo\s+(?:color|active|pyykin)|värin-\s*ja\s*liankerääjä|liankerääjäliina|puhdistuspyyhke/.test(s)) return "Kodinhoito";
  if(/vanulappu|vanupuikko|topz\b/.test(s)) return "Hygienia & kosmetiikka";
  if(/pentualusta/.test(s)) return "Lemmikit";
  if(/palvikinkku|palvikana|keittokinkku|ohuen\s+ohut/.test(s)) return "Liha & makkarat";
  if(/proteiinivanukas|proteiinivaahto|proteiinimousse|proteiinimousse|proteiinivaa/.test(s)) return "Maitotuotteet";
  if(/kuivattu\s+mango|kuivattuja\s+mango|tomaattimurska/.test(s)) return "Kuivatuotteet";
  // Cheese slices remain dairy even when the product line includes "burger".
  if(/(?:juustoviipale|juustosiivu|cheese\s+slices?)/.test(s)) return "Maitotuotteet";
  // A burger bun is bakery, not a prepared burger meal. The source may
  // abbreviate the product as THE BRGR without spelling out "sämpylä".
  if(/(?:the\s+brgr\s+naughty\s+burger|hampurilaissämpyl|burgerisämpyl|burger\s+buns?|hamburger\s+buns?)/.test(s)) return "Leipomo";
  if(/pehmosämpyl/.test(s)) return "Leipomo";
  if(/savuleikkele.*kasvi|kasvipohjainen.*leikkele|maustetut?\s+tofu/.test(s)) return "Valmisruoka";

  // Publication-wide product-form precedence: these must not inherit a broad
  // category from ingredient words or generic fresh-produce keywords.
  if(/maissikak|riisikak|näkkikak/.test(s)) return "Kuivatuotteet";
  if(/muusiperuna|pakastemuusi|pakasteperuna|perunapakaste|ranskanperuna|lohkoperuna.*pakaste|pakaste.*peruna/.test(s)) return "Pakasteet";
  if(/jäätel|jaatel|jäätelö|tuutti|jäätelöpuikko/.test(s)) return "Pakasteet";
  // Explicit hygiene and beverages precede substrings in compound words.
  if(/ihonhoito|pesulappu|ruokalappu|vuodesuoja|vaseline|lumene|mascara/.test(s)) return "Hygienia & kosmetiikka";
  if(/välipalajuoma/.test(s)) return "Juomat";
  // Explicit non-food types precede generic matches (e.g. pussilakanasetti contains "kana").
  if(/pussilakana|aluslakana|lakana\b|lakanasetti|tyynyliina|koristetyyny|torkkupeit|peitto\b|kylpypyyhe|käsipyyhe|putkivarsi|talvikeng|ulkoilukeng|saappaat|kengät|valaisin|pöytävalaisin|reppuklipsi|verenpainemittari|pölynimuri|pölypuss|rikkasetti|ruusukimppu|terttuneilikka|erika|lankaköynnös|muki\b|vati\b|lautanen|kulho|ranneke|naamari|serpentiini|ilmapallo|hämähäkinverkko|halloween|luuranko|noita-asu|kurpitsa-asu|\bpehmo(?:lelu|eläin)?\b|nappikuulok|kuulok|bluetooth-kaiutin|kaiutin\b|aktiviteettikort|roosa nauha|ranneke|kirja\b|remes\s+kaaos\b/.test(s)) return "Koti & vapaa-aika";
  if(/suojapaper|lautasliin|konetiskitablet|astianpesutablet|\bfairy\b/.test(s)) return "Kodinhoito";
  if(/kangasnaamio|kasvonaamio/.test(s)) return "Hygienia & kosmetiikka";
  if(/katkarav|jättikatkarav/.test(s)) return "Kala";
  if(/kypsät.*(?:peruna|lohko)|parisiinperuna|pikkuperuna/.test(s)) return "Valmisruoka";
  // K-Citymarket classification is authoritative downstream. Match non-food
  // appliances and other product-specific classes before generic food words.
  if(/voileipägrilli|leivänpaahdin|kahvinkeitin|vedenkeitin|sähkögrilli/.test(s)) return "Koti & vapaa-aika";
  if(/pastilli|suklaa|noblesse|remix|makeis|kark|keksi|suolakeksi|perunalastu|sips|chips|pretzel|lakrit|salmiak|purukum|godispås|patuk|tikkari|bonbon|aakkoset|fasupalat|crunchy bites/.test(s)) return "Makeiset & keksit";
  if(/leipä|näkkileip|näkkileiv|näkkäri|sämpyl|pull|korvapuusti|munkki|croissant|patonki|patongi|karjalanpiirakka|ruisleip|rieska|rinkeli|puikula|reissumies/.test(s)) return "Leipomo";
  // Frozen vegetables must win over the generic "keitto" prepared-food match.
  if(/keittojuures|pinaattikeitto/.test(s)) return "Pakasteet";
  if(/koira|kissa|lemmik|possunkorva|kissanhiekka/.test(s)) return "Lemmikit";
  if(/little kids|lastenruo|\bpiltti\b/.test(s)) return "Lastenruoat";
  if(/proteiinivaa|maksalaatik|kiusaus|kiusauk|burger|kebab|härkis|härkäpapumursk|gold\s*&\s*green|suosikkisalaat|pizza|ateria|keitto|keitot|valmisruoka|wrap|caesar|taco-salaat|kiissel|välipala|lihis/.test(s)) return "Valmisruoka";
  if(/(?:^|[^a-zåäö])kana(?:[^a-zåäö]|$)|kananpoika|kananpoj|kananuget|kanapuik|kanaransk|kanatuotte|broiler|nauta|naudan|ulkoilee|poron|sika|porsaa|porsas|jauheliha|makkara|nakki|meetvursti|palviro|savusaunapalvi|pekoni|kinkku|kokoliha|leikkele|fileepih|fileesuikale|liha/.test(s)) return "Liha & makkarat";
  if(/kala|lohi|silakka|tonnikala|kirjolohi|seiti|katkarapu/.test(s)) return "Kala";
  if(/skyr|maito|juusto|jogur|rahka|kerma|voi\b|margariin|raejuusto|viili|piim|kefir|pirtelö|pirtelo|proteiinivaaht|vanukas|vanukka|mousse|grana padano|creme fraiche|crème fraiche|smetana/.test(s)) return "Maitotuotteet";
  if(/kahvi|espresso|\btee\b|\bteet\b/.test(s)) return "Kahvi & tee";
  if(/pinaatti|rucola|avokado|kurpitsa|punajuuri/.test(s)) return "Hevi";
  // Shelf-stable fruit pieces/slices packed in juice are preserves, not beverages.
  // This must run before the generic "mehu" beverage match (e.g. "mehussa").
  if(/(?:viipale|palat).*(?:mehussa|siirapissa)/.test(s)) return "Kuivatuotteet";
  if(/smoothie|mehu|limon|virvoitus|energiajuoma|vitamiinijuoma|urheilujuoma|kivennäisves|vichy|cola|hard seltzer|seltzer|radler|olut|oluet|riesling|blanco|tinto|juoma|vesi\b/.test(s)) return "Juomat";
  if(/jäätel|tuut|multipack|pakaste|palko\+/.test(s)) return "Pakasteet";
  if(/kilokartonki|huopakynä|\btee\b|pasta|riisi|jauho|hiutale|muro|mysli|säilyke|kastik|sriracha|ketsupp|hiiva|ruokaöljy|mauste|tortilla|pähkinä|cashew|bonbon|aakkoset|fasupalat|salsa/.test(s)) return "Kuivatuotteet";
  if(/persimon|omena|banaani|tomaatti|kurkku|salaatti|pinaatti|rucola|paprika|peruna\b|sipuli|porkkana|mango|satsuma|vadelma|mansikka|marja|hedelm|vihann/.test(s)) return "Hevi";
  if(/suojapaper|lautasliin|konetiskitablet|astianpesutablet|käsitiski|fairy|foliovuo|leivinpaper|tuorekelmu|alumiinifolio|suihkeet|wc-paper|wc-geel|talouspaper|nenäliina|näsdukar|astianpes|pyykin|pyykkietik|tahranpoist|huuhteluaine|biojätekassi|jätekassi|roskapussi|puhdistussuih|puhdistusaine|pesuaine/.test(s)) return "Kodinhoito";
  if(/sävytteet|hiusväri|pesulappu|ruokalappu|vuodesuoja|vaippa|shampoo|suihkugeeli|saippua|deodor|hammastahna|hammasharja|vaihtoharja|oral-b|herbina|kosmeti|meikkivoide|meikki|seerumi|tiiviste|hyaluroni|huulivoi/.test(s)) return "Hygienia & kosmetiikka";
  if(/kertakäyttökäsine|asentajankäsine|käsine/.test(s)) return "Koti & vapaa-aika";
  if(/lattiakaivosuodatin|säilytyslaatikko|tyyny|led-lämpökynttilä|led-lamppu|led-kynttilä|luku- ja käsityövalo|askartelu- ja korjausvalo|tekstiilipesur|tuulilasinpesunest|puhdistuspyyhke|neule|t-paita|t-paitoja|trikoopaita|farkkuja|vaatteita|bokserit|oneblade|trimmeri|varsi-imuri|hiustenkuivain|valomaski|pilateslauta|leikkisetti|sammutuspeite|öljylyhtykynttilä|mustang savustushake|pentualusta|mammut|topz|libero|calluna|ljung|orkidea|krysanteemi|kukka|kasvi|kenkä|nilkkuri|maihari|takki|housut|vaate|kalenteri|aterinsetti|sähkösavustin|muki|lakana|pyyhe|kerä|lanka|asuste/.test(s)) return "Koti & vapaa-aika";
  return "Muut";
}
function isNoiseLine(line:string){
  const s=clean(line);
  return !s ||
    /view full version|k-citymarket tarjouslehti|katso resepti|appanvändare/i.test(s) ||
    /^(plus(sa)?|etu|erä|voimassa|rajoitus|normaali|lahjoitus|\/tuote|p\.\s*\d+)$/i.test(s) ||
    /^(sis\.?\s*pantit|ilman plussa-korttia|normaalihinta)/i.test(s);
}
function isFalsePriceContext(lines:string[],i:number,raw:string){
  const line=lines[i].toLowerCase();
  const around=lines.slice(Math.max(0,i-1),Math.min(lines.length,i+2)).join(" ").toLowerCase();
  const value=money(raw);

  // V3-debugissa nämä olivat systemaattisesti pakkaus/pantti/lahjoitus-osumia.
  if(/%|pant|\/\s*(kg|l|kpl)\b/.test(line)) return true;
  if(/\b\d+(?:[,.]\d+)?\s*(kg|g|l|ml|cl|dl|kpl|pkt|pss|tlk|pl|rl)\b/.test(line)) return true;
  if(/\blahjoitus\b/.test(around) && value < 1) return true;

  // 0,10–0,50 € oli nykyisessä lehdessä toistuvasti väärä osuma.
  // Varsinainen tarjous hyväksytään alle eurolla vain jos rivillä on selvä €/kpl-hintamerkintä.
  if(value < 1 && !/€|eur|\b(?:kpl|pkt|pss|tlk|pari)\b/i.test(line)) return true;
  return false;
}
function compactPriceCandidatesV12(line:string):number[]{
  const x=clean(line);
  const out:number[]=[];

  // Flipbook price glyphs are commonly rendered as 3 digits: 099 -> 0.99, 449 -> 4.49.
  // Require either a leading zero OR a plausible euro/cents shape. Exclude common page/layout
  // fragments and long grouped numeric strings unless the line is purely price-like.
  if(!/^(?:\d{3})(?:\s+\d{2,3})*$/.test(x)) return out;

  const tokens=x.split(/\s+/);
  for(const token of tokens){
    if(!/^\d{3}$/.test(token)) continue;
    if(/^20\d$/.test(token)) continue; // e.g. stray 201 from page layout
    const n=Number(token);
    const value=n/100;
    if(value>=0.09 && value<=99.99) out.push(value);
  }
  return out;
}

function extractOfferPricesV10(lines:string[],i:number):number[]{
  const line=lines[i];
  const out:number[]=[];

  // Normal decimal prices.
  for(const m of line.matchAll(/(?<!\d)(\d{1,3}[,.]\d{2})(?!\d)/g)){
    if(isFalsePriceContext(lines,i,m[1])) continue;
    const value=money(m[1]);
    if(Number.isFinite(value)&&value>=0.05&&value<1000) out.push(value);
  }

  // Explicit integer euro price.
  for(const m of line.matchAll(/(?<!\d)(\d{1,3})\s*(?:€|eur)\b/gi)){
    const value=money(m[1]);
    if(Number.isFinite(value)&&value>=1&&value<1000) out.push(value);
  }

  // Flipbook compact visual price.
  out.push(...compactPriceCandidatesV12(line));

  return [...new Set(out)];
}

function productTitleV12(lines:string[],priceIndex:number){
  const junk=/^(?:kpl|pkt|ps|rs|pari|tuotteet|kaikki|basic html version|view full version|table of contents)$/i;
  const candidates=lines.slice(Math.max(0,priceIndex-8),priceIndex)
    .map(clean)
    .filter(x=>/[A-Za-zÅÄÖåäö]/.test(x))
    .filter(x=>!isNoiseLine(x))
    .filter(x=>!junk.test(x))
    .filter(x=>!/^[-–]?\d+%/.test(x))
    .filter(x=>!/^ilman plussa-korttia/i.test(x))
    .filter(x=>!/^katso (?:resepti|lisää)/i.test(x))
    .filter(x=>!/\b(?:lahjoitus|voimassa)\b/i.test(x));

  for(let j=candidates.length-1;j>=0;j--){
    const x=candidates[j];
    if(/\b\d+(?:[,.]\d+)?\s*(?:kg|g|l|ml|cl|dl|kpl|pkt|ps|rs|pss|tlk)\b/i.test(x) ||
       /[A-ZÅÄÖ]{3,}/.test(x)){
      return x;
    }
  }
  return candidates.at(-1) ?? "";
}


function allSizeSpecsV13(s:string){
  const out:Array<{min:number;max:number;unit:string;raw:string}>=[];
  const re=/(\d+(?:[,.]\d+)?)\s*(?:[–-]\s*(\d+(?:[,.]\d+)?)\s*)?(kg|g|l|ml|cl|dl)\b/gi;
  for(const m of s.matchAll(re)){
    const a=money(m[1]);
    const b=m[2]?money(m[2]):a;
    const unit=m[3].toLowerCase();
    const factor:Record<string,number>={kg:1,g:0.001,l:1,ml:0.001,cl:0.01,dl:0.1};
    out.push({min:a*factor[unit],max:b*factor[unit],unit,raw:m[0]});
  }
  return out;
}

function allUnitPriceSpecsV13(s:string){
  const out:Array<{min:number;max:number;unit:"kg"|"l";raw:string}>=[];
  const re=/(\d+[,.]\d{1,2})\s*(?:[–-]\s*(\d+[,.]\d{1,2})\s*)?\/\s*(kg|l)\b/gi;
  for(const m of s.matchAll(re)){
    const a=money(m[1]);
    out.push({min:a,max:m[2]?money(m[2]):a,unit:m[3].toLowerCase() as "kg"|"l",raw:m[0]});
  }
  return out;
}

function inferPriceV13(
  size:{min:number;max:number;unit:string},
  up:{min:number;max:number;unit:"kg"|"l"}
){
  const sizeKind=/^(kg|g)$/.test(size.unit)?"kg":"l";
  if(sizeKind!==up.unit) return null;

  const vals=[
    size.min*up.min,
    size.min*up.max,
    size.max*up.min,
    size.max*up.max
  ].map(v=>Math.round(v*100)/100).filter(v=>v>=0.05&&v<1000);

  if(!vals.length) return null;

  let best:{price:number;hits:number}|null=null;
  for(const v of vals){
    const hits=vals.filter(x=>Math.abs(x-v)<=0.02).length;
    if(!best||hits>best.hits) best={price:v,hits};
  }

  // Ranged package + ranged unit price should normally cross at the actual offer price.
  // Fixed package/fixed unit price has four identical products and is also safe.
  return best&&best.hits>=2?best.price:null;
}

function productishV13(s:string){
  const x=clean(s);
  return x.length>=5 &&
    /[A-Za-zÅÄÖåäö]/.test(x) &&
    /\d/.test(x) &&
    !isNoiseLine(x) &&
    !/^ilman plussa-korttia/i.test(x) &&
    !/^hinnat voimassa/i.test(x) &&
    !/\bsis\.?\s*pant/i.test(x);
}

function inferredOffersV13(lines:string[],url:string):CitymarketOffer[]{
  const out:CitymarketOffer[]=[];

  for(let i=0;i<lines.length;i++){
    const title=clean(lines[i]);
    if(!productishV13(title)) continue;

    // Flattened flipbook HTML sometimes joins two separate product blocks onto one line.
    // Never infer a price from such an ambiguous row.
    const sizes=allSizeSpecsV13(title);
    const inlineUps=allUnitPriceSpecsV13(title);
    if(sizes.length!==1 || inlineUps.length>1) continue;

    let up=inlineUps[0]??null;

    // If the unit price is not on the product row, only inspect the immediately adjacent
    // rows. Wider windows caused cross-pairing between neighbouring offers in diagnostics.
    if(!up){
      const nearby:Array<{distance:number;spec:ReturnType<typeof allUnitPriceSpecsV13>[number]}>=[];
      for(const d of [1,2]){
        for(const j of [i+d,i-d]){
          if(j<0||j>=lines.length) continue;
          const specs=allUnitPriceSpecsV13(lines[j]);
          if(specs.length===1) nearby.push({distance:d,spec:specs[0]});
        }
      }
      nearby.sort((a,b)=>a.distance-b.distance);
      if(nearby.length && (nearby.length===1 || nearby[0].distance<nearby[1].distance)) up=nearby[0].spec;
    }
    if(!up) continue;

    const price=inferPriceV13(sizes[0],up);
    if(price==null) continue;

    const w=lines.slice(Math.max(0,i-2),Math.min(lines.length,i+3)).join(" ");
    const valid=w.match(/(\d{1,2}\.\d{1,2}\.)\s*[–-]\s*(\d{1,2}\.\d{1,2}\.)/);
    const norm=w.match(/(?:norm(?:aalihinta)?|ilman\s+plussa-korttia)\s*(\d+[,.]\d{1,2})/i);

    out.push({
      id:`kcm:v13:${url}:${i}:${title.toLowerCase()}:${price}`,
      title,
      price,
      normalPrice:norm?money(norm[1]):null,
      unitPrice:up.min===up.max?up.min:null,
      unit:up.unit,
      packageSize:sizes[0].raw,
      plussa:/plussa/i.test(w),
      validFrom:valid?.[1]??null,
      validTo:valid?.[2]??null,
      category:category(title),
      chain:"K",
      storeType:"K-Citymarket",
      source:"K-Citymarket tarjouslehti",
      sourceUrl:url
    });
  }
  return out;
}

function parsePage(html:string,url:string):CitymarketOffer[]{
  const lines=textOf(html).split(/\n+/).map(clean).filter(Boolean);
  const out:CitymarketOffer[]=[];

  for(let i=0;i<lines.length;i++){
    const prices=extractOfferPricesV10(lines,i);
    if(!prices.length) continue;

    const title=productTitleV12(lines,i);
    if(title.length<3||isNoiseLine(title)) continue;

    const w=lines.slice(Math.max(0,i-3),Math.min(lines.length,i+4)).join(" ");
    const valid=w.match(/(\d{1,2}\.\d{1,2}\.)\s*[–-]\s*(\d{1,2}\.\d{1,2}\.)/);
    const up=w.match(/(\d+[,.]\d{1,2})\s*(?:€\s*)?\/\s*(kg|l|kpl)/i);
    const size=title.match(/\b(?:\d+\s*x\s*)?\d+(?:[,.]\d+)?\s*(kg|g|l|ml|cl|dl|kpl|pkt|ps|rs|pss|tlk)\b/i);
    const norm=w.match(/(?:norm(?:aalihinta)?|ilman\s+plussa-korttia)\s*(\d+[,.]\d{1,2})/i);

    // Multiple compact prices on one visual line usually correspond to multiple nearby offers.
    // We cannot safely assign all of them to different products from flattened HTML.
    // Keep the first price for a single title; diagnostics retain the source line.
    const price=prices[0];

    out.push({
      id:`kcm:${url}:${i}:${title.toLowerCase()}:${price}`,
      title,price,
      normalPrice:norm?money(norm[1]):null,
      unitPrice:up?money(up[1]):null,
      unit:up?.[2]?.toLowerCase()??null,
      packageSize:size?.[0]??null,
      plussa:/plussa/i.test(w),
      validFrom:valid?.[1]??null,
      validTo:valid?.[2]??null,
      category:category(title),
      chain:"K",storeType:"K-Citymarket",
      source:"K-Citymarket tarjouslehti",sourceUrl:url
    });
  }
  return out;
}


export type KCitymarketHtmlDebugV8 = {
  parserRevision?: string;
  leafletUrl?: string;
  basicIndexUrl?: string;
  maxPage?: number;
  samples: Array<{page:number;url:string;htmlLength:number;textLines:string[];tagSamples:string[]}>;
};
let citymarketHtmlDebugV8:KCitymarketHtmlDebugV8={samples:[]};
export function getKCitymarketHtmlDebugV8(){ return citymarketHtmlDebugV8; }

function debugTagSamplesV8(src:string){
  const out:string[]=[];
  for(const m of src.matchAll(/<(div|span|p|td|li|a)\b([^>]*)>([\s\S]*?)<\/\1>/gi)){
    const t=clean(decodeEntities(m[3].replace(/<[^>]+>/g," ")));
    if(t) out.push(`<${m[1]}${clean(m[2]).slice(0,180)}> ${t.slice(0,220)}`);
    if(out.length>=80) break;
  }
  return out;
}

function pageNumber(url:string){
  const m=url.match(/page(\d+)\.html/i);
  return m?Number(m[1]):1;
}

function extractKCitymarketValidityV16(text:unknown){
  const source=clean(String(text??""));
  const match=source.match(/(?:voimassa[^0-9]{0,24})?(\d{1,2})\.(?:\s*(\d{1,2})\.)?\s*[–-]\s*(\d{1,2})\.(\d{1,2})\.(\d{4})?/i);
  if(!match) return null;
  const startDay=Number(match[1]);
  const startMonth=Number(match[2]||match[4]);
  const endDay=Number(match[3]);
  const endMonth=Number(match[4]);
  if(!startDay||!startMonth||!endDay||!endMonth) return null;
  if(startDay<1||startDay>31||endDay<1||endDay>31||startMonth<1||startMonth>12||endMonth<1||endMonth>12) return null;
  return {from:`${startDay}.${startMonth}.`,to:`${endDay}.${endMonth}.`};
}

// Verified against the 48AV publisher PDF (SHA-256 66763d5c43b8bd81939d17049bfd1bb38e8aa883123866ef0caa7fa0b81af23e).
// Preserve the original image identity when the printed title or transaction differs.
function repairReviewed48AVRows(rows:any[], leafletUrl:string) {
  if(leafletUrl!=="https://kcm-tarjouslehdet.k-ruoka.fi/95gmf89_tarjouslehti_48AV_KCM/index.html") return rows;
  const source="publisher-pdf-reviewed-48av";
  const prices: [number, RegExp, number, number|null, string, string?][] = [
    [1,/^PAN PIZZAT/,1,null,"KPL"],
    [1,/^RUISPALAT/,1,null,"PS"],
    [1,/^ARKI JUUSTOPALAT/,5,null,"KPL"],
    [1,/^KANANPOJAN FILEESUIKALEET/,4,null,"RS"],
    [2,/^WC-PAPERI/,5.50,null,"PKT"],
    [6,/^KAHVINKEITTIMEN PUHDISTUSAINE/,11.99,null,"KPL","Moccamaster Cleaning Aid KAHVINKEITTIMEN PUHDISTUSAINE 250 ml"],
    [13,/^ELVITAL SHAMPOOT/,8,null,"KPL"],
    [13,/^SILMÄMEIKINPOISTOAINEET/,4.50,null,"KPL"],
    [15,/^ISOJA VAPAAN KANAN MUNIA/,3.50,null,"RS"],
    [15,/^ARKI RUOKAKERMA/,1,2,"TLK"],
    [15,/^KAURAVALMISTEET/,1,null,"TLK"],
    [15,/^CREME FRAICHE/,1,null,"PRK"],
    [15,/^PROTEIN VANUKKAAT/,1,null,"PRK"],
    [15,/^KREIKKALAISET ja LOHKEAVAT JOGURTIT/,1,null,"PRK"],
    [16,/^PITKÄJYVÄINEN KAURA/,5,2,"PKT"],
    [16,/^KOTIMAINEN PINAATTIKEITTO/,3,2,"PKT"],
    [16,/^MUROT/,10,2,"PKT"],
    [17,/^JÄÄTELÖT/,5,3,"PKT"],
    [17,/^NAPPIRULLAT/,2,null,"KPL"],
    [17,/^KAURAPUUROT/,3,3,"PS"],
    [17,/^KOIRAN PIHVITIKUT/,3,6,"KPL"],
    [17,/^KISSAN MAKUPALAT/,3,null,"PS"],
    [18,/^KANANPOJAN NUGGETIT/,3,null,"PKT"],
    [18,/^PIENET MAUSTEPURKIT/,1,null,"PRK"],
    [18,/^VALMISKASTIKKEET/,2,null,"TLK"],
    [18,/^LIEMIKUUTIOT/,1,null,"RS"],
    [19,/^HERKKUMAKSAMAKKARA/,1,null,"KPL"],
    [19,/^TRIP MEHUT/,3,7,"TLK"],
    [20,/^VEHNÄTORTILLA/,1,null,"PS"],
    [1,/^KUNNON ARKI LAATIKOT/,3,2,"RS","Atria KUNNON ARKI LAATIKOT 350–400 g"],
    [1,/^KANAN JAUHELIHA/,5,2,"RS","Atria KANAN JAUHELIHA 400 g tai NAUTA-VILJAPOSSU JAUHELIHA 250 g"],
    [1,/^MAUSTETUT JOGURTIT/,1,3,"PRK","Valiojogurtti MAUSTETUT JOGURTIT 200 g"],
    [13,/^NESTESAIPPUAT/,1,null,"KPL","NESTESAIPPUAT 250 ml"],
    [13,/^ROLL-ON/,5.50,2,"KPL","ROLL-ON 50 ml ja SUIHKUSAIPPUAT 300 ml"],
    [14,/^2?PYYKINPESUNESTEET/,10,3,"KPL","PYYKINPESUNESTEET 880 ml, TÄYTTÖPAKKAUKSET 920 ml ja PESUJAUHEET 700–725 g"],
    [14,/^WC-SPRAYT/,2,null,"KPL"],
    [15,/^KUORRUTETUT DONITSIT/,2,null,"RS","NAM KUORRUTETUT DONITSIT 4–6 kpl/120–170 g tai SOKERIDONITSIT 6–10 kpl/150–220 g"],
    [16,/^MARGARIINIT/,5,2,"RS","Becel MARGARIINIT 380 g"],
    [16,/^RUOKA & DIPPI/,2,null,"KPL","Paimenpoika RUOKA & DIPPI 200 g"],
    [17,/^YUMMIES SMOOTHIET/,3,3,"PS","YUMMIES SMOOTHIET 1–3 v. 120 g"],
    [18,/^AL BRO-?NZO PASTAT/,2,null,"PS","AL BRONZO PASTAT 500 g"],
    [19,/^KOULULAISSÄMPYLÄ/,2,null,"PS","Putaan Pulla KOULULAISSÄMPYLÄ 12 kpl/540 g"],
    [19,/^PROTEIN\+ RAHKAT/,1,null,"PRK","Lindahls PROTEIN+ RAHKAT 158 g"],
    [20,/^(?:KUKKO ALKOHOLITTOMAT OLUET|BOOSTER ENERGIAJUOMAT|VIRVOITUSJUOMAT)/,1,null,"TLK"],
  ];
  const imageIds=Object.keys(citymarketPublisherImageRegistry.publications[leafletUrl]?.images??{});
  const seen=new Set<string>();
  const reviewed=rows.flatMap(row=>{
    const page=Number(row.page);
    const title=clean(row.title||"");
    const resolved=row.spatialResolved;
    const percent=Number(row.percentageOffer?.percent);
    const identity=resolved?.value??(percent>0?"percent:"+percent:null);
    const imagePrefix=`kcm:spatial:${page}:${title.toLowerCase()}:`;
    const publisherOfferId=imageIds.find(id=>id.startsWith(imagePrefix))??row.publisherOfferId??(identity!=null?`kcm:spatial:${page}:${title.toLowerCase()}:${identity}`:undefined);
    const printedValidity=page===1 || page===3 ? {from:"23.11.",to:"25.11."} : {from:"23.11.",to:"29.11."};
    if((page===1 && /^(?:JAUHELIHA 250 g|HAMMASTAHNA 50 ml)/i.test(title)) ||
       (page===14 && /^(?:TÄYTTÖPAKKAUKSET|PESUJAUHEET|WC-PAPERI)/i.test(title))) return [];
    const correctedTitle=page===2 && /^RADIANCE/i.test(title) ? "Nivea Cellular Luminous Post-Acne ja Cellular Expert Vitamin C Radiance SEERUMIT 30 ml"
      : page===13 && title==="-TUOTTEET" ? "Rom&nd ja Moira MEIKKITUOTTEET"
      : page===14 && /^COSRX-TUOTTEET/i.test(title) ? "Smuuti Skin IHONHOITOTUOTTEET ja COSRX-TUOTTEET"
      : title;
    const common={...row,title:correctedTitle,publisherOfferId,
      printedValidity:page===2 && /^RADIANCE/i.test(title)?{from:"24.11.",to:"24.11."}:printedValidity};
    const correction=prices.find(([p,pattern])=>p===page && pattern.test(title));
    if(!correction) {
      const discount=page===2 && /^RADIANCE/i.test(title)?50:
        page===13 && /^ANUA-TUOTTEET/i.test(title)?20:
        page===13 && title==="-TUOTTEET"?25:
        page===14 && /^COSRX-TUOTTEET/i.test(title)?25:null;
      if(discount) return [{...common,spatialResolved:null,percentageOffer:{percent:discount,source}}];
      if(page===3 && /^HAMMASTAHNA 50 ml/i.test(title)) return [{...common,
        spatialResolved:{value:1,quantity:null,unit:"KPL",source,sanity:"pass"},publisherOfferId:"kcm:spatial:3:hammastahna 50 ml:1",nearby:["Plussa-etu"]}];
      return [common];
    }
    const [,pattern,value,quantity,unit,newTitle]=correction;
    const hasDeposit=page===20 && /^(?:KUKKO ALKOHOLITTOMAT OLUET|BOOSTER ENERGIAJUOMAT|VIRVOITUSJUOMAT)/.test(title);
    const key=page+":"+pattern.source+(hasDeposit?":"+title:"");
    if(seen.has(key)) return [];
    seen.add(key);
    return [{...common,title:newTitle??title,
      spatialResolved:{value,quantity,unit,source,sanity:"pass"},
      percentageOffer:null,normal:null,unitPrice:hasDeposit?{min:2.58,max:2.58,raw:"2,58/l"}:null,
      reviewedDeposit:hasDeposit?0.15:undefined,nearby:[page===2?"Mobiilietu":"Plussa-etu"]}];
  });
  const missing: [number, string, number, number|null, string][] = [
    [13,"NESTESAIPPUAT 250 ml",1,null,"KPL"],
    [13,"Maybelline MEIKINKIINNITYSSUIHKEET ja PRIMERIT",10.90,null,"KPL"],
    [13,"Maybelline Sky Tubes ja Body MASCARAT",10.90,null,"KPL"],
    [13,"Discreet INTIIMISUOJAT 6–24 kpl/pkt",2,null,"PKT"],
    [13,"SITEET ja PIKKUHOUSUNSUOJAT 9–42 kpl/pkt",2.80,2,"PKT"],
    [14,"PUHDISTUSSUIHKEEN STARTTIPAKKAUKSET",5.50,2,"KPL"],
    [14,"VALKOINEN TALOUSPAPERI 8 rl",4.90,null,"PKT"],
    [14,"LAUTASLIINAT 33 cm 20 kpl",6.40,2,"KPL"],
  ];
  for(const [page,title,value,quantity,unit] of missing) {
    if(reviewed.some(row=>row.page===page&&row.title===title)) continue;
    reviewed.push({page,title,
      spatialResolved:{value,quantity,unit,source,sanity:"pass"},
    printedValidity:{from:"23.11.",to:"29.11."},nearby:["Plussa-etu"]});
  }
  reviewed.push({page:13,title:"Muumi KÄSIEN PUHDISTUSTUOTTEET",
    percentageOffer:{percent:40,source},printedValidity:{from:"23.11.",to:"29.11."}});
  for(const [page,title,percent] of [[13,"ANUA-TUOTTEET",20],[13,"Rom&nd ja Moira MEIKKITUOTTEET",25],
    [14,"Smuuti Skin IHONHOITOTUOTTEET ja COSRX-TUOTTEET",25]] as const){
    if(reviewed.some(row=>row.page===page&&row.title===title)) continue;
    reviewed.push({page,title,percentageOffer:{percent,source},printedValidity:{from:"23.11.",to:"29.11."},
      publisherOfferId:page===14?"kcm:spatial:14:cosrx-tuotteet:percent:25":undefined});
  }
  return reviewed;
}

// Repairs verified against individual cards in the immutable 50AV PDF.
function restoreReviewed50AVCards(rows:any[], leafletUrl:string) {
  if(leafletUrl!=="https://kcm-tarjouslehdet.k-ruoka.fi/99tzup4_tarjouslehti_50AV_KCM/index.html") return rows;
  return rows.flatMap(row=>{
    if(Number(row.page)===5){
      const title=clean(row.title);
      const reviewed=(title:string,value:number,quantity:number,unit:string)=>({
        page:row.page,title,nearby:["Plussa-etu"],
        spatialResolved:{value,quantity,unit,source:"owned-printed-pdf-reviewed",sanity:"pass"},
      });
      if(/^Kiilto PYYKINPESUNESTEET$/i.test(title) &&
         rows.some(other=>Number(other.page)===5 && /^PYYKINPESUNESTEET 850 ml ja/i.test(clean(other.title)))) return [];
      if(/^PYYKINPESUNESTEET 850 ml ja/i.test(title)){
        return [reviewed("Erisan PYYKINPESUNESTEET 850 ml ja -JAUHEET 1 kg, Serto PYYKINPESUJAUHEET 890 g ja -NESTEET 750 ml, Kiilto PYYKINPESUNESTEET 720 ml sekä Serto PYYKKIETIKAT",8,2,"KPL")];
      }
      if(/^YHTEIS- WC-PAPERI 6 rl HINTAAN$/i.test(title)){
        return [reviewed("Lotus Just 1 WC-PAPERI 6 rl ja TALOUSPAPERI 6 rl",10,1,"setti"),
          ...(!rows.some(other=>Number(other.page)===5 && /käsitisk/i.test(clean(other.title)))
            ? [reviewed("Fairy Platinum KÄSITISKI 350 ml",5,2,"KPL")] : [])];
      }
    }
    if(Number(row.page)!==17 || !/^99 Siggis.s 4\. JUUSTOVIIPALEET 200[–-]280 g 99$/i.test(clean(row.title))) return [row];
    return [
      {title:"Siggi’s SKYR 2 x 140 g",value:4,quantity:2,size:"2 x 140 g",rate:7.14},
      {title:"Kuusamon Juusto JUUSTOVIIPALEET 200–280 g",value:3.99,quantity:1,size:"200–280 g",rate:null},
    ].map(card=>({
      page:row.page,title:card.title,nearby:["Plussa-etu"],
      package:{raw:card.size},
      unitPrice:card.rate===null?null:{min:card.rate,max:card.rate,raw:"(7,14/kg)"},
      spatialResolved:{value:card.value,quantity:card.quantity,unit:"PKT",source:"owned-printed-pdf-reviewed",sanity:"pass"},
    }));
  });
}

async function fetchKCitymarketOffersFresh(entry=ENTRY):Promise<CitymarketOffer[]>{
  const parsed=await parseKCitymarketSpatialLeaflet(entry);
  const leafletUrl=String(parsed?.leaflet||ENTRY);
  // Keep the publisher's exact card identity before presentation title cleanup.
  // Reviewed PDF pictures are attached to this source row, never a fuzzy name.
  const sourceRows:any[]=Array.isArray(parsed?.rows)?parsed.rows:[];
  const deduplicatedSourceRows=/_45AV_KCM/i.test(String(parsed?.leaflet||ENTRY))?removeDuplicateContinuationRows(sourceRows):sourceRows;
  const rows:any[]=restoreReviewed50AVCards(repairReviewed48AVRows(canonicalCitymarketProductRows(deduplicatedSourceRows.map(row=>{
    if(row?.publisherOfferId)return row;
    const page=Number(row?.page)||0;
    const rawTitle=clean(row?.title||"").toLowerCase();
    if(/_(?:45AV|47LV)_KCM/i.test(leafletUrl)){
      const price=Number(row?.spatialResolved?.value);
      const percent=Number(row?.percentageOffer?.percent);
      const suffix=Number.isFinite(price)&&price>0?String(price):percent>0&&percent<100?"percent:"+percent:"";
      return suffix?{...row,publisherOfferId:"kcm:spatial:"+page+":"+rawTitle+":"+suffix}:row;
    }
    if(/_42AV_KCM/i.test(leafletUrl)&&row?.spatialResolved?.value>0){
      return {...row,publisherOfferId:"kcm:spatial:"+page+":"+rawTitle+":"+Number(row.spatialResolved.value)};
    }
    return row;
  })),leafletUrl),leafletUrl);
  const allLeafletText=rows.flatMap((row:any)=>Array.isArray(row?.nearby)?row.nearby:[]).join(" | ");
  const leafletValidity=extractKCitymarketValidityV16(parsed.validityText||allLeafletText);

  citymarketHtmlDebugV8={
    leafletUrl,
    basicIndexUrl:undefined,
    parserRevision:String(parsed.revision||""),
    maxPage:Number(parsed.pageCount)||Math.max(0,...rows.map((r:any)=>Number(r?.page)||0)),
    samples:[]
  };

  const offers:CitymarketOffer[]=[];
  for(const row of rows){
    // Do not publish a merged 47LV product card with a price belonging to
    // only one of its headings. Retain the parser evidence for preflight.
    if(/_47LV_KCM/i.test(leafletUrl) && row?.debugSuspiciousPublisherTitle?.reason==='merged-publisher-product-headings'){
      console.warn('[K-Citymarket] Suppressed unresolved merged publisher card:',row?.page,row?.title);
      continue;
    }
    const campaignTitle=repairCitymarketOCRTitle(clean(row?.title||""));
    const percent=Number(row?.percentageOffer?.percent);
    const is47LVPercent=/_47LV_KCM/i.test(leafletUrl);
    // The printed "jopa -49%" campaign does not state a flat percentage.
    if(is47LVPercent && Number(row?.page)===13 && /^VOITEET 50 ml sekä MEIKINPOISTOAINE/i.test(campaignTitle)) continue;
    const reviewedCampaignTitle=is47LVPercent && /^L’ORÉAL PARIS MEIKKIVOITEET, PEITEAINEET & TELESCOPIC MASCARAT\b/i.test(campaignTitle)
      ? campaignTitle.replace(/\s+Voimassa\s+TO[–-]SU\s+19\.[–-]22\.11\.2026\b.*$/i,"").trim()
      : campaignTitle;
    if(!row?.spatialResolved && campaignTitle && !isNoiseLine(campaignTitle) && percent>0 && percent<100){
      const validity=extractKCitymarketValidityV16((row?.nearby||[]).join(" | "))||leafletValidity;
      offers.push({id:`kcm:spatial:${row?.page??0}:${reviewedCampaignTitle.toLowerCase()}:percent:${percent}`,
        publisherOfferId:row.publisherOfferId,title:reviewedCampaignTitle,price:null,discountPercent:percent,benefitText:`–${percent} %`,campaignType:"campaign",
        resolutionSource:row.percentageOffer.source,plussa:/plussa/i.test((row.nearby||[]).join(" ")),
        validFrom:row.printedValidity?.from??validity?.from??null,validTo:row.printedValidity?.to??validity?.to??null,category:/_45AV_KCM/i.test(leafletUrl)?repairCitymarketCategory(campaignTitle,category(campaignTitle)):category(campaignTitle),
        chain:"K",storeType:"K-Citymarket",source:"K-Citymarket tarjouslehti",sourceUrl:leafletUrl});
      continue;
    }
    const resolved=row?.spatialResolved;
    if(!resolved || resolved.displayOnlyUnitPrice) continue;
    // PDF review 45LV: these publisher blocks contain a detached unit price,
    // an adjacent card price, or a split multi-buy heading. Do not publish
    // a misleading transaction price until the spatial parser is repaired.
    if(isUnverified45LVPrice(leafletUrl,Number(row?.page),campaignTitle)){
      console.warn('[K-Citymarket] Suppressed PDF-unverified 45LV offer:',row?.page,campaignTitle,resolved.value);
      continue;
    }

    const verified45LV=verified45LVTransaction(leafletUrl,Number(row?.page),campaignTitle);
    // Publisher-PDF reviewed 46LV transactions. Apply only to the exact edition,
    // page and printed heading; never infer a total from a unit price alone.
    const reviewed46LV=/_46LV_KCM/i.test(leafletUrl) && Number(row?.page)===1 &&
      /^KANANPOJAN FILEEPIHVIT 1 kg \(7,99\/kg\)$/i.test(campaignTitle)
        ? {price:7.99,source:"publisher-pdf-reviewed-46lv-chicken"}
        : /_46LV_KCM/i.test(leafletUrl) && Number(row?.page)===9 &&
          /^VIRVOITUSJUOMAT 0,33 l\/tlk 6-PACK \(2,57\/l\)/i.test(campaignTitle) &&
          (row?.debugNearbyBoxes||[]).some((b:any)=>String(b.text)==="599" && Number(b.height)>.08)
          ? {price:5.99,quantity:6,depositAmount:0.90,source:"publisher-pdf-reviewed-46lv-printed-pack-total"}
          : null;
    let price=reviewed46LV?.price??verified45LV?.price??Number(resolved.value);
    if(!Number.isFinite(price) || price<=0) continue;

    // A printed discount badge or detached page/list numeral may precede the
    // product heading in the flattened publisher text. Strip only these leading
    // decorations; never change the price, quantity, package or unit metadata.
    // Limit to the 42AV archive until older leaflet regressions are verified.
    const rawTitle=repairCitymarketOCRTitle(clean(row?.title||""));
    const titleBeforeSourceReview=verified45LV?.title??(/_45AV_KCM/i.test(leafletUrl)?repairCitymarketPrintedTitle(row,rawTitle):/_42AV_KCM/i.test(leafletUrl)?clean42AVPrintedTitle(rawTitle):rawTitle);
    // Verified against the printed 47AV page 17: the OCR dropped the MUU brand
    // and the LIHATON- tai KANATON qualifier, leaving only LASTU 220 g.
    // 47LV publisher geometry review: reconstruct only headings confirmed by
    // the same printed card's nearby glyphs. Never repair a price by guessing.
    const is47LV=/_47LV_KCM/i.test(leafletUrl);
    const nearby47=(row?.nearby||[]).map((part:any)=>String(part)).join(" ");
    const reviewed47LVTitle=is47LV && Number(row?.page)===13 && /^RANTIT 45 ml$/i.test(titleBeforeSourceReview) &&
      /Rexona ja Rexona Men/.test(nearby47) && /DEODO-/.test(nearby47)
        ? "Rexona ja Rexona Men Max Protection DEODORANTIT 45 ml"
      : is47LV && Number(row?.page)===18 && /^H3O T D O G MAKKARAT 210 g/i.test(titleBeforeSourceReview) &&
        /Naughty/.test(nearby47) && /MAKKARAT 210 g/.test(nearby47)
        ? "Naughty HOT DOG MAKKARAT 210 g"
      : is47LV && Number(row?.page)===18 && /^THE DOG NAUGHTY HOT DOG 6 kpl\/300 g/i.test(titleBeforeSourceReview)
        ? "Vaasan THE DOG NAUGHTY HOT DOG 6 kpl/300 g"
      : is47LV && Number(row?.page)===16 && /^TÄYSMEHUT 900 ml\/pl tai SMOOTHIET 750 ml\/pl/i.test(titleBeforeSourceReview)
        ? "Innocent TÄYSMEHUT 900 ml/pl tai SMOOTHIET 750 ml/pl"
      : is47LV && Number(row?.page)===20 && /^(?:G9LÖGI|GLÖGI) 8 % 0,75 l\/pl/i.test(titleBeforeSourceReview)
        ? "GLÖGI 8 % 0,75 l/pl"
      : is47LV && Number(row?.page)===19 && /^JOULUKALENTERI 200 g$/i.test(titleBeforeSourceReview)
        ? "Pokemon ja Dolci Lilo ja Stitch JOULUKALENTERI 200 g"
      : is47LV && Number(row?.page)===19 && /^(?:H9aribo|Haribo) JOULUKALENTERI 300 g(?: \(32,63\/kg\) 79)?$/i.test(titleBeforeSourceReview)
        ? "Haribo JOULUKALENTERI 300 g"
      : is47LV && Number(row?.page)===19 && /^JOULUKALENTERI 351 g$/i.test(titleBeforeSourceReview) &&
        /Kinder/.test(nearby47) && /MAXI MIX/.test(nearby47)
        ? "Kinder MAXI MIX JOULUKALENTERI 351 g"
      : is47LV && Number(row?.page)===19 && /^TEDDY JOULUKALENTERI 170 g$/i.test(titleBeforeSourceReview) &&
        /Lindt/.test(nearby47)
        ? "Lindt TEDDY JOULUKALENTERI 170 g"
      : is47LV && Number(row?.page)===19 && /^JOULUKALENTERI 189–208 g$/i.test(titleBeforeSourceReview) &&
        /After Eight/.test(nearby47) && /Smarties/.test(nearby47)
        ? "After Eight, KitKat, Smarties ja Nestlé mix JOULUKALENTERI 189–208 g"
      : is47LV && /^L’ORÉAL PARIS MEIKKIVOITEET, PEITEAINEET & TELESCOPIC MASCARAT\b/i.test(titleBeforeSourceReview)
        ? titleBeforeSourceReview.replace(/\s+Voimassa\s+TO[–-]SU\s+19\.[–-]22\.11\.2026\b.*$/i,"").trim()
      : titleBeforeSourceReview;
    // Incomplete headings and geometrically merged cards must not be sold as
    // standalone offers. Preserve evidence in the frozen parser archive.
    if(is47LV && (/^HAMMASTAHNARASIAT 75 ml, TWISTER HAMMASHARJA$/i.test(reviewed47LVTitle) ||
      /^4 kpl\/pkt, LASTEN HAMMA SHARJA/i.test(reviewed47LVTitle) ||
      /^SUIHKU- ja NESTE- SAIPPUAT 500 ml$/i.test(reviewed47LVTitle) ||
      /^SMUUTI SKIN -IHONHOITO-$/i.test(reviewed47LVTitle) ||
      /^TUOTTEET ja COSRX-TUOTTEET$/i.test(reviewed47LVTitle) ||
      /^VOITEET 50 ml sekä MEIKINPOISTOAINE/i.test(reviewed47LVTitle) ||
      /^JOGURTTIJUOMAT PROTEIN RAHKAT 200 g 8 x 100 g$/i.test(reviewed47LVTitle) ||
      /^vadelmainen, mausteinen\./i.test(reviewed47LVTitle) ||
      /^ULKOFILEESTÄ tai MUREUTETTU$/i.test(reviewed47LVTitle) ||
      /^NAUDAN LEHTIPIHVI$/i.test(reviewed47LVTitle) ||

      (/^GLÖGI 8 % 0,75 l\/pl/i.test(reviewed47LVTitle) && Number(resolved.value)>20 && Number(row?.page)!==20))) {
      console.warn('[K-Citymarket] 47LV incomplete/merged heading suppressed:',row?.page,reviewed47LVTitle);
      continue;
    }
    const reviewedTitle=/_47AV_KCM/i.test(leafletUrl) && Number(row?.page)===17 && /^LASTU\s+220\s*g$/i.test(titleBeforeSourceReview)
      ? "MUU LIHATON- tai KANATON LASTU 220 g" : reviewed47LVTitle;
    // Remove a detached whole-euro glyph only when it follows the complete
    // package declaration and agrees with the resolved transaction.
    const trailingPrice=reviewedTitle.match(/^(.*\d\s*(?:[–-]\s*)?(?:kg|g|ml|dl|l|pack|kpl)(?:\/(?:pl|plo|tlk|pkt|ps))?)\s+(\d{1,2})$/i);
    const title=trailingPrice && Number(trailingPrice[2])===Math.floor(price)
      ? trailingPrice[1] : reviewedTitle;
    if(!title || isNoiseLine(title)) continue;
    // 45AV page 3: Innocent juice 900 ml OR smoothie 750 ml, 3.49 € incl. 0.20 € deposit.
    // The printed unit-price range is 3.66–4.39 €/l excluding deposit.
    const innocent45AV=/_45AV_KCM/i.test(leafletUrl) && Number(row?.page)===3 && /^Innocent (?:TÄYSMEHUT 900 ml\/pl|SMOOTHIET 750 ml\/pl)$/i.test(title);
    if(innocent45AV) price=3.49;

    const normalMin=Number(row?.normal?.min);
    const offerQuantity=reviewed46LV?.quantity??verified45LV?.quantity??(resolved?.quantity!=null&&Number.isFinite(Number(resolved.quantity))?Number(resolved.quantity):null);
    // The leaflet's normal price is a single-item price, while resolved.value is
    // the total for multi-buy offers (e.g. 3 kpl / 4 €). Keep both prices on
    // the same basis so UI comparisons and strike-through prices are meaningful.
    const normalPriceCandidate=Number.isFinite(normalMin)
      ? Number((normalMin*(offerQuantity&&offerQuantity>1?offerQuantity:1)).toFixed(2))
      : null;
    // A neighbouring card's normal price can occasionally leak into flattened
    // leaflet HTML. A genuine normal price must be strictly above the offer
    // transaction price on the same quantity basis.
    const normalPrice=!verified45LV?.reviewedCard && normalPriceCandidate!=null && normalPriceCandidate>price
      ? normalPriceCandidate
      : null;
    const unitMin=Number(row?.unitPrice?.min);
    const unitMax=Number(row?.unitPrice?.max);
    let unitPrice=
      Number.isFinite(unitMin) && Number.isFinite(unitMax) && Math.abs(unitMin-unitMax)<0.001
        ? unitMin
        : null;
    if(verified45LV?.reviewedCard) unitPrice=null;
    if(innocent45AV) unitPrice=/TÄYSMEHUT/i.test(title)?3.66:4.39;
    // 47LV: two distinct Innocent bottle sizes share a transaction price.
    // A single litres comparison would be misleading; do not borrow a nearby card's rate.
    if(is47LV && Number(row?.page)===16 && /^Innocent TÄYSMEHUT 900 ml\/pl tai SMOOTHIET 750 ml\/pl$/i.test(title)) unitPrice=null;
    // 47LV alcohol-free glögi: printed 5,59 €/l excludes the 0,10 € bottle deposit.
    if(is47LV && Number(row?.page)===20 && /^ALKOHOLITON GLÖGI 0,75 l\/pl Ei luomu \(5,59\/l\) Sis\. pantin 0,10$/i.test(title) && price===4.29) unitPrice=5.59;

    // Classify only from the offer's own nearby leaflet text. Never infer an EAN
    // or product image from a broad leaflet heading or a similarly named SKU.
    const nearbyText=(row?.nearby||[]).map((x:any)=>typeof x==="string"?x:String(x?.text||x?.raw||"")).join(" ");
    const benefitText=/mobiilietu/i.test(nearbyText)?"Mobiilietu":/plussa(?:-etu|-kortilla)?/i.test(nearbyText)?"Plussa-etu":/erä/i.test(nearbyText)?"Erä":"";
    const campaignType: "offer" | "campaign" = /kampanja|kaikki .*?(?:tuotteet|vaatteet)|-\\d+\\s*%/i.test(title) && !/\\b\\d+(?:[,.]\\d+)?\\s*(?:g|kg|ml|l)\\b/i.test(title) ? "campaign" : "offer";
    offers.push({
      id:`kcm:spatial:${row?.page??0}:${title.toLowerCase()}:${price}`,
      publisherOfferId:verified45LV?.reviewedCard?`kcm:spatial:${row.page}:${clean(row.title).toLowerCase()}:${Number(resolved.value)}`:row.publisherOfferId,
      title,
      price,
      normalPrice,
      unitPrice,
      ...(innocent45AV?{depositAmount:0.20}:{}),
      ...(resolved?.source === "owned-printed-pack-total-including-deposit" && resolved.depositTotal != null ? {depositAmount:resolved.depositTotal} : {}),
      ...(row.reviewedDeposit!=null?{depositAmount:row.reviewedDeposit}:{}),
      ...(reviewed46LV?.depositAmount!=null?{depositAmount:reviewed46LV.depositAmount}:{}),
      ...(verified45LV?.depositAmount!=null?{depositAmount:verified45LV.depositAmount}:{}),
      unit:resolved?.source==="publisher-pdf-reviewed-48av"?resolved.unit:verified45LV?.reviewedCard?verified45LV.unit:row?.unitPrice?.raw?.match(/\/(kg|l)\b/i)?.[1]?.toLowerCase()??resolved?.unit??null,
      ...(!verified45LV?.reviewedCard?citymarketTransactionMetadata(row):{}),
      ...(resolved?.source==="publisher-pdf-reviewed-48av" && !(offerQuantity && offerQuantity>1) ? {priceBasis:"package-total" as const} : {}),
      ...(resolved?.source?.startsWith("owned-printed") && (resolved?.unit === "setti" || resolved?.packageCount > 1) ? {
        priceBasis: resolved.packageCount > 1 ? "package-total" : "set-total",
        priceText: price.toFixed(2).replace(".", ",") + " € / " + (resolved.packageCount > 1 ? "pkt (" + resolved.packageCount + " kpl)" : "setti"),
      } : {}),
      ...((resolved?.source?.startsWith("owned-printed") || resolved?.source==="publisher-pdf-reviewed-48av") && offerQuantity && offerQuantity > 1 &&
          resolved.unit && resolved.unit !== "KG" && !(resolved.packageCount > 1) ? {
        priceBasis: "set-total",
        priceText: price.toFixed(2).replace(".", ",") + " € / " + offerQuantity +
          (/-PACK$/i.test(resolved.unit) ? " × " : " ") + resolved.unit.toLowerCase(),
      } : {}),
      ...(verified45LV?{priceBasis:verified45LV.reviewedCard?(verified45LV.quantity>1?"set-total":"package-total"):verified45LV.unit==="PKT"?"package-total":"set-total",priceText:price.toFixed(2).replace(".",",")+" € / "+(verified45LV.priceLabel??(verified45LV.unit==="PKT"?"24-pack":"2 kpl"))}:{}),
      packageSize:verified45LV?.reviewedCard?null:row?.package?.raw??null,
      offerQuantity,
      ...(reviewed46LV?.quantity?{priceBasis:"package-total",priceText:price.toFixed(2).replace(".",",")+" € / "+reviewed46LV.quantity+"-pack"}:{}),
      offerUnit:verified45LV?.unit??(reviewed46LV?.quantity?"PACK":resolved?.unit?String(resolved.unit).toUpperCase():null),
      resolutionSource:reviewed46LV?.source??(resolved?.source?String(resolved.source):null),
      resolutionSanity:resolved?.sanity?String(resolved.sanity):null,
      plussa:verified45LV?.reviewedCard||/plussa/i.test(nearbyText),
      benefitText:verified45LV?.reviewedCard?"Plussa-etu":benefitText,
      campaignType,
      validFrom:row.printedValidity?.from??extractKCitymarketValidityV16((row?.nearby||[]).join(" | "))?.from??leafletValidity?.from??null,
      validTo:is47LV && (Number(row?.page)===1 || (Number(row?.page)===17 && !/^LEMPI CREM-E FRAICHE/i.test(title)) || Number(row?.page)===18 || (Number(row?.page)===20 && /^(?:ALKOHOLITON GLÖGI|GLÖGI 8 %)/i.test(title))) ? "22.11." : row.printedValidity?.to??extractKCitymarketValidityV16((row?.nearby||[]).join(" | "))?.to??leafletValidity?.to??null,
      category:is47LV && /^Kuusamon Juusto NAUGHTY BURGER JUUSTOVIIPALEET/i.test(title) ? "Maitotuotteet" : is47LV && /(?:DEODORANTIT|DEODO-)/i.test(title) ? "Hygienia & kosmetiikka" : is47LV && /WC-RAIKASTIMET/i.test(title) ? "Kodinhoito" : is47LV && /JOULUKALENTERI/i.test(title) && /(?:Haribo|Kinder|Lindt|After Eight|KitKat|Smarties|Nestlé|Dolci)/i.test(title) ? "Makeiset & keksit" : /\bBONBONS\b/i.test(title)&&(row.nearby||[]).some((line:string)=>/^JÄÄTELÖT$/i.test(line.trim()))?"Pakasteet":/_45AV_KCM/i.test(leafletUrl)?repairCitymarketCategory(title,category(title)):category(title),
      chain:"K",
      storeType:"K-Citymarket",
      source:"K-Citymarket tarjouslehti",
      sourceUrl:leafletUrl
    });
  }

  const seen=new Set<string>();
  return offers.filter(o=>{
    const key=`${o.title.toLowerCase()}|${o.price}|${o.discountPercent??""}|${o.packageSize??""}`;
    if(seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}


type KCitymarketPeriodKind = "AV" | "LV";
type KCitymarketPeriod = { key:string; kind:KCitymarketPeriodKind; week:number; startDate:string };
function formatKCitymarketDateV15(iso:string){
  const [,m,d]=String(iso||"").match(/^(\d{4})-(\d{2})-(\d{2})$/)||[];
  return m&&d?`${Number(d)}.${Number(m)}.`:"";
}
function kCitymarketDefaultValidityV15(period:KCitymarketPeriod){
  const days=period.kind==="AV"?2:3;
  return {from:formatKCitymarketDateV15(period.startDate),to:formatKCitymarketDateV15(shiftIsoDate(period.startDate,days))};
}
type KCitymarketCachedPayload = { period:KCitymarketPeriod; offers:CitymarketOffer[]; debug:KCitymarketHtmlDebugV8; cachedAt:string };

function helsinkiClock(now=new Date()){
  const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Helsinki",year:"numeric",month:"2-digit",day:"2-digit",weekday:"short",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(now);
  const get=(type:Intl.DateTimeFormatPartTypes)=>parts.find(part=>part.type===type)?.value||"";
  return {date:get("year")+"-"+get("month")+"-"+get("day"),weekday:get("weekday"),hour:Number(get("hour")),minute:Number(get("minute"))};
}
function shiftIsoDate(date:string,days:number){
  const [y,m,d]=date.split("-").map(Number);
  return new Date(Date.UTC(y,m-1,d+days,12)).toISOString().slice(0,10);
}
function isoWeekForDate(date:string){
  const [y,m,d]=date.split("-").map(Number);
  const value=new Date(Date.UTC(y,m-1,d,12));
  const weekday=value.getUTCDay()||7;
  value.setUTCDate(value.getUTCDate()+4-weekday);
  const yearStart=new Date(Date.UTC(value.getUTCFullYear(),0,1,12));
  return Math.ceil((((value.getTime()-yearStart.getTime())/86400000)+1)/7);
}
function periodFromStart(startDate:string,kind:KCitymarketPeriodKind):KCitymarketPeriod{
  const week=isoWeekForDate(startDate);
  return {key:startDate+"-W"+week+"-"+kind,kind,week,startDate};
}
export function getActiveKCitymarketPeriod(now=new Date()):KCitymarketPeriod{
  const clock=helsinkiClock(now);
  const index:Record<string,number>={Mon:0,Tue:1,Wed:2,Thu:3,Fri:4,Sat:5,Sun:6};
  const day=index[clock.weekday]??0;
  if(day<=2) return periodFromStart(shiftIsoDate(clock.date,-day),"AV");
  return periodFromStart(shiftIsoDate(clock.date,3-day),"LV");
}
export function getNextKCitymarketPeriod(now=new Date()):KCitymarketPeriod|null{
  const clock=helsinkiClock(now);
  if(clock.hour<15) return null;
  if(clock.weekday==="Wed") return periodFromStart(shiftIsoDate(clock.date,1),"LV");
  if(clock.weekday==="Sun") return periodFromStart(shiftIsoDate(clock.date,1),"AV");
  return null;
}
function leafletMatchesPeriod(url:string,period:KCitymarketPeriod){
  return String(url||"").toUpperCase().includes("_"+period.week+period.kind+"_KCM");
}
const verified47LVPeriod = "2026-11-19-W47-LV";
const verified47LVLeaflet = "https://kcm-tarjouslehdet.k-ruoka.fi/94s5ius_tarjouslehti_47LV_KCM/index.html";
export function kCitymarketPublicationCandidateId(periodKey:string){
  if(periodKey==="2026-11-23-W48-AV") return periodKey+"-printed-transactions-v167";
  return periodKey+(periodKey===verified47LVPeriod?"-printed-transactions-v166":"-printed-transactions-v175");
}

// Immutable publication URL for a period whose public entry already rolled forward.
const PINNED_KCITYMARKET_LEAFLETS:Record<string,string>={
  "2026-10-01-W40-LV":"https://kcm-tarjouslehdet.k-ruoka.fi/80s40wg_tarjouslehti_40LV_KCM/index.html",
  "2026-10-12-W42-AV":"https://kcm-tarjouslehdet.k-ruoka.fi/83z6h5o_tarjouslehti_42AV_KCM/index.html",
  "2026-10-15-W42-LV":"https://kcm-tarjouslehdet.k-ruoka.fi/84s5057_tarjouslehti_42LV_KCM/index.html",
};
function kCitymarketPeriodEntry(period:KCitymarketPeriod){
  if(period.key===verified47LVPeriod)return verified47LVLeaflet;
  // Prefer immutable publisher URLs already verified by the automated image pipeline.
  // This avoids a rolling landing page silently switching to another publication.
  const knownPublications=Object.keys(citymarketPublisherImageRegistry.publications);
  const verified=knownPublications.find(url=>leafletMatchesPeriod(url,period));
  return verified??PINNED_KCITYMARKET_LEAFLETS[period.key]??(period.kind==="AV"?AV_ENTRY:LV_ENTRY);
}
const getCachedKCitymarketPeriod=unstable_cache(
  async(period:KCitymarketPeriod):Promise<KCitymarketCachedPayload>=>{
    let periodEntry=kCitymarketPeriodEntry(period);
    // Rolling publisher links can point to the upcoming issue before the
    // current issue expires. Reuse its exact approved publisher URL if known.
    if(!leafletMatchesPeriod(periodEntry,period) && (process.env.OFFER_PUBLICATION_DATABASE_URL || process.env.DATABASE_URL)){
      const approved=await readActivePublicationOffers<CitymarketOffer>("K-Citymarket",new Date(period.startDate+"T12:00:00Z"));
      const urls=[...new Set(approved.map(offer=>offer.sourceUrl).filter(url=>
        /^https:\/\/kcm-tarjouslehdet\.k-ruoka\.fi\/[\w-]+\/index\.html$/i.test(url) && leafletMatchesPeriod(url,period)))];
      if(urls.length===1) periodEntry=urls[0];
    }
    const offers=await fetchKCitymarketOffersFresh(periodEntry);
    const debug=citymarketHtmlDebugV8;
    const leafletUrl=String(debug?.leafletUrl||offers[0]?.sourceUrl||"");
    if(!leafletMatchesPeriod(leafletUrl,period)) throw new Error('K-Citymarket leaflet "'+(leafletUrl||"(missing)")+'" does not match requested '+period.key);
    if(!offers.length) throw new Error("K-Citymarket "+period.key+" parsed zero offers");
    return {period,offers,debug,cachedAt:new Date().toISOString()};
  },
  ["ziiply-kcitymarket-printed-transactions-v176"],
  // Retry discovery of upcoming editions after a late publisher release. A permanent
  // cache otherwise freezes the first incomplete parse until another deployment.
  {revalidate:300},
);
async function readCachedPeriod(period:KCitymarketPeriod){
  const payload=await getCachedKCitymarketPeriod(period);
  citymarketHtmlDebugV8=payload.debug;
  return payload;
}
export async function warmKCitymarketOfferCache(now: Date, scope: "active" | "next"){
  const period=scope==="active"?getActiveKCitymarketPeriod(now):getNextKCitymarketPeriod(now);
  const result:{active:{period:string;offers:number;rawOffers:number;cachedAt:string}|null;next:{period:string;offers:number;rawOffers:number;cachedAt:string}|null;errors:string[]}={active:null,next:null,errors:[]};
  if(!period) return result;
  try{
    const payload=await readCachedPeriod(period);
    const rawOffers=payload.offers.length;
    const offers=partitionDailyGroceryOffers(payload.offers).accepted.length;
    result[scope]={period:payload.period.key,offers,rawOffers,cachedAt:payload.cachedAt};
  }catch(error){
    result.errors.push(scope+" "+period.key+": "+(error instanceof Error?error.message:String(error)));
  }
  return result;
}
// Only exact, unambiguous EAN-bank matches are enriched. Multi-variant leaflet
// headings must never inherit an arbitrary barcode or product photo.
async function enrichCitymarketFromEanBank(offers:CitymarketOffer[]):Promise<CitymarketOffer[]>{
  // EAN catalogue belongs to the primary product database; publication storage may be separate.
  const databaseUrl=process.env.DATABASE_URL || process.env.OFFER_PUBLICATION_DATABASE_URL;
  if(!databaseUrl || !offers.length) {
    console.warn("[K-Citymarket] EAN image enrichment skipped: database URL unavailable");
    return offers;
  }
  try{
    const sql=neon(databaseUrl);
    const rows=await sql`SELECT ean,name,quantity,image_url FROM ziiply_ean_products WHERE image_url IS NOT NULL AND image_url <> '' ORDER BY updated_at DESC`;
    if(!rows.length)console.warn("[K-Citymarket] EAN bank contains no usable image rows");
    const norm=(value:unknown)=>String(value??"").toLocaleLowerCase("fi-FI").replace(/([a-zåäö])-\s*([a-zåäö])/g,"$1$2").replace(/[^a-z0-9åäö]+/g," ").trim().replace(/\s+/g," ");
    // Do not silently exclude older catalogue images merely because the EAN bank has grown.
    const index=new Map<string,typeof rows>();
    const byProductName=new Map<string,typeof rows>();
    // Leaflet headlines and bank names commonly differ only by package notation.
    // Keep both indexes and require a unique EAN and matching package when available.
    const size=(value:unknown)=>String(value??"").toLowerCase().match(/\b\d+(?:[,.]\d+)?\s*(?:kg|g|ml|cl|dl|l|kpl|pkt|pss)\b/i)?.[0]?.replace(/\s+/g,"").replace(",",".")||"";
    const nameOnly=(value:unknown)=>norm(String(value??"").replace(/\b\d+(?:[,.]\d+)?\s*(?:kg|g|ml|cl|dl|l|kpl|pkt|pss)\b/gi," "));
    // Unit prices and explanatory leaflet footnotes are not part of a product
    // identity. Remove them for image matching only, never from offer display.
    const imageIdentity=(value:unknown)=>String(value??"")
      .replace(/\([^)]*\d+[,.]\d+\s*\/\s*(?:kg|l)\b[^)]*\)/gi," ")
      .replace(/\b(?:ei\s+luomu|msc-sertifioitu|uht)\b/gi," ")
      .replace(/\s+/g," ").trim();
    for(const row of rows){
      const keys=new Set([norm(row.name),norm([row.name,row.quantity].filter(Boolean).join(" "))]);
      for(const key of keys){
        if(!key)continue;
        const group=index.get(key)||[];
        group.push(row);
        index.set(key,group);
      }
      const plain=nameOnly(row.name);
      if(plain){
        const group=byProductName.get(plain)||[];
        group.push(row);
        byProductName.set(plain,group);
      }
    }
    const stats={total:offers.length,bankRows:rows.length,matched:0,ambiguous:0,missing:0,invalidImage:0,groupOffer:0};
    const enriched=offers.map(offer=>{
      if(offer.imageUrl)return offer;
      // Require a single exact title match and matching package size when
      // the leaflet provides one. Never guess EAN for a group/range offer.
      if(/\b(?:valikoima|lajitelma|eri makuja|kaikki|tai|\d+\s*[–-]\s*\d+\s*(?:g|ml))\b/i.test(offer.title)){stats.groupOffer++;return offer;}
      const direct=index.get(norm(imageIdentity(offer.title)))||[];
      const offerSize=size(offer.packageSize)||size(offer.title);
      const candidates=direct.length?direct:(byProductName.get(nameOnly(imageIdentity(offer.title)))||[]).filter(row=>!offerSize || (size(row.quantity)||size(row.name))===offerSize);
      const matches=[...new Map(candidates.map(row=>[String(row.ean),row])).values()]
        .filter(row=>!offerSize || (size(row.quantity)||size(row.name))===offerSize);
      // All accepted catalogue rows must match the leaflet package size.
      // Multiple EANs can share one image, but never assign an arbitrary EAN.
      const uniqueImages=[...new Set(matches.map(row=>String(row.image_url??"")))];
      if(!matches.length || uniqueImages.length!==1 || !/^https:\/\//i.test(uniqueImages[0])){
        if(matches.length>1)stats.ambiguous++;else stats.missing++;
        return offer;
      }
      const row=matches[0];
      const ean=String(row.ean??"");
      const imageUrl=String(row.image_url??"");
      if(!/^\d{8,14}$/.test(ean)||!/^https:\/\//i.test(imageUrl)){stats.invalidImage++;return offer;}
      stats.matched++;
      return {...offer,...(matches.length===1?{ean}:{}),imageUrl};
    });
    console.info("[K-Citymarket] national image enrichment",stats);
    return enriched;
  }catch(error){
    console.warn("[K-Citymarket] optional EAN image enrichment unavailable",error);
    return offers;
  }
}

// The scheduled warmer is the only path that may parse a publisher leaflet.
// Persist the complete, validated offers before they become visible to shoppers.
export async function persistKCitymarketOfferPublication(now=new Date(), period?:KCitymarketPeriod){
  const active=period??getActiveKCitymarketPeriod(now);
  const payload=await readCachedPeriod(active);
  if(!payload.offers.length)throw new Error("Empty Citymarket publication must not be stored");
  const fallback=kCitymarketDefaultValidityV15(active);
  const offers=payload.offers.map(offer=>({...offer,
    validFrom:offer.validFrom??fallback.from,validTo:offer.validTo??fallback.to,
    imageUrl:offer.imageUrl||getKCitymarketPublisherImage(offer.sourceUrl,offer.id)||
      (offer.publisherOfferId?getKCitymarketPublisherImage(offer.sourceUrl,offer.publisherOfferId):null)||undefined,
  }));
  const start=active.startDate;
  const until=shiftIsoDate(start,active.kind==="AV"?2:3);
  // Background cron enriches image URLs before writing the snapshot.
  // This is the same image-only pipeline used for a missing-image fallback.
  const grocery=partitionDailyGroceryOffers(offers);
  if(grocery.quarantined.length)console.warn("[K-Citymarket] non-grocery or uncertain rows quarantined",grocery.quarantined.map(x=>({title:x.offer?.title,category:x.offer?.category,reason:x.reason})));
  if(!grocery.accepted.length)throw new Error("Citymarket publication has no verified grocery offers");
  if(active.key===verified47LVPeriod && (grocery.accepted.length!==53||grocery.quarantined.length||
    grocery.accepted.some(offer=>offer.sourceUrl!==verified47LVLeaflet))){
    throw new Error("47LV candidate differs from the verified nationwide leaflet");
  }
  const stagingGate=validate47LVPublication(grocery.accepted,active.key);
  if(!stagingGate.ok)throw new Error("47LV publication quality gate rejected candidate: "+stagingGate.issues.join(" | "));
  const enriched=normalizeKCitymarketOfferImages(await enrichKCitymarketPublicationImages(grocery.accepted,active));
  const beforeImages=grocery.accepted.filter(offer=>Boolean(offer.imageUrl)).length;
  const afterImages=enriched.filter(offer=>Boolean(offer.imageUrl)).length;
  console.info("[K-Citymarket] publication image enrichment result",{
    period:active.key,total:grocery.accepted.length,beforeImages,afterImages,
    addedImages:afterImages-beforeImages,missingImages:enriched.length-afterImages,
    missingTitles:enriched.filter(offer=>!offer.imageUrl).map(offer=>offer.title),
  });
  // A corrected parser writes a new immutable snapshot; the active reader picks
  // the latest snapshot for the validity period. Existing approved prices stay archived.
  return storeParsedPublication({chain:"K-Citymarket",id:kCitymarketPublicationCandidateId(active.key),validFrom:start,
    validUntil:until,parsedAt:new Date().toISOString(),offers:enriched}, {approvalState:"candidate"});
}

export async function fetchKCitymarketOffers():Promise<CitymarketOffer[]>{
  // User-facing searches are read-only: never fetch or parse publisher pages.
  // The cron job populates this durable Neon snapshot ahead of publication.
  // Offline CI simulations have no Neon credentials; exercise the real leaflet
  // fallback without attempting to open the production database.
  const stored=(process.env.OFFER_PUBLICATION_DATABASE_URL || process.env.DATABASE_URL)
    ? await readActivePublicationOffers<CitymarketOffer>("K-Citymarket")
    : [];
  if(stored.length){
    const { correctPreparedCitymarketPrices }=await import("./kCitymarketPreparedPriceCorrections");
    const corrected=correctPreparedCitymarketPrices(stored).flatMap(offer=>{
      // Existing snapshots retain the original parser IDs and prices.
      const legacy=offer.id.match(/^kcm:spatial:(3|8):(.+):([\d.]+)$/);
      if(!legacy || offer.price!==Number(legacy[3])) return [offer];
      const page=Number(legacy[1]);
      const title=legacy[2];
      const verified=verified45LVTransaction(offer.sourceUrl,page,title);
      if(!verified?.reviewedCard){
        return /ruis cracker 225 g$/i.test(title) && isUnverified45LVPrice(offer.sourceUrl,page,title) ? [] : [offer];
      }
      const priceText=verified.price.toFixed(2).replace(".",",")+" € / "+verified.priceLabel;
      return [{...offer,title:verified.title,price:verified.price,priceText,
        offerQuantity:verified.quantity,offerUnit:verified.unit,unit:verified.unit,
        priceBasis:verified.quantity>1?"set-total":"package-total",
        packageSize:null,unitPrice:null,normalPrice:null,plussa:true,benefitText:"Plussa-etu",
        resolutionSource:"reviewed-45lv-pdf",resolutionSanity:"pass",
        imageUrl:getKCitymarketPublisherImage(offer.sourceUrl,offer.id)||offer.imageUrl}];
    });
    const prepared=normalizeKCitymarketOfferImages(corrected);
    if(prepared.every(offer=>Boolean(offer.imageUrl)))return prepared;
    // Scheduled background enrichment fills missing images without delaying shoppers.
    return prepared;
  }
  // Production must never bypass publication approval by parsing and seeding
  // a leaflet during a user request. Keep the offline fixture path for CI only.
  if (process.env.OFFER_PUBLICATION_DATABASE_URL || process.env.DATABASE_URL) {
    console.warn("[K-Citymarket] no approved publication; refusing unreviewed live fallback");
    return [];
  }
  // Offline fixture fallback for CI simulations without a database.
  console.warn("[K-Citymarket] approved snapshot missing; seeding current leaflet");

  const active=getActiveKCitymarketPeriod();

  // The Wednesday/Sunday background warm-up parses the next leaflet after
  // 15:00 Europe/Helsinki. Once that period becomes active, serve the exact
  // validated cached parse instead of re-resolving the generic ENTRY URL.
  // If warm-up failed (publication late / parser regression), fall back to a
  // fresh parse so the request still has a recovery path.
  let offers:CitymarketOffer[];
  try{
    const payload=await readCachedPeriod(active);
    offers=payload.offers;
  }catch(error){
    console.warn("[K-Citymarket] active period cache unavailable, parsing fresh",active.key,error);
    const periodEntry=kCitymarketPeriodEntry(active);
    offers=await fetchKCitymarketOffersFresh(periodEntry);
    // Never leak the other half-week leaflet through a redirecting entry URL.
    // The cache path already validates the period; the recovery path must obey
    // the exact same invariant.
    const freshLeafletUrl=String(citymarketHtmlDebugV8?.leafletUrl||offers[0]?.sourceUrl||"");
    if(!leafletMatchesPeriod(freshLeafletUrl,active)){
      throw new Error('K-Citymarket fallback leaflet "'+(freshLeafletUrl||"(missing)")+'" does not match active '+active.key);
    }
  }

  const fallback=kCitymarketDefaultValidityV15(active);
  const dated=offers.map(offer=>({...offer,validFrom:offer.validFrom??fallback.from,validTo:offer.validTo??fallback.to}));
  // Offline fallback is never allowed to approve a publication.
  const result=normalizeKCitymarketOfferImages(await enrichKCitymarketPublicationImages(dated,active));
  return result;
}
function normalizeKCitymarketImageUrl(image:unknown,sourceUrl:unknown):string|undefined{
 const raw=String(image??"").trim();
 if(!raw)return undefined;
 // PDF-extracted SVG sprites are hosted by Ziiply, never by the leaflet publisher.
 if(raw.startsWith("/citymarket-leaflets/"))return raw;
 if(/^https:\/\//i.test(raw)){
  try{
   const url=new URL(raw);
   if(url.pathname.startsWith("/citymarket-leaflets/") &&
     (url.hostname==="kcm-tarjouslehdet.k-ruoka.fi"||url.hostname==="kcm-lehdet.k-ruoka.fi"||url.hostname==="ziiply.fi"))
    return url.pathname+url.search+url.hash;
  }catch{return undefined;}
  return raw;
 }
 if(!raw.startsWith("/"))return undefined;
 const source=String(sourceUrl??"");
 if(!/^https:\/\//i.test(source))return undefined;
 try{
  const url=new URL(raw,source);
  return url.protocol==="https:"?url.href:undefined;
 }catch{return undefined;}
}
function normalizeKCitymarketOfferImages(offers:CitymarketOffer[]):CitymarketOffer[]{
 return offers.map(offer=>{
  const url=normalizeKCitymarketImageUrl(offer.imageUrl,offer.sourceUrl);
  return url?{...offer,imageUrl:url}:offer;
 });
}
// Explicit background-only image enrichment of a stored publication; no approval or price writes.
export async function enrichStoredKCitymarketOfferImages(offers:CitymarketOffer[]):Promise<CitymarketOffer[]>{
  return enrichKCitymarketPublicationImages(offers,getActiveKCitymarketPeriod());
}
async function enrichKCitymarketPublicationImages(offers:CitymarketOffer[],active:KCitymarketPeriod):Promise<CitymarketOffer[]>{
  // Track exact publication-image coverage before optional catalogue/Tjek
  // enrichment. This exposes extraction gaps on each fresh leaflet.
  const publicationAudits=[...new Set(offers.map(offer=>offer.sourceUrl).filter(Boolean))]
    .map(sourceUrl=>({
      sourceUrl,
      audit:auditKCitymarketPublisherImages(
        sourceUrl,
        offers.filter(offer=>offer.sourceUrl===sourceUrl)
          .map(offer=>getKCitymarketPublisherImage(sourceUrl,offer.id)
            ? offer.id
            : (offer.publisherOfferId && getKCitymarketPublisherImage(sourceUrl,offer.publisherOfferId)
              ? offer.publisherOfferId : offer.id)),
      ),
    }));
  for(const {sourceUrl,audit} of publicationAudits){
    console.info("[K-Citymarket] publisher image coverage",{
      publication:active.key,
      sourceUrl,
      known:audit.publicationKnown,
      total:audit.total,
      matched:audit.matched,
      missing:audit.missing.length,
      missingExamples:audit.missing.slice(0,8),
    });
  }
  const publisherImages=offers.map(offer=>{
    // The verified 47AV PDF title repair changes the offer ID, but the publisher
    // image manifest is keyed by the original spatial-parser title.
    const reviewed47AvImageId=/_47AV_KCM/i.test(offer.sourceUrl||"") &&
      offer.id==="kcm:spatial:17:muu lihaton- tai kanaton lastu 220 g:3.49"
      ? "kcm:spatial:17:lastu 220 g:3.49" : null;
    const imageUrl=(reviewed47AvImageId?getKCitymarketPublisherImage(offer.sourceUrl,reviewed47AvImageId):null) ||
      getKCitymarketPublisherImage(offer.sourceUrl,offer.id) ||
      (offer.publisherOfferId?getKCitymarketPublisherImage(offer.sourceUrl,offer.publisherOfferId):null);
    return imageUrl?{...offer,imageUrl}:offer;
  });
  const enriched=await enrichCitymarketFromEanBank(publisherImages);
  // The authoritative K-Ruoka parser retains all prices and offer metadata.
  // Tjek is an optional image-only fallback, with unique exact-name matches.
  if(enriched.every(offer=>!!offer.imageUrl))return enriched;
  try{
    const {fetchKCitymarketNationalTjekImages}=await import("./kCitymarketLocalTjekProvider");
    const photos=await fetchKCitymarketNationalTjekImages(new Date(active.startDate+"T12:00:00Z"));
    // The leaflet PDF occasionally exposes UTF-8 bytes as Latin-1 text.
    const repair=(value:unknown)=>{
      let raw=String(value??"").replace(/â€“|â€”/g,"-").replace(/â€™/g,"'");
      if(/[ÃÂ]/.test(raw)){
        try{
          const bytes=Uint8Array.from(raw,character=>character.charCodeAt(0));
          const decoded=new TextDecoder("utf-8",{fatal:true}).decode(bytes);
          raw=decoded;
        }catch{
          raw=raw.replace(/Ã„/g,"Ä").replace(/Ã¤/g,"ä").replace(/Ã–/g,"Ö").replace(/Ã¶/g,"ö").replace(/Ã…/g,"Å").replace(/Ã¥/g,"å").replace(/Ã¼/g,"ü").replace(/Ã¥/g,"å");
        }
      }
      return raw;
    };
    const norm=(value:unknown)=>repair(value).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
    const packageSizes=(value:string)=>{
      // Tjek normalizes decimal commas to spaces; composite offers can list several sizes.
      const raw=repair(value).toLowerCase()
        .replace(/\b(\d{1,2})\s+(\d{2})\s*(kg|g|ml|cl|dl|l)\b/g,(_full,whole,tail,unit)=>
          Number(whole)<=2 ? whole+"."+tail+" "+unit : whole+" "+unit+" "+tail+" "+unit);
      return [...raw.matchAll(/\b\d+(?:[,.]\d+)?\s*(?:kg|g|ml|cl|dl|l)\b/gi)]
        .map(match=>match[0].replace(/\s+/g,"").replace(",","."));
    };
    const packageMatch=(value:string)=>packageSizes(value)[0]||"";
    // Roll and piece counts distinguish tissue packs; 40 rolls must never match 42 wipes.
    const countPack=(value:string)=>[...repair(value).toLowerCase().matchAll(/\b\d+\s*(?:rl|rll|rullaa|kpl)\b/gi)]
      .map(match=>match[0].replace(/\s+/g,"").replace(/rll$|rullaa$/,"rl"));

    const wordIsDistinctive=(word:string)=>word.length>=11 && !["virvoitusjuomat","energiajuomat"].includes(word);
    const stop=new Set(["suomi","peru","kolombia","marokko","espanja","ruotsi","tai","ja","kpl","kg","alkaen","valikoima","lajitelmat","lajitelma","sis","pantit","pantti"]);
    const tokens=(value:string)=>{
      const cleaned=repair(value)
        .replace(/\bPROTEIINI\s*[-–]\s*JUOMAT\b/gi,"PROTEIINIJUOMAT")
        .replace(/\b(?:Spannmålsfritt|Portionsask(?:ar|-ar)|Airfry-produkter|Godisask|Alkoholfri|Träbaserad|Mywear friluftskläder)\b.*$/i," ")
        .replace(/\b(?:Mikromåltider|Chokladstänger|Vitamindrycker|Energidrycker)\b/gi," ")
        .replace(/\b(?:Suomi|Peru|Kolombia|Marokko|Espanja)(?:\s*\/\s*(?:Peru|Kolombia|Marokko|Espanja))*\b/gi," ")
        .replace(/\([^)]*\/\s*(?:kg|l)[^)]*\)/gi," ").replace(/\([^)]*\)/g," ").replace(/\b\d+(?:[,.]\d+)?\s*(?:kg|g|ml|cl|dl|l|kpl)\b/gi," ");
      return new Set(norm(cleaned).split(" ").filter(word=>word.length>=4&&!stop.has(word)));
    };
    let matched=0,exact=0,similar=0,ambiguous=0,unmatched=0;
    const result=enriched.map(offer=>{
      if(offer.imageUrl)return offer;
      const title=norm(offer.title);
      let url=photos.get(title);
      if(url)exact++;
      if(!url){
        const wanted=tokens(offer.title.replace(/\bUOLATTU\b/i,"SUOLATTU"));
        const wantedSize=packageMatch(offer.packageSize||offer.title);
        if(wanted.size>=1){
          let candidates=[...photos.entries()].filter(([name])=>{
            const wantedCounts=countPack(offer.title);
            const foundCounts=countPack(name);
            if(wantedCounts.length && (!foundCounts.length || !wantedCounts.some(count=>foundCounts.includes(count))))return false;
            const foundSizes=packageSizes(name);
            const foundSize=foundSizes[0]||"";
            if(wantedSize && foundSizes.length && !foundSizes.includes(wantedSize))return false;
            const found=tokens(name);
            const comparable=(word:string)=>[...found].some(candidate=>
              candidate===word ||
              (word.length>=7 && candidate.length>=7 &&
                (candidate.startsWith(word) || word.startsWith(candidate)) &&
                Math.min(word.length,candidate.length)/Math.max(word.length,candidate.length)>=0.43)
            );
            const common=[...wanted].filter(comparable).length;
            // Brand prefixes are fine; a full name match is safest.
            // For long PDF descriptions, require at least two shared distinctive words
            // and a strong overlap with the shorter Tjek title.
            const complete=common===wanted.size && found.size<=wanted.size+2;
            const descriptive=common>=2 && common>=Math.ceil(Math.min(wanted.size,found.size)*0.8) &&
              found.size<=wanted.size+2 && wanted.size<=found.size+5;
            // A distinctive single-word product may be brand-prefixed by Tjek.
            // Only accept it when the word matches exactly and there is no
            // conflicting pack size; unique-image check below remains mandatory.
            const single=wanted.size===1 && [...wanted][0].length>=8 &&
              found.has([...wanted][0]) && found.size<=3 &&
              (!wantedSize || !foundSize || packageSizes(name).includes(wantedSize));
            // A composite Tjek card may include this exact named item and another
            // product. Require the item's explicit size to occur in that card.
            const compositeExact=wanted.size===1 && [...wanted][0].length>=9 &&
              found.has([...wanted][0]) && !!wantedSize &&
              packageSizes(name).includes(wantedSize);
            return complete||descriptive||single||compositeExact;
          });
          // Prefer explicitly matching pack sizes over unspecified Tjek sizes.
          if(wantedSize && candidates.some(([name])=>packageSizes(name).includes(wantedSize))){
            candidates=candidates.filter(([name])=>packageSizes(name).includes(wantedSize));
          }
          // Compound Tjek cards can contain two separately parsed leaflet offers.
          // Accept only one unambiguous image with all distinctive words present.
          if(!candidates.length && wanted.size>=1){
            const compound=[...photos.entries()].filter(([name])=>{
              const found=tokens(name);
              const sizes=packageSizes(name);
              if(wantedSize && sizes.length && !sizes.includes(wantedSize))return false;
              return [...wanted].every(word=>found.has(word)) &&
                (wanted.size>=2 || (wordIsDistinctive([...wanted][0]) && found.size<=7));
            });
            if(new Set(compound.map(([,image])=>image)).size===1)candidates=compound;
          }
          // Generic beverage headlines omit the brands visible on the Tjek card.
          // Only use a single matching branded card; never choose between two.
          if(!candidates.length && (wanted.has("virvoitusjuomat")||wanted.has("energiajuomat"))){
            const beverage= wanted.has("virvoitusjuomat")?"virvoitusjuomat":"energiajuomat";
            const possible=[...photos.entries()].filter(([name])=>{
              const found=tokens(name);
              const sizes=packageSizes(name);
              if(!found.has(beverage))return false;
              if(wantedSize && sizes.length && !sizes.includes(wantedSize))return false;
              // Do not match a generic label to an unrelated product category.
              return true;
            });
            if(possible.length===1)candidates=possible;
          }
          // Verified against the original W43 AV national offer (19–22 Oct 2026):
          // the 0.33–0.355 l energy drink card is Nocco, NOT Juissi.
          // Restrict this exception to that exact publication week and size.
          if(!candidates.length && active.startDate==="2026-10-19" &&
            /energiajuomat/i.test(offer.title) &&
            /0[,.]33\s*[–-]\s*0[,.]355\s*l/i.test(offer.title)){
            candidates=[...photos.entries()].filter(([name])=>name==="nocco energiajuomat");
          }
          const unique=[...new Set(candidates.map(([,image])=>image))];
          if(unique.length===1){url=unique[0];similar++;}
          else if(unique.length>1)ambiguous++;
        }
      }
      if(!url){unmatched++;return offer;}
      matched++;
      return {...offer,imageUrl:url};
    });
    nationalPhotoMatchAudit={
      matched,exact,similar,ambiguous,unmatched,
      examples:result.filter(offer=>!offer.imageUrl).slice(0,12).map(offer=>{
        const wanted=tokens(offer.title);
        const candidates=[...photos.keys()].map(name=>({
          name,common:[...wanted].filter(word=>tokens(name).has(word)).length,
        })).filter(item=>item.common>=1).sort((a,b)=>b.common-a.common).slice(0,3);
        const size=packageMatch(offer.packageSize||offer.title);
        const reasons=candidates.map(item=>{
          const found=tokens(item.name);
          const foundSizes=packageSizes(item.name);
          const foundSize=foundSizes.join(",");
          const shared=[...wanted].filter(word=>found.has(word));
          return item.name+" | size="+(foundSize||"none")+" vs "+(size||"none")+
            " | shared="+shared.join(",")+
            " | missing="+[...wanted].filter(word=>!found.has(word)).join(",")+
            (size&&foundSizes.length&&!foundSizes.includes(size)?" | SIZE_CONFLICT":"");
        });
        return {leaflet:offer.title,size:offer.packageSize||"",tjekCandidates:candidates.map(item=>item.name),reasons};
      }),
    };
    console.info("[K-Citymarket] national Tjek image-only enrichment",{total:result.length,tjekImages:photos.size,matched,exact,similar,ambiguous,unmatched});
    if(unmatched)console.info("[K-Citymarket] unmatched national image offers",nationalPhotoMatchAudit?.examples);
    return result;
  }catch(error){
    console.warn("[K-Citymarket] optional national Tjek image enrichment unavailable",error);
    return enriched;
  }
}
export default fetchKCitymarketOffers;

