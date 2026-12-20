import { classifySharedProductCategory, isEverydayOfferCategory } from "./sharedProductCategory";

export function resolveLidlGroceryCategories<T extends Record<string, any>>(offers: T[]): T[] {
  return offers.map(offer => {
    const title = String(offer.title || offer.name || offer.productName || "").trim();
    const verified = offer.neonCategoryMatch === "ean" && Boolean(offer.neonDisplayCategory);
    const inferred = classifySharedProductCategory(title);
    const category = inferred || (verified ? String(offer.neonDisplayCategory) : "");
    const displayCategory = isEverydayOfferCategory(category) ? category : "";
    const source = offer.__sourceOfferSearchResult;
    const resolution = inferred ? "shared-product-form" : verified ? "verified-ean" : "unresolved";
    return {
      ...offer,
      category: displayCategory,
      categoryPath: displayCategory,
      mainCategory: displayCategory,
      categoryResolution: resolution,
      groceryEligible: isEverydayOfferCategory(category),
      ...(source && typeof source === "object" && !Array.isArray(source)
        ? { __sourceOfferSearchResult: { ...source, category: displayCategory, categoryPath: displayCategory, mainCategory: displayCategory, categoryResolution: resolution } }
        : {}),
    } as T;
  }).filter(offer => {
    // Never publish an offer without a concrete, positive price. Empty strings
    // from Lidl Plus are not prices, even if the category is valid.
    const rawPrice = offer.offerPrice ?? offer.price;
    const price = typeof rawPrice === "number" ? rawPrice :
      typeof rawPrice === "string" && /^\d+(?:[.,]\d+)?$/.test(rawPrice.trim())
        ? Number(rawPrice.trim().replace(",", ".")) : NaN;
    return offer.groceryEligible === true && Number.isFinite(price) && price > 0;
  });
}


// The public leaflet and Lidl Plus can carry the same member transaction
// with different source IDs. Only merge a one-to-one product and offer match.
export function mergeMatchingLidlPlusOffers<T extends Record<string, any>>(offers: T[]): T[] {
  const namePart = (value: unknown) => String(value ?? "").normalize("NFKC").toLocaleLowerCase("fi-FI").trim().replace(/\s+/g, " ");
  const trailingSize = /\s+(\d+(?:[.,]\d+)?\s*(?:kg|g|ml|l|kpl))$/u;
  const sizePart = (value: unknown) => namePart(value).replace(/\s+/g, "").replace(",", ".");
  const key = (row: T, byPackage: boolean) => {
    const title = namePart(row.title || row.name);
    const brand = namePart(row.brandName);
    let product = brand && !title.startsWith(brand + " ") ? brand + " " + title : title;
    if (byPackage) {
      const unbrandedTitle = brand && title.startsWith(brand + " ") ? title.slice(brand.length + 1) : title;
      const titleSize = sizePart(unbrandedTitle.match(trailingSize)?.[1]);
      const packageSize = sizePart(row.packageSize);
      if ((!titleSize && !packageSize) || (titleSize && packageSize && titleSize !== packageSize)) return "";
      const normalPrice = Number(row.normalPrice ?? row.originalPrice);
      if (!(normalPrice > 0)) return "";
      product = JSON.stringify([unbrandedTitle.replace(trailingSize, ""), packageSize || titleSize, normalPrice]);
    }
    const start = String(row.validFrom ?? "").slice(0, 10);
    const end = String(row.validUntil ?? row.validTo ?? "").slice(0, 10);
    const price = Number(row.offerPrice ?? row.price);
    return product.length >= 5 && start.length === 10 && end.length === 10 && price > 0
      ? JSON.stringify([product, price, row.priceBasis, row.multiBuyQuantity ?? row.offerQuantity ?? 1, start, end])
      : "";
  };

  const supplements = new Map<T, T>();
  const merged = new Set<T>();
  for (const byPackage of [false, true]) {
    const published = new Map<string, T[]>();
    const structured = new Map<string, T[]>();
    for (const offer of offers) {
      const group = offer.source === "lidl-plus" ? structured :
        offer.source === "lidl-fi-public" && offer.requiresLidlPlus === true ? published : null;
      const id = group && key(offer, byPackage);
      if (group && id) group.set(id, [...(group.get(id) ?? []), offer]);
    }

    for (const [id, rows] of published) {
      const matches = structured.get(id);
      if (rows.length !== 1 || matches?.length !== 1) continue;
      const [leaflet] = rows;
      const [offer] = matches;
      if (merged.has(leaflet) || supplements.has(offer)) continue;
      if (leaflet.ean && offer.ean && leaflet.ean !== offer.ean) continue;
      if (leaflet.packageSize && offer.packageSize && sizePart(leaflet.packageSize) !== sizePart(offer.packageSize)) continue;
      // The exact match runs first. Match across differently formatted titles only
      // when the structured row has no brand and both sources agree on the size.
      if (byPackage && (namePart(offer.brandName) || !namePart(leaflet.brandName))) continue;
      supplements.set(offer, leaflet);
      merged.add(leaflet);
    }
  }

  return offers.flatMap(offer => {
    if (merged.has(offer)) return [];
    const leaflet = supplements.get(offer);
    return leaflet ? [{
      ...offer,
      requiresLidlPlus: true,
      eligibility: "lidl-plus",
      brandName: offer.brandName || leaflet.brandName,
      rawText: [offer.rawText, leaflet.rawText].filter(Boolean).join(" "),
      packageSize: offer.packageSize || leaflet.packageSize,
      comparisonPriceText: offer.comparisonPriceText || leaflet.comparisonPriceText,
      normalPrice: offer.normalPrice ?? leaflet.normalPrice,
      imageUrl: offer.imageUrl || leaflet.imageUrl,
      priceText: leaflet.priceText || offer.priceText,
    }] : [offer];
  });
}
