import { classifySharedProductCategory } from "../sharedProductCategory";
import bundledFeed from "./eurospar-feed.json";
import localFeed from "./eurospar-mantsala-feed.json";
import { leafletOfferImage, publisherFoodImagePath } from "./eurosparLeafletImages";
// EUROSPAR provider backed by the validated bundled Ruokasanomat feed.

export type EurosparOffer = {
  id: string;
  title: string;
  price: number | null;
  campaignType?: "campaign";
  benefitText?: string;
  displayOnly?: boolean;
  priceText: string;
  comparisonUnit?: string | null;
  normalPrice?: number | null;
  normalPriceText?: string | null;
  normalPriceMin?: number | null;
  normalPriceMax?: number | null;
  normalPriceBasis?: "single-unit" | "multi-buy-total" | "per-kg";
  unitPrice?: number | null;
  unitPriceText?: string | null;
  unitPriceMin?: number | null;
  unitPriceMax?: number | null;
  unit?: string | null;
  packageSize?: string | null;
  offerQuantity?: number | null;
  offerUnit?: string | null;
  priceBasis?: "single-unit" | "multi-buy-total" | "per-kg";
  isWeightedProduct?: boolean;
  singleEquivalentPrice?: number;
  discountPercent?: number | null;
  restriction?: string | null;
  validFrom?: string | null;
  validTo?: string | null;
  category?: string | null;
  eans: string[];
  identityStatus?: string | null;
  chain: "EUROSPAR";
  storeType: "EUROSPAR";
  source: "EUROSPAR tarjouslehti";
  stores: string[];
  page?: number | null;
  imageUrl?: string | null;
};

type FeedOffer = Record<string, unknown>;
type Feed = {
  schemaVersion?: number;
  healthy?: boolean;
  reviewedCategories?: boolean;
  validity?: { from?: string; to?: string };
  offers?: FeedOffer[];
};

export const EUROSPAR_PROVIDER_VERSION = 9;

const norm = (value: unknown) => String(value ?? "").trim().toLocaleLowerCase("fi-FI");
const normEurosparStore = (value: unknown) =>
  norm(value)
    .replace(/^tokmanni\s*[-–—]?\s*eurospar\s+/u, "")
    .replace(/^eurospar\s+/u, "")
    .replace(/^(joensuu) raatekangas$/u, "$1")
    .replace(/^(kajaani) lehtikangas$/u, "$1")
    .replace(/^(kemi) tervaharju$/u, "$1")
    .trim();
const num = (value: unknown) => {
  if (value == null || value === "") return null;
  const n = Number(String(value).replace(",", "."));
  return Number.isFinite(n) ? n : null;
};
const iso = (value: unknown) => /^\d{4}-\d{2}-\d{2}$/.test(String(value ?? "")) ? String(value) : null;
const range = (value: unknown) => {
  if (value == null || value === "") return { text: null, min: null, max: null };
  const text = String(value).trim();
  const parts = text.split(/\s*[-–]\s*/).map(num);
  if (parts.length === 1 && parts[0] !== null) return { text, min: parts[0], max: parts[0] };
  if (parts.length === 2 && parts.every((part) => part !== null)) {
    return { text, min: parts[0], max: parts[1] };
  }
  return { text, min: null, max: null };
};

export function adaptEurosparFeed(feed: Feed, storeName: string, date: string): EurosparOffer[] {
  if (feed.schemaVersion !== 1 || !feed.healthy || !Array.isArray(feed.offers)) return [];
  const from = iso(feed.validity?.from);
  const to = iso(feed.validity?.to);
  const today = iso(date);
  if (!from || !to || !today || today < from || today > to) return [];

  const wanted = normEurosparStore(storeName);
  if (!wanted) return [];

  return feed.offers.flatMap<EurosparOffer>((raw) => {
    const offerFrom = iso(raw.validFrom) ?? from;
    const offerTo = iso(raw.validTo) ?? to;
    if (today < offerFrom || today > offerTo) return [];
    const stores = Array.isArray(raw.stores) ? raw.stores.map(String) : [];
    if (!stores.some((store) => normEurosparStore(store) === wanted)) return [];

    const title = String(raw.name ?? "").replace(/\u00ad\s*/gu, "");
    if (/^(?:hevin\s+)?euron päivät$/iu.test(title.trim())) return [];
    const category = (feed.reviewedCategories ? raw.category : classifySharedProductCategory(title)) ?? raw.category ?? "Muut";
    if (category === "Koti & vapaa-aika") return [];

    const price = num(raw.offerPrice);
    const discountPercent = num(raw.discountPercent);
    if (raw.campaignType === "campaign" && price === null && discountPercent !== null && discountPercent > 0 && discountPercent <= 100) {
      if (!title || !raw.id || !offerFrom || !offerTo) return [];
      const priceText = `−${discountPercent.toLocaleString("fi-FI")} %`;
      const restriction = raw.restriction ? String(raw.restriction) : null;
      return [{
        id: String(raw.id),
        title,
        price: null,
        priceText,
        benefitText: restriction ?? priceText,
        campaignType: "campaign",
        displayOnly: true,
        discountPercent,
        restriction,
        validFrom: offerFrom,
        validTo: offerTo,
        category: String(category),
        eans: [],
        chain: "EUROSPAR",
        storeType: "EUROSPAR",
        source: "EUROSPAR tarjouslehti",
        stores,
        page: typeof raw.page === "number" ? raw.page : null,
      }];
    }
    const multi = raw.multiUnit && typeof raw.multiUnit === "object"
      ? raw.multiUnit as { quantity?: unknown; unit?: unknown }
      : null;
    const quantity = Number.isInteger(multi?.quantity) ? Number(multi?.quantity) : null;
    const rawPriceBasis = String(raw.priceBasis ?? "");
    if (!(price && price > 0) || (rawPriceBasis !== "single-unit" && rawPriceBasis !== "multi-buy-total" && rawPriceBasis !== "per-kg")) return [];
    const priceBasis: EurosparOffer["priceBasis"] = rawPriceBasis;
    if (priceBasis === "multi-buy-total" && (!quantity || quantity < 2)) return [];

    const normalRange = range(raw.normalPrice);
    // The publisher's normal price is per item; the offer is a bundle total.
    // Convert both endpoints, preserving ranges rather than inventing one price.
    if (priceBasis === "multi-buy-total") {
      const normalUnit = norm(raw.normalUnit);
      const compatibleUnit = !normalUnit || normalUnit === "kpl" || normalUnit === norm(multi?.unit);
      if (compatibleUnit && normalRange.min !== null && normalRange.max !== null) {
        normalRange.min = Number((normalRange.min * Number(quantity)).toFixed(2));
        normalRange.max = Number((normalRange.max * Number(quantity)).toFixed(2));
        const money = (value: number) => value.toFixed(2).replace(".", ",");
        normalRange.text = normalRange.min === normalRange.max
          ? money(normalRange.min) : `${money(normalRange.min)}–${money(normalRange.max)}`;
      } else {
        // A weight/litre reference cannot be compared with a counted bundle.
        normalRange.min = normalRange.max = null;
        normalRange.text = null;
      }
    }
    const unitRange = range(raw.unitPrice);

    const offer: EurosparOffer = {
      id: String(raw.id ?? ""),
      title,
      price,
      priceText: `${price.toFixed(2).replace(".", ",")} €${priceBasis === "per-kg" ? " / kg" : ""}`,
      comparisonUnit: raw.unitPriceUnit ? String(raw.unitPriceUnit) : priceBasis === "per-kg" ? "kg" : null,
      normalPrice: normalRange.min === normalRange.max ? normalRange.min : null,
      normalPriceText: normalRange.text,
      normalPriceMin: normalRange.min,
      normalPriceMax: normalRange.max,
      normalPriceBasis: priceBasis,
      unitPrice: unitRange.min === unitRange.max ? unitRange.min : null,
      unitPriceText: unitRange.text && raw.unitPriceUnit
        ? `${unitRange.text} €/${String(raw.unitPriceUnit)}`
        : priceBasis === "per-kg" ? `${price.toFixed(2).replace(".", ",")} €/kg` : null,
      unitPriceMin: unitRange.min,
      unitPriceMax: unitRange.max,
      unit: raw.unitPriceUnit ? String(raw.unitPriceUnit) : null,
      packageSize: raw.size ? String(raw.size) : null,
      offerQuantity: quantity,
      offerUnit: multi?.unit ? String(multi.unit) : priceBasis === "per-kg" ? "kg" : null,
      isWeightedProduct: priceBasis === "per-kg",
      priceBasis,
      singleEquivalentPrice: priceBasis === "multi-buy-total"
        ? Number((price / Number(quantity)).toFixed(4))
        : price,
      discountPercent: typeof raw.discountPercent === "number" ? raw.discountPercent : null,
      restriction: raw.restriction ? String(raw.restriction) : null,
      validFrom: raw.validFrom ? String(raw.validFrom) : from,
      validTo: raw.validTo ? String(raw.validTo) : to,
      category: String(category),
      eans: Array.isArray(raw.eans) ? raw.eans.map(String) : [],
      identityStatus: raw.identityStatus ? String(raw.identityStatus) : null,
      chain: "EUROSPAR",
      storeType: "EUROSPAR",
      source: "EUROSPAR tarjouslehti",
      stores,
      page: typeof raw.page === "number" ? raw.page : null,
      imageUrl: raw.imageUrl ? `/api/eurospar-image?src=${encodeURIComponent(String(raw.imageUrl))}` : null,
    };
    return offer.id && offer.title ? [offer] : [];
  });
}

export async function fetchEurosparOffers(storeName: string, date: string): Promise<EurosparOffer[]> {
  return [bundledFeed, localFeed].flatMap(feed => {
    const sourceRows = new Map((feed as Feed).offers?.map(row => [String(row.id), row]) ?? []);
    return adaptEurosparFeed(feed as Feed, storeName, date).map(row => {
      const sourceRow = sourceRows.get(row.id);
      const source = sourceRow?.sourceEvidence as { pdfSha256?: string } | undefined;
      if (leafletOfferImage(row.id, source?.pdfSha256)) {
        return { ...row, imageUrl: `/api/eurospar-image?id=${encodeURIComponent(row.id)}` };
      }
      const imageUrl = publisherFoodImagePath(sourceRow?.publisherImagePath, "eurospar", source?.pdfSha256);
      return imageUrl ? { ...row, imageUrl } : row;
    });
  });
}
