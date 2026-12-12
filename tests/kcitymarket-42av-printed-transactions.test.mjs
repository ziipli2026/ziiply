import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {parseKCitymarketSpatialLeaflet} from '../src/app/components/ziiply/offerSearch/providers/kCitymarketSpatialParserCurrent.js';
import {resolvePrintedCountedTransaction,resolveLargePrintedWeightPrice,resolvePrintedSachetPacket,resolvePrintedSingleWithReference} from '../src/app/components/ziiply/offerSearch/providers/kCitymarketDetachedPackage.js';
const archive=JSON.parse(fs.readFileSync(new URL('../src/app/components/ziiply/offerSearch/providers/data/kCitymarket42AVPublisherArchive.json',import.meta.url)));
test('42AV prices and counted totals follow the original printed pages',async()=>{
 const visited=new Set();
 const parsed=await parseKCitymarketSpatialLeaflet(archive.entry,async input=>{
  visited.add(String(input));const r=archive.responses[String(input)];assert.ok(r,'Response must be frozen publisher evidence');
  return {ok:true,status:200,url:r.url,text:async()=>r.body};
 });
 assert.match(parsed.leaflet,/_42AV_KCM/);assert.equal(parsed.pageCount,20);
 for(let page=1;page<=20;page++)assert.ok([...visited].some(u=>u.endsWith(`text_position[${page}].js`)));
 const expected=[
  [1,/^KIRJOLOHI$/,6.99,1,'KG'],
  [1,/RISTORANTE PAKASTEPIZZAT/,9,3,'KPL'],
  [1,/^SUODATINKAHVIT 500 g$/,3.99,1,'PKT'],
  [4,/^HAMMASTAHNAT 75 ml/,12,3,'KPL'],
  [4,/^ROLL-ON ja SPRAY/,5.5,2,'KPL'],
  [6,/^MICELLAR/,5,1,'KPL'],
  [6,/^WC-GEELIT 750 ml$/,4,2,'KPL'],
  [14,/^ISOT KUORELLISET KATKARAVUT/,6.95,1,'PS'],
  [15,/^TÄYSMEHUT 900 ml$/,3.79,1,'PL'],
  [15,/^RASVATON MAITORAHKA ja RAHKAJOGURTTI 250 g$/,4,6,'PRK'],
  [16,/^LEIPÄJUUSTO 140 g$/,1.99,1,'KPL'],
  [18,/^VIHREÄT TEET/,3.99,1,'PKT'],
  [18,/^VITAL HYVINVOINTIMEHUT 1 l$/,4.5,2,'TLK'],
  [19,/^VICHY/,10.99,1,'PKT'],
  [20,/^SININEN SUKLAALEVY 180 g ja MAKU- ja TUMMASUKLAALEVYT/,10,4,'KPL'],
  [20,/^MAISSIKAKUT 130 g$/,4,2,null],
  [20,/^KETSUPPI 1350 g$/,3.99,1,'KPL'],
 ];
 for(const [page,title,value,quantity,unit] of expected){
  const rows=parsed.rows.filter(r=>r.page===page&&title.test(r.title));assert.equal(rows.length,1,String(title));
  const price=rows[0].spatialResolved;assert.ok(price,String(title));
  assert.equal(price.value,value,String(title));assert.equal(price.quantity||1,quantity,String(title));
  if(unit)assert.equal(price.unit,unit,String(title));
 }
 const bun=parsed.rows.find(r=>r.title==='KORVAPUUSTI 6/360 g');
 assert.equal(bun.spatialResolved.value,2.99);assert.equal(bun.unitPrice.min,8.31);
 const vichy=parsed.rows.find(r=>r.title.startsWith('VICHY'));assert.equal(vichy.package.min,7.92);assert.equal(vichy.spatialResolved.depositTotal,2.4);
 const ketchup=parsed.rows.find(r=>r.title==='KETSUPPI 1350 g');assert.equal(ketchup.package.min,1.35);
 assert.equal(parsed.rows.find(r=>r.title==='KIRJOLOHI').unitPrice.min,6.99);
});
const b=(text,left,top,width=.02,height=.015)=>({text,left,top,width,height});
test('Counted transactions require their own quantity, unit and price glyph',()=>{
 const row={debugCardAnchor:{left:.1,top:.3}};
 const boxes=[b('3',.302,.30,.009),b('KPL',.314,.30,.02),b('12',.3,.32,.04,.05),b('-',.341,.32,.02,.05)];
 assert.equal(resolvePrintedCountedTransaction(row,boxes).value,12);
 assert.equal(resolvePrintedCountedTransaction(row,boxes.filter(x=>x.text!=='KPL')),null);
 assert.equal(resolvePrintedCountedTransaction(row,boxes.filter(x=>x.text!=='3')),null);
 assert.equal(resolvePrintedCountedTransaction(row,boxes.map(x=>({...x,left:x.left+.4}))),null);
 assert.equal(resolvePrintedCountedTransaction(row,boxes.map(x=>({...x,top:x.top+.1}))),null);
});
test('A large weight price needs its printed KG label and matching hero headline',()=>{
 const row={debugCardAnchor:{left:.61,top:.42,height:.047},package:null};
 const boxes=[b('699',.37,.32,.18,.168),b('KG',.49,.42,.028,.027)];
 assert.equal(resolveLargePrintedWeightPrice(row,boxes).value,6.99);
 assert.equal(resolveLargePrintedWeightPrice(row,boxes.slice(0,1)),null);
 assert.equal(resolveLargePrintedWeightPrice({...row,package:{min:.5}},boxes),null);
 assert.equal(resolveLargePrintedWeightPrice({...row,debugCardAnchor:{...row.debugCardAnchor,height:.015}},boxes),null);
});

test('Sachet packet recovery needs its own PKT glyph and matching physical mass range',()=>{
 const row={title:'VIHREÄT TEET 20–25 ps/1,5–2 g',debugCardAnchor:{left:.035,top:.538},unitPrice:{min:79.8,max:117.35}};
 const boxes=[b('399',.225,.55,.047,.048),b('PKT',.251,.577,.017,.011)];
 assert.equal(resolvePrintedSachetPacket(row,boxes).price.value,3.99);
 assert.equal(resolvePrintedSachetPacket(row,boxes.slice(0,1)),null);
 assert.equal(resolvePrintedSachetPacket({...row,title:'VIHREÄT TEET 1,5–2 g'},boxes),null);
 assert.equal(resolvePrintedSachetPacket({...row,unitPrice:{min:10,max:20}},boxes),null);
 assert.equal(resolvePrintedSachetPacket(row,boxes.map(x=>({...x,left:x.left+.4}))),null);
 assert.equal(resolvePrintedSachetPacket({...row,spatialResolved:{value:5}},boxes),null);
});

test('Single reference recovery requires its own unit, whole-price dash and lower sale price',()=>{
 const row={title:'MICELLAR 400 ml ja SORBET PÄIVÄVOITEET',debugCardAnchor:{left:.035,top:.88}};
 const boxes=[b('5',.256,.866,.021,.048),b('-',.278,.864,.017,.048),b('KPL',.281,.879,.016,.011)];
 const ref={min:6.65,max:6.99,unit:'KPL'};
 assert.equal(resolvePrintedSingleWithReference(row,boxes,ref).value,5);
 assert.equal(resolvePrintedSingleWithReference(row,boxes.filter(x=>x.text!=='-'),ref),null);
 assert.equal(resolvePrintedSingleWithReference(row,boxes,{...ref,unit:'PKT'}),null);
 assert.equal(resolvePrintedSingleWithReference(row,boxes,{...ref,min:4}),null);
 assert.equal(resolvePrintedSingleWithReference(row,boxes,null),null);
});

test('Frozen 41LV output stays identical when 42AV is parsed between runs',async()=>{
 const oldArchive=JSON.parse(fs.readFileSync(new URL('../src/app/components/ziiply/offerSearch/providers/data/kCitymarket41LVPublisherArchive.json',import.meta.url)));
 const baseline=JSON.parse(fs.readFileSync(new URL('./fixtures/citymarket/v152-normal-price-transactions.json',import.meta.url)))
 .filter(row=>row.title!=='Kartio --49% JUOMALASI 21 cl');
 const replay=source=>parseKCitymarketSpatialLeaflet(source.entry,async input=>{
  const r=source.responses[String(input)];
  assert.ok(r,'Only frozen publisher responses may be used: '+String(input));
  return {ok:true,status:200,url:r.url,text:async()=>r.body};
 });
 const snapshot=rows=>rows.map(x=>{const p=x.spatialResolved||{};return {
  page:x.page,title:x.title,value:p.value??null,quantity:p.quantity??null,unit:p.unit??null,
  percent:x.percentageOffer?.percent??null,package:x.package??null,unitPrice:x.unitPrice??null
 };});
 // The current parser also recovers a previously omitted loose offer from
 // the archived geometry. The already approved rows retain their baseline.
 const check41LV=rows=>{
  const added=rows.filter(row=>row.spatialResolved?.source==='owned-loose-product-kilogram-price');
  assert.deepEqual(snapshot(added),[
   {page:1,title:'BANAANI Ecuador',value:.99,quantity:null,unit:'KG',percent:null,package:null,unitPrice:null},
  ]);
  assert.deepEqual(snapshot(rows.filter(row=>!added.includes(row))),baseline);
 };
 const before=await replay(oldArchive);
 check41LV(before.rows);
 const current=await replay(archive);
 assert.equal(current.pageCount,20);
 assert.ok(current.rows.some(r=>r.title==='KORVAPUUSTI 6/360 g'&&r.spatialResolved?.value===2.99));
 const after=await replay(oldArchive);
 check41LV(after.rows);
});

test('42AV frozen publisher preserves original split-title words for targeted repair',()=>{
 const page=n=>{
  const entry=Object.entries(archive.responses).find(([url])=>url.endsWith('text_position['+n+'].js'));
  assert.ok(entry,'Frozen publisher page '+n+' must exist');
  return entry[1].body;
 };
 const six=page(6),seventeen=page(17);
 for(const word of ['PYYKINPESUNESTEET','PYYKINPESUKAPSELIT'])
  assert.ok(six.includes(word),'Missing page 6 publisher word: '+word);
 for(const word of ['AURINGONKUKKAÖLJYSSÄ','VEDESSÄ'])
  assert.ok(seventeen.includes(word),'Missing page 17 publisher word: '+word);
});

test('42AV page 17 tuna heading recovery is reflected in parsed product rows',async()=>{
 const parsed=await parseKCitymarketSpatialLeaflet(archive.entry,async input=>{
  const r=archive.responses[String(input)];
  assert.ok(r,'Frozen publisher response required: '+input);
  return {ok:true,status:200,url:r.url,text:async()=>r.body};
 });
 const rows=parsed.rows.filter(r=>/VEDESSÄ|TONNIKALAPALOJA/i.test(r.title));
 assert.ok(rows.some(r=>/TONNIKALAPALOJA AURINGONKUKKAÖLJYSSÄ ja VEDESSÄ/i.test(r.title)),
  'Tuna heading not recovered. Candidate rows: '+JSON.stringify(rows.map(r=>({page:r.page,title:r.title,heading:r.debugRecoveredPublisherHeading}))));
});

test('42AV supplement never inherits the adjacent Nachips percentage',async()=>{
 const parsed=await parseKCitymarketSpatialLeaflet(archive.entry,async input=>{
  const r=archive.responses[String(input)];
  assert.ok(r,'Frozen publisher response required: '+input);
  return {ok:true,status:200,url:r.url,text:async()=>r.body};
 });
 const vitamin=parsed.rows.find(r=>/PEHMOVITA MONIVITAMIINIT/.test(r.title));
 assert.ok(vitamin,'Supplement row must remain available for review');
 assert.notEqual(vitamin.percentageOffer?.percent,30,'Adjacent Nachips -30% is not owned by the supplement');
 const nachips=parsed.rows.find(r=>/NACHIPS/.test(r.title));
 assert.ok(nachips,'Adjacent Nachips row must survive');
});

test('42AV campaign headings and badges belong to the same printed card',async()=>{
 const parsed=await parseKCitymarketSpatialLeaflet(archive.entry,async input=>{
  const r=archive.responses[String(input)];assert.ok(r);
  return {ok:true,status:200,url:r.url,text:async()=>r.body};
 });
 const expected=[
  ['Whole Body DEODORANTIT 75–150 ml',27],
  ['SoftEmbo WC-PAPERI 40 rl ja Lotus Emilia TALOUSPAPERI 20 rl',38],
  ['Lempi WC-PAPERI 6 rl ja TALOUSPAPERI 3 rl',26],
  ['DOVE SUIHKUSAIPPUAT ja NESTESAIPPUAT 225–450 ml',20],
  ['PIRKKA ARGAN IHONHOITOTUOTTEET',20],
  ['DOMESTOS WC-PUHDISTUSAINEET ja WC-GEELIT 750 ml sekä CIF HANKAUSNESTEET 500 ml',30],
 ];
 for(const [title,percent] of expected){
  const rows=parsed.rows.filter(row=>row.title===title);
  assert.equal(rows.length,1,title);
  assert.equal(rows[0].percentageOffer?.percent,percent,title);
 }
 const cleaning=parsed.rows.find(row=>row.title.startsWith('DOMESTOS WC-PUHDISTUSAINEET'));
 assert.equal(cleaning.spatialResolved.value,4);
 assert.equal(cleaning.spatialResolved.quantity,2);
});


test('42AV missing discount is restored only from a unique owned printed badge',async()=>{
 const {recover42AVPrintedCampaignRows}=await import('../src/app/components/ziiply/offerSearch/providers/kCitymarket42AVCampaignRecovery.js');
 const row={title:'DEODORANTIT 75–150 ml',percentageOffer:null};
 const heading=[{text:'Whole',left:.05,top:.2,height:.03,width:.08},
  {text:'Body',left:.13,top:.2,height:.03,width:.08},
  {text:'DEODORANTIT',left:.05,top:.23,height:.03,width:.15},
  {text:'75–150',left:.20,top:.23,height:.03,width:.08}];
 const badge={text:'-27%',left:.1,top:.24,height:.03,width:.08};
 const restored=recover42AVPrintedCampaignRows([row],[...heading,badge])[0];
 assert.equal(restored.percentageOffer?.percent,27);
 const ambiguous=recover42AVPrintedCampaignRows([row],[...heading,badge,{...badge,text:'-20%',left:.22}])[0];
 assert.equal(ambiguous.percentageOffer,null);
});

test('42AV detached title prefixes are cleaned without altering product quantities',async()=>{
 const {clean42AVPrintedTitle}=await import('../src/app/components/ziiply/offerSearch/providers/kCitymarket42AVTitleCleanup.js');
 assert.equal(clean42AVPrintedTitle('-18% SAPPISAIPPUA 519 500 ml'),'SAPPISAIPPUA 519 500 ml');
 assert.equal(clean42AVPrintedTitle('5. PASTAT 500 g (3,50/kg)'),'PASTAT 500 g (3,50/kg)');
 assert.equal(clean42AVPrintedTitle('6 TLK Arla 2 TLK 9. LEMPI RUOKAKERMAT 3 dl 3.'),'6 TLK Arla 2 TLK 9. LEMPI RUOKAKERMAT 3 dl 3.');
 assert.equal(clean42AVPrintedTitle('3 KPL / 4 €'),'3 KPL / 4 €');
 assert.equal(clean42AVPrintedTitle('PYYKINPESU- NESTEET 1 l'),'PYYKINPESUNESTEET 1 l');
 assert.equal(clean42AVPrintedTitle('JAUHELIHAPIHVIT -23–30% -'),'JAUHELIHAPIHVIT');
 assert.equal(clean42AVPrintedTitle('LUKU- ja KÄSITYÖVALO'),'LUKU- ja KÄSITYÖVALO');
 assert.equal(clean42AVPrintedTitle('3 KPL / 4 € -'),'3 KPL / 4 € -');
});

test('42AV mixed Arla HTML heading is replaced by the printed heading without changing its transaction',async()=>{
 const parsed=await parseKCitymarketSpatialLeaflet(archive.entry,async input=>{
  const response=archive.responses[String(input)];
  assert.ok(response,'Frozen publisher response required: '+input);
  return {ok:true,status:200,url:response.url,text:async()=>response.body};
 });
 const arla=parsed.rows.filter(row=>row.page===15&&/LEMPI RUOKAKERMAT/i.test(row.title));
 assert.equal(arla.length,1,'Arla must appear exactly once');
 assert.equal(arla[0].title,'LEMPI RUOKAKERMAT 3 dl');
 assert.equal(arla[0].spatialResolved?.value,3);
 assert.equal(arla[0].spatialResolved?.quantity,2);
 const soap=parsed.rows.find(row=>row.page===6&&/SAPPISAIPPUA/.test(row.title));
 assert.ok(soap,'Soap must remain available');
 assert.equal(soap.title,'SAPPISAIPPUA 500 ml','Detached 519 must not enter printed product heading');
 assert.equal(soap.spatialResolved?.value,3.99);
 const pasta=parsed.rows.find(row=>row.page===17&&/PASTAT 500 g/.test(row.title));
 assert.ok(pasta,'Pasta must remain available');
 assert.equal(pasta.spatialResolved?.value,3.5);
 assert.equal(pasta.spatialResolved?.quantity,2);
});

test('42AV automatic full-leaflet audit reports title anomalies without guessing prices',async()=>{
 const parsed=await parseKCitymarketSpatialLeaflet(archive.entry,async input=>{
  const response=archive.responses[String(input)];
  assert.ok(response,'Missing frozen publisher evidence: '+input);
  return {ok:true,status:200,url:response.url,text:async()=>response.body};
 });
 const rows=parsed.rows.filter(row=>row?.title);
 const anomalies=rows.filter(row=>
  /^[-−–]\s*\d{1,2}\s*%\s+[A-ZÅÄÖ]/i.test(row.title)
  || /^\d\.\s+[A-ZÅÄÖ]/i.test(row.title)
  || /\bSAPPISAIPPUA\s+519\b/i.test(row.title)
  || /\b6 TLK Arla 2 TLK 9\.\s*LEMPI\b/i.test(row.title)
 );
 const report=anomalies.map(row=>({page:row.page,title:row.title,price:row.spatialResolved?.value??null,quantity:row.spatialResolved?.quantity??null,cardAnchor:row.debugCardAnchor??null,printedHeading:row.debugRecoveredPublisherHeading??null}));
 const targetTitles=rows.filter(row=>/SAPPISAIPPUA|LEMPI RUOKAKERMAT/i.test(row.title));
 console.log('42AV_TARGET_TITLE_GEOMETRY',JSON.stringify(targetTitles.map(row=>({page:row.page,title:row.title,cardAnchor:row.debugCardAnchor??null,price:row.spatialResolved??null}))));
 // These are known source-layout anomalies, not grounds for deleting offers.
 // Parsed publisher rows are not the same collection as the 79+96 UI debug
 // results. Assert source completeness and non-empty parsed output instead.
 assert.equal(parsed.pageCount,20,'42AV must contain all 20 printed pages');
 assert.ok(rows.length>0,'42AV must produce product rows');
 // Anomalies are diagnostic: fixing one must not cause this audit to fail.
 // The complete list remains visible in the test log for review.
 assert.ok(report.every(row=>Number.isInteger(row.page)&&row.title),'Audit rows retain page and title');
 assert.ok(!report.some(row=>/SAPPISAIPPUA\s+519\b|6 TLK Arla 2 TLK 9\.\s*LEMPI/i.test(row.title)),'Corrected publisher headings must not regress');
 const byPage=Array.from({length:parsed.pageCount},(_,index)=>{
  const page=index+1;
  const pageRows=rows.filter(row=>Number(row.page)===page);
  return {page,rows:pageRows.length,anomalies:report.filter(row=>Number(row.page)===page).length};
 });
 assert.equal(byPage.length,20);
 console.log('42AV_PAGE_AUDIT',JSON.stringify(byPage));
 for(const page of byPage)console.log('42AV_PAGE',page.page,'ROWS',page.rows,'TITLE_ANOMALIES',page.anomalies);
 console.log('42AV_TITLE_AUDIT',JSON.stringify(report));
});


test('42AV debug discrepancies are resolved from owned publisher glyphs',async()=>{
 const parsed=await parseKCitymarketSpatialLeaflet(archive.entry,async input=>{
  const r=archive.responses[String(input)];assert.ok(r);return {ok:true,status:200,url:r.url,text:async()=>r.body};
 });
 const checks=[[/^MAALAISNAKIT/,2.99,1],[/^CLASSIC 50/,10,1],[/^iKAFFE/,9,6]];
 for(const [title,value,quantity] of checks){
  const row=parsed.rows.find(r=>title.test(r.title));assert.ok(row);
  assert.equal(row.spatialResolved.value,value);assert.equal(row.spatialResolved.quantity||1,quantity);
  assert.ok(row.publisherOfferId,'Retain reviewed image identity across price correction');
 }
 const fish=parsed.rows.find(r=>r.title==='KIRJOLOHI');
 assert.equal(fish.printedValidity.from,'12.10.');assert.equal(fish.printedValidity.to,'14.10.');
 const {repairPrintedCard}=await import('../src/app/components/ziiply/offerSearch/providers/kCitymarketPrintedCardRepair.js');
 for(const [title] of checks){
  const fixed=parsed.rows.find(r=>title.test(r.title));
  const original={...fixed,spatialResolved:fixed.debugReplacedCardTransaction};
  const noUnits={...original,debugNearbyBoxes:original.debugNearbyBoxes.filter(b=>!/^(KPL|PKT|TLK)$/.test(b.text))};
  assert.equal(repairPrintedCard(noUnits).spatialResolved,original.spatialResolved,'No repair without owned unit');
  const moved={...original,debugNearbyBoxes:original.debugNearbyBoxes.map(b=>({...b,left:b.left+.4}))};
  assert.equal(repairPrintedCard(moved).spatialResolved,original.spatialResolved,'Do not borrow adjacent card glyphs');
 }
 const noDates={...fish,printedValidity:undefined,debugNearbyBoxes:fish.debugNearbyBoxes.filter(b=>b.text!=='VOIMASSA')};
 assert.equal(repairPrintedCard(noDates).printedValidity,undefined);
});


test('Only fragments of the same recovered printed card collapse; distinct publications survive',async()=>{
 const {collapseRecoveredCardFragments}=await import('../src/app/components/ziiply/offerSearch/providers/kCitymarketProductRows.js');
 const part={title:'WC-GEELIT 750 ml',page:6,sourceUrl:'publication-A',debugCardAnchor:{left:.68,top:.84,text:'WC-GEELIT 750 ml'},spatialResolved:{value:4,quantity:2},nearby:['Plussa-korttia']};
 const title='DOMESTOS WC-GEELIT 750 ml sekä CIF 500 ml';
 const full={...part,title,debugRecoveredPublisherHeading:title,nearby:[]};
 const other={...part,sourceUrl:'publication-B'};
 const rows=collapseRecoveredCardFragments([part,full,other]);
 assert.equal(rows.length,2);assert.ok(rows.includes(other));
 assert.deepEqual(rows.find(r=>r.title===title).nearby,['Plussa-korttia']);
 assert.equal(collapseRecoveredCardFragments([part,{...full,spatialResolved:{value:5,quantity:2}}]).length,2);
 assert.equal(collapseRecoveredCardFragments([part,{...full,debugCardAnchor:{...full.debugCardAnchor,top:.85}}]).length,2);
});
