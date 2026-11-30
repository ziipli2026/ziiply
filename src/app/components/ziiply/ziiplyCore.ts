"use client";

import { trackBetaAction } from "../../../lib/ziiplyBetaAnalytics";
import { productMoneyEuros, type PriceAmountUnit } from "./productMoney";
import { comparisonTypeCompatible, comparisonProductType } from "./comparisonBrand";
import type React from "react";
import posthog from "posthog-js";
import { correctSearchQuery } from "./search/searchIntentAI";
import { desktopSearchDecision } from "./search/desktopNormalRelevance";

export function readSearchProducts(data: unknown): unknown[] {
  if (Array.isArray(data)) return data;
  const response = data as { products?: unknown; items?: unknown } | null | undefined;
  if (Array.isArray(response?.products)) return response.products;
  if (Array.isArray(response?.items)) return response.items;
  return [];
}

export type Offer = {
  id: number;
  discountPercent?: number | null;
  batchQuantity?: number | null;
  batchTotalPrice?: number | null;
  expiresAt?: string | null;
  item: {
    id: number;
    name: string;
    ean?: string;
    brandName?: string | null;
    pictureUrl?: string;
    category?: string;
  };
  storeItem?: {
    price?: number | null;
    comparisonPrice?: number | null;
    comparisonPriceUnit?: string | null;
  };
};

export type ZiiplyOffer = {
  id: string;
  chain: "S" | "K";
  storeName: string;
  offer: Offer;
};

export type Product = {
  storeName?: string;
  ziiplyRegularPrice?: number;
  ziiplyDiscountPercent?: number;
  priceAmountUnit?: PriceAmountUnit;
  comparisonPriceAmountUnit?: PriceAmountUnit;
  id: number;
  name: string;
  ean?: string;
  brandName?: string;
  pictureUrl?: string;
  category?: string;
  storeItems?: { price: number }[];
  price?: number;
  comparisonPrice?: number;
  comparisonPriceUnit?: string;
};

export type KProduct = {
  priceAmountUnit?: PriceAmountUnit;
  comparisonPriceAmountUnit?: PriceAmountUnit;
  id: string;
  name: string;
  ean?: string;
  brandName?: string;
  pictureUrl?: string;
  price: number;
};

export type EanSearchResult = {
  key: string;
  chain: "S" | "K";
  storeName: string;
  product: Product;
  eanMatch: boolean;
};

export type CartItem = {
  validityText?: string;
  discountText?: string;
  validFrom?: string;
  validUntil?: string;
  ziiplyOfferBundleQuantity?: number;
  priceAmountUnit?: "eur";
  ziiplyEstimatedWeightKg?: number;
  ziiplyRegularPrice?: number;
  ziiplyDiscountPercent?: number;
  ziiplyPriceFetchedAt?: number;
  ziiplyPriceStoreName?: string;
  ziiplyPriceRefreshPending?: boolean;
  id: string;
  name: string;
  price?: number;
  image?: string;
  chain?: "S" | "K" | "Lidl" | "Tokmanni";
  storeName?: string;
  quantity: number;
  source: "manual" | "offer" | "search";
  product?: Product;
  ean?: string;
};

export type Area = {
  label: string;
  aliases: string[];

  // v228: alue ei enää kanna kovakoodattuja kauppoja.
  // Kaupat haetaan dynaamisesti käsin annetun alueen tai GPS:stä päätellyn alueen perusteella.
  sStoreId?: string | number;
  sStoreName?: string;
  kStoreId?: string | number;
  kStoreName?: string;
  sLocalStoreId?: string | number;
  sLocalStoreName?: string;
  kLocalStoreId?: string | number;
  kLocalStoreName?: string;
};

export type StoreSearchItem = {
  id: string | number;
  name: string;
  chain?: string;
  type?: "S" | "K" | string;
  city?: string;
  postalCode?: string;
  address?: string;
  // V219: Ruoanhinta's external store id; for Finnish Prisma this is the S-kaupat storeId.
  externalId?: string | number;
  distanceKm?: number;
  distanceMeters?: number;
  distance?: number | string;
  distance_km?: number;
  distance_m?: number;
  latitude?: number | string;
  longitude?: number | string;
  lat?: number | string;
  lon?: number | string;
  lng?: number | string;
};

export type Match = {
  product: Product;
  price: number;
  quantity: number;
  matchType: "ean" | "name" | "manual";
  fallbackStoreName?: string;
  // Store provenance: the match is valid only for the store it was fetched from.
  storeId?: string | number;
  storeName?: string;
  cartItemId?: string;
};

export type ChainResult = {
  key: "s" | "k" | "lidl" | "tokmanni";
  chain: string;
  storeName: string;
  detail: string;
  totalPrice: number;
  foundItems: number;
  missingItems: number;
  offerCount: number;
  icon: string;
  matches: Match[];
  comingSoon?: boolean;
};

export type SingleProductCompareResult = {
  key: "s" | "k";
  chain: string;
  storeName: string;
  productName: string;
  price: number;
  ean?: string;
  image?: string;
  comparisonPrice?: string | null;
};

export type StoreMode = "hyper" | "local";
export type QualityMode = "cheapest" | "same_quality" | "own_brands" | "keep_brands";
export type StoreCompareScope = "none" | "between_chains" | "within_chain";

export type OptimizationSnapshot = {
  cart: CartItem[];
  sMatches: Record<string, Match>;
  kMatches: Record<string, Match>;
  alternativeResults: Record<string, Product[]>;
  expandedAlternatives: Record<string, boolean>;
  chainKey: ChainResult["key"];
  chainName: string;
  savedAt: number;
};


export type PriceSnapshot = {
  price: number;
  name: string;
  storeName?: string;
  chain?: string;
  updatedAt: number;
};

export type SavedShoppingList = {
  id: string;
  name: string;
  items: CartItem[];
  createdAt: number;
  updatedAt: number;
};

export type SearchDebugEntry = {
  term: string;
  query: string;
  storeName: string;
  rawCount: number;
  pricedCount: number;
  badFilterCount: number;
  safeCount: number;
  finalCount: number;
  rejectedByPrice: number;
  rejectedByBadFilter: number;
  fallbackStoreName?: string;
};

export type SearchIntentCategory =
  | "milk"
  | "coffee"
  | "cola"
  | "soft_drink"
  | "ketchup"
  | "cheese"
  | "yogurt"
  | "meat"
  | "egg"
  | "chicken"
  | "bread"
  | "pasta"
  | "rice"
  | "fruit_veg"
  | "frozen"
  | "snacks"
  | "buttermilk"
  | "cooking_oil"
  | "mustard"
  | "mayonnaise"
  | "tomato_crush"
  | "tomato_paste"
  | "salad_dressing"
  | "oatmeal"
  | "porridge"
  | "muesli"
  | "breakfast_cereal"
  | "flour"
  | "sugar"
  | "salt"
  | "cookies"
  | "candy"
  | "chocolate"
  | "jam"
  | "honey"
  | "canned_fish"
  | "canned_vegetables"
  | "toilet_paper"
  | "paper_towels"
  | "laundry_detergent"
  | "dishwashing"
  | "soap"
  | "shampoo"
  | "cream"
  | "quark"
  | "cottage_cheese"
  | "cream_cheese"
  | "butter"
  | "margarine"
  | "tea"
  | "juice"
  | "sausage"
  | "cold_cuts"
  | "toothpaste"
  | "deodorant"
  | "generic";

export type SearchIntent = {
  category: SearchIntentCategory;
  label: string;
  variants: string[];
  requiredAny?: string[];
  preferredAny?: string[];
  bannedAny?: string[];
  preferredSizes?: { unitGroup: "weight" | "volume"; min: number; max: number; boost: number }[];
  preferredBrands?: string[];
  ownBrandFriendly?: boolean;
};

export const MAX_ITEMS = 8;
export const ALTERNATIVES_AUTO_CLOSE_MS = 12000;
export const PRICE_HISTORY_STORAGE_KEY = "ziiply-price-history-v1";
export const RECENT_CART_ITEMS_STORAGE_KEY = "ziiply-recent-cart-items-v1";
export const SAVED_SHOPPING_LISTS_STORAGE_KEY = "ziiply-saved-shopping-lists-v1";
export const MAX_RECENT_CART_ITEMS = 10;
export const MAX_SAVED_SHOPPING_LISTS = 8;
export const HTML5_QRCODE_SCRIPT_URL = "https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js";
export const EAN_SCANNER_REGION_ID = "ziiply-ean-scanner-region";
export const SAME_EAN_RESCAN_LOCK_MS = 9000;
export const APP_VERSION = "V320MOBTXT-9-EMPTY3";
export const SHOW_SEARCH_DEBUG_PANEL = false;

export function trackZiiplyEvent(eventName: string, properties: Record<string, unknown> = {}) {
  try {
    if (typeof window === "undefined") return;

    if (window.location.hostname === "beta.ziiply.fi") {
      trackBetaAction(eventName);
      return;
    }

    posthog.capture(eventName, {
      appVersion: APP_VERSION,
      ...properties,
    });
  } catch {
    // Analytics must never break the app.
  }
}

// Scanner UX:
// Käytetään lähes neliötä, jotta sekä pysty- että vaakaviivakoodit mahtuvat kehykseen.
// Tämä auttaa erityisesti maitopurkkien ja kaarevien pakkausten viivakoodeissa.

// v228:
// AREAS on nyt vain alue-/aliaslista. Kauppoja ei enää oteta kovakoodatusta listasta,
// vaan ne haetaan dynaamisesti käsin annetun alueen tai GPS:stä päätellyn alueen perusteella.
export const AREAS: Area[] = [
  { label: "Hyvinkää", aliases: ["hyvinkää", "hyvinkaa", "05800"] },
  { label: "Helsinki", aliases: ["helsinki", "pasila", "tripla", "ruoholahti"] },
  { label: "Espoo", aliases: ["espoo", "sello", "leppävaara", "leppavaara"] },
  { label: "Vantaa", aliases: ["vantaa", "tikkurila", "jumbo"] },
  { label: "Tampere", aliases: ["tampere", "kaleva"] },
  { label: "Turku", aliases: ["turku", "itäharju", "itaharju", "länsikeskus", "lansikeskus"] },
  { label: "Oulu", aliases: ["oulu", "limingantulli", "raksila"] },
  { label: "Jyväskylä", aliases: ["jyväskylä", "jyvaskyla", "seppälä", "seppala", "keljo"] },
  { label: "Kuopio", aliases: ["kuopio", "päiväranta", "paivaranta"] },
  { label: "Lahti", aliases: ["lahti", "holma", "paavola"] },
  { label: "Pori", aliases: ["pori", "mikkola", "puuvilla"] },
];

// =========================
// SEARCH ENGINE CORE
// =========================
// Tämä osio sisältää:
// - hakusanojen normalisoinnin
// - EAN-logiikan
// - tuoteryhmäfiltterit
// - cola/kahvi/maito hard rejectit
// - score-pohjaisen matchauksen
//
// HUOM:
// Tätä osiota EI pidä enää aggressiivisesti kiristää,
// koska liian tiukka logiikka hajotti:
// - maito-haun
// - kahvi-haun
// - cola-haun
//
// EAN-match on edelleen tärkein prioriteetti.
// =========================

export function fixText(value: string) {
  return value.replace(/Ã¤/g, "ä").replace(/Ã¶/g, "ö").replace(/Ã¥/g, "å").replace(/â„¢/g, "").replace(/Â/g, "");
}

export function normalize(value: string) {
  return fixText(value)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[™®]/g, "")
    .replace(/[^\p{L}\p{N}\s,.+-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeEan(value?: string | null) {
  return String(value || "").replace(/\D/g, "");
}

export function isUsableEan(value?: string | null) {
  const ean = normalizeEan(value);
  return ean.length >= 8 && ean.length <= 14;
}

export function getEanSearchVariants(value?: string | null) {
  const ean = normalizeEan(value);
  const variants = new Set<string>();

  if (ean) variants.add(ean);

  // GTIN/EAN voi olla tietolähteessä 8, 12, 13 tai 14 numerolla.
  // UPC-A 12-numeroisena voi vastata EAN-13-muotoa etunollalla.
  if (ean.length === 12) variants.add(`0${ean}`);
  if (ean.length === 13 && ean.startsWith("0")) variants.add(ean.slice(1));
  if (ean.length >= 8 && ean.length < 13) variants.add(ean.padStart(13, "0"));
  if (ean.length >= 8 && ean.length < 14) variants.add(ean.padStart(14, "0"));

  if (ean.startsWith("0") && ean.length > 8) variants.add(ean.replace(/^0+/, ""));
  if (ean.length > 14) variants.add(ean.slice(-14));
  if (ean.length > 13) variants.add(ean.slice(-13));
  if (ean.length > 12) variants.add(ean.slice(-12));
  if (ean.length > 8) variants.add(ean.slice(-8));

  return Array.from(variants).filter((variant) => variant.length >= 8 && variant.length <= 14);
}

export function isSameEan(value: string | undefined | null, variants: string[]) {
  const candidate = normalizeEan(value);
  if (!candidate) return false;

  return variants.includes(candidate) || variants.includes(candidate.replace(/^0+/, ""));
}

export function cleanExternalProductName(value?: string | null) {
  return fixText(String(value || ""))
    .replace(/\s+/g, " ")
    .trim();
}

export function getOpenFoodFactsNames(product: any) {
  const names = [
    product?.product_name_fi,
    product?.product_name,
    product?.generic_name_fi,
    product?.generic_name,
    product?.brands,
  ]
    .map(cleanExternalProductName)
    .filter(Boolean);

  return Array.from(new Set(names));
}

export function splitProductTermsPreservingDecimalCommas(value: string) {
  const decimalCommaPlaceholder = "__ZIIPLY_DECIMAL_COMMA__";

  return fixText(String(value || ""))
    .replace(/(\d)\s*,\s*(\d)/g, `$1${decimalCommaPlaceholder}$2`)
    .split(/[\n,]+/)
    .map((x) => x.replaceAll(decimalCommaPlaceholder, ",").replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

export function parseTerms(value: string) {
  const explicitRows = splitProductTermsPreservingDecimalCommas(value);

  if (explicitRows.length !== 1) return explicitRows.slice(0, MAX_ITEMS);

  const singleRow = explicitRows[0] || "";
  const normalizedSingleRow = normalize(singleRow);
  const words = getNormalizedWords(singleRow);

  // Fast multi-add UX:
  // Jos käyttäjä kirjoittaa useita yksinkertaisia ydintuotteita samalla rivillä
  // esim. "maito kahvi cola", käsitellään ne samana jonona kuin rivinvaihdolla/kommoilla.
  // Tuotenimet kuten "juhla mokka" tai "rasvaton maito" pidetään yhtenä hakuna.
  const simpleIntentWords = new Set([
    "maito",
    "kahvi",
    "cola",
    "kokis",
    "juusto",
    "jogurtti",
    "jogurt",
    "rahka",
    "voi",
    "leipa",
    "leipä",
    "pasta",
    "riisi",
    "banaani",
    "omena",
    "tomaatti",
    "kurkku",
    "kana",
    "jauheliha",
    "kananmuna",
    "kananmunat",
    "kananmunia",
    "munat",
    "sipsit",
    "sipsi",
    "piimä",
    "piima",
  ]);

  const allWordsAreSimpleProducts =
    words.length >= 2 &&
    words.length <= MAX_ITEMS &&
    words.every((word) => simpleIntentWords.has(word));

  if (allWordsAreSimpleProducts) return words.slice(0, MAX_ITEMS);

  if (!normalizedSingleRow) return [];
  return [singleRow].slice(0, MAX_ITEMS);
}

export function isLowSignalProductSearchTerm(value: string) {
  const normalizedValue = normalize(value);
  const compactValue = normalizedValue.replace(/\s+/g, "");

  if (!compactValue) return true;
  if (isUsableEan(compactValue)) return false;
  if (compactValue.length > 3) return false;
  if (SEARCH_ALIASES[normalizedValue]) return false;

  // Estää haamuhakuja kuten "kdk" / "sks", jotka jäivät aiemmin skeleton-tilaan.
  // Lyhyet oikeat tuotteet kuten "voi" säilyvät, koska niissä on vokaali / alias.
  return !/[aeiouyäöå]/i.test(compactValue);
}


export const SEARCH_ALIASES: Record<string, string> = {
  // Juomat
  maito: "maito",
  piima: "piimä",
  "piimä": "piimä",
  öljy: "öljy",
  oljy: "öljy",
  kahvi: "kahvi",
  kahvia: "kahvi",
  cola: "cola",
  vola: "cola",
  kokis: "cola",

  // Perustuotteet
  jauheliha: "jauheliha 400g",
  juusto: "juusto 500g",
  jogurtti: "jogurtti 1kg",
  rahka: "rahka 200g",
  voi: "voi 500g",
  leipä: "leipä",
  pasta: "pasta",
  riisi: "riisi 1kg",

  // Hedelmät / vihannekset
  banaani: "banaani",
  omena: "omena",
  tomaatti: "tomaatti",
  kurkku: "kurkku",

  // Proteiinit
  kana: "kanasuikale",
  kananmuna: "kananmuna 10 kpl",
  kananmunat: "kananmuna 10 kpl",
  kananmunia: "kananmuna 10 kpl",
  munat: "kananmuna 10 kpl",
  muna: "kananmuna 10 kpl",
  kalapuikko: "kalapuikot",
  kalapuikot: "kalapuikot",

  // Snacks
  tortilla: "tortilla chips",
  sipsit: "sipsit",

  // Juomien yleisiä käyttäjämuotoja / tuotenimissä käytettyjä vastineita.
  // Säilytetään alkuperäinen hakusana getNormalSearchQueries()-listassa,
  // mutta haetaan lisäksi backendin tavallisesti käyttämällä muodolla.
  pilsneri: "pilsner",
  pils: "pilsner",

  // Pidä vanha tuotantorankkeri samassa canonical-muodossa uuden searchIntentAI-kerroksen kanssa.
  maitoa: "maito",
  maidon: "maito",
  juustoa: "juusto 500g",
  juuston: "juusto 500g",
  jogurttia: "jogurtti 1kg",
  jogurtin: "jogurtti 1kg",
  voita: "voi 500g",
  kermaa: "kerma",
  kerman: "kerma",
  jauhelihaa: "jauheliha 400g",
  jauhelihan: "jauheliha 400g",
  leipää: "leipä",
  leipaa: "leipä",
  munia: "kananmuna 10 kpl",
  tomaatteja: "tomaatti",
  tomaatin: "tomaatti",
  kurkkua: "kurkku",
  kurkun: "kurkku",
  perunaa: "peruna",
  perunoita: "peruna",
  porkkanaa: "porkkana",
  porkkanoita: "porkkana",
  omenaa: "omena",
  omenoita: "omena",
  banaania: "banaani",
  banaaneja: "banaani",
};

export function getSearchQuery(term: string) {
  const normalized = normalize(term);
  const alias = SEARCH_ALIASES[normalized];
  if (alias) return alias;
  // One shared correction engine for the actual provider queries and intent
  // detection. Unknown names are preserved by its conservative threshold.
  return correctSearchQuery(term);
}

export function getColaSpecificSearchQueries(term: string) {
  const normalizedTerm = normalize(term);
  if (!hasAnyToken(normalizedTerm, ["cola", "coca-cola", "coca cola", "pepsi", "pepsi max", "kokis"])) return [];

  const sizeMatch = normalizedTerm.match(/\b\d+(?:[,\.]\d+)?\s?(?:l|ml)\b/i)?.[0] || "";
  const compactSize = sizeMatch.replace(/\s+/g, "");
  const spacedSize = compactSize.replace(/(\d(?:[,\.]\d+)?)(l|ml)$/i, "$1 $2");
  const isZero = hasAnyToken(normalizedTerm, ["zero"]);
  const isPepsiMax = hasAnyToken(normalizedTerm, ["pepsi max", "max"]);
  const isPepsi = hasAnyToken(normalizedTerm, ["pepsi"]);

  const brandBase = isPepsi ? "pepsi" : hasAnyToken(normalizedTerm, ["coca-cola", "coca cola"]) ? "coca-cola" : "cola";
  const variant = isPepsiMax ? "max" : isZero ? "zero" : "";
  const base = [brandBase, variant].filter(Boolean).join(" ");

  return uniqueNormalizedQueries([
    term,
    base && compactSize ? `${base} ${compactSize}` : "",
    base && spacedSize && spacedSize !== compactSize ? `${base} ${spacedSize}` : "",
    base,
    isZero ? "coca-cola zero" : "",
    isZero ? "coca cola zero" : "",
    isZero && compactSize ? `coca-cola zero ${compactSize}` : "",
    isZero && spacedSize && spacedSize !== compactSize ? `coca-cola zero ${spacedSize}` : "",
    isPepsiMax ? "pepsi max" : "",
    "cola zero",
    "coca-cola",
    "coca cola",
    "cola",
    "virvoitusjuoma cola",
  ]);
}

export function uniqueNormalizedQueries(values: string[]) {
  const queries: string[] = [];
  const seen = new Set<string>();

  for (const value of values) {
    const cleanValue = fixText(String(value || "")).replace(/\s+/g, " ").trim();
    const key = normalize(cleanValue);

    // Tärkeä v223-korjaus:
    // Dedupataan normalisoidulla avaimella, mutta palautetaan alkuperäinen ääkkösellinen hakusana.
    // API-haku ei saa lähteä muodossa "piima", jos käyttäjä haki "piimä".
    if (key && !seen.has(key)) {
      seen.add(key);
      queries.push(cleanValue);
    }
  }

  return queries;
}

export const SEARCH_INTENTS: SearchIntent[] = [
  {category: "cream", label: "Kermat", variants: ["kerma", "kuohukerma", "ruokakerma", "vispikerma"], requiredAny: ["kerma", "kuohukerma", "ruokakerma", "vispikerma"], bannedAny: ["jäätelö", "kermajuusto", "kermaviili"], ownBrandFriendly: true},
  {category: "quark", label: "Rahkat", variants: ["rahka", "maitorahka", "proteiinirahka"], requiredAny: ["rahka", "maitorahka", "proteiinirahka"], bannedAny: ["rahkapiirakka", "rahkapulla"], ownBrandFriendly: true},
  {category: "cottage_cheese", label: "Raejuustot", variants: ["raejuusto"], requiredAny: ["raejuusto"], bannedAny: ["raejuustosalaatti"], ownBrandFriendly: true},
  {category: "cream_cheese", label: "Tuorejuustot", variants: ["tuorejuusto"], requiredAny: ["tuorejuusto"], bannedAny: ["tuorejuustokakku"], ownBrandFriendly: true},
  {category: "butter", label: "Voit", variants: ["voi", "meijerivoi"], requiredAny: ["voi", "meijerivoi"], bannedAny: ["voitaikina", "voileipä"], ownBrandFriendly: true},
  {category: "margarine", label: "Margariinit", variants: ["margariini", "kasvirasvalevite"], requiredAny: ["margariini", "kasvirasvalevite"], bannedAny: ["keksi"], ownBrandFriendly: true},
  {category: "tea", label: "Teet", variants: ["tee", "mustatee", "vihreä tee", "teepussi"], requiredAny: ["tee", "mustatee", "vihreä tee", "teepussi"], bannedAny: ["jäätee", "teejuoma"], ownBrandFriendly: true},
  {category: "juice", label: "Mehut", variants: ["mehu", "appelsiinimehu", "omenamehu"], requiredAny: ["mehu", "appelsiinimehu", "omenamehu"], bannedAny: ["mehujää", "mehukatti jäätelö"], ownBrandFriendly: true},
  {category: "sausage", label: "Makkarat", variants: ["makkara", "grillimakkara", "lenkkimakkara", "nakki"], requiredAny: ["makkara", "grillimakkara", "lenkkimakkara", "nakki"], bannedAny: ["makkarakeitto", "makkarakastike"], ownBrandFriendly: true},
  {category: "cold_cuts", label: "Leikkeleet", variants: ["leikkele", "kinkkuleikkele", "kalkkunaleikkele"], requiredAny: ["leikkele", "kinkkuleikkele", "kalkkunaleikkele"], bannedAny: ["pizza", "salaatti"], ownBrandFriendly: true},
  {category: "toothpaste", label: "Hammastahnat", variants: ["hammastahna"], requiredAny: ["hammastahna"], bannedAny: ["hammasharja"], ownBrandFriendly: true},
  {category: "deodorant", label: "Deodorantit", variants: ["deodorantti", "antiperspirantti"], requiredAny: ["deodorantti", "antiperspirantti"], bannedAny: ["suihkugeeli"], ownBrandFriendly: true},

  { category: "mustard", label: "Sinapit", variants: ["sinappi","dijonsinappi","hunajasinappi"], requiredAny: ["sinappi","dijonsinappi","hunajasinappi"], bannedAny: ["majoneesi","sinappikastike"] },
  { category: "mayonnaise", label: "Majoneesit", variants: ["majoneesi","mayonnaise","majo"], requiredAny: ["majoneesi","mayonnaise","majo"], bannedAny: ["sinappi","salaattikastike"] },
  { category: "tomato_crush", label: "Tomaattimurskat", variants: ["tomaattimurska","tomaatti murska","passata"], requiredAny: ["tomaattimurska","tomaatti murska","passata"], bannedAny: ["ketsuppi","tomaattipyree"] },
  { category: "tomato_paste", label: "Tomaattipyreet", variants: ["tomaattipyree","tomaattitahna"], requiredAny: ["tomaattipyree","tomaattitahna"], bannedAny: ["ketsuppi","tomaattimurska"] },
  { category: "salad_dressing", label: "Salaattikastikkeet", variants: ["salaattikastike","salaatin kastike"], requiredAny: ["salaattikastike","salaatin kastike"], bannedAny: ["majoneesi"] },
  { category: "oatmeal", label: "Kaurahiutaleet", variants: ["kaurahiutale","kaurahiutaleet","pikakaurahiutale"], requiredAny: ["kaurahiutale","kaurahiutaleet","pikakaurahiutale"], bannedAny: ["kaurajuoma","kauramaito"] },
  { category: "porridge", label: "Puurot", variants: ["puuro","puurohiutale","mannapuuro","riisipuuro"], requiredAny: ["puuro","puurohiutale","mannapuuro","riisipuuro"], bannedAny: ["puuropata"] },
  { category: "muesli", label: "Myslit", variants: ["mysli","müsli","granola"], requiredAny: ["mysli","müsli","granola"], bannedAny: ["myslipatukka"] },
  { category: "breakfast_cereal", label: "Aamiaismurot", variants: ["aamiaismuro","murot","corn flakes","maissihiutale"], requiredAny: ["aamiaismuro","murot","corn flakes","maissihiutale"], bannedAny: ["suklaapatukka"] },
  { category: "flour", label: "Jauhot", variants: ["vehnäjauho","ruisjauho","jauhot","sämpyläjauho"], requiredAny: ["vehnäjauho","ruisjauho","jauhot","sämpyläjauho"], bannedAny: ["jauheliha"] },
  { category: "sugar", label: "Sokerit", variants: ["sokeri","hillosokeri","tomusokeri","ruokosokeri"], requiredAny: ["sokeri","hillosokeri","tomusokeri","ruokosokeri"], bannedAny: ["sokeriton"] },
  { category: "salt", label: "Suolat", variants: ["suola","merisuola","hienosuola","vuorisuola"], requiredAny: ["suola","merisuola","hienosuola","vuorisuola"], bannedAny: ["suolapähkinä"] },
  { category: "cookies", label: "Keksit", variants: ["keksi","keksit","digestive","piparkakku"], requiredAny: ["keksi","keksit","digestive","piparkakku"], bannedAny: ["keksijäätelö"] },
  { category: "candy", label: "Makeiset", variants: ["karkki","makeiset","irtokarkki","lakritsi","salmiakki"], requiredAny: ["karkki","makeiset","irtokarkki","lakritsi","salmiakki"], bannedAny: ["karkkipussi koira"] },
  { category: "chocolate", label: "Suklaat", variants: ["suklaalevy","suklaa","konvehti"], requiredAny: ["suklaalevy","suklaa","konvehti"], bannedAny: ["suklaamaito","suklaajäätelö"] },
  { category: "jam", label: "Hillot", variants: ["hillo","mansikkahillo","vadelmahillo","marmeladi"], requiredAny: ["hillo","mansikkahillo","vadelmahillo","marmeladi"], bannedAny: ["hillosokeri"] },
  { category: "honey", label: "Hunajat", variants: ["hunaja","juokseva hunaja"], requiredAny: ["hunaja","juokseva hunaja"], bannedAny: ["hunajasinappi"] },
  { category: "canned_fish", label: "Kalasäilykkeet", variants: ["tonnikala","sardiini","makrilli säilyke"], requiredAny: ["tonnikala","sardiini","makrilli säilyke"], bannedAny: ["tonnikalapizza"] },
  { category: "canned_vegetables", label: "Kasvissäilykkeet", variants: ["säilykemaissi","herne-maissi-paprika","säilykeherne","kidneypapu"], requiredAny: ["säilykemaissi","herne-maissi-paprika","säilykeherne","kidneypapu"], bannedAny: ["pakaste"] },
  { category: "toilet_paper", label: "WC-paperit", variants: ["wc-paperi","vessapaperi","toalettipaperi"], requiredAny: ["wc-paperi","vessapaperi","toalettipaperi"], bannedAny: ["talouspaperi"] },
  { category: "paper_towels", label: "Talouspaperit", variants: ["talouspaperi","keittiöpaperi"], requiredAny: ["talouspaperi","keittiöpaperi"], bannedAny: ["wc-paperi"] },
  { category: "laundry_detergent", label: "Pyykinpesuaineet", variants: ["pyykinpesuaine","pyykkipulveri","pyykinpesuneste"], requiredAny: ["pyykinpesuaine","pyykkipulveri","pyykinpesuneste"], bannedAny: ["astianpesuaine"] },
  { category: "dishwashing", label: "Astianpesuaineet", variants: ["astianpesuaine","konetiskitabletti","käsitiskiaine"], requiredAny: ["astianpesuaine","konetiskitabletti","käsitiskiaine"], bannedAny: ["pyykinpesuaine"] },
  { category: "soap", label: "Saippuat", variants: ["saippua","nestesaippua","palasaippua"], requiredAny: ["saippua","nestesaippua","palasaippua"], bannedAny: ["astianpesuaine"] },
  { category: "shampoo", label: "Shampoot", variants: ["shampoo","hiusshampoo"], requiredAny: ["shampoo","hiusshampoo"], bannedAny: ["suihkusaippua"] },
  {
    category: "milk",
    label: "Maidot",
    variants: ["maito", "kevytmaito", "rasvaton maito", "täysmaito", "ykkösmaito", "laktoositon maito", "luomu maito", "pirkka maito", "valio maito", "arla maito", "kauramaito"],
    requiredAny: ["maito", "kevytmaito", "rasvaton", "täysmaito", "taysmaito", "ykkösmaito", "ykkosmaito", "kauramaito"],
    preferredAny: ["kevytmaito", "rasvaton", "täysmaito", "taysmaito", "ykkösmaito", "ykkosmaito", "laktoositon"],
    bannedAny: ["maitorahka", "rahka", "kerma", "jogurtti", "jogurt", "kaakao", "suklaa", "kondensoitu", "maitojuoma", "proteiini", "latte", "maitojauhe", "cappuccino", "rasvaseos", "rasvasekoite", "rasvasekoitus", "voi", "levite", "margariini", "piimä", "piima"],
    preferredSizes: [{ unitGroup: "volume", min: 900, max: 1100, boost: 95 }],
    preferredBrands: ["kotimaista", "coop", "rainbow", "valio", "arla"],
    ownBrandFriendly: true,
  },
  {
    category: "buttermilk",
    label: "Piimät",
    variants: ["piimä", "piima", "rasvaton piimä", "laktoositon piimä", "valio piimä", "kotimaista piimä"],
    requiredAny: ["piimä", "piima"],
    preferredAny: ["piimä", "piima", "rasvaton", "laktoositon"],
    bannedAny: ["maito", "kerma", "jogurtti", "jogurt", "rahka", "raejuusto", "juusto", "kaakao", "proteiinijuoma", "maitojuoma"],
    preferredSizes: [{ unitGroup: "volume", min: 900, max: 1100, boost: 95 }],
    preferredBrands: ["valio", "kotimaista", "arla"],
    ownBrandFriendly: true,
  },
  {
    category: "cooking_oil",
    label: "Ruokaöljyt",
    variants: ["öljy", "oljy", "ruokaöljy", "ruokaoljy", "rypsiöljy", "rypsioljy", "rapsiöljy", "rapsioljy", "oliiviöljy", "oliivioljy", "auringonkukkaöljy", "auringonkukkaoljy"],
    requiredAny: ["öljy", "oljy", "ruokaöljy", "ruokaoljy", "rypsiöljy", "rypsioljy", "rapsiöljy", "rapsioljy", "oliiviöljy", "oliivioljy", "auringonkukkaöljy", "auringonkukkaoljy"],
    preferredAny: ["ruokaöljy", "ruokaoljy", "rypsiöljy", "rypsioljy", "rapsiöljy", "rapsioljy", "oliiviöljy", "oliivioljy", "paisto", "leivonta"],
    bannedAny: ["iho", "iholle", "kasvo", "kasvoille", "huuli", "huulikiilto", "arpi", "arville", "hius", "hiuksille", "vartalo", "hieronta", "hoitava", "kosmetiikka", "meikki", "meikinpoisto", "öljypohjainen", "oljyphjainen", "moottori", "voitelu"],
    preferredSizes: [{ unitGroup: "volume", min: 400, max: 1000, boost: 45 }],
    ownBrandFriendly: true,
  },
  {
    category: "coffee",
    label: "Kahvit",
    variants: ["kahvi", "suodatinkahvi", "kahvi suodatinjauhatus", "jauhettu kahvi", "juhla mokka", "presidentti kahvi", "kulta katriina", "paulig kahvi", "meira kahvi", "kahvipapu", "espresso kahvi", "pikakahvi"],
    requiredAny: ["kahvi", "suodatinkahvi", "suodatinjauhatus", "jauhettu", "kahvipapu", "espresso", "pikakahvi", "juhla mokka", "presidentti", "kulta katriina"],
    preferredAny: ["suodatinkahvi", "suodatinjauhatus", "jauhettu", "juhla mokka", "presidentti", "kulta katriina", "paulig", "meira"],
    bannedAny: ["kahvikuppi", "muki", "kahvimitta", "suodatinpussi", "kahvinkeitin", "energiajuoma", "proteiinijuoma", "jogurtti", "rahka", "jäätelö", "jaatelo", "patukka"],
    preferredSizes: [{ unitGroup: "weight", min: 400, max: 550, boost: 65 }],
    preferredBrands: ["juhla mokka", "presidentti", "kulta katriina", "paulig", "meira"],
  },
  {
    category: "soft_drink",
    label: "Virvoitusjuomat",
    variants: ["limsa", "limsat", "limu", "limut", "virvoitusjuoma", "virvoitusjuomat"],
    requiredAny: ["virvoitusjuoma", "limsa", "limu", "cola", "coca-cola", "pepsi", "fanta", "sprite", "jaffa", "7up", "7-up", "pommac", "schweppes", "mountain dew", "dr pepper"],
    preferredAny: ["virvoitusjuoma", "cola", "coca-cola", "pepsi", "fanta", "sprite", "jaffa"],
    bannedAny: ["karkki", "makeinen", "pastilli", "purukumi", "jäätelö", "jaatelo", "siirappi", "tiiviste", "energiajuoma", "olut", "alkoholi", "kastike"],
  },
  {
    category: "cola",
    label: "Cola-juomat",
    variants: ["cola", "coca cola", "coca-cola", "pepsi", "pepsi max", "cola zero", "coca cola zero", "virvoitusjuoma cola"],
    requiredAny: ["cola", "coca-cola", "coca cola", "pepsi", "pepsi max"],
    preferredAny: ["coca-cola", "coca cola", "pepsi", "pepsi max", "zero", "virvoitusjuoma"],
    bannedAny: ["tiiviste", "siirappi", "syrup", "jauhe", "karkki", "makeinen", "jäätelö", "jaatelo", "kastike", "alkoholi", "olut", "siideri"],
    preferredSizes: [
      { unitGroup: "volume", min: 1400, max: 1600, boost: 42 },
      { unitGroup: "volume", min: 300, max: 550, boost: 24 },
    ],
    preferredBrands: ["coca-cola", "coca cola", "pepsi", "pepsi max"],
  },
  {
    category: "ketchup",
    label: "Ketsupit",
    variants: ["ketsuppi", "ketchup", "tomaattiketsuppi", "tomaatti ketsuppi"],
    requiredAny: ["ketsuppi", "ketchup"],
    preferredAny: ["ketsuppi", "ketchup", "tomaattiketsuppi"],
    bannedAny: ["sipsi", "maustettu", "dippi", "majoneesi", "sinappi", "kastikejauhe", "mausteseos"],
    preferredSizes: [{ unitGroup: "weight", min: 400, max: 1100, boost: 25 }],
  },
  {
    category: "cheese",
    label: "Juustot",
    variants: ["juusto", "edam juusto", "emmental juusto", "oltermanni", "kermajuusto", "viipalejuusto", "raastejuusto"],
    requiredAny: ["juusto", "edam", "emmental", "gouda", "oltermanni"],
    preferredAny: ["viipale", "raaste", "kermajuusto", "edam", "emmental", "oltermanni"],
    bannedAny: ["tuorejuusto", "sulatejuusto", "raejuusto", "juustodippi", "dippi", "nacho", "kastike"],
    preferredSizes: [{ unitGroup: "weight", min: 350, max: 1000, boost: 35 }],
    preferredBrands: ["valio", "arla", "kotimaista", "pirkka", "oltermanni"],
    ownBrandFriendly: true,
  },
  {
    category: "yogurt",
    label: "Jogurtit",
    variants: ["jogurtti", "jogurt", "maustamaton jogurtti", "turkkilainen jogurtti", "kreikkalainen jogurtti", "jogurtti 1kg"],
    requiredAny: ["jogurtti", "jogurt"],
    preferredAny: ["maustamaton", "turkkilainen", "kreikkalainen"],
    bannedAny: ["rahka", "vanukas", "proteiinijuoma", "raejuusto", "tuorejuusto", "jäätelö", "jaatelo"],
    preferredSizes: [{ unitGroup: "weight", min: 750, max: 1100, boost: 35 }],
    ownBrandFriendly: true,
  },
  {
    category: "meat",
    label: "Jauhelihat ja lihat",
    variants: ["jauheliha", "naudan jauheliha", "sika-nauta jauheliha", "broilerin jauheliha", "jauheliha 400g"],
    requiredAny: ["jauheliha", "nauta", "sika-nauta", "broilerin jauheliha"],
    preferredAny: ["jauheliha", "naudan", "sika-nauta"],
    bannedAny: ["kastike", "keitto", "ateria", "pizza", "piirakka"],
    preferredSizes: [{ unitGroup: "weight", min: 300, max: 450, boost: 45 }],
    preferredBrands: ["atria", "hk", "snellman", "kotimaista"],
  },
  {
    category: "egg",
    label: "Kananmunat",
    variants: ["kananmuna", "kananmunat", "kananmunia", "munat", "kananmuna 10 kpl", "kananmunat 10 kpl", "vapaan kanan munat", "luomu kananmunat"],
    requiredAny: ["kananmuna", "kananmunat", "kananmunia", "munat"],
    preferredAny: ["kananmuna", "kananmunat", "kananmunia", "munat", "10 kpl", "15 kpl", "6 kpl"],
    bannedAny: ["suklaa", "pääsiäis", "paasiais", "yllätys", "yllatys", "makeinen", "karkki", "lelu", "majoneesi", "munavoi", "munakas", "kastike", "nuudeli", "pasta"],
    preferredSizes: [{ unitGroup: "weight", min: 0, max: 0, boost: 0 }],
    preferredBrands: ["kotimaista", "pirkka", "k-menu", "munax", "dava"],
    ownBrandFriendly: true,
  },
  {
    category: "chicken",
    label: "Kana ja broileri",
    variants: ["kana", "broileri", "kanasuikale", "broilerisuikale", "broilerin fileesuikale", "kanan filee"],
    requiredAny: ["kana", "broileri", "kanasuikale", "broilerisuikale", "fileesuikale"],
    preferredAny: ["suikale", "filee", "broileri"],
    bannedAny: ["kastike", "keitto", "pizza", "salaatti", "ateria"],
    preferredSizes: [{ unitGroup: "weight", min: 300, max: 700, boost: 35 }],
  },
  {
    category: "bread",
    label: "Leivät",
    variants: ["leipä", "ruisleipä", "paahtoleipä", "kauraleipä", "sämpylä", "rieska"],
    requiredAny: ["leipä", "leipa", "ruis", "paahto", "kaura", "sämpylä", "sampyla", "rieska"],
    preferredAny: ["ruisleipä", "paahtoleipä", "kauraleipä", "sämpylä"],
    bannedAny: ["keksi", "pullapitko", "kakku", "muro"],
    ownBrandFriendly: true,
  },
  {
    category: "pasta",
    label: "Pastat",
    variants: ["pasta", "spagetti", "makaroni", "fusilli", "penne", "lasagnelevy"],
    requiredAny: ["pasta", "spagetti", "makaroni", "fusilli", "penne", "lasagne"],
    preferredAny: ["spagetti", "makaroni", "fusilli", "penne"],
    bannedAny: ["kastike", "ateria", "salaatti"],
    preferredSizes: [{ unitGroup: "weight", min: 400, max: 1000, boost: 35 }],
    ownBrandFriendly: true,
  },
  {
    category: "rice",
    label: "Riisit",
    variants: ["riisi", "jasmiiniriisi", "basmatiriisi", "pitkäjyväinen riisi", "puuroriisi"],
    requiredAny: ["riisi", "jasmiini", "basmati", "pitkäjyväinen", "pitkajyvainen", "puuroriisi"],
    preferredAny: ["jasmiini", "basmati", "pitkäjyväinen", "puuroriisi"],
    bannedAny: ["ateria", "salaatti", "riisipiirakka"],
    preferredSizes: [{ unitGroup: "weight", min: 900, max: 1100, boost: 35 }],
    ownBrandFriendly: true,
  },
  {
    category: "fruit_veg",
    label: "Hedelmät ja vihannekset",
    variants: ["banaani", "omena", "tomaatti", "kurkku", "peruna", "sipuli", "porkkana"],
    requiredAny: ["banaani", "omena", "tomaatti", "kurkku", "peruna", "sipuli", "porkkana"],
    preferredAny: ["suomi", "kotimainen", "luomu"],
    bannedAny: ["mehu", "sose", "hillo", "kastike", "karkki"],
  },
  {
    category: "frozen",
    label: "Pakasteet",
    variants: ["pakaste", "kalapuikot", "ranskanperunat", "pakastevihannekset", "jäätelö", "jaatelo"],
    requiredAny: ["pakaste", "kalapuikko", "kalapuikot", "ranskanperuna", "ranskanperunat", "jäätelö", "jaatelo"],
    preferredAny: ["pakaste", "kalapuikot", "ranskanperunat"],
    bannedAny: ["tuore", "säilyke", "sailyke"],
  },
  {
    category: "snacks",
    label: "Herkut ja naposteltavat",
    variants: ["sipsit", "chips", "tortilla chips", "karkki", "suklaa", "keksi"],
    requiredAny: ["sipsi", "chips", "tortilla", "karkki", "suklaa", "keksi"],
    preferredAny: ["sipsi", "chips", "tortilla", "suklaa"],
    bannedAny: ["kastike", "dippi", "jogurtti"],
  },
];

export function detectSearchIntent(query: string): SearchIntent {
  const normalized = normalize(query);

  const exactIntent = SEARCH_INTENTS.find((intent) =>
    intent.variants.some((variant) => normalize(variant) === normalized)
  );

  if (exactIntent) return exactIntent;

  const tokenIntent = SEARCH_INTENTS.find((intent) =>
    [...intent.variants, ...(intent.requiredAny || [])].some((token) => normalized.includes(normalize(token)))
  );

  if (tokenIntent) return tokenIntent;

  const alias = getSearchQuery(query);
  const aliasIntent = SEARCH_INTENTS.find((intent) =>
    intent.variants.some((variant) => normalize(alias).includes(normalize(variant)) || normalize(variant).includes(normalize(alias)))
  );

  if (aliasIntent) return aliasIntent;

  return {
    category: "generic",
    label: "Yleishaku",
    variants: uniqueNormalizedQueries([alias, query]),
    requiredAny: getNormalizedWords(query).filter((word) => word.length > 2),
    preferredAny: getNormalizedWords(query).filter((word) => word.length > 3),
  };
}

export function isMilkSearchTerm(value: string) {
  return detectSearchIntent(value).category === "milk";
}

export function isColaSearchTerm(value: string) {
  return detectSearchIntent(value).category === "cola";
}

export function getPrimaryProductNounQuery(term: string) {
  const text = normalize(term);

  // v249:
  // Omalla sanalla kirjoitetuissa moniosaisissa ydintuotteissa haetaan ensin tuoteryhmän ydinsanalla.
  // Esim. "broilerin jauheliha" / "naudan jauheliha" pitää ensin hakea jauhelihoja,
  // ei broilerin fileitä tai muita broilerituotteita.
  if (hasAnyToken(text, ["jauheliha", "sika-nauta", "sikanauta"])) return "jauheliha";
  if (hasAnyToken(text, ["kananmuna", "kananmunat", "kananmunia", "munat", "muna"])) return "kananmuna";

  return "";
}


export function isVerySpecificSearch(term: string) {
  const text = normalize(term);

  return (
    getNormalizedWords(text).length >= 2 ||
    /\b\d+(?:[,\.]\d+)?\s?(l|ml|kg|g)\b/i.test(text) ||
    text.includes("zero") ||
    text.includes("2-pack") ||
    text.includes("1,5") ||
    text.includes("1.5")
  );
}

export function normalizeLooseProductMatch(value: string) {
  return normalize(value)
    .replace(/(\d+(?:[,\.]\d+)?)\s+(l|ml|kg|g)\b/g, "$1$2")
    .replace(/coca cola/g, "coca-cola")
    .replace(/\s+/g, " ")
    .trim();
}

export function getMetricSizeKey(value: string) {
  return normalizeLooseProductMatch(value).match(/\b\d+(?:[,\.]\d+)?(?:l|ml|kg|g)\b/i)?.[0] || "";
}

export function getNormalSearchQueries(term: string) {
  const intent = detectSearchIntent(term);
  const normalizedTerm = normalize(term);
  const looseTerm = normalizeLooseProductMatch(term);
  const words = getNormalizedWords(term).filter((word) => word.length > 2);
  const primaryProductNounQuery = getPrimaryProductNounQuery(term);
  const colaSpecificQueries = getColaSpecificSearchQueries(term);

  // Tarkat moniosaiset haut eivät saa pudota yksittäiseen sanaan.
  // Tämä estää loopit kuten "Coca Cola zero 1,5L" -> "cola"
  // sekä "tuore kala" -> viimeinen sana jää hakukenttään.
  if (isVerySpecificSearch(term)) {
    const exactQueries = uniqueNormalizedQueries([
      term,
      looseTerm,
      getSearchQuery(term),
      ...colaSpecificQueries.filter((query) => {
        const clean = normalizeLooseProductMatch(query);
        if (!clean) return false;

        // Cola-haussa pidetään tarkat brandi/variantti/koko -haut ennen geneeristä "cola"-fallbackia.
        if (colaSpecificQueries.length > 0) {
          if (clean === "cola" || clean === "coca-cola" || clean === "coca cola" || clean === "virvoitusjuoma cola") return false;
        }

        return true;
      }),
      ...intent.variants.filter((variant) => {
        const cleanVariant = normalizeLooseProductMatch(variant);
        if (!cleanVariant) return false;
        if (looseTerm.includes(cleanVariant) || cleanVariant.includes(looseTerm)) return true;
        if (primaryProductNounQuery === "jauheliha" && cleanVariant.includes("jauheliha")) return true;
        return false;
      }),
    ]);

    if (primaryProductNounQuery === "jauheliha") {
      exactQueries.push("jauheliha");
    }

    if (primaryProductNounQuery === "kananmuna") {
      exactQueries.push("kananmuna", "kananmunat", "kananmuna 10 kpl");
    }

    return uniqueNormalizedQueries(exactQueries);
  }

  // Correct a recognized typo before querying providers. Otherwise the
  // original misspelling consumes the first (and sometimes only) query slot.
  const canonicalQuery = getSearchQuery(term);
  const expanded = uniqueNormalizedQueries([
    canonicalQuery,
    term,
    primaryProductNounQuery,
    ...intent.variants,
  ]);

  if (words.length >= 1) {
    expanded.push(words[0]);
  }

  return uniqueNormalizedQueries(expanded);
}
export function isAliasSearch(term: string) {
  return normalize(getSearchQuery(term)) !== normalize(term);
}

export function formatEuro(cents?: number | null) {
  if (cents == null || Number.isNaN(cents)) return "—";
  return `${(cents / 100).toFixed(2).replace(".", ",")} €`;
}


export function formatComparisonPrice(product: any) {
  const value =
    product?.storeItems?.[0]?.comparisonPrice ??
    product?.comparisonPrice;

  const unit =
    product?.storeItems?.[0]?.comparisonPriceUnit ??
    product?.comparisonPriceUnit;

  if (!value || !unit) return null;

  const euros = productMoneyEuros(value, product.comparisonPriceAmountUnit ?? product.priceAmountUnit ?? "cent");
  return euros == null ? null : `${euros.toFixed(2).replace(".", ",")} €/${unit}`;
}


export function getProductCategoryLabel(name: string, category?: string) {
  const text = normalize(`${name} ${category || ""}`);

  if (hasAnyToken(text, ["banaani", "omena", "tomaatti", "kurkku", "hedelmä", "hedelma", "vihannes", "juures"])) return "Hedelmät ja vihannekset";
  if (hasAnyToken(text, ["maito", "juusto", "jogurtti", "jogurt", "rahka", "voi", "kerma", "raejuusto"])) return "Maitotuotteet";
  if (hasAnyToken(text, ["jauheliha", "kana", "broileri", "liha", "makkara", "kala", "kalapuikko", "kananmuna", "kananmunia", "kananmunat", "munat"])) return "Liha, kala ja proteiinit";
  if (hasAnyToken(text, ["leipä", "leipa", "sämpylä", "sampyla", "tortilla"])) return "Leivät ja viljatuotteet";
  if (hasAnyToken(text, ["kahvi", "cola", "mehu", "limu", "vesi", "juoma", "olut"])) return "Juomat";
  if (hasAnyToken(text, ["pakaste", "ranskanperuna", "jäätelö", "jaatelo", "kalapuikko"])) return "Pakasteet";
  if (hasAnyToken(text, ["pasta", "riisi", "jauho", "sokeri", "öljy", "oljy", "kastike"])) return "Kuivatuotteet";
  if (hasAnyToken(text, ["sipsi", "chips", "karkki", "suklaa", "keksi"])) return "Herkut ja naposteltavat";

  return "Muut tuotteet";
}

export function triggerHaptic() {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(18);
    }
  } catch {}
}


export function playScanSuccessFeedback() {
  // Kevyt värinä onnistuneesta skannauksesta. iOS/Safari voi jättää tämän huomiotta,
  // mutta Androidissa ja osassa PWA-tilanteita se toimii suoraan.
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(70);
    }
  } catch {}

  // Lyhyt piippaus. Selain sallii äänen yleensä, koska käyttäjä on ensin painanut
  // skannerin käynnistyspainiketta. Jos ääntä ei sallita, epäonnistuminen ohitetaan.
  try {
    if (typeof window === "undefined") return;

    const AudioCtx =
      (window as any).AudioContext ||
      (window as any).webkitAudioContext;

    if (!AudioCtx) return;

    const audioContext = new AudioCtx();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = "sine";
    oscillator.frequency.value = 880;

    gain.gain.setValueAtTime(0.001, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.06, audioContext.currentTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.09);

    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.1);

    oscillator.onended = () => {
      try {
        audioContext.close();
      } catch {}
    };
  } catch {}
}


export function getScannerVideoElement() {
  if (typeof document === "undefined") return null;
  return document.querySelector(`#${EAN_SCANNER_REGION_ID} video`) as HTMLVideoElement | null;
}

export function getScannerVideoTrack() {
  const video = getScannerVideoElement();
  const stream = video?.srcObject as MediaStream | null;
  return stream?.getVideoTracks?.()[0] || null;
}

export async function applyBestEffortScannerCameraTuning() {
  try {
    const track = getScannerVideoTrack();
    if (!track) return;

    const capabilities = typeof track.getCapabilities === "function" ? (track.getCapabilities() as any) : {};
    const advanced: any[] = [];

    if (Array.isArray(capabilities.focusMode) && capabilities.focusMode.includes("continuous")) {
      advanced.push({ focusMode: "continuous" });
    }

    if (Array.isArray(capabilities.exposureMode) && capabilities.exposureMode.includes("continuous")) {
      advanced.push({ exposureMode: "continuous" });
    }

    if (Array.isArray(capabilities.whiteBalanceMode) && capabilities.whiteBalanceMode.includes("continuous")) {
      advanced.push({ whiteBalanceMode: "continuous" });
    }

    if (capabilities.zoom && typeof capabilities.zoom.min === "number") {
      advanced.push({ zoom: capabilities.zoom.min });
    }

    if (advanced.length > 0) {
      await track.applyConstraints({ advanced } as any);
    }
  } catch {
    // Kameralaitteet ja selaimet tukevat näitä eri tavoin. Epäonnistuminen ohitetaan.
  }
}

export async function focusScannerCameraAtPoint(event: React.PointerEvent<HTMLElement>) {
  try {
    const track = getScannerVideoTrack();
    const target = event.currentTarget;
    if (!track || !target) return;

    const rect = target.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (event.clientX - rect.left) / Math.max(1, rect.width)));
    const y = Math.max(0, Math.min(1, (event.clientY - rect.top) / Math.max(1, rect.height)));
    const capabilities = typeof track.getCapabilities === "function" ? (track.getCapabilities() as any) : {};

    if ((window as any).ImageCapture) {
      try {
        const imageCapture = new (window as any).ImageCapture(track);
        await imageCapture.setOptions?.({
          pointsOfInterest: [{ x, y }],
          focusMode: Array.isArray(capabilities.focusMode) && capabilities.focusMode.includes("single-shot") ? "single-shot" : "continuous",
        });
        return;
      } catch {}
    }

    if (Array.isArray(capabilities.focusMode) && capabilities.focusMode.includes("single-shot")) {
      await track.applyConstraints({ advanced: [{ focusMode: "single-shot" }] } as any);
      window.setTimeout(() => {
        void track.applyConstraints({ advanced: [{ focusMode: "continuous" }] } as any).catch(() => undefined);
      }, 900);
    } else if (Array.isArray(capabilities.focusMode) && capabilities.focusMode.includes("continuous")) {
      await track.applyConstraints({ advanced: [{ focusMode: "continuous" }] } as any);
    }
  } catch {
    // Tap-to-focus on best-effort; jos selain ei tue sitä, skanneri jatkaa normaalisti.
  }
}

export function formatDate(value?: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("fi-FI");
}

export function getProductPrice(product: Product) {
  const value = product.storeItems?.[0]?.price ?? product.price ?? (product as any)?.storeItem?.price;
  const euros = productMoneyEuros(value, product.priceAmountUnit ?? "cent");
  return euros == null ? 0 : Math.round(euros * 100);
}

export function isManualShoppingItem(item: CartItem) {
  return item.source === "manual" || !item.price || item.price <= 0;
}

export function getPriceHistoryKeyFromProduct(product: Product, storeName?: string, chain?: string) {
  const ean = normalizeEan(product.ean);
  if (ean) return `ean:${ean}`;

  return `name:${normalize(`${product.name} ${storeName || ""} ${chain || ""}`)}`;
}

export function getPriceHistoryKeyFromCartItem(item: CartItem) {
  const ean = normalizeEan(item.ean || item.product?.ean);
  if (ean) return `ean:${ean}`;

  return `name:${normalize(`${item.name} ${item.storeName || ""} ${item.chain || ""}`)}`;
}

export function getPriceChangeInfo(previousPrice?: number, currentPrice?: number) {
  if (!previousPrice || !currentPrice || previousPrice <= 0 || currentPrice <= 0) return null;

  const difference = currentPrice - previousPrice;
  const threshold = Math.max(1, Math.round(previousPrice * 0.005));

  if (Math.abs(difference) <= threshold) {
    return {
      label: "Sama hinta kuin viimeksi",
      shortLabel: "sama hinta",
      tone: "neutral",
      difference,
      previousPrice,
      currentPrice,
    };
  }

  if (difference < 0) {
    return {
      label: `Halventunut ${formatEuro(Math.abs(difference))}`,
      shortLabel: "halventunut",
      tone: "down",
      difference,
      previousPrice,
      currentPrice,
    };
  }

  return {
    label: `Kallistunut ${formatEuro(difference)}`,
    shortLabel: "kallistunut",
    tone: "up",
    difference,
    previousPrice,
    currentPrice,
  };
}

export function getSizeToken(name: string) {
  return normalize(name).match(/\d+(,\d+)?\s?(l|kg|g|ml)/i)?.[0] || "";
}

export function hasWord(name: string, word: string) {
  return new RegExp(`\\b${word}\\b`, "i").test(normalize(name));
}

export function getNormalizedWords(value: string) {
  return normalize(value)
    .split(" ")
    .map((word) => word.trim())
    .filter(Boolean);
}

export function hasExactNormalizedWord(value: string, word: string) {
  const normalizedWord = normalize(word);
  if (!normalizedWord) return false;
  return getNormalizedWords(value).includes(normalizedWord);
}

export function parseMetricSize(value: string) {
  // Canned goods may show gross/drained weight as 340/285 g.
  // Use the first (gross) weight when comparing package sizes.
  const text = normalize(value.replace(/\b(\d+)\s*\/\s*\d+\s*(kg|g)\b/gi, "$1$2"))
    .replace(/(\d),(\d)/g, "$1.$2");
  const match = text.match(/\b(\d+(?:\.\d+)?)\s?(kg|g|l|dl|cl|ml)\b/);

  if (!match) return null;

  const amount = Number(match[1]);
  const unit = match[2];

  if (!Number.isFinite(amount)) return null;

  if (unit === "kg") return { unitGroup: "weight", amount: amount * 1000, label: `${amount}kg` };
  if (unit === "g") return { unitGroup: "weight", amount, label: `${amount}g` };
  if (unit === "l") return { unitGroup: "volume", amount: amount * 1000, label: `${amount}l` };
  if (unit === "dl") return { unitGroup: "volume", amount: amount * 100, label: `${amount}dl` };
  if (unit === "cl") return { unitGroup: "volume", amount: amount * 10, label: `${amount}cl` };
  return { unitGroup: "volume", amount, label: `${amount}ml` };
}

export function getExactWordScore(sourceName: string, targetName: string) {
  const sourceWords = getNormalizedWords(sourceName)
    .filter((word) => word.length > 2)
    .filter((word) => !["kotimaista", "suomalainen", "pirkka", "k-menu", "k", "menu", "valio", "arla", "coop", "rainbow", "xtra"].includes(word));
  const targetWords = new Set(getNormalizedWords(targetName));

  let score = 0;

  for (const word of sourceWords) {
    if (targetWords.has(word)) score += 14;
    else if (normalize(targetName).includes(word)) score += 5;
    else score -= 10;
  }

  if (sourceWords.length > 0 && sourceWords.every((word) => targetWords.has(word))) score += 24;

  return score;
}

export function getBrandMatchScore(sourceName: string, targetName: string) {
  const sourceBrand = getPrimaryBrand(sourceName);
  const targetBrand = getPrimaryBrand(targetName);

  if (!sourceBrand && !targetBrand) return 0;
  if (sourceBrand && targetBrand && sourceBrand === targetBrand) return 52;
  if (sourceBrand && targetBrand && sourceBrand !== targetBrand) return -28;
  if (sourceBrand && !targetBrand) return -8;
  return 0;
}

export function getSizeMatchScore(sourceName: string, targetName: string) {
  const sourceSize = parseMetricSize(sourceName);
  const targetSize = parseMetricSize(targetName);

  if (!sourceSize || !targetSize) return 0;
  if (sourceSize.unitGroup !== targetSize.unitGroup) return -45;

  const differenceRatio = Math.abs(sourceSize.amount - targetSize.amount) / Math.max(sourceSize.amount, targetSize.amount);

  if (differenceRatio <= 0.03) return 30;
  if (differenceRatio <= 0.15) return 8;
  return -42;
}

export function isDifferentColaBrand(sourceName: string, targetName: string) {
  const source = normalize(sourceName);
  const target = normalize(targetName);
  const sourceCocaCola = hasAnyToken(source, ["coca-cola", "coca cola"]);
  const targetCocaCola = hasAnyToken(target, ["coca-cola", "coca cola"]);
  const sourcePepsi = hasAnyToken(source, ["pepsi", "pepsi max"]);
  const targetPepsi = hasAnyToken(target, ["pepsi", "pepsi max"]);

  return (sourceCocaCola && targetPepsi) || (sourcePepsi && targetCocaCola);
}

export function buildKSearchName(name: string) {
  return normalize(name)
    .replace(/\bcoop\b/g, "")
    .replace(/\brainbow\b/g, "")
    .replace(/\bxtra\b/g, "")
    .replace(/\bkotimaista\b/g, "")
    .replace(/\bsuomalainen\b/g, "")
    .replace(/\bpirkka\b/g, "")
    .replace(/\bk-menu\b/g, "")
    .replace(/\bk menu\b/g, "")
    .replace(/\bvalio\b/g, "")
    .replace(/\barla\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function getKSearchTerms(name: string) {
  const searchName = getSearchQuery(name);
  const cleaned = buildKSearchName(searchName);
  const normalized = normalize(searchName);
  const terms: string[] = [];
  const addTerm = (term: string) => {
    const clean = normalize(term);
    if (clean && !terms.includes(clean)) terms.push(clean);
  };

  for (const colaQuery of getColaSpecificSearchQueries(name).slice(0, 6)) {
    addTerm(colaQuery);
  }

  const isValueBrand = ["coop", "rainbow", "xtra", "kotimaista", "suomalainen"].some((brand) =>
    normalized.includes(brand)
  );

  // Kun S/halpamerkkiä verrataan K-ryhmään, haetaan ensin K:n omia merkkejä.
  if (isValueBrand) {
    if (hasAnyToken(normalized, ["kalapuikko", "kalapuikot", "fiskpinnar"])) {
      addTerm("pirkka kalapuikot");
      addTerm("k-menu kalapuikot");
      addTerm("kalapuikot");
      addTerm("kalapuikko");
    }

    if (normalized.includes("maito")) {
      addTerm("pirkka maito");
      addTerm("k-menu maito");
    }

    if (normalized.includes("cola")) {
      addTerm("pirkka cola");
    }
  }

  if (cleaned) addTerm(cleaned);

  const fallbackWords = [
    "tortilla chips",
    "tortilla",
    "sipsi",
    "chips",
    "maito",
    "jauheliha",
    "kahvi suodatinjauhatus",
    "suodatinkahvi",
    "kahvi",
    "juusto",
    "cola",
    "rahka",
    "jogurtti",
    "jogurt",
    "kana",
    "leipä",
    "leipa",
    "voi",
    "kananmuna",
    "kananmunia",
    "munat",
    "grillimakkara",
    "makkara",
    "pasta",
    "riisi",
    "banaani",
    "omena",
    "kurkku",
    "tomaatti",
    "kalapuikko",
    "kalapuikot",
    "kalafile",
    "kalapalat",
    "ranskanperuna",
    "ranskanperunat",
    "fries",
  ];

  if (hasAnyToken(normalized, ["kalapuikko", "kalapuikot", "fiskpinnar"])) {
    addTerm("kalapuikot");
    addTerm("kalapuikko");
  }

  // v262: EAN/viivakoodihaussa K-vastine haetaan usein S-tuotteen nimellä.
  // Kananmunat taipuvat nimissä eri tavoin (kananmuna / kananmunia / munat),
  // joten lisätään tuoteryhmän ydintermit ennen geneerisiä fallbackeja.
  if (hasAnyToken(normalized, ["kananmuna", "kananmunia", "kananmunat", "muna", "munia", "munat", "egg", "eggs"])) {
    addTerm("kananmuna");
    addTerm("kananmunia");
    addTerm("munat");
  }

  const importantWords = cleaned
    .split(" ")
    .filter((word) => word.length > 3)
    .filter((word) => !/^\\d/.test(word))
    .slice(0, 3);

  // Identiteettihakujen pitää tulla ENNEN geneerisiä tuoteryhmäfallbackeja.
  // Esim. Kivikylän Huiluntuhti 375 g: "huiluntuhti" löytää saman EANin,
  // kun taas "grillimakkara"/"makkara" voi palauttaa 400 g vaihtoehdon.
  if (importantWords.length >= 2) addTerm(importantWords.join(" "));
  for (const word of importantWords) addTerm(word);

  for (const word of fallbackWords) {
    if (normalized.includes(word)) addTerm(word);
  }

  return terms.filter(Boolean);
}

export function hasAnyBrand(text: string, brands: string[]) {
  return brands.some((brand) => text.includes(normalize(brand)));
}

export function hasAnyToken(text: string, tokens: string[]) {
  return tokens.some((token) => text.includes(normalize(token)));
}

export function isEggSearchTerm(value: string) {
  const text = normalize(value);

  if (hasAnyToken(text, ["kananmunaton", "munaton", "egg-free", "egg free"])) return false;

  return (
    hasExactNormalizedWord(text, "kananmuna") ||
    hasExactNormalizedWord(text, "kananmunat") ||
    hasExactNormalizedWord(text, "kananmunia") ||
    hasExactNormalizedWord(text, "munat") ||
    hasExactNormalizedWord(text, "muna") ||
    hasExactNormalizedWord(text, "egg") ||
    hasExactNormalizedWord(text, "eggs")
  );
}

export function isClearlyEggProduct(name: string) {
  const text = normalize(name);

  // Tärkeä: "kananmunaton" tarkoittaa nimenomaan EI kananmunaa.
  // Pelkkä includes("kananmuna") hyväksyi aiemmin pastat ja lasagnet väärin.
  if (hasAnyToken(text, [
    "kananmunaton",
    "munaton",
    "egg-free",
    "egg free",
    "suklaa",
    "pääsiäis",
    "paasiais",
    "yllätys",
    "yllatys",
    "makeinen",
    "karkki",
    "lelu",
    "majoneesi",
    "munavoi",
    "munakas",
    "kastike",
    "nuudeli",
    "pasta",
    "tagliatelle",
    "lasagne",
  ])) return false;

  return (
    hasExactNormalizedWord(name, "kananmuna") ||
    hasExactNormalizedWord(name, "kananmunat") ||
    hasExactNormalizedWord(name, "kananmunia") ||
    hasExactNormalizedWord(name, "munat") ||
    hasExactNormalizedWord(name, "egg") ||
    hasExactNormalizedWord(name, "eggs")
  );
}

export function isCoffeeSearchTerm(value: string) {
  const text = normalize(value);
  return hasAnyToken(text, [
    "kahvi",
    "kahvia",
    "juhla mokka",
    "presidentti",
    "kulta katriina",
    "paulig",
    "meira",
    "suodatinkahvi",
    "suodatinjauhatus",
    "kahvipapu",
    "espresso",
    "pikakahvi",
  ]);
}

export function isCoffeeAccessory(name: string) {
  const text = normalize(name);

  return hasAnyToken(text, [
    "kahvikuppi",
    "kuppi",
    "kahvimuki",
    "muki",
    "kahvipurkki",
    "purkki",
    "kahvimitta",
    "mitta",
    "kahvilusikka",
    "lusikka",
    "kahvisuppilo",
    "suppilo",
    "kahvi-/teepannu",
    "kahvi teepannu",
    "teepannu",
    "kahvipannu",
    "pannu",
    "kahvinkeittimen",
    "kahvinkeitin",
    "keitin",
    "keitinharja",
    "harja",
    "kahvinsuodatin",
    "suodatinpussi",
    "suodatinpaperi",
    "kahvitikku",
    "sekoitustikku",
    "tikku",
    "take away",
    "termos",
    "kapseliteline",
    "kahvilaite",
  ]);
}

export function hasStrongCoffeeSignal(name: string) {
  const text = normalize(name);

  return hasAnyToken(text, [
    "juhla mokka",
    "presidentti",
    "kulta katriina",
    "paulig",
    "meira",
    "lavazza",
    "löfbergs",
    "lofbergs",
    "arvid nordquist",
    "nescafe",
    "nescafé",
    "segafredo",
    "starbucks",
    "suodatinkahvi",
    "suodatinjauhatus",
    "jauhettu",
    "jauhatus",
    "kahvipapu",
    "espresso",
    "pikakahvi",
    "instant coffee",
  ]);
}

export function hasCoffeePackSize(name: string) {
  const text = normalize(name);

  return /\b(100|200|250|400|450|500|750)\s?g\b/.test(text) || /\b1\s?kg\b/.test(text);
}

export function isClearlyColaProduct(name: string) {
  const productText = normalize(name);

  const colaSignals = [
    "cola",
    "coca-cola",
    "coca cola",
    "pepsi",
    "pepsi max",
    "kokis",
  ];

  const drinkSignals = [
    "0,25",
    "0.25",
    "0,33",
    "0.33",
    "0,5",
    "0.5",
    "1,5",
    "1.5",
    "2 l",
    "2l",
    "ml",
    "plo",
    "pullo",
    "tölkki",
    "tolkki",
    "tlk",
    "virvoitusjuoma",
    "limu",
    "limonadi",
    "hiilihapotettu virvoitusjuoma",
  ];

  const forbiddenColaContext = [
    // Alkoholit ja drinkit
    "jaloviina",
    "alkoholi",
    "alkoholijuoma",
    "olut",
    "siideri",
    "lonkero",
    "viini",
    "gin",
    "vodka",
    "rommi",
    "viski",
    "whisky",
    "likööri",
    "likoori",
    "drink",
    "cocktail",

    // Ei valmiita cola-limsoja
    "mysoda",
    "sodastream",
    "soda stream",
    "tiiviste",
    "makutiiviste",
    "juomatiiviste",
    "siirappi",
    "syrup",
    "jauhe",
    "juomajauhe",
    "urheilujuomajauhe",
    "sports drink",
    "proteiinijuoma",
    "proteiini",
    "energiajuoma",
    "energy",
    "battery",
    "ed",
    "red bull",

    // Makeiset ja muu ruoka
    "candy",
    "karkki",
    "makeinen",
    "lakritsi",
    "laku",
    "sour",
    "bar",
    "date bar",
    "taateli",
    "bites",
    "suklaa",
    "patukka",
    "jäätelö",
    "jaatelo",
    "mehujää",
    "mehujaa",
    "limonadijää",
    "limonadijaa",
    "sorbetti",
    "jogurtti",
    "rahka",
    "vanukas",
    "kastike",
    "marinadi",
    "mehu",
    "appelsiini",
    "omena",
    "rypäle",
    "rypale",
    "marja",
    "smoothie",
    "nektari",
    "jäätee",
    "jaatee",
    "tee",
    "vichy",
    "kivennäisvesi",
    "kivennisvesi",
    "vesi",
  ];

  if (!hasAnyToken(productText, colaSignals)) return false;
  if (hasAnyToken(productText, forbiddenColaContext)) return false;

  // Hyväksy vain valmis juotava cola/limsa, ei tiiviste/jauhe/alkoholi.
  if (hasAnyToken(productText, ["coca-cola", "coca cola", "pepsi", "pepsi max"]) && hasAnyToken(productText, drinkSignals)) return true;

  return hasAnyToken(productText, drinkSignals);
}

export function isClearlyCoffeeProduct(name: string) {
  const productText = normalize(name);

  const forbiddenCoffeeContext = [
    "jaloviina",
    "alkoholi",
    "alkoholijuoma",
    "olut",
    "siideri",
    "lonkero",
    "viini",
    "gin",
    "vodka",
    "rommi",
    "viski",
    "whisky",
    "likööri",
    "likoori",
    "drink",
    "cocktail",
    "kahvimarja",
    "cascara",
    "energiajuoma",
    "energy",
    "proteiinijuoma",
    "proteiini",
    "jogurtti",
    "jogurt",
    "rahka",
    "jäätelö",
    "jaatelo",
    "vanukas",
    "suklaa",
    "keksi",
    "patukka",
    "maitokahvijuoma",
    "lattejuoma",
    "cappuccinojuoma",
    "maito-kahvijauhe",
    "maitokahvijauhe",
  ];

  const positiveCoffeeContext = [
    "kahvi",
    "suodatinkahvi",
    "suodatinjauhatus",
    "jauhettu",
    "jauhatus",
    "kahvipapu",
    "papukahvi",
    "espresso",
    "pikakahvi",
    "instant coffee",
    "juhla mokka",
    "presidentti",
    "kulta katriina",
    "paulig",
    "meira",
    "lavazza",
    "löfbergs",
    "lofbergs",
    "arvid nordquist",
    "nescafe",
    "nescafé",
    "segafredo",
    "starbucks",
  ];

  if (isCoffeeAccessory(name)) return false;
  if (hasAnyToken(productText, forbiddenCoffeeContext)) return false;

  return hasAnyToken(productText, positiveCoffeeContext) || hasCoffeePackSize(name);
}

export function isHardRejectedAlternative(sourceName: string, candidateName: string) {
  const source = normalize(sourceName);

  if (isCoffeeSearchTerm(source)) {
    return !isClearlyCoffeeProduct(candidateName);
  }

  const sourceIsMilk = hasAnyToken(source, ["maito", "kevytmaito", "rasvaton maito", "täysmaito", "taysmaito"]);
  if (sourceIsMilk) {
    return isBadNormalResult(
      {
        id: 0,
        name: candidateName,
        price: 1,
        storeItems: [{ price: 1 }],
      },
      sourceName
    );
  }

  const sourceIsCola = hasAnyToken(source, [
    "cola",
    "coca-cola",
    "coca cola",
    "pepsi",
    "kokis",
  ]);

  if (sourceIsCola) {
    return !isClearlyColaProduct(candidateName);
  }

  if (isEggSearchTerm(source)) {
    return !isClearlyEggProduct(candidateName);
  }

  return false;
}

export function isHardRejectedOptimizationAlternative(sourceName: string, candidateName: string) {
  const source = normalize(sourceName);
  const candidate = normalize(candidateName);

  if (isCoffeeSearchTerm(source)) {
    const forbiddenCoffeeOptimisationWords = [
      "kahvimarja",
      "energiajuoma",
      "energy",
      "proteiinijuoma",
      "maitokahvijuoma",
      "latte",
      "cappuccino",
      "jogurtti",
      "jogurt",
      "rahka",
      "jäätelö",
      "jaatelo",
      "vanukas",
      "suklaa",
      "keksi",
      "patukka",
      "alkoholi",
      "olut",
      "siideri",
      "lonkero",
      "viini",
      "drink",
      "cocktail",
    ];

    if (hasAnyToken(candidate, forbiddenCoffeeOptimisationWords)) return true;
  }

  return isHardRejectedAlternative(sourceName, candidateName);
}

export const VALUE_BRANDS = ["coop", "rainbow", "xtra", "kotimaista", "suomalainen"];
export const K_OWN_BRANDS = ["pirkka", "k-menu", "k menu"];
export const S_OWN_BRANDS = ["coop", "rainbow", "xtra", "kotimaista", "suomalainen"];
export const PREMIUM_BRANDS = ["findus", "atria", "hk", "saarioinen", "snellman", "valio", "arla"];

export function isValueBrandProduct(name: string) {
  const text = normalize(name);
  return hasAnyBrand(text, VALUE_BRANDS) || hasAnyBrand(text, K_OWN_BRANDS);
}

export function isKOwnBrandProduct(name: string) {
  return hasAnyBrand(normalize(name), K_OWN_BRANDS);
}

export function isPremiumBrandProduct(name: string) {
  return hasAnyBrand(normalize(name), PREMIUM_BRANDS);
}

// HARD SAFETY FILTER
// Estää täysin väärät tuoteryhmät:
// esim:
// - kalapuikot ↔ ranskalaiset
// - cola ↔ karkit
// - kahvi ↔ energiajuomat
//
// Maito ja kahvi jätetään tarkoituksella
// hieman löysemmiksi, jotta hakutuloksia ei katoa liikaa.
export function isSameRetailPackage(source: string, candidate: string): boolean {
  function measure(name: string) {
    const normalized = String(name).toLocaleLowerCase("fi").replace(/,/g, ".");
    const match = Array.from(normalized.matchAll(/(\d+(?:\.\d+)?)\s*(kg|g|l|dl|ml|kpl)\b/g)).pop();
    if (!match) return null;

    const unit = match[2];
    const count = normalized.slice(0, match.index).match(/\b(\d+)\s*[x×]\s*$/)?.[1];
    const kind = unit === "kg" || unit === "g" ? "mass" : unit === "kpl" ? "count" : "volume";
    const scale = unit === "kg" || unit === "l" ? 1000 : unit === "dl" ? 100 : 1;
    return { kind, count, amount: Number(match[1]) * scale };
  }

  const a = measure(source);
  const b = measure(candidate);
  return a !== null && b !== null && a.kind === b.kind && a.count === b.count && a.amount === b.amount;
}

export function productGroupGate(sourceName: string, targetName: string) {
  // Classify the requested grocery product before accepting ingredient mentions.
  // Applies to every entry point using the shared product-group gate.
  // Identify the requested grocery ingredient BEFORE scoring by price.
  // Recipe modifiers (such as "etikkaa 10 %") must not turn into unrelated matches.
  const requestedRaw = correctSearchQuery(sourceName).toLocaleLowerCase("fi").trim();
  const requested = /^(?:etikkaa?|väkiviinaetikkaa?)(?:\s+10\s*%)?$/.test(requestedRaw)
    ? "etikka"
    : requestedRaw;
  const candidate = targetName.toLocaleLowerCase("fi").trim();
  const exactGroups: Record<string, RegExp> = {
    sokeri: /\b(?:sokeri|taloussokeri|hillosokeri|fariinisokeri|ruokosokeri|tomusokeri)\b/i,
    merisuola: /\bmerisuola(?:a)?\b/i,
    etikka: /(?:^|\s|-)etikka\b|väkiviinaetikka|omenaviinietikka|viinietikka/i,
    silakka: /\b(?:silakka|silakat|silakoita|silakkafilee|silakkafileet|silakkafileitä)\b/i,
  };
  const excludedPrepared: Record<string, RegExp> = {
    sokeri: /sokeriton|sokerittom|juoma|limonadi|virvoitus|keksi|makeinen|vartalo|kuorinta|kosmeti|ihonhoito|shampoo|saippua|suihkugeeli/i,
    merisuola: /riisikak|sips|perunalast|näkkilei|keks|pähkin|pretzel|suolatik|napostel|snack|maissinaks/i,
    etikka: /mausteseos|grillimauste|kastike|sips|perunalast|etikkapunajuuri|maalaissips|pretzel|puhdistusliina|puhdistusaine|pesuaine/i,
    silakka: /silakkalaatikko|silakkapihvi|silakkasäilyke|silakkapyörykkä/i,
  };
  if (exactGroups[requested]) {
    if (!exactGroups[requested].test(candidate) || excludedPrepared[requested].test(candidate)) return false;
  }

  const source = normalize(sourceName);
  const target = normalize(targetName);

  // A mixed grocery product must not be matched by weight, price or one
  // ingredient alone. Read the product identity from its compound ingredient
  // name, not from the store's category (which can differ between chains).
  // This is shared by S, K and Tokmanni/SPAR basket comparison.
  const sourceCompound = String(sourceName).normalize("NFKC").toLocaleLowerCase("fi-FI")
    .match(/\b([a-zåäö]{4,})-([a-zåäö]{4,})(?:sekoitus|sekoite|mix|pakaste)\b/u);
  if (sourceCompound) {
    const candidateWords = normalize(targetName);
    const sourceParts = [sourceCompound[1], sourceCompound[2]].map(part => normalize(part));
    // Prefixes accommodate ordinary Finnish inflections without allowing
    // unrelated products that happen to share the package size.
    const matchesPart = (part: string) => candidateWords.split(/[^a-z0-9]+/).some(word =>
      word.startsWith(part.slice(0, Math.max(4, part.length - 2))));
    if (!sourceParts.every(matchesPart)) return false;
  }

  // Product form matters: a chocolate bar containing biscuit is not a packet of biscuits.
  // Keep this guard common to mobile and desktop so either client accepts the same products.
  const sourceChocolateBar = /(?:suklaalevy|suklaalev|maitosuklaalevy|chocolate bar)/.test(source);
  if (sourceChocolateBar) {
    const targetChocolateBar = /(?:suklaalevy|suklaalev|chocolate bar)/.test(target);
    const targetOtherType = /(?:keksi|cookie|biscuit|domino|vohveli|wafer|patukka|konvehti)/.test(target);
    if (!targetChocolateBar || targetOtherType) return false;
  }
  const sourceBiscuit = /(?:keksi|cookie|biscuit|domino)/.test(source);
  if (sourceBiscuit && /(?:suklaalevy|suklaalev|chocolate bar)/.test(target)) return false;

  // Oil is the product, not merely an ingredient or flavour. Normalize the
  // user query and product name equally (accents and inflections included).
  if (/^(?:oliivioljya?|ruokaoljya?)$/.test(source)) {
    const standaloneOil = /(?:^|[\s-])(?:extra virgin |ekstra neitsyt |neitsyt |luomu |kylmapuristettu |kevyt )*(?:oliivioljy|rypsioljy|rapsioljy|auringonkukkaoljy|kasvioljy|ruokaoljy|paistooljy)(?:[\s,.-]|$)/;
    const wrongOilProduct = /(?:oljyssa|oljylla|oljya sisalt|tonnikala|sardiin|muikku|valmisriisi|krutonk|krutonki|edamame|pahkin|sips|perunalast|kastike|majoneesi|marinadi|salaatti|sailyke|lohkoperuna|voileipakeksi|keksi|oivariini|levite|margariini|voi\b|tuorejuusto|mauste|oliivioljy(?:uute|lla|ssa))/;
    if (!standaloneOil.test(target) || wrongOilProduct.test(target)) return false;
    if (source.startsWith("oliivi") && !/(?:^|[\s-])oliivioljy(?:[\s,.-]|$)/.test(target)) return false;
  }

  // Frozen lemonade-flavoured products are not bottled/canned soft drinks.
  if (/^(?:limonadi|limonadia|limsa|limua|virvoitusjuoma)$/.test(source)) {
    if (/(?:jäätelö|jaatelo|limonadijää|limonadijaa|jääpuikko|jaapuikko|mehujää|mehujaa|sorbet|karkki|makeinen|pastilli|siirappi|tiiviste|cocktail|mocktail)/.test(target)) return false;
    if (!/(?:limonadi(?!jää|jaa)|limsa|limu|virvoitusjuoma|cola|pepsi|fanta|sprite|jaffa|7up|7-up|pommac|schweppes)/.test(target)) return false;
  }

  if (source.includes("jauheliha") && !target.includes("jauheliha")) return false;

  // Bread must never fall through to an unrelated grocery item. This is a hard
  // product-group gate, not merely a ranking preference.
  const sourceIsBread = /\b(?:paahtoleip|paahtis|ruisleip|ruispal|nakkileip|sampyl|patonk|leip)/.test(source);
  if (sourceIsBread) {
    const targetIsBread = /\b(?:paahtoleip|paahtis|ruisleip|ruispal|nakkileip|sampyl|patonk|leip)/.test(target);
    if (!targetIsBread) return false;
  }

  const sourceIsFishStick = hasAnyToken(source, ["kalapuikko", "kalapuikot", "fiskpinnar"]);
  if (sourceIsFishStick) {
    const targetIsFishStick = hasAnyToken(target, ["kalapuikko", "kalapuikot", "fiskpinnar"]);
    const targetIsWrongSideProduct = hasAnyToken(target, [
      "ranskanperuna",
      "ranskanperunat",
      "fries",
      "peruna",
      "perunat",
      "muusi",
      "perunamuusi",
      "crinkle",
      "wedge",
      "lohkoperuna",
      "ateria",
      "meal",
      "combo",
      "setti",
      "annos",
      "ja muusi",
      "sekavihannes",
      "kasvis",
    ]);

    if (!targetIsFishStick) return false;
    if (targetIsWrongSideProduct) return false;
  }

  const sourceIsFries = hasAnyToken(source, ["ranskanperuna", "ranskanperunat", "fries", "peruna", "perunat"]);
  if (sourceIsFries) {
    const targetIsFries = hasAnyToken(target, ["ranskanperuna", "ranskanperunat", "fries", "peruna", "perunat"]);
    const targetIsFishStick = hasAnyToken(target, ["kalapuikko", "kalapuikot", "fiskpinnar"]);

    if (!targetIsFries) return false;
    if (targetIsFishStick) return false;
  }

  const sourceIsEgg = isEggSearchTerm(source);
  if (sourceIsEgg && !isClearlyEggProduct(targetName)) return false;

  // Maito ja kahvi eivät saa käyttää kovaa tuoteryhmäporttia:
  // aiempi versio pudotti liikaa oikeita tuotteita pois.

  const sourceIsCola = hasAnyToken(source, ["cola", "coca-cola", "coca cola", "pepsi", "kokis"]);
  if (sourceIsCola) {
    if (!isClearlyColaProduct(targetName)) return false;
  }

  const sourceIsYogurt = hasAnyToken(source, ["jogurtti", "jogurt"]);
  if (sourceIsYogurt) {
    const targetIsYogurt = hasAnyToken(target, ["jogurtti", "jogurt"]);
    const targetIsWrongYogurtProduct = hasAnyToken(target, [
      "rahka",
      "vanukas",
      "juoma",
      "proteiinijuoma",
      "raejuusto",
      "tuorejuusto",
      "jäätelö",
      "jaatelo",
    ]);

    if (!targetIsYogurt) return false;
    if (targetIsWrongYogurtProduct) return false;
  }

  // Strip Juustoportti brand before product-type matching.
  const sourceProductName = source.replace(/\bjuustoportti(?:n)?\b/g, " ").trim();
  const targetProductName = target.replace(/\bjuustoportti(?:n)?\b/g, " ").trim();
  const sourceIsCheese = hasAnyToken(sourceProductName, ["juusto", "edam", "emmental", "gouda", "oltermanni"]);
  if (sourceIsCheese) {
    const targetIsCheese = hasAnyToken(targetProductName, ["juusto", "edam", "emmental", "gouda", "oltermanni"]);
    // Fresh, processed and cottage cheeses are still cheese. Exclude dips and
    // sauces, not legitimate cheese types.
    const targetIsWrongCheeseProduct = hasAnyToken(targetProductName, [
      "juustodippi",
      "dippi",
      "nacho",
      "kastike",
    ]);

    if (!targetIsCheese) return false;
    if (targetIsWrongCheeseProduct) return false;
  }

  return true;
}

export function isHardRejectedKMatch(query: string, candidateName: string) {
  const source = normalize(query);
  const target = normalize(candidateName);

  // Maito ja kahvi jätetään tarkoituksella vähemmän aggressiivisiksi.
  // Kova reject poisti liian monta oikeaa tuotetta K-haussa.

  const sourceIsFishStick = hasAnyToken(source, ["kalapuikko", "kalapuikot", "fiskpinnar"]);
  if (sourceIsFishStick) {
    const requiredFishWord = hasAnyToken(target, ["kalapuikko", "kalapuikot", "fiskpinnar"]);
    const forbiddenWords = hasAnyToken(target, [
      "aviko",
      "ranskanperuna",
      "ranskanperunat",
      "fries",
      "peruna",
      "perunat",
      "muusi",
      "perunamuusi",
      "crinkle",
      "wedge",
      "lohkoperuna",
      "ateria",
      "meal",
      "combo",
      "setti",
      "annos",
      "ja muusi",
      "kalapuikot ja muusi",
    ]);

    if (!requiredFishWord) return true;
    if (forbiddenWords) return true;
  }

  const sourceIsCoffee = isCoffeeSearchTerm(source);
  if (sourceIsCoffee) {
    if (isCoffeeAccessory(candidateName)) return true;
  }

  const sourceIsCola = hasAnyToken(source, ["cola", "coca-cola", "coca cola", "pepsi", "kokis"]);
  if (sourceIsCola) {
    if (!isClearlyColaProduct(candidateName)) return true;
  }

  const sourceIsYogurt = hasAnyToken(source, ["jogurtti", "jogurt"]);
  if (sourceIsYogurt) {
    const targetIsYogurt = hasAnyToken(target, ["jogurtti", "jogurt"]);
    const forbiddenWords = hasAnyToken(target, ["rahka", "vanukas", "juoma", "proteiinijuoma", "raejuusto", "tuorejuusto", "jäätelö", "jaatelo"]);

    if (!targetIsYogurt) return true;
    if (forbiddenWords) return true;
  }

  const sourceIsCheese = hasAnyToken(source, ["juusto", "edam", "emmental", "gouda", "oltermanni"]);
  if (sourceIsCheese) {
    const targetIsCheese = hasAnyToken(target, ["juusto", "edam", "emmental", "gouda", "oltermanni"]);
    const forbiddenWords = hasAnyToken(target, ["tuorejuusto", "sulatejuusto", "raejuusto", "juustodippi", "dippi", "nacho", "kastike"]);

    if (!targetIsCheese) return true;
    if (forbiddenWords) return true;
  }

  const sourceIsEgg = isEggSearchTerm(source);
  if (sourceIsEgg && !isClearlyEggProduct(candidateName)) return true;

  // Grillimakkara ei saa pudota geneeriseksi "makkara"-vastineeksi.
  // Jos sama EAN puuttuu, hyväksy edelleen oikea vastaava grillimakkara
  // (esim. toinen Huiluntuhti-versio), mutta älä muuta makkaratyyppiä.
  const sourceIsGrillSausage = hasAnyToken(source, ["grillimakkara"]);
  if (sourceIsGrillSausage && !hasAnyToken(target, ["grillimakkara"])) return true;

  // K-vastineiden semanttiset suojaukset, validoitu erillisessä
  // Normal product K-match simulation -regressiossa ennen tuotantoon vientiä.
  const metricSize = (value: string) => {
    const raw = String(value || "").toLowerCase().replace(/,/g, ".");
    const match = raw.match(/(\d+(?:\.\d+)?)\s*(kg|g|l|ml|cl)\b/);
    return match ? `${match[1]}${match[2]}` : "";
  };

  const sourceSize = metricSize(query);
  const targetSize = metricSize(candidateName);
  const rejectDifferentKnownSize = () => Boolean(sourceSize && targetSize && sourceSize !== targetSize);

  const pairedForms = [
    "pizza", "wrap", "patonki", "croissant", "kolmioleipa", "keitto",
    "keittokuppi", "ateria", "ateriakuppi", "pasta ateria", "smoothie",
    "rahkapulla", "piirakka", "panini", "heatpot", "pastakastike",
    "ciabatta", "juustodippi",
  ];
  for (const form of pairedForms) {
    if (source.includes(form) !== target.includes(form)) return true;
  }

  if (source.includes("jauheliha")) {
    for (const variant of ["kana", "sika nauta", "nauta kana", "viljapors", "nauta viljaposs", "nauta"]) {
      if (source.includes(variant) !== target.includes(variant)) return true;
    }
    const sourceFat = source.match(/(\d{1,2})%/);
    const targetFat = target.match(/(\d{1,2})%/);
    if (sourceFat && targetFat && Math.abs(Number(sourceFat[1]) - Number(targetFat[1])) > 2) return true;
    if (source.includes("luomu") !== target.includes("luomu")) return true;
    if (rejectDifferentKnownSize()) return true;
  }

  if (source.includes("maito")) {
    for (const variant of ["kevytmaito", "taysmaito", "rasvaton", "uht", "laktoositon"]) {
      if (source.includes(variant) !== target.includes(variant)) return true;
    }
  }

  if (source.includes("jogurtti")) {
    for (const variant of ["mustikka", "vanilja", "kahvi", "mansikka", "maustamaton", "rasvaton", "laktoositon", "juotava"]) {
      if (source.includes(variant) !== target.includes(variant)) return true;
    }
    if (rejectDifferentKnownSize()) return true;
  }

  if (source.includes("kaurajuoma")) {
    for (const variant of ["barista", "vanilja", "vanilla", "suklaa", "cinnamon", "dolce"]) {
      if (source.includes(variant) !== target.includes(variant)) return true;
    }
  }

  if (source.includes("kananmuna")) {
    const eggSpec = (value: string) => {
      const match = value.match(/(?:^| )((?:s|m|l|xl)(?:[ /](?:s|m|l|xl))?)[ ]*(\d{1,2})(?= |$)/);
      return match ? { cls: match[1].replace(/ /g, "/"), count: Number(match[2]) } : null;
    };
    const sourceEgg = eggSpec(source);
    const targetEgg = eggSpec(target);
    if (sourceEgg && targetEgg && (sourceEgg.count !== targetEgg.count || sourceEgg.cls !== targetEgg.cls)) return true;
  }

  if (source.includes("cola")) {
    const isMulti = (value: string) => /\b\d+\s*(?:pack|pk|x)\b/.test(value);
    if (isMulti(source) !== isMulti(target)) return true;
    if (comparisonColaSugarFree(source) !== comparisonColaSugarFree(target)) return true;
  }

  if (source.includes("riisi")) {
    for (const variant of ["monivilja", "kaura", "ohra", "quinoa"]) {
      if (source.includes(variant) !== target.includes(variant)) return true;
    }
    if (!source.includes("hiutale") && target.includes("hiutale")) return true;
  }

  if (source.includes("smoothie")) {
    for (const variant of ["ananas", "guava", "kookos", "mango", "banaani"]) {
      if (source.includes(variant) !== target.includes(variant)) return true;
    }
  }

  if (source.includes("tuorejuusto")) {
    for (const variant of ["chili", "paprika", "valkosipuli", "kevyt", "laktoositon"]) {
      if (source.includes(variant) !== target.includes(variant)) return true;
    }
    if (rejectDifferentKnownSize()) return true;
  }

  if (source.includes("pastakastike")) {
    for (const variant of ["mozzarella", "tomaatti", "basilika"]) {
      if (source.includes(variant) !== target.includes(variant)) return true;
    }
    if (rejectDifferentKnownSize()) return true;
  }

  if (source.includes("vichy") && /(original|magnesium)/.test(target)) return true;

  if (source.includes("paprika") && !/(juusto|dippi|mauste|kastike|ciabatta)/.test(source)) {
    if (/(juusto|dippi|mauste|kastike|ciabatta)/.test(target)) return true;
  }

  if (source.includes("sipuli") && source.includes("paahdettu") && !target.includes("paahdettu")) return true;

  return false;
}

export function scoreNameMatch(sourceName: string, targetName: string) {
  const sourceText = normalize(sourceName);
  const targetText = normalize(targetName);

  if (isDifferentColaBrand(sourceName, targetName)) return -9999;
  if (isCoffeeSearchTerm(sourceName) && isCoffeeAccessory(targetName)) return -9999;
  if (isHardRejectedAlternative(sourceName, targetName)) return -9999;
  if (!productGroupGate(sourceName, targetName)) return -9999;

  const sourceIsValueBrand = hasAnyBrand(sourceText, VALUE_BRANDS) || hasAnyBrand(sourceText, K_OWN_BRANDS);
  const targetIsKOwnBrand = hasAnyBrand(targetText, K_OWN_BRANDS);
  const targetIsSOwnBrand = hasAnyBrand(targetText, S_OWN_BRANDS);
  const targetIsPremiumBrand = hasAnyBrand(targetText, PREMIUM_BRANDS);

  const specialWords = ["plus", "luomu", "laktoositon", "uht", "cafe", "barista", "kondensoitu", "proteiini", "kaakao", "maitojuoma"];
  for (const word of specialWords) {
    const sourceHas = sourceText.includes(word);
    const targetHas = targetText.includes(word);
    if (!sourceHas && targetHas) return -9999;
  }

  let score = 0;

  // Tarkat sanasamat ensin: nämä painavat enemmän kuin tarjousprosentti tai halpa hinta.
  score += getExactWordScore(sourceName, targetName);

  // Brändi on vahva signaali. Coca-Cola ei saa vaihtua Pepsiin eikä päinvastoin.
  score += getBrandMatchScore(sourceName, targetName);

  // Private label / edullisen oman merkin logiikka:
  // Coop/Rainbow/Xtra/Kotimaista vastaa K-ryhmässä yleensä paremmin Pirkka/K-Menua kuin premium-brändejä.
  if (sourceIsValueBrand && targetIsKOwnBrand) score += 32;
  if (sourceIsValueBrand && targetIsPremiumBrand) score -= 18;
  if (sourceIsValueBrand && targetIsSOwnBrand) score += 8;

  // Koko/paino tulee ennen hintaa: 1 l maito ei ole sama kuin 2 dl maitojuoma.
  score += getSizeMatchScore(sourceName, targetName);

  [
    "maito",
    "rasvaton",
    "kevyt",
    "täysmaito",
    "cola",
    "zero",
    "oivariini",
    "juusto",
    "jauheliha",
    "tortilla",
    "chips",
    "sipsi",
    "rahka",
    "kana",
    "kahvi",
    "kananmuna",
    "kananmunia",
    "munat",
    "laktoositon",
    "luomu",
    "kalapuikko",
    "kalapuikot",
    "kalafile",
    "kalapalat",
  ].forEach((word) => {
    const sourceHas = hasExactNormalizedWord(sourceName, word) || sourceText.includes(normalize(word));
    const targetHas = hasExactNormalizedWord(targetName, word) || targetText.includes(normalize(word));
    if (sourceHas && targetHas) score += 18;
    if (sourceHas && !targetHas) score -= 38;
  });

  return score;
}


export function scoreDirectQueryNameMatch(query: string, productName: string) {
  const queryText = normalize(query);
  const nameText = normalize(productName);

  if (!queryText || !nameText) return 0;

  let score = 0;

  // Tärkein hakusääntö:
  // jos käyttäjän hakusana löytyy tuotteen nimestä, tuote kuuluu listan kärkeen.
  // Esim. "cola" => Coca-Cola / Pirkka Cola ennen Pepsiä.
  if (nameText === queryText) score += 900;
  else if (nameText.startsWith(queryText)) score += 720;
  else if (nameText.includes(queryText)) score += 560;

  const queryWords = getNormalizedWords(query)
    .filter((word) => word.length > 2)
    .filter((word) => !["ja", "tai", "the", "with"].includes(word));

  if (queryWords.length > 0) {
    const matchingWords = queryWords.filter((word) =>
      hasExactNormalizedWord(productName, word) || nameText.includes(word)
    );

    if (matchingWords.length === queryWords.length) score += 320;
    else if (matchingWords.length > 0) score += matchingWords.length * 120;

    const firstWord = queryWords[0];
    if (firstWord && (hasExactNormalizedWord(productName, firstWord) || nameText.includes(firstWord))) {
      score += 220;
    }
  }

  return score;
}


export type ScoredProduct = {
  product: Product;
  score: number;
  categoryConfidence: number;
  preferredSizeScore: number;
  nonFoodPenalty: number;
};

export function getProductSearchText(product: Product) {
  return normalize(`${product.name} ${product.brandName || ""} ${product.category || ""}`);
}

export function getPreferredSizeScore(intent: SearchIntent, product: Product) {
  const size = parseMetricSize(product.name);
  if (!intent.preferredSizes?.length) return 0;

  // Jos tuotteesta ei saada kokoa, älä rankaise kovaa. Kaikissa lähteissä koko ei ole nimessä.
  if (!size) return 0;

  let bestScore = 0;
  for (const preferredSize of intent.preferredSizes) {
    if (size.unitGroup !== preferredSize.unitGroup) continue;

    const targetMidpoint = (preferredSize.min + preferredSize.max) / 2;
    const distanceRatio = Math.abs(size.amount - targetMidpoint) / targetMidpoint;

    if (size.amount >= preferredSize.min && size.amount <= preferredSize.max) {
      bestScore = Math.max(bestScore, preferredSize.boost + Math.max(0, 24 - distanceRatio * 50));
    } else if (distanceRatio <= 0.25) {
      bestScore = Math.max(bestScore, Math.round(preferredSize.boost * 0.35));
    }
  }

  if (bestScore > 0) return bestScore;

  // Selvästi väärät minikoot pois kärjestä, mutta ei hard rejectiä.
  if (size.unitGroup === "volume" && size.amount < 250) return -70;
  if (size.unitGroup === "weight" && size.amount < 100) return -70;

  return 0;
}


export function looksLikeNonFoodProduct(product: Product) {
  const text = getProductSearchText(product);

  const nonFoodSignals = [
    "iholle",
    "iholle ja",
    "iho",
    "ihon",
    "kasvo",
    "kasvoille",
    "huuli",
    "huulikiilto",
    "huulipuna",
    "ripsiväri",
    "ripsivari",
    "meikki",
    "meikinpoisto",
    "kosmetiikka",
    "arville",
    "arpi",
    "hoitava öljy",
    "hoitava oljy",
    "kuivalle iholle",
    "hiusöljy",
    "hiusoljy",
    "hiuksille",
    "vartaloöljy",
    "vartalooljy",
    "hierontaöljy",
    "hierontaoljy",
    "öljypohjainen",
    "oljypohjainen",
    "moottoriöljy",
    "moottorioljy",
    "voiteluöljy",
    "voiteluoljy",
  ];

  const foodSignals = [
    "ruokaöljy",
    "ruokaoljy",
    "rypsiöljy",
    "rypsioljy",
    "rapsiöljy",
    "rapsioljy",
    "oliiviöljy",
    "oliivioljy",
    "auringonkukkaöljy",
    "auringonkukkaoljy",
    "paistoöljy",
    "paistooljy",
    "seesamiöljy",
    "seesamioljy",
    "avokadoöljy",
    "avokadooljy",
    "salaattiöljy",
    "salaattioljy",
    "leivonta",
    "paistamiseen",
    "elintarvike",
  ];

  return hasAnyToken(text, nonFoodSignals) && !hasAnyToken(text, foodSignals);
}

export function getGroceryNonFoodPenalty(query: string, product: Product) {
  const queryText = normalize(query);
  const productText = getProductSearchText(product);

  if (!looksLikeNonFoodProduct(product)) return 0;

  // Kun käyttäjä hakee ruokakaupan geneeristä ydintuotetta kuten "öljy",
  // kosmetiikan ja muun ei-ruoan ei pidä nousta kärkeen vain siksi että nimi sisältää saman sanan.
  const groceryCoreQuery = hasAnyToken(queryText, [
    "öljy",
    "oljy",
    "maito",
    "piimä",
    "piima",
    "kahvi",
    "cola",
    "juusto",
    "jogurtti",
    "jogurt",
    "pasta",
    "riisi",
    "leipä",
    "leipa",
    "kana",
    "jauheliha",
    "ranskanperuna",
    "ranskanperunat",
  ]);

  if (!groceryCoreQuery) return -120;
  if (productText.includes(queryText)) return -1400;
  return -900;
}

export function isWrongMilkSearchProduct(product: Product) {
  const text = getProductSearchText(product);

  const wrongMilkSignals = [
    "rasvaseos",
    "rasvasekoite",
    "rasvasekoitus",
    "maitorahka",
    "rahka",
    "kerma",
    "ruokakerma",
    "kuohukerma",
    "vispikerma",
    "jogurtti",
    "jogurt",
    "piimä",
    "piima",
    "raejuusto",
    "juusto",
    "voi",
    "levite",
    "margariini",
    "kaakao",
    "vanukas",
    "maitojauhe",
    "maitokahvijuoma",
    "latte",
    "cappuccino",
    "proteiinijuoma",
    "maitojuoma",
    "kondensoitu",
  ];

  // Brändinimi kuten "Maitokolmion" ei vielä tee tuotteesta maitoa.
  if (hasAnyToken(text, wrongMilkSignals)) return true;

  return false;
}

export function hasStrongMilkSignal(product: Product) {
  const text = getProductSearchText(product);

  return hasAnyToken(text, [
    "kevytmaito",
    "rasvaton maito",
    "rasvatonmaito",
    "täysmaito",
    "taysmaito",
    "ykkösmaito",
    "ykkosmaito",
    "laktoositon maito",
    "luomu maito",
    "maito 1l",
    "maito 1 l",
    "maito 1,5l",
    "maito 1,5 l",
    "maitojuoma 1l", // pieni signaali vain jos muut väärät signaalit eivät osu
  ]) || /maito\s+(1|1[,.]5|2)\s?l/.test(text);
}

export function getCategoryConfidence(intent: SearchIntent, product: Product) {
  if (intent.category === "generic") return 0;

  const text = getProductSearchText(product);
  let confidence = 0;

  if (intent.requiredAny?.length && hasAnyToken(text, intent.requiredAny)) confidence += 95;
  if (intent.preferredAny?.length && hasAnyToken(text, intent.preferredAny)) confidence += 38;
  if (intent.bannedAny?.length && hasAnyToken(text, intent.bannedAny)) confidence -= 180;

  if (intent.category === "milk") {
    if (!isBadNormalResult(product, "maito")) confidence += 120;
    if (hasStrongMilkSignal(product)) confidence += 95;
    if (hasAnyToken(text, ["kevytmaito", "rasvaton", "täysmaito", "taysmaito", "ykkösmaito", "ykkosmaito", "maito 1l", "maito 1 l"])) confidence += 55;
    if (isWrongMilkSearchProduct(product)) confidence -= 360;
    if (hasAnyToken(text, ["maitojuoma", "proteiinijuoma", "latte", "kaakao", "maitojauhe", "rasvaseos", "rasvasekoite"])) confidence -= 220;
  }

  if (intent.category === "buttermilk") {
    if (hasAnyToken(text, ["piimä", "piima"])) confidence += 180;
    if (hasAnyToken(text, ["rasvaton", "laktoositon"])) confidence += 35;
    if (hasAnyToken(text, ["maito", "kerma", "jogurtti", "jogurt", "rahka", "juusto", "raejuusto", "kaakao", "maitojuoma", "proteiinijuoma"])) confidence -= 240;
  }


  if (intent.category === "cooking_oil") {
    if (hasAnyToken(text, ["ruokaöljy", "ruokaoljy", "rypsiöljy", "rypsioljy", "rapsiöljy", "rapsioljy", "oliiviöljy", "oliivioljy", "auringonkukkaöljy", "auringonkukkaoljy", "öljy", "oljy"])) confidence += 120;
    if (hasAnyToken(text, ["ruokaöljy", "ruokaoljy", "rypsiöljy", "rypsioljy", "rapsiöljy", "rapsioljy", "oliiviöljy", "oliivioljy"])) confidence += 85;
    if (looksLikeNonFoodProduct(product)) confidence -= 900;
  }

  if (intent.category === "coffee") {
    if (isClearlyCoffeeProduct(product.name)) confidence += 125;
    if (hasStrongCoffeeSignal(product.name)) confidence += 60;
    if (isCoffeeAccessory(product.name)) confidence -= 260;
  }

  if (intent.category === "cola") {
    if (isClearlyColaProduct(product.name)) confidence += 135;
    else confidence -= 260;

    // Käyttäjän "cola"-haku tarkoittaa ensisijaisesti cola-nimisiä tuotteita.
    // Pepsi saa edelleen näkyä, mutta vasta Cola-nimisten jälkeen.
    if (hasAnyToken(text, ["coca-cola", "coca cola", "cola"])) confidence += 85;
    if (hasAnyToken(text, ["pepsi", "pepsi max"]) && !hasAnyToken(normalize(product.name), ["cola"])) confidence -= 20;
  }

  return confidence;
}


export function getImportantQueryWordsForStrictMatch(query: string) {
  const genericWords = new Set([
    "tuote",
    "tuotteet",
    "pakkaus",
    "pkt",
    "kpl",
    "pl",
    "tlk",
    "plo",
    "pullo",
    "virvoitusjuoma",
    "juoma",
    "kokonainen",
    "tuore",
    "pakaste",
  ]);

  return getNormalizedWords(query)
    .filter((word) => word.length > 2)
    .filter((word) => !genericWords.has(word))
    .filter((word) => !/^\d+$/.test(word));
}

export function getStrictMultiWordMatchScore(query: string, product: Product) {
  const words = getImportantQueryWordsForStrictMatch(query);
  if (words.length < 2) return 0;

  const text = getProductSearchText(product);
  let score = 0;
  let missing = 0;

  for (const word of words) {
    if (hasExactNormalizedWord(product.name, word) || text.includes(word)) {
      score += 34;
    } else {
      missing += 1;
      score -= 105;
    }
  }

  // Moniosaisissa hauissa kuten "broilerin jauheliha" tai
  // "coca cola zero 1,5l" tärkeiden sanojen pitää pysyä mukana.
  // Muuten hakukone saa nostaa väärän alaryhmän kärkeen.
  if (missing === 0) score += 140;
  if (missing >= 2) score -= 180;

  return score;
}

export function scoreBaseNormalResult(query: string, product: Product) {
  const intent = detectSearchIntent(query);
  const queryText = normalize(query);
  const productText = getProductSearchText(product);
  const nameText = normalize(product.name);
  const queryWords = getNormalizedWords(query).filter((word) => word.length > 1);

  let score = 0;

  score += scoreDirectQueryNameMatch(query, product.name);
  score += getStrictMultiWordMatchScore(query, product);

  if (productText === queryText) score += 140;
  if (nameText.startsWith(queryText)) score += 90;
  if (productText.includes(queryText)) score += 65;

  for (const word of queryWords) {
    if (hasExactNormalizedWord(product.name, word)) score += 24;
    else if (productText.includes(word)) score += 10;
    else score -= 7;
  }

  score += getCategoryConfidence(intent, product);
  score += getPreferredSizeScore(intent, product);

  if (intent.preferredBrands?.length && hasAnyBrand(nameText, intent.preferredBrands)) score += 22;
  if (intent.ownBrandFriendly && isValueBrandProduct(product.name)) score += 16;

  if (isBadNormalResult(product, query)) score -= intent.category === "generic" ? 70 : 120;

  score += getGroceryNonFoodPenalty(query, product);

  const price = getProductPrice(product);
  if (price > 0) score -= Math.min(18, price / 1000);

  return score;
}

export function scoreMilkProduct(query: string, product: Product) {
  let score = scoreBaseNormalResult(query, product);
  const text = getProductSearchText(product);
  const size = parseMetricSize(product.name);

  if (isBadNormalResult(product, "maito")) score -= 260;
  if (isWrongMilkSearchProduct(product)) score -= 650;
  if (hasStrongMilkSignal(product)) score += 150;
  if (size?.unitGroup === "volume" && size.amount >= 900 && size.amount <= 1100) score += 90;
  if (size?.unitGroup === "volume" && size.amount >= 1400 && size.amount <= 2100) score += 35;
  if (size?.unitGroup === "volume" && size.amount < 500) score -= 85;

  if (hasAnyToken(text, ["kevytmaito", "rasvaton", "täysmaito", "taysmaito", "ykkösmaito", "ykkosmaito"])) score += 55;
  if (hasAnyToken(text, ["kauramaito", "soijamaito", "mantelimaito"]) && !hasAnyToken(normalize(query), ["kaura", "soija", "manteli"])) score -= 45;

  return score;
}

export function scoreCoffeeProduct(query: string, product: Product) {
  let score = scoreBaseNormalResult(query, product);
  const text = getProductSearchText(product);
  const size = parseMetricSize(product.name);

  if (!isClearlyCoffeeProduct(product.name)) score -= 320;
  if (hasStrongCoffeeSignal(product.name)) score += 85;
  if (isCoffeeAccessory(product.name)) score -= 420;
  if (size?.unitGroup === "weight" && size.amount >= 400 && size.amount <= 550) score += 85;
  if (size?.unitGroup === "weight" && size.amount < 100) score -= 95;
  if (hasAnyToken(text, ["suodatinkahvi", "suodatinjauhatus", "jauhettu", "jauhatus"])) score += 45;

  return score;
}

export function scoreColaProduct(query: string, product: Product) {
  let score = scoreBaseNormalResult(query, product);
  const text = getProductSearchText(product);
  const size = parseMetricSize(product.name);

  if (!isClearlyColaProduct(product.name)) score -= 360;
  if (hasAnyToken(text, ["coca-cola", "coca cola"])) score += 110;
  if (hasAnyToken(text, ["cola"])) score += 90;
  if (hasAnyToken(text, ["pepsi", "pepsi max"]) && normalize(query).includes("cola")) score -= 35;
  const querySize = parseMetricSize(query);
  if (querySize?.unitGroup === "volume" && size?.unitGroup === "volume") {
    const sizeRatio = Math.abs(querySize.amount - size.amount) / Math.max(querySize.amount, size.amount);
    if (sizeRatio <= 0.04) score += 260;
    else if (sizeRatio <= 0.16) score += 80;
    else score -= 180;
  }

  if (size?.unitGroup === "volume" && size.amount >= 1400 && size.amount <= 1600) score += 70;
  if (size?.unitGroup === "volume" && size.amount >= 300 && size.amount <= 550) score += querySize ? 0 : 35;
  if (size?.unitGroup === "volume" && size.amount < 250) score -= 80;

  return score;
}

export function isClearlyButtermilkProduct(product: Product) {
  const name = normalize(product.name);

  // Leipä ja leivonnaiset voivat sisältää sanan piimä raaka-aineena/nimessä,
  // mutta eivät ole piimätuotteita.
  if (hasAnyToken(name, [
    "piimälimppu",
    "piimalimppu",
    "piimäsämpylä",
    "piimasampyla",
    "limppu",
    "sämpylä",
    "sampyla",
    "leipä",
    "leipa",
  ])) return false;

  // Hyväksy piimä itsenäisenä sanana sekä yhdysmerkin jälkeen (esim. AB-piimä),
  // mutta älä pelkkää yhdyssanan alkua kuten piimälimppu.
  return /(^|[\s-])piim(?:ä|a)(?=$|[\s,.;:()\d])/u.test(name);
}

export function scoreButtermilkProduct(query: string, product: Product) {
  let score = scoreBaseNormalResult(query, product);
  const text = getProductSearchText(product);
  const size = parseMetricSize(product.name);

  if (hasAnyToken(text, ["piimä", "piima"])) score += 220;
  if (!hasAnyToken(text, ["piimä", "piima"])) score -= 320;
  if (hasAnyToken(text, ["maito", "kerma", "jogurtti", "jogurt", "rahka", "juusto", "raejuusto", "kaakao", "maitojuoma", "proteiinijuoma"])) score -= 260;
  if (size?.unitGroup === "volume" && size.amount >= 900 && size.amount <= 1100) score += 90;
  if (size?.unitGroup === "volume" && size.amount < 500) score -= 85;

  return score;
}


export function scoreCookingOilProduct(query: string, product: Product) {
  let score = scoreBaseNormalResult(query, product);
  const text = getProductSearchText(product);
  const size = parseMetricSize(product.name);

  if (looksLikeNonFoodProduct(product)) score -= 1400;
  if (hasAnyToken(text, ["ruokaöljy", "ruokaoljy", "rypsiöljy", "rypsioljy", "rapsiöljy", "rapsioljy", "oliiviöljy", "oliivioljy", "auringonkukkaöljy", "auringonkukkaoljy"])) score += 170;
  if (hasAnyToken(text, ["paistamiseen", "leivonta", "salaatti", "extra virgin", "neitsytoliivi"])) score += 35;
  if (size?.unitGroup === "volume" && size.amount >= 400 && size.amount <= 1000) score += 55;
  if (size?.unitGroup === "volume" && size.amount < 150) score -= 55;

  return score;
}

export function scoreCategorySpecificResult(query: string, product: Product) {
  const intent = detectSearchIntent(query);

  if (intent.category === "milk") return scoreMilkProduct(query, product);
  if (intent.category === "buttermilk") return scoreButtermilkProduct(query, product);
  if (intent.category === "cooking_oil") return scoreCookingOilProduct(query, product);
  if (intent.category === "coffee") return scoreCoffeeProduct(query, product);
  if (intent.category === "cola") return scoreColaProduct(query, product);

  return scoreBaseNormalResult(query, product);
}

export function scoreNormalSResult(query: string, product: Product) {
  return scoreCategorySpecificResult(query, product);
}

export function rankProductResultsByRelevanceAndPrice<T extends Product>(
  query: string,
  products: T[],
  priceOf: (product: T) => number,
): T[] {
  // The normal product picker is always cheapest-first AFTER hard semantic
  // filtering. RankNormalSearchResults provides the relevance tie-break order,
  // but must never group provider queries/brands ahead of a cheaper match.
  return rankNormalSearchResults(query, products, priceOf)
    // A single shared product-identity decision prevents mobile from accepting
    // ingredient-flavoured meals, beverages or nonfood that desktop rejects.
    .filter((product) => desktopSearchDecision(query, { ...product, __price: priceOf(product) }).accepted)
    .filter((product) => Number.isFinite(priceOf(product)) && priceOf(product) > 0)
    .sort((a, b) => comparePricedSearchResults(a, b, priceOf));
}

export function finalizeNormalSearchResults<T extends Product>(
  query: string,
  products: T[],
  priceOf: (product: T) => number,
  eanOf: (product: T) => string | undefined = product => product.ean,
  fallbackKeyOf: (product: T) => string = product => String(product.id),
): T[] {
  const seen = new Set<string>();
  return rankProductResultsByRelevanceAndPrice(query, products, priceOf).filter(product => {
    const ean = normalizeEan(eanOf(product));
    const key = isUsableEan(ean) ? `ean:${ean}` : `fallback:${fallbackKeyOf(product)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function comparePricedSearchResults<T extends { name: string; ean?: string; id?: number | string }>(
  a: T,
  b: T,
  priceOf: (product: T) => number,
): number {
  return priceOf(a) - priceOf(b)
    || normalize(a.name).localeCompare(normalize(b.name), "fi")
    || String(a.ean || "").localeCompare(String(b.ean || ""))
    || String(a.id ?? "").localeCompare(String(b.id ?? ""));
}

export function rankNormalSearchResults<T extends Product>(
  query: string,
  products: T[],
  priceOf: (product: T) => number = getProductPrice,
): T[] {
  const intent = detectSearchIntent(query);
  const queryIsEgg = intent.category === "egg" || isEggSearchTerm(query);

  function coreProductIntentRank(product: Product) {
    const words = getNormalizedWords(product.name);
    const text = getProductSearchText(product);

    if (intent.category === "buttermilk") {
      // Varsinainen piimätuote (myös esim. AB-piimä) ennen tuotteita,
      // joissa piimä esiintyy vain yhdyssanan/raaka-aineen osana.
      return isClearlyButtermilkProduct(product) ? 1 : 0;
    }

    if (intent.category === "ketchup") {
      // Tuoteryhmään kuuluva ketsuppi aina ennen pelkkää maku- tai ainesosamainintaa.
      return /ketsuppi|ketchup/.test(normalize(product.name)) ? 1 : 0;
    }

    if (intent.category === "milk") {
      // Hyväksy sekä erillinen "maito" että aidot maitotyypit kuten kevytmaito.
      // Väärät maitokontekstit (rahka, kerma, maitojuoma jne.) jäävät viimeisiksi.
      const hasMilkProductWord = words.some(
        (word) =>
          word === "maito" ||
          word === "kevytmaito" ||
          word === "täysmaito" ||
          word === "taysmaito" ||
          word === "ykkösmaito" ||
          word === "ykkosmaito" ||
          word === "luomumaito" ||
          word === "kauramaito" ||
          word === "soijamaito" ||
          word === "mantelimaito",
      );
      return hasMilkProductWord && !isWrongMilkSearchProduct(product) ? 1 : 0;
    }

    return 0;
  }

  return products
    .filter((product: T) => !comparisonProductType(query) || comparisonProductType(product.name) === comparisonProductType(query))
    .filter((product: T) => !isBadNormalResult(product, query) && productGroupGate(query, product.name))
    // Category evidence must be an actual product word, not a substring of
    // a manufacturer's name (e.g. Maitokolmio is not a milk product).
    // Accept whole words and meaningful compounds ending in the product noun.
    .filter((product: T) => {
      if (intent.category === "generic" || !intent.requiredAny?.length) return true;
      const words = getNormalizedWords(product.name);
      const candidates = [...intent.requiredAny, ...(intent.variants ?? [])]
        .flatMap((term) => getNormalizedWords(term))
        // Three-letter product nouns such as "voi" and "tee" are valid.
        .filter((term) => term.length >= 3);
      return candidates.some((term) => words.some((word) =>
        word === term || (word.length > term.length && word.endsWith(term))
      ));
    })
    .filter((product: T) => !queryIsEgg || isClearlyEggProduct(product.name))
    .map((product: T): ScoredProduct & { coreProductIntentRank: number; product: T } => ({
      product,
      score: scoreNormalSResult(query, product),
      categoryConfidence: getCategoryConfidence(intent, product),
      preferredSizeScore: getPreferredSizeScore(intent, product),
      nonFoodPenalty: getGroceryNonFoodPenalty(query, product),
      coreProductIntentRank: coreProductIntentRank(product),
    }))
    .sort((a, b) => {
      // Geneerisissä maito-/piimähauissa aito tuotetyyppi ratkaisee ennen
      // substring-osumaa. Näin esim. piimä-sanan sisältävä muu tuote ei nouse
      // varsinaisten piimien joukkoon.
      const coreIntentDifference = b.coreProductIntentRank - a.coreProductIntentRank;
      if (coreIntentDifference !== 0) return coreIntentDifference;

      const scoreDifference = b.score - a.score;
      if (Math.abs(scoreDifference) > 8) return scoreDifference;

      // Tasatilanteissa aito tuoteryhmä ja normaali pakkauskoko voittavat halvimman hinnan.
      const categoryDifference = b.categoryConfidence - a.categoryConfidence;
      if (Math.abs(categoryDifference) > 20) return categoryDifference;

      const sizeDifference = b.preferredSizeScore - a.preferredSizeScore;
      if (Math.abs(sizeDifference) > 8) return sizeDifference;

      // Ei-ruokatuotteet jätetään ruokahakujen viimeisiksi, vaikka nimessä olisi täsmäosuma.
      const nonFoodDifference = b.nonFoodPenalty - a.nonFoodPenalty;
      if (Math.abs(nonFoodDifference) > 100) return nonFoodDifference;

      // Cheapest comparable product wins only after semantic relevance,
      // category, size and non-food checks have been applied. Missing prices
      // are always placed after priced results.
      const ap = priceOf(a.product);
      const bp = priceOf(b.product);
      const comparableA = Number.isFinite(ap) && ap > 0 ? ap : Number.POSITIVE_INFINITY;
      const comparableB = Number.isFinite(bp) && bp > 0 ? bp : Number.POSITIVE_INFINITY;
      if (comparableA === comparableB) return 0;
      return comparableA - comparableB;
    })
    .map(({ product }) => product);
}


export function isNonFoodOffer(offer: ZiiplyOffer) {
  const text = normalize(`${offer.offer.item.name} ${offer.offer.item.category || ""}`);
  const blocked = [
    "lumene",
    "klassikko",
    "kasvovoide",
    "päivävoide",
    "paivavoide",
    "voide",
    "kosteuttava",
    "hoitava",
    "ihonhoito",
    "kosmetiikka",
    "meikki",
    "huulirasva",
    "lip balm",
    "moira",
    "pigment",
    "sieniliina",
    "siivous",
    "leivinpaperi",
    "kukka",
    "kimppu",
    "tulppaani",
    "ruusu",
    "shampoo",
    "saippua",
    "deodorantti",
    "hammastahna",
    "hammasharja",
    "wc paperi",
    "talouspaperi",
    "pesuaine",
    "pyykinpesu",
    "roskapussi",
    "laastari",
    "vitamiini",
    "ravintolisa",
    "ravintolisä",
  ];
  return blocked.some((word) => text.includes(normalize(word)));
}

export function isBadNormalResult(product: Product, query: string) {
  const normalizedQuery = normalize(query);
  const normalizedName = normalize(product.name);
  const category = normalize(product.category || "");
  const productText = `${normalizedName} ${category}`;

  // Shared product-group validation for all normal searches and offer searches.
  const intentCategory = detectSearchIntent(query).category;
  if (intentCategory === "butter") {
    // A butter search is for butter itself, never butter-flavoured snacks,
    // spreads, ready meals or personal-care products.
    if (!/(?:^|[\s-])(?:voi|meijerivoi)(?:$|[\s-])/.test(normalizedName)) return true;
    if (/(?:voitäyte|voitäytte|voiherkku|kasvovoi|vartalovoi|hiusvoi|voide|pullapitko|leivonnainen|margariini|flora|levite|sips|chips|perunalast|maissikakku|napostel|kastike|mauste|marinad|perunat|snack)/.test(normalizedName)) return true;
    if (/(?:kosmetiikka|hygienia|leipomo|leivonnaiset|sips|napostel|perunalast)/.test(category)) return true;
  }
  if (intentCategory === "meat" && /jauheliha/.test(normalizedQuery)) {
    if (!/jauheliha/.test(normalizedName) || /(?:lastenateria|lastenruoka|piltti|kastike|perunasose|spagetti|lasagne|ateria|keitto|pizza|pitsa|mauste)/.test(normalizedName)) return true;
  }
  if (intentCategory === "soft_drink") {
    if (!/(?:virvoitusjuoma|limsa|limu|cola|coca-cola|pepsi|fanta|sprite|jaffa|7up|7-up|pommac|schweppes|mountain dew|dr pepper)/.test(normalizedName)) return true;
    if (/(?:karkki|makeinen|pastilli|purukumi|jaatelo|sorbet|siirappi|energiajuoma|olut|lonkero|alkohol|keksi|suklaa|kastike|jogurtti|rahka)/.test(normalizedName)) return true;
    if (/(?:makeis|kark|leipom|maito|liha|pakaste|alkohol)/.test(category)) return true;
  }

  if (normalizedQuery.includes("jauheliha") && !productText.includes("jauheliha")) return true;
  if ((normalizedQuery.includes("jogurtti") || normalizedQuery.includes("jogurt")) && /(?:kastike|kuorrute|myslipatukka|patukka)/.test(normalizedName)) return true;

  const queryIsMilk = intentCategory === "milk" || hasAnyToken(normalizedQuery, ["maito", "kevytmaito", "rasvaton maito", "täysmaito", "taysmaito"]);
  // Exact fat-content variants must reject different real milk types.
  // Keep the generic 'maito' query broad enough for all accepted milks.
  const requestedMilkType = comparisonProductType(query);
  if (requestedMilkType && comparisonProductType(product.name) !== requestedMilkType) return true;
  if (queryIsMilk) {
    const positiveMilkSignals = [
      "maito",
      "kevytmaito",
      "rasvaton maito",
      "rasvaton",
      "täysmaito",
      "taysmaito",
      "ykkösmaito",
      "ykkosmaito",
      "luomumaito",
      "kauramaito",
      "soijamaito",
      "mantelimaito",
      "laktoositon maito",
    ];

    const forbiddenMilkContext = [
      "maitorahka",
      "rasvaseos",
      "rasvasekoite",
      "rasvasekoitus",
      "rahka",
      "kuohukerma",
      "kerma",
      "ruokakerma",
      "vispikerma",
      "raejuusto",
      "jogurtti",
      "jogurt",
      "vanukas",
      "jäätelö",
      "jaatelo",
      "maitosuklaa",
      "suklaa",
      "kondensoitu",
      "maitohappo",
      "kaakao",
      "keksi",
      "liima",
      "ravintolisä",
      "ravintolisa",
      "patukka",
      "konvehti",
      "maitojuoma",
      "maitokahvijuoma",
      "latte",
      "cafe",
      "proteiinijuoma",
      "proteiini",
      "maito-kahvijauhe",
      "maitokahvijauhe",
      "maitojauhe",
      "pullotutti",
      "tutti",
      "cappuccino",
    ];

    if (!hasAnyToken(normalizedName, positiveMilkSignals)) return true;
    if (hasAnyToken(productText, forbiddenMilkContext)) return true;
    // Reject adjacent dairy categories by product name, not category metadata:
    // store category paths may legitimately contain "maidot-ja-piimat".
    if (hasAnyToken(normalizedName, ["äidinmaidonkorvike", "aidinmaidonkorvike", "vieroitusvalmiste", "vierotusvalmiste", "piimä", "piima", "maitopirtelö", "maitopirtelo"])) return true;
  }

  if (detectSearchIntent(query).category === "ketchup" &&
      !/ketsuppi|ketchup/.test(normalizedName)) return true;

  const queryIsCoffee = isCoffeeSearchTerm(normalizedQuery) || normalizedQuery.includes("juhla mokka");
  if (queryIsCoffee) {
    if (!isClearlyCoffeeProduct(product.name)) return true;
  }

  const queryIsCola = hasAnyToken(normalizedQuery, ["cola", "coca-cola", "coca cola", "pepsi", "kokis"]);
  // A cola-flavoured product, cocktail or sports shot is not a cola soda.
  // Reject by product identity, never by score alone.
  if (queryIsCola && /(?:colada|mocktail|pre[ -]?workout|workout|shot|mehujaa|mehujää|jaatelo|jäätelö|limonadijää)/.test(normalizedName)) return true;
  if (queryIsCola) {
    if (!isClearlyColaProduct(product.name)) return true;
    if (isDifferentColaBrand(query, product.name)) return true;
  }

  const queryIsEgg = isEggSearchTerm(normalizedQuery);
  if (queryIsEgg) {
    if (!isClearlyEggProduct(product.name)) return true;
  }

  if (normalizedQuery.includes("jogurtti") || normalizedQuery.includes("jogurt")) {
    const targetIsYogurt = hasAnyToken(normalizedName, ["jogurtti", "jogurt"]);
    const forbiddenWords = hasAnyToken(productText, ["rahka", "vanukas", "juoma", "proteiinijuoma", "raejuusto", "tuorejuusto", "jäätelö", "jaatelo"]);
    if (!targetIsYogurt || forbiddenWords) return true;
  }

  if (normalizedQuery.replace(/\bjuustoportti(?:n)?\b/g, " ").includes("juusto")) {
    // Brand names such as Juustoportti must not qualify unrelated foods as cheese.
    const productTypeName = normalizedName.replace(/\bjuustoportti(?:n)?\b/g, " ").trim();
    const targetIsCheese = hasAnyToken(productTypeName, ["juusto", "edam", "emmental", "gouda", "oltermanni"]);
    const forbiddenWords = hasAnyToken(`${productTypeName} ${category}`, ["juustodippi", "dippi", "nacho", "kastike"]);
    if (!targetIsCheese || forbiddenWords) return true;
  }

  return false;
}

export function findArea(value: string) {
  const q = normalize(value);
  return AREAS.find((area) => area.aliases.some((alias) => normalize(alias) === q || q.includes(normalize(alias))));
}

export function storeText(store: StoreSearchItem) {
  return normalize(`${store.name || ""} ${store.chain || ""} ${store.city || ""} ${store.postalCode || ""}`);
}

export function isPrisma(store: StoreSearchItem) {
  const text = storeText(store);
  return store.type === "S" && text.includes("prisma");
}

export function isKCitymarket(store: StoreSearchItem) {
  const text = storeText(store);
  return store.type === "K" && (text.includes("k-citymarket") || text.includes("kcitymarket"));
}

export function isSLocalStore(store: StoreSearchItem) {
  const text = storeText(store);
  return (
    store.type === "S" &&
    !text.includes("prisma") &&
    (text.includes("s-market") ||
      text.includes("smarket") ||
      text.includes("sale") ||
      text.includes("alepa"))
  );
}

export function isKLocalStore(store: StoreSearchItem) {
  const text = storeText(store);
  return (
    store.type === "K" &&
    !text.includes("k-citymarket") &&
    !text.includes("kcitymarket") &&
    (text.includes("k-supermarket") ||
      text.includes("ksupermarket") ||
      text.includes("k-market") ||
      text.includes("kmarket"))
  );
}

export function pickStore(stores: StoreSearchItem[], predicate: (store: StoreSearchItem) => boolean) {
  return stores.find(predicate);
}

export function offerToProduct(item: ZiiplyOffer): Product {
  return {
    id: Number(`${item.chain === "S" ? 1 : 2}${item.offer.item.id}`),
    name: fixText(item.offer.item.name),
    ean: item.offer.item.ean,
    
    pictureUrl: item.offer.item.pictureUrl,
    category: item.offer.item.category,
    price: item.offer.storeItem?.price || 0,
    storeItems: [{ price: item.offer.storeItem?.price || 0 }],
  };
}

export type ScoredOfferResult = {
  item: ZiiplyOffer;
  score: number;
  directHit: boolean;
};

export function scoreOfferForTerm(term: string, item: ZiiplyOffer): { score: number; directHit: boolean } {
  const product = offerToProduct(item);
  const productText = getProductSearchText(product);
  const queries = getNormalSearchQueries(term);
  const directHit = queries.some((query) => {
    const normalizedQuery = normalize(query);
    return Boolean(normalizedQuery) && productText.includes(normalizedQuery);
  });

  const intent = detectSearchIntent(term);
  const categoryConfidence = getCategoryConfidence(intent, product);
  const preferredSizeScore = getPreferredSizeScore(intent, product);
  const nonFoodPenalty = getGroceryNonFoodPenalty(term, product);
  const baseScore = scoreCategorySpecificResult(term, product);

  let score = baseScore + categoryConfidence * 0.7 + preferredSizeScore * 0.5 + nonFoodPenalty;

  // Tarjousbackend pysyy ennallaan, mutta tarjouslistan relevanssi seuraa nyt samaa
  // intentti-, tuoteryhmä-, koko- ja ei-ruoka-logiikkaa kuin normaali tuotteenhaku.
  if (isNonFoodOffer(item)) score -= 1600;
  if (isBadNormalResult(product, term)) score -= 650;
  if (isHardRejectedAlternative(term, product.name)) score -= 900;

  // Jos tarjouksen nimi ei osu yhteenkään normaalihaun laajennettuun queryyn,
  // sen pitää todistaa relevanssinsa category confidencella tai korkealla scorerilla.
  if (!directHit && categoryConfidence < 70 && baseScore < 120) score -= 900;

  return { score, directHit };
}

export function rankOfferSearchResults(offers: ZiiplyOffer[], terms: string[]) {
  const searchTerms = terms.map((term) => term.trim()).filter(Boolean);
  if (searchTerms.length === 0) return [];

  return offers
    .map((item): ScoredOfferResult => {
      const best = searchTerms
        .map((term) => scoreOfferForTerm(term, item))
        .sort((a, b) => b.score - a.score)[0];

      return {
        item,
        score: best?.score ?? -9999,
        directHit: best?.directHit ?? false,
      };
    })
    .filter(({ score, directHit }) => directHit || score > 120)
    .sort((a, b) => {
      const scoreDifference = b.score - a.score;
      if (Math.abs(scoreDifference) > 12) return scoreDifference;

      const priceDifference = (a.item.offer.storeItem?.price || 0) - (b.item.offer.storeItem?.price || 0);
      if (priceDifference !== 0) return priceDifference;

      return (b.item.offer.discountPercent || 0) - (a.item.offer.discountPercent || 0);
    })
    .map(({ item }) => item);
}

export function convertKProductToProduct(product: KProduct): Product {
  const stableIdentity = String(product.ean || product.id || "").trim();
  const stableNumericId = stableIdentity
    ? stableIdentity.split("").reduce((hash, char) => ((hash * 31) + char.charCodeAt(0)) >>> 0, 7)
    : 0;

  return {
    // Keep the whole K identity in the hash. Truncating product.id to its first
    // 9 digits can collapse distinct K variants into the same normal-search row.
    id: stableNumericId || Date.now(),
    name: fixText(product.name),
    // Preserve K/Ruoanhinta GTIN. Without this the product identity is lost
    // when a KProduct is converted for comparison/cart rendering.
    ean: product.ean,
    brandName: product.brandName,
    pictureUrl: product.pictureUrl,
    price: product.price,
    priceAmountUnit: product.priceAmountUnit ?? "cent",
    comparisonPriceAmountUnit: product.comparisonPriceAmountUnit ?? product.priceAmountUnit ?? "cent",
    storeItems: [{ price: product.price }],
  };
}

export function getPrimaryBrand(name: string) {
  const text = normalize(name);

  const brandGroups = [
    "juhla mokka",
    "coca-cola",
    "coca cola",
    "pepsi",
    "valio",
    "arla",
    "atria",
    "hk",
    "snellman",
    "saarioinen",
    "findus",
    "pirkka",
    "k-menu",
    "k menu",
    "coop",
    "rainbow",
    "xtra",
    "kotimaista",
    "suomalainen",
  ];

  return brandGroups.find((brand) => text.includes(normalize(brand))) || "";
}

export function isAllowedByQualityMode(
  sourceName: string,
  candidateName: string,
  qualityMode: QualityMode,
  chainKey?: "s" | "k",
  sourceBrandName?: string,
  candidateBrandName?: string,
) {
  // All quality modes must preserve explicitly requested milk type and attributes.
  if (comparisonProductType(sourceName) && !comparisonTypeCompatible(sourceName, candidateName)) return false;
  if (qualityMode === "cheapest") return true;

  const source = normalize(sourceName);
  const candidate = normalize(candidateName);

  const sourceBrand = sourceBrandName ? normalize(sourceBrandName) : getPrimaryBrand(sourceName);
  const candidateBrand = candidateBrandName ? normalize(candidateBrandName) : getPrimaryBrand(candidateName);

  const sourceOwnBrand = isValueBrandProduct(sourceName);
  const candidateOwnBrand = isValueBrandProduct(candidateName);

  if (qualityMode === "own_brands") {
    if (chainKey === "s") return hasAnyBrand(normalize(candidateBrandName || candidateName), S_OWN_BRANDS);
    if (chainKey === "k") return hasAnyBrand(normalize(candidateBrandName || candidateName), K_OWN_BRANDS);
    return candidateOwnBrand;
  }

  if (qualityMode === "keep_brands") {
    // "Sama brändi" must never silently degrade to "any brand".
    // Prefer explicit product brandName when available, then known brand names in product text.
    if (!sourceBrand) return false;
    return sourceBrand === candidateBrand;
  }

  if (qualityMode === "same_quality") {
    if (sourceOwnBrand) return candidateOwnBrand;

    const sourceIsPremium = isPremiumBrandProduct(sourceName) || Boolean(sourceBrand);
    const candidateIsCheapOwnBrand = candidateOwnBrand && !sourceOwnBrand;

    if (sourceIsPremium && candidateIsCheapOwnBrand) return false;

    if (hasAnyToken(source, ["coca-cola", "coca cola", "pepsi"])) {
      return hasAnyToken(candidate, ["coca-cola", "coca cola", "pepsi"]);
    }

    if (source.includes("juhla mokka")) {
      return candidate.includes("juhla mokka");
    }

    return true;
  }

  return true;
}

export function scoreQualityMode(
  sourceName: string,
  candidateName: string,
  qualityMode: QualityMode,
  chainKey?: "s" | "k",
  sourceBrandName?: string,
  candidateBrandName?: string,
) {
  if (!isAllowedByQualityMode(sourceName, candidateName, qualityMode, chainKey, sourceBrandName, candidateBrandName)) return -9999;

  const sourceBrand = sourceBrandName ? normalize(sourceBrandName) : getPrimaryBrand(sourceName);
  const candidateBrand = candidateBrandName ? normalize(candidateBrandName) : getPrimaryBrand(candidateName);

  let score = 0;

  if (qualityMode === "cheapest") {
    if (isValueBrandProduct(candidateName)) score += 8;
  }

  if (qualityMode === "own_brands") {
    if (isValueBrandProduct(candidateName)) score += 35;
  }

  if (qualityMode === "keep_brands") {
    if (sourceBrand && candidateBrand === sourceBrand) score += 50;
  }

  if (qualityMode === "same_quality") {
    if (sourceBrand && candidateBrand === sourceBrand) score += 28;
    if (isValueBrandProduct(sourceName) && isValueBrandProduct(candidateName)) score += 20;
    if (isPremiumBrandProduct(sourceName) && isPremiumBrandProduct(candidateName)) score += 14;
  }

  return score;
}

function isBreadComparisonCompatible(sourceName: string, candidateName: string): boolean {
  const source = normalize(sourceName);
  const candidate = normalize(candidateName);

  const breadType = (value: string) => {
    if (/\b(?:paahtoleip|paahtis)/.test(value)) return "paahtoleipa";
    if (/\bruisleip|\bruispal|\bjalkiuuni/.test(value)) return "ruisleipa";
    if (/\bnakkileip/.test(value)) return "nakkileipa";
    if (/\bsampyl/.test(value)) return "sampyla";
    if (/\bpatonk/.test(value)) return "patonki";
    if (/\bleip/.test(value)) return "leipa";
    return "";
  };

  const sourceType = breadType(source);
  if (!sourceType) return true;

  const candidateType = breadType(candidate);
  if (candidateType !== sourceType) return false;

  // Tuotteen nimessä ilmaistu olennainen leipäominaisuus säilytetään.
  // Esim. moniviljapaahtoleipä ei saa muuttua valkoiseksi paahtoleiväksi.
  for (const attribute of ["monivilja", "taysjyva", "kaura", "ruis"]) {
    if (new RegExp("\\b" + attribute).test(source) && !new RegExp("\\b" + attribute).test(candidate)) {
      return false;
    }
  }

  // Fresh produce must never match drinks, condiments or other processed products.
  const freshGroups: Record<string, RegExp> = {
    banaani: /\\bbanaani\\b/,
    omena: /\\bomena\\b/,
    appelsiini: /\\bappelsiini\\b/,
    kurkku: /\\bkurkku\\b/,
    peruna: /\\bperuna\\b/,
    paprika: /\\bpaprika\\b/,
    tomaatti: /\\btomaatti\\b/,
    porkkana: /\\bporkkana\\b/,
    paaryna: /\\bpaaryna\\b/,
    sipuli: /\\bsipuli\\b/,
  };
  const processedProduce = /\\b(mehu|juoma|jogurtti|majo|majoneesi|mauste|mausteseos|kastike|karkki|makeinen|sose|hillo|keitto|pyree|smoothie|limonadi|cola|tee|rahka|sipsi|chips|salaatinkastike)\\b/;
  const freshGroup = Object.keys(freshGroups).find((key) => freshGroups[key].test(source) && !processedProduce.test(source));
  if (freshGroup && (!freshGroups[freshGroup].test(candidate) || processedProduce.test(candidate))) return false;
  const sourceSize = parseMetricSize(sourceName);
  const candidateSize = parseMetricSize(candidateName);
  if (sourceSize && candidateSize && sourceSize.unitGroup === candidateSize.unitGroup) {
    const ratio = candidateSize.amount / sourceSize.amount;
    // Vastine saa olla hieman eri pakkauskokoa (esim. 500 g -> 525 g),
    // mutta ei täysin eri kokoluokan tuote.
    if (ratio < 0.8 || ratio > 1.2) return false;
  }

  return true;
}

export function pickBestSProduct(items: Product[], query: string, ean?: string) {
  const normalizedEan = normalizeEan(ean);
  const eanMatch = items.find((item) => isUsableEan(normalizedEan) && normalizeEan(item.ean) === normalizedEan && getProductPrice(item) > 0);
  if (eanMatch) return eanMatch;

  return items
    .filter((item) => getProductPrice(item) > 0)
    .filter((item) => !isHardRejectedAlternative(query, item.name))
    .filter((item) => isBreadComparisonCompatible(query, item.name))
    .filter((item) => !isBadNormalResult(item, query))
    .map((item) => ({ item, score: scoreNameMatch(query, item.name) }))
    .filter((x) => x.score > -100)
    .sort((a, b) => b.score - a.score || getProductPrice(a.item) - getProductPrice(b.item))[0]?.item;
}

function canUseKPriceTieBreaker(sourceName: string, targetName: string) {
  if (isHardRejectedKMatch(sourceName, targetName)) return false;

  const sourceSize = parseMetricSize(sourceName);
  const targetSize = parseMetricSize(targetName);
  if (sourceSize && targetSize) {
    if (sourceSize.unitGroup !== targetSize.unitGroup || sourceSize.amount !== targetSize.amount) return false;
  }

  const ignored = new Set(["coop", "xtra", "kotimaista", "suomalainen", "pirkka", "menu", "valio", "arla", "tuote", "pakattu", "laktoositon", "luomu", "kevyt"]);
  const sourceWords = getNormalizedWords(sourceName).filter(
    (word) => word.length >= 4 && !/^\d/.test(word) && !ignored.has(word)
  );
  const target = normalize(targetName);
  const sharedWords = sourceWords.filter((word) => target.includes(word));

  if (sourceSize && targetSize) return sharedWords.length >= 1;
  if (!sourceSize && !targetSize) return sharedWords.length >= 2;
  return false;
}

export function pickBestKProduct(items: KProduct[], query: string, ean?: string) {
  const normalizedEan = normalizeEan(ean);

  // Täsmä-EAN ratkaisee tuotteen identiteetin ENNEN nimisuodattimia.
  // Sama tuote ei saa pudota pois productGroupGate-/nimireject-säännöillä
  // vain siksi, että kaupan nimi/teksti poikkeaa lähtötuotteen nimestä.
  const exactEanMatch = items.find(
    (item) =>
      item.price > 0 &&
      isUsableEan(normalizedEan) &&
      normalizeEan(item.ean) === normalizedEan,
  );
  if (exactEanMatch) return exactEanMatch;

  // Vasta jos samaa EANia ei löydy, sovelletaan nimellä haettavan
  // "Vastaava tuote" -kandidaatin semantiikka- ja tuoteryhmäsuojia.
  const sourceSize = parseMetricSize(query);
  const usableItems = items.filter((item) => {
    if (
      item.price <= 0 ||
      isHardRejectedAlternative(query, item.name) ||
      isHardRejectedKMatch(query, item.name) ||
      !productGroupGate(query, item.name) ||
      !isBreadComparisonCompatible(query, item.name)
    ) {
      return false;
    }

    // Jos lähtötuotteella on tarkka EAN ja nimessä ilmoitettu pakkauskoko,
    // eri pakkauskokoa ei saa nostaa saman tuotteen nimivastineeksi.
    // Esim. Kivikylän Huiluntuhti 375 g != Huiluntuhti 400 g.
    if (isUsableEan(normalizedEan) && sourceSize) {
      const targetSize = parseMetricSize(item.name);
      const sourceIsBread = /\bleip|\bpaahtoleip|\bsampyl|\bpatonk/.test(normalize(query));
      if (
        targetSize &&
        (sourceSize.unitGroup !== targetSize.unitGroup ||
          (!sourceIsBread && sourceSize.amount !== targetSize.amount) ||
          (sourceIsBread && (targetSize.amount / sourceSize.amount < 0.8 || targetSize.amount / sourceSize.amount > 1.2)))
      ) {
        return false;
      }
    }

    return true;
  });

  const queryIsValueBrand = isValueBrandProduct(query);

  // Suosi saman nimiperheen tuotetta ennen geneeristä tuoteryhmävastinetta.
  // Valitse kyselyn sanoista se, joka esiintyy harvimmissa tämän kaupan
  // käyttökelpoisissa kandidaateissa. Näin esim. "huiluntuhti" voittaa
  // yleisen "grillimakkara"-sanan, mutta jos nimiperhettä ei löydy lainkaan,
  // tavallinen tuoteryhmäfallback jää edelleen käyttöön.
  const genericFamilyWords = new Set([
    "grillimakkara", "makkara", "nakki", "nakkimakkara",
    "maito", "juusto", "jauheliha", "kahvi", "jogurtti", "rahka",
    "kananmuna", "kananmunat", "tortilla", "chips", "sipsi",
    "ranskanperuna", "ranskanperunat", "fries", "peruna", "perunat",
  ]);
  const distinctiveFamilyWords = Array.from(new Set(getNormalizedWords(query)))
    .filter((word) => word.length >= 6)
    .filter((word) => !genericFamilyWords.has(word))
    .filter((word) => !/^\\d/.test(word))
    .map((word) => ({
      word,
      count: usableItems.filter((item) =>
        hasExactNormalizedWord(item.name, word),
      ).length,
    }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => a.count - b.count || b.word.length - a.word.length);

  const strongestFamilyWord = distinctiveFamilyWords[0]?.word;
  const familyPool = strongestFamilyWord
    ? usableItems.filter((item) =>
        hasExactNormalizedWord(item.name, strongestFamilyWord),
      )
    : usableItems;

  // Jos lähtötuote on Coop/Rainbow/Xtra/Kotimaista tai muu private label,
  // K-vastineeksi haetaan ensisijaisesti Pirkka/K-Menu. Premium-brändit arvioidaan
  // vasta jos omaa merkkiä ei löydy lainkaan samasta tuoteryhmästä.
  const primaryPool =
    queryIsValueBrand && familyPool.some((item) => isKOwnBrandProduct(item.name))
      ? familyPool.filter((item) => isKOwnBrandProduct(item.name))
      : queryIsValueBrand && familyPool.some((item) => !isPremiumBrandProduct(item.name))
      ? familyPool.filter((item) => !isPremiumBrandProduct(item.name))
      : familyPool;

  // Private-label-vertailun järjestys:
  // 1) K:n oma turvallinen vastine (Pirkka/K-Menu), jos sellainen löytyy.
  // 2) Muuten mikä tahansa turvallinen saman tuoteryhmän vastine.
  // "Ei löytynyt" vasta, jos kumpikaan pooli ei tuota hyväksyttävää osumaa.
  const rankPool = (pool: KProduct[]) => pool
    .map((item) => ({ item, score: scoreNameMatch(query, item.name) }))
    .filter((x) => x.score > -100)
    .sort((a, b) => {
      const scoreDifference = b.score - a.score;

      // Hinta saa ratkaista lähes tasavahvan osuman vain, kun tuotteiden
      // vastaavuudesta on myös positiivista näyttöä (tuotetermit + pakkauskoko).
      if (
        Math.abs(scoreDifference) <= 14 &&
        canUseKPriceTieBreaker(query, a.item.name) &&
        canUseKPriceTieBreaker(query, b.item.name)
      ) {
        return a.item.price - b.item.price;
      }

      return scoreDifference;
    })[0]?.item;

  const primaryBest = rankPool(primaryPool);
  if (primaryBest) return primaryBest;

  // Jos oman merkin pooli ei oikeasti tuota kelvollista osumaa,
  // älä jätä vertailukoria vajaaksi ennen muun saman tuoteryhmän fallbackia.
  if (queryIsValueBrand && primaryPool !== familyPool) {
    return rankPool(familyPool);
  }

  return undefined;
}


/** Preserve essential product attributes when comparing different retail brands. */
function comparisonColaSugarFree(name: string) {
  return /\b(?:zero|sokeriton|sokeritonta|sokerittom\w*|sugar[ -]free|light|diet)\b/i.test(name) || /\bpepsi\s+max\b/i.test(name);
}

export function isComparisonAttributeCompatible(sourceName: string, candidateName: string): boolean {
  if (/\b(?:cola|kokis|pepsi)\b/i.test(sourceName) &&
      comparisonColaSugarFree(sourceName) !== comparisonColaSugarFree(candidateName)) return false;
  // Apply the same compound-food identity gate to actual basket counterpart
  // selection, not only to search relevance scoring.
  if (/\b[a-zåäö]{4,}-[a-zåäö]{4,}(?:sekoitus|sekoite|mix|pakaste)\b/iu.test(sourceName) &&
      !productGroupGate(sourceName, candidateName)) return false;
  const source = normalize(sourceName);
  const candidate = normalize(candidateName);
  // Normalized strings have no accents; use a literal word boundary for linssit.
  if (/(?:^|\s)linssi(?:t)?(?:\s|$)/.test(source) && !/(?:linssi|lentil)/.test(candidate)) return false;
  if (/tomaattipyree/.test(source) && !/(?:tomaattipyree|tomato paste|tomaattitiiviste)/.test(candidate)) return false;
  if (/oliivioljy/.test(source) &&
      (!/(?:oliivioljy|olive oil)/.test(candidate) ||
       /(?:auringonkukkaoljy|rypsioljy|rapeseed oil|sunflower oil|oljyseos|oljyjen seos)/.test(candidate))) return false;
  // Broad K-search fallback may return hundreds of products sharing only
  // the package size. Keep the requested hygiene/cleaning product family.
  if (/\bastianpesuaine\b/.test(source) && !/\b(?:astianpesuaine|tiskiaine|kasitiskiaine)\b/.test(candidate)) return false;
  if (/\bpyykinpesuneste\b/.test(source) && !/\b(?:pyykinpesuneste|nestemainen pyykinpesuaine|pyykinpesuaine)\b/.test(candidate)) return false;
  if (/\b(?:nestesaippua|saippua)\b/.test(source) && !/\b(?:nestesaippua|kasisaippua|kasienpesuneste|saippua)\b/.test(candidate)) return false;
  if (/\b(?:nestesaippua|saippua)\b/.test(source) && /\b(?:pesuvoide|suihkugeeli|shampoo|astianpesuaine)\b/.test(candidate)) return false;
  if (/\bshampoo\b/.test(source) && !/\b(?:shampoo|sampoo)\b/.test(candidate)) return false;
  // Oat biscuits require an oat-biscuit counterpart, not just any biscuit.
  // This must precede the generic biscuit-family rule below.
  if (/\bkaurakeksi(?:t|a)?\b/.test(source) &&
      !/\b(?:kaurakeksi(?:t|a)?|kaurakeksit|kaurainen keksi|kaura keksi|oat biscuits?|oat cookies?)\b/.test(candidate)) return false;
  // Keep snack categories distinct even when package weights match.
  if (/\b(?:perunalastut|perunalastu|sipsit|sipsi)\b/.test(source) &&
      !/\b(?:perunalastut|perunalastu|sipsit|sipsi|potato chips|crisps)\b/.test(candidate)) return false;
  if (/\b(?:suklaalevy|suklaalevyt)\b/.test(source) &&
      !/\b(?:suklaalevy|suklaalevyt|chocolate bar)\b/.test(candidate)) return false;
  if (/\bpopcorn\b/.test(source) &&
      (!/\bpopcorn\b/.test(candidate) || /\b(?:makuis|makuinen|makuisia|taateli|taateleita)\b/.test(candidate))) return false;
  // JS word boundaries do not recognize ä as a word character: match Finnish nut stems directly.
  if (/(?:pähkin|pahkin|nut mix|nuts)/.test(source) &&
      !/(?:pähkin|pahkin|nut mix|nuts|cashew|manteli|pistaasi)/.test(candidate)) return false;
  // Do not equate juice drinks with juice, or nut-and-fruit mixes with plain nuts.
  if (/appelsiinimehu/.test(source) &&
      (!/appelsiinimehu/.test(candidate) || /(?:mehujuoma|juomatiiviste|nektari)/.test(candidate))) return false;
  if (/(?:pähkin|pahkin|nut mix|nuts)/.test(source) &&
      /(?:hedelm|karpalo|rusina|kuivattu marja|kuivatut marjat|cranberr|raisin|fruit mix|fruit and nut)/.test(candidate) &&
      !/(?:hedelm|fruit)/.test(source)) return false;
  // A matching pack size cannot substitute a different grocery category.
  // Keep these guards shared by live basket comparison and relevance auditing.
  const requiredFamilies: Array<[RegExp, RegExp]> = [
    // Require both species and cut/type; reject cartoon-character pasta.
    [/porsaan ulkofile/, /(?:porsaan?\s+ulkofile|porsas\s+ulkofile|ulkofile\s+(?:porsaan|porsas|sika)|viljaporsaan?\s+ulkofile|pork\s+loin)/],
    [/naudan jauheliha/, /(?:(?:naudan?|nauta)\s+jauheliha|jauheliha\s+(?:naudan?|nauta)|beef\s+mince)/],
    [/ruisjauho/, /(?:ruisjauho|ruisjauhot|rye flour)/],
    [/vehnäjauho|vehnajauho/, /(?:vehnäjauho|vehnajauho|wheat flour)/],
    [/ruokakerma/, /(?:ruokakerma|ruoanvalmistuskerma|kasviruoka|kaurakerma)/],
    [/(?:^|\s)juusto(?:\s|$)/, /(?:juusto|emmental|edam|gouda|cheddar)/],
    [/parsakaali/, /(?:parsakaali|broccoli)/],
    [/kurkkusalaatti/, /kurkkusalaatti/],
    [/(?:^|\s)sampyla(?:t|a)?(?:\s|$)/, /(?:sampyla|sampylat|sampylä)/],
    [/kikherne/, /(?:kikherne|chickpea|garbanzo)/],
    [/kidneypavu/, /(?:kidneypavu|kidneybean|kidney bean)/],
    [/laktoositon maito/, /(?:maito|milk)/],
  ];
  for (const [request, allowed] of requiredFamilies) {
    if (request.test(source) && !allowed.test(candidate)) return false;
  }
  // Basket 5: package weight alone must never establish a food category.
  if (/(?:pakastepizza|pakastepitsa)/.test(source) &&
      !/(?:pizza|pitsa)/.test(candidate)) return false;
  if (/(?:ranskalaiset perunat|ranskanperunat|ranskalaiset)/.test(source) &&
      !/(?:ranskanperun|ranskalais|french fries)/.test(candidate)) return false;
  if (/pakasteherne/.test(source) &&
      (!/(?:herne|peas)/.test(candidate) ||
       !/(?:pakaste|frozen)/.test(candidate) ||
       /(?:herne[- ]maissi|herne[- ]porkkana|maissi[- ]herne|porkkana[- ]herne|herne[- ]paprika|mixed vegetables|kasvissekoitus)/.test(candidate))) return false;
  if (/tonnikala/.test(source) && !/tonnikala/.test(candidate)) return false;
  if (/(?:^|\s)maissi(?:\s|$)/.test(source) &&
      (!/(?:maissinjyv|maissi|sweetcorn)/.test(candidate) ||
       /(?:kana|salaatti|ateria|bistro|keitto|pizza|pitsa)/.test(candidate))) return false;
  if (/papuja/.test(source) &&
      (!/(?:pavu|papu|beans|kidney)/.test(candidate) || /(?:linssi|lentil)/.test(candidate))) return false;
  if (/(?:^|\s)riisi(?:\s|$)/.test(source) &&
      !/(?:riisi|rice)/.test(candidate)) return false;
  if (/ketsuppi/.test(source) && !/ketsuppi/.test(candidate)) return false;
  // Pasta shapes must not be substituted with unrelated 500 g staples.
  if (/\b(?:spagetti|spaghetti)\b/.test(source) &&
      !/\b(?:spagetti|spaghetti)\b/.test(candidate)) return false;
  // A weight match alone does not make an unrelated food a biscuit.
  if (/\b(?:kaurakeksi|keksi|keksit)\b/.test(source) &&
      !/\b(?:kaurakeksi|keksi|keksit|keksia|cookies|biscuit)\b/.test(candidate)) return false;
  // Reject misleading cross-category substitutes in basket comparisons.
  // A named product category must remain the same, not merely share a word.
  if (/\b(?:voi|voita)\b/.test(source) && !/\b(?:voi|voita)\b/.test(candidate)) return false;
  if (/\b(?:voi|voita)\b/.test(source) && /\b(?:flora|margariini|levite|kasvirasva|voi\s*&\s*voi)\b/.test(candidate)) return false;
  if (/\bsalaatti\b/.test(source) && !/\b(?:salaatti|salaatin|lehtisalaatti|kerasalaatti|romaine|jaasalaatti)\b/.test(candidate)) return false;
  if (/\bsalaatti\b/.test(source) && /\b(?:niistaja|nenaimuri|nosefrida|salaatinkastike|salaattikulho|salaattiottimet)\b/.test(candidate)) return false;
  if (/\b(?:kananmuna|kananmunat)\b/.test(source) && !/\b(?:kananmuna|kananmunat|munia|munat)\b/.test(candidate)) return false;
  if (/\bbanaani\b/.test(source) && !/\b(?:banaani|banaanit)\b/.test(candidate)) return false;
  // Paper rolls: 8rll/8rl/8 rullaa denote the same number of rolls.
  // Do not mistake sheets or wipes for full paper rolls.
  const rollRequest = source.match(/\b(wc-paperi|talouspaperi)\s+(\d+)\s*(?:rll|rl|rullaa|rulla)\b/);
  if (rollRequest) {
    if (!candidate.includes(rollRequest[1]) || /\b(?:kostea|arkki|arkkia|pyyhe|pyyhkeet)\b/.test(candidate)) return false;
    const rollPack = candidate.match(/\b(\d+)\s*(?:rll|rl|rullaa|rulla)\b/);
    if (!rollPack || Number(rollPack[1]) !== Number(rollRequest[2])) return false;
  }
  // Bin bags must be bin bags; storage boxes and other 30-litre objects are not substitutes.
  if (/\broskapussi\b/.test(source) && !/\b(?:roskapussi|roskapussit|jatepussi|jatepussit)\b/.test(candidate)) return false;
  // A generic toothpaste comparison excludes children's toothpaste.
  if (/\bhammastahna\b/.test(source) && !/\b(?:lapsi|lasten|kids|junior)\b/.test(source) &&
      /\b(?:lapsi|lasten|kids|junior|baby)\b/.test(candidate)) return false;
  // Egg size codes (S/M10, M10, L15) encode number of eggs, not grams.
  const eggRequest = /\b(?:kananmuna|kananmunat|munat)\b/.test(source);
  const eggCount = eggRequest ? sourceName.match(/\b(\d+)\s*(?:kpl|pcs)\b/i)?.[1] : undefined;
  if (eggCount) {
    const eggPack = candidateName.match(/\b(?:[smlx]{1,3}(?:\/[smlx]{1,3})?\s*)(\d{1,2})\b/i)
      ?? candidateName.match(/\b(\d{1,2})\s*(?:kpl|pcs)\b/i);
    // Egg weight in grams is descriptive, not the requested package size.
    // A 10-egg pack may weigh 530g or 580g; compare its count instead.
    return eggPack !== null && Number(eggPack[1]) === Number(eggCount)
      && /\b(?:kananmuna|kananmunat|munat)\b/.test(candidate)
      && !/(?:valkuainen|leikkuri|koiran|kissan|mousse)/.test(candidate);
  }
  // Compare pure butter with pure butter, not prepared foods or blends.
  if (/\bvoi\b/.test(source) && /(?:taikina|piparkakku|peruna|grilliperuna|kastike|leivonna|margariini|levite|flora|voi-tilli)/.test(candidate)) return false;
  const fresh = ["banaani","omena","appelsiini","paaryna","kurkku","tomaatti","porkkana","peruna","sipuli","paprika"];
  const isProcessedProduce = (name: string) =>
    /mehu|juoma|jogurtti|majo|majoneesi|mauste|yrttiseos|kastike|karkki|makeinen|sose|hillo|keitto|pyree|smoothie|limonadi|cola|rahka|sipsi|chips|saippua|kosmetiikka|paseerattu|murska|jauhettu|kuivattu|sailyke|salaatinkastike|pastilli|rypalesokeri|tabletti|vitamiini|kynttila|tuoksu|koriste|saippua|shampoo|voide|siirappi|makeis|purukumi|silman(?:ymparys)?|ymparyslappu|kasvonaamio|ihonhoito|kosmeti|kasvovesi|puhdistuslappu/.test(name);
  for (const item of fresh) {
    const token = new RegExp("\\b" + item + "\\b");
    if (token.test(source) && !isProcessedProduce(source) && (!token.test(candidate) || isProcessedProduce(candidate))) return false;
  }
  // Preserve fresh/UHT treatment: shelf-stable milk is not a substitute for fresh milk.
  if (/\bmaito\b/.test(source) && /\bmaito\b/.test(candidate) &&
      (/\buht\b/.test(source) !== /\buht\b/.test(candidate))) return false;
  // Never substitute another fresh produce type, even when a variable-weight EAN coincides.
  const produceKind = (name: string) => fresh.find((item) => new RegExp("\\b" + item + "\\b").test(name)) ?? null;
  if (produceKind(source) && produceKind(candidate) && produceKind(source) !== produceKind(candidate)) return false;
  if (/\bvoi\b/.test(source) && !/\bvoi\b/.test(candidate)) return false;
  if (/\bpasta\b/.test(source) && /\b(karkki|makeinen|haribo)\b/.test(candidate)) return false;

  // Beef mince must not match beef/pork or beef/chicken mixtures.
  if (/\b(?:naudan|nauta)\s+jauheliha\b/.test(source) &&
      /\b(?:nauta|naudan)[-\s]+(?:viljapossu|sika|porsas|kana|broileri)\b/.test(candidate)) return false;

  // Identify meat species from names before selecting the cheapest product.
  // Only compare the same species. Chicken/broiler and pork/pig are synonyms,
  // but beef, pork, chicken, turkey and lamb are never interchangeable.
  const meatSpecies = (name: string): string[] => {
    const found = new Set<string>();
    if (/\b(?:kana(?:n)?|broiler(?:i|in)?|broilerin)\b/.test(name)) found.add("chicken");
    if (/\b(?:pors(?:as|aan|asta)?|viljapors\w*|sika(?:n)?|poss(?:u|un)?)\b/.test(name)) found.add("pork");
    if (/\b(?:nauta(?:n)?|naud(?:an)?|harka(?:n)?|sonni(?:n)?)\b/.test(name)) found.add("beef");
    if (/\b(?:kalkkuna(?:n)?)\b/.test(name)) found.add("turkey");
    if (/\b(?:lammas|lampaan|lammasta)\b/.test(name)) found.add("lamb");
    return [...found].sort();
  };
  const sourceSpecies = meatSpecies(source);
  const targetSpecies = meatSpecies(candidate);
  if (sourceSpecies.length && (targetSpecies.length !== sourceSpecies.length ||
      sourceSpecies.some((species, i) => species !== targetSpecies[i]))) return false;

  // A plain ground-meat item must not be replaced by a ready-made patty.
  if (/\bjauheliha\b/.test(source) && !/\bjauheliha\b/.test(candidate)) return false;
  if (/\bjauheliha\b/.test(source) && /\b(?:jauhelihapihvi|pihvi|pyorykka|burger|kastike|ateria)\b/.test(candidate)) return false;

  // Ground meat with a stated fat percentage must only match the same percentage.
  // Read the original name because normalization removes the percent sign.
  const groundMeatFat = (name: string): number | null => {
    if (!/jauheliha/i.test(name)) return null;
    const match = name.match(/\b(\d+(?:[,.]\d+)?)\s*%/);
    return match ? Number(match[1].replace(",", ".")) : null;
  };
  const sourceGroundMeatFat = groundMeatFat(sourceName);
  const candidateGroundMeatFat = groundMeatFat(candidateName);
  // An unspecified fat percentage accepts any fat percentage; an explicit
  // requested percentage must match exactly.
  if (sourceGroundMeatFat !== null && sourceGroundMeatFat !== candidateGroundMeatFat) return false;

  // Preserve explicit milk fat percentage. "1 % maito" is not just any milk.
  const milkFat = (name: string) => {
    if (!/\bmaito\b/.test(name)) return null;
    const match = name.match(/\b(\d+(?:[,.]\d+)?)\s*%/);
    return match ? Number(match[1].replace(",", ".")) : null;
  };
  const sourceMilkFat = milkFat(sourceName);
  const candidateMilkFat = milkFat(candidateName);
  if (sourceMilkFat !== candidateMilkFat && (sourceMilkFat !== null || candidateMilkFat !== null)) return false;

  const sourceSize = parseMetricSize(sourceName);
  const candidateSize = parseMetricSize(candidateName);
  // Loose produce is sold by weight and may have no package size in its name.
  // This is a name-compatibility check only; pricing must still use the
  // store's actual unit-price metadata, not assume a fixed-weight package.
  const looseProduce = ["banaani", "omena", "appelsiini", "paaryna", "tomaatti", "paprika", "porkkana", "peruna", "sipuli"];
  const requestedLoose = looseProduce.find(item => source.startsWith(item + " ") && sourceSize?.unitGroup === "weight");
  const looseCandidate = Boolean(requestedLoose) && !candidateSize &&
    new RegExp("(?:^|\\s)" + requestedLoose + "(?:$|\\s)").test(candidate) &&
    !/(?:mehu|juoma|kastike|murska|pyree|sose|sailyke|kuivattu|jauhe|keitto|mauste|salaatti|pasta|karkki|jogurtti|rahka|pakaste|siemen|taimi)/.test(candidate);
  if (!looseCandidate && Boolean(sourceSize) !== Boolean(candidateSize)) return false;
  if (!looseCandidate && sourceSize && candidateSize && (sourceSize.unitGroup !== candidateSize.unitGroup || sourceSize.amount !== candidateSize.amount)) return false;
  const group = (name: string) => {
    if (/\bpiima\b/.test(name)) return "piima";
    if (/\bmaito\b/.test(name) || (/\blaktoositon\b/.test(source) && /\bmaitojuoma\b/.test(name) && !/(?:kahvi|kaakao|suklaa|makuinen|maustettu|proteiinijuoma|pirtelo)/.test(name))) return "maito";
    if (/\bjogurtti\b/.test(name)) return "jogurtti";
    return "";
  };
  const sourceGroup = group(source);
  if (sourceGroup && group(candidate) !== sourceGroup) return false;
  for (const attribute of ["laktoositon", "rasvaton", "kevyt", "tays"]) {
    const requested = new RegExp("\\b" + attribute + "\\b").test(source);
    const offered = new RegExp("\\b" + attribute + "\\b").test(candidate);
    if (attribute !== "laktoositon" && /\blaktoositon maito\b/.test(source) && !requested) continue;
    if (requested !== offered) return false;
  }
  // Generic searches may return organic items; explicit organic requests must stay organic.
  if (/\bluomu\b/.test(source) && !/\bluomu\b/.test(candidate)) return false;
  if (/\bab.piima\b/.test(source) !== /\bab.piima\b/.test(candidate)) return false;
  // Identical normalized product names are exact counterparts after all attribute guards.
  // Broad search-result exclusions must not reject the same SKU in another chain.
  if (source === candidate) return true;
  return !isHardRejectedAlternative(sourceName, candidateName);
}


// A comparison-only estimate, never a checkout or basket total.
// The caller must supply a verified *package total* in cents. Do not pass
// variable-weight items, €/kg source prices, or unverified price semantics.
export function estimateEquivalentQuantityCost(
  requestedName: string,
  candidateName: string,
  verifiedPackageCents: number,
): { unitPriceCents: number; equivalentCostCents: number; unit: "kg" | "l" } | null {
  const requested = parseMetricSize(requestedName);
  const candidate = parseMetricSize(candidateName);
  if (!requested || !candidate || requested.unitGroup !== candidate.unitGroup ||
      requested.amount <= 0 || candidate.amount <= 0 ||
      !Number.isSafeInteger(verifiedPackageCents) || verifiedPackageCents <= 0) return null;
  if (/(?:^|\s)(?:n\.|noin|ca\.?|approx\.?|~)\s*\d/i.test(candidateName)) return null;
  const normalizedCandidate = candidateName.replace(/\b\d+(?:[.,]\d+)?\s*(?:kg|g|ml|cl|dl|l)\b/i,requested.label);
  if (!isComparisonAttributeCompatible(requestedName, normalizedCandidate)) return null;
  return {
    unitPriceCents: Math.round(verifiedPackageCents * 1000 / candidate.amount),
    equivalentCostCents: Math.round(verifiedPackageCents * requested.amount / candidate.amount),
    unit: requested.unitGroup === "weight" ? "kg" : "l",
  };
}

export function pickCheapestCompatibleComparisonProduct<T extends { name: string; price: number }>(
  sourceName: string,
  candidates: T[],
): T | undefined {
  const compatible = candidates.filter(
    (candidate) => Number(candidate.price) > 0 && isComparisonAttributeCompatible(sourceName, candidate.name),
  );
  // For generic nuts, compare ordinary nuts first. Flavoured snack nuts
  // are fallback options only when no plain nuts are available.
  if (/(?:pähkin|pahkin|nut mix|nuts)/.test(normalize(sourceName)) &&
      !/(?:chili|wasabi|mauste|suola|salted|spicy)/.test(normalize(sourceName))) {
    const plain = compatible.filter((candidate) =>
      !/(?:chili|wasabi|maust|spicy|bbq|barbecue|sourcream|hunaja|honey|suklaa|chocolate)/.test(normalize(candidate.name)),
    );
    if (plain.length) return plain.sort((a, b) => a.price - b.price)[0];
  }
  return compatible.sort((a, b) => a.price - b.price)[0];
}
