'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createSession,nextStep}=require('../preview/care-session'),{createDemoService}=require('../miniprogram/services/demo'),seed=require('../miniprogram/data/seed');
const {application,review}=require('./helpers/carer-fixture'),{exit}=require('./helpers/care-safety-fixture');
async function fixture(){const data=new Map(),s=createSession({storage:{getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)},seed,now:()=>Date.parse('2026-12-24T04:00:00Z')});await s.initialize(createDemoService);const api=createDemoService(s.platform,{now:s.now}),call=(role,a,p)=>{s.switchRole(role);return api.call(a,p);};await call('owner','submitMarketOwner',require('./helpers/owner-fixture'));return {s,call};}
function payload(s){const {price,...form}=s.form();return {...form,kind:'care',petType:'cat',serviceType:'feed',serviceVisits:2,serviceTasks:['feed','water'],priceCents:6000,accepted:true,consentVersion:require('../miniprogram/services/care-terms').VERSION,photoTickets:[s.samplePhoto()],requestId:'publish-service-items'};}
test('publishing requires explicit service items and count, with no handover steps before actual visits',async()=>{
 const {s,call}=await fixture(),p=payload(s);
 for(const patch of [{serviceVisits:0},{serviceVisits:11},{serviceVisits:undefined},{serviceTasks:[]},{serviceTasks:['walk']},{serviceTasks:['feed','walk']}])await assert.rejects(call('owner','createMarketListing',{...p,...patch}),{code:'INVALID_INPUT'});
 const id=(await call('owner','createMarketListing',p)).item.id;await call('reviewer','reviewMarketListing',{id,decision:'approved',confirmed:true});
 const visible=(await call('carer','getMarketListing',{id})).item;assert.equal(visible.serviceVisits,2);assert.deepEqual(visible.serviceTasks,['feed','water']);
 await call('carer','submitMarketCarer',application);await call('reviewer','reviewMarketCarer',{id:s.userId('carer'),decision:'approved',confirmed:true,checks:review});
 await call('carer','applyMarket',{id,note:'确认可以完成公开的喂食和饮水项目',accepted:true,consentVersion:p.consentVersion});await call('owner','selectMarketApplicant',{id,applicantId:s.userId('carer')});await call('owner','simulateCarePayment',{id,requestId:'fixture-payment',outcome:'success',accepted:true,termsVersion:require('../miniprogram/services/care-payment').VERSION});
 assert.equal(nextStep(s.listing(),s.carer()).id,'start');
 await assert.rejects(call('owner','prepareCarePlan',{id}),{code:'CARE_FLOW_UPDATED'});await assert.rejects(call('carer','confirmCarePlan',{id}),{code:'CARE_FLOW_UPDATED'});
 for(let visit=1;visit<=2;visit++){
  await call('carer','startCareVisit',{id,version:1,visit,accepted:true,requestId:'start-service-'+visit});
  await assert.rejects(call('carer','finishCareVisit',{id,version:1,visit,tasks:['feed'],exit,requestId:'partial-service-'+visit}),{code:'INVALID_INPUT'});
  await call('carer','finishCareVisit',{id,version:1,visit,tasks:['feed','water'],exit,requestId:'finish-service-'+visit});
 }
 for(const role of ['owner','carer'])await call(role,'confirmMarketCompletion',{id,version:1,revision:s.listing().careRevision,accepted:true,checks:exit});assert.equal(s.listing().status,'completed');
 assert.equal(s.listing().carePlan,undefined);assert.equal(s.listing().careDeclarationReceipt.serviceVersion,1);assert.equal(s.listing().applications[0].consentReceipt.serviceVersion,1);
});
test('unit prices produce an exact server total and reject tampered or out-of-range totals',async()=>{const {s,call}=await fixture(),{priceCents,...p}=payload(s);for(const extra of [{unitPriceCents:6025,priceCents:1},{unitPriceCents:0},{unitPriceCents:1000000},{unitPriceCents:100.5}])await assert.rejects(call('owner','createMarketListing',{...p,...extra}),{code:'INVALID_INPUT'});const row=(await call('owner','createMarketListing',{...p,unitPriceCents:6025})).item;assert.equal(row.unitPriceCents,6025);assert.equal(row.priceCents,12050);assert.equal(row.serviceVisits,2);});
