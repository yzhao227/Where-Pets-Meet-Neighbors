'use strict';
const documents=require('./adoption-documents');
const petTypes=require('../services/market-pet-types');
const conditionFields=[{key:'housing',label:'住房养宠条件',placeholder:'住所是否允许养宠？窗户、阳台如何防护？'},{key:'experience',label:'养宠经验与现有宠物',placeholder:'养过什么宠物、多久？目前家中还有哪些宠物？'},{key:'carePlan',label:'日常照护与外出安排',placeholder:'平时谁照顾？外出时由谁接替？'},{key:'medicalPlan',label:'就医准备',placeholder:'附近就诊选择，以及医疗费用安排'}];
const evidenceOptions=[{id:'unknown',label:'未知 / 没有'},{id:'self_reported',label:'无正式证明'},{id:'document_available',label:'有正式证明'}];
function dateText(value){if(!value)return '';const d=new Date(value+8*3600000);return d.toISOString().slice(0,16).replace('T',' ')+'（北京时间）';}
function agreementText(a){if(!a)return '';const d=a.pet.details||{};return a.terms+'\n\n宠物：'+a.pet.title+'\n种类：'+(petTypes.labels[a.pet.petType]||'未填写')+'\n品种：'+(d.breed||'未填写')+'\n年龄：'+a.pet.age+'\n健康披露：'+a.pet.health+'\n来源说明：'+(d.sourceEvidence||'待补充')+'\n性格及行为：'+(d.behavior||'未知')+'\n'+['vaccination','deworming','neutering'].map((key,i)=>['疫苗','驱虫','绝育'][i]+'：'+(evidenceOptions.find(o=>o.id===d[key])||evidenceOptions[0]).label).join('\n')+'\n领养要求：'+a.pet.requirements+'\n'+conditionFields.map(f=>f.label+'：'+(a.conditions&&a.conditions[f.key]||'未填写')).join('\n')+'\n补充约定：'+a.note;}
function applicantAssessment(item,application){
 if(!item.isOwner)return {canAssess:false,assessmentHint:''};
 if(application.status!=='pending')return {canAssess:false,assessmentHint:application.status==='invited'?'已向这位申请人发出邀请，正在等待对方回应。':''};
 let assessmentHint='';
 if(item.hidden)assessmentHint='这条送养信息已暂停匹配，暂不能处理申请。';
 else if(item.needsAdoptionUpdate)assessmentHint='请先补充送养资料，审核通过后再处理申请。';
 else if(item.status==='invited')assessmentHint='已向另一位申请人发出邀请，暂不能选择或婉拒其他申请人。取消当前邀请、恢复寻找后可继续评估。';
 else if(item.status==='pending')assessmentHint='送养信息尚未通过发布审核，暂不能处理申请。';
 else if(['matched','followup','completed'].includes(item.status))assessmentHint='当前已有匹配对象，暂不能选择或婉拒其他申请人。';
 else if(item.status!=='open')assessmentHint='这条送养信息当前未开放申请，暂不能选择或婉拒。';
 return {canAssess:!assessmentHint,assessmentHint};
}
function agreementDisplay(agreement){
 if(!agreement)return null;
 const pet=agreement.pet||{},details=pet.details||{},row=(label,value)=>({label,value:value||'待补充'});
 return {
  petTitle:pet.title||'宠物信息待补充',petMeta:[petTypes.labels[pet.petType]||'种类待补充',details.breed||'品种待补充',pet.age||'年龄待补充'].join(' · '),
  primaryRows:[row('健康情况',pet.health),row('领养要求',pet.requirements)],
  extraRows:[row('来源说明',details.sourceEvidence),row('性格与行为',details.behavior),...['vaccination','deworming','neutering'].map((key,i)=>row(['疫苗','驱虫','绝育'][i],(evidenceOptions.find(o=>o.id===details[key])||evidenceOptions[0]).label)),...conditionFields.map(f=>row('领养人 · '+f.label,agreement.conditions&&agreement.conditions[f.key]))],
  terms:String(agreement.terms||'').match(/[^。]+(?:。|$)/g)||[],note:agreement.note||''
 };
}
// Display only recorded progress; agreement acceptance is not handover confirmation.
function handoverStatus(item){
 const ownerDone=!!item.ownerConfirmed,applicantDone=!!item.applicantConfirmed;
 if(item.handover||ownerDone||applicantDone)return {stage:ownerDone&&applicantDone?'交接完成':'确认交接',owner:ownerDone?'已确认交接':'待确认交接',applicant:applicantDone?'已确认交接':'待确认交接',ownerDone,applicantDone};
 const agreement=item.agreement;
 if(!agreement)return {stage:'拟定约定',owner:'待拟定约定',applicant:'等待送养人',ownerDone:false,applicantDone:false};
 if(!agreement.ownerAcceptedAt||!agreement.applicantAcceptedAt)return {stage:'确认约定',owner:agreement.ownerAcceptedAt?'已确认约定':'待确认约定',applicant:agreement.applicantAcceptedAt?'已确认约定':'待确认约定',ownerDone:!!agreement.ownerAcceptedAt,applicantDone:!!agreement.applicantAcceptedAt};
 return {stage:'记录交接',owner:'待填写交接',applicant:'等待送养人',ownerDone:false,applicantDone:false};
}
function adoptionView(item){
 if(item.kind!=='adoption')return item;
 const showFollowup=!!(item.isParticipant&&item.handoverAt&&['followup','completed'].includes(item.status));
 // Use the domain's due/photo flags, including the simulated clock in trial mode.
 const readyToFinalize=item.status==='followup'&&!item.disputeOpen&&[3,7,15,30].every(day=>(item.followupSchedule||[]).some(slot=>slot.day===day&&slot.due&&slot.photoComplete));
 const isFinalized=item.status==='completed'&&!!item.finalizedAt;
 const showFinalize=showFollowup&&(isFinalized||readyToFinalize);
 const followups=(item.followups||[]).map(entry=>({...entry,dateText:dateText(entry.createdAt),stateText:{well:'适应良好',adjusting:'仍在适应',help:'需要帮助',rehoming:'无法继续饲养'}[entry.wellbeing]}));
 return {...item,showFollowup,showFinalize,isFinalized,handoverStatus:handoverStatus(item),declarationReceiptText:documents.receiptText(item.declarationReceipt),applicationReceiptText:documents.receiptText(item.myApplication&&item.myApplication.consentReceipt),statusText:item.status==='matched'?'已匹配 · 待交接':isFinalized?'领养流程已完成':readyToFinalize?'待送养人确认结案':item.statusText,
  agreementText:agreementText(item.agreement),agreementDisplay:agreementDisplay(item.agreement),agreementHistory:(item.agreementHistory||[]).map(a=>({...a,readableText:agreementText(a)})),
  finalizeText:dateText(item.finalizeAvailableAt),handoverText:dateText(item.handoverAt||item.handover&&item.handover.occurredAt),finalizedText:dateText(item.finalizedAt),
  sourceText:{owner:'原主人送养',authorized:'获授权送养',rescue:'救助送养'}[item.adoptionDetails&&item.adoptionDetails.sourceKind]||'待补充',
  healthEvidence:['vaccination','deworming','neutering'].map((key,i)=>({key,label:['疫苗','驱虫','绝育'][i],photos:(item.medicalPhotos||{})[key]||[],value:(evidenceOptions.find(o=>o.id===(item.adoptionDetails||{})[key])||evidenceOptions[0]).label})),
  followupSchedule:(item.followupSchedule||[]).map(slot=>({...slot,entries:followups.filter(entry=>entry.day===slot.day),dateText:dateText(slot.dueAt),statusText:slot.photoComplete?'已提交照片':slot.due?(slot.submittedAt?'待补照片':'待上传照片'):'未到日期'})),
  followups,dailyFollowups:followups.filter(entry=>entry.day===0),
  applicationText:item.myApplication&&item.myApplication.status==='rejected'?'已婉拒':item.applicationText,
  applications:(item.applications||[]).map(a=>({...a,...applicantAssessment(item,a),statusText:a.status==='rejected'?'已婉拒':a.statusText,consentReceiptText:documents.receiptText(a.consentReceipt),conditionRows:conditionFields.map(f=>({label:f.label,value:a.conditions&&a.conditions[f.key]||'未填写'}))}))};
}
module.exports={agreementDisplay,handoverStatus,adoptionView,conditionFields,evidenceOptions,dateText,agreementText};
