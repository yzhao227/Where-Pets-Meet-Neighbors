'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createFeedbackStore,feedbackReport}=require('../preview/adoption-reference');
const images=[{name:'截图',dataUrl:'data:image/png;base64,YQ==',width:1,height:1}];
test('ordinary feedback persists independently and failed writes preserve existing records',()=>{
 const rows=new Map([['business','unchanged']]);let fail=false;
 const storage={getItem:k=>rows.get(k),setItem(k,v){if(fail)throw Error('quota');rows.set(k,v);}};
 const store=createFeedbackStore(storage);
 assert.throws(()=>store.addFeedback('publish',[],'',images),/补充说明/);
 assert.throws(()=>store.addFeedback('publish',[],'说明',[]),/截图/);
 store.addFeedback('publish',['填写太多'],'简化填写',images);
 assert.equal(createFeedbackStore(storage).feedback().length,1);
 assert.deepEqual([...rows.keys()],['business','youchong.adoption-feedback.v1']);
 fail=true;assert.throws(()=>store.addFeedback('publish',[],'另一条意见',images),/未保存/);
 assert.equal(store.feedback().length,1);assert.equal(rows.get('business'),'unchanged');
 const report=feedbackReport(store.feedback(),'领养流程',false);
 assert.match(report,/领养优化意见/);assert.doesNotMatch(report,/模拟体验|体验记录/);
});

test('ordinary feedback accepts a general page context without choosing a workflow stage',()=>{
 const rows=new Map(),storage={getItem:k=>rows.get(k),setItem:(k,v)=>rows.set(k,v)};
 const store=createFeedbackStore(storage);store.addFeedback('general',[],'简化界面',images);
 assert.equal(store.feedback()[0].step,'general');assert.match(feedbackReport(store.feedback(),'领养页面',false),/领养页面/);
 assert.throws(()=>store.addFeedback('invalid',[],'说明',images),/对应环节/);
});
