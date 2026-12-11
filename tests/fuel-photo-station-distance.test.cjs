const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
function compile(source,require){const exports={};vm.runInNewContext(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports,require,Date,JSON,console,process});return exports;}
const photo=compile(fs.readFileSync('src/lib/fuelPhoto.ts','utf8'),()=>{});
const gps={lat:61.43472222222222,lon:26.596527777777776,accuracy:0};
const evidence={photoGps:gps,deviceGps:null,photoTime:null,captureTime:null};
const near={latitude:61.43491,longitude:26.59569},far={latitude:61.44149,longitude:26.68029};
assert.equal(photo.validateFuelStationLocation('offline',evidence,near).ok,false,'legacy zero EXIF precision requires explicit station selection');
assert.equal(photo.validateFuelStationLocation('offline',evidence,near,true).ok,true);
assert.equal(photo.identifyFuelPhotoStation([{id:'1',name:'ABC',chain:'ABC',...near}],gps,'ABC',false),'');
const unknown={...gps,accuracy:null};
assert.equal(photo.validPhotoLocation(unknown),true);
assert.equal(photo.validateFuelStationLocation('offline',{...evidence,photoGps:unknown},near).ok,false);
assert.equal(photo.validateFuelStationLocation('offline',{...evidence,photoGps:unknown},near,true).ok,true);
const device={...gps,accuracy:8};
assert.equal(photo.fuelPhotoEvidenceLocation('online',{...evidence,photoGps:unknown,deviceGps:device}),device);
assert.equal(photo.fuelPhotoEvidenceLocation('offline',{...evidence,photoGps:unknown,deviceGps:device}),unknown);
assert.equal(photo.identifyFuelPhotoStation([{id:'1',name:'ABC',chain:'ABC',...near}],device,'ABC',false),'','49m station must not auto-select beyond 30m even with matching OCR');
assert.equal(photo.validateFuelStationLocation('offline',evidence,far).ok,false);
assert.equal(photo.validateFuelStationLocation('offline',{...evidence,photoGps:null},near).ok,false);
assert.equal(photo.validateFuelStationLocation('offline',{...evidence,photoGps:{...gps,accuracy:2000}},near).ok,false);
assert.equal(photo.validateFuelStationLocation('online',{...evidence,deviceGps:{lat:far.latitude,lon:far.longitude,accuracy:10}},near).ok,false);
assert.equal(photo.validateFuelStationLocation('manual',{...evidence,photoGps:null},far).ok,true);
(async()=>{
 for(const path of ['src/app/api/fuel/reports/route.ts'])for(const confirmed of [false,true]){
  let writes=0;
  const sql=async(strings,...values)=>{const q=strings.join('?');if(q.includes('current_setting'))return [{id:'test'}];if(q.includes('FROM ziiply_fuel_stations'))return [{...far,source:'neste-official',source_station_id:1}];if(/INSERT|UPDATE/.test(q))writes++;return [];};
  const {POST}=compile(fs.readFileSync(path,'utf8'),n=>n==='next/server'?{NextResponse:{json:(body,options)=>({body,status:options?.status||200})}}:n==='@neondatabase/serverless'?{neon:()=>sql}:n.endsWith('fuelDatabase')?{fuelDatabaseConfig:()=>({connection:'test',expectedBranch:'test'})}:n.endsWith('fuelPhotoLearning')?{recordFuelPhotoCorrection:async()=>{}}:photo);
  const body={confirmed:true,id:'00000000-0000-4000-8000-000000000001',stationId:1,prices:{diesel:2.499},observedAt:new Date(Date.now()-60000).toISOString(),photo:'data:image/jpeg;base64,AA==',mode:'offline',timeSource:'photo_exif',locationSource:'photo_exif',gps,evidence,stationSelectedManually:true,conflictConfirmed:confirmed};
  const r=await POST({headers:{get:k=>k==='origin'?'https://ziiply.vercel.app':null},nextUrl:{origin:'https://ziiply.vercel.app'},text:async()=>JSON.stringify(body)});
  assert.equal(r.status,409,path+' must reject a station 4.5 km away even with confirmation');assert.equal(writes,0,'rejection must happen before report, observation or learning writes');
 }
 const emptyEvidence={photoGps:null,deviceGps:null,photoTime:null,captureTime:null};
 for(const mode of ['online','offline'])for(const selected of [false,true]){
  const writes=[];
  const sql=async(strings,...values)=>{
   const query=strings.join('?');
   if(query.includes('current_setting'))return [{id:'test'}];
   if(query.includes('FROM ziiply_fuel_stations'))return [{...near,source:'neste-official',source_station_id:1}];
   if(/INSERT|UPDATE/.test(query))writes.push({query,values});
   return query.includes('INSERT INTO ziiply_user_fuel_reports')?[{id:'test'}]:[];
  };
  const {POST}=compile(fs.readFileSync('src/app/api/fuel/reports/route.ts','utf8'),name=>{
   if(name==='next/server')return {NextResponse:{json:(body,options)=>({body,status:options?.status||200})}};
   if(name==='@neondatabase/serverless')return {neon:()=>sql};
   if(name.endsWith('fuelDatabase'))return {fuelDatabaseConfig:()=>({connection:'test',expectedBranch:'test'})};
   if(name.endsWith('fuelPhotoLearning'))return {recordFuelPhotoCorrection:async()=>assert.fail('Unverified station must not train OCR')};
   return photo;
  });
  const image=process.env.FUEL_TEST_PHOTO?fs.readFileSync(process.env.FUEL_TEST_PHOTO).toString('base64'):'AA==';
  const body={confirmed:true,id:'00000000-0000-4000-8000-000000000001',stationId:1,prices:{diesel:2.414,price98:2.104},observedAt:new Date(Date.now()-60000).toISOString(),photo:'data:image/jpeg;base64,'+image,mode,timeSource:'manual',locationSource:'manual',gps:null,evidence:emptyEvidence,stationSelectedManually:selected};
  const origin='https://ziiply.vercel.app';
  const response=await POST({headers:{get:key=>key==='origin'?origin:null},nextUrl:{origin},text:async()=>JSON.stringify(body)});
  assert.equal(response.status,selected?200:409);
  if(selected){
   assert.equal(response.body.status,'pending_review');
   assert.equal(response.body.published.length,0);
   assert.equal(writes.length,2);
   assert.match(writes[0].query,/INSERT INTO ziiply_user_fuel_reports/);
   assert.equal(JSON.parse(writes[0].values.at(-1)).requiresLocationReview,true);
   assert.match(writes[1].query,/UPDATE ziiply_user_fuel_reports/);
  }else assert.equal(writes.length,0);
 }
 console.log('PASS: distance validation and manual station selection without GPS, pending review only');
})().catch(e=>{console.error(e);process.exitCode=1});
