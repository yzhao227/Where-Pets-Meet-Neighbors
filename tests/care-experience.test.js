'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createSession,nextStep}=require('../preview/care-session');
const seed=require('../miniprogram/data/seed'),{createDemoService}=require('../miniprogram/services/demo');
const {application,review}=require('./helpers/carer-fixture'),{plan,exit}=require('./helpers/care-safety-fixture');
const memory=()=>{const rows=new Map();return {getItem:k=>rows.get(k)||null,setItem:(k,v)=>rows.set(k,v)};};
async function fixture(storage=memory()){
 const options={storage,seed,now:()=>Date.parse('2026-12-24T04:00:00Z')},s=createSession(options);await s.initialize(createDemoService);const api=createDemoService(s.platform,{now:s.now});
 const originalRole=s.role();s.switchRole('owner');await api.call('submitMarketOwner',require('./helpers/owner-fixture'));s.switchRole(originalRole);
 const call=(role,action,p={})=>{s.switchRole(role);return api.call(action,p);};
 return {s,call,storage,options,step:()=>nextStep(s.listing(),s.carer()).id};
}
async function match(f,service='feed'){
 const {s,call}=f,{price,...form}=s.form(service);
 const id=(await call('owner','createMarketListing',{...form,kind:'care',photoTickets:[s.samplePhoto(service)],petType:service==='walk'?'dog':'cat',serviceType:service,priceCents:6000,accepted:true,consentVersion:require('../miniprogram/services/care-terms').VERSION,requestId:'trial-publish'})).item.id;
 assert.equal(f.step(),'review');await assert.rejects(call('owner','reviewMarketListing',{id,decision:'approved',confirmed:true}),{code:'FORBIDDEN'});
 await call('reviewer','reviewMarketListing',{id,decision:'approved',confirmed:true});assert.equal(f.step(),'register');
 await call('carer','submitMarketCarer',{...application,services:['feed','walk'],pets:['cat','dog']});assert.equal(f.step(),'carer-review');
 await assert.rejects(call('carer','reviewMarketCarer',{id:s.userId('carer'),decision:'approved',confirmed:true,checks:review}),{code:'FORBIDDEN'});
 await call('reviewer','reviewMarketCarer',{id:s.userId('carer'),decision:'approved',confirmed:true,checks:review});assert.equal(f.step(),'apply');
 await call('carer','applyMarket',{id,consentVersion:require('../miniprogram/services/care-terms').VERSION,note:'体验照护人确认可以按约定服务',accepted:true});assert.equal(f.step(),'select');
 await call('owner','selectMarketApplicant',{id,applicantId:s.userId('carer')});assert.equal(f.step(),'pay');await call('owner','simulateCarePayment',{id,requestId:'fixture-payment',outcome:'success',accepted:true,termsVersion:require('../miniprogram/services/care-payment').VERSION});assert.equal(f.step(),'start');
 const tasks=service==='walk'?['walk','water']:plan.tasks;return {id,tasks};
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
 await f.call('carer','confirmMarketCompletion',{id,version:1,revision:f.s.listing().careRevision,checks:exit,accepted:true});assert.equal(f.step(),'settle');await f.call('reviewer','simulateCareTransfer',{id,requestId:'fixture-settlement',kind:'settlement',outcome:'success'});assert.equal(f.step(),'done');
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
 const f=await fixture(),{price,...form}=f.s.form();const id=(await f.call('owner','createMarketListing',{...form,kind:'care',photoTickets:[f.s.samplePhoto()],petType:'cat',serviceType:'feed',priceCents:6000,accepted:true,consentVersion:require('../miniprogram/services/care-terms').VERSION,requestId:'reject-task'})).item.id;
 await f.call('reviewer','reviewMarketListing',{id,decision:'rejected',note:'请补充本次喂食要求'});assert.equal(f.step(),'rejected');
 const before=f.s.now();f.s.advance();assert.ok(f.s.now()>=before);
 assert.equal(nextStep({status:'open',applications:[]},{profileVersion:3,status:'rejected'}).id,'register');
 assert.throws(()=>f.s.addFeedback('unknown','意见'));assert.throws(()=>f.s.addFeedback('publish',' '));
 assert.doesNotMatch(f.s.exportReport(),/identityPhotos|13800000000/);
 f.s.reset();await f.s.initialize(createDemoService);assert.equal(f.step(),'publish');assert.equal(f.s.role(),'owner');
});

test('care sample photos remain in the upload list after refresh and reload, scoped to the owner',async()=>{
 const f=await fixture(),{createApi}=require('../miniprogram/services/api');f.s.switchRole('owner');
 const ticket=f.s.samplePhoto(),api=createApi(f.s.platform,{mode:'demo'},{now:f.s.now});
 assert.ok(f.s.platform.getStorageSync('youban.demo.v1').uploads.some(u=>u.id===ticket));
 assert.deepEqual((await api.resumeUploads()).completed.map(p=>p.ticketId),[ticket]);
 const reload=await fixture(f.storage),restored=createApi(reload.s.platform,{mode:'demo'},{now:reload.s.now});
 assert.deepEqual((await restored.resumeUploads()).completed.map(p=>p.ticketId),[ticket]);
 reload.s.switchRole('carer');assert.equal((await restored.resumeUploads()).completed.length,0);
 reload.s.switchRole('owner');await restored.discardUploads([ticket]);assert.equal((await restored.resumeUploads()).completed.length,0);
 const again=await fixture(f.storage);assert.equal((await createApi(again.s.platform,{mode:'demo'},{now:again.s.now}).resumeUploads()).completed.length,0);
});

test('legacy care sample photos recover once without restoring published or unrelated uploads',async()=>{
 const f=await fixture(),key='youchong.care-experience.v1',saved=JSON.parse(f.storage.getItem(key));
 delete saved.photoQueueVersion;delete saved.bag['youchong.uploadQueue.v1'];
 saved.bag['youban.demo.v1'].uploads.push(...[
  {id:'care-photo-91',fileId:'/assets/story-cat.png'},
  {id:'care-photo-92',fileId:'/assets/story-dog.png',marketId:'already-published'},
  {id:'real-upload',fileId:'private-file'}
 ].map(r=>({...r,ticketId:r.id,userId:f.s.userId('owner'),ownerId:f.s.userId('owner'),status:'complete'})));
 f.storage.setItem(key,JSON.stringify(saved));const next=await fixture(f.storage),{createApi}=require('../miniprogram/services/api');next.s.switchRole('owner');
 const api=createApi(next.s.platform,{mode:'demo'},{now:next.s.now});assert.deepEqual((await api.resumeUploads()).completed.map(p=>p.ticketId),['care-photo-91']);
});

test('two extra carers reuse real review/application rules, survive reload and isolate conversations',async()=>{
 const f=await fixture(),{s,call}=f,{price,...form}=s.form();
 const id=(await call('owner','createMarketListing',{...form,kind:'care',photoTickets:[s.samplePhoto()],petType:'cat',serviceType:'feed',priceCents:6000,accepted:true,consentVersion:application.consentVersion,requestId:'multi-applicants'})).item.id;
 await call('reviewer','reviewMarketListing',{id,decision:'approved',confirmed:true});
 s.switchRole('owner');await s.addExampleApplicants(createDemoService,application.consentVersion);
 assert.equal(s.role(),'owner');assert.equal(s.listing().applications.length,2);
 await s.addExampleApplicants(createDemoService,application.consentVersion);assert.equal(s.listing().applications.length,2);
 const [first,second,third]=s.applicants();assert.equal(first.id,s.userId('carer'));assert.notEqual(second.id,third.id);
 s.switchApplicant(second.id);assert.equal(s.carer().status,'approved');assert.equal(s.carer().identityStatus,'unverified');
 const restored=await fixture(f.storage);assert.equal(restored.s.currentApplicantId(),second.id);assert.equal(restored.s.role(),'carer');
 s.switchRole('owner');const conversation=(await call('owner','openDirectChat',{targetId:second.id})).conversation;
 await call('owner','sendChatMessage',{conversationId:conversation.id,text:'请问明早九点可以到吗？',requestId:'owner-chat'});
 s.switchApplicant(second.id);const api=createDemoService(s.platform,{now:s.now});
 assert.equal((await api.call('listConversations',{})).unreadCount,1);
 await api.call('sendChatMessage',{conversationId:conversation.id,text:'可以，预计提前五分钟到。',requestId:'carer-chat'});
 s.switchApplicant(third.id);await assert.rejects(api.call('getChatMessages',{conversationId:conversation.id}),e=>['FORBIDDEN','NOT_MEMBER','NOT_FOUND'].includes(e.code));
 await assert.rejects(api.call('selectMarketApplicant',{id,applicantId:third.id}),{code:'FORBIDDEN'});
 await call('owner','rejectMarketApplicant',{id,applicantId:third.id});
 await call('owner','selectMarketApplicant',{id,applicantId:second.id});
 assert.equal(s.listing().status,'matched');assert.equal(s.listing().applications.find(a=>a.userId===third.id).status,'rejected');
 s.switchRole('carer');assert.equal(s.currentApplicantId(),second.id);
 s.switchApplicant(third.id);await assert.rejects(api.call('startCareVisit',{id,version:1,visit:1,accepted:true,requestId:'wrong-carer'}),{code:'FORBIDDEN'});
 await assert.rejects(s.addExampleApplicants(createDemoService,application.consentVersion),/开放申请/);
});

test('partial fixture failure restores viewer and retries without duplicating or re-reviewing existing profiles',async()=>{
 const f=await fixture(),{s,call}=f,{price,...form}=s.form();const id=(await call('owner','createMarketListing',{...form,kind:'care',photoTickets:[s.samplePhoto()],petType:'cat',serviceType:'feed',priceCents:6000,accepted:true,consentVersion:application.consentVersion,requestId:'partial-fixture'})).item.id;
 await call('reviewer','reviewMarketListing',{id,decision:'approved',confirmed:true});s.switchRole('owner');
 const broken=(...args)=>{const service=createDemoService(...args);return {call:(action,payload)=>{if(action==='applyMarket'&&s.currentApplicantId().endsWith('-3'))throw Error('synthetic network failure');return service.call(action,payload);}};};
 await assert.rejects(s.addExampleApplicants(broken,application.consentVersion),/synthetic network failure/);assert.equal(s.role(),'owner');assert.equal(s.listing().applications.length,1);
 await s.addExampleApplicants(createDemoService,application.consentVersion);assert.equal(s.listing().applications.length,2);
 assert.equal(s.platform.getStorageSync('youban.demo.v1').market_carers.length,2);
 assert.notEqual(s.listing().applications[0].carerProfile.displayName,s.listing().applications[1].carerProfile.displayName);
});

test('care toolbar previews actual next step including repeated visits and bilateral completion',()=>{
 const {flowOverview}=require('../preview/care-session');
 const row={status:'matched',serviceVisits:2,serviceTasks:['feed'],careVisits:[{visit:1}]};
 assert.equal(flowOverview(row,null,'carer').following.id,'start');
 row.careVisits.push({visit:2});row.careVisits[0].finishedAt=1;
 assert.equal(flowOverview(row,null,'carer').following.id,'owner-complete');
 row.careVisits[1].finishedAt=1;row.applicantConfirmed=true;
 assert.equal(flowOverview(row,null,'owner').following.id,'done');
 assert.equal(flowOverview({status:'completed'},null,'owner').following,null);
 assert.equal(flowOverview({status:'pending'},{status:'approved'},'owner').following.id,'apply');
});
