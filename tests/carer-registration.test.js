'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createMarketEngine,TABLES}=require('../miniprogram/services/market-engine');
const {driveSync}=require('../miniprogram/services/place-engine');
const {application,review,photo}=require('./helpers/carer-fixture');
function fixture(){
 const data=Object.fromEntries(TABLES.concat('uploads','blocks').map(key=>[key,new Map()]));
 const engine=createMarketEngine({now:()=>Date.parse('2026-12-16T04:00:00Z'),careEnabled:true});
 const store={get:(t,id)=>structuredClone(data[t].get(id)||null),all:(t,f)=>[...data[t].values()].filter(r=>Object.entries(f).every(([k,v])=>r[k]===v)).map(r=>structuredClone(r)),set:(t,id,row)=>data[t].set(id,structuredClone(row)),remove:(t,id)=>data[t].delete(id)};
 const call=(who,action,p={})=>{const backup=structuredClone(data);try{return driveSync(engine.execute(action,p,{userId:who,lifecycleId:'life-'+who,isAdmin:who==='admin',demo:true}),store);}catch(error){for(const key of Object.keys(data))data[key]=backup[key];throw error;}};
 call('owner','submitMarketOwner',require('./helpers/owner-fixture'));
 const publish=(overrides={})=>{data.uploads.set('care-photo',{userId:'owner',status:'complete',fileId:'test://pet-photo'});const {item}=call('owner','createMarketListing',{kind:'care',serviceVisits:1,serviceTasks:overrides.serviceType==='walk'?['walk','water']:['feed','water'],photoTickets:['care-photo'],petIntroduction:'示例宠物性格慢热，习惯定时喂养',street:'莘庄镇',accepted:true,consentVersion:require('../miniprogram/services/care-terms').VERSION,requestId:'carer-task-test',title:'测试喂猫任务',city:'上海',district:'闵行区',description:'仅供隔离测试的照护任务说明',petType:'cat',health:'仅测试，无真实宠物',serviceType:'feed',serviceDate:'2099-01-01',timeSlot:'下午五点',duration:'一次30分钟',priceCents:6000,...overrides});call('admin','reviewMarketListing',{id:item.id,decision:'approved',confirmed:true});return item.id;};
 return {data,call,publish};
}
test('carer registration requires private identity details and structured service choices',()=>{
 const f=fixture();
 for(const payload of [
  {experience:'只有经验文字的旧版申请不能通过',accepted:true,consentVersion:application.consentVersion},
  {...application,realName:''},{...application,phone:'123'},
  {...application,identityPhotos:{front:photo}},
  {...application,identityPhotos:{front:'https://example.invalid/id.png',back:photo}},
  {...application,services:[]},{...application,pets:[]},
  {...application,services:['medical']},{...application,experienceYears:'invented'},
  {...application,availability:[]},{...application,accepted:false}
 ])assert.throws(()=>f.call('alice','submitMarketCarer',payload),{code:'INVALID_INPUT'});
 assert.equal(f.data.market_carers.size,0);
 const result=f.call('alice','submitMarketCarer',application).carer;
 assert.equal(result.status,'pending');assert.equal(result.profileVersion,3);
 assert.equal(result.identityStatus,'unverified');assert.equal(result.phoneStatus,'unverified');
 assert.match(result.experience,/上门喂养/);assert.equal(result.introduction,'');
 assert.equal(f.call('alice','submitMarketCarer',application).carer.id,result.id);
 assert.equal(f.data.market_carers.size,1);
});
test('one approved platform profile is reused across tasks and basic edits preserve approval',()=>{
 const f=fixture();f.call('alice','submitMarketCarer',application);f.call('admin','reviewMarketCarer',{id:'alice',decision:'approved',confirmed:true,checks:review});
 const first=f.publish({requestId:'first-task'}),second=f.publish({requestId:'second-task'});
 for(const id of [first,second])f.call('alice','applyMarket',{id,accepted:true,consentVersion:application.consentVersion,note:'确认可按本次任务约定服务'});
 const original=structuredClone(f.data.market_carers.get('alice'));
 const patch={...application,introduction:'有耐心，按约定及时反馈',availability:['weekend'],revision:0,requestId:'edit-basic'};
 const edited=f.call('alice','updateMarketCarer',patch).carer;
 assert.equal(edited.status,'approved');assert.equal(edited.revision,1);assert.equal(edited.createdAt,original.createdAt);assert.equal(f.data.market_carers.size,1);
 assert.equal(f.call('alice','updateMarketCarer',patch).carer.revision,1);
 assert.throws(()=>f.call('alice','updateMarketCarer',{...patch,introduction:'重复请求不能覆盖已保存内容'}),{code:'IDEMPOTENCY_CONFLICT'});
 assert.throws(()=>f.call('alice','updateMarketCarer',{...patch,requestId:'stale-edit'}),{code:'CARER_CHANGED'});
 assert.equal(f.call('owner','getMarketListing',{id:first}).item.applications[0].carerProfile.introduction,'');
 const third=f.publish({requestId:'third-task'});f.call('alice','applyMarket',{id:third,accepted:true,consentVersion:application.consentVersion,note:'直接复用平台资料申请本次照护'});
 assert.equal(f.call('owner','getMarketListing',{id:third}).item.applications[0].carerProfile.introduction,patch.introduction);
});
test('identity and service scope edits require review of the current revision without creating another profile',()=>{
 const f=fixture();f.call('alice','submitMarketCarer',application);f.call('admin','reviewMarketCarer',{id:'alice',decision:'approved',confirmed:true,checks:review});
 const changed={...application,phone:'13900000000',services:['feed','walk'],pets:['cat','dog'],revision:0,requestId:'edit-scope'};
 const updated=f.call('alice','updateMarketCarer',changed).carer;assert.equal(updated.status,'pending');assert.equal(updated.reviewChecks,null);assert.equal(f.data.market_carers.size,1);
 const id=f.publish({requestId:'new-scope-task',petType:'dog',serviceType:'walk'});
 assert.throws(()=>f.call('alice','applyMarket',{id,accepted:true,consentVersion:application.consentVersion,note:'审核未完成不能绕过服务范围检查'}),{code:'CARER_REQUIRED'});
 assert.throws(()=>f.call('admin','reviewMarketCarer',{id:'alice',decision:'approved',confirmed:true,checks:review,revision:0}),{code:'CARER_CHANGED'});
 f.call('admin','reviewMarketCarer',{id:'alice',decision:'approved',confirmed:true,checks:review,revision:1});
 f.call('alice','applyMarket',{id,accepted:true,consentVersion:application.consentVersion,note:'审核后复用更新后的服务资料'});
 assert.throws(()=>f.call('bob','updateMarketCarer',{...changed,id:'alice'}),{code:'NOT_FOUND'});
 assert.equal(f.call('alice','getMarketCarer').carer.identityStatus,'unverified');
});
test('private identity materials stay with applicant and reviewers; task owner receives only service profile',()=>{
 const f=fixture(),id=f.publish();f.call('alice','submitMarketCarer',application);
 assert.equal(f.call('alice','getMarketCarer').carer.phone,application.phone);
 assert.equal(f.call('bob','getMarketCarer',{id:'alice'}).carer,null);
 const pending=f.call('admin','listMarketReview',{type:'carers'}).items[0];assert.equal(pending.identityPhotos.front,photo);
 assert.throws(()=>f.call('bob','listMarketReview',{type:'carers'}),{code:'FORBIDDEN'});
 f.call('admin','reviewMarketCarer',{id:'alice',decision:'approved',confirmed:true,checks:review});
 f.call('alice','applyMarket',{consentVersion:require('../miniprogram/services/care-terms').VERSION,id,note:'可以按任务要求上门喂猫',accepted:true});
 const owner=f.call('owner','getMarketListing',{id}).item;
 assert.equal(owner.applications[0].carerProfile.displayName,'测**');
 assert.match(owner.applications[0].carerProfile.experience,/上门喂养/);
 assert.doesNotMatch(JSON.stringify(owner),/13800000000|测试照护人|data:image|identityPhotos|realName/);
 assert.doesNotMatch(JSON.stringify(f.call('bob','getMarketListing',{id})),/carerProfile|测\*\*/);
 assert.equal(f.call('alice','getMarketCarer').carer.identityStatus,'unverified','demo review must not claim actual identity verification');
});
test('carer review forbids self approval and requires each review check',()=>{
 const f=fixture();f.call('admin','submitMarketCarer',application);
 assert.throws(()=>f.call('admin','reviewMarketCarer',{id:'admin',decision:'approved',confirmed:true,checks:review}),{code:'FORBIDDEN'});
 f.call('alice','submitMarketCarer',application);
 assert.throws(()=>f.call('admin','reviewMarketCarer',{id:'alice',decision:'approved',confirmed:true}),{code:'INVALID_INPUT'});
 assert.throws(()=>f.call('admin','reviewMarketCarer',{id:'alice',decision:'approved',confirmed:true,checks:{...review,phone:false}}),{code:'INVALID_INPUT'});
 f.call('admin','reviewMarketCarer',{id:'alice',decision:'rejected',note:'请补充清晰的测试照片'});
 assert.equal(f.call('alice','submitMarketCarer',application).carer.status,'pending');
});
test('legacy carers must supplement their profile and service scopes are enforced',()=>{
 const f=fixture(),id=f.publish({serviceType:'walk',petType:'dog'});
 f.data.market_carers.set('alice',{id:'alice',userId:'alice',lifecycleId:'life-alice',status:'approved',experience:'旧版经验'});
 assert.equal(f.call('alice','getMarketCarer').carer.needsUpdate,true);
 assert.throws(()=>f.call('alice','applyMarket',{consentVersion:require('../miniprogram/services/care-terms').VERSION,id,note:'测试申请不能绕过资料补充',accepted:true}),{code:'CARER_REQUIRED'});
 f.call('alice','submitMarketCarer',application);f.call('admin','reviewMarketCarer',{id:'alice',decision:'approved',confirmed:true,checks:review});
 assert.throws(()=>f.call('alice','applyMarket',{consentVersion:require('../miniprogram/services/care-terms').VERSION,id,note:'喂猫资质不能申请遛狗任务',accepted:true}),{code:'CARER_REQUIRED'});
});
test('cloud care remains closed even with the complete new application',()=>{
 const engine=createMarketEngine({careEnabled:false});
 assert.throws(()=>engine.execute('submitMarketCarer',application,{userId:'alice'}).next(),{code:'CARE_UNAVAILABLE'});
});
test('carer pet selfie is required, private, reviewed and older profiles must supplement it',()=>{
 const f=fixture(),payload={...application,petPhoto:photo};
 for(const petPhoto of [undefined,'','https://example.invalid/photo.jpg','data:image/png;base64,'+'A'.repeat(360000)])assert.throws(()=>f.call('alice','submitMarketCarer',{...payload,petPhoto}),{code:'INVALID_INPUT'});
 const carer=f.call('alice','submitMarketCarer',payload).carer;assert.equal(carer.petPhoto,photo);assert.equal(carer.profileVersion,3);
 assert.equal(f.call('admin','listMarketReview',{type:'carers'}).items[0].petPhoto,photo);
 assert.equal(require('../miniprogram/services/carer-profile').project(f.data.market_carers.get('alice')).petPhoto,undefined);
 assert.throws(()=>f.call('admin','reviewMarketCarer',{id:'alice',decision:'approved',confirmed:true,checks:{...review,petPhoto:false}}),{code:'INVALID_INPUT'});
 f.call('admin','reviewMarketCarer',{id:'alice',decision:'approved',confirmed:true,checks:{...review,petPhoto:true}});
 f.data.market_carers.set('bob',{...f.data.market_carers.get('alice'),id:'bob',userId:'bob',lifecycleId:'life-bob',profileVersion:2,petPhoto:undefined});
 assert.equal(f.call('bob','getMarketCarer').carer.needsUpdate,true);assert.equal(f.call('bob','submitMarketCarer',payload).carer.status,'pending');
});
