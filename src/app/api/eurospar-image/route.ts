import { NextRequest, NextResponse } from "next/server";
import tokmanniFeed from "../../components/ziiply/offerSearch/providers/tokmanni-food-leaflet.json";
import eurosparFeed from "../../components/ziiply/offerSearch/providers/eurospar-feed.json";

import { leafletOfferImage } from "../../components/ziiply/offerSearch/providers/eurosparLeafletImages";
import localFeed from "../../components/ziiply/offerSearch/providers/eurospar-mantsala-feed.json";

export const dynamic = "force-dynamic";

const allowedImages = new Set(
  (Array.isArray((eurosparFeed as any)?.offers) ? (eurosparFeed as any).offers : [])
    .map((offer: any) => String(offer?.imageUrl || "").trim())
    .filter(Boolean),
);

const imageSources = new Map(
  [...eurosparFeed.offers, ...localFeed.offers, ...tokmanniFeed.offers].map(row => [row.id, row.sourceEvidence.pdfSha256]),
);

export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id");
  if (id) {
    const jpeg = leafletOfferImage(id, imageSources.get(id));
    if (!jpeg) return NextResponse.json({ ok: false, error: "Image not found" }, { status: 404 });
    return new NextResponse(Uint8Array.from(Buffer.from(jpeg, "base64")), {
      headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=86400" },
    });
  }
  const source = String(request.nextUrl.searchParams.get("src") || "").trim();
  if (!source || !allowedImages.has(source)) {
    return NextResponse.json({ ok: false, error: "Image not allowed" }, { status: 404 });
  }

  let url: URL;
  try {
    url = new URL(source);
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid image URL" }, { status: 400 });
  }
  if (url.protocol !== "https:") {
    return NextResponse.json({ ok: false, error: "Invalid image protocol" }, { status: 400 });
  }

  const upstream = await fetch(url, {
    cache: "force-cache",
    headers: {
      Accept: "image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8",
      "User-Agent": "Mozilla/5.0 (compatible; Ziiply/1.0; +https://ziiply.fi)",
      "Accept-Language": "fi-FI,fi;q=0.9,en;q=0.7",
    },
  });
  if (!upstream.ok) {
    return NextResponse.json({ ok: false, error: "Upstream image unavailable" }, { status: 502 });
  }
  const contentType = upstream.headers.get("content-type") || "";
  if (!contentType.toLowerCase().startsWith("image/")) {
    return NextResponse.json({ ok: false, error: "Upstream did not return an image" }, { status: 502 });
  }

  return new NextResponse(upstream.body, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
    },
  });
}
