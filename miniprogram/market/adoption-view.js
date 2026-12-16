'use strict';
const documents=require('./adoption-documents');
const conditionFields=[{key:'household',label:'同住人意见'},{key:'housing',label:'住房养宠条件'},{key:'experience',label:'养宠经验与现有宠物'},{key:'carePlan',label:'日常照护与外出安排'},{key:'medicalPlan',label:'就医准备'}];
const evidenceOptions=[{id:'unknown',label:'未知 / 无法确认'},{id:'self_reported',label:'无正式证明'},{id:'document_available',label:'有正式证明'}];
function dateText(value){if(!value)return '';const d=new Date(value+8*3600000);return d.toISOString().slice(0,16).replace('T',' ')+'（北京时间）';}
function agreementText(a){if(!a)return '';const d=a.pet.details||{};return a.terms+'\n\n宠物：'+a.pet.title+'\n年龄：'+a.pet.age+'\n健康披露：'+a.pet.health+'\n来源说明：'+(d.sourceEvidence||'待补充')+'\n性格及行为：'+(d.behavior||'未知')+'\n'+['vaccination','deworming','neutering'].map((key,i)=>['疫苗','驱虫','绝育'][i]+'：'+(evidenceOptions.find(o=>o.id===d[key])||evidenceOptions[0]).label).join('\n')+'\n领养要求：'+a.pet.requirements+'\n'+conditionFields.map(f=>f.label+'：'+(a.conditions&&a.conditions[f.key]||'未填写')).join('\n')+'\n补充约定：'+a.note;}
function adoptionView(item){
 if(item.kind!=='adoption')return item;
 return {...item,declarationReceiptText:documents.receiptText(item.declarationReceipt),applicationReceiptText:documents.receiptText(item.myApplication&&item.myApplication.consentReceipt),statusText:item.status==='matched'?'已匹配 · 待交接':item.status==='completed'&&item.finalizedAt?'领养流程已完成':item.status==='followup'&&item.canFinalize?'待送养人确认':item.statusText,
  agreementText:agreementText(item.agreement),agreementHistory:(item.agreementHistory||[]).map(a=>({...a,readableText:agreementText(a)})),
  finalizeText:dateText(item.finalizeAvailableAt),handoverText:dateText(item.handoverAt||item.handover&&item.handover.occurredAt),finalizedText:dateText(item.finalizedAt),
  sourceText:{owner:'原主人送养',authorized:'获授权送养',rescue:'救助送养'}[item.adoptionDetails&&item.adoptionDetails.sourceKind]||'待补充',
  healthEvidence:['vaccination','deworming','neutering'].map((key,i)=>({key,label:['疫苗','驱虫','绝育'][i],photos:(item.medicalPhotos||{})[key]||[],value:(evidenceOptions.find(o=>o.id===(item.adoptionDetails||{})[key])||evidenceOptions[0]).label})),
  followupSchedule:(item.followupSchedule||[]).map(slot=>({...slot,dateText:dateText(slot.dueAt),statusText:slot.photoComplete?'已提交照片':slot.due?(slot.submittedAt?'待补照片':'待上传照片'):'未到日期'})),
  followups:(item.followups||[]).map(entry=>({...entry,dateText:dateText(entry.createdAt),stateText:{well:'适应良好',help:'需要帮助',rehoming:'无法继续饲养'}[entry.wellbeing]})),
  applications:(item.applications||[]).map(a=>({...a,consentReceiptText:documents.receiptText(a.consentReceipt),conditionRows:conditionFields.map(f=>({label:f.label,value:a.conditions&&a.conditions[f.key]||'未填写'}))}))};
}
module.exports={adoptionView,conditionFields,evidenceOptions,dateText,agreementText};
