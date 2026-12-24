'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const prefill=require('../miniprogram/market/adoption-prefill');
test('prefill fills only blank fields and never copies agreement consent or photos',()=>{
 const entered={housing:'已填写的住房条件',experience:''};
 const old={housing:'旧住房条件',experience:'曾照顾猫咪两年',carePlan:'早晚照顾',medicalPlan:'附近宠物医院',adultConfirmed:true,portraitPhoto:'private://photo',household:'旧字段'};
 const values=prefill.applicationValues(entered,old);
 assert.equal(values.housing,entered.housing);assert.equal(values.experience,old.experience);
 assert.equal(values.adultConfirmed,undefined);assert.equal(values.portraitPhoto,undefined);assert.equal(values.household,undefined);
 assert.deepEqual(entered,{housing:'已填写的住房条件',experience:''});
});
test('pet prefill copies known species breed and age without inferring health, address or ownership',()=>{
 const result=prefill.petValues({name:'自有宠物',type:'dog',breed:'柯基',ageMonths:12,neuter:'yes',photo:'private://pet'}, {form:{reason:'用户原因'},adoptionDetails:{breed:''},petType:'cat'},0);
 assert.equal(result.petType,'dog');assert.equal(result.adoptionDetails.breed,'柯基');assert.match(result.form.age,/1.*岁/);
 for(const field of ['health','city','district','requirements','title'])assert.equal(result.form[field],undefined);
 assert.equal(result.adoptionDetails.neutering,undefined);assert.equal(result.photos,undefined);assert.equal(result.accepted,undefined);
 assert.equal(prefill.petValues({type:'dog',breed:'旧品种',ageMonths:null},{form:{age:'用户填写'},adoptionDetails:{breed:'用户品种'},petType:'cat',petTypeChosen:true}).petType,'cat');
});
test('workflow prefill uses only the selected day and leaves fresh observations empty',()=>{
 const item={followups:[{day:3,note:'整体情况：适应良好\n吃喝情况：吃喝正常\n精神状态：精神活跃',wellbeing:'well'}]};
 const untouched={day:7,food:'',energy:'',wellbeing:''};
 assert.deepEqual(prefill.workflowValues('followup',untouched,item),untouched);
 const same=prefill.workflowValues('followup',{day:3,food:'用户新观察',energy:''},item);
 assert.equal(same.food,'用户新观察');assert.equal(same.energy,'精神活跃');assert.equal(same.wellbeing,'well');
 assert.equal(same.photos,undefined);assert.equal(same.accepted,undefined);
});
