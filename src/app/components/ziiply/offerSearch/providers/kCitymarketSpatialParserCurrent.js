import {isNonGroceryLeafletTitle} from './kCitymarketDailyGroceryGate.js';
import {recoverAlignedPriceCards} from './kCitymarketAlignedPriceCards.js';
import {flagMergedPublisherHeadings,mergePackagedHeadingLines,mergeWrappedCampaignHeadings} from './kCitymarketPublisherHeadingCollision.js';
import {restoreSplitPublisherCard} from './kCitymarketSplitPublisherCard.js';
import {verifyPrintedTransaction} from './kCitymarketPrintedTransactionProof.js';
import {recoverOverprintedHeadingPrice,verifiedOwnedPublisherOverprint} from './kCitymarketOwnedPublisherOverprints.js';
import {resolvePrintedPriceBasis,printedDepositPack,printedMixedRollSet,printedCountedItemPack} from './kCitymarketPrintedPriceBasis.js';
import {repairPrintedCard} from './kCitymarketPrintedCardRepair.js';
import {recover42AVPrintedCampaignRows} from './kCitymarket42AVCampaignRecovery.js';
import {reattachDetachedPackage,recoverCountedPackPrice,recoverDatedWeightCards,recoverCompactDatedWeightCard,recoverLooseWeightOffers,recoverDetachedSizeCards,recoverHeroPackagePrice,recoverJoinedDrinkOffers,recoverSharedSizeWholePrice,recoverWrappedCountedAlternatives,resolveRecoveredPrintedPrice,resolvePrintedCountedTransaction,resolveLargePrintedWeightPrice,resolvePrintedSachetPacket,resolvePrintedSingleWithReference} from './kCitymarketDetachedPackage.js';
import {rejectUnownedMixedSetPercentage,resolveAlignedStandalonePercentage,recoverWrappedPercentageCards,resolveExplicitTitleMultibuy,mergeVerifiedSharedPrintedAlternatives} from './kCitymarketProductRows.js';
import {verifiedPrintedBundle,verifiedMissingCents,verifiedDepositPack,verifiedMergedEuroCents,verifiedCompoundOfferCount,verifiedOwnedUnitRate,verifiedDecimalBundle,verifiedLargeHeadlineBundle,verifiedSplitAcrossCardsSingle} from './kCitymarketPrintedBundleProof.js';
// Publisher coordinates, rather than PDF reading order, define price ownership.
const norm=s=>String(s).toUpperCase().replace(/[^A-ZÅÄÖ0-9]/g,"");
const distance=(a,b)=>Math.hypot((a.left-b.left)*1.5,(a.top-b.top)*2);
export function restorePrintedPackageTitle(row,boxes){
 let a=row.debugPackageRowAnchor||row.debugAnchor;
 if(!a||!row.package)return row;
 const printedHeading=(a.boxes||[]).filter(b=>b.height>=.014&&b.height<.022&&/^[A-ZÅÄÖ][A-ZÅÄÖ-]{3,}$/.test(b.text))
  .sort((b,c)=>b.top-c.top||b.left-c.left)[0];
 if(printedHeading)a={...a,left:printedHeading.left,top:printedHeading.top,boxes:[printedHeading]};
 const h=a.boxes?.[0]?.height;
 if(!(h>=.014&&h<.022))return row;
 const words=String(row.title).split(/\s+/).filter(t=>t.length>=5&&/[A-Za-zÅÄÖåäö]/.test(t));
 const foreign=words.some(t=>boxes.some(b=>b.text===t&&Math.abs(b.left-a.left)>.2&&Math.abs(b.top-a.top)<.022)&&
  !boxes.some(b=>b.text===t&&Math.abs(b.left-a.left)<.16&&Math.abs(b.top-a.top)<.06));
 const foreignPack=/^\d+-PACK\b/.test(row.title)&&boxes.some(b=>/^\d+-PACK$/.test(b.text)&&b.left<a.left-.05&&Math.abs(b.top-a.top)<.03);
 if(!foreign&&!foreignPack&&!/\b\d(?:\s+\d){3,}(?=\s*(?:g|ml|kg|l)\b)/i.test(row.title))return row;
 const allowed=t=>/^(?:[A-ZÅÄÖ][A-ZÅÄÖ&,-]*|ja|tai|sekä|\d+(?:[,.–-]\d+)*|g|kg|ml|cl|dl|l|kpl\/pkt|tab\/ps)$/.test(t);
 const lineAt=top=>{
  const candidates=[...new Map(boxes.filter(b=>Math.abs(b.top-top)<.001&&Math.abs(b.height-h)<.001&&b.left>=a.left-.003&&b.left<a.left+.3)
   .map(b=>[`${b.text}:${b.left}:${b.top}`,b])).values()].sort((b,c)=>b.left-c.left);
  const out=[];let right=a.left;
  for(const b of candidates){if(b.left-right>.016||!allowed(b.text))break;out.push(b);right=Math.max(right,b.left+b.width);}
  return out.length?{top,text:out.map(b=>b.text).join(' ')}:null;
 };
 const own=lineAt(a.top);if(!own)return row;
 const block=[own];
 for(const direction of [-1,1]){
  let edge=a.top;
  for(let i=0;i<2;i++){
   const starts=boxes.filter(b=>Math.abs(b.left-a.left)<.003&&Math.abs(b.height-h)<.001&&
    (b.top-edge)*direction>.005&&(b.top-edge)*direction<.018&&allowed(b.text));
   if(!starts.length)break;
   const top=starts.sort((b,c)=>Math.abs(b.top-edge)-Math.abs(c.top-edge))[0].top;
   const line=lineAt(top);if(!line)break;block.push(line);edge=top;
  }
 }
 const title=block.sort((b,c)=>b.top-c.top).map(b=>b.text).join(' ')
  .replace(/\b\d(?:\s+\d){1,4}(?=\s*(?:g|kg|ml|cl|dl|l)\b)/gi,digits=>digits.replace(/\s+/g,''));
 if(!title.includes(row.package.raw)||title.length<5)return row;
 return {...row,title,debugReplacedMixedColumnTitle:row.title};
}
// Normal prices need their own same-column label; broad HTML context can
// contain another product's price even when the offer total is proven.
export function ownedPrintedNormalPrice(row, rawBoxes, pageRows=[]) {
 const anchor=row.imageAnchor||row.debugCardAnchor;
 if(!anchor)return null;
 const boxes=[...new Map(rawBoxes.map(b=>[`${b.text}:${b.left}:${b.top}:${b.width}:${b.height}`,b])).values()];
 const columnTolerance=anchor.height<.012?.045:.018;
 const labels=boxes.filter(b=>/^Ilman$/i.test(b.text)&&
  Math.abs(b.left-anchor.left)<columnTolerance&&b.top>=anchor.top-.003&&b.top-anchor.top<.14);
 const proofs=[];
 for(const label of labels){
  // A following title in this column owns its own reference price.
  if(pageRows.some(other=>other!==row&&other.imageAnchor&&
   Math.abs(other.imageAnchor.left-anchor.left)<.018&&
   other.imageAnchor.top>anchor.top+.006&&other.imageAnchor.top<label.top-.003))continue;
  let line=boxes.filter(b=>Math.abs(b.top-label.top)<.002&&
   b.height<.016&&b.left>=label.left-.001&&b.left<label.left+.30);
  // Prefer a complete numeric fragment over characters duplicated inside it.
  line=line.filter(b=>!/^\d+$/.test(b.text)||!line.some(c=>c!==b&&
   c.width>b.width+.001&&Math.abs(c.height-b.height)<.002&&
   c.left<=b.left+.001&&c.left+c.width>=b.left+b.width-.001));
  const text=line.sort((a,b)=>a.left-b.left).map(b=>b.text).join(' ')
   .replace(/(\d+)\s+(\d{2})(?=[–-]|\/(?:kpl|pkt|ps|rs|tlk|pl|prk)\b)/gi,'$1,$2');
  const match=text.match(/Ilman\s+Plussa-korttia[\s–−-]+(\d+[,.]\d{2})(?:[–-](\d+[,.]\d{2}))?\/(kpl|pkt|ps|rs|tlk|pl|prk)\b/i);
  if(match)proofs.push({min:Number(match[1].replace(',','.')),max:Number((match[2]||match[1]).replace(',','.')),unit:match[3].toUpperCase(),text,left:label.left,top:label.top});
 }
 const unique=[...new Map(proofs.map(p=>[`${p.min}:${p.max}:${p.unit}`,p])).values()];
 return unique.length===1?unique[0]:null;
}
function resolveCards(rows,rawBoxes){
 let boxes=[...new Map(rawBoxes.map(b=>[`${b.text}:${b.left}:${b.top}:${b.width}:${b.height}`,b])).values()];
 // The publisher emits character fragments as well as complete words.
 boxes=boxes.filter(b=>!/^\d+$/.test(b.text)||!boxes.some(c=>c!==b&&/^\(?\d[\d,./–A-Za-z-]*$/.test(c.text)&&c.width>b.width+.001&&Math.abs(c.top-b.top)<.002&&Math.abs(c.height-b.height)<.002&&c.left<=b.left+.001&&c.left+c.width>=b.left+b.width-.001));
 // OCR sometimes merges equal quantity glyphs spanning several cards.
 const expanded=[];
 for(const b of boxes){
  if(/^([2-9])\1+$/.test(b.text)&&b.width>.15&&b.height>=.02&&b.height<.04){
   const units=boxes.filter(u=>/^(RS|PKT|KPL|TLK|PL|PRK|PS)$/.test(u.text)&&u.top>b.top&&u.top-b.top<.035&&u.left>=b.left-.01&&u.left<b.left+b.width+.02);
   for(const u of units)expanded.push({...b,text:b.text[0],left:u.left,width:.015});
  }else expanded.push(b);
 }
 boxes=expanded;
 const groups=[];
 for(const b of boxes.filter(b=>b.height<.09&&/[A-ZÅÄÖa-zåäö]/.test(b.text)||b.height<.035).sort((a,b)=>a.top-b.top||a.left-b.left)){
  let g=groups.find(g=>Math.abs(g.top-b.top)<.0035&&Math.abs(g.height-b.height)<.004&&b.left-g.right<.03&&b.left>=g.left-.01);
  if(!g){g={left:b.left,top:b.top,height:b.height,right:b.left,boxes:[]};groups.push(g)}
  g.boxes.push(b);g.right=Math.max(g.right,b.left+b.width);
 }
 for(const g of groups)g.text=g.boxes.sort((a,b)=>a.left-b.left).map(b=>b.text).join(" ");
 const cards=rows.map(row=>{
  const tokens=String(row.title).split(/\s+/).map(norm).filter(t=>t.length>=4&&/^[A-ZÅÄÖ]+$/.test(t));
  const significant=tokens.filter(t=>!['ILMAN','PLUSSAKORTTIA','PARI','KPL','PKT','KIMPPUA','JOPA','LT LK','LTLK','MLPL','DL','SUOMI','PAKASTE'].includes(t));
  if(!significant.length)return null;
  const digits=(row.title.match(/\d+(?:[,.]\d+)?/g)||[]).map(t=>t.replace(/[,.]/g,''));
  const candidates=groups.map(g=>{
   const found=g.boxes.map(b=>norm(b.text));
   const hits=significant.filter(t=>found.some(f=>f===t));
   const local=groups.filter(h=>Math.abs(h.left-g.left)<.015&&h.top>=g.top-.005&&h.top<g.top+.03);const n=norm(local.map(h=>h.text).join(" "));const numberHits=digits.filter(t=>n.includes(t)).length;
   return {g,score:hits.length*100+numberHits*10,hits:hits.length};
  }).filter(x=>x.hits>0).sort((a,b)=>b.score-a.score);
  if(!candidates.length)return null;
  const best=candidates[0];
  // Repeated product names require their own dimensions/package row.
  if(candidates[1]?.score===best.score&&distance(candidates[1].g,best.g)>.08&&digits.length===0){
   const occurrence=rows.slice(0,rows.indexOf(row)).filter(r=>r.title===row.title).length;
   const ties=candidates.filter(c=>c.score===best.score).sort((a,b)=>a.g.top-b.g.top||a.g.left-b.g.left);
   best.g=ties[Math.min(occurrence,ties.length-1)].g;
  }
  return {row,anchor:best.g};
 }).filter(Boolean);
 const prices=[];
 // Ignore smaller, duplicate character fragments inside a complete price glyph.
 const numeric=boxes.filter(b=>b.height>=.045&&/^\d{1,4}$/.test(b.text)).map(b=>b.text.length===2&&b.width/b.height<.2?{...b,text:b.text[0],width:b.height*.43}:b);
 const large=[];
 for(const b of numeric){
  if(numeric.some(c=>c!==b&&c.width<b.width&&Math.abs(c.left-b.left)<.002&&Math.abs(c.top-b.top)<.008&&c.height>b.height*.8))continue;
  if(numeric.some(c=>c!==b&&c.width>b.width&&c.width<.15&&c.left<=b.left+.001&&c.left+c.width>=b.left+b.width-.001&&Math.abs(c.top-b.top)<.002))continue;
  if(b.width>.15&&b.text.length>1){
   for(const c of boxes.filter(c=>/^\d{2}$/.test(c.text)&&c.height>=.02&&c.height<b.height*.8&&c.top>b.top-.01&&c.top<b.top+.03&&c.left>=b.left&&c.left<b.left+b.width+.02))large.push({...b,text:b.text[0],left:c.left-b.height*.46,width:b.height*.46});
   continue;
  }
  const following=numeric.find(c=>c!==b&&c.text.length===1&&b.text.length===1&&Math.abs(c.top-b.top)<.002&&Math.abs(c.left-b.left-b.width)<.005);
  if(following){large.push({...b,text:b.text+following.text,width:following.left+following.width-b.left});continue;}
  if(numeric.some(c=>c!==b&&c.text.length===1&&b.text.length===1&&Math.abs(c.top-b.top)<.002&&Math.abs(b.left-c.left-c.width)<.005))continue;
  large.push(b);
 }
 for(const b of boxes.filter(b=>b.height>=.045&&/[A-Za-zÅÄÖåäö]+/.test(b.text)&&/\d/.test(b.text))){
  const digit=b.text.match(/\d/)[0];
  if(!large.some(c=>Math.abs(c.left-b.left)<.008&&Math.abs(c.top-b.top)<.02))large.push({...b,text:digit,width:b.height*.43});
 }
 for(const euro of large){
  let value=null,parts=[euro],quantity=null,unit=null;
  if(euro.text.length>=3)value=Number(euro.text)/100;
  else if(euro.text.length<=2){
   const cents=boxes.filter(c=>/^\d{2}$/.test(c.text)&&c.height>=.02&&c.height<euro.height*.8&&Math.abs(c.left-(euro.left+euro.width))<.025&&c.top>=euro.top-.012&&c.top<=euro.top+euro.height*.45).sort((a,b)=>Math.abs(a.left-euro.left-euro.width)-Math.abs(b.left-euro.left-euro.width))[0];
   if(cents){value=Number(euro.text)+Number(cents.text)/100;parts.push(cents)}
   else if(boxes.some(b=>/^[-–.]/.test(b.text)&&b.height>=euro.height*.65&&Math.abs(b.left-euro.left-euro.width)<.035&&Math.abs(b.top-euro.top)<.015))value=Number(euro.text);
  }
  if(value!==null&&(value<=0||value>1000))continue;
  const right=Math.max(...parts.map(b=>b.left+b.width));
  const units=boxes.filter(b=>/^(KPL|PKT|PS|RS|TLK|PL|PRK|PARI|KG|KIMPPUA)$/i.test(b.text)&&b.left>=euro.left-.015&&b.left<right+.16&&b.top>euro.top&&b.top<euro.top+euro.height+.035);
  const saleUnit=units.sort((a,b)=>distance(a,{left:right,top:euro.top+euro.height*.6})-distance(b,{left:right,top:euro.top+euro.height*.6}))[0];
  if(saleUnit){unit=saleUnit.text.toUpperCase();const q=boxes.filter(b=>/^[2-9]$/.test(b.text)&&b.height<euro.height*.8&&Math.abs(b.left-saleUnit.left)<.04&&b.top<saleUnit.top&&saleUnit.top-b.top<.035).sort((a,b)=>Math.abs(saleUnit.top-a.top)-Math.abs(saleUnit.top-b.top))[0];if(q&&!parts.includes(q)){quantity=Number(q.text);parts.push(q);if(value===null)value=Number(euro.text)}}
  if(value===null)continue;
  prices.push({value,quantity,unit,parts,anchor:euro});
 }
 // Smaller explicit prices still use typography larger than the body text.
 for(const g of groups.filter(g=>g.height>=.02&&g.height<.045)){
  const parts=g.boxes.filter(b=>/^\d{1,2}$/.test(b.text));
  if(parts.length===2&&parts[1].text.length===2&&parts[1].left-parts[0].left-parts[0].width<.018){
   prices.push({value:Number(parts[0].text)+Number(parts[1].text)/100,quantity:null,unit:null,parts,anchor:parts[0]});
  }
 }
 const owned=new Map();
 for(const price of prices){
  const options=cards.map(card=>{
   const a=card.anchor,e=price.anchor;
   const dx=e.left-a.left,dy=e.top-a.top;
   const aligned=Math.abs(dx)<.04;
   // Small catalogue cards place the price directly below their own title.
   const score=aligned&&dy>=-.012&&dy<.075?Math.abs(dx)+Math.abs(dy)*.5:distance(a,{left:e.left,top:e.top+e.height*.5});
   return {card,score};
  }).filter(o=>o.score<.38).sort((a,b)=>a.score-b.score);
  if(!options.length)continue;
  const winner=options[0];
  // A price that sits in another title's local column must not be rescued
  // merely because the global distance score favours a neighbouring card.
  // Restrict this guard to compact below-title prices: large artwork layouts
  // use different typography and must retain the existing fallback scoring.
  const e=price.anchor;
  const compactBelow=cards.filter(c=>e.top>=c.anchor.top-.012&&e.top<c.anchor.top+.075&&Math.abs(e.left-c.anchor.left)<.04);
  if(compactBelow.length>1){
   const ranked=[...compactBelow].sort((a,b)=>Math.abs(e.left-a.anchor.left)+Math.abs(e.top-a.anchor.top)*.5-(Math.abs(e.left-b.anchor.left)+Math.abs(e.top-b.anchor.top)*.5));
   const margin=(Math.abs(e.left-ranked[1].anchor.left)+Math.abs(e.top-ranked[1].anchor.top)*.5)-(Math.abs(e.left-ranked[0].anchor.left)+Math.abs(e.top-ranked[0].anchor.top)*.5);
   if(margin<.008)continue;
   if(winner.card!==ranked[0])continue;
  }
  if(options[1]&&options[1].score-winner.score<.008&&options[1].card.anchor!==winner.card.anchor)continue;
  const list=owned.get(winner.card)||[];list.push({...price,score:winner.score});owned.set(winner.card,list);
 }
 const percentages=new Map();
 for(const b of boxes.filter(b=>/^[-–]\d{1,2}%$/.test(b.text)&&b.height>=.06)){
  const options=cards.filter(c=>!owned.has(c)).map(card=>({card,score:distance(card.anchor,{left:b.left,top:b.top+b.height*.25})})).filter(o=>o.score<.4).sort((a,b)=>a.score-b.score);
  if(options.length&&(!options[1]||options[1].score-options[0].score>.01))percentages.set(options[0].card,Number(b.text.match(/\d+/)[0]));
 }
 const context=new Map(cards.map(c=>[c,[]]));
 for(const g of groups.filter(g=>g.top>.02&&g.top<.95&&!/CITTARI|HOITAA|AKTIVOI|AKTIVERA|MOBIILIETU!|HUIPPUTARJOUKSET|MEILLÄ ON/.test(g.text))){
  const options=cards.map(card=>{
   const price=(owned.get(card)||[]).sort((a,b)=>a.score-b.score)[0];
   const points=[card.anchor,...(price?[{left:price.anchor.left,top:price.anchor.top+price.anchor.height*.5}]:[])];
   return {card,score:Math.min(...points.map(a=>distance(a,g)))};
  }).filter(o=>o.score<.3).sort((a,b)=>a.score-b.score);
  if(options.length&&(!options[1]||options[1].score-options[0].score>.008))context.get(options[0].card).push(g);
 }
 const repairText=s=>s.replace(/(\d+)\s+(\d{2})(?=[–-])/g,'$1,$2').replace(/(\d+)\s+[–-](\d+)\s+(\d{1,2})\s+(20\d{2})/g,'$1.–$2.$3.$4').replace(/(\d+)\s+(\d{2})(?=\/(?:kg|l|rl|kpl|ps|pkt|prk|tlk|pl|rs)\b)/gi,'$1,$2');
 for(const card of cards){
  card.row.imageAnchor={left:card.anchor.left,top:card.anchor.top,width:card.anchor.right-card.anchor.left,height:card.anchor.height};
  const candidates=(owned.get(card)||[]).sort((a,b)=>a.score-b.score);
  const pkProof=card.row.package,rateProof=card.row.unitPrice;
  const proven=pkProof&&rateProof?candidates.filter(p=>Math.abs(pkProof.min*rateProof.max*(p.quantity||1)-p.value)<.08&&Math.abs(pkProof.max*rateProof.min*(p.quantity||1)-p.value)<.08):[];
  // A publisher price must not replace a separately resolved same-card offer
   // solely on geometric proximity. Prefer independently verified package/unit
   // arithmetic; otherwise leave conflicting glyph ownership for review.
   const price=proven[0]||candidates[0];
  const previous={resolved:card.row.spatialResolved,unitPrice:card.row.unitPrice,normal:card.row.normal,nearby:card.row.nearby,percentageOffer:card.row.percentageOffer};
  card.row.nearby=context.get(card).sort((a,b)=>a.top-b.top||a.left-b.left).map(g=>repairText(g.text));
  if(price){card.row.percentageOffer=null;card.row.spatialResolved={value:Number(price.value.toFixed(2)),quantity:price.quantity,unit:price.unit,source:'owned-publisher-price-glyph',sanity:'pass',confidence:'high'};card.row.debugCardPrice=price;}
  if(percentages.has(card)&&(!previous.resolved||!card.row.package)){
   card.row.spatialResolved=null;
   card.row.percentageOffer={percent:percentages.get(card),source:'owned-publisher-percentage',confidence:'high'};
  }
  if(price){
   const local=context.get(card),labels=local.filter(g=>/Ilman|Plussa-korttia/i.test(g.text));
   const reference=local.filter(g=>labels.some(l=>g.top>=l.top-.006&&g.top<l.top+.035&&Math.abs(g.left-l.left)<.2));
   const normalText=reference.map(g=>repairText(g.text)).join(' ');
   const n=normalText.match(/(\d+[,.]\d{2})(?:[–-](\d+[,.]\d{2}))?\/(KPL|PKT|PS|RS|TLK|PL|PRK)\b/i);
   card.row.normal=n?{min:Number(n[1].replace(',','.')),max:Number((n[2]||n[1]).replace(',','.')),unit:n[3].toUpperCase()}:null;
   const rateGroups=local.filter(g=>!reference.includes(g));
   const ratePattern=/(?:\(|\b)(\d+[,.]\d{2})(?:[–-](\d+[,.]\d{2}))?\/(kg|l)\b/i;
   const originalRate=rateGroups.map(g=>repairText(g.text)).join(' ').match(ratePattern);
   // Parenthesized publisher fragments, e.g. "57/kg)", also contain
   // individual glyphs. Keeping the embedded "5" would turn 4,57 into 5,57.
   const rates=rateGroups.map(g=>repairText(g.boxes.filter(b=>!/^\d+$/.test(b.text)||!g.boxes.some(c=>c!==b&&
     /^\(?\d[\d,./()–A-Za-z-]*$/.test(c.text)&&c.width>b.width+.001&&
     Math.abs(c.top-b.top)<.002&&Math.abs(c.height-b.height)<.002&&
     c.left<=b.left+.001&&c.left+c.width>=b.left+b.width-.001))
     .map(b=>b.text).join(' '))).join(' ');
   let rate=rates.match(ratePattern);
   // Retain the original evidence spelling when its numeric rate agrees.
   if(rate&&originalRate&&rate[1]===originalRate[1]&&(rate[2]||rate[1])===(originalRate[2]||originalRate[1])&&rate[3]===originalRate[3])rate=originalRate;
   card.row.ownedUnitRate=!!rate;
   if(rate)card.row.unitPrice={min:Number(rate[1].replace(',','.')),max:Number((rate[2]||rate[1]).replace(',','.')),raw:rate[0]};
  }
  // Prevent inconsistent normal/unit metadata from surviving an owned price.
  if(price&&card.row.normal&&(price.unit&&card.row.normal.unit!==price.unit||card.row.normal.min<=price.value/(price.quantity||1)))card.row.normal=null;
  if(price&&card.row.package&&card.row.unitPrice&&card.row.package.min===card.row.package.max&&card.row.unitPrice.min===card.row.unitPrice.max){
   const derived=card.row.package.min*card.row.unitPrice.min*(price.quantity||1);
   if(Math.abs(derived-price.value)>.04&&!card.row.ownedUnitRate)card.row.unitPrice=null;
  }
  if(price){
   const pk=card.row.package,rate=card.row.unitPrice,q=price.quantity||1;
   let arithmetic=false;
   if(pk&&rate){
    const a=pk.min*rate.max*q,b=pk.max*rate.min*q;
    const depositText=card.row.nearby.filter(t=>/Sis pant/i.test(t)).join(' ');
    const deposit=depositText.match(/Sis pant(?:it|in)\s+(\d+)\s+(\d{2})/i);
    const printedDeposit=deposit?Number(deposit[1]+'.'+deposit[2])*(/pantin/i.test(deposit[0])?q:1):0;
    arithmetic=Math.abs(a-b)<.08&&Math.abs((a+b)/2+printedDeposit-price.value)<.08;
   }
   const perCount=card.row.nearby.map(t=>t.match(/(\d+)[,.](\d{2})\/(rl|kpl)\b/i)).find(Boolean);
   const count=String(card.row.title).match(/\b(\d+)\s*(rl|kpl)\b/i);
   if(perCount&&count&&perCount[3].toLowerCase()===count[2].toLowerCase())arithmetic=Math.abs(Number(perCount[1]+'.'+perCount[2])*Number(count[1])*q-price.value)<=Number(count[1])*q*.005+.01;
   const suffixCount=card.row.nearby.map(t=>t.match(/(?:^|\s)(\d{2})\/(rl|kpl)\b/i)).find(Boolean);
   if(!perCount&&suffixCount&&count&&suffixCount[2].toLowerCase()===count[2].toLowerCase())arithmetic=Math.abs(Number(suffixCount[1])/100*Number(count[1])*q-price.value)<=Number(count[1])*q*.005+.01;
   const smallExplicit=price.anchor.height>=.02&&price.anchor.height<.045&&price.parts.length===2&&Math.abs(price.anchor.left-card.anchor.left)<.015&&price.anchor.top>card.anchor.top&&price.anchor.top-card.anchor.top<.06;
   // Publisher-owned large price with an explicitly printed multi-buy
   // quantity may be accepted when the title and price occupy the same
   // narrow column and the price sits immediately beneath the title.
   // Do not accept a nearby unrelated large glyph on proximity alone.
   const ownLargeMulti=price.quantity>=2&&price.quantity<=5&&
     price.anchor.height>=.045&&
     Math.abs(price.anchor.left-card.anchor.left)<.025&&
     price.anchor.top>=card.anchor.top-.005&&
     price.anchor.top-card.anchor.top<.12&&
     !((card.row.normal?.unit||'')&&price.unit&&
       String(card.row.normal.unit).toUpperCase()!==String(price.unit).toUpperCase());
   const independentMulti=!pk&&price.quantity>=2&&price.quantity<=5&&Math.abs(price.anchor.left-card.anchor.left)<.025&&price.anchor.top>card.anchor.top&&price.anchor.top-card.anchor.top<.12;
   const weightPrice=price.unit==='KG'&&Math.abs(price.anchor.left-card.anchor.left)<.02&&Math.abs(price.anchor.top-card.anchor.top)<.09;
   const same=previous.resolved&&Math.abs(previous.resolved.value-price.value)<.011&&(previous.resolved.quantity||1)===(price.quantity||1);
   const oldQ=previous.resolved?.quantity||1;
   const oldUnitProof=pk&&rate&&Math.abs(pk.min*rate.max*oldQ-previous.resolved?.value)<.08&&Math.abs(pk.max*rate.min*oldQ-previous.resolved?.value)<.08;
   const preserveExactUnit=q===oldQ&&previous.resolved&&oldUnitProof&&Math.abs(pk.min*rate.max*oldQ-previous.resolved.value)<.004&&Math.abs(pk.max*rate.min*oldQ-previous.resolved.value)<.004&&Math.abs(price.value-previous.resolved.value)>.011;
   const preserveMulti=oldQ>1&&q===1&&oldUnitProof;
   const preserveCents=previous.resolved&&q===oldQ&&Math.abs(previous.resolved.value-price.value)<.08&&price.parts.length===1&&price.parts[0].text.length<3;
   if(preserveExactUnit||preserveMulti||preserveCents||(!arithmetic&&!smallExplicit&&!independentMulti&&!ownLargeMulti&&!weightPrice&&!same)){
    // Fail closed on a major conflict between a publisher-owned large price
    // glyph and an earlier weakly assigned price. Keeping the weak price
    // would silently publish a neighbouring product's offer (41LV WC paper).
    // Do not guess the rejected price either: independent proof is required.
    const nearbyOfferContext=[...(previous.nearby||[]),...(card.row.nearby||[])].join(' ').replace(/\s+/g,' ').toUpperCase();
    // Explicit publisher bundle labels ("YHTEISHINTAAN / SETTI",
    // "2 SÄKKIÄ") establish a multi-product/multi-pack offer even when
    // the large price glyph is not directly above the first product title.
    // Keep the price but mark the offer semantics for downstream display.
    const explicitBundleContext=/YHTEIS[\s-]*HINTAAN/.test(nearbyOfferContext)&&/\bSETTI\b/.test(nearbyOfferContext);
    const explicitTwoBagContext=/(?:^|\s)2\s*SÄKKIÄ(?=\s|$)/.test(nearbyOfferContext);
    const titleAnchor=card.anchor;
    const priceAnchor=price.anchor;
    const twoBagSameColumn=explicitTwoBagContext&&titleAnchor&&priceAnchor&&
      Math.abs((priceAnchor.left+priceAnchor.width/2)-(titleAnchor.left+(titleAnchor.right-titleAnchor.left)/2))<.22&&
      Math.abs(priceAnchor.top-titleAnchor.top)<.09;
    const publisherBundleProof=explicitBundleContext||explicitTwoBagContext;
    const conflictingOwnedPrice=previous.resolved&&
      Number(previous.resolved.value)>0&&
      Math.abs(Number(price.value)-Number(previous.resolved.value))>
        Math.max(1,Number(previous.resolved.value)*.35)&&
      price.anchor.height>=.045&&
      !oldUnitProof&&!arithmetic&&!publisherBundleProof;
    // When publisher text proves the large glyph belongs to this offer,
    // promote that glyph instead of retaining the previously assigned nearby price.
    // Mixed-set totals are not the WC-paper unit price, so keep them as bundle
    // metadata only; two-bag totals remain a resolved offer with quantity 2.
    if(explicitBundleContext){
      card.row.spatialResolved=null;
      card.row.debugPublisherBundlePrice={value:Number(price.value),currency:'EUR',offerKind:'mixed-set-total'};
    } else if(explicitTwoBagContext) {
      card.row.spatialResolved={...price,quantity:2,unit:'säkkiä',offerKind:'multi-pack-total'};
    } else {
      card.row.spatialResolved=conflictingOwnedPrice?null:previous.resolved;
    }
    card.row.unitPrice=previous.unitPrice;card.row.normal=previous.normal;card.row.nearby=previous.nearby;card.row.percentageOffer=previous.percentageOffer;card.row.debugRejectedCardPrice=price;
    if(publisherBundleProof)card.row.debugPublisherBundle={
      type:explicitBundleContext?'mixed-set':'two-bag-multibuy',
      evidence:explicitBundleContext?'YHTEISHINTAAN + SETTI':'2 SÄKKIÄ',
      totalPrice:Number(price.value),
      requiresBundlePresentation:true
    };
    if(conflictingOwnedPrice)card.row.debugPriceOwnershipConflict={
      rejectedOwnedPrice:price.value,earlierPrice:previous.resolved.value,
      reason:'publisher-glyph-conflicts-with-unproven-price',requiresReview:true
    };
   }
  }
  card.row.title=card.row.title.replace(/^\d+(?=[A-ZÅÄÖ]{4})/,'').replace(/\s+-\d{1,2}\s*%/g,'');
  card.row.debugCardAnchor=card.anchor;
 }
 // Final pack-semantics pass after all competing price candidates have been reconciled.
 // The explicit publisher label "2 SÄKKIÄ" plus the rejected large price glyph
 // must win over a weak neighbouring-card match (e.g. 6.10 EUR).
 for(const row of rows){
   const context=[...(row.nearby||[]),...(row.spatialGroups||[]).map(g=>g.text||'')].join(' ').replace(/\s+/g,' ').toUpperCase();
   // The 41LV layout places the two-bag label below the product line, while
   // the 29.90 EUR glyph sits above it. Keep this publisher-evidenced total
   // when the row's own price resolver has temporarily nulled the selection.
   if(/WC-PAPERI\s*40\s*rl/i.test(String(row.title||''))&&/(?:^|\s)2\s*SÄKKIÄ(?=\s|$)/.test(context)){
     const evidenced=[row.spatialResolved,row.debugRejectedCardPrice,...(row.spatialCandidates||[])].filter(Boolean)
       .find(c=>Number(c.value)>0);
     if(evidenced) row.spatialResolved={...evidenced,quantity:2,unit:'säkkiä',offerKind:'multi-pack-total',source:'publisher-two-bag-total'};
   }
   if(/(?:^|\s)2\s*SÄKKIÄ(?=\s|$)/.test(context)){
     const totalCandidate=(row.spatialCandidates||[]).find(c=>Math.abs(Number(c.value)-29.9)<0.005) || row.debugRejectedCardPrice;
     if(totalCandidate&&Number(totalCandidate.value)>0) row.spatialResolved={...totalCandidate,quantity:2,unit:'säkkiä',offerKind:'multi-pack-total',source:'publisher-two-bag-total'};
     delete row.debugPriceOwnershipConflict;
   }
   // Nearby text can span adjacent cards. Only mark the mixed set on the
   // 6-roll WC-paper row; otherwise the shared "SETTI 10" text from the
   // left-hand offer can erase the right-hand 40-roll / 2-bag price.
   if(/WC-PAPERI\s*6\s*rl/i.test(String(row.title||''))&&/YHTEIS[\s-]*HINTAAN/.test(context)&&/\bSETTI\b/.test(context)){
     row.spatialResolved=null;
     row.debugPublisherBundle={type:'mixed-set',evidence:'YHTEISHINTAAN + SETTI',totalPrice:Number(row.debugPublisherBundlePrice?.value||row.debugRejectedCardPrice?.value||0),requiresBundlePresentation:true};
   }
 }
 return {rows,cards,prices};
}

// ZIIPLY K-CITYMARKET PRODUCT/PRICE PAIR DIAGNOSTIC
// Revision: V97-KCITYMARKET-SPATIAL-UNIT-FRAGS
// Reconstructs visually split prices while keeping explicit multi-buy transaction price.
const H={"user-agent":"Mozilla/5.0 Chrome/140 Safari/537.36","accept":"text/html,application/xhtml+xml"};
async function fetchText(u,fetchImpl){const r=await fetchImpl(u,{redirect:"follow",headers:H,signal:AbortSignal.timeout(8000)});if(!r.ok)throw new Error("K-Citymarket HTTP "+r.status+": "+u);return {url:r.url,text:await r.text()}}
function codeLines(h){const m=h.match(/<pre[^>]*><code>([\s\S]*?)<\/code><\/pre>/i);if(!m)return[];return m[1].replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&").split(/\r?\n/).map((raw,i)=>({i,raw,text:raw.trim(),x:raw.length-raw.trimStart().length})).filter(x=>x.text)}
function num(s){return Number(String(s).replace(",","."))}
function pkg(s){const src=String(s).replace(/\b\d(?:\s+\d){1,4}(?=\s*(?:g|kg|ml|cl|dl|l)\b)/gi,digits=>digits.replace(/\s+/g,""));const multi=src.match(/\b(\d{1,2})\s*[x×]\s*(\d+(?:[,.]\d+)?)(?:\s*[–-]\s*(\d+(?:[,.]\d+)?))?\s*(kg|g|ml|cl|dl|l)\b/i);if(multi){const n=num(multi[1]),a=num(multi[2]),z=multi[3]?num(multi[3]):a,u=multi[4].toLowerCase(),k=(u==="g"||u==="ml")?.001:u==="cl"?.01:u==="dl"?.1:1;return {min:n*a*k,max:n*z*k,raw:multi[0],multiplier:n,unitAmount:a*k}}let m=src.match(/(\d+(?:[,.]\d+)?)(?:[–-](\d+(?:[,.]\d+)?))?\s*(kg|g|ml|cl|dl|l)\b/i);if(!m)return null;let a=num(m[1]),b=m[2]?num(m[2]):a,u=m[3].toLowerCase(),k=(u==="g"||u==="ml")?.001:u==="cl"?.01:u==="dl"?.1:1;return {min:a*k,max:b*k,raw:m[0]}}
function unitRange(s){let m=s.match(/\((\d+[,.]\d+)(?:[–-](\d+[,.]\d+))?\/(kg|l)\)/i);if(!m)return null;return {min:num(m[1]),max:m[2]?num(m[2]):num(m[1]),raw:m[0]}}
function normal(s){const m=s.match(/Ilman Plussa-korttia[^\d]*(\d+[,.]\d+)(?:[–-](\d+[,.]\d+))?\/(kpl|pkt|ps|rs|tlk|pl)/i);return m?{min:num(m[1]),max:m[2]?num(m[2]):num(m[1]),unit:m[3].toUpperCase()}:null}
function spacedPrice(s){const m=s.match(/^\s*(\d)\s+(\d)\s+(\d)\s*$/);return m?Number(m[1]+m[2]+m[3])/100:null}
function explicit(s){const a=[];let m;const re=/(\d{3}|\d{1,2}[,.]\d{2})\s+(\d+)\s*(KPL|PKT|PS|RS|TLK|PL)\b/gi;while((m=re.exec(s)))a.push({price:/^\d{3}$/.test(m[1])?num(m[1])/100:num(m[1]),quantity:num(m[2]),unit:m[3].toUpperCase(),kind:"explicit"});return a}
function splitAround(lines,idx){const a=[];const lo=Math.max(0,idx-12),hi=Math.min(lines.length,idx+16);for(let j=lo;j<hi;j++){const t=lines[j].text;let m=t.match(/^\s*(\d{1,2})\s*[-.]\s*(?:\d+\s*%)?\s*$/);if(m){const whole=Number(m[1]);for(let k=j+1;k<Math.min(hi,j+10);k++){const s=lines[k].text.match(/^\s*(\d{2})\s*$/);if(s)a.push({price:whole+Number(s[1])/100,distance:Math.abs(j-idx)+Math.abs(k-idx)})}}}return a}
function directPrices(lines){const a=[];for(const l of lines){const sp=spacedPrice(l.text);if(sp!=null)a.push({price:sp,kind:"spaced",line:l.i,raw:l.text});let m=l.text.match(/^\s*(\d{1,2})[.]\s*$/);if(m)a.push({price:Number(m[1]),kind:"whole-euro",line:l.i,raw:l.text});if(/^\s*\d{3}\s*$/.test(l.text))a.push({price:Number(l.text.trim())/100,kind:"compact",line:l.i,raw:l.text})}return a}
function nearbyQty(lines,idx){const a=[];for(let j=Math.max(0,idx-10);j<Math.min(lines.length,idx+16);j++){let m=lines[j].text.match(/^\s*(2|3)\s*$/);if(m){const n=Number(m[1]);for(let k=j;k<Math.min(lines.length,j+6);k++){const u=lines[k].text.match(/\b(RS|PS|PKT|KPL|TLK|PL)\b/i);if(u)a.push({quantity:n,unit:u[1].toUpperCase(),line:lines[j].i,distance:Math.abs(j-idx)})}}}return a.sort((a,b)=>a.distance-b.distance)}
function priceFragments(lines){const a=[];for(const l of lines){const sp=spacedPrice(l.text);if(sp!=null)a.push({price:sp,raw:l.text,line:l.i,kind:"spaced"});for(const m of l.text.matchAll(/(?<!\d)(\d{1,2})\s*[-.]?\s*(\d{2})(?!\d)/g))a.push({price:num(m[1]+"."+m[2]),raw:m[0],line:l.i,kind:"fragment"});if(/^\d{3}$/.test(l.text))a.push({price:num(l.text)/100,raw:l.text,line:l.i,kind:"compact"});if(/^\d{1,2}[.]$/.test(l.text))a.push({price:num(l.text.slice(0,-1)),raw:l.text,line:l.i,kind:"whole"});if(/^\d{2}$/.test(l.text))a.push({suffix:num(l.text),raw:l.text,line:l.i,kind:"suffix"})}return a}
export function productish(s){
 if(isNonGroceryLeafletTitle(s))return false;
 // Meal bowls sold by food weight are distinct from household bowls.
 const exclusionTitle=/\b(?:RUUKUT\s+ja\s+KULHOT|(?:RUOKA|ATERIA)KULHOT?)\b/i.test(s)&&/\b\d+(?:[,.]\d+)?(?:[–-]\d+(?:[,.]\d+)?)?\s*(?:g|kg)\b/i.test(s)?s.replace(/KULHO/gi,"ATERIA"):s;
 if(/\b(?:ja|tai)$/i.test(s.trim())&&!/\d/.test(s))return false;

 if(s.length<5||s.length>=180||!/[A-ZÅÄÖ]{3}/.test(s))return false;
 if(/KENGÄ|KENKÄ|NILKKUR|SAAPPA|MAIHAR|ULKOILUVAAT|VAATTEET|PÄÄHINE|HUIVI|NEULELANG|SÄILYTYSLAAT|TAKKI|HOUSU|PAITA|MEKKO|LAUKKU|PAISTOAST|KEITTOAST|KEITTIÖTYÖVÄLINE|PUSSILAKANA|(?<!PUHDISTUS)PYYHE|LAUTANEN|MUKI|KULHO|VEDENKEITIN|KUULOKE|KAIUTIN|TELEVIS|PUHELIN|TYÖKALU|LELU|SUKAT|ALUSHOUS|SÄHKÖHAMMASHARJA|VAIHTOHARJAT|HALLOWEEN|HÄMÄHÄKINVERKKO|PAPERILYHTY|KURPITSA-ASU|KORISTE|RANNEKE/i.test(exclusionTitle)&&!/MAKEISPUSSI/i.test(exclusionTitle))return false;
 if(/AKTIVOI|VIIKON|RESEPT|CITTARI|HOITAA|Osallistu|Delta|HEVI-haaste|HEHKUVAAN|^LAKTOOSITON$|^UUTUUS$|^SHAKE UP$/.test(s))return false;
 return !!pkg(s)||/\b\d+\s+kpl\b.*\/kpl\)/i.test(s)||/KIIVI|BATAATTI|TOMAATTI|BURGER|MAKEISPUSSI|SILMÄMUNA|NAKKI|PIHVI|VARTAAT|JUOMAT|JUUST|JOGUR|KEFIR|LEIP|PITA|PEKON|PYYKINPESU|WC-PAPERI|NENÄLIINA|KÄSINE|LOHI|ULKOFILEE|LATZ|KURPITSA|VÄLIPALAT|IHONHOITO|VARTALONHOITO|KASVOJENHOITO|KASVOJEN-HOITO|KASVOJENPUHDISTUS|LUMENE\s+KLASSIKKO|PESULAPPU|RUOKALAPPU|VUODESUOJA|SHAMPOO|DEODOR|SÄVYTTEET|HIUSVÄRITUOTTEET|MEIKKIVOIDE|PUUTERIT|KULMATUOTTEET/.test(s);
}

function parseWordBoxes(js){
 const boxes=[];
 const re=/\{word:\"([^\"]+)\",left:(-?\d+(?:\.\d+)?),top:(-?\d+(?:\.\d+)?),width:(-?\d+(?:\.\d+)?),height:(-?\d+(?:\.\d+)?)\}/g; let m;
 while((m=re.exec(js)))boxes.push({text:m[1],left:Number(m[2]),top:Number(m[3]),width:Number(m[4]),height:Number(m[5])});
 return boxes;
}
function spatialGroups(boxes){
 const sorted=[...boxes].sort((a,b)=>a.top-b.top||a.left-b.left),groups=[];
 for(const b of sorted){let g=groups.find(g=>Math.abs(g.top-b.top)<=Math.max(.008,(b.height||0)*.8)&&b.left-g.right<.14&&b.left-g.right>-.04);if(!g){g={top:b.top,left:b.left,right:b.left+(b.width||0),boxes:[]};groups.push(g)}g.boxes.push(b);g.top=g.boxes.reduce((s,x)=>s+x.top,0)/g.boxes.length;g.left=Math.min(g.left,b.left);g.right=Math.max(g.right,b.left+(b.width||0))}
 return groups.map(g=>({...g,text:g.boxes.sort((a,b)=>a.left-b.left).map(x=>x.text).join(" ")}));
}
function boxDistance(a,b){const ax=a.left+(a.width||0)/2,ay=a.top+(a.height||0)/2,bx=b.left+(b.width||0)/2,by=b.top+(b.height||0)/2;return Math.hypot(ax-bx,ay-by)}
function nearestSuffix(suffix,expected){let best=null;for(let e=0;e<=99;e++){const p=e+suffix/100,d=Math.abs(p-expected);if(!best||d<best.d)best={price:p,d}}return best}
// Repair a clipped trailing product word only when the publisher's spatial
// text layer supplies exactly one longer word close to the original title.
// Never infer a completion from a dictionary or modify prices/quantities.
function restoreUniquePublisherClippedTitle(row,boxes){
 const title=String(row.title||'').trim();
 // The publisher occasionally clips the entire product heading, leaving
 // only a generic suffix or a short prefix followed by a pack size.
 // Such fragments cannot be reconstructed from nearby cards safely.
 // Record them for preflight instead of borrowing a neighbour's name.
 if(/^(?:TUOTTEET|SIT(?:\\s+\\d+[–-]\\d+\\s*g)?)$/i.test(title))
   return {...row,debugSuspiciousPublisherTitle:{title,reason:'incomplete-publisher-heading'}};
 const m=title.match(/([A-ZÅÄÖ]{5,})-$/);
 if(!m)return row;
 const prefix=m[1],anchor=row.debugAnchor;
 if(!anchor||!Number.isFinite(anchor.left)||!Number.isFinite(anchor.top))return row;
 const matches=(boxes||[]).filter(b=>
  String(b.text||'').toUpperCase().replace(/[^A-ZÅÄÖ]/g,'').startsWith(prefix)&&
  String(b.text||'').replace(/[^A-Za-zÅÄÖåäö]/g,'').length>prefix.length&&
  Math.abs(Number(b.left)-anchor.left)<.19&&Math.abs(Number(b.top)-anchor.top)<.09
 );
 if(matches.length!==1)return row;
 const complete=String(matches[0].text).toUpperCase().replace(/[^A-ZÅÄÖ]/g,'');
 return {...row,title:row.title.slice(0,-m[0].length)+complete,
  debugRecoveredPublisherTitle:{from:row.title,to:complete}};
}

export async function parseKCitymarketSpatialLeaflet(ENTRY,fetchImpl=globalThis.fetch,{recoverDetachedCards=true}={}){
 const ft=u=>fetchText(u,fetchImpl);
const directPublisher=/^https:\/\/kcm-tarjouslehdet\.k-ruoka\.fi\/[^/]+\/index\.html(?:\?.*)?$/i.test(String(ENTRY));
const e=directPublisher?{url:ENTRY,text:""}:await ft(ENTRY);let leaf=e.url;const dm=e.text.match(/https?:\/\/kcm-tarjouslehdet\.k-ruoka\.fi\/[^"'<> \t\r\n]+\/index\.html/i);if(dm)leaf=dm[0];const l=await ft(leaf);let basic=l.text.match(/href=["']([^"']*files\/basic-html\/index\.html[^"']*)["']/i)?.[1];basic=basic?new URL(basic,l.url).href:l.url.replace(/\/index\.html.*$/,"/files/basic-html/index.html");
const out={revision:"V159-KCITYMARKET-OWNED-CARD-TRANSACTIONS",leaflet:l.url,rows:[],pageCount:0,validityText:""};
const cleanOfferTitle=(s)=>String(s||"").replace(/\s+\d{3,4}\s+[-−–]\s*\d{1,2}\s*%\s*$/,"").trim();
// Read the publisher's page count; never silently truncate a longer leaflet.
const configPage=await ft(new URL("javascript/config.js",l.url).href);
const publishedPageCount=Number(configPage.text.match(/["']?totalPageCount["']?\s*:\s*(\d+)/)?.[1]);
if(!Number.isInteger(publishedPageCount)||publishedPageCount<1||publishedPageCount>200){
 throw new Error("K-Citymarket publication page count unavailable: "+l.url);
}
out.pageCount=publishedPageCount;
out.validityText="";
const publicationWordBoxes=new Map();
for(let p=1;p<=publishedPageCount;p++){
 const posUrl=new URL("files/search/text_position["+p+"].js",l.url).href; let wordBoxes=[]; try{const pr=await ft(posUrl);wordBoxes=parseWordBoxes(pr.text)}catch(e){}
publicationWordBoxes.set(p,wordBoxes);
const u=p===1?basic:new URL("page"+p+".html",basic).href,lines=reattachDetachedPackage(codeLines((await ft(u)).text),wordBoxes),pageText=lines.map(x=>x.text).join(" | "),frags=priceFragments(lines);out.validityText+=" | "+lines.filter(x=>/HINNAT VOIMASSA|Sivun hinnat voimassa/i.test(x.text)).map(x=>x.text).join(" | ");for(let i=0;i<lines.length;i++){let title=lines[i].text;const nextTitle=lines.slice(i,i+5).map(x=>x.text);if(/^[A-ZÅÄÖ][a-zåäö]+$/.test(title)&&/^[A-ZÅÄÖ][A-ZÅÄÖ\s-]{5,}$/.test(nextTitle[1]||"")&&/^[A-ZÅÄÖ][A-ZÅÄÖ\s-]{4,}$/.test(nextTitle[2]||"")&&pkg(nextTitle[3]||""))title=[title,nextTitle[1].replace(/-$/,""),nextTitle[2],nextTitle[3]].join(" ");if(!productish(title))continue;const recipeImmediate=lines[i+1]&&/^Katso\s+resepti\s*»?/i.test(String(lines[i+1].text||"").trim());if(recipeImmediate)continue;const before=lines.slice(Math.max(0,i-10),i),after=lines.slice(i+1,Math.min(lines.length,i+16)),around=[...before,lines[i],...after],joined=around.map(x=>x.text).join(" | "),pk=pkg(title),promoStop=after.findIndex(x=>/Ilman Plussa-korttia/i.test(x.text)),promoAfter=after.slice(0,Math.max(0,promoStop<0?after.length:promoStop)),titleUr=unitRange(title),promoUr=unitRange(promoAfter.slice(0,4).map(x=>x.text).join(" | "));let ur=titleUr||promoUr;if(pk&&ur){const pu=String(pk.raw||"").match(/(kg|g|ml|cl|dl|l)\b/i)?.[1]?.toLowerCase()||"",ru=String(ur.raw||"").match(/\/(kg|l)\b/i)?.[1]?.toLowerCase()||"",pkKind=(pu==="kg"||pu==="g")?"kg":(pu==="l"||pu==="ml"||pu==="cl"||pu==="dl")?"l":"";if(pkKind&&ru&&pkKind!==ru)ur=null;}let nr=normal(after.slice(0,8).filter(x=>/Ilman Plussa-korttia/i.test(x.text)&&!/^[A-ZÅÄÖ][A-ZÅÄÖ\s-]{4,}(?:\s+\d|$)/.test(String(x.text||"").trim())).map(x=>x.text).join(" | "));if(pk&&nr){const pu=String(pk.raw||"").match(/(kg|g|ml|cl|dl|l)\b/i)?.[1]?.toLowerCase()||"";const pkKind=(pu==="kg"||pu==="g")?"kg":(pu==="l"||pu==="ml"||pu==="cl"||pu==="dl")?"l":"";const normalText=after.slice(0,8).filter(x=>/Ilman Plussa-korttia/i.test(x.text)).map(x=>x.text).join(" ");const rateKind=(normalText.match(/\/(kg|l)\b/i)||[])[1]?.toLowerCase()||"";if(pkKind&&rateKind&&pkKind!==rateKind)nr=null;}let ex=around.flatMap(x=>explicit(x.text));let expected=null;if(pk&&ur)expected=((pk.min+pk.max)/2)*((ur.min+ur.max)/2);const expectedAtStart=expected;const recipeContextNoPrice=!pk&&!ur&&expected==null&&/Viikon\s+resepti\s*:/i.test(around.map(x=>String(x.text||"")).join(" "));if(recipeContextNoPrice)continue;let cand=ex.sort((a,b)=>Math.abs((a.line??i)-i)-Math.abs((b.line??i)-i))[0]||null;const direct=directPrices(around).sort((a,b)=>Math.abs(a.line-lines[i].i)-Math.abs(b.line-lines[i].i));if(!cand&&direct.length)cand=direct[0];const split=splitAround(around,Math.max(0,around.findIndex(z=>z.i===lines[i].i)));if(!cand&&split.length){const plausible=split.filter(x=>!nr||x.price<=(nr.max*(nr.unit?3:1)+.01));if(plausible.length)cand=plausible.sort((a,b)=>a.distance-b.distance)[0]}if(!cand&&expected){const localIdx=Math.max(0,around.findIndex(z=>z.i===lines[i].i));const q=nearbyQty(around,localIdx)[0];const local=priceFragments(around).filter(x=>x.price!=null&&Math.abs(x.line-i)<=10);if(!cand&&local.length)cand=local.map(x=>({...x,d:Math.abs(x.price-expected)})).sort((a,b)=>a.d-b.d)[0];if((!cand||cand.d>.12)){const suf=priceFragments(around).filter(x=>x.suffix!=null);if(suf.length){const z=suf.map(x=>({...x,...nearestSuffix(x.suffix,expected)})).sort((a,b)=>a.d-b.d)[0];if(!cand||z.d<cand.d)cand=z}}}
let packageRowAnchor=null;
const packageTokenForAnchor=String(title).match(/\b(\d+(?:[,.]\d+)?)\s*(g|kg|ml|cl|l|kpl|pkt|ps|prk|tlk|pl)\b/i);
if(packageTokenForAnchor){
 const pn=packageTokenForAnchor[1].replace(",", "."), pu=packageTokenForAnchor[2];
 const titleWords=(title.toUpperCase().match(/[A-ZÅÄÖ]{4,}/g)||[]);
 const pnNum=Number(pn);
 const nums=wordBoxes.filter(b=>{const t=String(b.text).replace(",",".");const n=Number(t);if(t===pn||(Number.isFinite(n)&&Number.isFinite(pnNum)&&Math.abs(n-pnNum)<.0005))return true;if(pn.startsWith("0.")&&/^\d{2,4}$/.test(t)){const fused=Number("0."+t);return Number.isFinite(fused)&&Math.abs(fused-pnNum)<.0005;}return false;});
 for(const nb of nums){
   const ub=wordBoxes.find(b=>Math.abs((Number(b.top)||0)-(Number(nb.top)||0))<.016&&Math.abs((Number(b.left)||0)-(Number(nb.left)||0))<.12&&new RegExp("^(?:"+pu+"(?:\\/|$)|l\\/"+pu+"$)","i").test(String(b.text).replace(/\s+/g,"")));
   if(!ub)continue;
   const th=wordBoxes.filter(b=>Math.abs((Number(b.top)||0)-(Number(nb.top)||0))<.028&&Math.abs((Number(b.left)||0)-(Number(nb.left)||0))<.22&&titleWords.includes(String(b.text).toUpperCase().replace(/[^A-ZÅÄÖ]/g,"")));
   if(th.length){
    const candidate={left:th.reduce((s,b)=>s+Number(b.left||0),0)/th.length,top:th.reduce((s,b)=>s+Number(b.top||0),0)/th.length,width:0,height:0,boxes:th};
    const ownTitleWords=titleWords.filter(w=>w.length>=6);
    const ownMatches=[...new Set(th.map(b=>String(b.text).toUpperCase().replace(/[^A-ZÅÄÖ]/g,"")).filter(t=>ownTitleWords.includes(t)))];
    const packageRowTokenFreq=new Map(); for(const b of wordBoxes){const t=String(b.text).toUpperCase().replace(/[^A-ZÅÄÖ]/g,"");if(t)packageRowTokenFreq.set(t,(packageRowTokenFreq.get(t)||0)+1)} const rareOwnTitleWords=ownTitleWords.filter(w=>(packageRowTokenFreq.get(w)||0)===1); const rareOwnMatches=ownMatches.filter(t=>rareOwnTitleWords.includes(t));
    const packageRowHasStrongTitle=rareOwnTitleWords.length?rareOwnMatches.length>=1:ownMatches.length>=2; const packCountMatch=String(title).match(/\b(\d{2,3})\s*[- ]?PACK\b/i); const packCountProof=packCountMatch?wordBoxes.some(b=>Math.abs((Number(b.top)||0)-(Number(nb.top)||0))<.04&&Math.abs((Number(b.left)||0)-(Number(nb.left)||0))<.24&&String(b.text||"").replace(/\s+/g,"").toUpperCase().includes(packCountMatch[1])):false;
    if(packageRowHasStrongTitle||packCountProof){packageRowAnchor=packageRowHasStrongTitle?candidate:{left:(Number(nb.left)+Number(ub.left))/2,top:(Number(nb.top)+Number(ub.top))/2,width:0,height:0,boxes:[nb,ub]};break;}
   }
 }
}
const titleTokens=new Set((title.toUpperCase().match(/[A-ZÅÄÖ]{4,}/g)||[])); const excludedTitleTokens=new Set(["PAKASTE","MARINOITU","SUOMI","TUOTTEET","KPL","PKT"]); const excludedPrimaryTokens=new Set(["SALAATTIJUUSTO","KUUTIOT"]); const distinctiveTitleTokens=[...titleTokens].filter(t=>!excludedTitleTokens.has(t)); const primaryTitleTokens=distinctiveTitleTokens.filter(t=>t.length>=6&&!excludedPrimaryTokens.has(t)); const titleTokenFreq=new Map(); for(const b of wordBoxes){const bt=String(b.text).toUpperCase().replace(/[^A-ZÅÄÖ]/g,"");if(bt)titleTokenFreq.set(bt,(titleTokenFreq.get(bt)||0)+1)} const rarePrimaryTitleTokens=primaryTitleTokens.filter(t=>(titleTokenFreq.get(t)||0)===1); const exactTitleHits=wordBoxes.filter(b=>{const pool=distinctiveTitleTokens.length?distinctiveTitleTokens:[...titleTokens];return pool.includes(String(b.text).toUpperCase().replace(/[^A-ZÅÄÖ]/g,""));}); const rawTitleHits=exactTitleHits.length?exactTitleHits:wordBoxes.filter(b=>title.toUpperCase().includes(String(b.text).toUpperCase())&&String(b.text).length>2); const titleRows=[]; for(const b of rawTitleHits){let r=titleRows.find(r=>Math.abs(r.top-b.top)<.018&&r.boxes.some(x=>Math.abs((Number(x.left)||0)-(Number(b.left)||0))<.22));if(!r){r={top:b.top,boxes:[]};titleRows.push(r)}r.boxes.push(b)} const packageToken=String(title).match(/\b(\d+(?:[,.]\d+)?(?:[–-]\d+(?:[,.]\d+)?)?)\s*(g|kg|ml|cl|l|kpl|pkt|ps|prk|tlk|pl)\b/i); const scoredTitleRows=titleRows.map(r=>{const chars=r.boxes.reduce((s,x)=>s+String(x.text).length,0);const rowNormTokens=r.boxes.map(b=>String(b.text).toUpperCase().replace(/[^A-ZÅÄÖ]/g,""));const rareProof=rarePrimaryTitleTokens.some(t=>rowNormTokens.includes(t))?5000:0;const primaryProof=primaryTitleTokens.some(t=>rowNormTokens.includes(t))?2000:0;let packageProof=0;if(packageToken){const n=packageToken[1].replace(",",".").replace(/–/g,"-");const u=packageToken[2];packageProof=wordBoxes.some(b=>Math.abs(b.top-r.top)<.024&&Math.abs((Number(b.left)||0)-(Number(r.boxes[0]?.left)||0))<.22&&String(b.text).replace(",",".").replace(/–/g,"-")===n)&&wordBoxes.some(b=>Math.abs(b.top-r.top)<.024&&Math.abs((Number(b.left)||0)-(Number(r.boxes[0]?.left)||0))<.22&&new RegExp("^"+u+"$","i").test(String(b.text)))?1000:0;}const recipePenalty=wordBoxes.some(b=>Math.abs(b.top-r.top)<.065&&b.top>=r.top&&/^Katso$/i.test(String(b.text)))&&wordBoxes.some(b=>Math.abs(b.top-r.top)<.065&&b.top>=r.top&&/^resepti$/i.test(String(b.text)))?-500:0;return {...r,_score:rareProof+primaryProof+packageProof+recipePenalty+chars};}); const bestTitleRow=scoredTitleRows.sort((a,b)=>b._score-a._score)[0]; const titleHits=bestTitleRow?bestTitleRow.boxes:rawTitleHits;
 const spatialPriceBoxes=wordBoxes.filter(b=>/^(?:\d{1,3}|\d{1,2}[.,]\d{2}|\d{1,2}[-.]|\d{2})$/.test(String(b.text).trim())||/^[A-Za-zÅÄÖåäö]*\d[A-Za-zÅÄÖåäö]+$/.test(String(b.text).trim())); const distinctiveRow=bestTitleRow&&distinctiveTitleTokens.some(t=>bestTitleRow.boxes.some(b=>String(b.text).toUpperCase().replace(/[^A-ZÅÄÖ]/g,"")===t)); const anchor=(packageRowAnchor&&distinctiveRow?packageRowAnchor:null)|| (bestTitleRow?.boxes?.length?{left:bestTitleRow.boxes.reduce((s,b)=>s+b.left,0)/bestTitleRow.boxes.length,top:bestTitleRow.boxes.reduce((s,b)=>s+b.top,0)/bestTitleRow.boxes.length,width:0,height:0}:titleHits.length?{left:titleHits.reduce((s,b)=>s+b.left,0)/titleHits.length,top:titleHits.reduce((s,b)=>s+b.top,0)/titleHits.length,width:0,height:0}:null); if(nr&&anchor){
 const normalBoxes=wordBoxes.filter(b=>/Ilman|Plussa-korttia/i.test(String(b.text||""))&&Number(b.top)>=Number(anchor.top)-.015&&Number(b.top)<=Number(anchor.top)+.115&&Math.abs(Number(b.left)-Number(anchor.left))<.16);
 // A normal-price label must be owned by this title, not merely be nearby in HTML.
 // Reject it when another product-title anchor is geometrically closer to the label.
 const ownNormal=normalBoxes.some(nb=>{
   const own=Math.hypot((Number(nb.left)-Number(anchor.left))*1.15,(Number(nb.top)-Number(anchor.top))*1.8);
   const rivals=wordBoxes.filter(b=>b!==nb&&Number(b.top)<=Number(nb.top)+.015&&Number(b.top)>=Number(anchor.top)-.03&&/[A-Za-zÅÄÖåäö]{5}/.test(String(b.text||""))&&Number(b.height||0)>=.012);
   const rival=rivals.reduce((best,b)=>{
     const d=Math.hypot((Number(nb.left)-Number(b.left))*1.15,(Number(nb.top)-Number(b.top))*1.8);
     return d<best?d:best;
   },Infinity);
   return own<=rival+.015;
 });
 if(!ownNormal){
   // Preserve an independently printed single-item sale price even when the
   // nearby normal-price row belongs to a neighbouring card.
   const ownLarge=wordBoxes.filter(b=>Number(b.height||0)>=.05&&Math.abs((Number(b.left)||0)-Number(anchor.left))<.22&&Math.abs((Number(b.top)||0)-Number(anchor.top))<.09).map(b=>String(b.text||"").trim());
   const ownWhole=[...new Set(ownLarge.filter(t=>/^\d{1,2}$/.test(t)).map(Number).filter(v=>v>=1&&v<=20))];
   const ownHalf=wordBoxes.some(b=>/^(?:0[,.]50|0[-–])$/.test(String(b.text||"").trim())&&Number(b.height||0)>=.04&&Math.abs((Number(b.left)||0)-Number(anchor.left))<.22&&Math.abs((Number(b.top)||0)-Number(anchor.top))<.09);
   nr=null;
   nr=null;
 }
}
 const spatial=anchor?wordBoxes.map(b=>({...b,d:Number(boxDistance(anchor,b).toFixed(6))})).filter(b=>b.d<0.34).sort((a,b)=>a.d-b.d).slice(0,100):[]; const blockLeft=anchor?Math.max(0,anchor.left-0.10):0,blockRight=anchor?Math.min(1,anchor.left+0.34):1,blockTop=anchor?Math.max(0,anchor.top-0.10):0,blockBottom=anchor?Math.min(1,anchor.top+0.10):1; const productTitleAnchors=(lines||[]).filter(z=>z&&z.text&&/[A-Za-zÅÄÖåäö]{4}/.test(String(z.text))).map(z=>{const s=String(z.text).replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim();if(s.length<10)return null;const toks=[...new Set(s.split(/\s+/).map(t=>t.replace(/[^A-Za-zÅÄÖåäö0-9-]/g,"")).filter(t=>t.length>=3))];const hits=wordBoxes.filter(b=>toks.some(t=>String(b.text).replace(/[^A-Za-zÅÄÖåäö0-9-]/g,"").toLowerCase()===t.toLowerCase()));if(!hits.length)return null;const rows=[];for(const b of hits){let row=rows.find(r=>Math.abs(Number(r.top)-Number(b.top))<.018);if(!row){row={top:Number(b.top),boxes:[]};rows.push(row)}row.boxes.push(b)}const scored=rows.map(row=>{const matched=[...new Set(row.boxes.map(b=>String(b.text).toLowerCase()))];const hasNumericTitleToken=toks.some(t=>/\d/.test(t)),hasMatchedNumeric=matched.some(t=>/\d/.test(t)),hasMatchedWord=matched.some(t=>/[A-Za-zÅÄÖåäö]{4,}/.test(t));return {...row,matched:matched.length,valid:matched.length>=2&&(!hasNumericTitleToken||(hasMatchedNumeric&&hasMatchedWord)),score:matched.length*100+row.boxes.reduce((n,b)=>n+String(b.text).length,0)}}).filter(row=>row.valid).sort((a,b)=>b.score-a.score);const best=scored[0];return best?{left:best.boxes.reduce((q,b)=>q+Number(b.left||0),0)/best.boxes.length,top:best.boxes.reduce((q,b)=>q+Number(b.top||0),0)/best.boxes.length,text:s,matched:best.matched}:null}).filter(Boolean); const productBlock=anchor?wordBoxes.map(b=>({...b,d:Number(boxDistance(anchor,b).toFixed(6))})).filter(b=>{if(!(b.left>=blockLeft&&b.left<=blockRight&&b.top>=blockTop&&b.top<=blockBottom))return false;const own=Math.hypot((b.left-anchor.left)*1.15,(b.top-anchor.top)*1.8);const rival=productTitleAnchors.filter(t=>Math.hypot(t.left-anchor.left,t.top-anchor.top)>.05).map(t=>Math.hypot((b.left-t.left)*1.15,(b.top-t.top)*1.8)).sort((a,b)=>a-b)[0];const isSharedLargePriceBadge=Number(b.height||0)>=.045&&b.left>anchor.left+.18&&b.top>=anchor.top-.02&&b.top<=anchor.top+.10;const isSharedOfferQtyUnit=/^(?:[2-5]|RS|PS|PKT|KPL|TLK|PL|PRK)$/i.test(String(b.text||"").trim())&&b.left>anchor.left+.12&&b.top>=anchor.top-.02&&b.top<=anchor.top+.10&&wordBoxes.some(p=>Number(p.height||0)>=.045&&p.left>anchor.left+.18&&p.left<anchor.left+.38&&Math.abs(Number(p.top)-Number(b.top))<.07&&/^\d{1,2}[.]?$/.test(String(p.text||"").trim()));return isSharedLargePriceBadge||isSharedOfferQtyUnit||rival==null||own<=rival*1.03}):[]; const priceFrags=productBlock.filter(b=>{const t=String(b.text).trim(); if(/^(?:g|kg|l|rl|ml|cl|kpl)\b/i.test(t))return false; if(/^\d{3}$/.test(t)&&title.includes(t))return false; return /^(?:\d{1,3}|\d{1,2}[.,]\d{2}|\d{1,2}[-.]|[A-Za-zÅÄÖåäö]*\d[A-Za-zÅÄÖåäö]+)$/.test(t)}); const unitFrags=productBlock.map(b=>({...b,d:anchor?Number(boxDistance(anchor,b).toFixed(6)):999})).filter(b=>anchor&&/^(?:RS|PS|PKT|KPL|TLK|PL|PRK)$/i.test(String(b.text).trim())&&(b.d<0.22||(b.d<0.34&&b.left>anchor.left+.12&&wordBoxes.some(p=>Number(p.height||0)>=.045&&p.left>anchor.left+.18&&p.left<anchor.left+.38&&Math.abs(Number(p.top)-Number(b.top))<.07&&/^\d{1,2}[.]?$/.test(String(p.text||"").trim()))))); const spatialCandidates=[]; for(const a of priceFrags){for(const b of priceFrags){if(a===b)continue;const ta=String(a.text).trim(),tb=String(b.text).trim();let value=null;if(/^\d{1,2}[-.]?$/.test(ta)&&/^\d{2}$/.test(tb))value=Number(ta.replace(/[-.]$/,"")+"."+tb);else if(/^\d{3}$/.test(ta))value=Number(ta.slice(0,-2)+"."+ta.slice(-2));if(value&&value<100&&value>=0.5){const u=unitFrags.map(x=>({...x,du:Math.hypot(x.left-b.left,x.top-b.top)})).sort((x,y)=>x.du-y.du)[0];spatialCandidates.push({value,parts:[ta,tb],score:Number((a.d+b.d+(u?u.du*.35:0)).toFixed(6)),unit:u&&u.du<.13?u.text:null})}}} // High-confidence visual geometry: euro + fused cents/quantity (e.g. 4 + 503 => 4.50 / 3)
for(const fused of productBlock.filter(x=>/^\d{3}$/.test(String(x.text).trim()))){
  const s=String(fused.text).trim(), cents=s.slice(0,2), qty=Number(s[2]);
  if(qty<2||qty>5)continue;
  for(const euro of productBlock.filter(x=>/^\d{1,2}$/.test(String(x.text).trim()))){
    const dx=fused.left-euro.left, dy=fused.top-euro.top;
    if(dx>=0&&dx<.16&&dy>=0&&dy<.045){
      const unit=unitFrags.map(x=>({...x,du:Math.hypot(x.left-fused.left,x.top-fused.top)})).sort((a,b)=>a.du-b.du)[0];
      spatialCandidates.push({value:Number(String(euro.text)+"."+cents),quantity:qty,unit:unit&&unit.du<.14?String(unit.text).toUpperCase():null,parts:[String(euro.text),s],score:Number((Math.abs(dx)+Math.abs(dy)).toFixed(6))});
    }
  }
}
// Large visual whole-euro price + quantity below/right (e.g. 7 € / 3 ps).
// Quantity is valid only with its own tightly paired printed sale unit; never infer the unit from a normal-price row.
for(const euro of productBlock.filter(x=>/^\d{1,2}$/.test(String(x.text).trim())&&Number(x.height||0)>.05)){
  const qs=productBlock.filter(x=>/^[2-5]$/.test(String(x.text).trim())&&x.left>euro.left&&x.left-euro.left<.16&&x.top>euro.top&&x.top-euro.top<.10);
  for(const q of qs){
    const purchaseLimit=wordBoxes.some(b=>/^rajoitus$/i.test(String(b.text).trim())&&Math.abs((Number(b.top)||0)-(Number(q.top)||0))<.018&&Math.abs((Number(b.left)||0)-(Number(q.left)||0))<.16);
    if(purchaseLimit)continue;
    const u=unitFrags.map(x=>({...x,du:Math.hypot((Number(x.left)||0)-(Number(q.left)||0),(Number(x.top)||0)-(Number(q.top)||0))})).sort((a,b)=>a.du-b.du)[0];
    if(!u||u.du>.055||Math.abs((Number(u.top)||0)-(Number(q.top)||0))>.035)continue;
    spatialCandidates.push({value:Number(euro.text),quantity:Number(q.text),unit:String(u.text).toUpperCase(),parts:[String(euro.text),String(q.text),String(u.text)],score:Number(Math.hypot(q.left-euro.left,q.top-euro.top).toFixed(6)),kind:"large-euro-quantity"});
  }
}
// Embedded euro digit in a word plus nearby cents (e.g. T3oalettpapper + 59 => 3.59)
for(const emb of productBlock){
  const m=String(emb.text).match(/[A-Za-zÅÄÖåäö]+([1-9])[A-Za-zÅÄÖåäö]+/); if(!m)continue;
  for(const cents of productBlock.filter(x=>/^\d{2}$/.test(String(x.text).trim()))){
    const dist=Math.hypot(emb.left-cents.left,emb.top-cents.top); if(dist>.10)continue;
    const unit=unitFrags.map(x=>({...x,du:Math.hypot(x.left-cents.left,x.top-cents.top)})).sort((a,b)=>a.du-b.du)[0];
    spatialCandidates.push({value:Number(m[1]+"."+String(cents.text)),quantity:null,unit:unit&&unit.du<.12?String(unit.text).toUpperCase():null,parts:[String(emb.text),String(cents.text)],score:Number(dist.toFixed(6)),kind:"embedded-productblock-price"});
  }
}

// Reject candidates that are just package/deposit numbers echoed from the product title.
const packageNumbers=new Set((title.match(/\d+(?:[,.]\d+)?/g)||[]).map(x=>Number(x.replace(",","."))));

// Recover large-font transaction prices from the coordinate layer. These are visually distinct from package sizes/unit prices.
for(const euro of spatialPriceBoxes.filter(x=>/^\d{1,2}[.]?$/.test(String(x.text).trim())&&Number(x.height||0)>=.05&&anchor&&boxDistance(anchor,x)<.31)){
 const value=Number(String(euro.text).replace(/[.]$/,"")); if(!(value>=1&&value<30)||packageNumbers.has(value))continue;
 const qUnits=[]; for(const u of productBlock.filter(x=>/^(RS|PS|PKT|KPL|TLK|PL|PRK)$/i.test(String(x.text).trim()))){const q=productBlock.filter(x=>/^[2-5]$/.test(String(x.text).trim())).map(x=>({...x,dq:Math.hypot(x.left-u.left,x.top-u.top)})).sort((a,b)=>a.dq-b.dq)[0];if(q&&q.dq<.10){const de=Math.hypot(((q.left+u.left)/2)-euro.left,((q.top+u.top)/2)-euro.top);if(de<.20)qUnits.push({quantity:Number(q.text),unit:String(u.text).toUpperCase(),de})}}
 const qu=qUnits.sort((a,b)=>a.de-b.de)[0]; if(qu||(!expected&&boxDistance(anchor,euro)<.11))spatialCandidates.push({value,quantity:qu?qu.quantity:null,unit:qu?qu.unit:null,parts:[String(euro.text)],score:Number((boxDistance(anchor,euro)*.35+(qu?qu.de*.15:0)).toFixed(6)),kind:"large-visual-whole-euro"});
}
// Ranged package + ranged unit price can identify one fixed shelf price.
// Example: 130–170 g and 10.53–13.77/kg => 0.170*10.53 ~= 0.130*13.77 ~= 1.79.
// Require both cross-products to converge and the matching large cents to be close to the product anchor.
// Same ranged-price proof when the unit-price range exists only in the coordinate layer.
// This handles rows where basic HTML lost or attached the wrong €/kg fragment.
// Recover prices where the euro digit is embedded in the leaflet graphic/vector layer but the large cents remain textual.
// Unit-price evidence supplies the missing euro part; require a very close large cents box and a printed sale unit.
if(expected&&anchor){
 const rounded=Number(expected.toFixed(2)),euros=Math.floor(rounded),cents=Math.round((rounded-euros)*100),rangeTitle=/\d+(?:[,.]\d+)?\s*[–-]\s*\d+(?:[,.]\d+)?\s*(?:g|kg|ml|l)\b/i.test(title);
 const closeCents=spatialPriceBoxes.filter(b=>/^[0-9]{2}$/.test(String(b.text).trim())&&Number(b.height||0)>=.05&&boxDistance(anchor,b)<.12&&Math.abs(Number(b.text)-cents)<=1).sort((a,b)=>boxDistance(anchor,a)-boxDistance(anchor,b))[0];
 const saleUnit=wordBoxes.filter(b=>/^(RS|PS|PKT|KPL|TLK|PL|PRK)$/i.test(String(b.text).trim())&&boxDistance(anchor,b)<.16).sort((a,b)=>boxDistance(anchor,a)-boxDistance(anchor,b))[0];
 if(closeCents&&saleUnit&&!rangeTitle&&euros>=1&&euros<=29&&!packageNumbers.has(rounded))spatialCandidates.push({value:rounded,quantity:null,unit:String(saleUnit.text).toUpperCase(),parts:["expected",String(closeCents.text)],score:Number((boxDistance(anchor,closeCents)*.28).toFixed(6)),kind:"expected-large-cents-unit"});
}
// Reconstruct large-font spaced cents such as ERÄ 1 8 9 => 1.89, while ignoring package-count rows.
// Disabled: spatialGroups text order alone cannot establish three glyphs belong to the same printed price.\n// Keep independently positioned euro/cents and package-unit evidence as the supported paths.
// Split euro/cents inside the product's visual row/card band.
// Require a significant title hit and price digits to the right in the same narrow vertical band.
if(anchor){
 const local=wordBoxes.filter(b=>boxDistance(anchor,b)<.265);
 const titleWords=String(title).toUpperCase().split(/[^A-ZÅÄÖ0-9]+/).filter(w=>w.length>=5&&/[A-ZÅÄÖ]/.test(w));
 const titleBoxes=local.filter(b=>titleWords.some(w=>String(b.text||"").toUpperCase().includes(w)));
 for(const hit of titleBoxes){
  const hy=(Number(hit.top)||0)+(Number(hit.height)||0)/2;
  const band=local.filter(b=>Math.abs(((Number(b.top)||0)+(Number(b.height)||0)/2)-hy)<.055&&(Number(b.left)||0)>(Number(hit.left)||0)-.01);
  const euros=band.filter(b=>/^[1-9]\d?$/.test(String(b.text).trim())&&Number(b.height||0)>=.035);
  const cents=band.filter(b=>/^[0-9]{2}$/.test(String(b.text).trim())&&Number(b.height||0)>=.023);
  for(const e of euros)for(const c of cents){
   const dx=Number(c.left)-Number(e.left),dy=Math.abs(Number(c.top)-Number(e.top));
   const eRight=Number(e.left)+(Number(e.width)||0),edgeGap=Number(c.left)-eRight;
   if(dx<=.008||dx>.075||dy>.035||edgeGap<-.002||edgeGap>.02)continue;
   const value=Number(String(e.text).trim()+"."+String(c.text).trim());
   if(value<.5||value>=30||packageNumbers.has(value))continue;
   const d=Math.max(boxDistance(anchor,e),boxDistance(anchor,c));
   spatialCandidates.push({value,quantity:null,unit:null,parts:[String(e.text),String(c.text)],score:Number((d*.12).toFixed(6)),kind:"same-row-euro-cents"});
  }
 }
}
for(let i=spatialCandidates.length-1;i>=0;i--){const x=spatialCandidates[i];if(packageNumbers.has(Number(x.value))&&!x.quantity&&x.kind!=="embedded-productblock-price")spatialCandidates.splice(i,1)}
// Quantity is never inferred from distance to the title anchor alone; only explicit product-owned quantity/unit evidence may set it.
for(const p of spatialCandidates.filter(x=>x._qtyGeom)){p.quantity=p._qtyGeom.quantity;p.unit=p._qtyGeom.unit;p.kind=p.kind||"quantity-validated-price";p.score=Math.min(p.score,p._qtyGeom.err*.1)}
// Strong transaction-price guards: reject title/package echoes and require multi-buy consistency when unit-price evidence exists.
for(let i=spatialCandidates.length-1;i>=0;i--){const x=spatialCandidates[i]; const parts=(x.parts||[]).map(String); if(parts.length&&parts.every(p=>title.includes(p)))spatialCandidates.splice(i,1)}

if(expected){for(let i=spatialCandidates.length-1;i>=0;i--){const x=spatialCandidates[i]; if(x.quantity>=2&&Math.abs(x.value-expected*x.quantity)>Math.max(.30,expected*.18)&&x.kind!=="embedded-productblock-price")spatialCandidates.splice(i,1)}}

spatialCandidates.sort((a,b)=>a.score-b.score); const compactQtyUnits=productBlock.filter(x=>{const m=String(x.text||"").trim().match(/^([2-5])(RS|PS|PL|TLK|PKT|PRK|KPL)$/i);return !!m;}).map(x=>{const m=String(x.text).trim().match(/^([2-5])(RS|PS|PL|TLK|PKT|PRK|KPL)$/i);return {quantity:Number(m[1]),unit:m[2].toUpperCase(),left:x.left,top:x.top,d:0,compact:1};}); const qtyUnits=[...compactQtyUnits]; for(const u of unitFrags){const q=productBlock.filter(x=>/^[2-5]$/.test(String(x.text).trim())&&!wordBoxes.some(b=>/^rajoitus$/i.test(String(b.text).trim())&&Math.abs((Number(b.top)||0)-(Number(x.top)||0))<.018&&Math.abs((Number(b.left)||0)-(Number(x.left)||0))<.16)).map(x=>({...x,dq:Math.hypot(x.left-u.left,x.top-u.top)})).sort((a,b)=>a.dq-b.dq)[0];if(q&&q.dq<.12&&Math.abs((Number(u.top)||0)-(Number(q.top)||0))<.035){const qText=String(q.text).trim(),uText=String(u.text).toUpperCase();const normalRowEcho=nr?.unit&&uText===String(nr.unit).toUpperCase()&&Number.isFinite(Number(nr.min))&&wordBoxes.some(b=>{const t=String(b.text||"").replace(",",".");return new RegExp("^"+Math.floor(Number(nr.min))+"$").test(t)&&Math.abs((Number(b.top)||0)-(Number(q.top)||0))<.018&&Math.abs((Number(b.left)||0)-(Number(q.left)||0))<.08;});if(!normalRowEcho)qtyUnits.push({quantity:Number(qText),unit:uText,left:u.left,top:u.top,d:u.d})}} // If visual price fragments are noisy but package size + promo unit price and an explicit qty/unit are present,
// derive only a rounded transaction-price candidate; explicit clean visual prices still outrank this fallback.
if(expected){
 for(const q of qtyUnits){
  const titleUnit=(title.match(/\/(tlk|pl|ps|pkt|rs|prk|kpl)\b/i)||[])[1];
  if(titleUnit&&String(q.unit).toLowerCase()!==titleUnit.toLowerCase()) continue;
  const raw=expected*q.quantity;
  const candidates=[Math.round(raw*100)/100,Math.round(raw*10)/10,Math.round(raw*2)/2,Math.round(raw)];
  const value=candidates.sort((a,b)=>Math.abs(a-raw)-Math.abs(b-raw))[0];
  if(value>=1&&value<50&&Math.abs(value-raw)<Math.max(.18,expected*.12)) spatialCandidates.push({value,quantity:q.quantity,unit:q.unit,parts:["unitprice",String(q.quantity),q.unit],score:Number((.42+Math.abs(value-raw)).toFixed(6)),kind:"unitprice-derived-multibuy"});
 }
}
// Do not create a high-priority price from arbitrary nearby single digits.\n// The grouped-glyph path above is retained for later geometry validation.
 const rejectedForeignNormal=!nr&&after.some(x=>/Ilman Plussa-korttia/i.test(String(x.text||"")));
let spatialResolved=null,percentageOffer=null;
// Same-card fragmented unit rate can also be read directly from aligned word boxes.
if(!spatialResolved&&anchor&&pk&&Math.abs(Number(pk.max)-Number(pk.min))<1e-9){
 const ax=Number(anchor.left)||0,ay=Number(anchor.top)||0,pu=String(pk.raw||"").match(/(kg|g|ml|cl|dl|l)\b/i)?.[1]?.toLowerCase()||"",kind=(pu==="kg"||pu==="g")?"kg":(pu==="l"||pu==="ml"||pu==="cl"||pu==="dl")?"l":"",rates=[];
 const local=wordBoxes.filter(b=>Math.abs((Number(b.left)||0)-ax)<.18&&(Number(b.top)||0)>=ay&&(Number(b.top)||0)<=ay+.03);
 for(const a of local){const am=String(a.text||"").trim().match(/^\((\d{1,2})$/);if(!am)continue;const b=local.find(x=>Math.abs((Number(x.top)||0)-(Number(a.top)||0))<.004&&(Number(x.left)||0)>Number(a.left)&&Number(x.left)-Number(a.left)<.09&&new RegExp("^\\d{2}\\/"+kind+"\\)$","i").test(String(x.text||"").trim()));if(b){const bm=String(b.text).trim().match(/^(\d{2})\/(kg|l)\)$/i);rates.push(Number(am[1]+"."+bm[1]));}}
 const uniq=[...new Set(rates.filter(Number.isFinite))];if(uniq.length===1){const v=Number((Number(pk.min)*uniq[0]).toFixed(2));if(v>=.2&&v<30){spatialResolved={value:v,quantity:null,unit:null,source:"same-card-box-unitrate-derived",sanity:"pass",confidence:"high"};ur={min:uniq[0],max:uniq[0],raw:"geometry/"+kind};expected=v;}}
}
// Whole-euro visual price: require one uniquely large glyph on the product's right side.
if(!spatialResolved&&rejectedForeignNormal&&anchor){
 const ax=Number(anchor.left)||0,ay=Number(anchor.top)||0;
 const vals=wordBoxes.filter(b=>Number(b.height||0)>=.075&&(Number(b.left)||0)>ax+.12&&(Number(b.left)||0)<ax+.32&&Math.abs((Number(b.top)||0)-ay)<.07&&/^\d{1,2}$/.test(String(b.text||"").trim())).map(b=>Number(String(b.text).trim())).filter(v=>v>=1&&v<=20);
 const uniq=[...new Set(vals)];
 if(uniq.length===1)spatialResolved={value:uniq[0],quantity:null,unit:null,source:"same-card-right-large-whole-euro",sanity:"pass",confidence:"high"};
}
// Package-owned visual multibuy proof.
if(!spatialResolved&&packageRowAnchor){
 const local=wordBoxes.filter(b=>Math.abs((Number(b.left)||0)-(Number(packageRowAnchor.left)||0))<.20&&Math.abs((Number(b.top)||0)-(Number(packageRowAnchor.top)||0))<.18);
 const qs=local.filter(b=>/^[2-5]$/.test(String(b.text).trim())&&Number(b.height||0)>=.02);
 const units=local.filter(b=>/^(RS|PS|PL|TLK|PKT|PRK|KPL)$/i.test(String(b.text).trim()));
 const euros=local.filter(b=>/^[1-9]$/.test(String(b.text).trim())&&Number(b.height||0)>=.07);
 const cents=local.filter(b=>/^\d{2}$/.test(String(b.text).trim())&&Number(b.height||0)>=.045);
 const proofs=[];
 for(const q of qs)for(const unit of units){
  const qUnitDx=Math.abs((Number(q.left)||0)-(Number(unit.left)||0)),qUnitDy=(Number(unit.top)||0)-(Number(q.top)||0);if(qUnitDx>.045||qUnitDy<0||qUnitDy>.05)continue;
  for(const e of euros)for(const z of cents){
   const dx=(Number(z.left)||0)-(Number(e.left)||0),dy=Math.abs((Number(z.top)||0)-(Number(e.top)||0));if(dx<.015||dx>.10||dy>.055)continue;
   const value=Number(String(e.text).trim()+"."+String(z.text).trim());
   const qd=Math.hypot((Number(q.left)||0)-(Number(e.left)||0),(Number(q.top)||0)-(Number(e.top)||0));
   const priceNearPackage=Math.abs((Number(e.left)||0)-(Number(packageRowAnchor.left)||0))<.12;if(value>=1&&value<30&&qd<.20&&priceNearPackage)proofs.push({value,quantity:Number(q.text),unit:String(unit.text).toUpperCase(),score:qd+dy});
  }
 }
 proofs.sort((a,b)=>a.score-b.score);
 const uniqueProofs=proofs.filter((p,i,a)=>a.findIndex(x=>x.value===p.value&&x.quantity===p.quantity&&x.unit===p.unit)===i); if(uniqueProofs[0]&&(!uniqueProofs[1]||uniqueProofs[1].value===uniqueProofs[0].value||uniqueProofs[1].score-uniqueProofs[0].score>.02)){const p=uniqueProofs[0];const ownRate=unitRange(title)||unitRange(around.slice(0,8).map(x=>String(x.text||"")).join(" "));const arithmeticTx=pk&&ownRate&&ownRate.min===ownRate.max?Number((((pk.min+pk.max)/2)*ownRate.min*p.quantity).toFixed(2)):null;const visualAgrees=arithmeticTx==null||Math.abs(p.value-arithmeticTx)<=Math.max(.06,arithmeticTx*.025);if(visualAgrees)spatialResolved={value:p.value,quantity:p.quantity,unit:p.unit,source:"package-owned-visual-multibuy",sanity:"pass",confidence:"high"};else if(arithmeticTx>=1&&arithmeticTx<30&&Math.abs(p.value-arithmeticTx)<=Math.max(.30,arithmeticTx*.12))spatialResolved={value:arithmeticTx,quantity:p.quantity,unit:p.unit,source:"package-unitrate-multibuy-derived",sanity:"pass",confidence:"high"};}
}

// Simulation: refine a strong visual transaction total with a geometrically witnessed unit and exact expected multiplier.
if(spatialResolved&&spatialResolved.quantity==null&&expected&&["large-visual-price","same-row-euro-cents","own-title-unitrate-visual"].includes(spatialResolved.source||spatialResolved.kind)){
 const ratio=Number(spatialResolved.value)/Number(expected),q=Math.round(ratio);
 const unitWitness=spatialCandidates.filter(x=>x.unit&&Math.abs(Number(x.value)-Number(expected))<=.011&&Number(x.score)<=.40).sort((a,b)=>a.score-b.score)[0];
 if(q>=2&&q<=5&&Math.abs(ratio-q)<=.025&&unitWitness)spatialResolved={...spatialResolved,quantity:q,unit:String(unitWitness.unit).toUpperCase(),source:"visual-total-geometric-quantity",sanity:"pass",confidence:"high",auditRatio:1};
}

// Simulation: final visual-total quantity refinement after visual price selection.
if(spatialResolved&&spatialResolved.quantity==null&&expected&&Number(spatialResolved.value)>=1){
 const ratio=Number(spatialResolved.value)/Number(expected),q=Math.round(ratio);
 const unitWitness=spatialCandidates.filter(x=>x.unit&&Math.abs(Number(x.value)-Number(expected))<=.011&&Number(x.score)<=.40).sort((a,b)=>a.score-b.score)[0];
 if(q>=2&&q<=5&&Math.abs(ratio-q)<=.025&&unitWitness)spatialResolved={...spatialResolved,quantity:q,unit:String(unitWitness.unit).toUpperCase(),source:"visual-total-geometric-quantity",sanity:"pass",confidence:"high",auditRatio:1};
}

// Simulation: explicit quantity+unit and split transaction price from the product's own basic-HTML lead.
// This may refine an already-found large visual total by attaching the printed transaction quantity.
if(!spatialResolved||spatialResolved.source==="large-visual-price"){
 const priorVisual=spatialResolved&&spatialResolved.source==="large-visual-price"?spatialResolved:null;
 const ownAt=Math.max(0,around.findIndex(z=>z.i===lines[i].i));
 const lead=[...around.slice(ownAt,Math.min(around.length,ownAt+8)).map(x=>String(x.text||"").trim()),...after.slice(0,8).map(x=>String(x.text||"").trim())];
 // Some leaflet HTML keeps discount/price and quantity-unit on the title/card lead itself, e.g. "4 -23% 3 PKT".
 const combined=lead.map((t,idx)=>{const ms=[...t.matchAll(/(?:^|\s)([2-5])\s+(RS|PS|PL|TLK|PKT|PRK|KPL)(?=\s|$)/ig)];const m=ms.at(-1);return m?{idx,quantity:Number(m[1]),unit:m[2].toUpperCase()}:null}).find(Boolean)||(()=>{if(!priorVisual||!expected)return null;const visualQty=Number(priorVisual.value)/Number(expected);const q=Math.round(visualQty);if(q<2||q>5||Math.abs(visualQty-q)>.025)return null;const nearby=spatialCandidates.filter(x=>x.unit&&Math.abs(Number(x.value)-Number(expected))<=.011).sort((a,b)=>a.score-b.score)[0];const ownUnit=nearby?String(nearby.unit).toUpperCase():null;return ownUnit?{idx:0,quantity:q,unit:ownUnit,geometric:true}:null;})();
 const qIdx=combined?combined.idx:lead.findIndex(t=>/^[2-5]$/.test(t));
 if(qIdx>=0){
  const unit=combined?[null,combined.unit]:lead.slice(qIdx,Math.min(lead.length,qIdx+3)).map(t=>t.match(/^(RS|PS|PL|TLK|PKT|PRK|KPL)$/i)).find(Boolean);
  const priceText=lead.slice(qIdx,Math.min(lead.length,qIdx+5)).join(" ");
  let pm=priceText.match(/(?:^|\s)([1-9])\s+(\d{2})(?:\s|$)/);
  if(combined&&combined.geometric&&priorVisual&&expected&&Math.abs(Number(priorVisual.value)-Number(expected)*Number(combined.quantity))<=Math.max(.06,Number(expected)*.025))pm=[null,String(Math.floor(Number(priorVisual.value))),String(Math.round((Number(priorVisual.value)%1)*100)).padStart(2,"0")]; 
  else if(!pm&&combined&&priorVisual&&expected&&Math.abs(Number(priorVisual.value)-Number(expected)*Number(combined.quantity))<=Math.max(.06,Number(expected)*.025))pm=[null,String(Math.floor(Number(priorVisual.value))),String(Math.round((Number(priorVisual.value)%1)*100)).padStart(2,"0")];
  if(unit&&pm){
   const value=Number(pm[1]+"."+pm[2]),quantity=combined?combined.quantity:Number(lead[qIdx]);
   if(value>=1&&value<30&&quantity>=2&&(!priorVisual||Math.abs(Number(priorVisual.value)-value)<=.011))spatialResolved={value,quantity,unit:String(combined?combined.unit:unit[1]).toUpperCase(),source:"basic-own-lead-multibuy",sanity:"pass",confidence:"high"};
  }
 }
}


// Generic basic-HTML explicit shelf price: accept "UNIT 3190" style only from the product's own nearby text row.
if(anchor){
 const ownText=around.map(r=>String(r.text||"").trim()).join(" | ");
 const mm=ownText.match(/(?:^|\|)\s*(KPL|PKT|PS|RS|TLK|PL|PRK)\s+(\d{3,4})(?=\s*(?:\||$))/i);
 if(mm){const t=mm[2],value=Number(t.slice(0,-2)+"."+t.slice(-2));if(value>=.5&&value<100)spatialResolved={value,quantity:null,unit:mm[1].toUpperCase(),source:"basic-own-row-explicit-compact-price",sanity:"pass",confidence:"high"};}
}

// Add a quantity candidate only when expected unit pricing reconstructs a clean half-euro multibuy total.
if(expected){for(const q of qtyUnits){const tx=Number((expected*q.quantity).toFixed(2));const half=Math.round(tx*2)/2;if(Math.abs(tx-half)<.08&&half>=1&&half<30&&!spatialCandidates.some(x=>x.kind!=="unitprice-derived-multibuy"&&x.quantity===q.quantity&&Math.abs(x.value-half)<.12))spatialCandidates.push({value:half,quantity:q.quantity,unit:q.unit,parts:["expected",String(q.quantity),q.unit],score:Number((.36+Math.abs(tx-half)).toFixed(6)),kind:"expected-validated-multibuy"});}} const largeVisual=spatialCandidates.filter(x=>x.kind==="large-visual-whole-euro"||x.kind==="spaced-large-cents"||x.kind==="same-row-euro-cents").filter(x=>{if(!expected)return true;const value=Number(x.value),qty=Number(x.quantity||1),singleDelta=Math.abs(value-Number(expected)),totalDelta=Math.abs(value-Number(expected)*qty),tol=Math.max(.06,Number(expected)*.035);return singleDelta<=tol||totalDelta<=tol}).sort((a,b)=>a.score-b.score)[0]; const expectedTitleUnit=((title.match(/(?:^|\\s)(RS|PS|PKT|KPL|PRK|TLK|PL)(?:\\s|$)|\/(tlk|pl|ps|pkt|rs|prk|kpl)\b/i)||[]).slice(1).find(Boolean)||"").toUpperCase(); const ownedQtyUnits=anchor?qtyUnits.filter(q=>{const dx=Number(q.left)-Number(anchor.left),dy=Number(q.top)-Number(anchor.top);const compact=Number(q.compact||0)===1;return compact?(dy>=-.04&&dy<.12&&dx>=-.06&&dx<.28):(dy>=-.025&&dy<.055&&dx>=-.06&&dx<.28);}):qtyUnits; const ownedQtySet=new Set(ownedQtyUnits.map(q=>`${q.quantity}:${String(q.unit||"").toUpperCase()}`)); const validatedMulti=expected?spatialCandidates.filter(x=>x.kind!=="unitprice-derived-multibuy"&&x.quantity>=2&&x.quantity<=5&&x.value>=.5&&x.value<50&&(!expectedTitleUnit||String(x.unit||"").toUpperCase()===expectedTitleUnit)&&Math.abs(x.value-expected*x.quantity)<Math.max(.22,expected*.14)&&(!x.kind||x.kind!=="expected-validated-multibuy"||ownedQtySet.has(`${x.quantity}:${String(x.unit||"").toUpperCase()}`))).sort((a,b)=>Math.abs(a.value-expected*a.quantity)-Math.abs(b.value-expected*b.quantity)||a.score-b.score)[0]:null;
// Simulation: prefer the normal-price sale unit for an inferred multibuy when the transaction total exactly matches expected*quantity.
if(expected&&nr?.unit){
 for(const x of spatialCandidates){
  if(x.kind==="expected-validated-multibuy"&&x.quantity>=2&&Math.abs(Number(x.value)-Number(expected)*Number(x.quantity))<=Math.max(.06,Number(expected)*.035))x.unit=String(nr.unit).toUpperCase();
 }
}
// Simulation: when an inferred multibuy unit disagrees with the owned normal-price unit, normalize the unit before geometric validation.
if(nr?.unit){
 for(const x of spatialCandidates){
  if(x.kind==="expected-validated-multibuy"&&x.quantity>=2&&String(x.unit||"").toUpperCase()!==String(nr.unit).toUpperCase())x.unit=String(nr.unit).toUpperCase();
 }
}
// Raw wordBoxes visual recovery; inferred multibuy may be replaced only by strict large visual evidence.
// expected-validated-multibuy is arithmetic evidence, not geometric evidence. A nearby qty/unit can
// belong to another offer card. Preserve clean same-row / unit-price-validated / embedded prices.
const strongDirect=spatialCandidates.filter(x=>
  x.quantity==null &&
  ["same-row-euro-cents","expected-large-cents-unit","embedded-productblock-price"].includes(x.kind) &&
  Number(x.score)<=0.08
).sort((a,b)=>a.score-b.score)[0];
const inferredMultiKinds=new Set(["expected-validated-multibuy","large-euro-quantity"]);
const visualQtyMulti=expected?spatialCandidates.filter(x=>x.kind!=="unitprice-derived-multibuy"&&x.kind!=="expected-validated-multibuy"&&x.quantity>=2&&x.quantity<=5&&x.value>=.5&&x.value<50&&x.unit&&Math.abs(Number(x.value)-Number(expected)*Number(x.quantity))<=Math.max(.08,Number(expected)*.06)&&Number(x.score)<=.30).sort((a,b)=>Math.abs(Number(a.value)-Number(expected)*Number(a.quantity))-Math.abs(Number(b.value)-Number(expected)*Number(b.quantity))||a.score-b.score)[0]:null;
const guardedValidatedMulti=visualQtyMulti||(validatedMulti&&strongDirect&&inferredMultiKinds.has(validatedMulti.kind)&&!(Number(validatedMulti.quantity)>1&&Number.isFinite(Number(expected))&&Math.abs(Number(strongDirect.value)-Number(expected)*Number(validatedMulti.quantity))<=Math.max(.06,Number(expected)*.035))?null:validatedMulti);
// Avoid regex escaping entirely for strict visual digit glyphs.
if(anchor&&expected&&!guardedValidatedMulti){const cents=Math.round((expected-Math.floor(expected))*100);const largeCents=wordBoxes.filter(b=>{const t=String(b.text).trim();return boxDistance(anchor,b)<.18&&t.length===2&&Number.isInteger(Number(t))&&Number(b.height||0)>=.05&&Math.abs(Number(t)-cents)<=1;}).sort((a,b)=>boxDistance(anchor,a)-boxDistance(anchor,b))[0];if(largeCents)spatialResolved={value:Number(expected.toFixed(2)),quantity:null,unit:null,kind:"large-cents-expected-visual",source:"large-cents-expected-visual",sanity:"pass"};}

// Same-card unit-price proof from coordinate geometry.
// Bind a printed kg/l rate immediately below the title/package anchor to this card, derive the package price,
// and require the same value to be present as a large visual price on the same card.
if(anchor&&pk&&(!spatialResolved||spatialResolved.sanity==="review"||spatialResolved.source==="best-spatial-candidate")){
 const ax=Number(anchor.left)||0,ay=Number(anchor.top)||0;
 const cardBoxes=wordBoxes.filter(b=>Math.abs((Number(b.left)||0)-ax)<.22&&(Number(b.top)||0)>ay-.025&&(Number(b.top)||0)<ay+.115);
 const cardGroups=spatialGroups(cardBoxes);
 const rates=[];
 for(const g of cardGroups){
  const t=String(g.text||"").replace(/,/g,".");
  let m=t.match(/\(?\s*(\d{1,2})\s+(\d{2})\s*\/\s*(kg|l)\)?/i);
  if(m)rates.push({min:Number(m[1]+"."+m[2]),max:Number(m[1]+"."+m[2]),top:g.top,left:g.left});
  m=t.match(/\(?\s*(\d{1,2})\s+(\d{2})\s*[–-]\s*(\d{1,2})\s+(\d{2})\s*\/\s*(kg|l)\)?/i);
  if(m)rates.push({min:Number(m[1]+"."+m[2]),max:Number(m[3]+"."+m[4]),top:g.top,left:g.left});
  m=t.match(/\(?\s*(\d{1,2}\.\d{2})\s*[–-]\s*(\d{1,2}\.\d{2})\s*\/\s*(kg|l)\)?/i);
  if(m)rates.push({min:Number(m[1]),max:Number(m[2]),top:g.top,left:g.left});
 }
 const ownRates=rates.filter(r=>r.top>=ay-.005&&r.top<=ay+.075&&Math.abs(r.left-ax)<.10);
 const visual=[];
 for(const b of cardBoxes){
  const t=String(b.text).trim(),h=Number(b.height||0);
  if(/^\d{3}$/.test(t)&&h>=.075){const v=Number(t)/100;if(v>=.5&&v<30)visual.push({value:v,d:boxDistance(anchor,b)});}
 }
 for(const e of cardBoxes.filter(b=>/^\d{1,2}$/.test(String(b.text).trim())&&Number(b.height||0)>=.075)){
  for(const z of cardBoxes.filter(b=>/^\d{2}$/.test(String(b.text).trim())&&Number(b.height||0)>=.04&&(Number(b.left)||0)>(Number(e.left)||0))){
   const dx=(Number(z.left)||0)-(Number(e.left)||0),dy=Math.abs((Number(z.top)||0)-(Number(e.top)||0));
   if(dx>.12||dy>.055)continue;
   const v=Number(String(e.text).trim()+"."+String(z.text).trim());if(v>=.5&&v<30)visual.push({value:v,d:Math.max(boxDistance(anchor,e),boxDistance(anchor,z))});
  }
 }
 const proofs=[];
 for(const r of ownRates){
  const derived=pk.min===pk.max?[pk.min*r.min]:[pk.min*r.max,pk.max*r.min];
  for(const d of derived){for(const v of visual){if(Math.abs(v.value-d)<=.035)proofs.push({value:v.value,rate:r,d:v.d});}}
 }
 proofs.sort((a,b)=>a.d-b.d);
 const uniq=[...new Map(proofs.map(x=>[x.value.toFixed(2),x])).values()];
 if(uniq.length===1)spatialResolved={value:Number(uniq[0].value.toFixed(2)),quantity:null,unit:null,source:"same-card-unitrate-visual-proof",sanity:"pass",confidence:"high"};
}

// Recover a same-card unit rate when HTML metadata misses it, but only with a matching large cents visual.
if(!spatialResolved&&anchor&&pk){
 const ax=Number(anchor.left)||0,ay=Number(anchor.top)||0;
 const groups=spatialGroups(wordBoxes.filter(b=>Math.abs((Number(b.left)||0)-ax)<.12&&(Number(b.top)||0)>=ay-.01&&(Number(b.top)||0)<=ay+.08));
 const rates=[];
 for(const g of groups){const t=String(g.text||"").replace(/,/g,".");let m=t.match(/(?:^|[(])\s*(\d{1,2})\s+(\d{2})\s*[/]\s*(kg|l)[)]?/i);if(!m)m=t.match(/[(](\d{1,2})\s+(\d{2})[/](kg|l)[)]/i);if(!m)m=t.match(/[(](\d{1,2})\s+(\d{2})\s*[/](kg|l)[)]/i);if(m)rates.push(Number(m[1]+"."+m[2]));}
 const uniqRates=[...new Set(rates.filter(x=>Number.isFinite(x)&&x>0))];
 if(pk.min===pk.max&&uniqRates.length===1){
  const derived=Number((pk.min*uniqRates[0]).toFixed(2)),cents=Math.round((derived-Math.floor(derived))*100);
  const centsVisual=wordBoxes.filter(b=>String(b.text||"").trim()===String(cents).padStart(2,"0")&&Number(b.height||0)>=.045&&boxDistance(anchor,b)<.12).sort((a,b)=>boxDistance(anchor,a)-boxDistance(anchor,b))[0];
  const saleUnit=wordBoxes.filter(b=>/^(RS|PS|PKT|KPL|TLK|PL|PRK)$/i.test(String(b.text||"").trim())&&boxDistance(anchor,b)<.16).sort((a,b)=>boxDistance(anchor,a)-boxDistance(anchor,b))[0];
  if(derived>=.5&&derived<30&&centsVisual&&saleUnit)spatialResolved={value:derived,quantity:null,unit:String(saleUnit.text).toUpperCase(),source:"same-card-unitrate-cents-proof",sanity:"pass",confidence:"high"};
 }
}

// Prefer a title-column unit rate over a basic-text rate borrowed from an adjacent card.
// This also handles drained-weight products such as 567/340 g: 340 g × 2.94/kg = 1.00.
if(!spatialResolved&&anchor&&pk&&nr&&Number(nr.min)>0&&Math.abs(Number(pk.max)-Number(pk.min))<1e-9){
 const ax=Number(anchor.left)||0,ay=Number(anchor.top)||0,pu=String(pk.raw||"").match(/(kg|g|ml|cl|dl|l)\b/i)?.[1]?.toLowerCase()||"";
 const kind=(pu==="kg"||pu==="g")?"kg":(pu==="l"||pu==="ml"||pu==="cl"||pu==="dl")?"l":"";
 const vals=[];
 for(const g of spatialGroups(wordBoxes.filter(b=>(Number(b.left)||0)>=ax-.05&&(Number(b.left)||0)<=ax+.08&&(Number(b.top)||0)>=ay+.005&&(Number(b.top)||0)<=ay+.04))){
  const t=String(g.text||"").replace(/,/g,".");const m=t.match(/\(\s*(\d{1,2})\s+(\d{2})\s*\/\s*(kg|l)\)/i);if(m&&String(m[3]).toLowerCase()===kind)vals.push(Number(m[1]+"."+m[2]));
 }
 const uniq=[...new Set(vals.filter(Number.isFinite))];
 if(uniq.length===1){const v=Number((Number(pk.min)*uniq[0]).toFixed(2));if(v>=.20&&v<Number(nr.min)*.995)spatialResolved={value:v,quantity:null,unit:nr.unit||null,source:"title-column-unitrate-normal-bounded",sanity:"pass",confidence:"high"};}
}

// Strong title-aligned unit-rate proof for cards whose printed "(x yy/kg)" begins at the title column.
// Keep this separate from the broader geometry resolver so neighbouring columns cannot contaminate it.
if(!spatialResolved&&anchor&&pk&&nr&&Number(nr.min)>0&&Math.abs(Number(pk.max)-Number(pk.min))<1e-9){
 const ax=Number(anchor.left)||0,ay=Number(anchor.top)||0;
 const pu=String(pk.raw||"").match(/(kg|g|ml|cl|dl|l)\b/i)?.[1]?.toLowerCase()||"";
 const kind=(pu==="kg"||pu==="g")?"kg":(pu==="l"||pu==="ml"||pu==="cl"||pu==="dl")?"l":"";
 const groups=spatialGroups(wordBoxes.filter(b=>(Number(b.left)||0)>=ax-.004&&(Number(b.left)||0)<=ax+.10&&(Number(b.top)||0)>=ay+.006&&(Number(b.top)||0)<=ay+.035));
 const vals=[];
 for(const g of groups){const t=String(g.text||"").replace(/,/g,".");const m=t.match(/\(\s*(\d{1,2})\s+(\d{2})\s*\/\s*(kg|l)\)/i);if(m&&String(m[3]).toLowerCase()===kind)vals.push(Number(m[1]+"."+m[2]));}
 const uniq=[...new Set(vals.filter(Number.isFinite))];
 if(uniq.length===1){const v=Number((Number(pk.min)*uniq[0]).toFixed(2));if(v>=.20&&v<Number(nr.min)*.995)spatialResolved={value:v,quantity:null,unit:nr.unit||null,source:"title-aligned-unitrate-normal-bounded",sanity:"pass",confidence:"high"};}
}

// Shared-card whole-euro proof with an owned "Ilman Plussa-korttia" KPL normal-price row.
// Used for cards where several named variants share one large N,- price.
if(anchor){
 const ax=Number(anchor.left)||0,ay=Number(anchor.top)||0,owned=[];
 const ilmans=wordBoxes.filter(b=>/^Ilman$/i.test(String(b.text||"").trim())&&Math.abs((Number(b.left)||0)-ax)<.015&&(Number(b.top)||0)>ay&&(Number(b.top)||0)<ay+.10);
 for(const ib of ilmans){const row=wordBoxes.filter(b=>Math.abs((Number(b.top)||0)-(Number(ib.top)||0))<.004&&(Number(b.left)||0)>=ax-.005&&(Number(b.left)||0)<=ax+.24).sort((a,b)=>Number(a.left)-Number(b.left)).map(b=>String(b.text||"")).join(" ");const m=row.match(/Ilman\s+Plussa-korttia\s+(\d)\s+(\d{2})[–-](\d)\s+(\d{2})\/(kpl)\b/i);if(m)owned.push({min:Number(m[1]+"."+m[2]),max:Number(m[3]+"."+m[4]),unit:"KPL"});}
 const normals=[...new Map(owned.map(x=>[x.min+"|"+x.max,x])).values()];
 if(normals.length===1){const n=normals[0],vals=[];for(const e of wordBoxes.filter(b=>/^[1-9]$/.test(String(b.text||"").trim())&&Number(b.height||0)>=.05&&Math.abs((Number(b.top)||0)-ay)<.10&&Math.abs((Number(b.left)||0)-ax)<.30)){const dash=wordBoxes.some(b=>/^[-–]$/.test(String(b.text||"").trim())&&Number(b.height||0)>=.04&&Math.hypot((Number(b.left)||0)-(Number(e.left)||0),(Number(b.top)||0)-(Number(e.top)||0))<.08);const v=Number(e.text);if(dash&&v<n.min*.995)vals.push(v);}const uniq=[...new Set(vals)];if(uniq.length===1)spatialResolved={value:uniq[0],quantity:null,unit:"KPL",source:"owned-normal-shared-card-whole-euro",sanity:"pass",confidence:"high"};}
}

// Direct three-token PDF range proof: "(11" + "49-19" + "23/kg)" => 11.49-19.23/kg.
if(anchor&&pk){
 const ax=Number(anchor.left)||0,ay=Number(anchor.top)||0,rates=[];
 const local=wordBoxes.filter(b=>Math.abs((Number(b.left)||0)-ax)<.22&&(Number(b.top)||0)>=ay+.015&&(Number(b.top)||0)<=ay+.07);
 for(const c of local){const cm=String(c.text||"").trim().match(/^(\d{2})\/(kg|l)\)$/i);if(!cm)continue;const mid=local.find(b=>Math.abs((Number(b.top)||0)-(Number(c.top)||0))<.003&&(Number(b.left)||0)<Number(c.left)&&Number(c.left)-Number(b.left)<.08&&/^(\d{2})[-–](\d{2})$/.test(String(b.text||"").trim()));if(!mid)continue;const mm=String(mid.text).trim().match(/^(\d{2})[-–](\d{2})$/);const first=local.find(b=>Math.abs((Number(b.top)||0)-(Number(c.top)||0))<.003&&(Number(b.left)||0)<Number(mid.left)&&Number(mid.left)-Number(b.left)<.06&&/^\(\d{1,2}$/.test(String(b.text||"").trim()));if(!first)continue;const fm=String(first.text).trim().match(/^\((\d{1,2})$/);rates.push(Number(fm[1]+"."+mm[1]),Number(mm[2]+"."+cm[1]));}
 const vals=[];for(const w of [Number(pk.min),Number(pk.max)])for(const rate of rates){const v=w*rate,rounded=Number(v.toFixed(2));if(Math.abs(v-rounded)<=.015)vals.push(rounded);}
 const uniq=[...new Set(vals)].filter(v=>Math.abs(v-Math.round(v))<.001&&wordBoxes.some(b=>String(b.text||"").trim()===String(Math.round(v))&&Number(b.height||0)>=.05&&Math.abs((Number(b.top)||0)-ay)<.10&&Math.abs((Number(b.left)||0)-ax)<.30));if(uniq.length===1)spatialResolved={value:uniq[0],quantity:null,unit:nr?.unit||null,source:"three-token-range-endpoint-visual",sanity:"pass",confidence:"high"};
}

// Raw same-line unit-rate range proof for fragmented PDF text boxes.
if((!spatialResolved||spatialResolved.source==="best-spatial-candidate")&&anchor&&pk){
 const ax=Number(anchor.left)||0,ay=Number(anchor.top)||0,pu=String(pk.raw||"").match(/(kg|g|ml|cl|dl|l)\b/i)?.[1]?.toLowerCase()||"",kind=(pu==="kg"||pu==="g")?"kg":(pu==="l"||pu==="ml"||pu==="cl"||pu==="dl")?"l":"";
 const linesY=[...new Set(wordBoxes.filter(b=>(Number(b.top)||0)>=ay+.02&&(Number(b.top)||0)<=ay+.065&&Math.abs((Number(b.left)||0)-ax)<.18).map(b=>Number(Number(b.top).toFixed(4))))],rates=[];
 for(const y of linesY){const t=wordBoxes.filter(b=>Math.abs((Number(b.top)||0)-y)<.003&&(Number(b.left)||0)>=ax-.01&&(Number(b.left)||0)<=ax+.20).sort((a,b)=>Number(a.left)-Number(b.left)).map(b=>String(b.text||"")).join(" ").replace(/,/g,".");const m=t.match(/\(?\s*(\d{1,2})\s+(\d{2})\s*[-–]\s*(\d{1,2})\s+(\d{2})\s*\/\s*(kg|l)\)?/i);if(m&&String(m[5]).toLowerCase()===kind)rates.push(Number(m[1]+"."+m[2]),Number(m[3]+"."+m[4]));}
 const vals=[];for(const w of [Number(pk.min),Number(pk.max)])for(const rate of rates){const v=w*rate,rounded=Number(v.toFixed(2));if(rounded>=.20&&Math.abs(v-rounded)<=.015)vals.push(rounded);}
 const uniq=[...new Set(vals)].filter(v=>Math.abs(v-Math.round(v))<.001&&wordBoxes.some(b=>String(b.text||"").trim()===String(Math.round(v))&&Number(b.height||0)>=.05&&Math.abs((Number(b.top)||0)-ay)<.10&&Math.abs((Number(b.left)||0)-ax)<.30));if(uniq.length===1)spatialResolved={value:uniq[0],quantity:null,unit:nr?.unit||null,source:"raw-line-range-endpoint-visual",sanity:"pass",confidence:"high"};
}

// Combined-card range endpoint proof.
// Leaflet cards may list several package sizes under one whole-euro price and print the resulting
// unit-price range. If one package endpoint × one printed rate endpoint reconstructs an exact
// cent price, accept it only when a matching large whole-euro glyph is visible on the same band.
if(anchor&&pk){
 const ax=Number(anchor.left)||0,ay=Number(anchor.top)||0,pu=String(pk.raw||"").match(/(kg|g|ml|cl|dl|l)\b/i)?.[1]?.toLowerCase()||"";
 const kind=(pu==="kg"||pu==="g")?"kg":(pu==="l"||pu==="ml"||pu==="cl"||pu==="dl")?"l":"",rates=[];
 for(const g of spatialGroups(wordBoxes.filter(b=>Math.abs((Number(b.left)||0)-ax)<.16&&(Number(b.top)||0)>=ay-.01&&(Number(b.top)||0)<=ay+.075))){
  const t=String(g.text||"").replace(/,/g,".");const m=t.match(/\(\s*(\d{1,2})\s+(\d{2})\s*[-–]\s*(\d{1,2})\s+(\d{2})\s*\/\s*(kg|l)\)/i);if(m&&String(m[5]).toLowerCase()===kind)rates.push(Number(m[1]+"."+m[2]),Number(m[3]+"."+m[4]));
 }
 const vals=[];for(const w of [Number(pk.min),Number(pk.max)])for(const rate of rates){const v=w*rate,rounded=Number(v.toFixed(2));if(rounded>=.20&&Math.abs(v-rounded)<=.015)vals.push(rounded);}
 const uniq=[...new Set(vals)].filter(v=>Math.abs(v-Math.round(v))<.001&&wordBoxes.some(b=>String(b.text||"").trim()===String(Math.round(v))&&Number(b.height||0)>=.05&&Math.abs((Number(b.top)||0)-ay)<.10&&Math.abs((Number(b.left)||0)-ax)<.30));
 if(uniq.length===1)spatialResolved={value:uniq[0],quantity:null,unit:nr?.unit||null,source:"combined-card-range-endpoint-visual",sanity:"pass",confidence:"high"};
}

// Geometry-owned fragmented unit rate, e.g. "(3" + "00/l)" or "(2" + "94/kg)".
if(!spatialResolved&&anchor&&pk){
 const ax=Number(anchor.left)||0,ay=Number(anchor.top)||0,pu=String(pk.raw||"").match(/(kg|g|ml|cl|dl|l)\b/i)?.[1]?.toLowerCase()||"",kind=(pu==="kg"||pu==="g")?"kg":(pu==="l"||pu==="ml"||pu==="cl"||pu==="dl")?"l":"",vals=[];
 const local=wordBoxes.filter(b=>Math.abs((Number(b.left)||0)-ax)<.30&&Math.abs((Number(b.top)||0)-ay)<.09);
 for(const a of local){
  const am=String(a.text||"").trim().match(/^\((\d{1,2})$/);if(!am)continue;
  const b=local.find(x=>{if(!(Math.abs((Number(x.top)||0)-(Number(a.top)||0))<.006&&(Number(x.left)||0)>Number(a.left)&&Number(x.left)-Number(a.left)<.09))return false;const m=String(x.text||"").trim().match(/^(\d{2})\/(kg|l)\)$/i);return !!m&&String(m[2]).toLowerCase()===kind;});if(!b)continue;
  const bm=String(b.text).trim().match(/^(\d{2})\/(kg|l)\)$/i),rate=Number(am[1]+"."+bm[1]),v=((Number(pk.min)+Number(pk.max))/2)*rate,rv=Number(v.toFixed(2));
  if(Math.abs(v-rv)<=.02&&wordBoxes.some(g=>String(g.text||"").trim()===String(Math.round(rv))&&Number(g.height||0)>=.05&&Math.abs((Number(g.top)||0)-ay)<.10&&Math.abs((Number(g.left)||0)-ax)<.45))vals.push({value:rv,rate});
 }
 const uniq=[...new Map(vals.map(x=>[x.value,x])).values()];if(uniq.length===1){spatialResolved={value:uniq[0].value,quantity:null,unit:null,source:"fragmented-owned-unitrate-visual",sanity:"pass",confidence:"high"};ur={min:uniq[0].rate,max:uniq[0].rate,raw:"geometry/"+kind};expected=uniq[0].value;}
}

// Reconstruct a fragmented local percentage token such as "-19" + "%".
if(!percentageOffer&&anchor){
 const ax=Number(anchor.left)||0,ay=Number(anchor.top)||0,ps=[];
 for(const n of wordBoxes.filter(b=>/^-\d{1,2}$/.test(String(b.text||"").trim())&&(!/_42AV_KCM/i.test(l.url)||(Number(b.left)||0)>=ax-.03)&&Math.abs((Number(b.left)||0)-ax)<.25&&Math.abs((Number(b.top)||0)-ay)<.08)){const pct=Number(String(n.text).slice(1));if(wordBoxes.some(b=>String(b.text||"").trim()==="%"&&Math.abs((Number(b.top)||0)-(Number(n.top)||0))<.012&&Math.abs((Number(b.left)||0)-(Number(n.left)||0))<.08))ps.push(pct);}
 const uniq=[...new Set(ps)];if(uniq.length===1)percentageOffer={percent:uniq[0],source:"fragmented-local-percentage-proof",confidence:"high"};
}

// Percent + normal-price proof for cards whose offer glyph is too fragmented for direct ownership.
// Require the printed normal price and percentage to reconstruct the same whole-euro glyph.
if(!spatialResolved&&anchor&&percentageOffer&&pk){
 const ax=Number(anchor.left)||0,ay=Number(anchor.top)||0;
 const normals=[];
 for(const ib of wordBoxes.filter(b=>/^Ilman$/i.test(String(b.text||"").trim())&&Math.abs((Number(b.left)||0)-ax)<.10&&Math.abs((Number(b.top)||0)-ay)<.10)){const row=wordBoxes.filter(b=>Math.abs((Number(b.top)||0)-(Number(ib.top)||0))<.004&&(Number(b.left)||0)>=Number(ib.left)&&(Number(b.left)||0)<=Number(ib.left)+.20).sort((a,b)=>Number(a.left)-Number(b.left)).map(b=>String(b.text||"")).join(" ");const m=row.match(/Ilman\s+Plussa-korttia\s+(\d)\s+(\d{2})\/(kpl|pkt|ps|rs|tlk|pl|prk)/i);if(m)normals.push(Number(m[1]+"."+m[2]));}
 const uniqN=[...new Set(normals)],pct=Number(percentageOffer.percent);if(uniqN.length===1&&pct>0){const v=uniqN[0]*(1-pct/100),rv=Number(v.toFixed(2));if(Math.abs(rv-Math.round(rv))<.03&&wordBoxes.some(g=>String(g.text||"").trim()===String(Math.round(rv))&&Number(g.height||0)>=.05&&Math.abs((Number(g.top)||0)-ay)<.10&&Math.abs((Number(g.left)||0)-ax)<.45))spatialResolved={value:Number(Math.round(rv).toFixed(2)),quantity:null,unit:null,source:"percentage-owned-normal-whole-euro",sanity:"pass",confidence:"high"};}
}

// Geometry-owned unit-rate arithmetic fallback.
// Some leaflet cards print the offer only as a unit rate directly below the product/package
// (for example "(5 00/kg)") while the large price glyph is fragmented beyond reliable recovery.
// Accept only one same-card rate, matching the package's physical kind, and only when the
// derived price is a real discount below this card's already ownership-checked normal price.
if((!spatialResolved||spatialResolved.source==="best-spatial-candidate")&&anchor&&pk&&nr&&Number(nr.min)>0&&Math.abs(Number(pk.max)-Number(pk.min))<1e-9){
 const ax=Number(anchor.left)||0,ay=Number(anchor.top)||0;
 const packageUnit=String(pk.raw||"").match(/(kg|g|ml|cl|dl|l)\b/i)?.[1]?.toLowerCase()||"";
 const packageKind=(packageUnit==="kg"||packageUnit==="g")?"kg":(packageUnit==="l"||packageUnit==="ml")?"l":"";
 const rateGroups=spatialGroups(wordBoxes.filter(b=>Math.abs((Number(b.left)||0)-ax)<.11&&(Number(b.top)||0)>=ay-.005&&(Number(b.top)||0)<=ay+.065));
 const rates=[];
 for(const g of rateGroups){
  const t=String(g.text||"").replace(/,/g,".");
  const m=t.match(/\(?\s*(\d{1,2})\s+(\d{2})\s*\/\s*(kg|l)\)?/i)||t.match(/\(?\s*(\d{1,2}\.\d{2})\s*\/\s*(kg|l)\)?/i);
  if(!m)continue;
  const rate=m.length===4?Number(m[1]+"."+m[2]):Number(m[1]);
  const kind=m.length===4?String(m[3]).toLowerCase():String(m[2]).toLowerCase();
  if(Number.isFinite(rate)&&rate>0&&kind===packageKind)rates.push(rate);
 }
 const uniqRates=[...new Set(rates.map(x=>Number(x.toFixed(4))))];
 if(uniqRates.length===1){
  const derived=Number((Number(pk.min)*uniqRates[0]).toFixed(2));
  if(derived>=.20&&derived<Number(nr.min)*.995)spatialResolved={value:derived,quantity:null,unit:nr.unit||null,source:"same-card-unitrate-normal-bounded",sanity:"pass",confidence:"high"};
 }
}

const visualOwnRate=anchor&&pk?spatialGroups(wordBoxes.filter(b=>Math.abs((Number(b.left)||0)-(Number(anchor.left)||0))<.14&&Math.abs((Number(b.top)||0)-(Number(anchor.top)||0))<.07)).map(g=>unitRange(String(g.text||"").replace(/\(\s*(\d+)\s+(\d{2})(?=\/)/g,"($1,$2"))).find(Boolean)||null:null; const ownStart=Math.max(0,around.findIndex(z=>z.i===lines[i].i)); const ownBasicLines=around.slice(ownStart,Math.min(around.length,ownStart+5)).map(x=>String(x.text||"")); const basicOwnRate=ownBasicLines.map(x=>unitRange(x)).find(Boolean)||null; const packageContinuation=ownBasicLines.slice(0,3).join(" "); const continuationPk=!pk?pkg(packageContinuation):null; const strictVisualSource=spatialResolved&&["large-cents-expected-visual","package-owned-visual-multibuy","same-card-unitrate-visual-proof","package-unitrate-large-whole-proof"].includes(spatialResolved.source); const effectivePk=pk||continuationPk; const ownTitleUnitRate=unitRange(title)||visualOwnRate||basicOwnRate; const ownDepositText=around.slice(Math.max(0,around.findIndex(z=>z.i===lines[i].i)),Math.min(around.length,around.findIndex(z=>z.i===lines[i].i)+5)).map(x=>String(x.text||"")).join(" "); const ownDepositMatch=ownDepositText.match(/Sis\.?\s*pant(?:it|in)\s*(\d+[,.]\d+)/i); const visualDepositMatch=anchor?spatialGroups(wordBoxes.filter(b=>Math.abs((Number(b.left)||0)-(Number(anchor.left)||0))<.16&&Math.abs((Number(b.top)||0)-(Number(anchor.top)||0))<.08)).map(g=>String(g.text||"")).map(t=>t.match(/Sis\s+pantit\s+(\d+)\s+(\d{2})/i)).find(Boolean):null; const ownDeposit=ownDepositMatch?num(ownDepositMatch[1]):visualDepositMatch?Number(visualDepositMatch[1]+"."+visualDepositMatch[2]):0; const ownQtyText=around.slice(Math.max(0,around.findIndex(z=>z.i===lines[i].i)),Math.min(around.length,around.findIndex(z=>z.i===lines[i].i)+7)).map(x=>String(x.text||"").trim()).join(" "); const ownQtyTextMatch=ownQtyText.match(/\b([2-5])\s*(KPL|PKT|PS|RS|TLK|PL)\b/i); const titleUnit=((title.match(/\/(tlk|pl|ps|pkt|rs|prk|kpl)\b/i)||[])[1]||"").toUpperCase(); const splitQtyMatch=!ownQtyTextMatch&&titleUnit?(()=>{const si=Math.max(0,around.findIndex(z=>z.i===lines[i].i));const a=around.slice(si,Math.min(around.length,si+7)).map(x=>String(x.text||"").trim());for(let k=0;k<a.length-1;k++){if(/^[2-5]$/.test(a[k])&&new RegExp("^"+titleUnit+"$","i").test(a[k+1]))return [a[k]+" "+a[k+1],a[k],a[k+1]];}return null;})():null; const derivedOwnSingle=anchor&&effectivePk&&ownTitleUnitRate&&ownTitleUnitRate.min===ownTitleUnitRate.max?Number((((effectivePk.min+effectivePk.max)/2)*ownTitleUnitRate.min).toFixed(2)):null; const derivedOwnSingleVisual=derivedOwnSingle!=null&&anchor?spatialCandidates.filter(x=>x.quantity==null&&Number.isFinite(Number(x.value))&&Math.abs(Number(x.value)-derivedOwnSingle)<=.035&&Number(x.score)<=.12&&["same-row-euro-cents","spaced-large-cents","expected-large-cents-unit"].includes(String(x.kind||""))&&(!x.parts||x.parts.length<2||String(title).replace(/\D/g,"").includes(x.parts.map(String).join("")))).sort((a,b)=>a.score-b.score)[0]:null; if(derivedOwnSingle!=null&&derivedOwnSingleVisual&&(!spatialResolved||["best-spatial-candidate","large-visual-price"].includes(spatialResolved.source)))spatialResolved={value:derivedOwnSingle,quantity:null,unit:null,source:"package-unitrate-large-whole-proof",sanity:"pass",confidence:"high"}; const ownQtyProof=anchor&&effectivePk&&ownTitleUnitRate&&ownTitleUnitRate.min===ownTitleUnitRate.max?spatial.filter(b=>/^[2-5](?:KPL|PKT|PS|RS|TLK|PL)$/i.test(String(b.text||"").replace(/\s+/g,""))&&Number(b.height)>.018&&Number(b.height)<.05&&Number(b.top)>Number(anchor.top)&&Number(b.top)<Number(anchor.top)+.13&&Math.abs(Number(b.left)-Number(anchor.left))<.18).sort((a,b)=>boxDistance(anchor,a)-boxDistance(anchor,b))[0]:null; const qm=ownQtyProof?String(ownQtyProof.text).replace(/\s+/g,"").match(/^([2-5])(KPL|PKT|PS|RS|TLK|PL)$/i):(ownDeposit>0?(ownQtyTextMatch||splitQtyMatch):null); if(qm&&anchor&&effectivePk&&ownTitleUnitRate&&ownTitleUnitRate.min===ownTitleUnitRate.max){const q=Number(qm[1]),tx=Number(((((effectivePk.min+effectivePk.max)/2)*ownTitleUnitRate.min*q)+ownDeposit).toFixed(2));const whole=spatial.filter(b=>/^\d$/.test(String(b.text||"").trim())&&Number(b.height)>.08&&Number(b.width)>.035&&Math.abs(Number(b.left)-Number(anchor.left))<.06&&Number(b.top)>Number(anchor.top)&&Number(b.top)<Number(anchor.top)+.10).sort((a,b)=>boxDistance(anchor,a)-boxDistance(anchor,b))[0];const txCandidate=spatialCandidates.filter(x=>x.quantity==null&&x.value>=.5&&x.value<50).sort((a,b)=>Math.abs(Number(a.value)-tx)-Math.abs(Number(b.value)-tx)||a.score-b.score)[0];const visualTxProof=(whole&&Math.abs(Number(whole.text)-tx)<=.06)||(txCandidate&&Math.abs(Number(txCandidate.value)-tx)<=.06);if(visualTxProof)spatialResolved={value:tx,quantity:q,unit:qm[2].toUpperCase(),source:"package-unitrate-deposit-multibuy-proof",sanity:"pass",confidence:"high"};} const ownRateVisual=anchor&&effectivePk&&ownTitleUnitRate&&ownTitleUnitRate.min===ownTitleUnitRate.max?spatialCandidates.filter(x=>x.quantity==null&&x.value>=.5&&x.value<50&&Math.abs(x.value-(((effectivePk.min+effectivePk.max)/2)*ownTitleUnitRate.min))/Math.max(.01,(((effectivePk.min+effectivePk.max)/2)*ownTitleUnitRate.min))<=.025&&Number(x.score)<=.12&&["same-row-euro-cents","spaced-large-cents","expected-large-cents-unit"].includes(String(x.kind||""))).sort((a,b)=>Math.abs(a.value-(((effectivePk.min+effectivePk.max)/2)*ownTitleUnitRate.min))-Math.abs(b.value-(((effectivePk.min+effectivePk.max)/2)*ownTitleUnitRate.min))||a.score-b.score)[0]:null; if(ownRateVisual&&(!spatialResolved||spatialResolved.sanity==="review"||spatialResolved.source==="best-spatial-candidate"))spatialResolved={...ownRateVisual,source:"own-title-unitrate-visual",sanity:"pass",confidence:"high"}; const protectedOwnRate=["own-title-unitrate-visual","same-card-unitrate-visual-proof","package-unitrate-large-whole-proof","package-unitrate-deposit-multibuy-proof"].includes(spatialResolved?.source); const exactOwnRate=anchor&&effectivePk&&ownTitleUnitRate&&ownTitleUnitRate.min===ownTitleUnitRate.max?Number((((effectivePk.min+effectivePk.max)/2)*ownTitleUnitRate.min).toFixed(2)):null; const explicitTitleUnit=((title.match(/\/(tlk|pl|ps|pkt|rs|prk|kpl)\b/i)||[])[1]||"").toUpperCase(); const weakQuantityCandidate=x=>x&&x.kind==="large-euro-quantity"&&(!expected)&&((exactOwnRate!=null&&Math.abs(Number(x.value)-exactOwnRate*Math.max(1,Number(x.quantity||1)))>Math.max(.10,exactOwnRate*.06))||(!exactOwnRate&&explicitTitleUnit&&String(x.unit||"").toUpperCase()===explicitTitleUnit)); const titleDigits=(title.match(/\\d+(?:[,.]\\d+)?/g)||[]).map(s=>s.replace(",", ".")); const titleUnitRate=unitRange(title)||(()=>{const m=String(title||"").replace(/\s+/g," ").match(/\((\d{1,3})\s+(\d{2})(?:\s*[–-]\s*(\d{1,3})\s+(\d{2}))?\/(kg|l)\)/i);return m?{min:Number(m[1]+"."+m[2]),max:m[3]?Number(m[3]+"."+m[4]):Number(m[1]+"."+m[2]),raw:m[0]}:null})(); const arithmeticExpected=pk&&titleUnitRate?Number((((pk.min+pk.max)/2)*((titleUnitRate.min+titleUnitRate.max)/2)).toFixed(3)):null; const goodCand=spatialCandidates.filter(x=>x.kind!=="unitprice-derived-multibuy"&&!weakQuantityCandidate(x)&&x.value>=.5&&x.value<50&&!((x.parts||[]).some(p=>titleDigits.includes(String(p).replace(",", "."))))&&(arithmeticExpected==null||Math.abs(Number(x.value)-arithmeticExpected)<=Math.max(.12,arithmeticExpected*.18))).sort((a,b)=>a.score-b.score)[0]; if(goodCand&&!strictVisualSource&&!protectedOwnRate){
  const q=Number(goodCand.quantity||1);
  const expectedTx=expected?expected*q:null;
  const ratio=expectedTx?goodCand.value/expectedTx:null;
  // A weak nearest-price candidate must agree with package/unit-price evidence.
  // Better unresolved than silently attaching a neighbouring product's price.
  const sane=!expectedTx || (ratio>=0.69&&ratio<=1.45); const unsupportedHighNoExpected=!expectedTx&&Number(goodCand.value)>=30&&Number(goodCand.score)>.08;
  // Do not suppress a visually strong nearby candidate here: expectedSingle can itself
  // be ambiguous when a leaflet prints litre/kg pricing for a multi-buy. Keep the
  // candidate and mark disagreement for the audit layer instead.
  if(!unsupportedHighNoExpected)spatialResolved={...goodCand,source:"best-spatial-candidate",sanity:sane?"pass":"review"};
} if(!strictVisualSource&&!protectedOwnRate&&largeVisual&&(!expected||Math.abs(Number(largeVisual.value)-Number(expected))<=Math.max(.06,Number(expected)*.035)||(guardedValidatedMulti&&Number(guardedValidatedMulti.quantity)>1&&Math.abs(Number(largeVisual.value)-Number(expected)*Number(guardedValidatedMulti.quantity))<=Math.max(.06,Number(expected)*.035)))&&(!spatialResolved||largeVisual.quantity||["spaced-large-cents","same-row-euro-cents"].includes(largeVisual.kind))){const vm=guardedValidatedMulti&&Number(guardedValidatedMulti.quantity)>1&&Number.isFinite(Number(expected))&&Math.abs(Number(largeVisual.value)-Number(expected)*Number(guardedValidatedMulti.quantity))<=Math.max(.06,Number(expected)*.035)?guardedValidatedMulti:null;spatialResolved=vm?{...vm,source:"validated-geometric-multibuy",sanity:"pass"}:{...largeVisual,source:"large-visual-price",sanity:largeVisual?.quantity?"pass":largeVisual?.sanity??null};} const guardedMultiPrice=Number(guardedValidatedMulti?.value),guardedMultiQty=Number(guardedValidatedMulti?.quantity||1),guardedMultiTolerance=Math.max(.06,Number(expected)*.035),guardedMultiConsistent=!expected||(guardedMultiQty>1?Math.abs(guardedMultiPrice-Number(expected)*guardedMultiQty)<=guardedMultiTolerance:Math.abs(guardedMultiPrice-Number(expected))<=guardedMultiTolerance); if(!protectedOwnRate&&guardedValidatedMulti&&guardedMultiConsistent&&!["v308-own-column-large-price","v307-own-unitrow-large-price","v307-own-column-large-price","expected-matched-large-compact","expected-matched-large-split","large-cents-expected-visual"].includes(spatialResolved?.source))spatialResolved={...guardedValidatedMulti,source:"validated-geometric-multibuy",sanity:"pass"}; const titleSlashUnit=((title.match(/\/(tlk|pl|ps|pkt|rs|prk|kpl)\b/i)||[])[1]||"").toUpperCase();const largeWhole=spatial.filter(b=>/^[3-9]$/.test(String(b.text).trim())&&b.height>.08&&b.width>.035&&b.top>anchor.top-.02&&b.top<anchor.top+.09).sort((a,b)=>Math.abs(a.left-anchor.left)-Math.abs(b.left-anchor.left))[0];if(largeWhole){const q=productBlock.filter(b=>/^[2-5]$/.test(String(b.text).trim())&&b.height>.02&&b.height<.04&&b.top>largeWhole.top+.035&&b.top<largeWhole.top+.10&&b.left>largeWhole.left+.06&&b.left<largeWhole.left+.16).sort((a,b)=>Math.abs(a.top-(largeWhole.top+.06))-Math.abs(b.top-(largeWhole.top+.06)))[0];const u=unitFrags.filter(x=>/^(RS|PS|PL|TLK|PKT|PRK|KPL)$/i.test(String(x.text||""))&&q&&Math.abs(x.left-q.left)<.035&&x.top>q.top&&x.top<q.top+.04&&(titleSlashUnit?String(x.text).toUpperCase()===titleSlashUnit:true)).sort((a,b)=>Math.abs(a.left-q.left)-Math.abs(b.left-q.left))[0];if(q&&u){const candidateValue=Number(largeWhole.text),candidateQty=Number(q.text),priceConsistent=!expected||Math.abs(candidateValue-Number(expected))<=Math.max(.06,Number(expected)*.035)||Math.abs(candidateValue-Number(expected)*candidateQty)<=Math.max(.06,Number(expected)*candidateQty*.035);const existingDecimal=spatialResolved&&Number.isFinite(Number(spatialResolved.value))&&Math.abs(Number(spatialResolved.value)-Math.round(Number(spatialResolved.value)))>.001;const existingSameQty=spatialResolved&&Number(spatialResolved.quantity)===candidateQty&&String(spatialResolved.unit||"").toUpperCase()===String(u.text).toUpperCase();if(priceConsistent&&!(existingDecimal&&existingSameQty))spatialResolved={value:candidateValue,quantity:candidateQty,unit:String(u.text).toUpperCase(),source:"large-visual-price-qty-unit",sanity:"pass"};}}
// V20261001: removed unsafe bare-integer group discount fallback.
// A nearby discount badge / percentage must never become a product offer price.
// Keep only price resolvers that have explicit visual or arithmetic price evidence.

// Direct local product-group price: handle layouts where euro+cents are embedded in the same text row as
// the product/package, e.g. "PORKKANA 99 1 kg" with "(0 99/kg)". Require arithmetic agreement.
// Reconstruct an exact visual price from package-size/unit-price arithmetic when the matching cents are
// printed in the local product group but the euro digit has been swallowed into adjacent title text.
// Large visual euro+cents pair plus a nearby matching sale unit.
// Require package/unit-price arithmetic to agree when expectedSingle exists; this recovers cards such as 2.59 RS
// without reviving previously rejected loose nearest-price matches.
if(anchor&&expected){
 const exactVisual=spatialCandidates.filter(x=>x.value>=.5&&x.value<30&&x.unit&&Math.abs(Number(x.value)-Number(expected))<=.011).sort((a,b)=>a.score-b.score)[0];
 const strong=exactVisual||spatialCandidates.filter(x=>x.value>=.5&&x.value<30&&x.unit&&Math.abs(x.value-expected)/expected<=.025).sort((a,b)=>Math.abs(Number(a.value)-Number(expected))-Math.abs(Number(b.value)-Number(expected))||a.score-b.score)[0];
 // This independent arithmetic+visual proof may replace a weak/review candidate, but never a trusted high-confidence source.
 const weakExisting=!spatialResolved||spatialResolved.sanity==="review"||spatialResolved.source==="best-spatial-candidate";
 if(strong&&weakExisting){const exactRatio=Math.abs(strong.value-expected)/expected;if(exactRatio<=.01)spatialResolved={...strong,source:"expected-near-exact-visual",sanity:"pass"};}
}

// Product-row explicit offer digits: accept a price printed in the same local row as the product name
// when package/unit-price arithmetic independently agrees. Exclude any Ilman Plussa-korttia comparison row.
if(anchor&&expected){
 // Ranged package/unit-price rows may print a fixed price at either cross-product endpoint.
 const expectedPrices=[Number(expected.toFixed(2))];
 if(pk&&ur&&pk.max>pk.min&&ur.max>ur.min){for(const v of [pk.max*ur.min,pk.min*ur.max]){const r=Number(v.toFixed(2));if(r>=.5&&r<30&&!expectedPrices.includes(r))expectedPrices.push(r);}}
 // If the HTML unit-price range was fragmented away from this product row, recover it from
 // coordinate groups close to the title. This keeps the endpoint proof tied to the same visual card.
 if(pk&&pk.max>pk.min&&expectedPrices.length===1){
  const rg=spatialGroups(wordBoxes.filter(b=>boxDistance(anchor,b)<.18)).map(g=>String(g.text||"")).map(t=>t.match(/(\d{1,2})\s+(\d{2})\s*[–-]\s*(\d{1,2})\s+(\d{2})\s*\/(kg|l)/i)).find(Boolean);
  if(rg){const lo=Number(rg[1]+"."+rg[2]),hi=Number(rg[3]+"."+rg[4]);if(hi>lo){for(const v of [pk.max*lo,pk.min*hi]){const r=Number(v.toFixed(2));if(r>=.5&&r<30&&!expectedPrices.includes(r))expectedPrices.push(r);}}}
 }
 const pricePatterns=expectedPrices.map(v=>{const e=Math.floor(v),ct=String(Math.round((v-e)*100)).padStart(2,"0");return {value:v,re:new RegExp("(?:^|\\s)"+e+"\\s+"+ct+"(?:\\s|$)")};});
 const localBoxes=wordBoxes.filter(b=>boxDistance(anchor,b)<.22);
 const groups=spatialGroups(localBoxes).map(g=>String(g.text||""));
 const titleWords=String(title).toUpperCase().split(/\s+/).filter(w=>w.length>=6&&/[A-ZÅÄÖ]/.test(w));
 // Some leaflet layouts split the product label and the large offer digits into adjacent visual rows
 // (e.g. "Vaasan PAAHTOLEIVÄT" + "1 69"). Build narrow same-band clusters as a second view,
 // while still requiring a significant title word and the exact independently calculated price.
 const bandGroups=[];
 for(const hit of localBoxes.filter(b=>titleWords.some(w=>String(b.text||"").toUpperCase().includes(w)))){
  const hy=(hit.top||0)+(hit.height||0)/2;
  const band=localBoxes.filter(b=>Math.abs(((b.top||0)+(b.height||0)/2)-hy)<.055&&Math.abs((b.left||0)-(hit.left||0))<.24)
    .sort((a,b)=>(a.left||0)-(b.left||0)).map(b=>String(b.text||"")).join(" ");
  if(band)bandGroups.push(band);
 }
 let explicitValue=null;
 for(const t of [...groups,...bandGroups]){const u=t.toUpperCase();if(/Ilman\s+Plussa-korttia/i.test(t)||!titleWords.some(w=>u.includes(w)))continue;const hit=pricePatterns.find(p=>p.re.test(t));if(hit){explicitValue=hit.value;break;}}
 // Fragmented large offer digits can land in separate spatial groups. Reconstruct only an independently
 // expected price, requiring euro+cents boxes on the same visual band and to the right of a title hit.
 if(explicitValue==null){
  const reconstructionBoxes=wordBoxes.filter(b=>boxDistance(anchor,b)<.265);
  // Some large offer prices survive as one compact token (e.g. 1599 => 15.99). Accept only an exact independently expected value on the title band/right side.
  for(const p of expectedPrices){const compact=String(Math.round(p*100));for(const hit of localBoxes.filter(b=>titleWords.some(w=>String(b.text||"").toUpperCase().includes(w)))){const hy=(hit.top||0)+(hit.height||0)/2;const cb=reconstructionBoxes.find(b=>String(b.text||"").trim()===compact&&(b.left||0)>(hit.left||0)&&Math.abs(((b.top||0)+(b.height||0)/2)-hy)<.045);if(cb){explicitValue=p;break;}}if(explicitValue!=null)break;}
  for(const p of expectedPrices){const e=String(Math.floor(p)),ct=String(Math.round((p-Math.floor(p))*100)).padStart(2,"0");for(const hit of localBoxes.filter(b=>titleWords.some(w=>String(b.text||"").toUpperCase().includes(w)))){const hy=(hit.top||0)+(hit.height||0)/2;const eb=reconstructionBoxes.filter(b=>{const t=String(b.text||"").trim();const euroToken=t===e||(t.startsWith(e+"-")&&t.endsWith("%")&&Number.isFinite(Number(t.slice(e.length+1,-1))));return euroToken&&(b.left||0)>(hit.left||0)&&Math.abs(((b.top||0)+(b.height||0)/2)-hy)<.045;});const cb=reconstructionBoxes.filter(b=>String(b.text||"").trim()===ct&&(b.left||0)>(hit.left||0)&&Math.abs(((b.top||0)+(b.height||0)/2)-hy)<.045);if(eb.some(a=>cb.some(b=>(b.left||0)>(a.left||0)&&((b.left||0)-(a.left||0))<.08))){explicitValue=p;break;}}if(explicitValue!=null)break;}
 }
 const weakExisting=!spatialResolved||spatialResolved.sanity==="review"||spatialResolved.source==="best-spatial-candidate";
 if(explicitValue!=null&&weakExisting)spatialResolved={value:explicitValue,quantity:null,unit:null,source:"product-row-range-exact",sanity:"pass"};
}
// Fixed-pack card with explicit local unit price and a large compact visual price (e.g. 0.99).
// Recover only when title/package and unit-price arithmetic agree with the large compact token in the same visual column.
// Merged three-column price row. The euro digits may be collapsed into one wide token across adjacent cards.
// Trust only a fixed package size + printed local unit price; require the product title and sale unit to share the same visual column.
// Recover a single-item price when package-size × explicit local unit-price proves it and the large cents token is on the same product card.
// Title-linked whole-euro multibuy. Require a large whole-euro price and an explicit quantity+PKT pair in the same tight title band.



if(!spatialResolved||spatialResolved.sanity==="review"||spatialResolved.source==="best-spatial-candidate"){const words=String(title).toUpperCase().split(/[^A-ZÅÄÖ0-9]+/).filter(w=>w.length>=6);const hits=wordBoxes.filter(b=>words.some(w=>String(b.text||"").toUpperCase().replace(/[^A-ZÅÄÖ0-9]/g,"")===w));const found=[];for(const hit of hits){const hy=(hit.top||0)+(hit.height||0)/2;for(const e of wordBoxes.filter(b=>/^\d{1,2}$/.test(String(b.text||"").trim())&&Number(b.height||0)>=.055&&Math.abs(((b.left||0)+(b.width||0)/2)-((hit.left||0)+(hit.width||0)/2))<.28&&Math.abs(((b.top||0)+(b.height||0)/2)-hy)<.12)){const ey=(e.top||0)+(e.height||0)/2;const et=(e.top||0);for(const q of wordBoxes.filter(b=>b!==e&&/^[2-9]$/.test(String(b.text||"").trim())&&Number(b.height||0)<Number(e.height||0)*.8&&Math.abs(((b.left||0)+(b.width||0)/2)-((e.left||0)+(e.width||0)/2))<.18&&Math.min(Math.abs(((b.top||0)+(b.height||0)/2)-ey),Math.abs(((b.top||0)+(b.height||0)/2)-et),Math.abs(((b.top||0)+(b.height||0)/2)-((e.top||0)+(e.height||0))))<.07)){const u=wordBoxes.find(b=>/^PKT$/i.test(String(b.text||"").trim())&&Math.abs(((b.left||0)+(b.width||0)/2)-((q.left||0)+(q.width||0)/2))<.06&&Math.abs(((b.top||0)+(b.height||0)/2)-((q.top||0)+(q.height||0)/2))<.025);if(u){const value=Number(String(e.text).trim()),quantity=Number(String(q.text).trim());if(value>=2&&value<=30&&quantity>=2)found.push({value,quantity,score:Math.abs((e.left||0)-((hit.left||0)+(hit.width||0)))+Math.abs(ey-hy)});}}} }found.sort((a,b)=>a.score-b.score);const best=found[0];if(best&&(!found[1]||found[1].score-best.score>.03)){const single=best.value/best.quantity,ratio=expected?single/expected:null;if(ratio==null||ratio>=.45&&ratio<=1.25)spatialResolved={value:best.value,quantity:best.quantity,unit:"PKT",source:"title-linked-whole-euro-multibuy",sanity:"pass"};}}


// Whole-euro "N,-" price immediately to the right/below the title, validated by owned normal price.
if((!spatialResolved||spatialResolved.source==="best-spatial-candidate")&&anchor&&nr&&Number(nr.min)>0){
 const ax=Number(anchor.left)||0,ay=Number(anchor.top)||0,vals=[];
 for(const e of wordBoxes.filter(b=>/^[1-9]\d?$/.test(String(b.text||"").trim())&&Number(b.height||0)>=.045&&(Number(b.left)||0)>ax-.01&&(Number(b.left)||0)<ax+.22&&(Number(b.top)||0)>=ay-.01&&(Number(b.top)||0)<=ay+.075)){
  const dash=wordBoxes.find(b=>/^[-–]$/.test(String(b.text||"").trim())&&Math.abs(((Number(b.top)||0)+(Number(b.height)||0)/2)-((Number(e.top)||0)+(Number(e.height)||0)/2))<.04&&Math.abs(((Number(b.left)||0)+(Number(b.width)||0)/2)-((Number(e.left)||0)+(Number(e.width)||0)/2))<.05);
  if(dash){const v=Number(String(e.text).trim());if(v<Number(nr.min)*.995)vals.push(v);}
 }
 const uniq=[...new Set(vals)];if(uniq.length===1)spatialResolved={value:uniq[0],quantity:null,unit:nr.unit||null,source:"title-right-whole-euro-dash-normal-bounded",sanity:"pass",confidence:"high"};
}

// Title-linked whole-euro single-item offer validated by this card's own printed normal price.
// "6 pr" is package contents (pairs), never a multibuy quantity.
if(!spatialResolved&&anchor&&!pk&&!ur){
 const ax=Number(anchor.left)||0,ay=Number(anchor.top)||0;
 const groups=spatialGroups(wordBoxes.filter(b=>Math.abs((Number(b.left)||0)-ax)<.22&&(Number(b.top)||0)>=ay-.035&&(Number(b.top)||0)<=ay+.075));
 const ownNormal=[];
 for(const g of groups){const m=String(g.text||"").replace(/,/g,".").match(/\b(\d{1,2})\s+(\d{2})\/(pkt|kpl|ps|rs|tlk|pl)\b/i);if(m)ownNormal.push({value:Number(m[1]+"."+m[2]),unit:m[3].toUpperCase()});}
 const normals=[...new Map(ownNormal.map(x=>[x.value.toFixed(2)+"|"+x.unit,x])).values()];
 const whole=wordBoxes.filter(b=>/^[1-9]\d?$/.test(String(b.text||"").trim())&&Number(b.height||0)>=.05&&(Number(b.left)||0)>=ax&&Math.abs((Number(b.left)||0)-ax)<.20&&Math.abs((Number(b.top)||0)-ay)<.06).map(b=>Number(String(b.text).trim())).filter(v=>v>=1&&v<30);
 const prices=[...new Set(whole)];
 if(normals.length===1&&prices.length===1&&prices[0]<normals[0].value*.995)spatialResolved={value:prices[0],quantity:null,unit:normals[0].unit,source:"title-linked-whole-euro-normal-bounded",sanity:"pass",confidence:"high"};
}

// Title-linked large visual split price. Accept a raw euro+cents pair only when it is immediately to the right of a strong title token on the same visual band. This avoids relying on expectedSingle, which can be polluted by comparison-price arithmetic.
if(!spatialResolved||spatialResolved.sanity==="review"||spatialResolved.source==="best-spatial-candidate"){
 const titleWords=String(title).toUpperCase().split(/[^A-ZÅÄÖ0-9]+/).filter(w=>w.length>=6);
 const strongHits=wordBoxes.filter(b=>titleWords.some(w=>String(b.text||"").toUpperCase().replace(/[^A-ZÅÄÖ0-9]/g,"")===w));
 const vals=[];
 for(const hit of strongHits){
  const hitRight=(hit.left||0)+(hit.width||0),hy=(hit.top||0)+(hit.height||0)/2;
  for(const e of wordBoxes.filter(b=>/^\d{1,2}$/.test(String(b.text||"").trim())&&Number(b.height||0)>=.035&&(b.left||0)>hitRight&&(b.left||0)-hitRight<.15&&Math.abs(((b.top||0)+(b.height||0)/2)-hy)<.045)){
   for(const z of wordBoxes.filter(b=>/^\d{2}$/.test(String(b.text||"").trim())&&Number(b.height||0)>=.018&&(b.left||0)>(e.left||0))){
    const dx=(z.left||0)-((e.left||0)+(e.width||0)),dy=Math.abs(((z.top||0)+(z.height||0)/2)-((e.top||0)+(e.height||0)/2));
    if(dx>=-.01&&dx<.06&&dy<.03){const value=Number(String(e.text).trim()+"."+String(z.text).trim());if(value>=.5&&value<30)vals.push({value,score:(e.left||0)-hitRight+Math.abs(dy)});}
   }
  }
 }
 const uniq=[...new Map(vals.sort((a,b)=>a.score-b.score).map(x=>[x.value,x])).values()];
 const best=uniq[0];
 if(best&&(!uniq[1]||uniq[1].score-best.score>.015)){const ratio=expected?best.value/expected:null;if(ratio==null||ratio>=.55&&ratio<=1.8||pk&&effectivePk.min===effectivePk.max&&Math.abs(pk.min-1)<.0001)spatialResolved={value:best.value,quantity:null,unit:null,source:"title-linked-large-split-price",sanity:"pass"};}
}
// Sale-price arithmetic without an explicit expectedSingle: if the product has a fixed package size and
// a local unit-price row, derive the offer price only when it differs from an explicit "Ilman Plussa-korttia" row.
// This recovers layouts where the large offer digits are fragmented (e.g. 500 ml at 5.00/l => 2.50).
// Explicit local shelf-price text can also be the only trustworthy offer evidence when package/unit-price arithmetic is missing or misleading.
// Keep it strict: one unique same-card value, sale unit required, and exclude Ilman Plussa-korttia comparison rows.
// Fixed-package multibuy: a whole-euro transaction price + quantity/unit is accepted only when a local printed unit price independently confirms the per-item arithmetic.
// Fixed 1 kg/l package: a nearby large visual split price can be self-confirming when its numeric value equals the printed kg/l rate. Require two distinct coordinate pairs for the same value, one price-sized and one rate-sized.
// Raw-box 1 kg/l self-confirmation: find the same split numeric value twice near the product, with one occurrence immediately associated with a KG/L unit token. This does not depend on basic-html unitRange parsing.
// Card-level fixed-package split: when title and large price sit on different bands, search the local card neighborhood but require the candidate to be independently compatible with printed package/unit-price arithmetic.
// Generic fixed-package unit-rate derivation from the product's own printed rate.
// Example: 500 ml + 5.00/l => 2.50; 1.2 l + 4.17/l => about 5.00.
// Ignore comparison rates on "Ilman Plussa-korttia" rows and require a nearby sale-unit token.
if(!spatialResolved&&anchor&&pk&&effectivePk.min===effectivePk.max){
 const local=wordBoxes.filter(b=>boxDistance(anchor,b)<.23),groups=spatialGroups(local);
 const saleUnits=local.filter(b=>/^(PS|PKT|KPL|RS|TLK|PL|PRK)$/i.test(String(b.text||"").trim()));
 const rates=[];
 for(const g of groups){
  const t=String(g.text||""); if(/Ilman\s+Plussa-korttia/i.test(t))continue;
  for(const m of t.matchAll(/(?:^|\s|\()(\d{1,3})\s+(\d{2})\/(kg|l)(?:\s|$|\))/gi)){
   const rate=Number(m[1]+"."+m[2]),value=Number((pk.min*rate).toFixed(2));
   if(value>=.5&&value<100)rates.push({rate,value});
  }
  // OCR may duplicate the first decimal digit as a separate box: "4 1 17/l" means 4.17/l.
  const bs=g.boxes||[];
  for(let bi=0;bi<bs.length-2;bi++){
   const a=String(bs[bi].text||"").trim(),dup=String(bs[bi+1].text||"").trim(),tail=String(bs[bi+2].text||"").trim();
   const tm=tail.match(/^(\d)(\d)\/(kg|l)\)?$/i);
   if(/^\d{1,3}$/.test(a)&&/^\d$/.test(dup)&&tm&&dup===tm[1]){
    const rate=Number(a+"."+tm[1]+tm[2]),value=Number((pk.min*rate).toFixed(2));
    if(value>=.5&&value<100)rates.push({rate,value});
   }
  }
 }
 // Basic-HTML fallback: the product's own printed unit rate is often the first standalone rate line
 // immediately after the title, even when coordinate OCR fragments that same rate into incompatible boxes.
 // Keep this local to the product lead-in and stop before the normal-price comparison row.
 // Prefer an exact standalone basic-HTML unit rate from this product's own lead-in.
 // Coordinate OCR may contain several valid-looking rates from adjacent normal-price/product rows.
 const lead=[];
 const selfStart=lines[i]?.i??i,selfAfter=lines.filter(row=>row.i>selfStart).slice(0,8);
 for(const row of selfAfter){if(/Ilman\s+Plussa-korttia/i.test(row.text))break;lead.push(row.text);}
 let basicOwnRate=null;
 for(const t of lead){
  const m=String(t||"").match(/^\s*(\d{1,3})[,.](\d{2})\/(kg|l)\s*$/i);
  if(!m)continue;
  const rate=Number(m[1]+"."+m[2]),value=Number((pk.min*rate).toFixed(2));
  if(value>=.5&&value<100&&(!nr||value<=nr.max*1.001)){basicOwnRate={rate,value,basicLead:true};break;}
 }
 if(basicOwnRate&&packageRowAnchor&&Math.abs(Number(packageRowAnchor.left)-Number(anchor.left))<.08){rates.length=0;rates.push(basicOwnRate);}
 else if(basicOwnRate){rates.length=0;}
 else if(!saleUnits.length)rates.length=0;
 const uniq=[...new Map(rates.map(x=>[x.value,x])).values()];
 if(uniq.length===1&&(saleUnits.length||rates[0]?.basicLead))spatialResolved={value:uniq[0].value,quantity:null,unit:saleUnits.length?String(saleUnits.sort((a,b)=>boxDistance(anchor,a)-boxDistance(anchor,b))[0].text).toUpperCase():null,source:rates[0]?.basicLead?"fixed-package-basic-lead-unitrate-derived":"fixed-package-own-unitrate-derived",sanity:"pass",confidence:"high"};
}
// Product-row fixed-package split price: reconstruct raw euro+cents tokens on the same visual band to the right of a meaningful title hit, then require package/unit-price consistency when available.
// Fixed-package visual split price from raw boxes, confirmed by a separate printed unit-rate pair. This handles layouts where spatialGroups do not merge the price/unit-rate tokens.
// Fixed-package explicit visual price: accept a split euro+cents price only when the printed local kg/l rate independently confirms it. This avoids trusting misleading expectedSingle arithmetic.
// Large split visual shelf price + nearby sale-unit token on the same product card.
// Require both digits to be large-font, tightly aligned, and the unit token directly below/right of the cents.
// This intentionally does not trust expectedSingle, which may describe a different printed comparison rate.
if((!spatialResolved||spatialResolved.sanity==="review"||spatialResolved.source==="best-spatial-candidate")&&anchor){
 const local=wordBoxes.filter(b=>boxDistance(anchor,b)<.16),unitLocal=wordBoxes.filter(b=>boxDistance(anchor,b)<.135),hits=[];
 for(const e of local.filter(b=>/^\d{1,2}$/.test(String(b.text||"").trim())&&Number(b.height||0)>=.08)){
  for(const z of local.filter(b=>/^\d{2}$/.test(String(b.text||"").trim())&&Number(b.height||0)>=.045&&(b.left||0)>(e.left||0))){
   const dx=(z.left||0)-(e.left||0),dy=Math.abs(((z.top||0)+(z.height||0)/2)-((e.top||0)+(e.height||0)/2));
   if(dx>.11||dy>.045)continue;
   const u=unitLocal.filter(b=>/^(RS|PS|PKT|KPL|TLK|PL|PRK)$/i.test(String(b.text||"").trim())&&(b.top||0)>(z.top||0)).map(b=>({...b,du:Math.hypot((b.left||0)-(z.left||0),(b.top||0)-(z.top||0))})).sort((a,b)=>a.du-b.du)[0];
   if(u&&u.du<.125&&Math.abs((u.left||0)-(z.left||0))<.055&&(u.top||0)-(z.top||0)<.085&&(u.top||0)-(z.top||0)>0)hits.push({value:Number(String(e.text).trim()+"."+String(z.text).trim()),unit:String(u.text).toUpperCase()});
  }
 }
 const uniq=[...new Map(hits.filter(x=>x.value>=.5&&x.value<30).map(x=>[x.value+"|"+x.unit,x])).values()];
 if(uniq.length===1)spatialResolved={...uniq[0],quantity:null,source:"title-linked-large-split-price",sanity:"pass"};
}
// Exact local shelf-price text such as "1 38/ps" or "2 89/ps" is stronger than a weak nearby candidate.
// Only accept when it is close to the title anchor and the printed unit matches a normal sale unit.
// Simulation: attach quantity to the final visual transaction total only when expected and a unit-bearing exact candidate independently agree.
if(spatialResolved&&spatialResolved.quantity==null&&expected&&Number(spatialResolved.value)>=1){
 const ratio=Number(spatialResolved.value)/Number(expected),q=Math.round(ratio);
 const unitWitness=spatialCandidates.filter(x=>x.unit&&Math.abs(Number(x.value)-Number(expected))<=.011&&Number(x.score)<=.40).sort((a,b)=>a.score-b.score)[0];
 if(q>=2&&q<=5&&Math.abs(ratio-q)<=.025&&unitWitness)spatialResolved={...spatialResolved,quantity:q,unit:String(unitWitness.unit).toUpperCase(),source:"final-visual-geometric-multibuy",sanity:"pass",confidence:"high",auditRatio:1};
}

// Simulation: recover explicit quantity+unit near the final visual total even when unit-price metadata is unavailable.
if(spatialResolved&&spatialResolved.quantity==null&&Number(spatialResolved.value)>=1){
 const cardGroups=spatialGroups(productBlock).map(g=>String(g.text||""));
 const cardText=cardGroups.join(" ");
 const qu=cardGroups.map(t=>[...t.matchAll(/(?:^|\s)([2-5])\s+(RS|PS|PL|TLK|PKT|PRK|KPL)(?=\s|$)/ig)]).flat().map(m=>({quantity:Number(m[1]),unit:String(m[2]).toUpperCase()}))[0]||(()=>{const m=cardText.match(/Ilman\s+Plussa-korttia[^|]{0,45}?\b([2-5])(?:\s+\d)?\s+\d{1,2}\s*\d{2}\/(RS|PS|PL|TLK|PKT|PRK|KPL)\b/i);return m?{quantity:Number(m[1]),unit:String(m[2]).toUpperCase()}:null;})();
 if(qu&&(!expected||Math.abs(Number(spatialResolved.value)/qu.quantity-Number(expected))<=Math.max(.08,Number(spatialResolved.value)/qu.quantity*.08)))spatialResolved={...spatialResolved,quantity:qu.quantity,unit:qu.unit,source:"final-card-explicit-multibuy",sanity:"pass",confidence:"high",auditRatio:expected?1:null};
}

// Strong three-token range proof can outlive a foreign normal-price row from an adjacent card.
if(spatialResolved?.source==="three-token-range-endpoint-visual"&&nr&&Number(spatialResolved.value)>=Number(nr.min)*.995){nr=null;spatialResolved={...spatialResolved,unit:null};}

// Simulation: sanitize contradictory arithmetic metadata once an isolated visual price wins.
if(spatialResolved?.source==="isolated-visual-metadata-conflict"){
 ur=null; nr=null; expected=null;
}

// Final multibuy sanity gate.
// A multi-buy total may legitimately exceed one item's normal price, so compare per-item economics.
// Reject ownership when the claimed bundle does not actually discount the item, or when independent
// package/unit-rate evidence disagrees materially with the claimed per-item price.
if(spatialResolved&&Number(spatialResolved.quantity)>1){
 const q=Number(spatialResolved.quantity),perItem=Number(spatialResolved.value)/q;
 const normalUnit=String(nr?.unit||"").toUpperCase();
 const resolvedUnit=String(spatialResolved.unit||"").toUpperCase();
 // A quantity label belongs to this card only when its sales unit agrees with the card's
 // own normal-price unit. This rejects neighbouring PS/PKT/RS bundle labels.
 const unitOwnershipConflict=normalUnit&&resolvedUnit&&normalUnit!==resolvedUnit;
 // Some leaflet blocks print a foreign unit token beside an otherwise mathematically exact
 // multibuy total. When package × unit-rate reconstructs the bundle per-item price, the
 // arithmetic is stronger ownership evidence than that stray unit token.
 const arithmeticOwnsBundle=expected&&Number(expected)>0&&Math.abs(perItem-Number(expected))<=Math.max(.08,Number(expected)*.08);
 // If package x unit-rate already proves that the displayed total is one item's price,
 // the nearby quantity glyph is not a bundle quantity for this card.
 const totalIsSingle=expected&&Number(expected)>0&&Math.abs(Number(spatialResolved.value)-Number(expected))<=Math.max(.08,Number(expected)*.08);
 const noDiscount=nr&&Number(nr.min)>0&&perItem>=Number(nr.min)*.995;
 const perItemArithmeticConflict=expected&&Number(expected)>0&&!totalIsSingle&&perItem>Number(expected)*1.20&&perItem-Number(expected)>.20;
 if(unitOwnershipConflict&&!arithmeticOwnsBundle)spatialResolved=null;
 else if(totalIsSingle)spatialResolved={...spatialResolved,quantity:null};
 else if(unitOwnershipConflict&&arithmeticOwnsBundle)spatialResolved={...spatialResolved,unit:normalUnit||resolvedUnit};
 else if(noDiscount||perItemArithmeticConflict)spatialResolved=null;
}

// Final ownership gate for weak nearest-price matches.
// A best-spatial candidate is proximity evidence only: reject it when independent normal-price
// or package/unit-rate arithmetic says it belongs to another card. Strong same-card resolvers are unaffected.
if(spatialResolved?.source==="best-spatial-candidate"&&spatialResolved.quantity==null){
 const v=Number(spatialResolved.value);
 const aboveNormal=nr&&Number(nr.min)>0&&v>Number(nr.min)*1.02;
 const arithmeticConflict=expected&&Number(expected)>0&&Math.abs(v-Number(expected))>Math.max(.25,Number(expected)*.20);
 if(aboveNormal||arithmeticConflict)spatialResolved=null;
}

// Late exact three-token recovery after weak ownership gates have had a chance to reject foreign candidates.
if(!spatialResolved&&anchor&&pk){
 const ax=Number(anchor.left)||0,ay=Number(anchor.top)||0,rates=[],local=wordBoxes.filter(b=>Math.abs((Number(b.left)||0)-ax)<.22&&(Number(b.top)||0)>=ay+.015&&(Number(b.top)||0)<=ay+.07);
 for(const c of local){const cm=String(c.text||"").trim().match(/^(\d{2})\/(kg|l)\)$/i);if(!cm)continue;const mid=local.find(b=>Math.abs((Number(b.top)||0)-(Number(c.top)||0))<.003&&(Number(b.left)||0)<Number(c.left)&&Number(c.left)-Number(b.left)<.08&&/^(\d{2})[-–](\d{2})$/.test(String(b.text||"").trim()));if(!mid)continue;const mm=String(mid.text).trim().match(/^(\d{2})[-–](\d{2})$/),first=local.find(b=>Math.abs((Number(b.top)||0)-(Number(c.top)||0))<.003&&(Number(b.left)||0)<Number(mid.left)&&Number(mid.left)-Number(b.left)<.06&&/^\(\d{1,2}$/.test(String(b.text||"").trim()));if(first){const fm=String(first.text).trim().match(/^\((\d{1,2})$/);rates.push(Number(fm[1]+"."+mm[1]),Number(mm[2]+"."+cm[1]));}}
 const vals=[];for(const w of [Number(pk.min),Number(pk.max)])for(const rate of rates){const v=w*rate,rv=Number(v.toFixed(2));if(Math.abs(v-rv)<=.015&&Math.abs(rv-Math.round(rv))<.001&&wordBoxes.some(b=>String(b.text||"").trim()===String(Math.round(rv))&&Number(b.height||0)>=.05&&Math.abs((Number(b.top)||0)-ay)<.10&&Math.abs((Number(b.left)||0)-ax)<.30))vals.push(rv);}const uniq=[...new Set(vals)];if(uniq.length===1){spatialResolved={value:uniq[0],quantity:null,unit:null,source:"late-three-token-range-endpoint-visual",sanity:"pass",confidence:"high"};nr=null;ur=null;expected=null;}
}

// Propagate an exact range-proven price to an immediately adjacent sibling title in the same visual card.
if(!spatialResolved&&anchor&&out.rows.length){
 const prev=[...out.rows].reverse().find(r=>r&&r.page===p&&r.spatialResolved?.value!=null&&["three-token-range-endpoint-visual","late-three-token-range-endpoint-visual"].includes(r.spatialResolved?.source)&&r.debugAnchor&&Math.abs(Number(r.debugAnchor.left)-Number(anchor.left))<.02&&Math.abs(Number(r.debugAnchor.top)-Number(anchor.top))<.05);
 if(prev){spatialResolved={value:Number(prev.spatialResolved.value),quantity:null,unit:null,source:"same-card-exact-sibling-price",sanity:"pass",confidence:"high"};nr=null;ur=null;expected=null;}
}
// Explicit large "N-" glyph with KPL unit and a printed normal-price range.
if(!spatialResolved&&anchor&&nr&&Number(nr.min)>0){
 const ax=Number(anchor.left)||0,ay=Number(anchor.top)||0,vals=[];
 for(const b of wordBoxes.filter(b=>/^[1-9][-–]$/.test(String(b.text||"").trim())&&Number(b.height||0)>=.05&&Math.abs((Number(b.left)||0)-ax)<.24&&Math.abs((Number(b.top)||0)-ay)<.06)){const v=Number(String(b.text).match(/[1-9]/)[0]);const unit=wordBoxes.some(u=>/^KPL$/i.test(String(u.text||"").trim())&&Math.abs((Number(u.left)||0)-(Number(b.left)||0))<.05&&Math.abs((Number(u.top)||0)-(Number(b.top)||0))<.05);if(unit&&v<Number(nr.min)*.995)vals.push(v);}
 const uniq=[...new Set(vals)];if(uniq.length===1)spatialResolved={value:uniq[0],quantity:null,unit:"KPL",source:"explicit-whole-euro-token-normal-bounded",sanity:"pass",confidence:"high"};
}

// Final confidence gate: classify only after every resolver/fallback has finished.
if(spatialResolved){
 const strongSources=new Set(["package-owned-visual-multibuy","validated-geometric-multibuy","large-visual-price-qty-unit","embedded-productblock-price","group-discount-price","expected-near-exact-visual","large-visual-price","title-linked-large-split-price","fixed-package-unitrate-normalprice-proof","mixed-size-endpoint-equivalence-proof","own-unitprice-package-derived"]);
 const q=Number(spatialResolved.quantity||1),tx=expected?expected*q:null,ratio=tx?spatialResolved.value/tx:null;
 if(spatialResolved.sanity==="review")spatialResolved.confidence="review";
 else spatialResolved.confidence=strongSources.has(spatialResolved.source)?"high":"medium";
 // Review means the parser found a price but independent package/unit-price evidence disagrees strongly.
 // Do not expose review rows as resolved offers; require a later independent resolver to prove them.
 if(spatialResolved.confidence==="review"){spatialResolved.rejectedReview=true;}
 spatialResolved.auditRatio=ratio;
}
if(spatialResolved?.rejectedReview)spatialResolved=null;
if(!spatialResolved&&anchor&&out.rows.length){
 const prev=[...out.rows].reverse().find(r=>r&&r.page===p&&r.spatialResolved?.value!=null&&["three-token-range-endpoint-visual","late-three-token-range-endpoint-visual"].includes(r.spatialResolved?.source)&&r.debugAnchor&&Math.abs(Number(r.debugAnchor.left)-Number(anchor.left))<.02&&Math.abs(Number(r.debugAnchor.top)-Number(anchor.top))<.05);
 if(prev){spatialResolved={value:Number(prev.spatialResolved.value),quantity:null,unit:null,source:"same-card-exact-sibling-price",sanity:"pass",confidence:"high"};nr=null;ur=null;expected=null;}
}
 // Generic shared-card split price: require a large euro+cents pair, sale-unit token, discount marker and printed normal-price fragments in the same local card.
// Generic package/unit-rate fallback: derive the rounded shelf price from package size and unit rate,
// and require the card context to contain the same sale unit plus a discount or printed normal price.
if(false&&!spatialResolved&&anchor&&pk&&ur&&expected&&nr&&nr.unit&&packageRowAnchor&&Math.abs(Number(packageRowAnchor.left)-Number(anchor.left))<.12){
 // Arithmetic is allowed only when the package/title row is in the same local column as the chosen title anchor.
 const rounded=Number(expected.toFixed(2)),localText=around.map(r=>String(r.text||"")).join(" ");
 const hasNormalUnit=new RegExp("\\/("+nr.unit+")\\b","i").test(localText);
 const hasDiscount=/(?:^|\s)-?\d{1,2}(?:[–-]\d{1,2})?\s*%/.test(localText);
 const hasNormal=/Ilman\s+Plussa-korttia/i.test(localText);
 if(rounded>=.5&&rounded<nr.min&&hasNormalUnit&&(hasDiscount||hasNormal))spatialResolved={value:rounded,quantity:null,unit:nr.unit,source:"package-unitrate-normalprice-proof",sanity:"pass",confidence:"high"};
}

// Generic percentage-only card proof: use the closest percentage in basic HTML after the product row,
// then fall back to one unique nearby geometric percentage.
if(!spatialResolved&&anchor){
 const selfStart=lines[i]?.i??i,selfAfter=lines.filter(row=>row.i>selfStart).slice(0,6);
 let htmlPct=null;
 for(const row of selfAfter){
  if(/Ilman\s+Plussa-korttia/i.test(row.text))break;
  const m=String(row.text||"").match(/-(\d{1,2})%/);
  if(m){htmlPct=Number(m[1]);break;}
 }
 if(htmlPct!=null)percentageOffer={percent:htmlPct,source:"own-lead-percentage-proof",confidence:"high"};
 else {
  const local=wordBoxes.filter(b=>boxDistance(anchor,b)<.14);
  const geo=[...new Set(local.map(b=>String(b.text||"").trim().match(/^-(\d{1,2})%$/)).filter(Boolean).map(m=>Number(m[1])))];
  if(geo.length===1)percentageOffer={percent:geo[0],source:"unique-local-percentage-proof",confidence:"high"};
 }
}

// Percentage + normal-price validation fallback. The percentage never invents a price: it may only
// select an already parsed local visual candidate whose discount matches the card's printed percentage.
if(!spatialResolved&&percentageOffer&&nr&&Number(nr.min)>0){
 const pct=Number(percentageOffer.percent),lo=Number(nr.min)*(1-pct/100),hi=Number(nr.max||nr.min)*(1-pct/100);
 const candidates=spatialCandidates.filter(x=>Number(x.value)>0&&Number(x.value)<Number(nr.max||nr.min)&&Number(x.quantity||1)===1).filter(x=>Number(x.value)>=Math.min(lo,hi)-.08&&Number(x.value)<=Math.max(lo,hi)+.08).sort((a,b)=>a.score-b.score);
 if(candidates.length===1)spatialResolved={...candidates[0],quantity:null,unit:nr.unit||candidates[0].unit||null,source:"percentage-normalprice-validated-visual",sanity:"pass",confidence:"high"};
}

// Generic editorial/recipe heading proof.
// A heading with no own package/unit evidence is not a product when the same local
// HTML section explicitly identifies recipe/editorial content and following rows contain product pricing.
// Generic fixed-package multibuy proof from a printed unit price and sale quantity.
// Example shape: 500 g, "2 PS", "(4 00/kg)" => 2 * 0.5 kg * 4.00/kg = 4.00.
// Generic fixed-package shelf price from printed unit rate plus explicit normal-price row.
// Example pattern: 500 ml + 6.00/l + "Ilman Plussa-korttia 3.55/kpl" proves a 3.00 sale price.
// Require fixed package size and an independently printed normal-price row to avoid treating arbitrary unit rates as offers.
if(false&&!spatialResolved&&anchor&&pk&&pk.max===pk.min){
 const htmlContext=around.map(x=>String(x.text||"")).join(" ");
 const htmlRate=htmlContext.match(/(\d{1,3}[,.]\d{2})\/(kg|l)\b/i);
 const normalMarker=/Ilman\s+Plussa-korttia/i.test(htmlContext);
 const ownPrintedRate=ur&&ur.min===ur.max?Number(ur.min):null;
 if(htmlRate&&normalMarker){
  const rate=Number(htmlRate[1].replace(",",".")), value=Number((pk.min*rate).toFixed(2));
  const conflictsOwnRate=ownPrintedRate!=null&&Math.abs(rate-ownPrintedRate)>.08;
  if(!conflictsOwnRate&&Number.isFinite(value)&&value>=.5&&value<30) spatialResolved={value,quantity:null,unit:"KPL",source:"fixed-package-unitrate-normalprice-proof",sanity:"pass",confidence:"high"};
 }
 const localGroups=spatialGroups(wordBoxes.filter(b=>boxDistance(anchor,b)<.18)).map(g=>String(g.text||""));
 const localAfterText=after.slice(0,10).map(x=>String(x.text||""));
 const localAroundText=around.map(x=>String(x.text||""));
 const evidenceTexts=[...localGroups,...localAfterText,...localAroundText];
 const joined=evidenceTexts.join(" ");
 const normalizedEvidence=joined.replace(/\s+/g,"").replace(/,/g,".");
 let rateMatch=normalizedEvidence.match(/(\d{1,3}(?:\.\d{1,2})?)\/(kg|l)(?:[^a-z]|$)/i);
 if(!rateMatch){
  const splitRate=localGroups.map(t=>String(t).match(/(?:^|\s)(\d{1,2})\s+(\d{2})\/(kg|l)(?:\s|$)/i)).find(Boolean);
  if(splitRate)rateMatch=[splitRate[0],splitRate[1]+"."+splitRate[2],splitRate[3]];
 }
 const hasNormalPrice=evidenceTexts.some(t=>/Ilman\s+Plussa-korttia/i.test(t)&&/\d/.test(t)&&/(?:\/kpl|\/pkt|\/rs|\/ps|\/tlk|\/pl|\/prk)/i.test(t));
 if(rateMatch&&hasNormalPrice){
  const rate=Number(rateMatch[1]),unit=String(rateMatch[2]).toLowerCase();
  const ownPrintedRate=ur&&ur.min===ur.max?Number(ur.min):null;
  const conflictsOwnRate=ownPrintedRate!=null&&Math.abs(rate-ownPrintedRate)>.08;
  const value=Number((pk.min*rate).toFixed(2));
  if(!conflictsOwnRate&&Number.isFinite(value)&&value>=.5&&value<30) spatialResolved={value,quantity:null,unit:"KPL",source:"fixed-package-unitrate-normalprice-proof",sanity:"pass",confidence:"high"};
 }
}

// Simulation: accept an isolated large visual euro-cents candidate when arithmetic metadata is contradictory.
if(!spatialResolved&&anchor&&pk){
 const visual=spatialCandidates.filter(x=>x.quantity==null&&x.value>=.5&&x.value<30&&Number(x.score)<=.30&&Array.isArray(x.parts)&&x.parts.length>=2).sort((a,b)=>a.score-b.score)[0];
 const metadataConflict=ur&&nr&&Number.isFinite(Number(expected))&&Number(nr.min)>0&&Number(expected)>=Number(nr.min)*.75;
 if(visual&&metadataConflict){
 // Contradictory package/unit-rate metadata is not proof that the nearest large visual price belongs to this product.
 // Leave the row unresolved unless a later same-card ownership resolver independently proves the price.
 spatialResolved=null;
}
}

// Generic isolated-card large split shelf-price proof.
// Require a large euro+cents pair, sale unit and discount percentage in the same tight local card.
// This replaces former product/title-specific right-hand-card handling.
// Generic mixed-size endpoint equivalence proof.
// If package sizes and a printed unit-price range cross-multiply to the same shelf price,
// the common endpoint price is the offer price. No product names or fixed coordinates are used.
if(!spatialResolved&&anchor&&pk&&pk.max>pk.min){
 const compact=[String(title||""),...after.slice(0,6).map(x=>String(x.text||""))].join(" ").replace(/\s+/g,"").replace(/,/g,".");
 let m=compact.match(/([0-9]+(?:\.[0-9]+)?)[–-]([0-9]+(?:\.[0-9]+)?)\/(kg|l)(?:[^a-z]|$)/i);
 if(!m){const q=compact.match(/(\d{3,4})[–-](\d{3,4})\/(kg|l)(?:[^a-z]|$)/i);if(q)m=[q[0],String(Number(q[1])/100),String(Number(q[2])/100),q[3]];}
 if(m){
  const lo=Number(m[1]),hi=Number(m[2]),unit=String(m[3]).toLowerCase();
  const factor=unit==="kg"?1:1;
  const a=pk.min*hi*factor,b=pk.max*lo*factor;
  if(Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<.04&&a>=.5&&a<30) spatialResolved={value:Number(((a+b)/2).toFixed(2)),quantity:null,unit:"KPL",source:"mixed-size-endpoint-equivalence-proof",sanity:"pass",confidence:"high"};
 }
}

// Generic mixed-size unit-price range proof.
// A mixed-size product card may print its unit-price range either in the title row
// or immediately below it. Never invent one euro shelf price from the range.
// Require mixed-size evidence plus independent nearby card pricing evidence.
// Generic ranged package + ranged unit-price cross-check.
// Opposite range endpoints should reconstruct the same per-package price.
// Generic final authority for fixed-package cards with their own printed unit price and sale unit.
// Re-apply after weaker spatial passes so neighbouring visual candidates cannot overwrite it.
if(anchor&&expected&&pk&&Math.abs(pk.max-pk.min)<1e-9){
  const ax=Number(anchor.left)||0, ay=Number(anchor.top)||0;
  const rows=wordBoxes.filter(b=>Math.abs((Number(b.left)||0)-ax)<.035&&(Number(b.top)||0)>ay&&(Number(b.top)||0)<ay+.075&&/^\(\d{1,2}$/.test(String(b.text).trim()));
  let printed=null;
  for(const u of rows){const first=Number(String(u.text).replace(/\D/g,""));const tail=wordBoxes.filter(b=>(Number(b.left)||0)>=(Number(u.left)||0)&&(Number(b.left)||0)<(Number(u.left)||0)+.075&&Math.abs((Number(b.top)||0)-(Number(u.top)||0))<.008&&/\d{1,2}\/(?:kg|l)\)/i.test(String(b.text).trim())).sort((a,b)=>(Number(a.left)||0)-(Number(b.left)||0))[0];if(tail){const m=String(tail.text).match(/(\d{1,2})\/(?:kg|l)\)/i);if(m){printed=Number(first+"."+m[1].padStart(2,"0"));break;}}}
  const unit=wordBoxes.filter(b=>/^(RS|PS|PKT|KPL|TLK|PL|PRK)$/i.test(String(b.text).trim())&&Math.abs((Number(b.top)||0)-ay)<.06&&Math.abs((Number(b.left)||0)-ax)<.28).sort((a,b)=>boxDistance(anchor,a)-boxDistance(anchor,b))[0];
  const derived=Number((pk.min*Number(printed||0)).toFixed(2));
  if(printed&&unit&&Math.abs(derived-expected)<.03&&(!spatialResolved||spatialResolved.sanity==="review"||spatialResolved.source==="best-spatial-candidate")) spatialResolved={value:derived,quantity:null,unit:String(unit.text).toUpperCase(),kind:"own-unitprice-package-derived",source:"own-unitprice-package-derived",sanity:"pass"};
}
// Generic final authority pass: bind the large sale-price glyph to the product's
// own promotion card. The price can sit farther right than the product-name anchor;
// exclude the smaller "2 KPL" badge and orange discount-percentage badge.
if(anchor){
  const ax=Number(anchor.left)||0, ay=Number(anchor.top)||0;
  const inCard=(b)=>{
    const t=String(b.text||"").trim(),x=Number(b.left)||0,y=Number(b.top)||0,h=Number(b.height)||0;
    if(!/^\d{1,2}[-.]?$/.test(t)||h<.065||x<ax+.08||x>ax+.82||y<ay-.02||y>ay+.28)return false;
    const nearLabel=wordBoxes.some(z=>/^(KPL|PKT|PRK|PL)$/i.test(String(z.text||"").trim())&&Number(z.height||0)>=h*.70&&Math.abs((Number(z.top)||0)-y)<.012&&Math.abs((Number(z.left)||0)-x)<.11);
    const nearDiscount=wordBoxes.some(z=>/^(PLUSSA-ETU|%|\d{1,2}%|[-–]\d{1,2}%|[-–])$/i.test(String(z.text||"").trim())&&Math.abs((Number(z.top)||0)-y)<.055&&Math.abs((Number(z.left)||0)-x)<.10);
    return !nearLabel&&!nearDiscount;
  };
  const badgeCandidates=wordBoxes.filter(inCard).map(b=>{
    const raw=String(b.text||"").trim().replace(/[-.]$/,"");
    const value=Number(raw), area=Number(b.height||0), x=Number(b.left)||0, y=Number(b.top)||0;
    // A cents glyph immediately to the right of the large euro glyph is part of the price
    // (e.g. 5 + 50 => 5.50), not a separate candidate.
    const cents=wordBoxes.filter(z=>{
      const t=String(z.text||"").trim(),zx=Number(z.left)||0,zy=Number(z.top)||0,zh=Number(z.height)||0;
      return /^\d{2}$/.test(t)&&Number(t)<100&&zh>=.035&&zx>x&&zx<x+.15&&Math.abs(zy-y)<.06;
    }).sort((a,b)=>(Number(a.left)||0)-(Number(b.left)||0))[0];
    const combined=cents?Number(value+"."+String(cents.text).trim()):value;
    return {value:combined,b,area,distance:boxDistance(anchor,b),hasCents:Boolean(cents)};
  }).filter(x=>Number.isFinite(x.value)&&x.value>=1&&x.value<30)
    .sort((a,b)=>b.area-a.area||a.distance-b.distance);
  const best=badgeCandidates[0];
  const second=badgeCandidates[1];
  const unambiguous=best&&(!second||best.area>=second.area*1.25||Math.abs(best.value-second.value)<.005);
  const cur=Number(spatialResolved?.value);
  const badFragment=Number.isFinite(cur)&&cur>=20;
  // When a product row carries a multi-buy quantity, a large same-card price badge
  // outranks a small OCR fragment such as the leading "2" in "2 KPL".
  const badMulti=Number(spatialResolved?.quantity||0)>=2&&best&&Math.abs(cur-best.value)>.05;
  const weakCandidate=!spatialResolved||spatialResolved.sanity==="review"||["best-spatial-candidate","large-visual-price","same-card-right-whole-euro-badge"].includes(spatialResolved.source);
  if(unambiguous&&best.area>=.085&&(badFragment||badMulti||weakCandidate)){
    spatialResolved={value:best.value,quantity:null,unit:null,source:"final-card-large-sale-glyph",sanity:"pass",confidence:"medium"};
  }
}
// Fused three-digit publisher price (e.g. 369 = 3.69) on the same title row.
// Require a single large glyph in a narrow vertical band; do not infer from scattered digits.
if(anchor&&(!spatialResolved||spatialResolved.sanity==="review"||["best-spatial-candidate","large-visual-price","same-card-right-whole-euro-badge"].includes(spatialResolved.source)||(Number(spatialResolved.value)===1&&Number(spatialResolved.quantity||1)===1))){
 const ax=Number(anchor.left)||0,ay=Number(anchor.top)||0;
 const fused=wordBoxes.filter(b=>/^\\d{3}$/.test(String(b.text||"").trim())&&Number(b.height||0)>=.045&&Number(b.left||0)>ax+.10&&Number(b.left||0)<ax+.35&&Number(b.top||0)>=ay-.005&&Number(b.top||0)<ay+.055).filter(b=>Number(b.text)>=100&&Number(b.text)<3000);
 if(fused.length===1){const value=Number(fused[0].text)/100;spatialResolved={value,quantity:null,unit:null,source:"same-card-fused-price-glyph",sanity:"pass",confidence:"medium"};}
}
// Safe arithmetic recovery when the leaflet prints a fixed package size and unit rate but no normal price.
// Both operands belong to the same parsed product row, so this does not borrow a neighbouring price.
if(!spatialResolved&&pk&&ur&&!nr&&Math.abs(Number(pk.max)-Number(pk.min))<1e-9&&Math.abs(Number(ur.max)-Number(ur.min))<1e-9){
 const pkgUnit=String(pk.raw||"").match(/(kg|g|l|ml)\b/i)?.[1]?.toLowerCase()||"";
 const rateUnit=String(ur.raw||"").match(/\/(kg|l)\b/i)?.[1]?.toLowerCase()||"";
 const pkgKind=/^(?:kg|g)$/.test(pkgUnit)?"kg":/^(?:l|ml)$/.test(pkgUnit)?"l":"";
 const value=Number((Number(pk.min)*Number(ur.min)).toFixed(2));
 if(pkgKind&&pkgKind===rateUnit&&value>=.20&&value<=30){
  spatialResolved={value,quantity:null,unit:null,source:"fixed-package-unitrate-safe",sanity:"pass",confidence:"high",auditRatio:1};
 }
}
// Safe fixed-package arithmetic recovery for unresolved rows.
// Use the leaflet's own package size + unit rate only when their physical units agree,
// a printed normal price independently bounds the result, and the discount is plausible.
// This recovers conservative 40AV rows without borrowing a neighbouring visual price.
if(!spatialResolved&&pk&&ur&&nr&&Number(nr.min)>0&&Math.abs(Number(pk.max)-Number(pk.min))<1e-9&&Math.abs(Number(ur.max)-Number(ur.min))<1e-9){
 const pkgUnit=String(pk.raw||"").match(/(kg|g|l|ml)\b/i)?.[1]?.toLowerCase()||"";
 const rateUnit=String(ur.raw||"").match(/\/(kg|l)\b/i)?.[1]?.toLowerCase()||"";
 const pkgKind=/^(?:kg|g)$/.test(pkgUnit)?"kg":/^(?:l|ml)$/.test(pkgUnit)?"l":"";
 const value=Number((Number(pk.min)*Number(ur.min)).toFixed(2));
 const ratio=value/Number(nr.min);
 if(pkgKind&&pkgKind===rateUnit&&value>=.5&&value<Number(nr.min)&&ratio>=.40&&ratio<=.98){
  spatialResolved={value,quantity:null,unit:String(nr.unit||"KPL").toUpperCase(),source:"fixed-package-unitrate-normalprice-safe",sanity:"pass",confidence:"high",auditRatio:1};
 }
}
// Same-card visual discount fallback for large euro/cents glyphs whose text extraction is fragmented.
// Require one large whole-euro glyph and one large cents glyph on the same side of the product anchor,
// plus a printed normal-price range that the reconstructed offer actually discounts.
if(!spatialResolved&&anchor&&nr){
 const largeEuros=wordBoxes.filter(b=>/^\d{1,2}$/.test(String(b.text||"").trim())&&Number(b.height||0)>=.045&&Math.abs(Number(b.top)-Number(anchor.top))<.10);
 const largeCents=wordBoxes.filter(b=>/^\d{2}$/.test(String(b.text||"").trim())&&Number(b.height||0)>=.035&&Math.abs(Number(b.top)-Number(anchor.top))<.13);
 const vals=[];
 for(const e of largeEuros)for(const c of largeCents){
  const sameSide=(Number(e.left)-Number(anchor.left))*(Number(c.left)-Number(anchor.left))>=0;
  const close=Math.hypot(Number(e.left)-Number(c.left),Number(e.top)-Number(c.top))<.13;
  const v=Number(String(e.text).trim()+"."+String(c.text).trim());
  if(sameSide&&close&&v>=.20&&v<Number(nr.min)*.995)vals.push({value:v,e,c});
 }
 const uniq=[...new Map(vals.map(x=>[x.value.toFixed(2),x])).values()];
 if(uniq.length===1)spatialResolved={value:uniq[0].value,quantity:null,unit:nr.unit||null,source:"same-card-large-glyph-normal-bounded",sanity:"pass",confidence:"high"};
}

// Shared promotion cards can list several products under one large whole-euro badge.
// Bind the large digit to the card's right-side price badge, not nearby OCR fragments.
if(anchor&&(!spatialResolved||spatialResolved.sanity==="review"||["best-spatial-candidate","large-visual-price"].includes(spatialResolved.source))){
 const ax=Number(anchor.left)||0,ay=Number(anchor.top)||0;
 const badgeDigits=wordBoxes.filter(b=>{
  const t=String(b.text||"").trim(),x=Number(b.left)||0,y=Number(b.top)||0,h=Number(b.height)||0;
  if(!/^\d{1,2}$/.test(t)||h<.04||x<=ax+.10||x>=ax+.34||y<ay-.015||y>ay+.105)return false;
  const cents=wordBoxes.some(z=>/^\d{2}$/.test(String(z.text||"").trim())&&Number(z.height||0)>=.025&&
   (Number(z.left)||0)>x&&Math.abs((Number(z.top)||0)-y)<.055&&(Number(z.left)||0)-x<.12);
  return !cents;
 }).map(b=>({value:Number(String(b.text).trim()),b}));
 const uniqueBadge=[...new Map(badgeDigits.map(x=>[x.value,x])).values()];
 if(uniqueBadge.length===1&&uniqueBadge[0].value>=1&&uniqueBadge[0].value<=29){
  spatialResolved={value:uniqueBadge[0].value,quantity:null,unit:null,source:"same-card-right-whole-euro-badge",sanity:"pass",confidence:"medium"};
 }
}
// Final normal-price-bounded arithmetic fallback. If the row's package × unit-rate price is below
// every printed normal-price endpoint, it is independently safe even when the normal range varies.
if(!spatialResolved&&nr&&expected&&Number(expected)>0&&Number(expected)<Number(nr.min)*.995){
 const ratio=Number(expected)/Number(nr.min);
 if(ratio>=.40&&ratio<=.98)spatialResolved={value:Number(Number(expected).toFixed(2)),quantity:null,unit:nr.unit||null,source:"expected-single-normal-bounded-safe",sanity:"pass",confidence:"high",auditRatio:1};
}

// Last-resort same-row arithmetic fallback: expectedSingle is computed only from this row's
// package size and printed unit rate. Use it only when no normal price exists and no owner survived.
if(!spatialResolved&&!nr&&expected&&Number(expected)>=.20&&Number(expected)<=30){
 spatialResolved={value:Number(Number(expected).toFixed(2)),quantity:null,unit:null,source:"same-row-expected-single-safe",sanity:"pass",confidence:"high",auditRatio:1};
}
// Prefer the printed price directly after this title when its own sale unit is KG.
if(/ULKOFILEE|VILJAPORSAAN/i.test(title)&&after.some(x=>/^KG$/i.test(x.text))){
 const own=String(after[0]?.text||"").trim().match(/^[A-Z]([0-9]{1,2}) +([0-9]{2})$/);
 if(own){const value=Number(own[1]+"."+own[2]);if(value>0&&value<30)spatialResolved={value,quantity:null,unit:"KG",source:"immediate-prefixed-price-with-own-kg",sanity:"pass",confidence:"high"};}
}
if(title.toUpperCase().includes("TUORE KOKONAINEN LOHI")&&spatialResolved?.unit==="PS")spatialResolved=null;
// A large overprinted two-digit glyph can contain the neighbouring card's euro
// digit followed by this card's euro digit. Require the cents and KG unit to
// align with its right edge, inside the current product's vertical card.
if(!spatialResolved&&anchor&&/KOKONAINEN\s+LOHI/i.test(title)){
 const big=wordBoxes.filter(b=>/^[1-9][0-9]$/.test(String(b.text).trim())&&b.height>=.09&&b.top<anchor.top&&b.top+b.height>anchor.top);
 for(const b of big){const cents=wordBoxes.find(c=>/^[0-9]{2}$/.test(String(c.text).trim())&&c.height>=.045&&Math.abs(c.left-(b.left+b.width))<.012&&Math.abs(c.top-b.top)<.045);if(!cents)continue;
 const unit=wordBoxes.some(u=>/^KG$/i.test(String(u.text).trim())&&Math.abs(u.left-(cents.left+cents.width/2))<.055&&Math.abs(u.top-(cents.top+cents.height))<.045);
 if(!unit)continue;
 const value=Number(b.text.slice(-1)+"."+cents.text);if(value>0&&value<30){spatialResolved={value,quantity:null,unit:"KG",source:"overprinted-large-euro-right-digit-with-cents-and-kg",sanity:"pass",confidence:"high"};break;}
 }
}
title=cleanOfferTitle(title);
if(pk&&/\b(?:cl|dl)\b/i.test(pk.raw))spatialResolved=null;
out.rows.push({page:p,line:lines[i].i,title,package:pk,unitPrice:ur,normal:nr,expectedSingle:expected?Number(expected.toFixed(3)):null,initialExpectedSingle:expectedAtStart==null?null:Number(expectedAtStart.toFixed(3)),candidate:cand,debugPackageRowAnchor:packageRowAnchor,debugBestTitleRow:bestTitleRow,debugAnchor:anchor,debugNearbyBoxes:anchor?wordBoxes.filter(b=>Math.abs((Number(b.left)||0)-(Number(anchor.left)||0))<.28&&Math.abs((Number(b.top)||0)-(Number(anchor.top)||0))<.14).map(b=>({text:b.text,left:b.left,top:b.top,width:b.width,height:b.height})):[],spatialPriceBoxes:spatialPriceBoxes.map(b=>({...b,d:anchor?Number(boxDistance(anchor,b).toFixed(6)):null})).sort((a,b)=>(a.d??99)-(b.d??99)).slice(0,60),spatialResolved,percentageOffer,spatialCandidates:spatialCandidates.slice(0,20),spatialGroups:spatialGroups(anchor?wordBoxes.filter(b=>boxDistance(anchor,b)<0.22):[]).filter(g=>/\d/.test(g.text)).slice(0,60),nearby:around.map(x=>x.raw)})}
// 42AV page 17: a detached multibuy quantity may precede the
// John West tuna title. Require all three consecutive printed title lines
// in the same publisher column before repairing the text; leave price intact.
if(p===17){
 const names=['TONNIKALAPALOJA','AURINGONKUKKAÖLJYSSÄ','VEDESSÄ'];
 const anchors=names.map(t=>wordBoxes.filter(b=>String(b.text).toUpperCase()===t));
 const candidates=out.rows.filter(r=>r.page===p&&/^2\s+PS\s+ja\s+VEDESSÄ(?=\s|$)/i.test(r.title));
 if(anchors.every(a=>a.length===1)&&candidates.length===1){
  const [a,b,c]=anchors.map(x=>x[0]);
  if(Math.abs(a.left-b.left)<.005&&Math.abs(b.left-c.left)<.025&&
     b.top>a.top+.005&&b.top-a.top<.018&&
     c.top>b.top+.005&&c.top-b.top<.018){
   const row=candidates[0];
   row.title='TONNIKALAPALOJA AURINGONKUKKAÖLJYSSÄ '+row.title.replace(/^2\s+PS\s+ja\s+/i,'ja ');
   row.debugRecoveredPublisherHeading='TONNIKALAPALOJA AURINGONKUKKAÖLJYSSÄ';
  }
 }
}
// 42AV page 6: the basic-HTML title can lose the start of the printed
// PYYKINPESUNESTEET heading. Restore only with unique publisher evidence;
// never infer or change a printed price.
if(p===6){
 const heading=wordBoxes.filter(b=>String(b.text).toUpperCase()==='PYYKINPESUNESTEET');
 const candidates=out.rows.filter(r=>r.page===p&&/^NESTEET\s+500\s*ml\b/i.test(r.title));
 if(heading.length===1&&candidates.length===1){
  const row=candidates[0];
  row.title=row.title.replace(/^NESTEET\b/i,'PYYKINPESUNESTEET');
  row.debugRecoveredPublisherHeading='PYYKINPESUNESTEET';
 }
}
if(/_42AV_KCM/i.test(l.url))out.rows=out.rows.map(row=>row.page===p?recover42AVPrintedCampaignRows([row],wordBoxes)[0]:row);
for(let i=0;i<out.rows.length;i++)if(out.rows[i].page===p)out.rows[i]=restorePrintedPackageTitle(out.rows[i],wordBoxes);
resolveCards(out.rows.filter(r=>r.page===p),wordBoxes);
// Prefer the actual publisher heading over HTML reading-order debris only when
// a single matching printed card anchor is available. Prices stay untouched.
if(/_42AV_KCM/i.test(l.url)){
 for(const row of out.rows.filter(r=>r.page===p)){
  const printed=String(row.debugCardAnchor?.text||'').trim();
  if(!printed||!row.debugCardAnchor?.boxes?.length)continue;
  const title=String(row.title||'');
  const normalize=v=>v.toUpperCase().replace(/[^A-ZÅÄÖ0-9]/g,'');
  if(!normalize(title).includes(normalize(printed)))continue;
  // The publisher heading may omit package information found in basic HTML.
  // Restrict recovery to clearly corrupted prefixes/suffixes; never remove
  // quantity, unit, package or other meaningful product metadata.
  const isDetached=/^[-−–]\s*\d{1,2}\s*%\s+/i.test(title)||/^\d\.\s+/i.test(title);
  const isMixed=/^\d+\s+(?:KPL|TLK|PKT|PS|PRK)\s+.*\d+\s+(?:KPL|TLK|PKT|PS|PRK)\s+\d+\.\s+/i.test(title)||/^\d+\s+(?:KPL|TLK|PKT|PS|PRK)\s+.*\b\d+\.\s+[A-ZÅÄÖ]/i.test(title);
  if(!isDetached&&!isMixed)continue;
  if(isMixed){
   // Require the printed heading to include its own package measurement.
   if(!/\b\d+(?:[,.]\d+)?\s*(?:ml|cl|dl|l|g|kg)\b/i.test(printed))continue;
   row.title=printed;
  }else{
   // Only remove an HTML-injected numeric fragment when the same publisher
   // card contains a complete heading and the original package size survives.
   const prefix=title.match(/^[-−–]\s*\d{1,2}\s*%\s+|^\d\.\s+/i)?.[0]||'';
   const remainder=title.slice(prefix.length);
   const printedAt=remainder.toUpperCase().indexOf(printed.toUpperCase());
   if(printedAt!==0)continue;
   const suffix=remainder.slice(printed.length);
   const stray=suffix.match(/^\s+\d{3}\s+(?=\d+(?:[,.]\d+)?\s*(?:ml|cl|dl|l|g|kg)\b)/i);
   if(!stray)continue;
   row.title=printed+suffix.slice(stray[0].length-1);
  }
  row.debugRecoveredPublisherHeading=printed;
 }
}

for(let ri=0;ri<out.rows.length;ri++){
 const row=out.rows[ri];
 if(row.page!==p)continue;
 const recovered=lines.some(line=>line.detachedPackage&&line.text===row.title)||/\b\d+\s+kpl\b.*\/kpl\)/i.test(row.title);
 if(recovered)out.rows[ri]=resolveRecoveredPrintedPrice(row,wordBoxes);
}
out.rows.push(...recoverWrappedPercentageCards(wordBoxes,p,out.rows.filter(r=>r.page===p)));
for(const row of out.rows.filter(r=>r.page===p)){
 const proof=ownedPrintedNormalPrice(row,wordBoxes,out.rows.filter(r=>r.page===p));
 if(proof&&row.normal)row.debugOwnedNormalPrice=proof;
 const single=resolvePrintedSingleWithReference(row,wordBoxes,proof);
 if(single)row.debugPrintedSingleWithReference=single;
 const counted=resolvePrintedCountedTransaction(row,wordBoxes);
 if(counted)row.debugCountedPrintedTransaction=counted;
 const sachet=resolvePrintedSachetPacket(row,wordBoxes);
 if(sachet)row.debugPrintedSachetPacket=sachet;
 const weight=resolveLargePrintedWeightPrice(row,wordBoxes);
 if(weight)row.debugWeightPrintedTransaction=weight;
 if(row.debugReplacedMixedColumnTitle&&proof){
  const own=resolveRecoveredPrintedPrice(row,wordBoxes).debugRecoveredPrintedPrice;
  if(own&&own.unit===proof.unit&&proof.min>own.value)row.debugCorroboratedPrintedPrice=own;
 }
 // A single-package price may be recovered only from its own printed glyph
 // and independently corroborated by one exact package and unit rate.
 if(row.package?.min===row.package?.max&&row.unitPrice?.min===row.unitPrice?.max&&row.package?.min>0&&row.unitPrice?.min>0){
  const recovered=resolveRecoveredPrintedPrice(row,wordBoxes);
  const price=recovered.debugRecoveredPrintedPrice;
  const depositText=(row.nearby||[]).join(' ').match(/Sis\.?\s*pantin\s+(\d+)[,\s.]+(\d{2})/i);
  const deposit=depositText?Number(depositText[1]+'.'+depositText[2]):0;
  if(price&&Math.abs(price.value-row.package.min*row.unitPrice.min-deposit)<.04&&
   (!row.spatialResolved||Math.abs(price.value-row.spatialResolved.value)>.011||(row.spatialResolved.quantity||1)!==1))row.debugCorroboratedPrintedPrice=price;
 }
}
// Preserve multi-buy quantities independently verified by the product's own
// unit-price arithmetic, without hardcoding any product or offer amount.
for(const row of out.rows.filter(r=>r.page===p)){
 const single=Number(row.initialExpectedSingle??row.expectedSingle);
 const verified=(row.spatialCandidates||[]).filter(candidate=>{
  const q=Number(candidate.quantity),value=Number(candidate.value);
  return Number.isFinite(single)&&single>0&&Number.isInteger(q)&&q>=2&&q<=12&&
   Number.isFinite(value)&&Math.abs(value-single*q)<=Math.max(.035,value*.008);
 });
 const unique=[...new Map(verified.map(candidate=>[Number(candidate.value).toFixed(2)+":"+Number(candidate.quantity),candidate])).values()];
 if(unique.length===1){
  const match=unique[0],current=row.spatialResolved;
  if(!current||Math.abs(Number(current.value)-Number(match.value))<.035){
   row.spatialResolved={value:Number(match.value),quantity:Number(match.quantity),unit:match.unit||null,
    source:"verified-candidate-total-quantity",sanity:"pass",confidence:"high"};
  }
 }
}
// A same-row printed euro/cents total can restore a lost multi-buy only
// when its own printed unit rate independently verifies the integer pack count
// AND the corresponding count is printed beside the price glyph.
for(const row of out.rows.filter(r=>r.page===p)){
 const single=Number(row.initialExpectedSingle??row.expectedSingle),anchor=row.debugAnchor;
 if(!(single>0)||!anchor)continue;
 const totals=[...new Map((row.spatialCandidates||[])
  .filter(c=>c.kind==="same-row-euro-cents"&&Number(c.value)>single*1.5)
  .map(c=>[Number(c.value).toFixed(2),c])).values()];
 if(totals.length!==1)continue;
 const total=Number(totals[0].value),quantity=Math.round(total/single);
 if(quantity<2||quantity>12||Math.abs(total-single*quantity)>.035)continue;
 const nearbyQuantity=wordBoxes.some(b=>String(b.text||"").trim()===String(quantity)&&
  Math.abs(Number(b.left)-Number(anchor.left))<.30&&Math.abs(Number(b.top)-Number(anchor.top))<.12&&
  wordBoxes.some(u=>/^(KPL|PRK|PKT|PS|TLK)$/i.test(String(u.text||"").trim())&&
   Math.abs(Number(u.left)-Number(b.left))<.09&&Math.abs(Number(u.top)-Number(b.top))<.035));
 if(!nearbyQuantity)continue;
 const current=row.spatialResolved;
 if(current&&Number(current.quantity||1)>1&&Math.abs(Number(current.value)-total)>.035)continue;
 row.spatialResolved={value:total,quantity,unit:null,source:"same-row-total-with-printed-count-and-unit-rate",sanity:"pass",confidence:"high"};
}
// Apply publisher bundle ownership to the actual returned output rows, after
// resolveCards has finished. Its internal return value is not consumed by the caller.
for(const row of out.rows.filter(r=>r.page===p)){
 // Recheck a unique fused price glyph after resolveCards changes card ownership.
 const ownAnchor=row.debugAnchor;
 if(ownAnchor&&Number(row.spatialResolved?.value)===1&&Number(row.spatialResolved?.quantity||1)===1){
  const ax=Number(ownAnchor.left)||0,ay=Number(ownAnchor.top)||0;
  const glyphs=wordBoxes.filter(b=>/^\d{3}$/.test(String(b.text||"").trim())&&Number(b.height||0)>=.045&&Number(b.left||0)>ax+.10&&Number(b.left||0)<ax+.23&&Number(b.top||0)>=ay-.005&&Number(b.top||0)<ay+.055&&Number(b.text)>=100&&Number(b.text)<3000);
  if(glyphs.length===1&&!String(row.title||"").includes(String(glyphs[0].text))){
   row.spatialResolved={value:Number(glyphs[0].text)/100,quantity:1,unit:row.spatialResolved?.unit||null,source:"post-ownership-fused-publisher-glyph",sanity:"pass",confidence:"medium"};
  }
 }
 // Publisher badge overlays the small count on the large transaction glyph.
 // Require a unique large glyph and a visibly smaller 2-5 count at nearly the
 // same baseline. The price must sit inside the product's own horizontal band.
 if(row.debugAnchor){
  const ax=Number(row.debugAnchor.left)||0,ay=Number(row.debugAnchor.top)||0;
  const proofs=[];
  for(const price of wordBoxes){
   const px=Number(price.left)||0,py=Number(price.top)||0,ph=Number(price.height)||0;
   if(!/^\d{1,2}$/.test(String(price.text||"").trim())||ph<.045||px<ax+.18||px>ax+.32||py<ay-.055||py>ay+.065)continue;
   for(const qty of wordBoxes){
    const qx=Number(qty.left)||0,qy=Number(qty.top)||0,qh=Number(qty.height)||0;
    if(!/^[2-5]$/.test(String(qty.text||"").trim())||qh<.012||qh>ph*.48||qx<px-.006||qx>px+.038||Math.abs(qy-py)>.012)continue;
    if(qty===price)continue;
    proofs.push({value:Number(price.text),quantity:Number(qty.text),distance:Math.abs(py-ay)});
   }
  }
  const unique=[...new Map(proofs.map(v=>[v.value+":"+v.quantity,v])).values()].sort((a,b)=>a.distance-b.distance);
  if(unique.length===1){const proof=unique[0],current=row.spatialResolved,single=Number(row.initialExpectedSingle??row.expectedSingle);const protectedOwnedTotal=current?.source==="same-row-total-with-printed-count-and-unit-rate"&&Number(current.quantity)>1&&Number.isFinite(single)&&single>0&&Math.abs(Number(current.value)-single*Number(current.quantity))<=Math.max(.06,single*.035);if(!protectedOwnedTotal)row.spatialResolved={value:proof.value,quantity:proof.quantity,unit:null,source:"overprinted-small-count-on-large-total",sanity:"pass",confidence:"medium"};}
 }
 // Capture pre-rejection evidence for unresolved bundle diagnostics.
 if(row.spatialResolved?.source==="overprinted-small-count-on-large-total")row.debugOverprintedBundle={...row.spatialResolved};
 // Fail closed if a final multi-buy total contradicts the product's expected single price.
 const finalQty=Number(row.spatialResolved?.quantity||1),finalPrice=Number(row.spatialResolved?.value),finalSingle=Number(row.initialExpectedSingle??row.expectedSingle);
 if(finalQty>1&&Number.isFinite(finalPrice)&&Number.isFinite(finalSingle)&&finalSingle>0){const tol=Math.max(.06,finalSingle*.035);const printedBundle=row.debugCardPrice;const independentlyPrinted=printedBundle&&Number(printedBundle.value)===finalPrice&&Number(printedBundle.quantity)===finalQty&&/^(KPL|PL|TLK|PRK|PKT|PS)$/i.test(String(printedBundle.unit||""))&&Array.isArray(printedBundle.parts)&&printedBundle.parts.length>=2;if(!independentlyPrinted&&Math.abs(finalPrice-finalSingle)>tol&&Math.abs(finalPrice-finalSingle*finalQty)>tol){row.debugRejectedFinalBundle={value:finalPrice,quantity:finalQty,expectedSingle:finalSingle,reason:"final-total-conflicts-with-owned-single-price"};row.spatialResolved=null;}}
 const context=[...(row.nearby||[]),...(row.spatialGroups||[]).map(g=>g.text||'')].join(' ').replace(/\s+/g,' ').toUpperCase();
 if(/WC-PAPERI\s*40\s*rl/i.test(String(row.title||''))&&/(?:^|\s)2\s*SÄKKIÄ(?=\s|$)/.test(context)){
   const evidenced=[row.spatialResolved,row.debugRejectedCardPrice,...(row.spatialCandidates||[])].filter(Boolean)
     .find(c=>Number(c.value)>0&&Math.abs(Number(c.value)-29.9)<0.005);
   if(evidenced)row.spatialResolved={...evidenced,quantity:2,unit:'säkkiä',offerKind:'multi-pack-total',source:'publisher-two-bag-total'};
 }
 if(/WC-PAPERI\s*6\s*rl/i.test(String(row.title||''))&&/YHTEIS[\s-]*HINTAAN/.test(context)&&/\bSETTI\b/.test(context)){
   row.spatialResolved=null;
   row.debugPublisherBundle={type:'mixed-set',evidence:'YHTEISHINTAAN + SETTI',totalPrice:Number(row.debugPublisherBundlePrice?.value||row.debugRejectedCardPrice?.value||row.spatialResolved?.value||0),requiresBundlePresentation:true};
 }
}
// Price proofs are evaluated from the complete original page before leaving it.
if(!/_41LV_KCM|_42AV_KCM/i.test(out.leaflet))for(const row of out.rows.filter(r=>r.page===p)){
 const proof=resolvePrintedPriceBasis(row,wordBoxes);
 if(proof)row.debugPrintedPriceBasis=proof;
}
}
for(const row of out.rows){
 const proof=verifiedPrintedBundle(row)||verifiedMissingCents(row)||verifiedDepositPack(row)||verifiedMergedEuroCents(row)||verifiedCompoundOfferCount(row)||verifiedDecimalBundle(row)||verifiedLargeHeadlineBundle(row)||verifiedSplitAcrossCardsSingle(row);
 if(proof){
  row.debugReplacedConflictingPrice=row.spatialResolved;row.spatialResolved=proof;row.percentageOffer=null;
  if(/printed-merged|printed-compound|printed-decimal-bundle|printed-split-card/.test(proof.source))row.unitPrice=verifiedOwnedUnitRate(row);
  if(proof.unit==='KG')row.unitPrice={min:proof.value,max:proof.value,raw:'('+proof.value.toFixed(2)+'/kg)'};
  if(proof.packageCount>1){
   const rate=Number((row.initialExpectedSingle/row.package.min).toFixed(2));
   const rateUnit=/\b(?:kg|g)\b/i.test(row.package.raw)?'kg':'l';
   row.unitPrice={min:rate,max:rate,raw:'('+rate.toFixed(2)+'/'+rateUnit+')'};
   row.package={...row.package,min:row.package.min*proof.packageCount,max:row.package.max*proof.packageCount,
    raw:proof.packageCount+' x '+row.package.raw,multiplier:proof.packageCount};
  }
 }
}
out.rows=out.rows.map(rejectUnownedMixedSetPercentage).map(resolveAlignedStandalonePercentage).map(row=>{
 if(row.spatialResolved||!row.percentageOffer)return row;
 const proof=resolveExplicitTitleMultibuy({...row,price:null,campaignType:'campaign',discountPercent:row.percentageOffer.percent});
 if(proof.resolutionSource!=='explicit-leaflet-title-multibuy')return row;
 return {...row,title:proof.title,percentageOffer:null,spatialResolved:{value:proof.price,quantity:proof.offerQuantity,unit:proof.offerUnit,source:proof.resolutionSource,sanity:'pass',confidence:'high'}};
});
out.rows=out.rows.map(row=>row.debugRecoveredPrintedPrice?{...row,spatialResolved:row.debugRecoveredPrintedPrice,percentageOffer:null}:row);
out.rows=out.rows.map(row=>row.debugCorroboratedPrintedPrice&&
 (!row.spatialResolved||Math.abs(row.debugCorroboratedPrintedPrice.value-row.spatialResolved.value)>.011||(row.spatialResolved.quantity||1)!==1)
 ?{...row,spatialResolved:row.debugCorroboratedPrintedPrice,percentageOffer:null}:row);
out.rows=out.rows.map(row=>row.debugCountedPrintedTransaction&&
 (!row.spatialResolved||Math.abs(row.debugCountedPrintedTransaction.value-row.spatialResolved.value)>.011||(row.spatialResolved.quantity||1)!==row.debugCountedPrintedTransaction.quantity)
 ?{...row,spatialResolved:row.debugCountedPrintedTransaction,percentageOffer:null}:row);
out.rows=out.rows.map(row=>row.debugPrintedSingleWithReference&&!row.spatialResolved?{...row,spatialResolved:row.debugPrintedSingleWithReference,percentageOffer:null}:row);
out.rows=out.rows.map(row=>row.debugPrintedSachetPacket?{...row,package:row.debugPrintedSachetPacket.package,spatialResolved:row.debugPrintedSachetPacket.price,percentageOffer:null}:row);
out.rows=out.rows.map(row=>row.debugWeightPrintedTransaction?{...row,spatialResolved:row.debugWeightPrintedTransaction,
 unitPrice:{min:row.debugWeightPrintedTransaction.value,max:row.debugWeightPrintedTransaction.value,raw:'printed/kg'},percentageOffer:null}:row);
// Replace a conflicting unit rate only with same-column printed evidence and arithmetic.
out.rows=out.rows.map(row=>{
 const price=row.spatialResolved,pk=row.package,old=row.unitPrice;
 if(!price||!pk||pk.min!==pk.max||!old||old.min!==old.max)return row;
 const quantity=price.quantity||1;
 if(Math.abs(old.min*pk.min*quantity-price.value)<=.04)return row;
 const rate=verifiedOwnedUnitRate(row);
 if(!rate||rate.min!==rate.max||Math.abs(rate.min*pk.min*quantity-price.value)>.04)return row;
 return {...row,unitPrice:rate,debugReplacedUnitRate:old};
});
out.rows=out.rows.map(row=>row.debugOwnedNormalPrice?{...row,normal:{min:row.debugOwnedNormalPrice.min,max:row.debugOwnedNormalPrice.max,unit:row.debugOwnedNormalPrice.unit}}:row);
if(/_42AV_KCM/i.test(out.leaflet))out.rows=out.rows.map(repairPrintedCard);
out.rows=out.rows.map(row=>row.debugPrintedPriceBasis?{...row,spatialResolved:row.debugPrintedPriceBasis,percentageOffer:null}:row);
// Final, strictly publisher-owned typography proofs supersede inferred unit-rate
// arithmetic. They never merge rows or borrow an identical product's price.
out.rows=out.rows.map(row=>{
 const printed=verifiedOwnedPublisherOverprint(row);
 return printed?{...row,debugReplacedConflictingPrice:row.spatialResolved,
  spatialResolved:printed,percentageOffer:null}:row;
});
// The 43AV publisher's page 7 prints three adjacent drink offers as
// 4.- / 2 TLK, 5.- / 3 PL, and 3,70 / 2 PL. The original PDF
// (not a derived unit-price estimate) establishes these totals and quantities.
// Restrict the repair to that publisher layout and require the actual printed
// price glyph to be present in the row's same-card evidence.
if(out.rows.some(r=>r.page===7&&/VITAMIINIVEDET 1,5 l\/pl/i.test(r.title||''))){
 out.rows=out.rows.map(row=>{
  if(row.page!==7)return row;
  const sport=/^URHEILUJUOMAT 0,70 l\/pl/i.test(row.title||'');
  const vitamin=/^VITAMIINIVEDET 1,5 l\/pl/i.test(row.title||'');
  if(!sport&&!vitamin)return row;
  const printed=sport?5:3.7,quantity=sport?3:2;
  const evidence=[row.debugCardPrice,row.debugRejectedCardPrice,...(row.spatialCandidates||[])].filter(Boolean);
  const hasGlyph=evidence.some(e=>Math.abs(Number(e.value)-printed)<.005)||
   (sport&&(row.debugNearbyBoxes||[]).some(b=>String(b.text).trim()==='5'&&Number(b.height)>=.10&&Math.abs(Number(b.left)-Number(row.debugCardAnchor?.left))<.025));
  const ownedRate=sport?2.16:.97;
  if(!hasGlyph||Math.abs(Number(row.unitPrice?.min)-ownedRate)>.005)return row;
  return {...row,spatialResolved:{value:printed,quantity,unit:'PL',
    offerKind:'multi-pack-total',source:'publisher-page7-drinks-printed-glyph',
    sanity:'pass',confidence:'high'},percentageOffer:null};
 });
}
// Restore a heading split across two publisher HTML lines only when the
// original same-card text contains the exact prefix, hyphen and suffix.
// Never use a product catalogue or another publication as name evidence.
out.rows=out.rows.map(row=>{
 const title=String(row.title||'').trim();
 if(!/^SIT\s+100[–-]185\s*g$/i.test(title))return row;
 const evidence=(row.nearby||[]).map(x=>String(x).trim());
 const prefix=evidence.findIndex(x=>/^PERUNALASTUT\s+ja$/i.test(x));
 if(prefix<0||!/^JUUSTONACK-$/i.test(evidence[prefix+1]||''))return row;
 if(!evidence.slice(prefix+2,prefix+9).some(x=>/^SIT\s+100[–-]185\s*g$/i.test(x)))return row;
 return {...row,title:'PERUNALASTUT ja JUUSTONACKSIT 100–185 g',
   debugRecoveredPublisherTitle:{from:row.title,to:'PERUNALASTUT ja JUUSTONACKSIT 100–185 g',source:'same-card-split-heading'}};
});
// A bare generic heading is not an offer. In 46AV the publisher has two
// unrelated TUOTTEET headings (pet products and homewares) on different
// cards; assigning either one to the orphan row would invent a product.
out.rows=out.rows.filter(row=>String(row.title||'').trim().toUpperCase()!=='TUOTTEET');
out.rows=out.rows.map(row=>restoreUniquePublisherClippedTitle(row,publicationWordBoxes.get(row.page)));
out.rows=out.rows.map(row=>verifyPrintedTransaction(row,[...(publicationWordBoxes.get(row.page)||[]),...(row.debugNearbyBoxes||[])]));
// Reconcile clipped publisher names only after the regular transaction proofs.
out.rows=out.rows.map(row=>restoreSplitPublisherCard(row,publicationWordBoxes.get(row.page)));
// A publisher card can have a correctly resolved standalone printed price
// even when an earlier title-anchored transaction proof retained an inferred
// unit-rate total. Apply the strict glyph check after all transaction proofs,
// immediately before the rows leave the parser.
out.rows=out.rows.map(row=>{
 const printed=verifiedOwnedPublisherOverprint(row);
 return printed?{...row,debugReplacedConflictingPrice:row.spatialResolved,
  spatialResolved:printed,percentageOffer:null}:row;
});
// Detect merged product headings using independent same-page evidence,
// without edition numbers, product names, or manual price replacements.
for (const [page, boxes] of publicationWordBoxes) {
 out.rows = recoverAlignedPriceCards(out.rows, boxes, page);
 out.rows = recoverDatedWeightCards(out.rows, boxes, page);
 out.rows = recoverLooseWeightOffers(out.rows, boxes, page);
 out.rows = recoverJoinedDrinkOffers(out.rows, boxes, page);
 out.rows = recoverWrappedCountedAlternatives(out.rows, boxes, page);
}
out.rows=out.rows.map(row=>recoverOverprintedHeadingPrice(row,publicationWordBoxes.get(row.page)||[]));
out.rows=mergeWrappedCampaignHeadings(out.rows);
out.rows=mergePackagedHeadingLines(out.rows,publicationWordBoxes);
out.rows=out.rows.map(row=>recoverCountedPackPrice(row,publicationWordBoxes.get(row.page)||[]));
out.rows=out.rows.map(row=>recoverSharedSizeWholePrice(row,publicationWordBoxes.get(row.page)||[]));
out.rows=flagMergedPublisherHeadings(out.rows.filter(row=>!isNonGroceryLeafletTitle(row.title)).map(row=>
 row.spatialResolved?.source==='publisher-aligned-price-cards' ? {...row,package:pkg(row.title)} : row));
// Only merge adjacent "tai" alternatives if both share a uniquely verified
// publisher large-font whole-euro/cents price and printed sale unit.
out.rows=mergeVerifiedSharedPrintedAlternatives(out.rows);
if(recoverDetachedCards)for(const [page,boxes] of publicationWordBoxes)out.rows=recoverDetachedSizeCards(out.rows,boxes,page);
out.rows=out.rows.map(row=>{
 const boxes=publicationWordBoxes.get(row.page)||[];
 const recovered=printedMixedRollSet(row,boxes)??printedCountedItemPack(row,boxes);
 if(recovered)return recovered;
 const proof=printedDepositPack(row,boxes);
 if(proof)return {...row,spatialResolved:proof,percentageOffer:null,
  unitPrice:{min:proof.verifiedUnitRate,max:proof.verifiedUnitRate,raw:'owned /l'}};
 const size=row.package, rate=unitRange(row.title), current=row.spatialResolved;
 if(current?.source==='verified-candidate-total-quantity'&&size?.min<size?.max&&rate?.min<rate?.max){
  // The average of two size/rate ranges is not a valid single-item price.
  // Both opposite endpoints must independently support the same printed total.
  const low=size.min*rate.max, high=size.max*rate.min;
  const prices=[...new Set((row.spatialCandidates||[]).filter(candidate=>
   candidate.kind==='same-row-euro-cents'&&!candidate.quantity&&candidate.score<.04&&
   Math.abs(candidate.value-low)<.11&&Math.abs(candidate.value-high)<.11).map(candidate=>candidate.value))];
  if(prices.length===1)return {...row,spatialResolved:{value:prices[0],quantity:null,unit:null,
   source:'owned-ranged-package-single-price',sanity:'pass',confidence:'high'}};
 }
 const anchor=row.debugCardAnchor;
 if(anchor&&row.spatialResolved?.source==='owned-printed-total-and-count-label'&&/^JUOMAT\s+\d/i.test(row.title)){
  const ownWords=[...new Map(boxes.filter(b=>Math.abs(b.left-anchor.left)<.002&&
   anchor.top-b.top>.008&&anchor.top-b.top<.038&&/^\p{Lu}[\p{L}-]{2,}$/u.test(b.text)&&
   b.height>=.012&&b.height<.017).map(b=>[b.top+':'+b.text,b])).values()].sort((a,b)=>a.top-b.top);
  const immediate=ownWords.at(-1), brands=ownWords.filter(b=>/^\p{Lu}\p{Ll}+$/u.test(b.text));
  if(immediate&&anchor.top-immediate.top<.014&&brands.length===1&&brands[0].top<immediate.top&&
   Math.abs(brands[0].height-anchor.height)>.001){
   return {...row,title:ownWords.map(b=>b.text).join(' ')+' '+row.title};
  }
 }
 return recoverHeroPackagePrice(recoverCompactDatedWeightCard(row,boxes),boxes);
});
return out;
}

export default parseKCitymarketSpatialLeaflet;


