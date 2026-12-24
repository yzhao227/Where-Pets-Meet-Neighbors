'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { createSession, nextStep, feedbackReport, flowOverview } = require('../preview/adoption-session');
const seed = require('../miniprogram/data/seed');
const { createDemoService } = require('../miniprogram/services/demo');
const { CONSENT_VERSION } = require('../miniprogram/services/adoption-engine');
const memory = () => { const rows = new Map(); return { getItem:k=>rows.get(k)||null, setItem:(k,v)=>rows.set(k,v) }; };
const make = async storage => { const s=createSession({storage,seed,now:()=>Date.parse('2026-12-22T04:00:00Z')}); await s.initialize(createDemoService); return s; };
const screenshot={name:'审核界面.png',dataUrl:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2nXkAAAAASUVORK5CYII=',width:1,height:1};
test('workflow overview distinguishes viewer role, current task, and conditional following task',()=>{
 const row={status:'open',applications:[]},before=JSON.stringify(row),view=flowOverview(row,'reviewer');
 assert.equal(view.current.id,'apply');assert.equal(view.following.id,'select');assert.equal(view.following.role,'owner');
 assert.equal(view.differentRole,true);assert.match(view.action,/切换为领养人/);assert.match(view.action,/前往/);assert.match(view.relationship,/当前是审核员/);assert.equal(view.afterLabel,'提交申请后');
 assert.equal(JSON.stringify(row),before);
 const own=flowOverview(row,'adopter');assert.equal(own.differentRole,false);assert.equal(own.action,'前往提交领养申请');
 assert.equal(flowOverview({status:'pending'},'reviewer').afterLabel,'审核通过后');
 assert.equal(flowOverview({status:'rejected'},'owner').following.id,'review');
 assert.equal(flowOverview({status:'invited'},'adopter').afterLabel,'接受邀请后');
 for(const status of ['closed','completed'])assert.equal(flowOverview({status},'reviewer').following,null);
 assert.equal(flowOverview(null,'owner').following.id,'review');
});
test('feedback requires both a written explanation and screenshots, preserving data on failure',async()=>{
 const storage=memory(),s=await make(storage);
 assert.throws(()=>s.addFeedback('review',['信息不足'],'   ',[screenshot]),/补充说明/);
 assert.throws(()=>s.addFeedback('review',['信息不足'],'不知道需要核对哪些内容'),/截图/);
 assert.throws(()=>s.addFeedback('review',[],'不知道需要核对哪些内容',[{...screenshot,dataUrl:'https://example.com/a.png'}]),/截图/);
 assert.throws(()=>s.addFeedback('review',[],'不知道需要核对哪些内容',Array(4).fill(screenshot)),/截图/);
 assert.equal(s.feedback().length,0);
 s.addFeedback('review',['信息不足'],' 不知道需要核对哪些内容 ',[screenshot]);
 const restored=await make(storage);assert.equal(restored.feedback()[0].note,'不知道需要核对哪些内容');assert.deepEqual(restored.feedback()[0].screenshots,[screenshot]);
 const before=restored.feedback();storage.setItem=()=>{throw new Error('quota exceeded');};
 assert.throws(()=>restored.addFeedback('review',[],'第二条不能假装保存成功',[screenshot]),/空间|保存/);assert.deepEqual(restored.feedback(),before);
});
test('feedback report embeds images and escapes text, while retaining older notes',()=>{
 const report=feedbackReport([{step:'review',role:'owner',tags:['信息不足'],note:'<script>alert(1)</script>',screenshots:[screenshot]},{step:'publish',role:'owner',tags:[],note:'旧意见'}],'审核送养信息');
 assert.match(report,/data:image\/png;base64,/);assert.match(report,/&lt;script&gt;/);assert.doesNotMatch(report,/<script>/);assert.match(report,/旧意见/);assert.match(report,/未附截图/);
});
test('isolated experience persists its role/clock without touching ordinary preview storage', async()=>{
 const storage=memory();storage.setItem('youban-preview:youban.demo.v1','KEEP');
 const s=await make(storage);s.switchRole('adopter');s.addFeedback('publish',['填写太多'],'希望多用选项',[screenshot]);
 const restored=await make(storage);assert.equal(restored.role(),'adopter');assert.equal(restored.feedback().length,1);
 assert.equal(storage.getItem('youban-preview:youban.demo.v1'),'KEEP');assert.throws(()=>s.switchRole('admin'));
 s.reset();await s.initialize(createDemoService);assert.equal(s.role(),'owner');assert.equal(storage.getItem('youban-preview:youban.demo.v1'),'KEEP');
});
test('guided adoption uses original permission checks and requires all four photo visits', async()=>{
 const s=await make(memory());const service=createDemoService(s.platform,{now:s.now});
 const call=async(role,action,p={})=>{s.switchRole(role);return service.call(action,p);};
 assert.equal(nextStep(s.listing()).id,'publish');
 const id=(await call('owner','createMarketListing',{kind:'adoption',title:'体验猫咪寻找新家',city:'上海',district:'浦东新区',petType:'cat',age:'1岁',health:'健康情况仅为合成体验资料',reason:'家庭安排改变，寻找长期照护家庭',requirements:'全家同意、封窗、长期负责照顾',free:true,consentVersion:CONSENT_VERSION,requestId:'experience-listing',photoTickets:[s.samplePhoto()],adoptionDetails:s.examples.details})).item.id;
 assert.equal(nextStep(s.listing()).id,'review');
 await assert.rejects(call('owner','reviewMarketListing',{id,decision:'approved',confirmed:true,checks:{source:true,pet:true,health:true,free:true,privacy:true}}),{code:'FORBIDDEN'});
 await call('reviewer','reviewMarketListing',{id,decision:'approved',confirmed:true,checks:{source:true,pet:true,health:true,free:true,privacy:true}});
 s.switchRole('adopter');await call('adopter','applyMarket',{id,note:'愿意长期照护，家庭条件仅供体验',conditions:{...s.examples.conditions,adultConfirmed:true},accepted:true,consentVersion:CONSENT_VERSION,portraitTicket:s.samplePhoto('portrait')});
 await call('owner','selectMarketApplicant',{id,applicantId:s.userId('adopter')});await call('adopter','respondAdoptionInvitation',{id,accepted:true});
 const agreement=(await call('owner','prepareAdoptionAgreement',{id,note:'体验交接约定，双方核对健康与免费领养条件',requestId:'experience-agreement'})).item.agreement;
 for(const role of ['owner','adopter'])await call(role,'confirmAdoptionAgreement',{id,version:agreement.version,accepted:true});
 // Trial relaxes only chronology; ordinary demo and invalid input remain protected.
 const ordinary=createDemoService({...s.platform,__adoptionTrial:false},{now:s.now});
 s.switchRole('owner');
 for(const occurredAt of [s.now()-86400000,s.now()+86400000]){
  await assert.rejects(ordinary.call('prepareAdoptionHandover',{id,occurredAt,note:'模拟双方当面核对猫咪、健康记录及用品',requestId:'ordinary-time',allowTrialHandoverTime:true}),{code:'INVALID_INPUT'});
 }
 for(const occurredAt of [NaN,'2026-12-24',0,-1,1.5])await assert.rejects(call('owner','prepareAdoptionHandover',{id,occurredAt,note:'模拟双方当面核对猫咪、健康记录及用品',requestId:'invalid-time'}),{code:'INVALID_INPUT'});
 await assert.rejects(call('adopter','prepareAdoptionHandover',{id,occurredAt:s.now()+86400000,note:'模拟双方当面核对猫咪、健康记录及用品',requestId:'wrong-role'}),{code:'FORBIDDEN'});
 const earlier=(await call('owner','prepareAdoptionHandover',{id,occurredAt:s.now()-86400000,note:'模拟双方当面核对猫咪、健康记录及用品',requestId:'experience-earlier'})).item.handover;
 assert.equal(earlier.occurredAt,s.now()-86400000);
 const h=(await call('owner','prepareAdoptionHandover',{id,occurredAt:s.now()+86400000,note:'模拟双方当面核对猫咪、健康记录及用品',requestId:'experience-handover'})).item.handover;
 assert.equal(h.occurredAt,s.now()+86400000);
 for(const role of ['owner','adopter'])await call(role,'confirmMarketCompletion',{id,handoverVersion:h.version,accepted:true});
 s.switchRole('adopter');await assert.rejects(call('adopter','recordAdoptionFollowup',{id,day:3,wellbeing:'well',photoTickets:[s.samplePhoto()],requestId:'too-early'}),{code:'TOO_EARLY'});
 for(const day of [3,7,15,30]){assert.equal(nextStep(s.listing()).id,'followup'+day);s.advance(day);s.switchRole('adopter');await call('adopter','recordAdoptionFollowup',{id,day,wellbeing:'well',photoTickets:[s.samplePhoto()],requestId:'trial-visit-'+day});}
 assert.equal(nextStep(s.listing()).id,'finalize');await call('owner','finalizeAdoption',{id,accepted:true,reviewedFollowupCount:4});assert.equal(nextStep(s.listing()).id,'done');
});

test('three applicants stay distinct through seeding, invitation, rejection and matching',async()=>{
 const storage=memory(),s=await make(storage),service=createDemoService(s.platform,{now:s.now});
 const call=async(role,action,p={})=>{s.switchRole(role);return service.call(action,p);};
 const id=(await call('owner','createMarketListing',{kind:'adoption',...s.examples.form,petType:'cat',free:true,consentVersion:CONSENT_VERSION,requestId:'multi-listing',photoTickets:[s.samplePhoto()],adoptionDetails:s.examples.details})).item.id;
 await call('reviewer','reviewMarketListing',{id,decision:'approved',confirmed:true,checks:{source:true,pet:true,health:true,free:true,privacy:true}});
 s.switchRole('adopter');await service.call('applyMarket',{id,conditions:{...s.examples.conditions,adultConfirmed:true},accepted:true,consentVersion:CONSENT_VERSION,portraitTicket:s.samplePhoto('portrait')});
 const original=structuredClone(s.listing().applications[0]);s.switchRole('owner');
 await s.addExampleApplicants(createDemoService,CONSENT_VERSION);await s.addExampleApplicants(createDemoService,CONSENT_VERSION);
 assert.equal(s.role(),'owner');assert.equal(s.listing().applications.length,3);assert.deepEqual(s.listing().applications[0],original);
 const [first,second,third]=s.listing().applications;
 assert.notEqual(second.conditions.housing,third.conditions.housing);
 await call('owner','rejectMarketApplicant',{id,applicantId:third.userId});
 await call('owner','selectMarketApplicant',{id,applicantId:second.userId});
 await call('owner','selectMarketApplicant',{id,applicantId:second.userId}); // Retry must not send twice.
 s.switchApplicant(second.userId);const invites=(await service.call('listMessages')).items.filter(m=>m.targetType==='market');
 assert.equal(invites.length,1);assert.equal(invites[0].title,'收到领养邀请');assert.equal(invites[0].targetId,id);assert.equal(invites[0].isRead,false);
 await service.call('readMessage',{id:invites[0].id});assert.equal((await service.call('listMessages')).items.find(m=>m.id===invites[0].id).isRead,true);
 s.switchApplicant(third.userId);const rejected=(await service.call('listMessages')).items.filter(m=>m.targetType==='market');
 assert.equal(rejected.length,1);assert.equal(rejected[0].title,'领养申请结果');assert.match(rejected[0].text,/未选择/);
 s.switchApplicant(first.userId);assert.equal((await service.call('listMessages')).items.filter(m=>m.targetType==='market').length,0);
 await assert.rejects(call('owner','selectMarketApplicant',{id,applicantId:first.userId}),{code:'CONFLICT'});
 s.switchApplicant(first.userId);await assert.rejects(service.call('respondAdoptionInvitation',{id,accepted:true}),{code:'FORBIDDEN'});
 s.switchRole('adopter');assert.equal(s.currentApplicantId(),second.userId);
 assert.equal((await service.call('getMarketListing',{id})).item.applications,undefined);
 await service.call('respondAdoptionInvitation',{id,accepted:false});assert.equal(s.listing().status,'open');
 await call('owner','selectMarketApplicant',{id,applicantId:first.userId});
 s.switchRole('adopter');assert.equal(s.currentApplicantId(),first.userId);await service.call('respondAdoptionInvitation',{id,accepted:true});
 assert.deepEqual(s.listing().applications.map(a=>a.status),['selected','withdrawn','rejected']);
 const restored=await make(storage);assert.equal(restored.currentApplicantId(),first.userId);assert.equal(restored.listing().applications.length,3);
});

test('experience stores repeated photos once and restores drafts losslessly within browser quota',()=>{
 const rows=new Map(),limit=450000;
 const storage={getItem:k=>rows.get(k)||null,setItem(k,v){if(v.length>limit)throw Object.assign(new Error('quota'),{name:'QuotaExceededError'});rows.set(k,v);}};
 const s=createSession({storage,seed});
 const photo='data:image/jpeg;base64,'+'A'.repeat(180000);
 const value={uploads:[{fileId:photo}],followups:[{photos:[photo]}],draft:{photos:[{fileId:photo}],note:'保留填写内容'}};
 s.platform.setStorageSync('photo-test',value);
 const saved=storage.getItem('youchong.adoption-experience.v1');
 assert.equal(saved.split(photo).length-1,1);
 assert.deepEqual(createSession({storage,seed}).platform.getStorageSync('photo-test'),value);
});
test('experience migrates legacy image records on save and preserves old data if storage is still full',()=>{
 const storage=memory(),s=createSession({storage,seed});
 const raw=JSON.parse(storage.getItem('youchong.adoption-experience.v1'));
 raw.bag.legacy={photo:screenshot.dataUrl,note:'旧照片不能丢'};
 storage.setItem('youchong.adoption-experience.v1',JSON.stringify(raw));
 const restored=createSession({storage,seed});
 restored.platform.setStorageSync('new',{photo:screenshot.dataUrl});
 assert.deepEqual(createSession({storage,seed}).platform.getStorageSync('legacy'),raw.bag.legacy);
 const before=storage.getItem('youchong.adoption-experience.v1');
 storage.setItem=()=>{throw Object.assign(new Error('quota'),{name:'QuotaExceededError'});};
 assert.throws(()=>restored.platform.setStorageSync('new',{photo:'replacement'}),/空间/);
 assert.deepEqual(restored.platform.getStorageSync('new'),{photo:screenshot.dataUrl});
 assert.equal(storage.getItem('youchong.adoption-experience.v1'),before);
});
