'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createSession}=require('../preview/care-session'),seed=require('../miniprogram/data/seed'),{createDemoService}=require('../miniprogram/services/demo');
const {application,review}=require('./helpers/carer-fixture'),{plan}=require('./helpers/care-safety-fixture');
const VERSION=require('../miniprogram/services/care-terms').VERSION;
async function fixture(){const map=new Map(),s=createSession({storage:{getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v)},seed,now:()=>Date.parse('2026-12-24T04:00:00Z')});await s.initialize(createDemoService);const api=createDemoService(s.platform,{now:s.now});await api.call('submitMarketOwner',require('./helpers/owner-fixture'));return {s,call:(role,action,p)=>{s.switchRole(role);return api.call(action,p);}};}
function publish(s){const {price,...form}=s.form();return {...form,kind:'care',photoTickets:[s.samplePhoto()],petType:'cat',serviceType:'feed',priceCents:6000,requestId:'terms-publish',accepted:true,consentVersion:VERSION};}
test('publishing requires explicit current terms and keeps a server-authored receipt on retries',async()=>{
 const {s,call}=await fixture(),p=publish(s);
 for(const patch of [{consentVersion:undefined},{consentVersion:'old'},{accepted:false}])await assert.rejects(call('owner','createMarketListing',{...p,...patch}),{code:patch.accepted===false?'INVALID_INPUT':'AGREEMENT_CHANGED'});
 const row=(await call('owner','createMarketListing',p)).item;
 assert.equal(row.careDeclarationReceipt.version,VERSION);assert.equal(row.careDeclarationReceipt.userId,s.userId('owner'));assert.equal(row.careDeclarationReceipt.stage,'publisher');
 const again=(await call('owner','createMarketListing',p)).item;assert.deepEqual(again.careDeclarationReceipt,row.careDeclarationReceipt);
 await call('reviewer','reviewMarketListing',{id:row.id,decision:'approved',confirmed:true});
 const publicRow=(await call('carer','getMarketListing',{id:row.id})).item;assert.equal(publicRow.careDeclarationReceipt,undefined);
});
test('publisher and applicant confirm the service agreement with the published content, without another signing stage',async()=>{
 const {s,call}=await fixture(),id=(await call('owner','createMarketListing',publish(s))).item.id;
 await call('reviewer','reviewMarketListing',{id,decision:'approved',confirmed:true});
 await assert.rejects(call('carer','submitMarketCarer',{...application,consentVersion:'old'}),{code:'AGREEMENT_CHANGED'});
 await call('carer','submitMarketCarer',{...application,consentVersion:VERSION});
 await call('reviewer','reviewMarketCarer',{id:s.userId('carer'),decision:'approved',confirmed:true,checks:review});
 const ap={id,note:'确认具备本次照护服务能力',accepted:true};await assert.rejects(call('carer','applyMarket',ap),{code:'AGREEMENT_CHANGED'});
 await call('carer','applyMarket',{...ap,consentVersion:VERSION});
 for(const receipt of [s.listing().careDeclarationReceipt,s.listing().applications[0].consentReceipt]){assert.equal(receipt.serviceVersion,1);assert.ok(receipt.documentIds.includes('agreement'));}
 await call('owner','selectMarketApplicant',{id,applicantId:s.userId('carer')});await call('owner','simulateCarePayment',{id,requestId:'fixture-payment',outcome:'success',accepted:true,termsVersion:require('../miniprogram/services/care-payment').VERSION});
 await call('carer','startCareVisit',{id,version:1,visit:1,accepted:true,requestId:'terms-start'});assert.equal(s.listing().careVisits.length,1);
});

test('old consent edition is archived and the current agreement describes publication-based service',()=>{
 const archived=require('../docs/archive/care-terms-2026-12-24-v1'),terms=require('../miniprogram/services/care-terms');
 assert.equal(archived.VERSION,'care-docs-2026-12-24-v1');assert.equal(terms.VERSION,'care-docs-2026-12-25-v3');
 assert.match(archived.documents.find(d=>d.id==='agreement').text,/当前版本交接清单/);
 assert.match(terms.documents.find(d=>d.id==='agreement').text,/无需另填交接清单/);
 for(const stage of ['publisher','carer','applicant','agreement'])assert.ok(terms.forStage(stage).every(d=>d.text&&d.summary&&d.version===terms.VERSION));
});
