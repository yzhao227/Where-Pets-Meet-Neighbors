'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createSession}=require('../preview/care-session'),seed=require('../miniprogram/data/seed'),{createDemoService}=require('../miniprogram/services/demo');
const {application,review}=require('./helpers/carer-fixture'),{plan}=require('./helpers/care-safety-fixture');
const VERSION='care-docs-2026-12-24-v1';
async function fixture(){const map=new Map(),s=createSession({storage:{getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v)},seed,now:()=>Date.parse('2026-12-24T04:00:00Z')});await s.initialize(createDemoService);const api=createDemoService(s.platform,{now:s.now});return {s,call:(role,action,p)=>{s.switchRole(role);return api.call(action,p);}};}
function publish(s){const {price,...form}=s.form();return {...form,kind:'care',petType:'cat',serviceType:'feed',priceCents:6000,requestId:'terms-publish',accepted:true,consentVersion:VERSION};}
test('publishing requires explicit current terms and keeps a server-authored receipt on retries',async()=>{
 const {s,call}=await fixture(),p=publish(s);
 for(const patch of [{consentVersion:undefined},{consentVersion:'old'},{accepted:false}])await assert.rejects(call('owner','createMarketListing',{...p,...patch}),{code:patch.accepted===false?'INVALID_INPUT':'AGREEMENT_CHANGED'});
 const row=(await call('owner','createMarketListing',p)).item;
 assert.equal(row.careDeclarationReceipt.version,VERSION);assert.equal(row.careDeclarationReceipt.userId,s.userId('owner'));assert.equal(row.careDeclarationReceipt.stage,'publisher');
 const again=(await call('owner','createMarketListing',p)).item;assert.deepEqual(again.careDeclarationReceipt,row.careDeclarationReceipt);
 await call('reviewer','reviewMarketListing',{id:row.id,decision:'approved',confirmed:true});
 const publicRow=(await call('carer','getMarketListing',{id:row.id})).item;assert.equal(publicRow.careDeclarationReceipt,undefined);
});
test('carer, application and both plan confirmations save separate receipts and require latest consent',async()=>{
 const {s,call}=await fixture(),id=(await call('owner','createMarketListing',publish(s))).item.id;
 await call('reviewer','reviewMarketListing',{id,decision:'approved',confirmed:true});
 await assert.rejects(call('carer','submitMarketCarer',{...application,consentVersion:'old'}),{code:'AGREEMENT_CHANGED'});
 await call('carer','submitMarketCarer',{...application,consentVersion:VERSION});assert.equal(s.carer().consentReceipt.stage,'carer');
 await call('reviewer','reviewMarketCarer',{id:s.userId('carer'),decision:'approved',confirmed:true,checks:review});
 const ap={id,note:'确认具备本次照护服务能力',accepted:true};
 await assert.rejects(call('carer','applyMarket',ap),{code:'AGREEMENT_CHANGED'});
 await call('carer','applyMarket',{...ap,consentVersion:VERSION});assert.equal(s.listing().applications[0].consentReceipt.stage,'applicant');
 await call('owner','selectMarketApplicant',{id,applicantId:s.userId('carer')});
 await call('owner','prepareCarePlan',{id,plan,version:0,requestId:'terms-plan-1'});
 await assert.rejects(call('owner','confirmCarePlan',{id,version:1,accepted:true}),{code:'AGREEMENT_CHANGED'});
 for(const role of ['owner','carer'])await call(role,'confirmCarePlan',{id,version:1,accepted:true,consentVersion:VERSION});
 const first=s.listing().carePlan;assert.equal(first.ownerReceipt.planVersion,1);assert.equal(first.applicantReceipt.userId,s.userId('carer'));
 const info=(await call('owner','getMarketListing',{id})).item;assert.equal(info.applications[0].carerProfile.consentReceipt,undefined);
 await call('owner','prepareCarePlan',{id,plan:{...plan,visits:1},version:1,requestId:'terms-plan-2'});
 const row=s.listing();assert.equal(row.carePlan.ownerReceipt,null);assert.equal(row.carePlanHistory[0].ownerReceipt.planVersion,1);
 await assert.rejects(call('carer','startCareVisit',{id,version:2,visit:1,accepted:true,requestId:'terms-start'}),{code:'CARE_PLAN_REQUIRED'});
});

test('legacy timestamps do not act as terms consent, while current signatures unlock the plan',()=>{
 const terms=require('../miniprogram/services/care-terms'),{nextStep}=require('../preview/care-session');
 const legacy={version:1,visits:1,ownerAcceptedAt:1,applicantAcceptedAt:1};
 assert.equal(terms.planReady(legacy),false);assert.equal(nextStep({status:'matched',carePlan:legacy}).id,'owner-sign');
 const current={version:terms.VERSION,stage:'agreement',planVersion:1};
 assert.equal(terms.planReady({...legacy,ownerReceipt:current,applicantReceipt:current}),true);
 assert.equal(terms.planReady({...legacy,ownerReceipt:{...current,version:'old'},applicantReceipt:current}),false);
 assert.equal(terms.planReady({...legacy,ownerReceipt:current,applicantReceipt:{...current,planVersion:2}}),false);
 for(const stage of ['publisher','carer','applicant','agreement'])assert.ok(terms.forStage(stage).every(d=>d.text&&d.summary&&d.version===terms.VERSION));
});
