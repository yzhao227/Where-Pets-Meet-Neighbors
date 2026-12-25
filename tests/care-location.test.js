'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createSession}=require('../preview/care-session'),seed=require('../miniprogram/data/seed'),{createDemoService}=require('../miniprogram/services/demo');
const {VERSION}=require('../miniprogram/services/care-terms'),{decorate}=require('../miniprogram/services/market-view');
async function fixture(){const data=new Map(),s=createSession({storage:{getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)},seed,now:()=>Date.parse('2026-12-24T04:00:00Z')});await s.initialize(createDemoService);const api=createDemoService(s.platform,{now:s.now});await api.call('submitMarketOwner',require('./helpers/owner-fixture'));return {s,call:(role,action,p)=>{s.switchRole(role);return api.call(action,p);}};}
test('care street is required, saved, displayed and searchable without inventing historical locations',async()=>{
 const {s,call}=await fixture(),{price,...form}=s.form();
 const p={...form,street:' 莘庄镇 ',kind:'care',photoTickets:[s.samplePhoto()],petType:'cat',serviceType:'feed',priceCents:6000,accepted:true,consentVersion:VERSION,requestId:'street-publish'};
 for(const street of [undefined,'',' ',42,'街'.repeat(41)])await assert.rejects(call('owner','createMarketListing',{...p,street}),{code:'INVALID_INPUT'});
 const row=(await call('owner','createMarketListing',p)).item;
 assert.equal(row.street,'莘庄镇');assert.equal(decorate(row).locationText,'上海 · 闵行区 · 莘庄镇');
 await call('reviewer','reviewMarketListing',{id:row.id,decision:'approved',confirmed:true});
 assert.equal((await call('carer','listMarket',{kind:'care',query:'莘庄镇'})).items[0].street,'莘庄镇');
 assert.equal((await call('carer','listMarket',{kind:'care',query:'七宝镇'})).items.length,0);
 assert.equal((await call('carer','getMarketListing',{id:row.id})).item.street,'莘庄镇');
 assert.equal(decorate({kind:'care',city:'上海',district:'闵行区'}).locationText,'上海 · 闵行区');
 assert.equal(decorate({kind:'adoption',city:'上海',district:'徐汇区',street:'不应显示'}).locationText,'上海 · 徐汇区');
});

test('care requires a pet introduction and an owned approved photo; missing photos cannot publish',async()=>{
 const {s,call}=await fixture(),{price,...form}=s.form(),p={...form,kind:'care',petType:'cat',serviceType:'feed',priceCents:6000,accepted:true,consentVersion:VERSION,requestId:'care-pet-materials'};
 await assert.rejects(call('owner','createMarketListing',p),{code:'INVALID_INPUT'});
 const ticket=s.samplePhoto();
 await assert.rejects(call('owner','createMarketListing',{...p,photoTickets:[ticket],petIntroduction:''}),{code:'INVALID_INPUT'});
 s.switchRole('carer');const foreign=s.samplePhoto();
 await assert.rejects(call('owner','createMarketListing',{...p,photoTickets:[foreign]}),{code:'UPLOAD_UNAVAILABLE'});
 const row=(await call('owner','createMarketListing',{...p,photoTickets:[ticket]})).item;
 assert.equal(row.petIntroduction,form.petIntroduction);assert.deepEqual(row.photos,['/assets/story-cat.png']);
});
