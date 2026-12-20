import christmasEuropeFirst from "./eurospar-51-52-26-images-1.json";
import christmasEuropeSecond from "./eurospar-51-52-26-images-2.json";
import christmasTokmanniFirst from "./tokmanni-51-52-26-images-1.json";
import christmasTokmanniSecond from "./tokmanni-51-52-26-images-2.json";
import week51 from "./eurospar-51-26-images.json";
import week50 from "./eurospar-50-26-images.json";
import national from "./eurospar-49-26-images.json";
import localFirst from "./eurospar-mantsala-images-1.json";
import localSecond from "./eurospar-mantsala-images-2.json";
import localFeed from "./eurospar-mantsala-feed.json";

const nationalImages: Record<string, string> = national.images;
const localImages: Record<string, string> = { ...localFirst, ...localSecond };
const localDigest = localFeed.offers[0].sourceEvidence.pdfSha256;

export function leafletOfferImage(id: string, pdfSha256?: string): string | undefined {
  const christmas: Record<string, string>[] =
    pdfSha256 === christmasEuropeFirst.pdfSha256 ? [christmasEuropeFirst.images, christmasEuropeSecond.images] :
    pdfSha256 === christmasTokmanniFirst.pdfSha256 ? [christmasTokmanniFirst.images, christmasTokmanniSecond.images] : [];
  for (const images of christmas) {
    if (Object.hasOwn(images, id)) return images[id];
  }
  const images: Record<string, string> | undefined = pdfSha256 === week51.pdfSha256 ? week51.images :
    pdfSha256 === week50.pdfSha256 ? week50.images :
    pdfSha256 === national.pdfSha256 ? nationalImages :
    pdfSha256 === localDigest ? localImages : undefined;
  return images && Object.hasOwn(images, id) ? images[id] : undefined;
}

export function publisherFoodImagePath(
  path: unknown,
  edition: "eurospar" | "tokmanni",
  pdfSha256?: string,
): string | null {
  if (!pdfSha256 || !/^[a-f0-9]{64}$/.test(pdfSha256) || typeof path !== "string") return null;
  const prefix = `/food-leaflet-images/${edition}/${pdfSha256}/`;
  return path.startsWith(prefix) && /^[a-f0-9]{24}\.jpg$/.test(path.slice(prefix.length)) ? path : null;
}
