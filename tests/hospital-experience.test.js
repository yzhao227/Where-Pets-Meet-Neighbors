'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createSession,nextStep}=require('../preview/hospital-session');
const seed=require('../miniprogram/data/seed'),{createDemoService}=require('../miniprogram/services/demo');
function memory(){const bag=new Map();return {getItem:k=>bag.get(k)||null,setItem:(k,v)=>bag.set(k,v)};}
async function fixture(storage=memory()){
 const options={storage,seed,now:()=>Date.parse('2026-12-25T04:00:00Z')},s=createSession(options);await s.initialize(createDemoService);
 const api=createDemoService(s.platform,{now:s.now});return {s,options,storage,api,call(role,action,p={}){s.switchRole(role);return api.call(action,p);},step:()=>nextStep(s.listing(),s.issue()).id};
}
async function publish(f,requestId='hospital-publish'){
 f.s.switchRole('recommender');return (await f.api.call('createMarketListing',{kind:'hospital',...f.s.form(),photoTickets:[f.s.samplePhoto()],requestId})).item.id;
}
test('hospital trial walks actual recommendation, private review, public search and feedback resolution',async()=>{
 const f=await fixture();assert.equal(f.step(),'publish');const id=await publish(f);assert.equal(f.step(),'review');
 assert.equal((await f.call('visitor','listMarket',{kind:'hospital'})).items.length,0);
 await assert.rejects(f.call('visitor','getMarketListing',{id}),{code:'NOT_FOUND'});
 await assert.rejects(f.call('recommender','reviewMarketListing',{id,decision:'approved',confirmed:true}),{code:'FORBIDDEN'});
 await f.call('reviewer','reviewMarketListing',{id,decision:'approved',confirmed:true});assert.equal(f.step(),'browse');
 assert.equal((await f.call('visitor','listMarket',{kind:'hospital',query:'示例',city:'上海'})).items.length,1);
 assert.equal((await f.call('visitor','listMarket',{kind:'hospital',query:'不匹配关键词'})).items.length,0);
 const p={id,note:'测试：门店营业时间与展示的信息不一致',requestId:'hospital-feedback'};
 const feedback=(await f.call('visitor','submitMarketFeedback',p)).feedback;
 assert.equal((await f.call('visitor','submitMarketFeedback',p)).feedback.id,feedback.id);assert.equal(f.step(),'feedback-review');
 await assert.rejects(f.call('visitor','claimMarketFeedback',{id:feedback.id}),{code:'FORBIDDEN'});
 await f.call('reviewer','claimMarketFeedback',{id:feedback.id});
 await f.call('reviewer','reviewMarketFeedback',{id:feedback.id,note:'已核实，示例信息无误，保留展示'});assert.equal(f.step(),'result');
 const mine=await f.call('visitor','listMyMarket',{role:'feedback'});assert.equal(mine.items[0].resolution,'已核实，示例信息无误，保留展示');
 assert.equal((await f.call('visitor','listMarket',{kind:'hospital'})).items.length,1);
});
test('reject, recommend again and hide paths preserve actual visibility',async()=>{
 const f=await fixture(),first=await publish(f);await f.call('reviewer','reviewMarketListing',{id:first,decision:'rejected',note:'请补充准确公开地址'});assert.equal(f.step(),'rejected');
 const id=await publish(f,'hospital-retry');assert.notEqual(id,first);assert.equal(f.s.listing().id,id);
 await f.call('reviewer','reviewMarketListing',{id,decision:'approved',confirmed:true});
 const issue=(await f.call('visitor','submitMarketFeedback',{id,note:'测试门店已停业，请核实并移除',requestId:'hide-feedback'})).feedback;
 await f.call('reviewer','claimMarketFeedback',{id:issue.id});await f.call('reviewer','reviewMarketFeedback',{id:issue.id,note:'核实停业，下架信息',hide:true});
 assert.equal(f.step(),'result');assert.equal((await f.call('visitor','listMarket',{kind:'hospital'})).items.length,0);
 await assert.rejects(f.call('visitor','getMarketListing',{id}),{code:'NOT_FOUND'});
 assert.equal((await f.call('visitor','listMyMarket',{role:'feedback'})).items[0].status,'resolved');
});
test('trial uploads survive reload, are scoped to their owner, and do not touch other sessions',async()=>{
 const storage=memory();storage.setItem('youchong.care-experience.v1','care');storage.setItem('youchong.adoption-experience.v1','adoption');storage.setItem('youban-preview:youban.demo.v1','ordinary');
 const f=await fixture(storage),ticket=f.s.samplePhoto(),{createApi}=require('../miniprogram/services/api');
 let api=createApi(f.s.platform,{mode:'demo'},{now:f.s.now});assert.deepEqual((await api.resumeUploads()).completed.map(p=>p.ticketId),[ticket]);
 f.s.switchRole('visitor');assert.equal((await api.resumeUploads()).completed.length,0);
 await assert.rejects(f.api.call('createMarketListing',{kind:'hospital',...f.s.form(),photoTickets:[ticket],requestId:'foreign-photo'}));
 f.s.addFeedback('browse','希望可以筛选医院和宠物店');const reload=await fixture(storage);assert.equal(reload.s.role(),'visitor');assert.equal(reload.s.feedback().length,1);
 reload.s.switchRole('recommender');api=createApi(reload.s.platform,{mode:'demo'},{now:reload.s.now});assert.deepEqual((await api.resumeUploads()).completed.map(p=>p.ticketId),[ticket]);
 for(const [k,v] of [['youchong.care-experience.v1','care'],['youchong.adoption-experience.v1','adoption'],['youban-preview:youban.demo.v1','ordinary']])assert.equal(storage.getItem(k),v);
 storage.setItem=()=>{throw Error('quota');};assert.throws(()=>reload.s.switchRole('reviewer'),/quota/);assert.equal(reload.s.role(),'recommender');
});
test('feedback validation, reset and export preserve intentional review boundaries',async()=>{
 const f=await fixture();assert.throws(()=>f.s.addFeedback('unknown','测试意见'));assert.throws(()=>f.s.addFeedback('publish',' '));assert.throws(()=>f.s.switchRole('admin'));
 f.s.addFeedback('publish','推荐可以少填一些字段');assert.equal(JSON.parse(f.s.exportReport()).feedback.length,1);
 const id=await publish(f);await f.call('reviewer','closeMarketListing',{id,note:'测试关闭推荐'});assert.equal(f.step(),'closed');
 f.s.reset();await f.s.initialize(createDemoService);assert.equal(f.step(),'publish');assert.equal(f.s.feedback().length,0);assert.equal(f.s.role(),'recommender');
});


test('appeals are routed to a different reviewer through the same review page',async()=>{
 const f=await fixture(),id=await publish(f);await f.call('reviewer','reviewMarketListing',{id,decision:'approved',confirmed:true});
 const issue=(await f.call('visitor','submitMarketFeedback',{id,note:'测试营业时间错误的反馈',requestId:'appeal-feedback'})).feedback;
 await f.call('reviewer','claimMarketFeedback',{id:issue.id});await f.call('reviewer','reviewMarketFeedback',{id:issue.id,note:'第一次核实结果'});
 await f.call('visitor','appealMarketFeedback',{id:issue.id,note:'对第一次结果有异议，请再次核实'});assert.equal(f.step(),'feedback-review');
 const data=f.s.platform.getStorageSync('youban.demo.v1');data.currentUserId=f.s.userId('reviewer');f.s.platform.setStorageSync('youban.demo.v1',data);
 await assert.rejects(f.api.call('claimMarketFeedback',{id:issue.id}),{code:'FORBIDDEN'});
 await f.call('reviewer','claimMarketFeedback',{id:issue.id});assert.equal(f.s.role(),'reviewer');
 await f.call('reviewer','reviewMarketFeedback',{id:issue.id,note:'复核后下架不准确的信息',hide:true});
 assert.notEqual(f.s.issue().reviewerId,f.s.issue().previousReviewerId);assert.equal(f.step(),'result');
 await assert.rejects(f.call('visitor','appealMarketFeedback',{id:issue.id,note:'再申诉一次不应被允许'}),{code:'CONFLICT'});
});

test('recommendation has only two stages and feedback never becomes a publishing stage',()=>{
 const {recommendationState,flowStages}=require('../preview/hospital-session');
 assert.deepEqual(flowStages.map(s=>s.title),['推荐','审核']);
 assert.equal(recommendationState(null).stageId,'publish');
 assert.equal(recommendationState({status:'pending'}).stageId,'review');
 assert.equal(recommendationState({status:'rejected'}).stageId,'publish');
 assert.equal(recommendationState({status:'open'}).title,'已上线');
 assert.equal(recommendationState({status:'open'}).stageId,'');
 assert.equal(recommendationState({status:'closed',hidden:true}).title,'已下架');
});
