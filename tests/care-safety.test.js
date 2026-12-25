'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createMarketEngine,TABLES}=require('../miniprogram/services/market-engine');
const {driveSync}=require('../miniprogram/services/place-engine');
const {plan,exit}=require('./helpers/care-safety-fixture');
function fixture(){
 let time=Date.parse('2099-01-02T09:00:00+08:00');const data=Object.fromEntries(TABLES.concat('blocks').map(k=>[k,new Map()]));
 data.market_listings.set('care',{id:'care',kind:'care',ownerId:'owner',selectedId:'alice',status:'matched',serviceDate:'2099-01-02',serviceType:'feed',petType:'cat',title:'测试照护',applications:[{userId:'alice',status:'selected'}],records:[]});
 const store={get:(t,id)=>structuredClone(data[t].get(id)||null),all:(t,f={})=>[...data[t].values()].filter(r=>Object.entries(f).every(([k,v])=>r[k]===v)),set:(t,id,r)=>data[t].set(id,structuredClone(r))};
 const engine=createMarketEngine({now:()=>time,careEnabled:true});const call=(who,action,p={})=>driveSync(engine.execute(action,{id:'care',...p},{userId:who,lifecycleId:'life-'+who,isAdmin:who==='admin',demo:true}),store);
 const ready=()=>Object.assign(data.market_listings.get('care'),{serviceVisits:2,serviceTasks:plan.tasks,careRevision:1});
 return {call,data,ready,time:v=>time=v};
}
test('care starts from published service items; removed handover actions cannot mutate the task',()=>{
 const f=fixture();assert.throws(()=>f.call('alice','startCareVisit',{version:1,visit:1,requestId:'visit-one',accepted:true}),{code:'CARE_SERVICE_REQUIRED'});
 f.ready();assert.throws(()=>f.call('owner','prepareCarePlan',{plan,version:0,requestId:'plan-one'}),{code:'CARE_FLOW_UPDATED'});
 assert.throws(()=>f.call('alice','confirmCarePlan',{version:1,accepted:true}),{code:'CARE_FLOW_UPDATED'});
 assert.throws(()=>f.call('alice','startCareVisit',{version:2,visit:1,requestId:'visit-one',accepted:true}),{code:'CARE_CHANGED'});
 f.call('alice','startCareVisit',{version:1,visit:1,requestId:'visit-one',accepted:true});assert.equal(f.call('owner','getMarketListing').item.careVisits.length,1);
});
test('care enforces sequential per-visit records, frozen plan, safe exits and all visits before completion',()=>{
 const f=fixture();f.ready();assert.throws(()=>f.call('owner','startCareVisit',{version:1,visit:1,requestId:'start-01',accepted:true}),{code:'FORBIDDEN'});
 f.call('alice','startCareVisit',{version:1,visit:1,requestId:'start-01',accepted:true});f.call('alice','startCareVisit',{version:1,visit:1,requestId:'start-01',accepted:true});
 assert.throws(()=>f.call('owner','prepareCarePlan',{plan,version:1,requestId:'plan-two'}),{code:'CARE_FLOW_UPDATED'});
 assert.throws(()=>f.call('alice','finishCareVisit',{version:1,visit:1,requestId:'finish-1',tasks:['feed'],exit}),{code:'INVALID_INPUT'});
 f.call('alice','finishCareVisit',{version:1,visit:1,requestId:'finish-1',tasks:plan.tasks,exit});
 assert.throws(()=>f.call('owner','confirmMarketCompletion',{version:1,revision:3,checks:exit,accepted:true}),{code:'CONFLICT'});
 f.call('alice','startCareVisit',{version:1,visit:2,requestId:'start-02',accepted:true});f.call('alice','finishCareVisit',{version:1,visit:2,requestId:'finish-2',tasks:plan.tasks,exit});
 for(const who of ['owner','alice'])f.call(who,'confirmMarketCompletion',{version:1,revision:5,checks:exit,accepted:true});assert.equal(f.call('owner','getMarketListing').item.status,'completed');
});
test('care privacy excludes strangers and unassigned admins; incidents freeze completion and cannot be self-reviewed',()=>{
 const f=fixture();f.ready();f.call('alice','startCareVisit',{version:1,visit:1,requestId:'start-01',accepted:true});
 const incident=f.call('alice','reportCareIncident',{category:'pet',note:'PRIVATE_INCIDENT 测试宠物异常',requestId:'issue-one'}).feedback;
 assert.equal(f.call('alice','reportCareIncident',{category:'pet',note:'PRIVATE_INCIDENT 测试宠物异常',requestId:'issue-one'}).feedback.id,incident.id);
 for(const who of ['stranger','admin'])assert.doesNotMatch(JSON.stringify(f.call(who,'getMarketListing')),/PRIVATE_INCIDENT|carePlan|careVisits/);
 assert.throws(()=>f.call('owner','closeMarketListing',{note:'试图绕过异常关闭'}),{code:'CARE_INCIDENT_OPEN'});
 f.call('admin','claimMarketFeedback',{id:incident.id});assert.match(JSON.stringify(f.call('admin','claimMarketFeedback',{id:incident.id})),/PRIVATE_INCIDENT/);
 f.call('admin','reviewMarketFeedback',{id:incident.id,note:'测试已联系双方核对，记录处理结果'});assert.equal(f.call('owner','getMarketListing').item.careIncidents[0].status,'resolved');
});
test('old text logs cannot bypass care safety and cloud cannot execute safety actions',()=>{
 const f=fixture();assert.throws(()=>f.call('alice','recordMarketService',{note:'旧记录不能绕过新流程',requestId:'legacy'}),{code:'CARE_SERVICE_REQUIRED'});
 const engine=createMarketEngine({careEnabled:false});assert.throws(()=>driveSync(engine.execute('prepareCarePlan',{id:'care'},{userId:'owner',demo:true}),{}),{code:'CARE_UNAVAILABLE'});
});

test('incident during a visit permits truthful interrupted departure, requires claimed review, and never counts as completed service',()=>{
 const f=fixture();f.ready();f.call('alice','startCareVisit',{version:1,visit:1,accepted:true,requestId:'start-01'});
 const issue=f.call('alice','reportCareIncident',{category:'access',requestId:'incident-01'}).feedback;
 assert.throws(()=>f.call('admin','reviewMarketFeedback',{id:issue.id,note:'尚未认领不可处理'}),{code:'FORBIDDEN'});
 assert.doesNotMatch(JSON.stringify(f.call('admin','listMarketReview',{type:'feedback'})),/PRIVATE_INCIDENT/);
 f.call('alice','finishCareVisit',{version:1,visit:1,requestId:'finish-01',tasks:[],exit:{},outcome:'interrupted'});
 assert.equal(f.call('owner','getMarketListing').item.careVisits[0].result.exit.petSafe,false);
 assert.throws(()=>f.call('owner','confirmMarketCompletion',{version:1,revision:4,checks:exit,accepted:true}),{code:'CARE_INCIDENT_OPEN'});
 f.call('admin','claimMarketFeedback',{id:issue.id});f.call('admin','reviewMarketFeedback',{id:issue.id,note:'测试双方确认中断并关闭，后续跟进',hide:true});assert.equal(f.call('owner','getMarketListing').item.status,'closed');
});
test('service incidents invalidate stale completion and appeals restore the block',()=>{
 const f=fixture();f.ready();f.call('alice','startCareVisit',{version:1,visit:1,accepted:true,requestId:'start-01'});
 const issue=f.call('alice','reportCareIncident',{category:'property',note:'PRIVATE_INCIDENT 仅用于隔离测试',requestId:'incident-01'}).feedback;
 assert.doesNotMatch(JSON.stringify(f.call('admin','listMarketReview',{type:'feedback'})),/PRIVATE_INCIDENT/);
 f.call('admin','claimMarketFeedback',{id:issue.id});f.call('admin','reviewMarketFeedback',{id:issue.id,note:'测试核实后记录结果'});
 f.call('alice','appealMarketFeedback',{id:issue.id,note:'测试补充材料，对结果提出申诉'});assert.equal(f.call('owner','getMarketListing').item.careBlocked,true);
 assert.throws(()=>f.call('admin','claimMarketFeedback',{id:issue.id}),{code:'FORBIDDEN'});
});
test('care visits reject wrong service dates and other participants cannot read private records',()=>{
 const f=fixture();f.ready();f.time(Date.parse('2099-01-01T09:00:00+08:00'));
 assert.throws(()=>f.call('alice','startCareVisit',{version:1,visit:1,accepted:true,requestId:'start-01'}),{code:'CONFLICT'});
 assert.throws(()=>f.call('stranger','reportCareIncident',{category:'pet',requestId:'incident-01'}),{code:'FORBIDDEN'});
 f.time(Date.parse('2099-01-02T09:00:00+08:00'));f.call('alice','startCareVisit',{version:1,visit:1,accepted:true,requestId:'start-01'});
 assert.throws(()=>f.call('alice','startCareVisit',{version:1,visit:2,accepted:true,requestId:'start-02'}),{code:'CONFLICT'});
});
test('published feeding tasks cannot include dog walking',()=>{
 const {serviceFields}=require('../miniprogram/services/care-safety');
 assert.throws(()=>serviceFields({serviceType:'feed',serviceVisits:2,serviceTasks:['feed','walk']},(ok,code,message)=>{if(!ok)throw Object.assign(Error(message),{code});}),{code:'INVALID_INPUT'});
});
for(const service of ['feed','walk'])test(service+' accepts expanded daily care items and requires every selected item before completion',()=>{
 const care=require('../miniprogram/services/care-safety'),f=fixture(),row=f.data.market_listings.get('care'),chosen=care.allowedTasks(service);
 assert.equal(chosen.length,service==='feed'?12:11);
 const fields=care.serviceFields({serviceType:service,serviceVisits:1,serviceTasks:chosen},(ok,code,message)=>{if(!ok)throw Object.assign(Error(message),{code});});
 Object.assign(row,fields,{serviceType:service});
 f.call('alice','startCareVisit',{version:1,visit:1,requestId:'expanded-start',accepted:true});
 assert.throws(()=>f.call('alice','finishCareVisit',{version:1,visit:1,requestId:'expanded-missing',tasks:chosen.filter(id=>id!=='brush'),exit}),{code:'INVALID_INPUT'});
 f.data.uploads=new Map([['expanded-photo',{id:'expanded-photo',userId:'alice',status:'complete',fileId:'/test-expanded.png'}]]);
 f.call('alice','finishCareVisit',{version:1,visit:1,requestId:'expanded-finish',tasks:chosen,exit,photoTickets:['expanded-photo']});
 assert.deepEqual(f.call('owner','getMarketListing').item.careVisits[0].result.tasks,chosen);
});
test('legacy service choices and visits remain usable without adding consent receipts',()=>{
 const f=fixture(),row=f.data.market_listings.get('care');
 const legacy={...plan,version:3,ownerReceipt:{version:'care-docs-2026-12-24-v1',stage:'agreement',planVersion:3}};
 const first={number:1,startedAt:1,finishedAt:2,result:{outcome:'done',tasks:plan.tasks,exit}};
 Object.assign(row,{carePlan:structuredClone(legacy),careVisits:[structuredClone(first)],careRevision:2});
 const item=f.call('owner','getMarketListing').item;
 assert.deepEqual(item.careService,{version:3,visits:2,tasks:plan.tasks,source:'legacy'});
 f.call('alice','startCareVisit',{version:3,visit:2,requestId:'legacy-start-2',accepted:true});
 f.call('alice','finishCareVisit',{version:3,visit:2,requestId:'legacy-finish-2',tasks:plan.tasks,exit});
 for(const who of ['owner','alice'])f.call(who,'confirmMarketCompletion',{version:3,revision:4,checks:exit,accepted:true});
 const saved=f.data.market_listings.get('care');
 assert.equal(saved.status,'completed');assert.deepEqual(saved.careVisits[0],first);assert.deepEqual(saved.carePlan,legacy);
 assert.equal(saved.carePlan.applicantReceipt,undefined);assert.equal(saved.careDeclarationReceipt,undefined);
});

test('visit photos are owned, reviewed, bound once, private and idempotent',()=>{
 const f=fixture();f.ready();f.data.uploads=new Map();
 const photo=(id,fields={})=>f.data.uploads.set(id,{id,userId:'alice',ownerId:'alice',status:'complete',fileId:'/photo-'+id+'.png',...fields});
 photo('visit-photo');photo('foreign-photo',{ownerId:'owner'});photo('pending-photo',{status:'pending'});photo('video-photo',{mediaType:'video'});photo('bound-photo',{marketId:'elsewhere'});
 f.call('alice','startCareVisit',{version:1,visit:1,accepted:true,requestId:'photo-start'});
 const payload={version:1,visit:1,requestId:'photo-finish',tasks:plan.tasks,exit,photoTickets:['visit-photo']};
 for(const id of ['foreign-photo','pending-photo','video-photo','bound-photo'])assert.throws(()=>f.call('alice','finishCareVisit',{...payload,photoTickets:[id]}),{code:'UPLOAD_UNAVAILABLE'});
 assert.throws(()=>f.call('alice','finishCareVisit',{...payload,photoTickets:['visit-photo','visit-photo']}),{code:'INVALID_INPUT'});
 f.call('alice','finishCareVisit',payload);f.call('alice','finishCareVisit',payload);
 const row=f.call('owner','getMarketListing').item;
 assert.deepEqual(row.careVisits[0].result.photos,['/photo-visit-photo.png']);assert.equal(f.data.uploads.get('visit-photo').marketId,'care');
 assert.equal(require('../miniprogram/services/market-engine').adoptionMedia(row).includes('/photo-visit-photo.png'),true);
 assert.equal(f.call('bob','getMarketListing').item.careVisits,undefined);
 assert.throws(()=>f.call('alice','finishCareVisit',{...payload,photoTickets:[]}),{code:'IDEMPOTENCY_CONFLICT'});
 f.call('alice','startCareVisit',{version:1,visit:2,accepted:true,requestId:'photo-start-two'});
 assert.throws(()=>f.call('alice','finishCareVisit',{...payload,visit:2,requestId:'photo-finish-two'}),{code:'UPLOAD_UNAVAILABLE'});
});
test('agreed photo feedback requires a photo while interrupted visits can record without one',()=>{
 const f=fixture();f.ready();f.data.market_listings.get('care').serviceTasks=['feed','photo'];
 f.call('alice','startCareVisit',{version:1,visit:1,accepted:true,requestId:'required-start'});
 assert.throws(()=>f.call('alice','finishCareVisit',{version:1,visit:1,requestId:'required-end',tasks:['feed','photo'],exit}),{code:'INVALID_INPUT'});
 f.call('alice','reportCareIncident',{category:'pet',requestId:'photo-incident'});
 f.call('alice','finishCareVisit',{version:1,visit:1,requestId:'interrupted-end',tasks:[],exit:{},outcome:'interrupted'});
 assert.equal(f.call('owner','getMarketListing').item.careVisits[0].result.outcome,'interrupted');
});

test('both parties confirm completion without repeating recorded departure checks',()=>{
 const f=fixture();f.ready();
 for(let visit=1;visit<=2;visit++){
  f.call('alice','startCareVisit',{version:1,visit,requestId:'direct-start-'+visit,accepted:true});
  f.call('alice','finishCareVisit',{version:1,visit,requestId:'direct-finish-'+visit,tasks:plan.tasks,exit});
 }
 const revision=f.call('owner','getMarketListing').item.careRevision;
 assert.throws(()=>f.call('owner','confirmMarketCompletion',{version:1,revision,accepted:false}),{code:'INVALID_INPUT'});
 assert.throws(()=>f.call('owner','confirmMarketCompletion',{version:1,revision:revision-1,accepted:true}),{code:'CARE_CHANGED'});
 f.call('owner','confirmMarketCompletion',{version:1,revision,accepted:true});
 let row=f.call('owner','getMarketListing').item;assert.equal(row.status,'matched');assert.equal(row.ownerConfirmed,true);assert.equal(row.applicantConfirmed,false);
 f.call('owner','confirmMarketCompletion',{version:1,revision,accepted:true});
 f.call('alice','confirmMarketCompletion',{version:1,revision,accepted:true});
 row=f.call('owner','getMarketListing').item;assert.equal(row.status,'completed');assert.equal(row.applicantConfirmed,true);assert.deepEqual(row.careVisits.map(v=>v.result.exit),[exit,exit]);
});
