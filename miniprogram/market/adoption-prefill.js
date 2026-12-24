'use strict';
const pets=require('../data/pets');
const guide=require('./adoption-form');
const petTypes=require('../services/market-pet-types');
const applicationKeys=['housing','experience','carePlan','medicalPlan'];
function blanks(current,source,keys){
 const result={...current};
 for(const key of keys)if((result[key]===undefined||result[key]===null||typeof result[key]==='string'&&!result[key].trim())&&typeof source[key]==='string'&&source[key].trim())result[key]=source[key];
 return result;
}
function applicationValues(current,source={}){return blanks(current,source,applicationKeys);}
function petValues(pet,current,now=Date.now()){
 return {form:blanks(current.form||{},{age:pets.ageLabel(pet,now)},['age']),adoptionDetails:blanks(current.adoptionDetails||{},pet,['breed']),
  petType:!current.petTypeChosen&&petTypes.ids.includes(pet.type)?pet.type:current.petType};
}
function workflowValues(kind,current,item){
 let record;
 if(kind==='agreement')record=item.agreement;
 if(kind==='handover')record=item.handover;
 if(kind==='followup')record=(item.followups||[]).filter(row=>row.day===current.day).slice(-1)[0];
 if(!record)return {...current};
 const saved=guide.fromRecord(kind,record.note||'',record.occurredAt);
 if(kind==='followup')saved.wellbeing=record.wellbeing;
 const keys=guide.fields(kind,saved).map(field=>field.key);
 return blanks(current,saved,keys);
}
function choose(items,label){
 if(!items.length)return Promise.resolve(null);
 if(items.length===1)return Promise.resolve(items[0]);
 return new Promise((resolve,reject)=>wx.showActionSheet({itemList:items.slice(0,6).map(label),success:result=>resolve(items[result.tapIndex]||null),fail:error=>/cancel/i.test(error.errMsg||'')?resolve(null):reject(new Error('暂时无法选择资料，请重试'))}));
}
module.exports={applicationValues,petValues,workflowValues,choose};
