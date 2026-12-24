'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {handoverStatus}=require('../miniprogram/market/adoption-view');
test('handover status shows the responsible role at every stage',()=>{
 const base={kind:'adoption',status:'matched'};
 let result=handoverStatus(base);
 assert.deepEqual(result,{stage:'拟定约定',owner:'待拟定约定',applicant:'等待送养人',ownerDone:false,applicantDone:false});
 result=handoverStatus({...base,agreement:{ownerAcceptedAt:1}});
 assert.equal(result.stage,'确认约定');assert.equal(result.owner,'已确认约定');assert.equal(result.applicant,'待确认约定');assert.equal(result.ownerDone,true);assert.equal(result.applicantDone,false);
 result=handoverStatus({...base,agreement:{ownerAcceptedAt:1,applicantAcceptedAt:2}});
 assert.equal(result.stage,'记录交接');assert.equal(result.owner,'待填写交接');assert.equal(result.applicant,'等待送养人');assert.equal(result.ownerDone,false);
 result=handoverStatus({...base,handover:{version:1},ownerConfirmed:true});
 assert.equal(result.stage,'确认交接');assert.equal(result.owner,'已确认交接');assert.equal(result.applicant,'待确认交接');assert.equal(result.ownerDone,true);
 result=handoverStatus({...base,handover:{version:1},applicantConfirmed:true});
 assert.equal(result.owner,'待确认交接');assert.equal(result.applicant,'已确认交接');
 for(const status of ['followup','completed']){
  result=handoverStatus({...base,status,ownerConfirmed:true,applicantConfirmed:true});assert.equal(result.stage,'交接完成');assert.equal(result.ownerDone,true);assert.equal(result.applicantDone,true);
 }
});
test('an updated agreement resets the displayed confirmation and no progress is inferred from listing status',()=>{
 assert.equal(handoverStatus({agreement:{ownerAcceptedAt:null,applicantAcceptedAt:null}}).owner,'待确认约定');
 assert.equal(handoverStatus({status:'completed'}).stage,'拟定约定');
 assert.equal(handoverStatus({handover:{},ownerConfirmed:false,applicantConfirmed:false}).stage,'确认交接');
});

test('followup and finalization sections appear only at their recorded stages for both parties',()=>{
 const {adoptionView}=require('../miniprogram/market/adoption-view');
 const base={kind:'adoption',isParticipant:true,isOwner:false,status:'followup',handoverAt:1000,followupSchedule:[3,7,15,30].map(day=>({day,due:true,photoComplete:true}))};
 for(const isOwner of [true,false]){
  const ready=adoptionView({...base,isOwner});assert.equal(ready.showFollowup,true);assert.equal(ready.showFinalize,true);
  for(const status of ['open','invited','matched','closed']){const view=adoptionView({...base,isOwner,status});assert.equal(view.showFollowup,false);assert.equal(view.showFinalize,false);}
  for(const patch of [{handoverAt:null},{isParticipant:false}]){const view=adoptionView({...base,isOwner,...patch});assert.equal(view.showFollowup,false);assert.equal(view.showFinalize,false);}
  for(const day of [3,7,15,30])for(const field of ['due','photoComplete'])assert.equal(adoptionView({...base,isOwner,followupSchedule:base.followupSchedule.map(s=>s.day===day?{...s,[field]:false}:s)}).showFinalize,false);
  assert.equal(adoptionView({...base,isOwner,followupSchedule:base.followupSchedule.slice(0,3)}).showFinalize,false);
  assert.equal(adoptionView({...base,isOwner,disputeOpen:true}).showFinalize,false);
  assert.equal(adoptionView({...base,isOwner,status:'completed',finalizedAt:2000,followupSchedule:[]}).showFinalize,true);
 }
});

test('saved followup records and photos stay under their matching day without duplication',()=>{
 const {adoptionView}=require('../miniprogram/market/adoption-view');
 const item={kind:'adoption',status:'followup',isParticipant:true,handoverAt:1,followupSchedule:[3,7,15,30].map(day=>({day,dueAt:day})),followups:[
  {requestId:'three-a',day:3,note:'第3天首次反馈',photos:['photo-a'],wellbeing:'well',createdAt:3},
  {requestId:'seven',day:7,note:'第7天反馈',photos:['photo-b'],wellbeing:'adjusting',createdAt:7},
  {requestId:'daily',day:0,note:'主动近况',photos:['photo-c'],wellbeing:'well',createdAt:8},
  {requestId:'three-b',day:3,note:'第3天补充反馈',photos:['photo-d'],wellbeing:'help',createdAt:9}
 ]};
 const original=structuredClone(item),view=adoptionView(item);
 assert.deepEqual(view.followupSchedule[0].entries.map(e=>e.requestId),['three-a','three-b']);
 assert.deepEqual(view.followupSchedule[1].entries.map(e=>e.requestId),['seven']);
 assert.deepEqual(view.followupSchedule[2].entries,[]);assert.deepEqual(view.followupSchedule[3].entries,[]);
 assert.deepEqual(view.dailyFollowups.map(e=>e.requestId),['daily']);
 assert.deepEqual(view.followupSchedule[0].entries[1].photos,['photo-d']);
 assert.equal(view.followupSchedule.flatMap(s=>s.entries).length+view.dailyFollowups.length,view.followups.length);
 assert.deepEqual(item,original);
});

test('completed visits remain pending until the sender explicitly finalizes',()=>{
 const {adoptionView}=require('../miniprogram/market/adoption-view');
 const base={kind:'adoption',isParticipant:true,status:'followup',handoverAt:1000,statusText:'已交接 · 回访中',followupSchedule:[3,7,15,30].map(day=>({day,due:true,photoComplete:true}))};
 for(const isOwner of [false,true]){
  const ready=adoptionView({...base,isOwner,canFinalize:isOwner});
  assert.equal(ready.status,'followup');assert.equal(ready.statusText,'待送养人确认结案');assert.equal(ready.isFinalized,false);
  const done=adoptionView({...base,isOwner,status:'completed',finalizedAt:2000});
  assert.equal(done.isFinalized,true);assert.equal(done.statusText,'领养流程已完成');
 }
 assert.equal(adoptionView({...base,finalizedAt:2000}).isFinalized,false);
});
