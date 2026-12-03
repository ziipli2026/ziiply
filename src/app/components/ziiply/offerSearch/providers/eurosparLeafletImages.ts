import national from "./eurospar-49-26-images.json";
import localFirst from "./eurospar-mantsala-images-1.json";
import localSecond from "./eurospar-mantsala-images-2.json";
import localFeed from "./eurospar-mantsala-feed.json";

const nationalImages: Record<string, string> = national.images;
const localImages: Record<string, string> = { ...localFirst, ...localSecond };
const localDigest = localFeed.offers[0].sourceEvidence.pdfSha256;

export function leafletOfferImage(id: string, pdfSha256?: string): string | undefined {
  const images = pdfSha256 === national.pdfSha256 ? nationalImages :
    pdfSha256 === localDigest ? localImages : undefined;
  return images && Object.hasOwn(images, id) ? images[id] : undefined;
}
