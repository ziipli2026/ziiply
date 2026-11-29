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
