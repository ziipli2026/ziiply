require('./recipe-audit-runtime.cjs');
const core=require('../src/app/components/ziiply/justiina/recipeCore.ts');
const {recipeProductCompatible}=require('../src/app/components/ziiply/justiina/recipeSearch.ts');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const ingredients=["300 g naudanpaistia","1 rkl öljyä","1 rkl margariinia","2 dl vettä","1/2 tl suolaa","1/2 tl chilipippuria","3 rkl tomaattisosetta","2 valkosipulinkynttä","2 sipulia","1 paprika","1 tlk tomaattimurskaa","1 tlk (420 g) valkoisia papuja"];
const draft=core.parseRecipeText('CHILI CON CARNE\nAinekset:\n'+ingredients.join('\n'));
assert.equal(draft.ingredients.length,ingredients.length,'All 12 ingredient lines must parse');
const plan=core.prepareRecipeSearch(draft.ingredients,draft.instructions,'CHILI CON CARNE');
assert.equal(plan.items.length,11,'Water must not become a purchased grocery');
assert.ok(plan.items.some(i=>i.name.includes('valkoisia papuja')&&i.amount===420&&i.unit==='g'),'Bean can size must be 420g');
// Deterministic ingredient/product checks run regardless of beta login availability.
assert.equal(recipeProductCompatible('öljyä',{name:'Keiju rypsiöljy 1 l'}),true,'Ordinary cooking oil must be allowed');
assert.equal(recipeProductCompatible('paprika',{name:'Paprika punainen 1 kpl'}),true,'Fresh whole paprika must be allowed');
assert.equal(recipeProductCompatible('paprika',{name:'Paprikasipsi 150 g'}),false,'Paprika-flavored snacks must be excluded');
assert.equal(recipeProductCompatible('naudanpaistia',{name:'Hau-Hau koiranruoka naudanpaisti 400 g'}),false,'Pet food must not match beef');
const mode=process.argv[2]||'mobile';
const base=process.env.RECIPE_AUDIT_BASE||'https://beta.ziiply.fi';
const report={mode,base,sourceCommit:'2fe6a1fabc06b5afcd8470eb7f903f9ff15bd1a7',title:draft.title,inputIngredients:ingredients,parsed:draft.ingredients,steps:plan.items.map((x,i)=>({step:i+1,ingredient:x,chainResults:[]})),errors:[],accessBlocked:false,liveStatus:'pending',unitChecks:'passed'};
const {recipeProductRejectionReason}=require('../src/app/components/ziiply/justiina/recipeSearch.ts');
const {recipeCoverageQueries}=require('../src/app/components/ziiply/justiina/recipeSearchCoverage.ts');
const {getNormalSearchQueries}=require('../src/app/components/ziiply/ziiplyCore.ts');
(async()=>{
 const token=process.env.ZIIPLY_BETA_TEST_SESSION;
 if(new URL(base).hostname==='beta.ziiply.fi'&&(!token||! /^[A-Za-z0-9_-]{43}$/.test(token))) {report.accessBlocked=true;report.errors.push({kind:'missing_beta_test_session'});}
 else for(const step of report.steps){
  const i=step.ingredient;
  const normal=getNormalSearchQueries(i.searchTerm);
  const queries=[...new Set([i.searchTerm,...recipeCoverageQueries(i.searchTerm,i,normal),...normal])].slice(0,8);
  for(const [chain,store,storeName] of [['s',292,'Prisma Hyvinkää'],['k',3221,'']]){
   for(const query of queries){
    try{
     const res=await fetch(base+'/api/'+chain+'-products?'+new URLSearchParams({search:query,store:String(store),storeName,recipeIngredient:i.name}),{redirect:'error',signal:AbortSignal.timeout(35000),headers:{Accept:'application/json',...(new URL(base).hostname==='beta.ziiply.fi'&&token?{Cookie:'__Host-ziiply_beta='+token}:{})}});
     if(!res.ok){report.errors.push({ingredient:i.name,chain,query,status:res.status});if([401,403].includes(res.status)){report.accessBlocked=true;break;}continue;}
     const body=await res.json();
     const products=[body.items,body.products,body.results,body].find(Array.isArray);
     if(!products){report.errors.push({ingredient:i.name,chain,query,kind:'unexpected_response_shape',keys:Object.keys(body)});continue;}
     const rows=products.map(p=>({name:p.name||p.title,price:p.price??p.priceCents??null,category:p.category,reason:recipeProductCompatible(i.name,p,i)?null:'not_compatible'}));
     step.chainResults.push({chain,query,rawCount:rows.length,acceptedCount:rows.filter(p=>!p.reason).length,accepted:rows.filter(p=>!p.reason),rejected:rows.filter(p=>p.reason)});
    }catch(e){report.errors.push({ingredient:i.name,chain,query,kind:'fetch_failed',message:String(e)});}
   }
   if(report.accessBlocked)break;
  }
  if(report.accessBlocked)break;
 }
 report.missing=report.steps.filter(s=>!s.chainResults.some(r=>r.acceptedCount>0)).map(s=>({ingredient:s.ingredient.name,searchTerm:s.ingredient.searchTerm,raw:s.chainResults.reduce((n,r)=>n+r.rawCount,0),reason:s.chainResults.length?'no_accepted_products':'not_verified'}));
 report.liveStatus=report.accessBlocked?'blocked':report.missing.length?'failed':'completed';
 fs.mkdirSync('chili-audit-output',{recursive:true});
 fs.writeFileSync('chili-audit-output/'+mode+'.json',JSON.stringify(report,null,2));
 console.log(JSON.stringify({mode,liveStatus:report.liveStatus,steps:report.steps.map(s=>{const matches=[...new Set(s.chainResults.flatMap(r=>r.accepted.map(p=>p.name)))];return {ingredient:s.ingredient.name,status:matches.length?'found':s.chainResults.length?'not_found':'not_verified',count:matches.length,example:matches[0]||null}}),errors:report.errors},null,2));
 if(report.liveStatus!=='completed')process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});
