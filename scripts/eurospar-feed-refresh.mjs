#!/usr/bin/env node
import {readFileSync,writeFileSync,mkdtempSync,rmSync,readdirSync,existsSync,mkdirSync,copyFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,dirname,basename} from "node:path";
import {spawnSync} from "node:child_process";

const edition=process.argv[2] ?? "eurospar";
if(!["eurospar","tokmanni"].includes(edition)) throw new Error("Unknown leaflet edition: "+edition);
const tokmanni=edition==="tokmanni";
const FEED="src/app/components/ziiply/offerSearch/providers/"+(tokmanni?"tokmanni-food-leaflet.json":"eurospar-feed.json");
const HUB="https://www.tokmanni.fi/tarjouslehti";
const oldFeed=JSON.parse(readFileSync(FEED,"utf8"));
const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Helsinki",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());

// Retry transient network/HTTP failures; each attempt gets a fresh timeout.
async function fetchPublisher(url,options={}){
 let last;
 for(let attempt=0;attempt<3;attempt++){
  try{
   const response=await fetch(url,{...options,signal:AbortSignal.timeout(60000)});
   if(response.ok||![408,429,500,502,503,504].includes(response.status)||attempt===2)return response;
   await response.body?.cancel();
   last=new Error('Publisher HTTP '+response.status);
  }catch(error){last=error;if(attempt===2)throw error;}
  await new Promise(resolve=>setTimeout(resolve,1000*(attempt+1)));
 }
 throw last;
}

const response=await fetchPublisher(HUB,{headers:{accept:"text/html,application/xhtml+xml","accept-language":"fi-FI,fi;q=0.9","user-agent":"Ziiply/1.0"},signal:AbortSignal.timeout(20000)});
if(!response.ok) throw new Error("Tokmanni leaflet hub HTTP "+response.status);
const html=await response.text();

const iframeMatches=[...html.matchAll(/<iframe\b[^>]*src=["']([^"']+)["'][^>]*>/gi)].map(m=>m[1]);
const eurosparFrame=iframeMatches.find(value=>{
  const url=new URL(value,HUB);
  return url.protocol==="https:"&&url.hostname==="tarjoussanomat.tokmanni.fi"&&
    (tokmanni ? /^\/ruokasanomat\//i : /^\/eurospar-ruokasanomat\//i).test(url.pathname);
})??null;
const frameResponse=eurosparFrame?await fetchPublisher(new URL(eurosparFrame,HUB),{headers:{"user-agent":"Ziiply/1.0"},signal:AbortSignal.timeout(20000)}):null;
const frameHtml=frameResponse?.ok?await frameResponse.text():"";
function decodeHtml(s){return s.replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&#(\d+);/g,(_,n)=>String.fromCharCode(Number(n)));}
function stripTags(s){return decodeHtml(s.replace(/<br\s*\/?>/gi,"\n").replace(/<[^>]+>/g," ")).replace(/\r/g,"").replace(/[ \t]+/g," ").replace(/\n[ \t]+/g,"\n").trim();}
function isoDate(d,m,y){return String(y).padStart(4,"0")+"-"+String(m).padStart(2,"0")+"-"+String(d).padStart(2,"0");}

const imageUrls=[...new Set([...frameHtml.matchAll(/"(?:normalImage|zoomImage|image)(?:Url|Path)"\\s*:\\s*"([^"]+)"/gi)].map(m=>m[1]).filter(x=>/^https?:/i.test(x)))].slice(0,30);
const seoEscaped=frameHtml.match(/\\\\\"seoPageText\\\\\"\s*:\s*\\\\\"([\\s\\S]*?)\\\\\"\s*,\\\\\"metaDescription/i)?.[1]??"";
const seoRaw=seoEscaped || (frameHtml.match(/["']seoPageText["']\s*:\s*["']([\s\S]*?)["']\s*[,}]/i)?.[1] ?? frameHtml.match(/seoPageText[^>]*>([\s\S]*?)<\//i)?.[1] ?? "");
const seoText=stripTags(seoRaw.replace(/\\\\n/g,"\n").replace(/\\\\u003[cC]/g,"<").replace(/\\\\u003[eE]/g,">").replace(/\\\\\"/g,'"').replace(/\\\\\\\\/g,"\\"));
// Use the same PDF download route as the publisher's iPaper viewer.
// Flat SEO text has no reliable spatial price ownership.
const paperUrl=frameHtml.match(/"paperCompleteUrl"\s*:\s*"([^"]+)"/)?.[1];
if(!paperUrl) throw new Error("Publisher PDF download origin missing");
const downloadUrl=new URL("GetPDF.ashx",paperUrl);
if(downloadUrl.protocol!=="https:" || downloadUrl.hostname!=="tarjoussanomat.tokmanni.fi") throw new Error("Unexpected EUROSPAR PDF origin");
const pdfResponse=await fetchPublisher(downloadUrl,{method:"POST",body:new URLSearchParams({pageNumbers:""}),redirect:"follow",signal:AbortSignal.timeout(60000)});
if(!pdfResponse.ok) throw new Error("EUROSPAR PDF HTTP "+pdfResponse.status);
const pdf=Buffer.from(await pdfResponse.arrayBuffer());
if(pdf.length>32*1024*1024 || pdf.subarray(0,5).toString()!=="%PDF-") throw new Error("Invalid publisher PDF");
const folder=mkdtempSync(join(tmpdir(),"eurospar-pdf-"));
let parsed;
try{
 const filename=join(folder,"leaflet.pdf");writeFileSync(filename,pdf);
 const result=spawnSync("python",["scripts/eurospar-pdf-parser.py",filename,edition],{encoding:"utf8",timeout:60000,maxBuffer:8*1024*1024});
 if(result.status!==0) throw new Error("EUROSPAR spatial PDF parse failed: "+result.stderr);
 parsed=JSON.parse(result.stdout);
}finally{rmSync(folder,{recursive:true,force:true});}
const {issue,validity,stores:storeNames,offers:parsedOffers}=parsed;
const seoIssueMatch=seoText.match(/\b(\d{1,2}(?:\s*[-–]\s*\d{1,2})?)\/(?:20)?(\d{2})\b/);
const seoIssue=seoIssueMatch?seoIssueMatch[1].replace(/\s+/g,"").replace("–","-")+"/"+seoIssueMatch[2]:null;
if(seoIssue && seoIssue!==issue) throw new Error("Publisher HTML/PDF issue mismatch");
const storeHits=storeNames.filter(x=>seoText.toLocaleLowerCase("fi").includes(x.toLocaleLowerCase("fi")));
const priceTokens=[...seoText.matchAll(/\b\d{1,3}[,.]\d{2}\b/g)].map(m=>m[0]);
const parseErrors=parsedOffers.filter(x=>!minimumPriceCoverage([x])||x.name.length<5||x.offerPrice>100);
const uniqueOffers=new Set(parsedOffers.map(x=>JSON.stringify([x.name,x.validFrom,x.validTo])));
const validityActive=Boolean(validity?.from <= today && today <= validity?.to);
const previousIssue=String(oldFeed?.issue??"");
const previousOfferCount=Array.isArray(oldFeed?.offers)?oldFeed.offers.length:0;
// Tokmanni and EUROSPAR are separate publications. Issue numbers are not unique.
// Only compare EUROSPAR editions when both their issue and validity period match.
const sameIssue=Boolean(issue && previousIssue && issue===previousIssue
  && validity?.from===oldFeed?.validity?.from
  && validity?.to===oldFeed?.validity?.to);
const samePdf=sameIssue&&oldFeed.offers[0]?.sourceEvidence?.pdfSha256===parsedOffers[0]?.sourceEvidence?.pdfSha256;
const alreadyPublished=samePdf&&oldFeed.healthy===true&&minimumPriceCoverage(oldFeed.offers);
function minimumPriceCoverage(offers){
  return offers.length>0&&offers.every(offer=>offer.name&&offer.validFrom&&offer.validTo&&(Number(offer.offerPrice)>0||
    (offer.campaignType==="campaign"&&offer.offerPrice===null&&offer.discountPercent>0&&offer.discountPercent<=100)));
}
const isCurrentOrNewer=!oldFeed.validity?.from||validity.from>=oldFeed.validity.from;
const minimumOfferCount=sameIssue
  ? previousOfferCount
  : 5;
const coverageHealthy=parsedOffers.length>=minimumOfferCount;

const digest=parsedOffers[0]?.sourceEvidence?.pdfSha256;
const staticPrefix=`/food-leaflet-images/${edition}/${digest}/`;
const imagePathPattern=new RegExp(`^/food-leaflet-images/${edition}/[a-f0-9]{64}/[a-f0-9]{24}\\.jpg$`);
const imageOutput=edition+"-feed-images";
const curatedImages=new Set();
for(const name of readdirSync(dirname(FEED))){
  if(!name.startsWith(edition+"-")||!/-images(?:-\d+)?\.json$/.test(name))continue;
  const manifest=JSON.parse(readFileSync(join(dirname(FEED),name),"utf8"));
  if(manifest.pdfSha256===digest)for(const id of Object.keys(manifest.images))curatedImages.add(id);
}
const readyImage=row=>curatedImages.has(row.id)||(
  typeof row.publisherImagePath==="string"&&row.publisherImagePath.startsWith(staticPrefix)
  &&imagePathPattern.test(row.publisherImagePath)&&existsSync("public"+row.publisherImagePath)
);
const candidate={
  schemaVersion:1,
  generatedAt:new Date().toISOString(),
  dateFi:today,
  source:{hub:HUB,frame:eurosparFrame,http:frameResponse?.status??null},
  previous:{issue:String(oldFeed?.issue??""),from:String(oldFeed?.validity?.from??""),to:String(oldFeed?.validity?.to??""),offers:Array.isArray(oldFeed?.offers)?oldFeed.offers.length:0},
  discovery:{
    hubHttp:response.status,
    frameFound:Boolean(eurosparFrame),
    frameBytes:frameHtml.length,
    hasPrice:/\b\d+[,.]\d{2}\b/.test(frameHtml),
    hasValidity:/\b\d{1,2}[.\/]\d{1,2}[.\/]?(?:20\d{2})?\b/.test(frameHtml),
    jsonUrls:[...new Set([...frameHtml.matchAll(/https?:[^"'\\s<>]+\.json(?:\?[^"'\\s<>]*)?/gi)].map(m=>m[0]))].slice(0,20),
    priceSamples:[...frameHtml.matchAll(/.{0,100}\b\d+[,.]\d{2}\b.{0,160}/gi)].map(m=>m[0].replace(/\s+/g," ").trim()).slice(0,20),
    dateSamples:[...frameHtml.matchAll(/.{0,100}\b\d{1,2}[.\/]\d{1,2}[.\/]?(?:20\d{2})?\b.{0,160}/gi)].map(m=>m[0].replace(/\s+/g," ").trim()).slice(0,20),
    imageUrls,
    scriptSources:[...frameHtml.matchAll(/<script\b[^>]*src=["']([^"']+)["'][^>]*>/gi)].map(m=>m[1]).slice(0,30),
    dataAttributes:[...frameHtml.matchAll(/\bdata-[a-z0-9_-]+=["']([^"']{1,300})["']/gi)].map(m=>m[0]).slice(0,40)
  },
  validation:{
    previousIssue,
    previousOfferCount,
    sameIssue,
    samePublication:sameIssue,
    alreadyPublished,
    isCurrentOrNewer,
    minimumOfferCount,
    parsedOfferCount:parsedOffers.length,
    coverageHealthy,
    uniqueOffers:uniqueOffers.size,
    parseErrors:parseErrors.length
  },
  ready:Boolean(isCurrentOrNewer&&validityActive&&(alreadyPublished||(parsedOffers.length>=5&&storeNames.length>=1&&coverageHealthy&&uniqueOffers.size===parsedOffers.length&&parseErrors.length===0))),
  reason:parseErrors.length===0&&coverageHealthy&&uniqueOffers.size===parsedOffers.length&&validityActive
    ?"EUROSPAR publication parsed with healthy coverage; candidate can be promoted after validation."
    :"EUROSPAR validation failed: "+JSON.stringify({issue,validityActive,coverageHealthy,uniqueOffers:uniqueOffers.size,parsedOffers:parsedOffers.length,parseErrors:parseErrors.length})
};

if(candidate.ready){
  const generated=alreadyPublished?oldFeed:{
    schemaVersion:1,issue,validity,stores:storeNames,healthy:true,
    ...(tokmanni?{sourceUrl:new URL(paperUrl).href}:{}),
    offers:parsedOffers,
  };
  rmSync(imageOutput,{recursive:true,force:true});
  const missing=generated.offers.filter(row=>!readyImage(row));
  if(missing.length){
    const assetsFolder=mkdtempSync(join(tmpdir(),"food-leaflet-images-"));
    try{
      const filename=join(assetsFolder,"leaflet.pdf");
      const parsedFile=join(assetsFolder,"parsed.json");
      writeFileSync(filename,pdf);
      writeFileSync(parsedFile,JSON.stringify(parsed));
      const result=spawnSync("python",["scripts/render-food-leaflet-images.py",filename,parsedFile,edition,imageOutput],{encoding:"utf8",timeout:60000});
      if(result.status!==0) throw new Error(result.stderr||String(result.error));
      const rendered=JSON.parse(result.stdout);
      const campaignKey=row=>JSON.stringify([row.page,row.discountPercent,row.validFrom,row.validTo]);
      const campaignPaths=new Map(parsedOffers.filter(row=>row.campaignType==="campaign").map(row=>[campaignKey(row),rendered.paths[row.id]]));
      for(const row of missing){
        const path=rendered.paths[row.id]??(row.campaignType==="campaign"?campaignPaths.get(campaignKey(row)):undefined);
        if(path&&path.startsWith(staticPrefix)&&imagePathPattern.test(path))row.publisherImagePath=path;
      }
      const referenced=new Set(generated.offers.map(row=>row.publisherImagePath).filter(path=>typeof path==="string"&&path.startsWith(staticPrefix)&&imagePathPattern.test(path)));
      const outputFolder=join(imageOutput,digest);
      for(const path of referenced){
        const target=join(outputFolder,basename(path));
        if(!existsSync(target)&&existsSync("public"+path)){
          mkdirSync(outputFolder,{recursive:true});
          copyFileSync("public"+path,target);
        }
      }
      for(const name of existsSync(outputFolder)?readdirSync(outputFolder):[]){
        if(!referenced.has(staticPrefix+name))rmSync(join(outputFolder,name));
      }
      for(const row of generated.offers){
        const path=row.publisherImagePath;
        if(typeof path==="string"&&path.startsWith(staticPrefix)&&!existsSync(join(outputFolder,basename(path)))){
          delete row.publisherImagePath;
        }
      }
      candidate.images={
        total:generated.offers.length,
        missing:generated.offers.filter(row=>!readyImage(row)&&!referenced.has(row.publisherImagePath)).map(row=>row.id),
      };
      if(candidate.images.missing.length)console.warn("Publisher images pending:",candidate.images.missing.join(", "));
    }catch(error){
      candidate.images={total:generated.offers.length,missing:missing.map(row=>row.id),error:String(error).slice(-2000)};
      rmSync(imageOutput,{recursive:true,force:true});
      for(const row of missing){
        if(row.publisherImagePath?.startsWith(staticPrefix)&&!existsSync("public"+row.publisherImagePath))delete row.publisherImagePath;
      }
      console.warn("Publisher image rendering failed:",candidate.images.error);
    }finally{
      rmSync(assetsFolder,{recursive:true,force:true});
    }
  }else{
    candidate.images={total:generated.offers.length,missing:[]};
  }
  writeFileSync(edition+"-feed.generated.json",JSON.stringify(generated,null,2)+"\n");
}else{
  console.error("EUROSPAR candidate not promoted: "+candidate.reason);
}
writeFileSync(edition+"-feed-candidate.json",JSON.stringify(candidate,null,2));
console.log(JSON.stringify(candidate,null,2));

if(!candidate.ready||!candidate.discovery.frameFound||candidate.source.http!==200){
  console.error("EUROSPAR publication frame missing or unhealthy.");
  process.exitCode=1;
}
