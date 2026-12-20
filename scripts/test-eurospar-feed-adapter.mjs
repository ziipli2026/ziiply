import assert from 'node:assert/strict';
import fs from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
const sharedSource=fs.readFileSync('src/app/components/ziiply/offerSearch/sharedProductCategory.ts','utf8');
const sharedUrl='data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(sharedSource)).toString('base64');
const source=fs.readFileSync('src/app/components/ziiply/offerSearch/providers/eurosparProvider.ts','utf8')
  .replace('"../sharedProductCategory"', JSON.stringify(sharedUrl))
  .replace('import localFeed from "./eurospar-mantsala-feed.json";','const localFeed = {};')
  .replace('import { leafletOfferImage, publisherFoodImagePath } from "./eurosparLeafletImages";','const leafletOfferImage = () => undefined; const publisherFoodImagePath = () => null;')
  .replace('import bundledFeed from "./eurospar-feed.json";','const bundledFeed = {};');
const {adaptEurosparFeed}=await import('data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(source)).toString('base64'));
function assertChristmasCampaigns(feed, store) {
  if (feed.issue !== '51-52/26') return;
  const campaigns = date => adaptEurosparFeed(feed, store, date).filter(row => row.campaignType === 'campaign');
  assert.equal(campaigns('2026-12-20').length, 0);
  assert.equal(campaigns('2026-12-28').length, 0);
  const active = campaigns('2026-12-21');
  assert.deepEqual(active.map(row => row.discountPercent).sort(), [25, 30]);
  assert.ok(active.every(row => row.price === null && row.displayOnly && row.restriction === 'Normaalihintaisista tuotteista.'));
}
if (process.argv[2]) {
  const feed = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  assert.ok(feed.offers.length);
  for (const store of feed.stores) {
    const activeDate = feed.offers.find(row => row.stores.includes(store))?.validFrom;
    assert.ok(activeDate, store);
    const rows = adaptEurosparFeed(feed, store, activeDate);
    assert.ok(rows.length, store);
    assert.ok(rows.every(row => row.category && (row.price > 0 || (row.displayOnly && row.discountPercent > 0))));
    assert.equal(adaptEurosparFeed(feed, store, '2100-01-01').length, 0);
  }
  assert.equal(adaptEurosparFeed(feed, 'Unknown store', feed.validity.from).length, 0);
  assertChristmasCampaigns(feed, 'Centtilä');
  console.log('PASS Tokmanni feed adapter:', feed.offers.length, 'offers across', feed.stores.length, 'stores');
  process.exit(0);
}
const feed=JSON.parse(fs.readFileSync('src/app/components/ziiply/offerSearch/providers/eurospar-feed.json','utf8'));
const rows=adaptEurosparFeed(feed,'Tokmanni-EUROSPAR Järvenpää',feed.validity.from);
assert.equal(rows.length,feed.offers.filter(offer => offer.stores.includes('Järvenpää') && offer.validFrom <= feed.validity.from && feed.validity.from <= offer.validTo && !/^(?:hevin\s+)?euron päivät$/iu.test(offer.name.trim())).length);
const categoryCases = [
 ['maito- ja makusuklaalevyt', 'Makeiset & keksit'],
 ['porkkana, lanttu tai punajuuri', 'Hevi'],
 ['lanttu-, porkkana- ja perunalaatikot', 'Valmisruoka'],
 ['öljykynttilä', null],
 ['hevin euron päivät', null],
];
for (const [name, expected] of categoryCases) {
 const [row] = adaptEurosparFeed({...feed, reviewedCategories:false, offers:[{...feed.offers[0],name,stores:['Järvenpää']}]},'Järvenpää',feed.validity.from);
 assert.equal(row?.category ?? null, expected, name);
}
assert.equal(adaptEurosparFeed(feed,'Hyvinkää',feed.validity.from).length,0);
assert.equal(adaptEurosparFeed(feed,'Järvenpää','2000-01-01').length,0);
assert.equal(adaptEurosparFeed(feed,'Järvenpää','2100-01-01').length,0);
for(const row of rows){
 assert.equal(row.eans.length,0);
 if(row.priceBasis==='multi-buy-total') assert.equal(row.singleEquivalentPrice,Number((row.price/row.offerQuantity).toFixed(4)));
 if(row.priceBasis==='per-kg'){assert.equal(row.isWeightedProduct,true);assert.equal(row.offerUnit,'kg');}
}
for (const [label, city] of [['Joensuu Raatekangas','Joensuu'],['Kajaani Lehtikangas','Kajaani'],['Kemi Tervaharju','Kemi']]) {
 const expected = adaptEurosparFeed(feed, city, feed.validity.from);
 assert.ok(expected.length > 0, city);
 assert.deepEqual(adaptEurosparFeed(feed, 'Tokmanni-EUROSPAR '+label, feed.validity.from), expected);
}
console.log('PASS EUROSPAR adapter:',rows.length,'offers, store/date gates, multi-buy and kg prices');

if (feed.issue === '51-52/26') {
  const offersOn = date => adaptEurosparFeed(feed, 'Mäntsälä', date);
  const coffee = date => offersOn(date).find(row => row.title.includes('kharisma'));
  const chocolates = date => offersOn(date).find(row => row.title.includes('konvehtirasiat'));
  assert.equal(offersOn('2026-12-20').length, 56);
  assert.equal(offersOn('2026-12-21').length, 61);
  assertChristmasCampaigns(feed, 'Mäntsälä');
  assert.equal(coffee('2026-12-20'), undefined);
  assert.equal(coffee('2026-12-24')?.price, 3.99);
  assert.equal(coffee('2026-12-24')?.category, 'Kahvi & tee');
  assert.equal(coffee('2026-12-25'), undefined);
  assert.equal(chocolates('2026-12-25')?.price, 3.99);
  assert.equal(chocolates('2026-12-26'), undefined);
}

const card=fs.readFileSync('src/app/components/ziiply/cards/ZiiplyMobileOfferSearchCard.tsx','utf8');
const start=card.indexOf('function getNormalPrice(');
const end=card.indexOf('\n}',start)+2;
assert.ok(start>=0&&end>start);
const formatterSource=stripTypeScriptTypes(card.slice(start,end));
const formatNormal=new Function('normalizePrice',formatterSource+'; return getNormalPrice;')(v=>v==null?'':String(v));

// Historical 42/26 product-specific assertions apply only to that publication.
// New weekly PDFs contain different products; generic adapter checks above
// and below continue to run for every publication.
if (feed.issue === '42/26') {
  const expectedBundles=[
   ['arla juustoviipaleet',5.98,'5,98'],
   ['hillomunkki',3.30,'3,30'],
   ['fazer marjapiirakka',4.58,'4,58'],
   ['hk uunilenkki',3.18,'3,18'],
   ['vaasan munariisi',null,'2,25–2,67'],
   ['valio profeel',null,'5,76–5,96'],
  ];
  for(const [prefix,normalPrice,text] of expectedBundles){
   const row=rows.find(r=>r.title.startsWith(prefix));assert.ok(row,prefix);
   assert.equal(row.normalPrice,normalPrice,prefix);
   assert.equal(row.normalPriceText,text,prefix);
   assert.equal(row.normalPriceBasis,'multi-buy-total');
   assert.equal(formatNormal({__sourceOfferSearchResult:row}),`${text} € / ${row.offerQuantity} ${row.offerUnit}`);
   const raw=feed.offers.find(r=>r.id===row.id);
   assert.equal(row.price,raw.offerPrice,'Offer total must not change');
  }
  
}
// Old cached provider rows still carry a per-item reference and retain its label.
assert.equal(formatNormal({__sourceOfferSearchResult:{chain:'EUROSPAR',priceBasis:'multi-buy-total',offerQuantity:2,offerUnit:'pkt',normalPriceText:'2,99'}}),'2,99 €/pkt');
for(const row of rows.filter(r=>r.priceBasis!=='multi-buy-total')){
 const raw=feed.offers.find(r=>r.id===row.id);
 assert.equal(row.normalPriceText,raw.normalPrice);
}
const bundle=feed.offers.find(r=>r.multiUnit);
for(const patch of [{normalPrice:null},{normalPrice:'2,00',normalUnit:'kg'},{normalPrice:'2,00',normalUnit:'l'}]){
 const [row]=adaptEurosparFeed({...feed,offers:[{...bundle,...patch}]},'Järvenpää',feed.validity.from);
 assert.equal(row.normalPrice,null);assert.equal(row.normalPriceText,null);
}
console.log('PASS EUROSPAR normal-price totals, ranges, actual mobile display and legacy cache compatibility');

const local = JSON.parse(fs.readFileSync('src/app/components/ziiply/offerSearch/providers/eurospar-mantsala-feed.json','utf8'));
const thursday = adaptEurosparFeed(local, 'Tokmanni-EUROSPAR Mäntsälä', '2026-12-03');
const friday = adaptEurosparFeed(local, 'Mäntsälä', '2026-12-04');
const weekend = adaptEurosparFeed(local, 'Mäntsälä', '2026-12-05');
assert.equal(thursday.length, 57);
assert.equal(friday.length, 57);
assert.equal(weekend.length, 57);
assert.ok(thursday.some(row => row.title.startsWith('Kalaonni') && row.price === 7.99));
assert.ok(!friday.some(row => row.title.startsWith('Kalaonni')));
assert.ok(weekend.some(row => row.title.startsWith('Arla normaalisuolainen') && row.offerQuantity === 2));
assert.equal(adaptEurosparFeed(local, 'Järvenpää', '2026-12-03').length, 0);
assert.equal(adaptEurosparFeed(local, 'Mäntsälä', '2026-12-07').length, 0);
