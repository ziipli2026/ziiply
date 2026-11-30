const chainBrands = {
  s: ["Coop", "Xtra", "Kotimaista", "Rainbow"],
  k: ["Pirkka First Choice", "Pirkka", "K-Menu"],
  spar: ["SPAR", "Eurospar", "First Price"],
  lidl: ["Milbona", "Cien", "Chef Select", "Pikok", "Combino"],
} as const;

type BrandChain = keyof typeof chainBrands;

const knownBrands = [
  ...Object.values(chainBrands).flat(),
  "De Cecco", "Pastificio Liguori", "Liguori", "Valio", "Arla", "Atria",
  "Snellman", "HK", "Barilla", "Rummo", "Findus", "Saarioinen",
  "Juhla Mokka", "Coca-Cola", "Pepsi", "Paulig", "Fazer", "Meira",
];

function brandKey(value: string) {
  return value.toLocaleLowerCase("fi").replace(/[-–]/g, " ").replace(/\s+/g, " ").trim();
}

function startsWithBrand(name: string, brand: string) {
  const key = brandKey(brand);
  return Boolean(key) && (name === key || name.startsWith(key + " "));
}

export function comparisonBrand(name: string, metadata?: string | null) {
  const explicit = typeof metadata === "string" ? metadata.trim() : "";
  return knownBrands.find(brand => startsWithBrand(brandKey(name), brand)) || explicit;
}

export function sameComparisonBrand(source: string, candidate: string) {
  const canonical = (value: string) => brandKey(value).replace(/^pastificio liguori$/, "liguori");
  return Boolean(source) && canonical(source) === canonical(candidate);
}

export function isComparisonOwnBrand(chain: BrandChain, name: string, metadata?: string | null) {
  return chainBrands[chain].some(brand =>
    startsWithBrand(brandKey(name), brand) || (!knownBrands.some(known => startsWithBrand(brandKey(name), known)) && startsWithBrand(brandKey(metadata || ""), brand)),
  );
}

export function isForeignComparisonBrand(chain: BrandChain, name: string, metadata?: string | null) {
  return (Object.keys(chainBrands) as BrandChain[]).some(other =>
    other !== chain && isComparisonOwnBrand(other, name, metadata),
  );
}

export function comparisonCounterpartName(name: string, chain: BrandChain, metadata?: string | null) {
  if (!isForeignComparisonBrand(chain, name, metadata)) return name;
  const brand = comparisonBrand(name, metadata);
  const normalized = brandKey(name);
  return startsWithBrand(normalized, brand) ? normalized.slice(brandKey(brand).length).trim() || name : name;
}

export function comparisonProductType(name: string) {
  const product = name.replace(/\bspaghetti\b/gi, "spagetti");
  if (/\bspagetti\b/i.test(product) && !/bolognese|kastik|ateria|lasten|pakaste/i.test(product)) {
    return "spagetti";
  }
  if (/\b(?:täysmaito|taysmaito)\b/i.test(product)) return "täysmaito";
  if (/\bkevytmaito\b/i.test(product)) return "kevytmaito";
  if (/\b(?:rasvaton maito|rasvatonmaito)\b/i.test(product)) return "rasvaton maito";
  return "";
}

export function comparisonAlternativeQueries(
  name: string, brand: string, chain: BrandChain, mode: string,
) {
  const brandless = brandKey(name).split(" ");
  const brandWords = brandKey(brand).split(" ");
  const neutral = (startsWithBrand(brandKey(name), brand)
    ? brandless.slice(brandWords.length).join(" ")
    : brandless.join(" ")
  ).replace(/\b\d+(?:[.,]\d+)?\s*(?:kg|g|ml|dl|cl|l|kpl|pkt)\b/gi, "").trim();
  const type = comparisonProductType(name) || neutral;
  if (!type) return [];
  const targeted = mode === "own_brands" ? chainBrands[chain].map(own => `${own} ${type}`)
    : mode === "same_brand" || mode === "keep_brands" ? (brand ? [`${brand} ${type}`] : [])
    : [];
  const sugarFreeVariant = /\b(?:sokeriton|sokeritonta)\b/.test(type)
    ? type.replace(/\b(?:sokeriton|sokeritonta)\b/g, "zero")
    : /\bzero\b/.test(type) ? type.replace(/\bzero\b/g, "sokeriton") : "";
  return [...new Set([type, ...targeted, ...(sugarFreeVariant ? [sugarFreeVariant] : []), ...(type === "spagetti" ? ["spaghetti"] : [])])];
}

export function comparisonTypeCompatible(source: string, candidate: string) {
  const type = comparisonProductType(source);
  if (type === "täysmaito" || type === "kevytmaito" || type === "rasvaton maito") {
    return comparisonProductType(candidate) === type &&
      /\b(?:1\s*l|1000\s*ml)\b/i.test(source) === /\b(?:1\s*l|1000\s*ml)\b/i.test(candidate) &&
      /laktoositon/i.test(source) === /laktoositon/i.test(candidate) &&
      /luomu/i.test(source) === /luomu/i.test(candidate);
  }
  if (type !== "spagetti") return true;
  return comparisonProductType(candidate) === type &&
    !/shirataki|hedelmä|fruit|lastenpeli|hius/i.test(candidate) &&
    [/gluteeniton|gluten.free/i, /luomu|organic/i, /täysjyvä|wholegrain/i]
      .every(attribute => attribute.test(source) === attribute.test(candidate));
}
