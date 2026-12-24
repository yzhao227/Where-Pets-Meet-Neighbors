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
 const ready=()=>{call('owner','prepareCarePlan',{plan,version:0,requestId:'plan-one'});for(const who of ['owner','alice'])call(who,'confirmCarePlan',{consentVersion:require('../miniprogram/services/care-terms').VERSION,version:1,accepted:true});};
 return {call,data,ready,time:v=>time=v};
}
test('care requires a versioned bilateral handover before visits and rejects stale edits',()=>{
 const f=fixture();assert.throws(()=>f.call('alice','startCareVisit',{version:1,visit:1,requestId:'visit-one',accepted:true}),{code:'CARE_PLAN_REQUIRED'});
 f.call('owner','prepareCarePlan',{plan,version:0,requestId:'plan-one'});f.call('owner','confirmCarePlan',{consentVersion:require('../miniprogram/services/care-terms').VERSION,version:1,accepted:true});
 assert.throws(()=>f.call('alice','startCareVisit',{version:1,visit:1,requestId:'visit-one',accepted:true}),{code:'CARE_PLAN_REQUIRED'});
 f.call('owner','prepareCarePlan',{plan:{...plan,visits:1},version:1,requestId:'plan-two'});assert.throws(()=>f.call('alice','confirmCarePlan',{consentVersion:require('../miniprogram/services/care-terms').VERSION,version:1,accepted:true}),{code:'CARE_CHANGED'});
 const row=f.call('owner','getMarketListing').item;assert.equal(row.carePlan.ownerAcceptedAt,null);
 assert.throws(()=>f.call('owner','prepareCarePlan',{plan,version:1,requestId:'plan-three'}),{code:'CARE_CHANGED'});
});
test('care enforces sequential per-visit records, frozen plan, safe exits and all visits before completion',()=>{
 const f=fixture();f.ready();assert.throws(()=>f.call('owner','startCareVisit',{version:1,visit:1,requestId:'start-01',accepted:true}),{code:'FORBIDDEN'});
 f.call('alice','startCareVisit',{version:1,visit:1,requestId:'start-01',accepted:true});f.call('alice','startCareVisit',{version:1,visit:1,requestId:'start-01',accepted:true});
 assert.throws(()=>f.call('owner','prepareCarePlan',{plan,version:1,requestId:'plan-two'}),{code:'CONFLICT'});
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
 const f=fixture();assert.throws(()=>f.call('alice','recordMarketService',{note:'旧记录不能绕过新流程',requestId:'legacy'}),{code:'CARE_PLAN_REQUIRED'});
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
test('handover cannot expand a feeding-only task into unapproved dog walking',()=>{
 const f=fixture();assert.throws(()=>f.call('owner','prepareCarePlan',{plan:{...plan,tasks:['feed','walk']},version:0,requestId:'scope-plan'}),{code:'INVALID_INPUT'});
});
