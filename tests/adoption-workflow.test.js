'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createMarketEngine,TABLES}=require('../miniprogram/services/market-engine');
const {driveSync}=require('../miniprogram/services/place-engine');
const DAY=86400000,START=Date.parse('2026-12-16T04:00:00Z');
const details={sourceKind:'owner',sourceEvidence:'从幼年开始照顾，有连续照片和诊疗记录',vaccination:'unknown',deworming:'self_reported',neutering:'unknown',behavior:'亲人，尚未发现攻击行为，与其他动物相处情况未知',adultConfirmed:true,authorityConfirmed:true};
const conditions={adultConfirmed:true,household:'同住人同意',housing:'住房允许养猫，已封窗',experience:'养猫三年，家中没有其他宠物',carePlan:'每天早晚照顾，外出由家人协助',medicalPlan:'附近有医院，能承担日常照护与必要就医'};
function fixture(){
 let time=START;const data=Object.fromEntries(TABLES.concat('uploads','blocks').map(t=>[t,new Map()]));
 const store={get:(t,id)=>structuredClone(data[t].get(id)||null),all:(t,f={})=>[...data[t].values()].filter(r=>Object.entries(f).every(([k,v])=>r[k]===v)).map(r=>structuredClone(r)),set:(t,id,r)=>data[t].set(id,structuredClone({...r,id})),remove:(t,id)=>data[t].delete(id)};
 const engine=createMarketEngine({now:()=>time,careEnabled:true});
 const call=(userId,action,p={})=>{const backup=structuredClone(data);try{if(['createMarketListing','updateAdoptionListing','applyMarket'].includes(action)&&p.consentVersion===undefined&&(p.kind==='adoption'||(data.market_listings.get(p.id)||{}).kind==='adoption'))p={...p,consentVersion:require('../miniprogram/services/adoption-engine').CONSENT_VERSION};if(action==='applyMarket'&&!Object.hasOwn(p,'portraitTicket')){const ticket='portrait-'+userId;if(!data.uploads.has(ticket))data.uploads.set(ticket,{userId,status:'complete',fileId:'private://'+ticket});p={...p,portraitTicket:ticket};}return driveSync(engine.execute(action,p,{userId,lifecycleId:'life-'+userId,isAdmin:['admin','reviewer'].includes(userId),demo:true}),store);}catch(e){Object.keys(data).forEach(k=>data[k]=backup[k]);throw e;}};
 const photo=(who,key)=>data.uploads.set(key,{userId:who,status:'complete',fileId:'private://'+key});
 const create=(who='owner',overrides={})=>{photo(who,'listing-photo');return call(who,'createMarketListing',{kind:'adoption',title:'小猫找新家',city:'上海',district:'闵行区',description:'亲人活泼的小猫，寻找认真负责的新家庭',petType:'cat',age:'三个月',health:'已知情况如实说明，疫苗记录待核实',reason:'家庭照顾能力不足',requirements:'家人同意并做好防护',free:true,adoptionDetails:details,photoTickets:['listing-photo'],requestId:'listing-request',...overrides}).item.id;};
 const publish=()=>{const id=create();call('admin','reviewMarketListing',{id,decision:'approved',confirmed:true,checks:{source:true,pet:true,health:true,free:true,privacy:true}});return id;};
 const match=id=>{call('alice','applyMarket',{id,note:'认真准备长期照顾这只猫咪',accepted:true,conditions});call('owner','selectMarketApplicant',{id,applicantId:'alice'});call('alice','respondAdoptionInvitation',{id,accepted:true});};
 const handover=id=>{match(id);let item=call('owner','prepareAdoptionAgreement',{id,note:'同城当面交接，已阅读健康和行为披露，不收取任何费用',requestId:'agreement-request'}).item;for(const who of ['owner','alice'])call(who,'confirmAdoptionAgreement',{id,version:item.agreement.version,accepted:true});item=call('owner','prepareAdoptionHandover',{id,occurredAt:time,note:'当面核对宠物一致，无新增健康差异，附带现有诊疗记录',requestId:'handover-request'}).item;for(const who of ['owner','alice'])call(who,'confirmMarketCompletion',{id,handoverVersion:item.handover.version,accepted:true});};
 const completePhotos=id=>{for(const day of [3,7,15,30]){const ticket='complete-'+day;photo('alice',ticket);call('alice','recordAdoptionFollowup',{id,day,note:'合成测试近期照片',wellbeing:'well',photoTickets:[ticket],requestId:'complete-photo-'+day});}};
 return {call,data,create,publish,match,handover,photo,completePhotos,setTime:t=>time=t};
}
test('adoption administrator cannot approve own listing, and review evidence is required',()=>{const f=fixture(),id=f.create('admin');assert.throws(()=>f.call('admin','reviewMarketListing',{id,decision:'approved',confirmed:true}),{code:'FORBIDDEN'});assert.throws(()=>f.call('reviewer','reviewMarketListing',{id,decision:'approved',confirmed:true}),{code:'INVALID_INPUT'});});
test('adoption application no longer requires household text or a separate application note',()=>{
 const f=fixture(),id=f.publish(),remaining={...conditions};delete remaining.household;
 assert.throws(()=>f.call('alice','applyMarket',{id,accepted:true,conditions:{...remaining,housing:''}}),{code:'INVALID_INPUT'});
 assert.throws(()=>f.call('alice','applyMarket',{id,accepted:false,conditions:remaining}),{code:'INVALID_INPUT'});
 const payload={id,accepted:true,conditions:remaining};f.call('alice','applyMarket',payload);f.call('alice','applyMarket',payload);
 const app=f.data.market_listings.get(id).applications[0];assert.equal(app.note,'');assert.equal(Object.hasOwn(app.conditions,'household'),false);assert.equal(app.conditions.housing,conditions.housing);
});
test('adoption invitation requires applicant acceptance before agreement and handover',()=>{const f=fixture(),id=f.publish();f.call('alice','applyMarket',{id,note:'准备充分，能长期负责地照顾',accepted:true,conditions});f.call('owner','selectMarketApplicant',{id,applicantId:'alice'});assert.equal(f.call('alice','getMarketListing',{id}).item.status,'invited');assert.throws(()=>f.call('owner','confirmMarketCompletion',{id}),{code:'CONFLICT'});assert.throws(()=>f.call('owner','respondAdoptionInvitation',{id,accepted:true}),{code:'FORBIDDEN'});f.call('alice','respondAdoptionInvitation',{id,accepted:true});assert.equal(f.call('owner','getMarketListing',{id}).item.status,'matched');assert.throws(()=>f.call('owner','confirmMarketCompletion',{id}),{code:'CONFLICT'});});
test('handover starts four private followups and only sender can finalize after thirty full days',()=>{const f=fixture(),id=f.publish();f.handover(id);let item=f.call('alice','getMarketListing',{id}).item;assert.equal(item.status,'followup');assert.deepEqual(item.followupSchedule.map(s=>s.day),[3,7,15,30]);assert.throws(()=>f.call('owner','finalizeAdoption',{id,accepted:true,reviewedFollowupCount:0}),{code:'TOO_EARLY'});f.setTime(START+30*DAY-1);assert.throws(()=>f.call('owner','finalizeAdoption',{id,accepted:true,reviewedFollowupCount:0}),{code:'TOO_EARLY'});f.setTime(START+30*DAY);assert.equal(f.call('owner','getMarketListing',{id}).item.status,'followup');assert.throws(()=>f.call('alice','finalizeAdoption',{id,accepted:true,reviewedFollowupCount:0}),{code:'FORBIDDEN'});f.completePhotos(id);item=f.call('owner','finalizeAdoption',{id,accepted:true,reviewedFollowupCount:4}).item;assert.equal(item.status,'completed');assert.equal(item.finalizedAt,START+30*DAY);assert.equal(f.call('owner','finalizeAdoption',{id,accepted:true,reviewedFollowupCount:0}).item.finalizedAt,item.finalizedAt);});
test('followup photos use owned tickets, stay private and stable retries do not duplicate or fabricate checkpoints',()=>{const f=fixture(),id=f.publish();f.handover(id);f.setTime(START+3*DAY);f.photo('alice','followup-photo');const p={id,day:3,note:'吃喝正常，正在适应新家',wellbeing:'well',photoTickets:['followup-photo'],requestId:'followup-request'};f.call('alice','recordAdoptionFollowup',p);f.call('alice','recordAdoptionFollowup',p);const owner=f.call('owner','getMarketListing',{id}).item;assert.equal(owner.followups.length,1);assert.equal(owner.followupSchedule.filter(s=>s.submittedAt).length,1);assert.deepEqual(owner.followups[0].photos,['private://followup-photo']);assert.throws(()=>f.call('viewer','getMarketListing',{id}),{code:'NOT_FOUND'});assert.doesNotMatch(JSON.stringify(f.call('viewer','listMarket',{kind:'adoption'})),/followup-photo|吃喝正常|followupSchedule|agreement/);assert.doesNotMatch(JSON.stringify(f.call('admin','getMarketListing',{id})),/followup-photo|吃喝正常/);assert.throws(()=>f.call('alice','recordAdoptionFollowup',{...p,note:'修改同一请求的内容'}),{code:'IDEMPOTENCY_CONFLICT'});assert.throws(()=>f.call('owner','recordAdoptionFollowup',{...p,requestId:'another-request'}),{code:'FORBIDDEN'});});
test('agreement versions and partial handovers block stale confirmation and ordinary cancellation',()=>{const f=fixture(),id=f.publish();f.match(id);const first=f.call('owner','prepareAdoptionAgreement',{id,note:'第一次协商的当面交接约定',requestId:'agreement-first'}).item;const second=f.call('owner','prepareAdoptionAgreement',{id,note:'第二次协商修改交接安排',requestId:'agreement-second'}).item;assert.throws(()=>f.call('alice','confirmAdoptionAgreement',{id,version:first.agreement.version,accepted:true}),{code:'CONFLICT'});for(const who of ['owner','alice'])f.call(who,'confirmAdoptionAgreement',{id,version:second.agreement.version,accepted:true});const row=f.call('owner','prepareAdoptionHandover',{id,occurredAt:START,note:'核对信息一致，宠物已实际交给领养人',requestId:'handover-partial'}).item;f.call('owner','confirmMarketCompletion',{id,handoverVersion:row.handover.version,accepted:true});assert.throws(()=>f.call('alice','closeMarketListing',{id,note:'改为普通取消试图重开'}),{code:'HANDOVER_REVIEW_REQUIRED'});});
test('expired invitations reopen application without selecting an applicant automatically',()=>{const f=fixture(),id=f.publish();f.call('alice','applyMarket',{id,note:'认真准备长期照顾这只猫咪',accepted:true,conditions});f.call('owner','selectMarketApplicant',{id,applicantId:'alice'});f.setTime(START+2*DAY+1);assert.throws(()=>f.call('alice','respondAdoptionInvitation',{id,accepted:true}),{code:'INVITATION_EXPIRED'});f.call('owner','cancelAdoptionMatch',{id,note:'邀请过期，重新开放匹配'});assert.equal(f.call('owner','getMarketListing',{id}).item.status,'open');});
test('a claimed safety case blocks closure, hides public entry without losing handover, and requires independent appeal reviewer',()=>{
 const f=fixture(),id=f.publish();f.handover(id);f.setTime(START+30*DAY);
 const report=f.call('owner','submitMarketFeedback',{id,note:'需要核查宠物实际安置和交接情况',requestId:'report-0001'}).feedback;
 f.call('admin','claimMarketFeedback',{id:report.id,pause:true,note:'双方对交接后的安置事实存在争议'});
 assert.throws(()=>f.call('owner','finalizeAdoption',{id,accepted:true,reviewedFollowupCount:0}),{code:'CONFLICT'});
 f.call('admin','reviewMarketFeedback',{id:report.id,note:'已核实交接事实，暂隐藏公开展示，双方继续按约照顾',hide:true});
 const row=f.call('owner','getMarketListing',{id}).item;assert.equal(row.status,'followup');assert.equal(row.handoverAt,START);
 assert.throws(()=>f.call('viewer','getMarketListing',{id}),{code:'NOT_FOUND'});
 f.call('owner','appealMarketFeedback',{id:report.id,note:'补充信息，希望其他人员重新复核'});
 assert.throws(()=>f.call('admin','claimMarketFeedback',{id:report.id}),{code:'FORBIDDEN'});
 f.call('reviewer','claimMarketFeedback',{id:report.id});f.call('reviewer','reviewMarketFeedback',{id:report.id,note:'复核新增说明后维持处理，并告知双方原因'});
 f.completePhotos(id);assert.equal(f.call('owner','finalizeAdoption',{id,accepted:true,reviewedFollowupCount:4}).item.status,'completed');
});
test('scheduled followup tasks are derived without duplicates and never declare completion for silence',()=>{
 const f=fixture(),id=f.publish();f.handover(id);assert.equal(f.call('alice','listMarketTasks').items.length,0);f.setTime(START+7*DAY);
 const tasks=f.call('alice','listMarketTasks').items;assert.equal(tasks.length,2);assert.deepEqual(f.call('alice','listMarketTasks').items,tasks);
 f.setTime(START+30*DAY);assert.equal(f.call('alice','listMarketTasks').items.length,4);assert.match(f.call('owner','listMarketTasks').items[0].note,/满30天/);assert.equal(f.call('owner','getMarketListing',{id}).item.status,'followup');
});
test('demo account clearing removes the selected applicants private agreement and followup data',()=>{
 const {cleanUserRecord}=require('../miniprogram/services/market-engine');const f=fixture(),id=f.publish();f.handover(id);f.setTime(START+3*DAY);f.photo('alice','private-photo');f.call('alice','recordAdoptionFollowup',{id,day:3,note:'PRIVATE_NOTE 适应良好',wellbeing:'well',photoTickets:['private-photo'],requestId:'cleanup-followup'});const cleaned=cleanUserRecord(f.data.market_listings.get(id),'alice');assert.equal(cleaned.status,'closed');assert.equal(cleaned.agreement,null);assert.equal(cleaned.handover,null);assert.deepEqual(cleaned.followups,[]);assert.doesNotMatch(JSON.stringify(cleaned),/PRIVATE_NOTE|private-photo|life-alice/);
});
test('rematching does not reveal the previous applicants private agreement to the new applicant',()=>{
 const f=fixture(),id=f.publish();f.match(id);
 f.call('owner','prepareAdoptionAgreement',{id,note:'ALICE_PRIVATE_AGREEMENT 仅第一次领养双方可查看的约定',requestId:'first-private-agreement'});
 f.call('owner','cancelAdoptionMatch',{id,note:'未交接，双方决定取消本次匹配'});
 f.call('bob','applyMarket',{id,note:'准备好长期照顾这只猫咪',accepted:true,conditions:{...conditions,carePlan:'BOB_PRIVATE_CONDITIONS 每天亲自照顾'}});
 f.call('owner','selectMarketApplicant',{id,applicantId:'bob'});
 f.call('bob','respondAdoptionInvitation',{id,accepted:true});
 f.call('owner','prepareAdoptionAgreement',{id,note:'BOB_PRIVATE_AGREEMENT 第二次匹配的交接约定',requestId:'second-private-agreement'});
 assert.doesNotMatch(JSON.stringify(f.call('bob','getMarketListing',{id})),/ALICE_PRIVATE_AGREEMENT/);
 const previous=f.call('alice','getMarketListing',{id}).item;
 assert.match(JSON.stringify(previous.agreementHistory),/ALICE_PRIVATE_AGREEMENT/);
 assert.doesNotMatch(JSON.stringify(previous),/BOB_PRIVATE_CONDITIONS|BOB_PRIVATE_AGREEMENT/);
 assert.equal(previous.agreement,undefined);assert.equal(previous.handover,undefined);assert.equal(previous.followups,undefined);
 assert.throws(()=>f.call('viewer','getMarketListing',{id}),{code:'NOT_FOUND'});assert.doesNotMatch(JSON.stringify(f.call('admin','getMarketListing',{id})),/PRIVATE_AGREEMENT|PRIVATE_CONDITIONS/);
 assert.match(JSON.stringify(f.call('owner','getMarketListing',{id})),/ALICE_PRIVATE_AGREEMENT/);
});
test('previously unselected applicant can actively reapply after a match is cancelled',()=>{
 const f=fixture(),id=f.publish();f.call('bob','applyMarket',{id,note:'此前提交的照护准备说明',accepted:true,conditions});f.match(id);
 assert.equal(f.call('bob','getMarketListing',{id}).item.myApplication.status,'not_selected');
 f.call('owner','cancelAdoptionMatch',{id,note:'交接前取消匹配，重新接受申请'});
 assert.equal(f.call('bob','getMarketListing',{id}).item.myApplication.status,'not_selected');
 f.call('bob','applyMarket',{id,note:'再次确认愿意领养并补充准备情况',accepted:true,conditions});
 assert.equal(f.call('bob','getMarketListing',{id}).item.myApplication.status,'pending');
});
test('new followup invalidates a senders earlier final confirmation until it is reviewed',()=>{
 const f=fixture(),id=f.publish();f.handover(id);f.setTime(START+30*DAY);
 f.completePhotos(id);const viewed=f.call('owner','getMarketListing',{id}).item;
 f.call('alice','recordAdoptionFollowup',{id,requestId:'new-important-feedback',day:0,note:'照护出现困难，希望先协商如何继续安置',wellbeing:'rehoming',photoTickets:[]});
 assert.throws(()=>f.call('owner','finalizeAdoption',{id,accepted:true,reviewedFollowupCount:viewed.followups.length}),{code:'FOLLOWUP_CHANGED'});
 assert.equal(f.call('owner','getMarketListing',{id}).item.status,'followup');
 for(const count of [undefined,null,'1',-1,1.5])assert.throws(()=>f.call('owner','finalizeAdoption',{id,accepted:true,reviewedFollowupCount:count}),{code:'FOLLOWUP_CHANGED'});
 assert.equal(f.call('owner','finalizeAdoption',{id,accepted:true,reviewedFollowupCount:5}).item.status,'completed');
 f.call('alice','recordAdoptionFollowup',{id,requestId:'after-completed-feedback',day:0,note:'协商后已安排家人帮助照顾',wellbeing:'well',photoTickets:[]});
 assert.equal(f.call('owner','finalizeAdoption',{id,accepted:true,reviewedFollowupCount:5}).item.status,'completed');
});
for(const blockKey of ['owner__alice','alice__owner'])test('blocking '+blockKey+' after invitation prevents accepting but still permits declining',()=>{
 const f=fixture(),id=f.publish();f.call('alice','applyMarket',{id,note:'愿意长期照顾这只小猫咪',accepted:true,conditions});f.call('owner','selectMarketApplicant',{id,applicantId:'alice'});
 f.data.blocks.set(blockKey,{id:blockKey});
 assert.throws(()=>f.call('alice','respondAdoptionInvitation',{id,accepted:true}),{code:'FORBIDDEN'});
 assert.equal(f.call('owner','getMarketListing',{id}).item.status,'invited');
 f.call('alice','respondAdoptionInvitation',{id,accepted:false});assert.equal(f.call('owner','getMarketListing',{id}).item.status,'open');
});

test('adoption breed survives public detail, editing and agreement snapshots with validation',()=>{
 const f=fixture(),id=f.create('owner',{petType:'dog',adoptionDetails:{...details,breed:' 柯基 '}});
 assert.equal(f.call('owner','getMarketListing',{id}).item.adoptionDetails.breed,'柯基');
 f.call('admin','reviewMarketListing',{id,decision:'approved',confirmed:true,checks:{source:true,pet:true,health:true,free:true,privacy:true}});
 const publicItem=f.call('bob','getMarketListing',{id}).item;assert.equal(publicItem.adoptionDetails.breed,'柯基');assert.equal(publicItem.petType,'dog');assert.equal(publicItem.adoptionDetails.sourceEvidence,undefined);
 f.match(id);const agreement=f.call('owner','prepareAdoptionAgreement',{id,note:'双方当面核对宠物身份并免费交接',requestId:'breed-agreement'}).item.agreement;
 assert.equal(agreement.pet.details.breed,'柯基');assert.equal(agreement.pet.petType,'dog');
 assert.match(require('../miniprogram/market/adoption-view').agreementText(agreement),/品种：柯基/);
 const invalid=fixture();assert.throws(()=>invalid.create('owner',{adoptionDetails:{...details,breed:'犬'.repeat(41)}}),{code:'INVALID_INPUT'});
});
test('older adoption data remains compatible without pet category or redundant description',()=>{
 const f=fixture(),id=f.create('owner',{petType:undefined,description:undefined});const item=f.call('owner','getMarketListing',{id}).item;
 assert.equal(item.petType,'');assert.equal(item.description,'');
});
test('medical proof photos are category-bound, owned, private and retained on edits',()=>{
 const f=fixture();f.photo('owner','vaccine-proof');
 const id=f.create('owner',{adoptionDetails:{...details,vaccination:'document_available'},medicalTickets:{vaccination:['vaccine-proof']}});
 assert.deepEqual(f.call('owner','getMarketListing',{id}).item.medicalPhotos.vaccination,['private://vaccine-proof']);
 assert.deepEqual(f.call('admin','getMarketListing',{id}).item.medicalPhotos.vaccination,['private://vaccine-proof']);
 f.call('admin','reviewMarketListing',{id,decision:'approved',confirmed:true,checks:{source:true,pet:true,health:true,free:true,privacy:true}});
 for(const who of ['viewer','admin','alice'])assert.doesNotMatch(JSON.stringify(f.call(who,'getMarketListing',{id})),/vaccine-proof|medicalPhotos/);
 f.match(id);assert.deepEqual(f.call('alice','getMarketListing',{id}).item.medicalPhotos.vaccination,['private://vaccine-proof']);
 f.call('owner','cancelAdoptionMatch',{id,note:'尚未交接，双方取消本次匹配'});
 assert.equal(f.call('alice','getMarketListing',{id}).item.medicalPhotos,undefined);
 const row=f.data.market_listings.get(id);const p=Object.fromEntries(['kind','title','city','district','age','health','reason','requirements','free','adoptionDetails'].map(k=>[k,row[k]]));
 const edited=f.call('owner','updateAdoptionListing',{...p,id,requestId:'medical-edit-001',medicalTickets:{}}).item;
 assert.deepEqual(edited.medicalPhotos.vaccination,['private://vaccine-proof']);
 assert.ok(require('../miniprogram/services/market-engine').adoptionMedia(f.data.market_listings.get(id)).includes('private://vaccine-proof'));
 const cleared=f.call('owner','updateAdoptionListing',{...p,id,requestId:'medical-edit-002',adoptionDetails:details,medicalTickets:{}}).item;
 assert.deepEqual(cleared.medicalPhotos.vaccination,[]);
});
test('medical proof claims require evidence and reject foreign, pending or reused photo tickets',()=>{
 for(const scenario of ['missing','foreign','pending','duplicate','unknown-category','wrong-status']){
  const f=fixture();f.photo(scenario==='foreign'?'alice':'owner','medical-proof');if(scenario==='pending')f.data.uploads.get('medical-proof').status='pending';
  const medicalTickets=scenario==='unknown-category'?{fake:['medical-proof']}:{vaccination:scenario==='missing'?[]:['medical-proof']};if(scenario==='duplicate')medicalTickets.deworming=['medical-proof'];
  assert.throws(()=>f.create('owner',{adoptionDetails:{...details,vaccination:scenario==='wrong-status'?'unknown':'document_available',deworming:scenario==='duplicate'?'document_available':details.deworming},medicalTickets}),e=>['INVALID_INPUT','UPLOAD_UNAVAILABLE'].includes(e.code));
  assert.equal(f.data.market_listings.size,0);assert.equal(f.data.uploads.get('medical-proof').marketId,undefined);
 }
});

test('adopter portrait is mandatory and accepts only owned approved unused images',()=>{
 for(const state of ['missing','foreign','pending','video','used']){
  const f=fixture(),id=f.publish();f.photo(state==='foreign'?'bob':'alice','portrait');const upload=f.data.uploads.get('portrait');
  if(state==='pending')upload.status='pending';if(state==='video')upload.mediaType='video';if(state==='used')upload.postId='public-post';
  assert.throws(()=>f.call('alice','applyMarket',{id,note:'认真准备长期照顾这只猫咪',accepted:true,conditions,portraitTicket:state==='missing'?'':'portrait'}),e=>['INVALID_INPUT','UPLOAD_UNAVAILABLE'].includes(e.code));
  assert.equal(f.data.market_listings.get(id).applications.length,0);
 }
});
test('adopter portrait is private, retained by media cleanup and bound to retry content',()=>{
 const f=fixture(),id=f.publish();f.photo('alice','portrait-private');const p={id,note:'认真准备长期照顾这只猫咪',accepted:true,conditions,portraitTicket:'portrait-private'};
 f.call('alice','applyMarket',p);f.call('alice','applyMarket',p);
 assert.equal(f.call('alice','getMarketListing',{id}).item.myApplication.portraitPhoto,'private://portrait-private');
 assert.equal(f.call('owner','getMarketListing',{id}).item.applications[0].portraitPhoto,'private://portrait-private');
 for(const who of ['bob','viewer','admin'])assert.doesNotMatch(JSON.stringify(f.call(who,'getMarketListing',{id})),/portrait-private/);
 assert.doesNotMatch(JSON.stringify(f.call('owner','listMarket',{kind:'adoption'})),/portrait-private/);
 assert.ok(require('../miniprogram/services/market-engine').adoptionMedia(f.data.market_listings.get(id)).includes('private://portrait-private'));
 assert.throws(()=>f.call('alice','applyMarket',{...p,portraitTicket:'changed-photo'}),{code:'IDEMPOTENCY_CONFLICT'});
 const report=f.call('owner','submitMarketFeedback',{id,note:'请协助核查申请资料真实性',requestId:'portrait-case'}).feedback;
 assert.match(JSON.stringify(f.call('admin','claimMarketFeedback',{id:report.id})),/portrait-private/);
});

test('four photo checkpoints are required, text updates cannot unlock closure or dismiss reminders',()=>{
 const f=fixture(),id=f.publish();f.handover(id);f.setTime(START+30*DAY);
 assert.throws(()=>f.call('alice','recordAdoptionFollowup',{id,day:3,note:'只写文字不能替代照片',wellbeing:'well',photoTickets:[],requestId:'text-checkpoint'}),{code:'INVALID_INPUT'});
 // Historic text-only checkpoint must remain a task requiring a photo supplement.
 const row=f.data.market_listings.get(id);row.followupSchedule[0].submittedAt=START+3*DAY;
 assert.equal(f.call('alice','listMarketTasks').items.length,4);
 assert.equal(f.call('owner','getMarketListing',{id}).item.canFinalize,false);
 assert.throws(()=>f.call('owner','finalizeAdoption',{id,accepted:true,reviewedFollowupCount:0}),{code:'FOLLOWUP_INCOMPLETE'});
 for(const day of [3,7,15,30]){f.photo('alice','required-'+day);f.call('alice','recordAdoptionFollowup',{id,day,note:'近期照片补充记录',wellbeing:'well',photoTickets:['required-'+day],requestId:'checkpoint-'+day});}
 assert.equal(f.call('owner','getMarketListing',{id}).item.canFinalize,true);
 assert.equal(f.call('owner','finalizeAdoption',{id,accepted:true,reviewedFollowupCount:4}).item.status,'completed');
});

test('publishing and applying require the displayed document version and record actor-specific receipts',()=>{
 const f=fixture();assert.throws(()=>f.create('owner',{consentVersion:'old'}),{code:'AGREEMENT_CHANGED'});
 const id=f.publish(),version=require('../miniprogram/services/adoption-engine').CONSENT_VERSION;
 assert.equal(f.call('owner','getMarketListing',{id}).item.declarationReceipt.version,version);
 assert.throws(()=>f.call('alice','applyMarket',{id,note:'认真准备长期照顾这只猫咪',accepted:true,conditions,consentVersion:'old'}),{code:'AGREEMENT_CHANGED'});
 f.call('alice','applyMarket',{id,note:'认真准备长期照顾这只猫咪',accepted:true,conditions,consentVersion:version});
 const receipt=f.call('alice','getMarketListing',{id}).item.myApplication.consentReceipt;
 assert.equal(receipt.userId,'alice');assert.equal(receipt.listingId,id);assert.equal(receipt.acceptedAt,START);assert.equal(receipt.method,'online_confirmation');
 assert.doesNotMatch(JSON.stringify(f.call('viewer','getMarketListing',{id})),/consentReceipt|declarationReceipt/);
});

test('followup upload tickets without an actual image never complete a checkpoint or consume the ticket',()=>{
 for(const fileId of [undefined,null,'','   ']){
  const f=fixture(),id=f.publish();f.handover(id);f.setTime(START+3*DAY);f.photo('alice','broken-photo');f.data.uploads.get('broken-photo').fileId=fileId;
  assert.throws(()=>f.call('alice','recordAdoptionFollowup',{id,day:3,note:'测试图片不可用',wellbeing:'well',photoTickets:['broken-photo'],requestId:'broken-followup'}),{code:'UPLOAD_UNAVAILABLE'});
  assert.equal(f.data.market_listings.get(id).followups.length,0);assert.equal(f.data.uploads.get('broken-photo').marketId,undefined);
 }
});
test('historic empty photo references never satisfy reminders or closure even with submitted timestamps',()=>{
 const f=fixture(),id=f.publish();f.handover(id);f.setTime(START+30*DAY);const row=f.data.market_listings.get(id);
 row.followups=[3,7,15,30].map((day,i)=>({day,userId:'alice',createdAt:START+day*DAY,photos:[[null],[''],['   '],[]][i],note:'旧数据缺少有效照片'}));
 row.followupSchedule.forEach(s=>s.submittedAt=START+s.day*DAY);
 const item=f.call('owner','getMarketListing',{id}).item;assert.equal(item.canFinalize,false);assert.ok(item.followupSchedule.every(s=>!s.photoComplete));
 assert.equal(f.call('alice','listMarketTasks').items.length,4);assert.throws(()=>f.call('owner','finalizeAdoption',{id,accepted:true,reviewedFollowupCount:4}),{code:'FOLLOWUP_INCOMPLETE'});
});
test('missing or stale followup schedules recover from actual handover time and cannot allow early photos',()=>{
 for(const schedule of [[],[{day:3,dueAt:START,submittedAt:null}]]){
  const f=fixture(),id=f.publish();f.handover(id);f.data.market_listings.get(id).followupSchedule=schedule;f.setTime(START+DAY);f.photo('alice','early-photo');
  assert.throws(()=>f.call('alice','recordAdoptionFollowup',{id,day:3,note:'尚未到回访时间',wellbeing:'well',photoTickets:['early-photo'],requestId:'early-followup'}),{code:'TOO_EARLY'});
  f.setTime(START+30*DAY);const item=f.call('alice','getMarketListing',{id}).item;assert.deepEqual(item.followupSchedule.map(s=>s.day),[3,7,15,30]);assert.equal(item.followupSchedule[0].dueAt,START+3*DAY);assert.equal(f.call('alice','listMarketTasks').items.length,4);
  f.completePhotos(id);assert.equal(f.call('alice','listMarketTasks').items.length,0);assert.equal(f.call('owner','getMarketListing',{id}).item.canFinalize,true);
 }
});

test('expanded adoption species survive persistence, public display and agreement snapshots',()=>{
 const kinds={rabbit:'兔子',hamster:'仓鼠',guinea_pig:'豚鼠',bird:'鸟类',fish:'鱼类',turtle:'龟类',other:'其他宠物'};
 const view=require('../miniprogram/services/market-view'),av=require('../miniprogram/market/adoption-view');
 for(const [petType,label] of Object.entries(kinds)){
  const f=fixture(),id=f.create('owner',{petType});
  f.call('admin','reviewMarketListing',{id,decision:'approved',confirmed:true,checks:{source:true,pet:true,health:true,free:true,privacy:true}});
  const item=f.call('viewer','getMarketListing',{id}).item;assert.equal(item.petType,petType);assert.equal(view.decorate(item).petText,label);
  f.match(id);const agreement=f.call('owner','prepareAdoptionAgreement',{id,note:'双方当面核对宠物身份并免费交接',requestId:'species-agreement'}).item.agreement;
  assert.equal(agreement.pet.petType,petType);assert.ok(av.agreementText(agreement).includes('种类：'+label));
 }
 assert.throws(()=>fixture().create('owner',{petType:'invalid-species'}),{code:'INVALID_INPUT'});
});


test('adjusting followup is saved and displayed distinctly without changing the completion rules',()=>{
 const f=fixture(),id=f.publish();f.handover(id);f.setTime(START+3*DAY);f.photo('alice','adjusting-photo');
 f.call('alice','recordAdoptionFollowup',{id,day:3,note:'吃喝正常，仍在适应新环境',wellbeing:'adjusting',photoTickets:['adjusting-photo'],requestId:'adjusting-followup'});
 const item=f.call('owner','getMarketListing',{id}).item;
 assert.equal(item.followups[0].wellbeing,'adjusting');assert.equal(item.followupSchedule[0].photoComplete,true);assert.equal(item.canFinalize,false);
 const view=require('../miniprogram/market/adoption-view').adoptionView(item);assert.equal(view.followups[0].stateText,'仍在适应');
 assert.throws(()=>f.call('alice','recordAdoptionFollowup',{id,day:0,note:'未知状态不可保存',wellbeing:'invalid',requestId:'invalid-followup'}),{code:'INVALID_INPUT'});
});

test('scheduled followups accept 1–3 photos and reject zero or more than three',()=>{
 for(const count of [0,1,2,3,4]){
  const f=fixture(),id=f.publish();f.handover(id);f.setTime(START+3*DAY);
  const photoTickets=Array.from({length:count},(_,i)=>'visit-photo-'+i);
  for(const ticket of photoTickets)f.photo('alice',ticket);
  const save=()=>f.call('alice','recordAdoptionFollowup',{id,day:3,wellbeing:'well',photoTickets,requestId:'visit-count-'+count});
  if(count===0||count===4){assert.throws(save,{code:'INVALID_INPUT'});assert.equal(f.call('alice','getMarketListing',{id}).item.followups.length,0);}
  else{save();assert.equal(f.call('alice','getMarketListing',{id}).item.followups[0].photos.length,count);}
 }
});
