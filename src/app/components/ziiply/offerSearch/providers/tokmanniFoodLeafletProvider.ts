import { adaptEurosparFeed } from "./eurosparProvider";
import foodLeaflet from "./tokmanni-food-leaflet.json";

const storeKey = (name: string) => name.trim().replace(/^tokmanni\s+/iu, "");

export function fetchTokmanniFoodLeafletOffers(storeName: string, date: string) {
  const name = storeKey(storeName);
  const limitedSelection = name.toLocaleLowerCase("fi-FI") === "centtilä";
  const photos = new Map(foodLeaflet.offers.map(row => [row.id, "publisherImagePath" in row && typeof row.publisherImagePath === "string" ? row.publisherImagePath : null]));

  return adaptEurosparFeed(foodLeaflet, name, date).map(row => ({
    ...row,
    chain: "TOKMANNI",
    storeType: "Tokmanni",
    storeName,
    storeLabel: storeName,
    shopName: storeName,
    productName: row.title,
    name: row.title,
    source: "Tokmanni Ruokasanomat",
    sourceUrl: foodLeaflet.sourceUrl,
    sourceScope: "selected-store-food-leaflet",
    availabilityScope: "selected-store-food-leaflet",
    storeAvailabilityVerified: !limitedSelection,
    restriction: [row.restriction, limitedSelection ? "Centtilässä rajoitettu valikoima." : null].filter(Boolean).join(" ") || null,
    imageUrl: photos.get(row.id) ?? null,
  }));
}
