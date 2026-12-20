export const CITYMARKET_STATUS_URL = "https://www.k-ruoka.fi/k-citymarket";
export type CitymarketAvailabilityNotice = { message: string; reason: string | null; sourceUrl: string | null; checkedAt: string; publicationMissing?: boolean };

// Independently verified from the official page on 22 October. Keep a verified
// notice through failed refreshes, but never indefinitely after the publisher is unreachable.
let lastKnown: { reason: string; checkedAt: string } | null = {
  reason: "PDF-digitarjouslehtipalvelussa on palveluntarjoajan teknisiä ongelmia.",
  checkedAt: "2026-10-22T02:13:22Z",
};
const VERIFIED_NOTICE_MAX_AGE = 24 * 60 * 60 * 1000;
function knownNotice() {
  return lastKnown && Date.now() - Date.parse(lastKnown.checkedAt) <= VERIFIED_NOTICE_MAX_AGE ? lastKnown : null;
}

// Only extract a current, explicit leaflet outage notice. Never render publisher HTML.
export function extractCitymarketOutage(html: string): string | null {
  const text = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ").replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<\/(?:p|div|section|h[1-6])\s*>|<br\s*\/?\s*>/gi, "\n").replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;/g, " ").replace(/&auml;/g, "ä").replace(/&ouml;/g, "ö").replace(/&amp;/g, "&");
  for (const paragraph of text.split(/\n/)) {
    const clean = paragraph.replace(/\s+/g, " ").trim();
    if (/(?:digitarjousleh|tarjousleh)/i.test(clean) && /(?:ei (?:tällä hetkellä )?ole (?:toiminnassa|saatavilla)|ei toimi|teknis(?:istä|ten) ongelmi|häiriö|huoltokatko|tilapäisesti poissa käytöstä)/i.test(clean)) {
      return clean.length <= 650 ? clean : null;
    }
  }
  return null;
}
export function citymarketFailureNotice(reason: string | null, checkedAt = new Date().toISOString()): CitymarketAvailabilityNotice {
  const known = !reason ? knownNotice() : null;
  if (known) { reason = known.reason; checkedAt = known.checkedAt; }
  return { message: reason ? `Citymarketin tarjouslehden tarjouksia ei voida hakea. Citymarketin ilmoittama syy: ${reason}` : "Citymarketin tarjouslehden tarjouksia ei voida hakea. Syy on tuntematon.", reason, sourceUrl: reason ? CITYMARKET_STATUS_URL : null, checkedAt };
}
const AV52_ENTRY = "https://kcm-lehdet.k-ruoka.fi/alkuviikon_tarjouslehdet/";
function is52AvWindow(now = Date.now()) {
  // 00:01 Finnish time on 21 December, through the normal Mon–Wed period.
  return now >= Date.parse("2026-12-20T22:01:00Z") && now < Date.parse("2026-12-23T22:00:00Z");
}
// Called only when the approved national leaflet has no offers. Confirm the
// publisher still points at last week's issue; a network failure proves nothing.
async function getMissing52AvNotice(): Promise<CitymarketAvailabilityNotice | null> {
  try {
    const response = await fetch(AV52_ENTRY, { cache: "no-store", redirect: "follow", signal: AbortSignal.timeout(4000), headers: { accept: "text/html" } });
    if (!response.ok) return null;
    const evidence = String(response.url || "") + " " + (await response.text()).slice(0, 1500000);
    if (!/_51(?:AV|LV)_KCM\//i.test(evidence) || /_52AV_KCM\//i.test(evidence)) return null;
    return {
      message: "K-Citymarket ei ole vielä julkaissut alkuviikon valtakunnallista tarjouslehteä. Siksi nämä tarjoukset puuttuvat Ziiplystä.",
      reason: null, sourceUrl: AV52_ENTRY, checkedAt: new Date().toISOString(), publicationMissing: true,
    };
  } catch { return null; }
}
let cached: { expires: number; notice: CitymarketAvailabilityNotice; av52: boolean } | null = null;
let pending: Promise<CitymarketAvailabilityNotice> | null = null;
export async function getCitymarketFailureNotice(): Promise<CitymarketAvailabilityNotice> {
  const av52 = is52AvWindow();
  if (cached && cached.av52 === av52 && cached.expires > Date.now()) return cached.notice;
  if (pending) return pending;
  pending = (async () => {
    if (av52) {
      const missing = await getMissing52AvNotice();
      if (missing) {
        cached = { expires: Date.now() + 60000, notice: missing, av52 };
        return missing;
      }
    }
    let reason: string | null = null;
    try {
      const response = await fetch(CITYMARKET_STATUS_URL, { cache: "no-store", signal: AbortSignal.timeout(4000), headers: { accept: "text/html" } });
      if (response.ok) {
        const html = (await response.text()).slice(0, 1500000);
        reason = extractCitymarketOutage(html);
        if (reason) lastKnown = { reason, checkedAt: new Date().toISOString() };
        // A complete official page without the notice supersedes the previous outage.
        // A block/error/partial page must not erase a verified reason.
        else if (/K-Citymarket/i.test(html) && /tarjousleh/i.test(html) && /<\/html>/i.test(html)) lastKnown = null;
      }
    } catch { /* An unavailable status page is not evidence of the cause. */ }
    const notice = citymarketFailureNotice(reason);
    cached = { expires: Date.now() + (av52 ? 60000 : 5 * 60000), notice, av52 };
    return notice;
  })();
  try { return await pending; } finally { pending = null; }
}
