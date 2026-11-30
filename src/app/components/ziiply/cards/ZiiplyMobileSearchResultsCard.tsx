"use client";
import ProductEnergy from "./ProductEnergy";

// ZiiplyMobileSearchResultsCard v14-loytoluettelo
// - Pitkälle / loputtomalle listalle optimoitu matala tuoterivi.
// - Tuotekuva vasemmalla, jotta rivi pysyy matalana.
// - Ulkoasu linjassa PickCardin paperi/emali-tyylin kanssa.
// - Tuotenimi keskialueelle, kauppa ja vertailuhinta alemmaksi.
// - Hinta ja Lisää-nappi oikeaan alakulmaan samalle linjalle.
// - Lista on oma scrollialue.

import { productMoneyEuros } from "../productMoney";
import { formatSearchResultComparisonPrice } from "../search/searchResultComparisonPrice";
import React, { useState, useEffect } from "react";

export type ZiiplyMobileSearchResultProduct = {
  id?: string | number;
  ean?: string | number;
  name?: string;
  title?: string;
  displayName?: string;
  brandName?: string;
  chain?: string;
  store?: string;
  storeName?: string;
  __storeQuotes?: { store: string; price: number }[];
  price?: number | string | null;
  image?: string;
  imageUrl?: string;
  pictureUrl?: string;
  comparisonPrice?: string | number | null;
  comparisonPriceText?: string | number | null;
  unitPrice?: string | number | null;
  pricePerUnit?: string | number | null;
  comparisonUnit?: string;
  priceUnit?: string;
  packageSize?: string;
  unit?: string;
  product?: any;
  [key: string]: any;
};

export type ZiiplyMobileSearchResultsCardProps = {
  open?: boolean;
  loading?: boolean;
  completing?: boolean;
  title?: string;
  emptyText?:string;
  products?: ZiiplyMobileSearchResultProduct[];
  onClose?: () => void;
  onSkip?: () => void;
  onDownloadDebug?: () => void;
  compact?: boolean;
  onAddProduct?: (product: ZiiplyMobileSearchResultProduct) => void;
};

const cooper = '"Cooper Black","Cooper Std Black",Georgia,serif';
const copper = '"Copperplate","Baskerville",Georgia,serif';

function firstText(...values: unknown[]) {
  for (const value of values) {
    const text = String(value ?? "").trim();
    if (text) return text;
  }
  return "";
}

function cleanText(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function getName(product: ZiiplyMobileSearchResultProduct) {
  return cleanText(
    firstText(
      product.name,
      product.title,
      product.displayName,
      product.brandName,
      product.product?.name,
      product.product?.title,
      product.product?.displayName,
      "Tuote",
    ),
  );
}

function getImage(product: ZiiplyMobileSearchResultProduct) {
  return firstText(
    product.image,
    product.imageUrl,
    product.pictureUrl,
    product.product?.image,
    product.product?.imageUrl,
    product.product?.pictureUrl,
  );
}

function getStore(product: ZiiplyMobileSearchResultProduct) {
  const chain = firstText(product.chain, product.product?.chain);
  const store = firstText(
    product.storeName,
    product.store,
    product.product?.storeName,
    product.product?.store,
  );

  if (chain && store) return `${chain} · ${store}`;
  return chain || store;
}

function numericValue(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) return value;

  const raw = String(value ?? "").trim();
  if (!raw) return null;

  const match = raw.replace(/\s/g, "").replace(",", ".").match(/-?\d+(?:\.\d+)?/);
  if (!match) return null;

  const parsed = Number(match[0]);
  return Number.isFinite(parsed) ? parsed : null;
}

function priceToEuros(value: unknown, product: ZiiplyMobileSearchResultProduct) {
  return productMoneyEuros(value, product.priceAmountUnit ?? product.product?.priceAmountUnit ?? "cent");
}

function pickRawPrice(product: ZiiplyMobileSearchResultProduct) {
  const candidates = [
    product.price,
    product.product?.price,
    product.product?.currentPrice,
    product.product?.salePrice,
  ];

  for (const candidate of candidates) {
    if (candidate == null || candidate === "") continue;
    return candidate;
  }

  return null;
}

function formatMainPrice(value: unknown, product: ZiiplyMobileSearchResultProduct) {
  const euros = priceToEuros(value, product);
  if (euros == null) return "";

  return (
    euros.toLocaleString("fi-FI", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }) + " €"
  );
}

export default function ZiiplyMobileSearchResultsCard({
  open = false,
  loading = false,
  completing = false,
  title = "Löydökset",
  emptyText="Ei löydöksiä luettelossa vielä.",
  products = [],
  onClose,
  onSkip,
  onDownloadDebug,
  compact = false,
  onAddProduct,
}: ZiiplyMobileSearchResultsCardProps) {
  const [expandedProduct, setExpandedProduct] = useState<ZiiplyMobileSearchResultProduct | null>(null);
  const resultsPending = loading || completing;
  useEffect(() => { if (resultsPending) setExpandedProduct(null); }, [resultsPending]);
  // Lidl's public research catalog has no verified normal prices. Do not render
  // these observations as products or offer an add-to-cart action.
  const isUnpricedLidlResearch = (product: ZiiplyMobileSearchResultProduct) =>
    product.source === "lidl.fi-public-research" ||
    ((product.priceVerified === false || product.product?.priceVerified === false) &&
      String(product.chain ?? product.__chain ?? product.product?.chain ?? "").toUpperCase() === "LIDL");
  const hasUnpricedLidlResearch = products.some(isUnpricedLidlResearch);
  const visibleProducts = products.filter(product => !isUnpricedLidlResearch(product));
  if (!open) return null;

  const expandedComparison = expandedProduct
    ? formatSearchResultComparisonPrice(expandedProduct, priceToEuros(pickRawPrice(expandedProduct), expandedProduct))
    : "";

  return (
    <div className="pointer-events-none fixed inset-0 z-[95] flex items-stretch justify-center bg-slate-950/22 px-2 pb-[calc(env(safe-area-inset-bottom)+5.45rem)] pt-[calc(env(safe-area-inset-top)+0.75rem)] backdrop-blur-[3px]">
      <section data-testid="mobile-normal-search-results" data-search-loading={loading || completing ? "true" : "false"} className={`pointer-events-auto relative flex h-full w-full ${compact ? "max-w-[25rem] rounded-[1.35rem]" : "max-w-[28rem] rounded-[2rem]"} flex-col overflow-hidden border-[5px] border-[#6d5128] bg-[#fff6db] shadow-[0_12px_0_rgba(72,51,22,0.22),0_22px_48px_rgba(0,0,0,0.22),inset_0_0_0_2px_rgba(255,255,255,0.74)]`}>
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.055]"
          style={{
            backgroundImage:
              "radial-gradient(#4b3417 0.55px, transparent 0.55px)",
            backgroundSize: "8px 8px",
          }}
          aria-hidden="true"
        />

        <header className="relative z-20 shrink-0 px-4 pb-3 pt-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1 pt-[0.05rem]">
              <div
                className="relative h-5 text-[0.78rem] font-black uppercase tracking-[0.42em] text-[#7d6b45]"
                style={{ fontFamily: copper }}
              >
                <span className={loading || completing ? "invisible" : ""}>LÖYTÖLUETTELO</span>
                <span role="status" aria-live="polite" className="absolute inset-0 truncate text-sm normal-case tracking-normal">{loading ? "Haetaan tuotteita…" : completing ? "Haetaan lisää tuotteita…" : ""}</span>
              </div>

              <div className="mt-1">
                {onSkip && <div className="min-h-11 pl-6">
                  {(loading || products.length > 0) && <button type="button" disabled={loading} onClick={onSkip} className="min-h-11 whitespace-nowrap bg-transparent px-1 text-sm font-bold text-[#123d32] underline underline-offset-4 disabled:opacity-45">Ohita tuote →</button>}
                </div>}
                <div
                  className="min-w-0 truncate text-[1.08rem] font-black italic text-[#123d32]"
                  style={{ fontFamily: cooper }}
                  title={title || "Tuotteet"}
                >
                  {title || "Tuotteet"}
                </div>
              </div>
            </div>

            {!compact && !loading && !completing && onClose && (
              <button
                type="button"
                onClick={onClose}
                className="pointer-events-auto grid h-[2.55rem] w-[2.55rem] shrink-0 place-items-center rounded-full border-[3px] border-[#17573c] bg-[#fff9dd] text-xl font-black text-[#174c35]"
                aria-label="Takaisin hakuun"
                title="Takaisin hakuun"
              >
                ←
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="pointer-events-auto grid h-[2.55rem] w-[2.55rem] shrink-0 place-items-center rounded-full border-[3px] border-[#6f5730] bg-[#fff2cb] text-[1.25rem] font-black leading-none text-[#513d1f] shadow-[0_3px_0_rgba(91,72,44,0.24)] active:translate-y-[1px]"
              aria-label="Sulje löydökset"
              title="Sulje"
            >
              ×
            </button>
          </div>
        </header>

        <div className="relative z-10 min-h-0 flex-1 overflow-y-auto px-3 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <div className="space-y-2">
            {loading && products.length === 0 && (
              <div className="rounded-[1.45rem] border-[3px] border-[#d4ba73] bg-[#fff4d6] px-5 py-8 text-center text-[1rem] font-black text-[#78633a] shadow-[0_4px_0_rgba(91,72,44,0.12)]">
                Haetaan löytöluetteloa…
              </div>
            )}

            {!loading && visibleProducts.length === 0 && !hasUnpricedLidlResearch && (
              <div className="rounded-[1.45rem] border-[3px] border-[#d4ba73] bg-[#fff4d6] px-5 py-8 text-center text-[1rem] font-black text-[#78633a] shadow-[0_4px_0_rgba(91,72,44,0.12)]">
                {onSkip ? <>
                  <p><strong className="text-[#123d32]">{title || "Aines"}</strong>: sopivaa tuotetta ei löytynyt valitun kaupan hakutiedoista.</p>
                  <button type="button" onClick={onSkip} className="mx-auto mt-4 block min-h-11 bg-transparent px-3 text-lg font-bold text-[#123d32] underline underline-offset-4">Ohita tuote →</button>
                </> : emptyText}
              </div>
            )}

            {hasUnpricedLidlResearch && !loading && !onSkip && (
              <div role="status" className="rounded-[1.15rem] border-[3px] border-[#8c6934] bg-[#fffdf8] px-4 py-5 text-center text-sm font-bold text-[#123d32]">Lidl ei ole mukana normaalihintojen tuotehaussa, koska ajantasaisia normaalihintoja ei ole saatavilla julkisista lähteistä.</div>
            )}
            {visibleProducts.filter((product, index, all) => {
              const ean = String(product.ean ?? product.product?.ean ?? "").replace(/\D/g, "");
              // The same EAN can arrive from multiple selected stores. Keep the
              // first (already price-ranked) product, but retain distinct items
              // without a valid barcode rather than collapsing them together.
              if (!/^(?:\d{8}|\d{12,14})$/.test(ean)) return true;
              return all.findIndex(item => String(item.ean ?? item.product?.ean ?? "").replace(/\D/g, "") === ean) === index;
            }).map((product, index) => {
                const image = getImage(product);
                const name = getName(product);
                const rawPrice = pickRawPrice(product);
                const researchOnly = product.priceVerified === false || product.product?.priceVerified === false;
                // observedPriceEur is explicitly stored in euros, never cents.
                const observedEuros = numericValue(product.observedPriceEur);
                const observedPrice = researchOnly && observedEuros != null && observedEuros >= 0
                  ? `${observedEuros.toLocaleString("fi-FI", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`
                  : "";
                const price = researchOnly ? "" : formatMainPrice(rawPrice, product);
                const comparison = researchOnly ? "" : formatSearchResultComparisonPrice(product, priceToEuros(rawPrice, product));

                return (
                  <article data-testid="normal-search-result" data-ean={String(product.ean ?? product.product?.ean ?? "")}
                    key={`${String(product.ean ?? product.product?.ean ?? product.id ?? "item")}-${index}`}
                    aria-busy={resultsPending} className={`relative flex items-start ${compact?"gap-2 rounded-[0.85rem] px-2 py-2":"gap-3 rounded-[1.15rem] px-2.5 py-2.5"} overflow-hidden border-[3px] border-[#8c6934] bg-[#fffdf8] shadow-[0_3px_0_rgba(91,72,44,0.12)] ${resultsPending ? "grayscale opacity-55" : ""}`}
                  >
                    <div className={`flex shrink-0 flex-col items-center gap-1.5 ${compact?"w-[4.6rem]":"w-[5.8rem]"}`}>
                      <button type="button" disabled={resultsPending} onClick={() => setExpandedProduct(product)} aria-label={`Näytä tuotteen ${name} suurempi kuva ja tiedot`} className={`flex ${compact?"h-[4.1rem] w-[4.1rem]":"h-[5.15rem] w-[5.15rem]"} items-center justify-center overflow-hidden rounded-[0.65rem] border border-[#e6dcc3] bg-[#faf5e9]`}>
                        {image ? (
                          <img src={image} alt="" className="h-full w-full object-contain" loading="lazy" />
                        ) : (
                          <span aria-hidden="true" className="text-[0.61rem] font-bold uppercase tracking-[0.08em] text-[#aa9b7d]">Ei kuvaa</span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onAddProduct?.(product)}
                        disabled={resultsPending || !onAddProduct}
                        aria-label={`Lisää koriin: ${name}, ${price || "hinta puuttuu"}`}
                        className="flex min-h-[3.1rem] w-full flex-col items-center justify-center rounded-[0.6rem] border-[2px] border-[#496443] bg-[linear-gradient(180deg,#edf4d9_0%,#dce8c3_100%)] px-1 py-1 text-[#087237] active:translate-y-[1px] disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <span className="whitespace-nowrap text-[1.05rem] font-black leading-tight" style={{ fontFamily: cooper }}>{price || "—"}</span>
                        <span className="whitespace-nowrap text-[0.57rem] font-black leading-tight text-[#244525]">🛒 Lisää koriin</span>
                      </button>
                    </div>
                    <div className="min-w-0 flex-1 pt-0.5">
                      <div className={`${compact?"text-[0.78rem]":"text-[0.86rem]"} break-words font-black leading-tight text-[#123d32]`} style={{ fontFamily: cooper }}>{name}</div>
                      {(product.ean || product.product?.ean) && (
                        <div className="mt-1 break-all text-[0.61rem] font-bold text-[#8a7a55]">
                          EAN {String(product.ean || product.product?.ean)}
                        </div>
                      )}
                      <ProductEnergy ean={product.ean || product.product?.ean} nutrition={product.nutrition ?? product.product?.nutrition} quantity={product.packageSize ?? product.product?.packageSize ?? product.product?.quantity} />
                      {product.__storeQuotes?.map(quote => (
                        <div key={quote.store} className="mt-1 text-[0.68rem] font-bold text-[#78633a]">
                          {quote.store} · {quote.price.toFixed(2).replace(".", ",")} €
                        </div>
                      ))}
                      {!product.__storeQuotes?.length && product.storeName === "Tokmanni / SPAR verkkovalikoima" && (
                        <div className="mt-1 text-[0.65rem] font-bold text-[#78633a]">Tokmanni / SPAR verkkohinta</div>
                      )}
                      {researchOnly && (
                        <div className="mt-1 text-[0.65rem] font-bold leading-tight text-[#78633a]">
                          {observedPrice ? `Havaittu ${observedPrice} (${product.observedDate ?? "päiväys puuttuu"}) · ei vahvistettu` : "Hinta ei vahvistettu"}
                        </div>
                      )}
                      {!researchOnly && comparison && (
                        <div className="mt-1 break-words text-[0.68rem] font-black text-[#8a7a55]">{comparison}</div>
                      )}
                    </div>
                  </article>
                );
              })}
          </div>
        </div>
        {expandedProduct && !resultsPending && (
          <div className="pointer-events-auto absolute inset-0 z-[80] flex items-center justify-center bg-[#1c251c]/60 p-3" role="dialog" aria-modal="true" aria-label="Suurennettu tuotenäkymä">
            <div className="max-h-full w-full max-w-[26rem] overflow-y-auto rounded-[1.2rem] border-[3px] border-[#8c6934] bg-[#fffdf8] p-3 shadow-xl">
              <div className="mb-3 flex items-center justify-between gap-2">
                <strong className="text-[#123d32]">Tuotetiedot</strong>
                <button type="button" onClick={() => setExpandedProduct(null)} aria-label="Sulje tuotenäkymä" className="rounded-lg border border-[#8c6934] px-3 py-1 font-black">✕</button>
              </div>
              <div className="flex items-start gap-3">
                <div className="flex w-[7.5rem] shrink-0 flex-col gap-2">
                  <div className="flex h-[7.5rem] items-center justify-center rounded-lg border border-[#e6dcc3] bg-[#faf5e9]">
                    {getImage(expandedProduct) ? <img src={getImage(expandedProduct)} alt="" className="h-full w-full object-contain" /> : <span className="text-xs text-[#78633a]">Ei kuvaa</span>}
                  </div>
                  <button type="button" disabled={resultsPending || !onAddProduct} onClick={() => onAddProduct?.(expandedProduct)} className="flex min-h-[3.4rem] flex-col items-center justify-center rounded-lg border-2 border-[#496443] bg-[#dce8c3] px-1 text-[#087237] disabled:opacity-45">
                    <strong className="text-lg">{expandedProduct.priceVerified === false || expandedProduct.product?.priceVerified === false ? "—" : formatMainPrice(pickRawPrice(expandedProduct), expandedProduct) || "—"}</strong>
                    <span className="text-xs font-black text-[#244525]">🛒 Lisää koriin</span>
                  </button>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="break-words font-black leading-tight text-[#123d32]">{getName(expandedProduct)}</div>
                  {expandedComparison && <div className="mt-2 text-sm text-[#78633a]">{expandedComparison}</div>}
                  {(expandedProduct.ean || expandedProduct.product?.ean) && <div className="mt-2 break-all text-xs text-[#78633a]">EAN {String(expandedProduct.ean || expandedProduct.product?.ean)}</div>}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

export { ZiiplyMobileSearchResultsCard };
