'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {ACCOUNTS,EPOCH,createDemoFixture}=require('./helpers/acceptance-accounts');
const {CONSENT_VERSION}=require('../miniprogram/services/adoption-engine');
const {VERSION:CARE_CONSENT_VERSION}=require('../miniprogram/services/care-terms');
const O='qa-owner',A='qa-adopter',C='qa-carer',V='qa-viewer',R='qa-reviewer-a',R2='qa-reviewer-b',U='qa-unverified';
const DAY=86400000;
const details={sourceKind:'owner',sourceEvidence:'合成测试连续养宠记录，不是真实送养',behavior:'测试猫咪亲人，健康与行为均为测试资料',vaccination:'unknown',deworming:'unknown',neutering:'unknown',adultConfirmed:true,authorityConfirmed:true};
const conditions={adultConfirmed:true,household:'同住人同意，仅测试',housing:'测试住所允许养宠并封窗',experience:'测试养猫三年',carePlan:'每天早晚照顾，家人协助',medicalPlan:'能承担日常医疗并及时就诊'};
const checks={source:true,pet:true,health:true,free:true,privacy:true};
function listing(f,owner=O){return {kind:'adoption',title:'QA合成猫咪寻找新家',city:'测试城市',district:'测试片区',petType:'cat',age:'1岁',health:'合成健康信息，疫苗未知',reason:'仅用于隔离测试的送养原因',requirements:'长期负责照护，同住人同意',free:true,adoptionDetails:details,consentVersion:CONSENT_VERSION,photoTickets:[f.photo(owner,'cover-'+owner)],requestId:'qa-listing-'+owner};}
const apply=(f,who,id)=>f.call(who,'applyMarket',{id,note:'QA_PRIVATE_'+who+' 仅测试认真负责的领养安排',conditions,accepted:true,consentVersion:CONSENT_VERSION,portraitTicket:f.photo(who,'portrait-'+who)});

test('QA-A11/A14 seven isolated roles complete adoption checkpoints without early closure or private data leaks',async t=>{
 const f=await createDemoFixture();assert.equal(f.state().users.length,7);
 await assert.rejects(f.call(U,'createMarketListing',listing(f,U)),{code:'VERIFICATION_REQUIRED'});
 const ownAdmin=(await f.call(R,'createMarketListing',listing(f,R))).item;
 await assert.rejects(f.call(R,'reviewMarketListing',{id:ownAdmin.id,decision:'approved',confirmed:true,checks}),{code:'FORBIDDEN'});
 await f.call(R2,'reviewMarketListing',{id:ownAdmin.id,decision:'approved',confirmed:true,checks});
 const payload=listing(f),id=(await f.call(O,'createMarketListing',payload)).item.id;
 assert.equal((await f.call(O,'createMarketListing',payload)).item.id,id);
 await assert.rejects(f.call(V,'getMarketListing',{id}),{code:'NOT_FOUND'});
 await assert.rejects(f.call(O,'listMarketReview',{type:'listings'}),{code:'FORBIDDEN'});
 await f.call(R,'reviewMarketListing',{id,decision:'approved',confirmed:true,checks});
 await apply(f,A,id);await apply(f,V,id);
 assert.doesNotMatch(JSON.stringify(await f.call(V,'getMarketListing',{id})),/QA_PRIVATE_qa-adopter|portrait-qa-adopter/);
 await f.call(O,'selectMarketApplicant',{id,applicantId:A});
 await assert.rejects(f.call(O,'confirmMarketCompletion',{id}),{code:'CONFLICT'});
 await f.call(A,'respondAdoptionInvitation',{id,accepted:true});
 const agreement=(await f.call(O,'prepareAdoptionAgreement',{id,note:'测试双方已核对健康和免费交接条件',requestId:'qa-agreement'})).item.agreement;
 for(const who of [O,A])await f.call(who,'confirmAdoptionAgreement',{id,version:agreement.version,accepted:true});
 const handover=(await f.call(O,'prepareAdoptionHandover',{id,occurredAt:EPOCH,note:'测试双方实际交接，宠物资料一致',requestId:'qa-handover'})).item.handover;
 for(const who of [O,A])await f.call(who,'confirmMarketCompletion',{id,handoverVersion:handover.version,accepted:true});
 assert.deepEqual((await f.call(O,'getMarketListing',{id})).item.followupSchedule.map(x=>x.day),[3,7,15,30]);
 for(const day of [3,7,15,30]){
  f.setTime(EPOCH+day*DAY-1);
  if(day===30)await assert.rejects(f.call(O,'finalizeAdoption',{id,accepted:true,reviewedFollowupCount:3}),{code:'TOO_EARLY'});
  f.setTime(EPOCH+day*DAY);
  const row={id,day,wellbeing:'well',note:'QA_FOLLOWUP_PRIVATE 第'+day+'天照片',photoTickets:[f.photo(A,'followup-'+day)],requestId:'qa-followup-'+day};
  await f.call(A,'recordAdoptionFollowup',row);await f.call(A,'recordAdoptionFollowup',row);
  const item=(await f.call(O,'getMarketListing',{id})).item;
  assert.equal(item.followups.length,[3,7,15,30].indexOf(day)+1);
  assert.equal(item.status,'followup');
  for(const who of [V,R])assert.doesNotMatch(JSON.stringify(await f.call(who,'getMarketListing',{id})),/QA_FOLLOWUP_PRIVATE|followup-30|followupSchedule/);
 }
 await assert.rejects(f.call(A,'finalizeAdoption',{id,accepted:true,reviewedFollowupCount:4}),{code:'FORBIDDEN'});
 assert.equal((await f.call(O,'finalizeAdoption',{id,accepted:true,reviewedFollowupCount:4})).item.status,'completed');
 t.diagnostic('7 synthetic roles; review separation; invitation/agreement/handover; 3/7/15/30 day photos; original owner closure. Clock accelerated; media approvals simulated.');
});

test('QA-A16/A17 approved carer completes two agreed visits and both parties close the task',async t=>{
 const f=await createDemoFixture();const {application,review}=require('./helpers/carer-fixture'),{plan,exit}=require('./helpers/care-safety-fixture');
 await f.call(O,'submitMarketOwner',require('./helpers/owner-fixture'));
 const fields={serviceVisits:2,serviceTasks:plan.tasks,street:'测试街道',petIntroduction:'仅用于隔离测试的宠物习惯简介',photoTickets:[f.photo(O,'qa-care-photo')],kind:'care',accepted:true,consentVersion:CARE_CONSENT_VERSION,title:'QA猫咪两次上门喂养',city:'测试城市',district:'测试片区',description:'仅用于隔离测试，不是真实任务',petType:'cat',health:'仅测试猫咪健康与喂养安排',serviceType:'feed',serviceDate:'2026-12-17',timeSlot:'中午及下午',duration:'每次30分钟',priceCents:5000,requestId:'qa-care-task'};
 const id=(await f.call(O,'createMarketListing',fields)).item.id;
 await f.call(R,'reviewMarketListing',{id,decision:'approved',confirmed:true});
 await assert.rejects(f.call(C,'applyMarket',{id,note:'仅用于测试的照护申请说明',accepted:true,consentVersion:CARE_CONSENT_VERSION}),{code:'CARER_REQUIRED'});
 await f.call(C,'submitMarketCarer',application);
 await f.call(R,'reviewMarketCarer',{id:C,decision:'approved',confirmed:true,checks:review});
 assert.equal((await f.call(C,'getMarketCarer')).carer.identityStatus,'unverified');
 assert.equal((await f.call(V,'getMarketCarer',{id:C})).carer,null);
 await f.call(C,'applyMarket',{id,note:'能按约定时间照顾猫咪',accepted:true,consentVersion:CARE_CONSENT_VERSION});
 await f.call(O,'selectMarketApplicant',{id,applicantId:C});
 await f.call(O,'simulateCarePayment',{id,requestId:'qa-prepay',outcome:'success',accepted:true,termsVersion:require('../miniprogram/services/care-payment').VERSION});
 for(const visit of [1,2]){
  await f.call(C,'startCareVisit',{id,version:1,visit,accepted:true,requestId:'qa-start-'+visit});
  await f.call(C,'finishCareVisit',{id,version:1,visit,tasks:plan.tasks,exit,requestId:'qa-finish-'+visit});
 }
 const current=(await f.call(O,'getMarketListing',{id})).item;
 for(const who of [C,O])await f.call(who,'confirmMarketCompletion',{id,version:1,revision:current.careRevision,checks:exit,accepted:true});
 assert.equal((await f.call(O,'getMarketListing',{id})).item.status,'completed');
 assert.equal((await f.call(O,'getMarketListing',{id})).item.carePayment.settlement.status,'processing');
 await f.call(R,'simulateCareTransfer',{id,requestId:'qa-settle',kind:'settlement',outcome:'success'});
 assert.equal((await f.call(O,'getMarketListing',{id})).item.carePayment.settlement.status,'succeeded');
 t.diagnostic('Simulated prepayment and settlement; two service visits and bilateral completion; qualification review remains unverified identity; no payment or actual attendance validated.');
});

test('QA-A07/A08 mutual pet choices create a private chat without automatic messages and blocks revoke access',async t=>{
 const f=await createDemoFixture();
 for(const who of [O,A,V])await f.call(who,'savePetFriendCard',{petId:'pet-'+who,expectedRevision:0,enabled:true,city:'测试城市',district:'测试片区',size:'small',energy:'medium',meeting:'outdoor',traits:['慢热'],note:'合成测试交友卡'});
 const choose=async(who,to)=>{const hub=await f.call(who,'getPetFriendHub',{petId:'pet-'+who});const card=hub.items.find(x=>x.ownerId===to);assert.ok(card);return f.call(who,'choosePetFriend',{petId:'pet-'+who,targetUserId:to,targetPetId:'pet-'+to,fromVersion:hub.own.version,toVersion:card.version,choice:'like'});};
 await choose(O,A);
 await assert.rejects(f.call(O,'openPetFriendChat',{petId:'pet-'+O,targetUserId:A,targetPetId:'pet-'+A}),{code:'MATCH_REQUIRED'});
 assert.equal((await choose(A,O)).matched,true);
 const chat=(await f.call(A,'openPetFriendChat',{petId:'pet-'+A,targetUserId:O,targetPetId:'pet-'+O})).conversation;
 assert.equal(f.state().chatMessages.length,0);
 await f.call(O,'sendChatMessage',{conversationId:chat.id,text:'QA合成账号问候',requestId:'qa-greeting'});
 assert.equal((await f.call(A,'getChatMessages',{conversationId:chat.id})).items[0].text,'QA合成账号问候');
 await assert.rejects(f.call(V,'getChatMessages',{conversationId:chat.id}),{code:'NOT_FOUND'});
 await f.call(A,'blockUser',{userId:O,block:true});
 assert.equal((await f.call(O,'getPetFriendHub',{petId:'pet-'+O})).matches.length,0);
 await assert.rejects(f.call(O,'sendChatMessage',{conversationId:chat.id,text:'不能继续发送',requestId:'qa-blocked'}));
 t.diagnostic('Mutual choices and chat exercised through the demo adapter; no cloud match or real user message.');
});
