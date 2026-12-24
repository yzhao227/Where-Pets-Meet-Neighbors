'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createSession,nextStep}=require('../preview/care-session');
const seed=require('../miniprogram/data/seed'),{createDemoService}=require('../miniprogram/services/demo');
const {application,review}=require('./helpers/carer-fixture'),{plan,exit}=require('./helpers/care-safety-fixture');
const memory=()=>{const rows=new Map();return {getItem:k=>rows.get(k)||null,setItem:(k,v)=>rows.set(k,v)};};
async function fixture(storage=memory()){
 const options={storage,seed,now:()=>Date.parse('2026-12-24T04:00:00Z')},s=createSession(options);await s.initialize(createDemoService);const api=createDemoService(s.platform,{now:s.now});
 const call=(role,action,p={})=>{s.switchRole(role);return api.call(action,p);};
 return {s,call,storage,options,step:()=>nextStep(s.listing(),s.carer()).id};
}
async function match(f,service='feed'){
 const {s,call}=f,{price,...form}=s.form(service);
 const id=(await call('owner','createMarketListing',{...form,kind:'care',petType:service==='walk'?'dog':'cat',serviceType:service,priceCents:6000,accepted:true,consentVersion:require('../miniprogram/services/care-terms').VERSION,requestId:'trial-publish'})).item.id;
 assert.equal(f.step(),'review');await assert.rejects(call('owner','reviewMarketListing',{id,decision:'approved',confirmed:true}),{code:'FORBIDDEN'});
 await call('reviewer','reviewMarketListing',{id,decision:'approved',confirmed:true});assert.equal(f.step(),'register');
 await call('carer','submitMarketCarer',{...application,services:['feed','walk'],pets:['cat','dog']});assert.equal(f.step(),'carer-review');
 await assert.rejects(call('carer','reviewMarketCarer',{id:s.userId('carer'),decision:'approved',confirmed:true,checks:review}),{code:'FORBIDDEN'});
 await call('reviewer','reviewMarketCarer',{id:s.userId('carer'),decision:'approved',confirmed:true,checks:review});assert.equal(f.step(),'apply');
 await call('carer','applyMarket',{id,consentVersion:require('../miniprogram/services/care-terms').VERSION,note:'体验照护人确认可以按约定服务',accepted:true});assert.equal(f.step(),'select');
 await call('owner','selectMarketApplicant',{id,applicantId:s.userId('carer')});assert.equal(f.step(),'plan');
 const tasks=service==='walk'?['water','walk']:plan.tasks;
 await call('owner','prepareCarePlan',{id,plan:{...plan,tasks},version:0,requestId:'trial-plan'});assert.equal(f.step(),'owner-sign');
 await call('owner','confirmCarePlan',{consentVersion:require('../miniprogram/services/care-terms').VERSION,id,version:1,accepted:true});assert.equal(f.step(),'carer-sign');
 await call('carer','confirmCarePlan',{consentVersion:require('../miniprogram/services/care-terms').VERSION,id,version:1,accepted:true});assert.equal(f.step(),'start');return {id,tasks};
}
for(const service of ['feed','walk'])test('isolated '+service+' experience completes real service rules and both confirmations',async()=>{
 const f=await fixture(),{id,tasks}=await match(f,service);
 for(let visit=1;visit<=2;visit++){
  await f.call('carer','startCareVisit',{id,version:1,visit,accepted:true,requestId:'trial-start-'+visit});assert.equal(f.step(),'finish');
  await assert.rejects(f.call('carer','finishCareVisit',{id,version:1,visit,tasks,exit:{},requestId:'bad-exit'}),{code:'INVALID_INPUT'});
  await f.call('carer','finishCareVisit',{id,version:1,visit,tasks,exit,requestId:'trial-end-'+visit});
 }
 assert.equal(f.step(),'owner-complete');
 await f.call('owner','confirmMarketCompletion',{id,version:1,revision:f.s.listing().careRevision,checks:exit,accepted:true});assert.equal(f.step(),'carer-complete');
 await f.call('carer','confirmMarketCompletion',{id,version:1,revision:f.s.listing().careRevision,checks:exit,accepted:true});assert.equal(f.step(),'done');
 assert.equal(f.s.carer().identityStatus,'unverified');
});
test('incident walkthrough requires departure and claimed review before abnormal closure',async()=>{
 const f=await fixture(),{id}=await match(f);await f.call('carer','startCareVisit',{id,version:1,visit:1,accepted:true,requestId:'start-issue'});
 const issue=(await f.call('owner','reportCareIncident',{id,category:'access',note:'体验门锁异常',requestId:'trial-issue'})).feedback;
 assert.equal(f.step(),'incident-exit');await assert.rejects(f.call('owner','confirmMarketCompletion',{id,version:1,revision:f.s.listing().careRevision,checks:exit,accepted:true}),{code:'CARE_INCIDENT_OPEN'});
 await f.call('carer','finishCareVisit',{id,version:1,visit:1,tasks:[],exit:{},outcome:'interrupted',requestId:'interrupt'});assert.equal(f.step(),'incident-review');
 await assert.rejects(f.call('reviewer','reviewMarketFeedback',{id:issue.id,note:'测试处理记录',hide:true}),{code:'FORBIDDEN'});
 await f.call('reviewer','claimMarketFeedback',{id:issue.id});await f.call('reviewer','reviewMarketFeedback',{id:issue.id,note:'体验双方协商中断并关闭',hide:true});assert.equal(f.step(),'closed');
});
test('care session survives reload and isolates ordinary preview and adoption storage; failures preserve last state',async()=>{
 const storage=memory();storage.setItem('youban-preview:youban.demo.v1','ordinary');storage.setItem('youchong.adoption-experience.v1','adoption');const f=await fixture(storage);
 f.s.switchRole('carer');f.s.addFeedback('register','材料字段可以再少一点');const restored=await fixture(storage);assert.equal(restored.s.role(),'carer');assert.equal(restored.s.feedback().length,1);
 assert.equal(storage.getItem('youban-preview:youban.demo.v1'),'ordinary');assert.equal(storage.getItem('youchong.adoption-experience.v1'),'adoption');
 storage.setItem=()=>{throw Error('quota');};assert.throws(()=>restored.s.switchRole('owner'),/quota/);assert.equal(restored.s.role(),'carer');assert.throws(()=>restored.s.addFeedback('register','未保存的意见'),/quota/);assert.equal(restored.s.feedback().length,1);
});
test('rejected tasks, rejected carer applications and date progression retain actual workflow restrictions',async()=>{
 const f=await fixture(),{price,...form}=f.s.form();const id=(await f.call('owner','createMarketListing',{...form,kind:'care',petType:'cat',serviceType:'feed',priceCents:6000,accepted:true,consentVersion:require('../miniprogram/services/care-terms').VERSION,requestId:'reject-task'})).item.id;
 await f.call('reviewer','reviewMarketListing',{id,decision:'rejected',note:'请补充本次喂食要求'});assert.equal(f.step(),'rejected');
 const before=f.s.now();f.s.advance();assert.ok(f.s.now()>=before);
 assert.equal(nextStep({status:'open',applications:[]},{profileVersion:3,status:'rejected'}).id,'register');
 assert.throws(()=>f.s.addFeedback('unknown','意见'));assert.throws(()=>f.s.addFeedback('publish',' '));
 assert.doesNotMatch(f.s.exportReport(),/identityPhotos|13800000000/);
 f.s.reset();await f.s.initialize(createDemoService);assert.equal(f.step(),'publish');assert.equal(f.s.role(),'owner');
});
