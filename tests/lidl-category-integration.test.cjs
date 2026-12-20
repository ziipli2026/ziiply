const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

function loadTs(relativePath) {
  const filename = path.resolve(relativePath);
  const source = fs.readFileSync(filename, "utf8");
  const js = ts.transpileModule(source, {
    fileName: filename,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const mod = new Module(filename, module);
  mod.filename = filename;
  mod.paths = Module._nodeModulePaths(path.dirname(filename));
  mod._compile(js, filename);
  return mod.exports;
}
// TypeScript import is resolved from the transpiled module through a tiny
// in-process resolver; tests execute the production resolver, not copied rules.
const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === "./sharedProductCategory" && parent?.filename?.endsWith("lidlIndependentCategory.ts")) {
    return loadTs("src/app/components/ziiply/offerSearch/sharedProductCategory.ts");
  }
  return originalLoad.apply(this, arguments);
};
let resolveLidlGroceryCategories, mergeMatchingLidlPlusOffers;
try {
  ({ resolveLidlGroceryCategories, mergeMatchingLidlPlusOffers } = loadTs("src/app/components/ziiply/offerSearch/lidlIndependentCategory.ts"));
} finally {
  Module._load = originalLoad;
}
test("Lidl parser offers are categorized without Neon, nested data matches", () => {
  const offers = [
    { title: "Kivikylän lihapyörykät", source: "lidl-fi-public", price: 1.99, __sourceOfferSearchResult: { title: "Kivikylän lihapyörykät", category: "Maitotuotteet" } },
    { title: "Pistaasijuustokakku", source: "lidl-fi-public", price: 1.99, category: "Maitotuotteet" },
    { title: "Parsakaali", source: "lidl-fi-public", price: 1.99 },
    { title: "Paistinpannu", source: "lidl-fi-public", price: 1.99 },
    { title: "Tuntematon elintarvike", source: "lidl-fi-public", price: 1.99 },
  ];
  const actual = resolveLidlGroceryCategories(offers);
  assert.equal(actual.length, 3);
  assert.deepEqual(actual.map(row => row.category), ["Liha & makkarat", "Leipomo", "Hevi"]);
  assert.equal(actual[0].__sourceOfferSearchResult.category, "Liha & makkarat");
  assert.equal(actual[0].__sourceOfferSearchResult.categoryPath, "Liha & makkarat");
});
test("Verified Neon EAN can supply a category when title is not identifiable", () => {
  const [item] = resolveLidlGroceryCategories([{ title: "Tuote X", neonCategoryMatch: "ean", neonDisplayCategory: "Juomat", price: 1.99 }]);
  assert.equal(item.category, "Juomat");
  assert.equal(item.categoryResolution, "verified-ean");
});

test("Lidl accepts confirmed everyday categories and excludes appliances and unknown offers", () => {
  const groceries = [
    ["Edamviipaleet", "Maitotuotteet"],
    ["Kotimainen kirsikkatomaatti 250 g", "Hevi"],
    ["Kartanon riisipuuro", "Valmisruoka"],
    ["Forssan punajuuri-, italian- tai perunasalaatti 400 g", "Valmisruoka"],
    ["Favorina maustekeksit", "Makeiset & keksit"],
    ["Isokari kuhafilee", "Kala"],
    ["Paneroidut katkaravut", "Pakasteet"],
  ];
  const excluded = ["Smoothiekone", "Suklaa-aiheinen pehmolelu", "Uusi tuntematon tuote", "Puinen leipomosetti"];
  const input = [...groceries.map(([title]) => ({title,price:2})), ...excluded.map(title => ({title,price:2,category:"Juomat"}))];
  assert.deepEqual(resolveLidlGroceryCategories(input).map(({title,category}) => [title,category]), groceries);
});

test("Lidl merges the same member offer when brand and package size are formatted differently", () => {
  const plus = {
    id: "plus-punajuuri", source: "lidl-plus", title: "Kotimainen punajuuri 1 kg",
    price: 0.79, normalPrice: 1.09, priceBasis: "unit",
    validFrom: "2026-12-17T00:00:01+00:00", validUntil: "2026-12-20T23:59:59+00:00",
  };
  const leaflet = {
    ...plus, id: "grid-punajuuri", source: "lidl-fi-public", requiresLidlPlus: true,
    title: "MATRIKET Kotimainen punajuuri", brandName: "MATRIKET", packageSize: "1 kg",
    validFrom: "2026-12-17", validUntil: "2026-12-20",
  };
  const result = mergeMatchingLidlPlusOffers([plus, leaflet]);
  assert.equal(result.length, 1);
  assert.equal(result[0].id, plus.id);
  assert.equal(result[0].packageSize, "1 kg");
  assert.equal(result[0].brandName, "MATRIKET");
  assert.equal(result[0].requiresLidlPlus, true);

  for (const change of [
    { packageSize: "500 g" }, { normalPrice: 1.39 }, { validUntil: "2026-12-23" },
    { priceBasis: "multi-buy-total", multiBuyQuantity: 2 },
  ]) {
    assert.equal(mergeMatchingLidlPlusOffers([plus, { ...leaflet, ...change }]).length, 2);
  }
  assert.equal(mergeMatchingLidlPlusOffers([plus, leaflet, { ...leaflet, id: "second-grid-item" }]).length, 3);
});
