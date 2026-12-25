'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createSession}=require('../preview/care-session'),seed=require('../miniprogram/data/seed'),{createDemoService}=require('../miniprogram/services/demo');
const {photo}=require('./helpers/carer-fixture');
const registration={phone:'13800000000',identityPhotos:{front:photo,back:photo},accepted:true,consentVersion:'care-owner-2026-12-24-v1',requestId:'owner-register-1',revision:0};
async function fixture(){const map=new Map(),storage={getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v)},s=createSession({storage,seed,now:()=>Date.parse('2026-12-24T04:00:00Z')});await s.initialize(createDemoService);const api=createDemoService(s.platform,{now:s.now});return {s,storage,call:(role,a,p)=>{s.switchRole(role);return api.call(a,p);}};}
function task(s){const {price,...form}=s.form();return {...form,kind:'care',petType:'cat',serviceType:'feed',priceCents:6000,accepted:true,consentVersion:require('../miniprogram/services/care-terms').VERSION,photoTickets:[s.samplePhoto()],requestId:'owner-publish'};}
test('owner registration is required by domain, private, idempotent and never identity verification',async()=>{
 const f=await fixture(),p=task(f.s);await assert.rejects(f.call('owner','createMarketListing',p),{code:'OWNER_REGISTRATION_REQUIRED'});
 const row=(await f.call('owner','submitMarketOwner',registration)).owner;
 assert.equal(row.identityStatus,'unverified');assert.equal(row.phoneStatus,'unverified');assert.equal(row.status,'registered');
 assert.deepEqual((await f.call('owner','submitMarketOwner',registration)).owner,row);
 for(const role of ['carer','reviewer'])assert.equal((await f.call(role,'getMarketOwner',{id:f.s.userId('owner')})).owner,null);
 const listing=(await f.call('owner','createMarketListing',p)).item;
 await f.call('reviewer','reviewMarketListing',{id:listing.id,decision:'approved',confirmed:true});
 for(const role of ['owner','carer','reviewer'])assert.doesNotMatch(JSON.stringify(await f.call(role,'getMarketListing',{id:listing.id})),/13800000000|identityPhotos|data:image/);
 assert.doesNotMatch(f.s.exportReport(),/13800000000|identityPhotos|data:image/);
 await f.call('owner','deleteAccount');assert.equal((f.s.platform.getStorageSync('youban.demo.v1').market_owners||[]).length,0);
});
test('only valid phone and both image sides plus explicit material consent are accepted',async()=>{
 const f=await fixture();for(const patch of [{phone:''},{phone:'123'},{identityPhotos:{front:photo}},{identityPhotos:{front:'https://example.invalid/id',back:photo}},{accepted:false},{realName:'额外资料'},{userId:'someone-else'}])await assert.rejects(f.call('owner','submitMarketOwner',{...registration,...patch}),{code:'INVALID_INPUT'});
 await assert.rejects(f.call('owner','submitMarketOwner',{...registration,consentVersion:'old'}),{code:'AGREEMENT_CHANGED'});
 assert.equal((await f.call('owner','getMarketOwner')).owner,null);
});
test('owner registration survives reload, rejects stale replacement and failed storage never reports success',async()=>{
 const f=await fixture();await f.call('owner','submitMarketOwner',registration);
 await assert.rejects(f.call('owner','submitMarketOwner',{...registration,requestId:'replacement-1',phone:'13900000000'}),{code:'CONFLICT'});
 await assert.rejects(f.call('owner','submitMarketOwner',{...registration,phone:'13900000000'}),{code:'IDEMPOTENCY_CONFLICT'});
 const next={...registration,requestId:'replacement-2',phone:'13900000000',revision:1};await f.call('owner','submitMarketOwner',next);
 const api=createDemoService(f.s.platform,{now:f.s.now});assert.equal((await api.call('getMarketOwner')).owner.phone,'13900000000');
 f.storage.setItem=()=>{throw Error('quota');};await assert.rejects(api.call('submitMarketOwner',{...next,requestId:'replacement-3',revision:2}),/未保存/);
 f.storage.setItem=()=>{};assert.equal((await api.call('getMarketOwner')).owner.revision,2);
});

test('registration is bound to account lifecycle and cannot be enabled in cloud by payload flags',()=>{
 const {createMarketEngine,TABLES}=require('../miniprogram/services/market-engine'),{driveSync}=require('../miniprogram/services/place-engine');
 const data=Object.fromEntries(TABLES.map(k=>[k,new Map()])),store={get:(t,id)=>data[t].get(id)||null,set:(t,id,r)=>data[t].set(id,r)};
 const engine=createMarketEngine({careEnabled:true}),ctx={userId:'owner',lifecycleId:'first-life',demo:true};
 driveSync(engine.execute('submitMarketOwner',registration,ctx),store);
 assert.equal(driveSync(engine.execute('getMarketOwner',{}, {...ctx,lifecycleId:'new-life'}),store).owner,null);
 const newRow=driveSync(engine.execute('submitMarketOwner',registration,{...ctx,lifecycleId:'new-life'}),store).owner;assert.equal(newRow.revision,1);
 for(const careEnabled of [true,false])assert.throws(()=>driveSync(createMarketEngine({careEnabled}).execute('submitMarketOwner',registration,{userId:'owner',demo:false}),store),{code:'CARE_UNAVAILABLE'});
});

test('one owner registration is reused by later feed and walk tasks after reopening the service',async()=>{
 const f=await fixture();await f.call('owner','submitMarketOwner',registration);
 const first=(await f.call('owner','createMarketListing',task(f.s))).item;
 const api=createDemoService(f.s.platform,{now:f.s.now}),second={...task(f.s),requestId:'second-walk-task',petType:'dog',serviceType:'walk',serviceTasks:['walk','water']};
 const next=(await api.call('createMarketListing',second)).item;
 assert.notEqual(first.id,next.id);assert.equal(next.serviceType,'walk');
 const rows=f.s.platform.getStorageSync('youban.demo.v1').market_owners;assert.equal(rows.length,1);assert.equal(rows[0].revision,1);
 assert.deepEqual((await api.call('getMarketOwner')).owner.consentReceipt,(await f.call('owner','getMarketOwner')).owner.consentReceipt);
});
