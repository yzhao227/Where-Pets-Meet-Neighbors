'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {createDemoService}=require('../miniprogram/services/demo');
const {createSeed,newUser}=require('../miniprogram/data/seed');
const {createService,idFor}=require('../cloudfunctions/community/service');
const {createSqliteRepository}=require('./helpers/sqlite-repository');
const epoch=Date.parse('2026-12-16T04:00:00Z');
const adoptionDetails={sourceKind:'owner',sourceEvidence:'测试连续饲养和诊疗记录，不是真实用户',behavior:'亲人，测试未发现攻击行为',vaccination:'unknown',deworming:'unknown',neutering:'unknown',adultConfirmed:true,authorityConfirmed:true};
const conditions={adultConfirmed:true,household:'家人同意',housing:'允许养宠且已做好防护',experience:'测试养宠三年',carePlan:'每天照顾并有家人协助',medicalPlan:'可以及时就诊'};
const checks={source:true,pet:true,health:true,free:true,privacy:true};
const fields={kind:'adoption',title:'测试小猫寻找新家',city:'上海',district:'闵行区',description:'测试专用的真实场景说明，不能作为真实送养信息',petType:'cat',age:'3个月',health:'测试疫苗情况待确认',reason:'测试照顾不了幼猫',requirements:'测试家人同意并封窗',free:true,requestId:'test-create-0001'};
async function fixture(t,mode,options={}){
 let call,state,repo,service,current=epoch;
 if(mode==='demo'){
  let saved=createSeed(epoch);for(const who of ['owner','alice','bob','admin','unverified'])saved.users.push(newUser(who,who==='admin'));
  service=createDemoService({getStorageSync:()=>structuredClone(saved),setStorageSync:(_,v)=>{saved=structuredClone(v);},removeStorageSync(){}},{now:()=>current});
  call=async(who,action,p={})=>{saved.currentUserId=who;return service.call(action,p);};
  for(const who of ['owner','alice','bob','admin'])await call(who,'demoVerifyIdentity',{consent:{accepted:true,termsVersion:'2026-09-29',privacyVersion:'2026-09-29'}});
  state=()=>saved;
 }else{
  repo=createSqliteRepository(':memory:');t.after(()=>repo.close());let n=0;
  service=createService({adoptionTestMode:options.liveMode!==true,repository:repo,now:()=>current,randomId:()=>String(++n).padStart(24,'0'),adminOpenids:['admin'],storage:options.storage||{privateMediaEnabled:true,enabled:true,remove:async()=>{},resolvePostMedia:async files=>Object.fromEntries(files.map(f=>[f,'https://signed.example.invalid/'+encodeURIComponent(f)]))},moderateText:async text=>{if(text.includes('REJECT_ME'))throw Object.assign(new Error('rejected'),{code:'CONTENT_REJECTED'});}});
  call=(who,action,p={})=>service.handle(action,p,{openid:who});
  for(const who of ['owner','alice','bob','admin','unverified']){await call(who,'bootstrap');if(who!=='unverified'){await repo.set('identities',idFor(who),{status:'phone_verified',phoneKey:'test-'+who});await repo.set('phone_claims','test-'+who,{userId:idFor(who)});}}
 }
 if(mode==='demo')await call('owner','submitMarketOwner',require('./helpers/owner-fixture'));
 const originalCall=call;call=async(who,action,p={})=>{if(action==='createMarketListing'&&p.kind==='care'){p={serviceVisits:1,serviceTasks:['feed','water'],petIntroduction:'示例宠物性格慢热，习惯定时喂养',accepted:true,consentVersion:require('../miniprogram/services/care-terms').VERSION,...p};if(!p.photoTickets&&mode==='demo'){const ticket='care-'+p.requestId;p.photoTickets=[ticket];state().uploads.push({id:ticket,ticketId:ticket,userId:who,status:'complete',fileId:'test://pet-photo'});}}if(action==='createMarketListing'&&p.kind==='adoption'){p={...p,consentVersion:require('../miniprogram/services/adoption-engine').CONSENT_VERSION,adoptionDetails:p.adoptionDetails||adoptionDetails};if(!p.photoTickets){const ticket='cover-'+who+'-'+p.requestId;p.photoTickets=[ticket];const upload={userId:who,ownerId:mode==='cloud'?idFor(who):who,status:'complete',fileId:'cloud://test/'+ticket};if(mode==='cloud'){if(!await repo.get('uploads',ticket))await repo.set('uploads',ticket,upload);}else {const saved=state();if(!saved.uploads.some(u=>u.ticketId===ticket))saved.uploads.push({...upload,ticketId:ticket,id:ticket});}}}if(action==='applyMarket'){
 const ticket=p.portraitTicket||'portrait-'+who;const upload={userId:who,ownerId:mode==='cloud'?idFor(who):who,status:'complete',fileId:'cloud://test/'+ticket};
 if(mode==='cloud'){if(!await repo.get('uploads',ticket))await repo.set('uploads',ticket,upload);}else{const saved=state();if(!saved.uploads.some(u=>u.ticketId===ticket))saved.uploads.push({...upload,ticketId:ticket,id:ticket});}
 p={...p,consentVersion:mode==='demo'&&state().market_listings.find(r=>r.id===p.id)?.kind==='care'?require('../miniprogram/services/care-terms').VERSION:require('../miniprogram/services/adoption-engine').CONSENT_VERSION,conditions:p.conditions||conditions,portraitTicket:ticket};
 }if(action==='reviewMarketListing')p={...p,checks};return originalCall(who,action,p);};
 const uid=who=>mode==='cloud'?idFor(who):who;
 const publish=async()=>{const {item}=await call('owner','createMarketListing',fields);await call('admin','reviewMarketListing',{id:item.id,decision:'approved',confirmed:true});return item.id;};
 return {call,publish,state,repo,uid,service,setTime:value=>current=value};
}
for(const mode of ['demo','cloud']){
 test(mode+': adoption public statuses survive adapters and block unrelated detail links',async t=>{
  const f=await fixture(t,mode),id=await f.publish();
  const listed=async status=>(await f.call('bob','listMarket',{kind:'adoption',adoptionStatus:status})).items;
  assert.equal((await listed('available'))[0].id,id);
  await f.call('alice','applyMarket',{id,accepted:true});await f.call('owner','selectMarketApplicant',{id,applicantId:f.uid('alice')});
  const cards=await listed('processing');assert.equal(cards.length,1);assert.equal(cards[0].canViewDetail,false);assert.ok(cards[0].photos[0]);assert.equal(cards[0].title,undefined);assert.equal(cards[0].adoptionDetails,undefined);
  await assert.rejects(f.call('bob','getMarketListing',{id}),{code:'NOT_FOUND'});
  for(const who of ['owner','alice','admin'])assert.equal((await f.call(who,'getMarketListing',{id})).item.canViewDetail,true);
  assert.equal((await listed('available')).length,0);assert.equal((await listed('adopted')).length,0);
  await f.call('alice','respondAdoptionInvitation',{id,accepted:false});assert.equal((await listed('available'))[0].canViewDetail,true);assert.equal((await listed('processing')).length,0);
 });
 test(mode+': adoption applies without removed household and note fields',async t=>{
  const f=await fixture(t,mode),id=await f.publish(),remaining={...conditions};delete remaining.household;
  const payload={id,accepted:true,conditions:remaining};await f.call('alice','applyMarket',payload);await f.call('alice','applyMarket',payload);
  const row=(await f.call('owner','getMarketListing',{id})).item.applications[0];assert.equal(row.note,'');assert.equal(Object.hasOwn(row.conditions,'household'),false);assert.equal(row.conditions.housing,conditions.housing);
 });
 test(mode+': full adoption workflow, privacy, permissions and account cleanup',async t=>{
  const f=await fixture(t,mode);
  await assert.rejects(f.call('unverified','createMarketListing',fields),{code:'VERIFICATION_REQUIRED'});
  const item=(await f.call('owner','createMarketListing',fields)).item;
  assert.equal((await f.call('bob','listMarket',{kind:'adoption'})).items.length,0);
  await assert.rejects(f.call('bob','getMarketListing',{id:item.id}),{code:'NOT_FOUND'});
  assert.equal((await f.call('owner','createMarketListing',fields)).item.id,item.id);
  await assert.rejects(f.call('bob','listMarketReview',{type:'listings'}),{code:'FORBIDDEN'});
  await f.call('admin','reviewMarketListing',{id:item.id,decision:'approved',confirmed:true});
  await f.call('alice','applyMarket',{id:item.id,note:'PRIVATE_APPLICATION 仅相关双方可见的测试申请',accepted:true});
  await f.call('bob','applyMarket',{id:item.id,note:'另一位测试申请人的养宠条件',accepted:true});
  const publicData=await f.call('unverified','getMarketListing',{id:item.id});
  assert.doesNotMatch(JSON.stringify(publicData),/PRIVATE_APPLICATION|lifecycle|requestId/);
  await f.call('owner','selectMarketApplicant',{id:item.id,applicantId:f.uid('alice')});
  await assert.rejects(f.call('owner','selectMarketApplicant',{id:item.id,applicantId:f.uid('bob')}),{code:'CONFLICT'});
  await f.call('alice','respondAdoptionInvitation',{id:item.id,accepted:true});let agreement=(await f.call('owner','prepareAdoptionAgreement',{id:item.id,note:'测试当面交接，双方同意免费且已核查资料',requestId:'agreement-test'})).item.agreement;for(const who of ['owner','alice'])await f.call(who,'confirmAdoptionAgreement',{id:item.id,version:agreement.version,accepted:true});const handover=(await f.call('owner','prepareAdoptionHandover',{id:item.id,occurredAt:epoch,note:'测试资料一致、用品记录已经核对',requestId:'handover-test'})).item.handover;for(const who of ['owner','alice'])await f.call(who,'confirmMarketCompletion',{id:item.id,handoverVersion:handover.version,accepted:true});
  assert.equal((await f.call('owner','getMarketListing',{id:item.id})).item.status,'followup');
  f.setTime(epoch+30*86400000);
  await f.call('alice','recordAdoptionFollowup',{id:item.id,requestId:'adapter-new-followup',day:0,wellbeing:'well',note:'猫咪吃喝正常，已经适应新环境',photoTickets:[]});
  await assert.rejects(f.call('owner','finalizeAdoption',{id:item.id,accepted:true,reviewedFollowupCount:0}),{code:'FOLLOWUP_CHANGED'});
  assert.equal((await f.call('owner','getMarketListing',{id:item.id})).item.status,'followup');
  for(const day of [3,7,15,30]){const ticket='checkpoint-'+day,upload={ownerId:f.uid('alice'),userId:f.uid('alice'),status:'complete',fileId:'cloud://test/'+ticket};if(mode==='cloud')await f.repo.set('uploads',ticket,upload);else f.state().uploads.push({...upload,id:ticket,ticketId:ticket});await f.call('alice','recordAdoptionFollowup',{id:item.id,requestId:'photo-checkpoint-'+day,day,wellbeing:'well',note:'测试照片回访',photoTickets:[ticket]});}
  assert.equal((await f.call('owner','finalizeAdoption',{id:item.id,accepted:true,reviewedFollowupCount:5})).item.status,'completed');
  await f.call('alice','deleteAccount');
  assert.doesNotMatch(JSON.stringify((await f.call('owner','getMarketListing',{id:item.id})).item),/PRIVATE_APPLICATION/);
  await f.call('owner','deleteAccount');
  await assert.rejects(f.call('admin','getMarketListing',{id:item.id}),{code:'NOT_FOUND'});
 });
 test(mode+': rematching preserves private agreement access only for its participants',async t=>{
  const f=await fixture(t,mode),id=await f.publish();
  for(const who of ['alice','bob'])await f.call(who,'applyMarket',{id,note:'仅测试长期照护准备充分',accepted:true});
  await f.call('owner','selectMarketApplicant',{id,applicantId:f.uid('alice')});await f.call('alice','respondAdoptionInvitation',{id,accepted:true});
  await f.call('owner','prepareAdoptionAgreement',{id,note:'ALICE_PRIVATE_AGREEMENT 旧匹配约定',requestId:'adapter-old-agreement'});
  await f.call('owner','cancelAdoptionMatch',{id,note:'双方未交接，决定重新开放申请'});
  await f.call('bob','applyMarket',{id,note:'再次主动确认愿意领养这只猫咪',accepted:true});
  await f.call('owner','selectMarketApplicant',{id,applicantId:f.uid('bob')});await f.call('bob','respondAdoptionInvitation',{id,accepted:true});
  await f.call('owner','prepareAdoptionAgreement',{id,note:'BOB_PRIVATE_AGREEMENT 新匹配约定',requestId:'adapter-new-agreement'});
  const old=await f.call('alice','getMarketListing',{id}),current=await f.call('bob','getMarketListing',{id});
  assert.match(JSON.stringify(old.item.agreementHistory),/ALICE_PRIVATE_AGREEMENT/);assert.doesNotMatch(JSON.stringify(old),/BOB_PRIVATE_AGREEMENT/);
  assert.match(JSON.stringify(current.item.agreement),/BOB_PRIVATE_AGREEMENT/);assert.doesNotMatch(JSON.stringify(current),/ALICE_PRIVATE_AGREEMENT/);
 });
}
test('cloud selection races have one winner and pending text fails closed',async t=>{
 const f=await fixture(t,'cloud');
 await assert.rejects(f.call('owner','createMarketListing',{...fields,title:'REJECT_ME',requestId:'test-rejected-0001'}),{code:'CONTENT_REJECTED'});
 assert.equal((await f.call('owner','listMyMarket')).items.length,0);
 const id=await f.publish();
 for(const who of ['alice','bob'])await f.call(who,'applyMarket',{id,note:'测试并发申请，家庭与照顾安排齐全',accepted:true});
 const results=await Promise.allSettled(['alice','bob'].map(who=>f.call('owner','selectMarketApplicant',{id,applicantId:f.uid(who)})));
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
 assert.equal(results.find(r=>r.status==='rejected').reason.code,'CONFLICT');
});
test('cloud paid care cannot be activated by request fields',async t=>{
 const f=await fixture(t,'cloud');assert.equal((await f.call('owner','listMarket',{kind:'care'})).careEnabled,false);
 await assert.rejects(f.call('owner','submitMarketOwner',require('./helpers/owner-fixture')),{code:'CARE_UNAVAILABLE'});
 assert.equal((await f.call('owner','getMarketOwner')).owner,null);
 assert.equal(await f.repo.get('market_owners',f.uid('owner')),null);
 await assert.rejects(f.call('alice','submitMarketCarer',{experience:'有三年猫狗照护经验，可以上门喂养',accepted:true,careEnabled:true}),{code:'CARE_UNAVAILABLE'});
 const {age,reason,requirements,free,...rest}=fields;
 await assert.rejects(f.call('owner','createMarketListing',{...rest,kind:'care',street:'莘庄镇',serviceType:'feed',serviceDate:'2099-01-01',timeSlot:'上午九点',duration:'一次30分钟',priceCents:5000}),{code:'CARE_UNAVAILABLE'});
});
test('demo carer materials stay out of public uploads, isolate accounts and are deleted with the account',async t=>{
 const f=await fixture(t,'demo'),{application,review}=require('./helpers/carer-fixture'),before=f.state().uploads.length;
 await f.call('alice','submitMarketCarer',application);assert.equal(f.state().uploads.length,before);
 assert.equal((await f.call('alice','getMarketCarer')).carer.phone,application.phone);
 assert.equal((await f.call('bob','getMarketCarer',{id:'alice'})).carer,null);
 await f.call('admin','reviewMarketCarer',{id:'alice',decision:'approved',confirmed:true,checks:review});assert.equal((await f.call('alice','getMarketCarer')).carer.identityStatus,'unverified');
 await f.call('alice','deleteAccount');assert.ok(!f.state().market_carers.some(c=>c.id==='alice'));
});
test('demo storage failure is atomic and does not consume the request',async t=>{
 let saved=createSeed(epoch),fail=false;const service=createDemoService({getStorageSync:()=>structuredClone(saved),setStorageSync:(_,v)=>{if(fail)throw new Error('disk full');saved=structuredClone(v);}},{now:()=>epoch});
 await service.call('bootstrap');await service.call('demoVerifyIdentity',{consent:{accepted:true,termsVersion:'2026-09-29',privacyVersion:'2026-09-29'}});
 saved.uploads.push({ticketId:'atomic-cover',id:'atomic-cover',userId:saved.currentUserId,status:'complete',fileId:'test://atomic-cover'});const atomicFields={...fields,consentVersion:require('../miniprogram/services/adoption-engine').CONSENT_VERSION,adoptionDetails,photoTickets:['atomic-cover']};const before=structuredClone(saved);fail=true;await assert.rejects(service.call('createMarketListing',atomicFields),{code:'STORAGE_UNAVAILABLE'});assert.deepEqual(saved,before);fail=false;await service.call('createMarketListing',atomicFields);assert.equal(saved.market_listings.length,1);
});
test('shared market domain and navigation are packaged consistently',()=>{
 assert.equal(fs.readFileSync('miniprogram/services/market-adoption-status.js','utf8'),fs.readFileSync('cloudfunctions/community/market-adoption-status.js','utf8'));
 assert.equal(fs.readFileSync('miniprogram/services/market-engine.js','utf8'),fs.readFileSync('cloudfunctions/community/market-engine.js','utf8'));
 assert.equal(fs.readFileSync('miniprogram/services/carer-profile.js','utf8'),fs.readFileSync('cloudfunctions/community/carer-profile.js','utf8'));
 const app=require('../miniprogram/app.json');assert.deepEqual(app.tabBar.list.map(t=>t.text),['首页','爱心岛','消息','我的']);
 const product=require('../miniprogram/product');for(const route of ['pages/market/index','market/pages/compose/index','market/pages/detail/index','market/pages/mine/index','market/pages/manage/index']){assert.equal(product.allowsNavigation('/'+route),true);assert.equal(product.PERSONAL_PAGES.includes(route),false);}
});
test('cloud signed photos stay private before review, are retained by maintenance and cleaned after owner deletion',async t=>{
 const removed=[];let signingFails=false;const storage={privateMediaEnabled:true,enabled:true,resolvePostMedia:async files=>{if(signingFails)throw new Error('signer offline');return Object.fromEntries(files.map(f=>[f,'https://signed.example.invalid/'+encodeURIComponent(f)]));},remove:async files=>{removed.push(...files);}};
 const f=await fixture(t,'cloud',{storage});const fileId='cloud://test.bucket/adoption.jpg';
 await f.repo.set('uploads','market-photo-001',{ownerId:f.uid('owner'),status:'complete',fileId,completedAt:epoch-86400001});
 signingFails=true;
 const result=await f.call('owner','createMarketListing',{...fields,photoTickets:['market-photo-001']});assert.equal(result.item.status,'pending');assert.equal(result.item.mediaUnavailable,true);assert.deepEqual(result.item.photos,[]);
 signingFails=false;
 const owner=await f.call('owner','getMarketListing',{id:result.item.id});assert.match(owner.item.photos[0],/^https:\/\/signed/);
 await assert.rejects(f.call('alice','getMarketListing',{id:result.item.id}),{code:'NOT_FOUND'});
 await f.service.runMaintenance();assert.equal(removed.includes(fileId),false);assert.ok(await f.repo.get('uploads','market-photo-001'));
 await f.call('admin','reviewMarketListing',{id:result.item.id,decision:'approved',confirmed:true});assert.match((await f.call('alice','listMarket',{kind:'adoption'})).items[0].photos[0],/^https:/);
 await f.call('owner','deleteAccount');assert.equal(removed.includes(fileId),true);assert.equal(await f.repo.get('market_listings',result.item.id),null);
});
test('cloud adoption media requires private storage before any pending listing is written',async t=>{
 const f=await fixture(t,'cloud',{storage:{}});await assert.rejects(f.call('owner','createMarketListing',{...fields,photoTickets:['unknown-ticket']}),{code:'PRIVATE_MEDIA_UNAVAILABLE'});assert.equal((await f.call('owner','listMyMarket')).items.length,0);
});
test('demo care qualification, service log and bilateral completion work through the adapter',async t=>{
 const f=await fixture(t,'demo');const {age,reason,requirements,free,...rest}=fields;
 const id=(await f.call('owner','createMarketListing',{...rest,kind:'care',street:'莘庄镇',serviceType:'feed',serviceDate:'2026-12-16',timeSlot:'早上九点',duration:'一次30分钟',priceCents:5000})).item.id;
 await f.call('admin','reviewMarketListing',{id,decision:'approved',confirmed:true});
 const {application,review}=require('./helpers/carer-fixture');await f.call('alice','submitMarketCarer',application);await f.call('admin','reviewMarketCarer',{id:'alice',decision:'approved',confirmed:true,checks:review});
 await f.call('alice','applyMarket',{id,note:'能在约定时段上门喂养并提交记录',accepted:true});await f.call('owner','selectMarketApplicant',{id,applicantId:'alice'});await f.call('owner','simulateCarePayment',{id,requestId:'fixture-payment',outcome:'success',accepted:true,termsVersion:require('../miniprogram/services/care-payment').VERSION});
 const {plan,exit}=require('./helpers/care-safety-fixture');
 await f.call('alice','startCareVisit',{id,version:1,visit:1,accepted:true,requestId:'care-start-adapter'});await f.call('alice','finishCareVisit',{id,version:1,visit:1,tasks:plan.tasks,exit,requestId:'care-finish-adapter'});
 for(const who of ['alice','owner'])await f.call(who,'confirmMarketCompletion',{id,version:1,revision:2,checks:exit,accepted:true});assert.equal((await f.call('owner','getMarketListing',{id})).item.status,'completed');
});
test('production adoption gate cannot be enabled by client request flags',async t=>{
 const f=await fixture(t,'cloud',{liveMode:true});await assert.rejects(f.call('owner','createMarketListing',{...fields,adoptionTestMode:true,adoptionEnabled:true}),{code:'ADOPTION_UNAVAILABLE'});assert.equal((await f.call('owner','listMyMarket')).items.length,0);
});
test('cloud-adapter followup media is signed only for parties or a claimed case and survives cleanup',async t=>{
 const removed=[];let signed=[];const storage={privateMediaEnabled:true,enabled:true,resolvePostMedia:async files=>{signed.push(...files);return Object.fromEntries(files.map(f=>[f,'https://signed.example.invalid/'+encodeURIComponent(f)]));},remove:async files=>removed.push(...files)};
 const f=await fixture(t,'cloud',{storage}),id=await f.publish();await f.call('alice','applyMarket',{id,note:'仅测试养宠准备和长期照护',accepted:true});await f.call('owner','selectMarketApplicant',{id,applicantId:f.uid('alice')});await f.call('alice','respondAdoptionInvitation',{id,accepted:true});const agreement=(await f.call('owner','prepareAdoptionAgreement',{id,note:'测试约定当面核对信息并免费交接',requestId:'agreement-private'})).item.agreement;
 for(const who of ['owner','alice'])await f.call(who,'confirmAdoptionAgreement',{id,version:agreement.version,accepted:true});const handover=(await f.call('owner','prepareAdoptionHandover',{id,occurredAt:epoch,note:'测试当面核对宠物和记录一致',requestId:'handover-private'})).item.handover;for(const who of ['owner','alice'])await f.call(who,'confirmMarketCompletion',{id,handoverVersion:handover.version,accepted:true});
 f.setTime(epoch+3*86400000);const fileId='cloud://private-test/followup.jpg';await f.repo.set('uploads','followup-private',{ownerId:f.uid('alice'),status:'complete',fileId,completedAt:epoch});
 await f.call('alice','recordAdoptionFollowup',{id,requestId:'followup-private-request',day:3,wellbeing:'well',note:'PRIVATE_FOLLOWUP 吃喝正常',photoTickets:['followup-private']});
 signed=[];await assert.rejects(f.call('bob','getMarketListing',{id}),{code:'NOT_FOUND'});assert.doesNotMatch(JSON.stringify(await f.call('bob','listMarket',{kind:'adoption'})),/PRIVATE_FOLLOWUP|followup\.jpg/);for(const who of ['admin']){const result=await f.call(who,'getMarketListing',{id});assert.doesNotMatch(JSON.stringify(result),/PRIVATE_FOLLOWUP|followup\.jpg/);}assert.equal(signed.includes(fileId),false);
 assert.match((await f.call('owner','getMarketListing',{id})).item.followups[0].photos[0],/^https:/);
 const report=(await f.call('owner','submitMarketFeedback',{id,note:'测试需要审核人员核查回访说明',requestId:'private-case-request'})).feedback;const claimed=await f.call('admin','claimMarketFeedback',{id:report.id});assert.match(claimed.item.followups[0].photos[0],/^https:/);
 await f.service.runMaintenance();assert.equal(removed.includes(fileId),false);assert.ok(await f.repo.get('uploads','followup-private'));
});

test('cloud medical proof signing, private visibility, retention and post-commit signing failure',async t=>{
 let signed=[],failSigning=false;const removed=[];const fileId='cloud://private-test/medical.jpg';
 const f=await fixture(t,'cloud',{storage:{privateMediaEnabled:true,enabled:true,remove:async ids=>removed.push(...ids),resolvePostMedia:async ids=>{signed.push(...ids);if(failSigning)throw new Error('offline');return Object.fromEntries(ids.map(id=>[id,'https://signed.example.invalid/'+encodeURIComponent(id)]));}}});
 await f.repo.set('uploads','medical-proof',{ownerId:f.uid('owner'),status:'complete',fileId,completedAt:epoch-86400001});
 failSigning=true;const p={...fields,medicalTickets:{vaccination:['medical-proof']},adoptionDetails:{...adoptionDetails,vaccination:'document_available'}};
 const created=await f.call('owner','createMarketListing',p);assert.equal(created.item.mediaUnavailable,true);assert.deepEqual(created.item.medicalPhotos.vaccination,[]);assert.doesNotMatch(JSON.stringify(created),/cloud:\/\/private-test/);
 failSigning=false;const id=created.item.id;assert.match((await f.call('owner','createMarketListing',p)).item.medicalPhotos.vaccination[0],/^https:/);
 assert.match((await f.call('admin','getMarketListing',{id})).item.medicalPhotos.vaccination[0],/^https:/);
 await f.call('admin','reviewMarketListing',{id,decision:'approved',confirmed:true});signed=[];
 for(const who of ['alice','bob','admin'])assert.equal((await f.call(who,'getMarketListing',{id})).item.medicalPhotos,undefined);
 assert.equal((await f.call('owner','listMarket',{kind:'adoption'})).items[0].medicalPhotos,undefined);assert.equal(signed.includes(fileId),false);
 await f.service.runMaintenance();assert.equal(removed.includes(fileId),false);
 await f.call('owner','deleteAccount');assert.equal(removed.includes(fileId),true);
});
for(const mode of ['demo','cloud'])test(mode+': hospital photos persist, stay private until reviewed and appear on list and detail',async t=>{
 const f=await fixture(t,mode),fileId='cloud://test/hospital-front.jpg',ticket='hospital-photo';
 const upload={id:ticket,ticketId:ticket,userId:f.uid('owner'),ownerId:f.uid('owner'),status:'complete',fileId,completedAt:epoch-86400001};
 if(mode==='cloud')await f.repo.set('uploads',ticket,upload);else f.state().uploads.push(upload);
 const p={kind:'hospital',title:'测试宠物医院',city:'上海',district:'闵行区',description:'测试医院资料，请勿实际前往',address:'测试路100号',phone:'021-12345678',hours:'请电话确认',source:'医院公开电话核实',services:'猫犬常规门诊',photoTickets:[ticket],requestId:'hospital-photo-request'};
 const item=(await f.call('owner','createMarketListing',p)).item;
 assert.equal(item.photos.length,1);assert.equal((await f.call('owner','createMarketListing',p)).item.id,item.id);
 assert.equal((await f.call('bob','listMarket',{kind:'hospital'})).items.length,0);await assert.rejects(f.call('bob','getMarketListing',{id:item.id}),{code:'NOT_FOUND'});
 await f.call('admin','reviewMarketListing',{id:item.id,decision:'approved',confirmed:true});
 const list=(await f.call('bob','listMarket',{kind:'hospital'})).items;
 assert.equal(list[0].photos.length,1);assert.deepEqual((await f.call('bob','getMarketListing',{id:item.id})).item.photos,list[0].photos);
 if(mode==='cloud'){assert.match(list[0].photos[0],/^https:/);await f.service.runMaintenance();assert.ok(await f.repo.get('uploads',ticket));}else assert.equal(list[0].photos[0],fileId);
 await assert.rejects(f.call('bob','createMarketListing',{...p,requestId:'foreign-hospital-photo'}),{code:'UPLOAD_UNAVAILABLE'});
 await assert.rejects(f.call('owner','createMarketListing',{...p,requestId:'hospital-too-many',photoTickets:['a','b','c','d']}),{code:'INVALID_INPUT'});
});

test('cloud portrait media is signed only for authorized detail views and never exposed on signer failure',async t=>{
 const signed=[],removed=[];let failSigning=false;
 const f=await fixture(t,'cloud',{storage:{privateMediaEnabled:true,enabled:true,remove:async files=>removed.push(...files),resolvePostMedia:async files=>{signed.push(...files);if(failSigning)throw new Error('offline');return Object.fromEntries(files.map(file=>[file,'https://signed.example.invalid/'+encodeURIComponent(file)]));}}});
 const id=await f.publish();failSigning=true;const submitted=await f.call('alice','applyMarket',{id,note:'本人同意并准备长期照顾猫咪',accepted:true});
 assert.equal(submitted.item.mediaUnavailable,true);assert.equal(submitted.item.myApplication.portraitPhoto,'');assert.doesNotMatch(JSON.stringify(submitted),/cloud:\/\/test\/portrait/);
 failSigning=false;signed.length=0;for(const who of ['bob','admin'])await f.call(who,'getMarketListing',{id});await f.call('owner','listMarket',{kind:'adoption'});assert.ok(!signed.includes('cloud://test/portrait-alice'));
 assert.match((await f.call('owner','getMarketListing',{id})).item.applications[0].portraitPhoto,/^https:/);
 await f.service.runMaintenance();assert.ok(!removed.includes('cloud://test/portrait-alice'));
 await f.call('alice','deleteAccount');assert.equal((await f.call('owner','getMarketListing',{id})).item.applications.length,0);
});

for(const mode of ['demo','cloud'])test(mode+': followup photo validation rolls back the whole batch and missing schedules recover',async t=>{
 const f=await fixture(t,mode),id=await f.publish();
 await f.call('alice','applyMarket',{id,note:'测试长期照护安排已经准备好',accepted:true});await f.call('owner','selectMarketApplicant',{id,applicantId:f.uid('alice')});await f.call('alice','respondAdoptionInvitation',{id,accepted:true});
 const agreement=(await f.call('owner','prepareAdoptionAgreement',{id,note:'仅测试同城交接，信息已核对且不收费',requestId:'photo-validation-agreement'})).item.agreement;
 for(const who of ['owner','alice'])await f.call(who,'confirmAdoptionAgreement',{id,version:agreement.version,accepted:true});
 const handover=(await f.call('owner','prepareAdoptionHandover',{id,occurredAt:epoch,note:'仅测试当面核对宠物和用品已经交接',requestId:'photo-validation-handover'})).item.handover;
 for(const who of ['owner','alice'])await f.call(who,'confirmMarketCompletion',{id,handoverVersion:handover.version,accepted:true});
 const writeUpload=async(ticket,fileId)=>{const value={id:ticket,ticketId:ticket,userId:f.uid('alice'),ownerId:f.uid('alice'),status:'complete',fileId};if(f.repo)await f.repo.set('uploads',ticket,value);else{const saved=f.state();saved.uploads=saved.uploads.filter(u=>u.ticketId!==ticket).concat(value);}};
 await writeUpload('valid-followup','cloud://test/valid-followup');await writeUpload('broken-followup','');
 if(f.repo){const row=await f.repo.get('market_listings',id);delete row.followupSchedule;await f.repo.set('market_listings',id,row);}else delete f.state().market_listings.find(r=>r.id===id).followupSchedule;
 f.setTime(epoch+3*86400000);const payload={id,day:3,note:'仅测试回访照片原子提交',wellbeing:'well',photoTickets:['valid-followup','broken-followup'],requestId:'photo-validation-request'};
 await assert.rejects(f.call('alice','recordAdoptionFollowup',payload),{code:'UPLOAD_UNAVAILABLE'});
 const first=f.repo?await f.repo.get('uploads','valid-followup'):f.state().uploads.find(u=>u.ticketId==='valid-followup');assert.equal(first.marketId,undefined);
 let item=(await f.call('alice','getMarketListing',{id})).item;assert.equal(item.followups.length,0);assert.equal(item.followupSchedule.length,4);assert.equal((await f.call('alice','listMarketTasks')).items.length,1);
 await writeUpload('broken-followup','cloud://test/repaired-followup');await f.call('alice','recordAdoptionFollowup',payload);await f.call('alice','recordAdoptionFollowup',payload);
 item=(await f.call('alice','getMarketListing',{id})).item;assert.equal(item.followups.length,1);assert.equal(item.followupSchedule[0].photoComplete,true);assert.equal((await f.call('alice','listMarketTasks')).items.length,0);assert.equal(item.canFinalize,false);
});

for(const mode of ['demo','cloud'])test(mode+': adoption decisions create private unread notices once and support read receipts',async t=>{
 const f=await fixture(t,mode),id=await f.publish();
 for(const who of ['alice','bob'])await f.call(who,'applyMarket',{id,accepted:true});
 const notices=async who=>(await f.call(who,'listMessages')).items.filter(m=>m.targetType==='market'&&m.targetId===id);
 await assert.rejects(f.call('bob','selectMarketApplicant',{id,applicantId:f.uid('alice')}),{code:'FORBIDDEN'});
 assert.equal((await notices('alice')).length,0);
 await f.call('owner','rejectMarketApplicant',{id,applicantId:f.uid('bob')});
 await f.call('owner','rejectMarketApplicant',{id,applicantId:f.uid('bob')});
 const rejected=await notices('bob');assert.equal(rejected.length,1);assert.equal(rejected[0].title,'领养申请结果');assert.match(rejected[0].text,/未选择/);assert.equal(rejected[0].isRead,false);
 const before=await f.call('alice','listMessages');
 await f.call('owner','selectMarketApplicant',{id,applicantId:f.uid('alice')});
 await f.call('owner','selectMarketApplicant',{id,applicantId:f.uid('alice')});
 const invited=await notices('alice');assert.equal(invited.length,1);assert.equal(invited[0].title,'收到领养邀请');assert.match(invited[0].text,/48小时/);assert.equal(invited[0].isRead,false);
 assert.equal((await f.call('alice','listMessages')).unreadCount,before.unreadCount+1);
 assert.equal((await notices('owner')).length,0);assert.equal((await notices('admin')).length,0);
 await assert.rejects(f.call('bob','readMessage',{id:invited[0].id}),{code:'NOT_FOUND'});
 await f.call('alice','readMessage',{id:invited[0].id});assert.equal((await f.call('alice','listMessages')).unreadCount,before.unreadCount);
 await f.call('owner','selectMarketApplicant',{id,applicantId:f.uid('alice')});assert.equal((await notices('alice'))[0].isRead,true);
 await f.call('owner','cancelAdoptionMatch',{id,note:'测试重新选择，尚未实际交接'});
 await f.call('alice','applyMarket',{id,accepted:true});await f.call('owner','selectMarketApplicant',{id,applicantId:f.uid('alice')});
 assert.equal((await notices('alice')).length,2);
});

test('cloud decision rolls back if its in-app notice cannot be saved',async t=>{
 const f=await fixture(t,'cloud'),id=await f.publish();await f.call('alice','applyMarket',{id,accepted:true});
 const transaction=f.repo.transaction.bind(f.repo);
 f.repo.transaction=fn=>transaction(tx=>fn({...tx,set:async(table,key,row)=>{if(table==='messages')throw new Error('test notification write failure');return tx.set(table,key,row);}}));
 await assert.rejects(f.call('owner','selectMarketApplicant',{id,applicantId:f.uid('alice')}),/test notification write failure/);
 const row=(await f.call('owner','getMarketListing',{id})).item;assert.equal(row.status,'open');assert.equal(row.applications[0].status,'pending');
 assert.equal((await f.call('alice','listMessages')).items.filter(m=>m.targetType==='market').length,0);
 f.repo.transaction=transaction;await f.call('owner','selectMarketApplicant',{id,applicantId:f.uid('alice')});
 assert.equal((await f.call('alice','listMessages')).items.filter(m=>m.targetType==='market').length,1);
});

for(const mode of ['demo','cloud'])test(mode+': applicant summary exposes account name only to authorized listing viewers',async t=>{
 const f=await fixture(t,mode),id=await f.publish();await f.call('alice','applyMarket',{id,accepted:true});
 const applicant=mode==='demo'?f.state().users.find(u=>u.id===f.uid('alice')):await f.repo.get('users',f.uid('alice'));
 const row=(await f.call('owner','getMarketListing',{id})).item.applications[0];
 assert.equal(row.displayName,applicant.nickname);assert.ok(row.portraitPhoto);assert.equal(row.phone,undefined);assert.equal(row.realName,undefined);
 assert.equal((await f.call('bob','getMarketListing',{id})).item.applications,undefined);
 assert.equal((await f.call('alice','getMarketListing',{id})).item.applications,undefined);
});

for(const mode of ['demo','cloud'])test(mode+': accepted guided template stays pending until explicit sender finalization',async t=>{
 const f=await fixture(t,mode),guide=require('../miniprogram/market/adoption-form'),view=require('../miniprogram/market/adoption-view');
 const id=await f.publish();const ownConditions={housing:'住所允许养猫并已封窗',experience:'有养猫经验',carePlan:'早晚固定照顾',medicalPlan:'能够及时送医',adultConfirmed:true};
 await f.call('alice','applyMarket',{id,accepted:true,conditions:ownConditions});
 const mine=(await f.call('alice','getMarketListing',{id})).item;
 assert.equal(mine.myApplication.conditions.housing,ownConditions.housing);
 const stranger=await f.call('bob','getMarketListing',{id});assert.equal(stranger.item.myApplication,null);assert.doesNotMatch(JSON.stringify(stranger),/早晚固定照顾/);
 await f.call('owner','selectMarketApplicant',{id,applicantId:f.uid('alice')});await f.call('alice','respondAdoptionInvitation',{id,accepted:true});
 const note=guide.build('agreement',{...guide.create('agreement'),schedule:'双方约定时间',place:'双方约定公园',supplies:'航空箱',note:'先电话确认'});
 const agreement=(await f.call('owner','prepareAdoptionAgreement',{id,note,requestId:'guided-template-agreement'})).item.agreement;
 assert.equal(view.agreementDisplay(agreement).note,note);
 for(const who of ['owner','alice'])await f.call(who,'confirmAdoptionAgreement',{id,version:agreement.version,accepted:true});
 await assert.rejects(f.call('owner','prepareAdoptionHandover',{id,occurredAt:epoch+86400000,note:'不可伪造未来交接',requestId:'guided-invalid-time',allowTrialHandoverTime:true}),{code:'INVALID_INPUT'});
 const handover=(await f.call('owner','prepareAdoptionHandover',{id,occurredAt:epoch,note:'现场核对：与已披露情况一致',requestId:'guided-template-handover'})).item.handover;
 for(const who of ['owner','alice'])await f.call(who,'confirmMarketCompletion',{id,handoverVersion:handover.version,accepted:true});
 const days=[3,7,15,30],counts=[1,2,3,1];
 for(let i=0;i<days.length;i++){
  const day=days[i];f.setTime(epoch+day*86400000);const photoTickets=[];
  for(let n=0;n<counts[i];n++){
   const ticket='guided-'+day+'-'+n,upload={ownerId:f.uid('alice'),userId:f.uid('alice'),status:'complete',fileId:'cloud://test/'+ticket};
   if(mode==='cloud')await f.repo.set('uploads',ticket,upload);else f.state().uploads.push({...upload,id:ticket,ticketId:ticket});photoTickets.push(ticket);
  }
  const wellbeing=i===0?'adjusting':'well';const followupNote=guide.build('followup',{...guide.create('followup',{day}),wellbeing,food:'吃喝正常',energy:'状态平稳'});
  const payload={id,day,wellbeing,note:followupNote,photoTickets,requestId:'guided-visit-'+day};
  await f.call('alice','recordAdoptionFollowup',payload);await f.call('alice','recordAdoptionFollowup',payload);
  const item=view.adoptionView((await f.call('alice','getMarketListing',{id})).item);
  assert.equal(item.followupSchedule[i].entries[0].photos.length,counts[i]);assert.equal(item.followups.length,i+1);assert.equal(item.status,'followup');assert.equal(item.isFinalized,false);
 }
 const pending=view.adoptionView((await f.call('owner','getMarketListing',{id})).item);
 assert.equal(pending.canFinalize,true);assert.equal(pending.statusText,'待送养人确认结案');
 await assert.rejects(f.call('alice','finalizeAdoption',{id,accepted:true,reviewedFollowupCount:4}),{code:'FORBIDDEN'});
 const finished=view.adoptionView((await f.call('owner','finalizeAdoption',{id,accepted:true,reviewedFollowupCount:4})).item);
 assert.equal(finished.isFinalized,true);
});

test('cloud live configuration: hospital recommendation goes directly from review to public listing, with independent corrections',async t=>{
 const f=await fixture(t,'cloud',{liveMode:true}),ticket='live-hospital-cover';
 await f.repo.set('uploads',ticket,{id:ticket,ticketId:ticket,userId:f.uid('owner'),ownerId:f.uid('owner'),status:'complete',fileId:'cloud://test/live-hospital.jpg'});
 const payload={kind:'hospital',title:'测试医院（非真实门店）',address:'上海市测试路100号',photoTickets:[ticket],requestId:'live-hospital-recommend'};
 const {item}=await f.call('owner','createMarketListing',payload);assert.equal(item.status,'pending');
 assert.equal((await f.call('bob','listMarket',{kind:'hospital'})).items.length,0);
 await assert.rejects(f.call('owner','reviewMarketListing',{id:item.id,decision:'approved',confirmed:true}),{code:'FORBIDDEN'});
 await f.call('admin','reviewMarketListing',{id:item.id,decision:'approved',confirmed:true});
 assert.equal((await f.call('bob','listMarket',{kind:'hospital'})).items[0].id,item.id);
 const feedback=(await f.call('bob','submitMarketFeedback',{id:item.id,note:'测试：公开门店地址需要核实',requestId:'live-hospital-correction'})).feedback;
 assert.equal((await f.call('bob','getMarketListing',{id:item.id})).item.status,'open','correction does not add a publication stage');
 await f.call('admin','claimMarketFeedback',{id:feedback.id});await f.call('admin','reviewMarketFeedback',{id:feedback.id,note:'已核实，移除失效门店',hide:true});
 assert.equal((await f.call('bob','listMyMarket',{role:'feedback'})).items[0].status,'resolved');
 assert.equal((await f.call('bob','listMarket',{kind:'hospital'})).items.length,0);
 await assert.rejects(f.call('bob','getMarketListing',{id:item.id}),{code:'NOT_FOUND'});
});
