'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const form=require('../miniprogram/market/adoption-form');
test('guided records require explicit fields and generate concise notes without inferred facts',()=>{
 assert.throws(()=>form.build('agreement',form.create('agreement')),/交接时间/);
 const a={...form.create('agreement'),schedule:'12月25日15:00',place:'公园南门',supplies:'航空箱',note:'提前一天确认'};
 assert.equal(form.build('agreement',a),'交接时间：12月25日15:00\n交接地点：公园南门\n随附用品：航空箱\n补充说明：提前一天确认');
 assert.deepEqual(form.fromRecord('agreement',form.build('agreement',a)),a);
 const h={...form.create('handover'),date:'2026-12-23',time:'15:00',check:'same'};
 assert.match(form.build('handover',h),/现场核对：与已披露情况一致/);
 h.check='changed';assert.throws(()=>form.build('handover',h),/差异说明/);
 h.differences='食欲偏低，双方已沟通';assert.match(form.build('handover',h),/食欲偏低/);
 h.date='2026-02-30';assert.throws(()=>form.build('handover',h),/日期/);
 const f=form.create('followup',{day:7});assert.equal(f.wellbeing,'');assert.throws(()=>form.build('followup',f),/整体情况/);
 Object.assign(f,{wellbeing:'well',food:'正常',energy:'活跃'});assert.match(form.build('followup',f),/吃喝情况：正常/);
 const c={...form.create('cancel'),reason:'other'};assert.throws(()=>form.build('cancel',c),/补充说明/);
 c.note='双方沟通后调整安排';assert.match(form.build('cancel',c),/取消原因：其他原因/);
});
test('old free-text drafts and saved notes survive migration and editing',()=>{
 const old={note:'我之前填写的原始约定。\n第二行也保留。',date:'2026-12-23',time:'15:00',day:3,wellbeing:'help'};
 const migrated=form.hydrate('agreement',old);
 assert.equal(form.build('agreement',migrated),old.note);
 assert.equal(form.fields('agreement',migrated).find(f=>f.key==='note').maxlength,1000);
 assert.equal(form.fromRecord('agreement',old.note).note,old.note);
 assert.throws(()=>form.build('agreement',{...migrated,schedule:'待商定'}),/交接地点/);
 assert.throws(()=>form.build('agreement',{...form.create('agreement'),schedule:'待商定',place:'公园',note:'x'.repeat(801)}),/补充说明/);
});
test('handover omits supplies and preserves existing draft text as an optional note',()=>{
 const h={...form.create('handover'),date:'2026-12-23',time:'15:00',check:'same'};
 assert.equal(form.fields('handover',h).some(f=>f.key==='supplies'),false);
 assert.doesNotMatch(form.build('handover',h),/已交接用品/);
 const original={...h,supplies:'航空箱',note:'已核对健康情况'};
 const migrated=form.hydrate('handover',original);
 assert.equal(migrated.note,'已核对健康情况\n已交接用品：航空箱');
 assert.equal(migrated.supplies,undefined);assert.deepEqual(form.hydrate('handover',migrated),migrated);
 assert.equal(original.supplies,'航空箱');assert.ok(form.fields('agreement',form.create('agreement')).some(f=>f.key==='supplies'));
});

test('followup suggestions allow explicit selection and preserve custom descriptions',()=>{
 const original={...form.create('followup',{day:3}),wellbeing:'well',food:'少量多餐，饮水正常',energy:'下午较活跃'};
 const before=form.build('followup',original);
 for(const key of ['food','energy']){
  const field=form.fields('followup',original).find(f=>f.key===key);
  assert.equal(field.type,'text');assert.ok(field.suggestions.length>=3);assert.ok(field.suggestions.every(o=>!o.selected));
  const selected={...original,[key]:field.suggestions[0].id};
  assert.equal(form.fields('followup',selected).find(f=>f.key===key).suggestions[0].selected,true);
  assert.ok(form.build('followup',selected).includes(field.label+'：'+field.suggestions[0].label));
 }
 assert.equal(form.build('followup',form.hydrate('followup',original)),before);
 assert.equal(form.fields('followup',original).some(f=>f.key==='adaptation'),false);
});


test('four overall states replace the separate adaptation field and retain old draft text',()=>{
 const value={...form.create('followup',{day:7}),wellbeing:'adjusting',food:'吃喝正常',energy:'状态平稳'};
 assert.deepEqual(form.fields('followup',value).find(f=>f.key==='wellbeing').options.map(o=>o.label),['适应良好','仍在适应','需要帮助','无法继续饲养']);
 assert.match(form.build('followup',value),/整体情况：仍在适应/);
 const old={...value,adaptation:'初到新家有点紧张',note:'愿意靠近家人'};
 const restored=form.hydrate('followup',old);
 assert.equal(restored.note,'愿意靠近家人\n适应情况：初到新家有点紧张');assert.equal(restored.adaptation,undefined);
 assert.deepEqual(form.hydrate('followup',restored),restored);assert.equal(old.adaptation,'初到新家有点紧张');
});
