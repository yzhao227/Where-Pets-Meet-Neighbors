'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createMarketEngine, TABLES } = require('../miniprogram/services/market-engine');
const adoptionDetails={sourceKind:'owner',sourceEvidence:'测试原主人连续饲养记录，非真实用户',behavior:'测试亲人且未发现攻击行为',vaccination:'unknown',deworming:'unknown',neutering:'unknown',adultConfirmed:true,authorityConfirmed:true};
const conditions={adultConfirmed:true,household:'同住人同意',housing:'住房允许养宠且防护齐全',experience:'测试养猫三年',carePlan:'每天照顾并有家人协助',medicalPlan:'附近有医院可及时就诊'};
const checks={source:true,pet:true,health:true,free:true,privacy:true};
const { driveSync } = require('../miniprogram/services/place-engine');
function fixture() {
  const data = Object.fromEntries(TABLES.concat('uploads','blocks').map(t => [t, new Map()]));
  const store = { get: (t,id) => data[t].get(id) || null, all: (t,f) => [...data[t].values()].filter(r => Object.entries(f).every(([k,v]) => r[k]===v)),
    set: (t,id,r) => data[t].set(id, structuredClone({...r,id})), remove: (t,id) => data[t].delete(id) };
  const engine = createMarketEngine({ now: () => 1800000000000, careEnabled: true });
  const call = (who, action, p = {}) => { const backup = structuredClone(data); try {if(p.kind==='care'||(data.market_listings.get(p.id)||{}).kind==='care'){if(action==='createMarketListing'){const ticket='care-'+p.requestId;data.uploads.set(ticket,{userId:who,status:'complete',fileId:'test://'+ticket});p={serviceVisits:1,serviceTasks:['feed','water'],photoTickets:[ticket],petIntroduction:'示例宠物性格慢热，习惯定时喂养',accepted:true,consentVersion:require('../miniprogram/services/care-terms').VERSION,...p};}if(action==='applyMarket')p={consentVersion:require('../miniprogram/services/care-terms').VERSION,...p};}if(['createMarketListing','updateAdoptionListing','applyMarket'].includes(action)&&p.consentVersion===undefined&&(p.kind==='adoption'||(data.market_listings.get(p.id)||{}).kind==='adoption'))p={...p,consentVersion:require('../miniprogram/services/adoption-engine').CONSENT_VERSION}; if(action==='createMarketListing'&&p.kind==='adoption'){p={...p,adoptionDetails};if(!p.photoTickets){const ticket='test-'+p.requestId;data.uploads.set(ticket,{userId:who,status:'complete',fileId:'test://'+ticket});p.photoTickets=[ticket];}}if(action==='reviewMarketListing')p={...p,checks};if(action==='applyMarket'){const ticket='portrait-'+who;if(!data.uploads.has(ticket))data.uploads.set(ticket,{userId:who,status:'complete',fileId:'test://'+ticket});p={...p,conditions,portraitTicket:ticket};}return driveSync(engine.execute(action,p,{userId:who,lifecycleId:'life-'+who,isAdmin:who==='admin',demo:true}),store); } catch(e) { for(const t of Object.keys(data)) data[t]=backup[t]; throw e; } };
  call('owner','submitMarketOwner',require('./helpers/owner-fixture'));
  const handover=id=>{call('alice','respondAdoptionInvitation',{id,accepted:true});let item=call('owner','prepareAdoptionAgreement',{id,note:'测试同城当面交接且不收取任何费用',requestId:'agreement-test'}).item;for(const who of ['owner','alice'])call(who,'confirmAdoptionAgreement',{id,version:item.agreement.version,accepted:true});item=call('owner','prepareAdoptionHandover',{id,occurredAt:1800000000000,note:'测试当面核查资料一致，已经准备交接',requestId:'handover-test'}).item;return item.handover.version;};
 const fields = { kind:'adoption',title:'为小猫找新家',city:'上海',district:'闵行区',description:'亲人活泼，希望有稳定住所和养猫经验',petType:'cat',age:'三个月',health:'已驱虫，疫苗未完成',reason:'照顾不了新出生的小猫',requirements:'家人同意，封窗',free:true };
  const publish = (extra={},requestId='request-0001') => { const row=call('owner','createMarketListing',{...(extra.kind==='hospital'?{}:extra.kind==='care'?{street:'莘庄镇',title:fields.title,city:fields.city,district:fields.district,description:fields.description,petType:'cat',health:fields.health}:fields),...extra,requestId}).item; call('admin','reviewMarketListing',{id:row.id,decision:'approved',confirmed:true});return row.id; };
  return {call,publish,fields,data,handover};
}
test('adoption status filters paginate before projection and restrict unrelated detail access',()=>{
 const f=fixture(),ids={};
 for(const [index,status] of ['open','invited','matched','followup','completed','pending','rejected','closed'].entries()){
  const id=f.publish({},'status-test-'+index);ids[status]=id;
  Object.assign(f.data.market_listings.get(id),{status,selectedId:status==='open'?'':'alice',applications:[{userId:'bob',status:'not_selected'}]});
 }
 const rows=f.call('viewer','listMarket',{kind:'adoption'}).items;
 assert.equal(rows.length,5);
 assert.equal(rows.find(r=>r.id===ids.open).adoptionStatus,'available');
 for(const status of ['invited','matched','followup','completed']){
  const row=rows.find(r=>r.id===ids[status]);assert.equal(row.adoptionStatus,status==='completed'?'adopted':'processing');assert.equal(row.canViewDetail,false);assert.equal(row.coverOnly,true);
  assert.deepEqual(Object.keys(row).sort(),['id','kind','status','createdAt','photos','adoptionStatus','canViewDetail','coverOnly'].sort());
  assert.throws(()=>f.call('viewer','getMarketListing',{id:row.id}),{code:'NOT_FOUND'});
  for(const who of ['owner','alice','bob','admin'])assert.equal(f.call(who,'getMarketListing',{id:row.id}).item.canViewDetail,true);
 }
 const first=f.call('viewer','listMarket',{kind:'adoption',adoptionStatus:'processing',query:'小猫',city:'上海',petType:'cat',limit:2});
 const second=f.call('viewer','listMarket',{kind:'adoption',adoptionStatus:'processing',query:'小猫',city:'上海',petType:'cat',limit:2,cursor:first.nextCursor});
 assert.equal(first.items.length,2);assert.equal(second.items.length,1);assert.equal(new Set([...first.items,...second.items].map(r=>r.id)).size,3);
 assert.equal(f.call('viewer','listMarket',{kind:'adoption',adoptionStatus:'available'}).items.length,1);
 assert.equal(f.call('viewer','listMarket',{kind:'adoption',adoptionStatus:'adopted'}).items.length,1);
 assert.throws(()=>f.call('viewer','listMarket',{kind:'adoption',adoptionStatus:'invalid'}),{code:'INVALID_INPUT'});
 f.data.market_listings.get(ids.completed).hidden=true;
 assert.equal(f.call('viewer','listMarket',{kind:'adoption',adoptionStatus:'adopted'}).items.length,0);
 f.data.market_listings.get(ids.invited).status='open';
 assert.equal(f.call('viewer','getMarketListing',{id:ids.invited}).item.adoptionStatus,'available');
});
test('adoption stays private until reviewed; whitelisted fields enforce free listings and owner isolation',()=>{
 const f=fixture(); const r=f.call('owner','createMarketListing',{...f.fields,requestId:'private-0001'}).item;
 assert.equal(f.call('other','listMarket',{kind:'adoption'}).items.length,0);
 assert.throws(()=>f.call('other','getMarketListing',{id:r.id}),{code:'NOT_FOUND'});
 assert.throws(()=>f.call('owner','createMarketListing',{...f.fields,free:false,requestId:'invalid-0001'}),{code:'INVALID_INPUT'});
 assert.throws(()=>f.call('owner','createMarketListing',{...f.fields,price:12,requestId:'invalid-0002'}),{code:'INVALID_INPUT'});
 assert.throws(()=>f.call('other','reviewMarketListing',{id:r.id,decision:'approved',confirmed:true}),{code:'FORBIDDEN'});
 assert.equal(f.call('owner','createMarketListing',{...f.fields,requestId:'private-0001'}).item.id,r.id);
 assert.throws(()=>f.call('owner','createMarketListing',{...f.fields,title:'同一请求修改内容',requestId:'private-0001'}),{code:'IDEMPOTENCY_CONFLICT'});
});
test('only owner selects one applicant; private applications and two confirmations survive retries',()=>{
 const f=fixture(),id=f.publish();
 f.call('alice','applyMarket',{id,note:'PRIVATE_APPLICATION 我的养宠经验和准备',accepted:true});
 f.call('bob','applyMarket',{id,note:'另一位申请人的情况说明',accepted:true});
 assert.doesNotMatch(JSON.stringify(f.call('viewer','getMarketListing',{id})),/PRIVATE_APPLICATION|life-|alice|bob/);
 assert.throws(()=>f.call('bob','selectMarketApplicant',{id,applicantId:'alice'}),{code:'FORBIDDEN'});
 f.call('owner','selectMarketApplicant',{id,applicantId:'alice'});
 assert.throws(()=>f.call('owner','selectMarketApplicant',{id,applicantId:'bob'}),{code:'CONFLICT'});
 assert.throws(()=>f.call('bob','confirmMarketCompletion',{id}),{code:'FORBIDDEN'});
 const version=f.handover(id);assert.equal(f.call('alice','confirmMarketCompletion',{id,handoverVersion:version,accepted:true}).item.status,'matched');
 assert.equal(f.call('owner','confirmMarketCompletion',{id,handoverVersion:version,accepted:true}).item.status,'followup');
 assert.equal(f.call('owner','confirmMarketCompletion',{id,handoverVersion:version,accepted:true}).item.status,'followup');
});
test('care requires reviewed carer, explicit owner choice, service record and bilateral completion',()=>{
 const f=fixture(),id=f.publish({kind:'care',free:undefined,serviceType:'feed',serviceDate:new Date(1800000000000+8*3600000).toISOString().slice(0,10),timeSlot:'早晚各一次',duration:'每次30分钟',priceCents:6000});
 assert.throws(()=>f.call('alice','applyMarket',{id,note:'愿意提供照护服务',accepted:true}),{code:'CARER_REQUIRED'});
 f.call('alice','submitMarketCarer',require('./helpers/carer-fixture').application);
 f.call('admin','reviewMarketCarer',{id:'alice',decision:'approved',confirmed:true,checks:require('./helpers/carer-fixture').review});
 f.call('alice','applyMarket',{id,note:'能按约定时间上门喂养',accepted:true});
 f.call('owner','selectMarketApplicant',{id,applicantId:'alice'});f.call('owner','simulateCarePayment',{id,requestId:'fixture-payment',outcome:'success',accepted:true,termsVersion:require('../miniprogram/services/care-payment').VERSION});
 assert.throws(()=>f.call('alice','confirmMarketCompletion',{id,version:1,revision:0}),{code:'CONFLICT'});
 const {plan,exit}=require('./helpers/care-safety-fixture');
 f.call('alice','startCareVisit',{id,version:1,visit:1,accepted:true,requestId:'care-start-01'});
 const record={id,version:1,visit:1,tasks:plan.tasks,exit,requestId:'care-finish-01'};f.call('alice','finishCareVisit',record);f.call('alice','finishCareVisit',record);
 assert.equal(f.call('owner','getMarketListing',{id}).item.careVisits.length,1);
 for(const who of ['alice','owner'])f.call(who,'confirmMarketCompletion',{id,version:1,revision:2,checks:exit,accepted:true});
 assert.equal(f.call('owner','getMarketListing',{id}).item.status,'completed');
});
test('hospital/store recommendation remains review-gated; corrections have a handled outcome',()=>{
 const f=fixture(),fields={kind:'hospital',title:'测试医院',city:'上海',district:'闵行区',description:'仅测试资料，请勿实际前往',address:'测试路100号',phone:'021-12345678',hours:'营业时间请电话确认',source:'医院公开电话核实',services:'猫犬常规门诊'};
 f.data.uploads.set('hospital-photo',{userId:'owner',status:'complete',fileId:'test://hospital'});const id=f.publish({...fields,photoTickets:['hospital-photo']});
 const item=f.call('viewer','getMarketListing',{id}).item;
 assert.ok(item.checkedAt);assert.equal(item.ownerId,undefined);assert.equal(item.rating,undefined);
 const report=f.call('viewer','submitMarketFeedback',{id,note:'公开联系电话需要重新核实',requestId:'feedback-0001'}).feedback;
 assert.throws(()=>f.call('viewer','reviewMarketFeedback',{id:report.id,note:'已核实',hide:true}),{code:'FORBIDDEN'});
 f.call('admin','reviewMarketFeedback',{id:report.id,note:'电话暂无法接通，先下架核实',hide:true});
 assert.equal(f.call('viewer','listMarket',{kind:'hospital'}).items.length,0);
});
test('withdrawal, cancellation and block relations cannot be bypassed by replaying old applications',()=>{
 const f=fixture(),id=f.publish();f.call('alice','applyMarket',{id,note:'家庭同意且已经准备好养宠条件',accepted:true});
 f.call('alice','withdrawMarketApplication',{id});assert.equal(f.call('alice','getMarketListing',{id}).item.myApplication.status,'withdrawn');
 f.data.blocks.set('owner__alice',{userId:'owner',blockedUserId:'alice'});
 assert.throws(()=>f.call('alice','applyMarket',{id,note:'家庭同意且已经准备好养宠条件',accepted:true}),{code:'FORBIDDEN'});
 f.data.blocks.clear();f.call('alice','applyMarket',{id,note:'家庭同意且已经准备好养宠条件',accepted:true});
 f.call('owner','selectMarketApplicant',{id,applicantId:'alice'});f.call('alice','closeMarketListing',{id,note:'双方商议取消本次交接'});
 assert.throws(()=>f.call('owner','confirmMarketCompletion',{id}),{code:'CONFLICT'});
 assert.equal(f.call('viewer','listMarket',{kind:'adoption'}).items.length,0);
});
test('photo attachment rejects other owners and prevents duplicate consumption',()=>{
 const f=fixture();f.data.uploads.set('photo-test',{id:'photo-test',userId:'alice',status:'complete',fileId:'cloud://test/photo.jpg'});
 assert.throws(()=>f.call('owner','createMarketListing',{...f.fields,photoTickets:['photo-test'],requestId:'photos-0001'}),{code:'UPLOAD_UNAVAILABLE'});
 f.data.uploads.get('photo-test').userId='owner';
 const row=f.call('owner','createMarketListing',{...f.fields,photoTickets:['photo-test'],requestId:'photos-0001'}).item;
 assert.equal(f.data.uploads.get('photo-test').marketId,row.id);
 assert.throws(()=>f.call('owner','createMarketListing',{...f.fields,photoTickets:['photo-test'],requestId:'photos-0002'}),{code:'UPLOAD_UNAVAILABLE'});
 assert.equal(f.data.market_listings.size,1);
});
test('keyset pagination remains stable when an anchor disappears and feedback outcomes are private',()=>{
 const f=fixture();for(let i=0;i<4;i++)f.publish({title:'测试领养分页'+i},'pagination-'+i);
 const first=f.call('viewer','listMarket',{kind:'adoption',limit:2});f.data.market_listings.delete(first.items[1].id);
 const second=f.call('viewer','listMarket',{kind:'adoption',limit:2,cursor:first.nextCursor});assert.equal(second.items.length,2);assert.ok(second.items.every(r=>!first.items.some(a=>a.id===r.id)));
 const report=f.call('alice','submitMarketFeedback',{id:second.items[0].id,note:'仅供运营查看的测试举报信息',requestId:'feedback-0002'}).feedback;
 f.call('admin','reviewMarketFeedback',{id:report.id,note:'核实后暂未发现收费情况',hide:false});
 assert.equal(f.call('alice','listMyMarket',{role:'feedback'}).items[0].resolution,'核实后暂未发现收费情况');assert.equal(f.call('bob','listMyMarket',{role:'feedback'}).items.length,0);
});

test('hospital/store needs only title, full address and a reviewed photo; optional fields validate when supplied',()=>{
 const f=fixture(),p={kind:'hospital',title:'测试宠物用品店',address:'上海市闵行区测试路100号1楼',requestId:'store-minimal-01',photoTickets:['store-front']};
 f.data.uploads.set('store-front',{userId:'owner',status:'complete',fileId:'test://store-front'});
 assert.throws(()=>f.call('owner','createMarketListing',{...p,photoTickets:[]}),{code:'INVALID_INPUT'});
 for(const patch of [{title:''},{address:''},{phone:'invalid-phone'},{latitude:NaN,longitude:121}])assert.throws(()=>f.call('owner','createMarketListing',{...p,...patch}),{code:'INVALID_INPUT'});
 const item=f.call('owner','createMarketListing',p).item;assert.equal(item.phone,'');assert.equal(item.city,'');assert.equal(item.district,'');assert.equal(item.description,'');assert.deepEqual(item.photos,['test://store-front']);
 f.call('admin','reviewMarketListing',{id:item.id,decision:'approved',confirmed:true});
 assert.equal(f.call('viewer','listMarket',{kind:'hospital',query:'测试路100号'}).items.length,1);
 assert.equal(f.call('viewer','listMarket',{kind:'hospital',city:'上海'}).items.length,1);
});
