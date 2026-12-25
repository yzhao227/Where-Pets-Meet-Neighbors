'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const flow=require('../preview/care-session');
test('legacy repair is absent from public flow choices but remains available for incomplete old tasks',()=>{
 assert.ok(flow.flowStages.every(s=>s.id!=='legacy'&&!s.stepIds.includes('legacy')));
 assert.ok(flow.flowStages.every(s=>s.title!=='重新发布旧任务'));
 const old=flow.nextStep({status:'matched'});
 assert.equal(old.id,'legacy');assert.match(old.hint,/缺少服务项目或次数/);
 assert.equal(old.stageId,'rejected');
 assert.ok(flow.flowStages.some(s=>s.id===old.stageId));
});
test('eight completion and exception actions become five display stages',()=>{
 const ids=['owner-complete','carer-complete','done','incident-exit','incident-review','interrupted','rejected','closed'];
 const stages=flow.flowStages.filter(s=>s.stepIds.some(id=>ids.includes(id)));
 assert.deepEqual(stages.map(s=>s.title),['确认完成','服务完成','异常处理','修改任务','任务关闭']);
 assert.deepEqual(stages.find(s=>s.id==='complete').stepIds,['owner-complete','carer-complete']);
 assert.deepEqual(stages.find(s=>s.id==='incident').stepIds,['incident-exit','incident-review','interrupted']);
});
test('one confirmation stage offers each participant their own pending action',()=>{
 const row={status:'matched',serviceVisits:1,serviceTasks:['feed'],careVisits:[{finishedAt:1,result:{outcome:'done'}}]};
 assert.equal(flow.stepForViewer(row,null,'owner').id,'owner-complete');
 assert.equal(flow.stepForViewer(row,null,'carer').id,'carer-complete');
 assert.equal(flow.stepForViewer({...row,ownerConfirmed:true},null,'owner').role,'carer');
 assert.equal(flow.stepForViewer({...row,applicantConfirmed:true},null,'carer').role,'owner');
 assert.equal(flow.stepForViewer({...row,status:'completed'},null,'carer').stageId,'done');
 assert.equal(row.ownerConfirmed,undefined);
});
test('merged exception stages still route to departure, review and negotiation separately',()=>{
 const row={status:'matched',serviceVisits:1,serviceTasks:['feed'],activeCases:['issue'],careVisits:[{}]};
 assert.equal(flow.nextStep(row).id,'incident-exit');assert.equal(flow.nextStep(row).stageId,'incident');
 row.careVisits=[{finishedAt:1,result:{outcome:'interrupted'}}];
 assert.equal(flow.nextStep(row).id,'incident-review');assert.equal(flow.nextStep(row).role,'reviewer');
 row.activeCases=[];
 assert.equal(flow.nextStep(row).id,'interrupted');assert.equal(flow.nextStep(row).stageId,'incident');
 assert.equal(flow.nextStep({status:'rejected'}).action,'更正后重新发布');
});
