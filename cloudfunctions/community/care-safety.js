'use strict';
// Single-record safety state; copied to the cloud package by sync-market.js.
const payment=require('./care-payment');
const ACTIONS=['prepareCarePlan','confirmCarePlan','startCareVisit','finishCareVisit','reportCareIncident'];
const tasks=[['feed','按约定喂食'],['water','更换饮水'],['clean','清理猫砂 / 排泄物'],['washBowls','清洗食盆 / 水碗'],['changeLitter','更换猫砂'],['changePad','更换尿垫'],['cleanHabitat','清洁笼舍 / 垫料'],['tidyPetArea','清洁宠物活动区'],['play','陪伴互动 / 陪玩'],['brush','梳理毛发'],['observe','观察精神 / 饮食排泄'],['photo','拍照反馈'],['walk','牵引遛狗'],['wipePaws','遛后擦脚']];
const exits=[['petSafe','已核对宠物数量、所在位置与状态'],['doorSafe','已检查门窗、围栏与约定设备'],['accessSafe','已按约定处理钥匙 / 临时门锁权限']];
const categories=[['pet','宠物不适 / 受伤 / 走失'],['access','入户 / 钥匙 / 门锁问题'],['property','财物或隐私问题'],['person','人身安全或骚扰'],['other','其他服务异常']];
const allowedTasks=service=>tasks.map(([id])=>id).filter(id=>service==='walk'?!['feed','changeLitter','cleanHabitat'].includes(id):!['walk','wipePaws'].includes(id));
const hasIssues=r=>(r.activeCases||[]).length>0;
function serviceFields(p,need){
 need(Number.isInteger(p.serviceVisits)&&p.serviceVisits>=1&&p.serviceVisits<=10,'INVALID_INPUT','请选择服务次数（1–10次）');
 need(Array.isArray(p.serviceTasks)&&p.serviceTasks.length>0&&p.serviceTasks.every(id=>allowedTasks(p.serviceType).includes(id))&&p.serviceTasks.includes(p.serviceType==='walk'?'walk':'feed'),'INVALID_INPUT','请选择与任务类型一致的每次服务项目');
 return {serviceVisits:p.serviceVisits,serviceTasks:tasks.map(([id])=>id).filter(id=>p.serviceTasks.includes(id))};
}
function executionPlan(row){
 if(Number.isInteger(row.serviceVisits)&&row.serviceVisits>=1&&row.serviceVisits<=10&&Array.isArray(row.serviceTasks)&&row.serviceTasks.length&&row.serviceTasks.every(id=>allowedTasks(row.serviceType).includes(id))&&row.serviceTasks.includes(row.serviceType==='walk'?'walk':'feed'))return {version:1,visits:row.serviceVisits,tasks:row.serviceTasks.slice(),source:'publication'};
 const old=row.carePlan;
 // Preserve actual legacy choices and records; never invent counts or signed receipts.
 if(old&&Number.isInteger(old.visits)&&old.visits>=1&&old.visits<=10&&Array.isArray(old.tasks)&&old.tasks.length&&old.tasks.every(id=>allowedTasks(row.serviceType).includes(id)))return {version:old.version,visits:old.visits,tasks:old.tasks.slice(),source:'legacy'};
 return null;
}
function project(row,result,ctx,detail){
 if(row.kind!=='care'||!detail)return;
 const allowed=row.ownerId===ctx.userId||row.selectedId===ctx.userId||ctx.marketCaseListingId===row.id;
 if(!allowed)return;
 Object.assign(result,{careService:executionPlan(row),carePlan:row.carePlan||null,carePlanHistory:row.carePlanHistory||[],careVisits:row.careVisits||[],careIncidents:row.careIncidents||[],careBlocked:hasIssues(row),careRevision:row.careRevision||0});
}
function* execute(action,p,row,ctx,h){
 const {need,text,now,request,get,put,key}=h;
 const own=row.ownerId===ctx.userId,selected=row.selectedId===ctx.userId;
 need(row.kind==='care'&&(own||selected),'FORBIDDEN','仅本次照护双方可操作');
 need(!['prepareCarePlan','confirmCarePlan'].includes(action),'CARE_FLOW_UPDATED','已取消交接清单环节，请直接按发布的项目和次数记录服务');
 const plan=executionPlan(row),visits=row.careVisits||[];
 if(action==='reportCareIncident'){
  need(['matched','completed'].includes(row.status),'CONFLICT','仅已匹配的照护任务可记录异常');
  need(categories.some(([id])=>id===p.category),'INVALID_INPUT','请选择异常类型');const note=text(p.note||'','异常补充说明',0,500),req=request(p.requestId),id=key([row.id,ctx.userId,ctx.lifecycleId,req]);
  const old=yield*get('market_feedback',id);if(old){need(old.category===p.category&&old.detail===note,'IDEMPOTENCY_CONFLICT','同一次异常内容已变化');return {feedback:old};}
  need((row.careIncidents||[]).length<30,'CONFLICT','请在已有异常反馈中跟进');
  const feedback={id,listingId:row.id,title:row.title,userId:ctx.userId,lifecycleId:ctx.lifecycleId,requestId:req,category:p.category,detail:note,note:categories.find(([id])=>id===p.category)[1]+(note?'：'+note:''),careIncident:true,status:'pending',createdAt:now()};
  row.careIncidents=(row.careIncidents||[]).concat({id,category:p.category,note:feedback.note,status:'pending',createdAt:now()});row.activeCases=[...new Set((row.activeCases||[]).concat(id))];row.disputeOpen=true;row.ownerConfirmed=false;row.applicantConfirmed=false;row.careRevision=(row.careRevision||0)+1;
  yield*put('market_feedback',id,feedback);return {feedback};
 }
 need(row.status==='matched'||action==='confirmMarketCompletion'&&row.status==='completed','CONFLICT','当前任务不能进行此操作');
 need(plan,'CARE_SERVICE_REQUIRED','这条旧任务缺少服务次数和项目，请重新发布');
 need(p.version===plan.version,'CARE_CHANGED','服务内容已变化，请刷新任务');
 if(action==='confirmMarketCompletion'){
  need(payment.paid(row),'CARE_PAYMENT_REQUIRED','主人尚未付款，不能确认完成');
  need(!payment.blocked(row),'CARE_INCIDENT_OPEN','取消或异常尚未处理，暂不能确认完成');
  need(!hasIssues(row)&&!row.hidden,'CARE_INCIDENT_OPEN','异常尚未处理或任务已暂停，暂不能确认完成');
  need(p.revision===(row.careRevision||0),'CARE_CHANGED','服务记录或异常有更新，请查看后重新确认');
  need(visits.length===plan.visits&&visits.every(v=>v.finishedAt&&v.result.outcome==='done'),'CONFLICT','请先完成全部约定次数；中断服务需通过异常处理结束');
  need(p.accepted===true,'INVALID_INPUT','请确认全部约定服务已完成');
  row[own?'ownerConfirmed':'applicantConfirmed']=true;if(row.ownerConfirmed&&row.applicantConfirmed)row.status='completed';payment.confirmed(row,now());return {};
 }
 need(selected,'FORBIDDEN','仅选定的照护人可以填写服务记录');
 need(Number.isInteger(p.visit)&&p.visit>=1&&p.visit<=plan.visits,'INVALID_INPUT','服务次数无效');
 const req=request(p.requestId),visit=visits.find(v=>v.number===p.visit);
 if(action==='startCareVisit'){
  need(payment.paid(row),'CARE_PAYMENT_REQUIRED','请等待主人支付任务全款');
  need(!payment.blocked(row),'CARE_INCIDENT_OPEN','取消或异常尚未处理，暂不能开始服务');
  need(p.accepted===true,'INVALID_INPUT','请核对宠物和入户安排后确认到达');
  if(visit){need(visit.startRequest===req,'CARE_CHANGED','这次服务已开始，请查看最新记录');return {};}
  need(!hasIssues(row)&&!row.hidden,'CARE_INCIDENT_OPEN','有未处理异常或任务已暂停，不能开始新的服务');
  need(now()>=new Date(row.serviceDate+'T00:00:00+08:00').getTime()&&now()<new Date(row.serviceDate+'T00:00:00+08:00').getTime()+86400000,'CONFLICT','请在约定服务日期记录到达');
  need(p.visit===visits.length+1&&visits.every(v=>v.finishedAt),'CONFLICT','请先完成上一轮服务');
  row.careVisits=visits.concat({number:p.visit,startedAt:now(),startRequest:req});row.careRevision=(row.careRevision||0)+1;return {};
 }
 if(action==='finishCareVisit'){
  need(visit,'CONFLICT','请先记录本次到达');
  need(p.outcome===undefined||['done','interrupted'].includes(p.outcome),'INVALID_INPUT','服务结果无效');
  const interrupted=p.outcome==='interrupted';
  need(!interrupted||hasIssues(row),'INVALID_INPUT','请先记录异常，再保存中断离开记录');
  need(Array.isArray(p.tasks)&&p.tasks.every(id=>plan.tasks.includes(id)),'INVALID_INPUT','照护项目无效');
  need(interrupted||p.tasks.length===plan.tasks.length&&new Set(p.tasks).size===plan.tasks.length&&plan.tasks.every(id=>p.tasks.includes(id))&&exits.every(([id])=>p.exit&&p.exit[id]===true),'INVALID_INPUT','请完成约定项目和离开检查；无法完成时请记录异常');
  const result={outcome:interrupted?'interrupted':'done',tasks:plan.tasks.filter(id=>p.tasks.includes(id)),exit:Object.fromEntries(exits.map(([id])=>[id,!!(p.exit&&p.exit[id])])),note:text(p.note||'','服务补充说明',0,500)};
  const ids=p.photoTickets===undefined?[]:p.photoTickets;
  need(Array.isArray(ids)&&ids.length<=3&&new Set(ids).size===ids.length&&ids.every(id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(id)),'INVALID_INPUT','最多添加3张不同的宠物照片');
  if(visit.finishedAt){
   if(ids.length)Object.assign(result,{photoTickets:ids,photos:visit.result.photos||[]});
  }else{
   need(interrupted||!plan.tasks.includes('photo')||ids.length>0,'INVALID_INPUT','本次约定了拍照反馈，请添加宠物照片');
   const uploads=[];
   for(const id of ids){const u=yield*get('uploads',id);need(u&&(u.ownerId||u.userId)===ctx.userId&&u.status==='complete'&&typeof u.fileId==='string'&&u.fileId.trim()&&!u.marketId&&!u.postId&&u.purpose!=='pet'&&u.mediaType!=='video','UPLOAD_UNAVAILABLE','请选择本人已审核且未用于其他记录的宠物照片');uploads.push({id,u});}
   if(ids.length)Object.assign(result,{photoTickets:ids,photos:uploads.map(({u})=>u.fileId)});
   for(const {id,u} of uploads)yield*put('uploads',id,{...u,marketId:row.id,marketPurpose:'care-visit',careVisit:p.visit});
  }
  if(visit.finishedAt){need(visit.finishRequest===req&&JSON.stringify(visit.result)===JSON.stringify(result),'IDEMPOTENCY_CONFLICT','本次服务记录已提交或内容发生变化');return {};}
  Object.assign(visit,{finishedAt:now(),finishRequest:req,result});row.careVisits=visits;row.careRevision=(row.careRevision||0)+1;return {};
 }
 need(false,'CARE_SERVICE_REQUIRED','请通过逐次服务记录照护');
}
module.exports={ACTIONS,allowedTasks,serviceFields,executionPlan,tasks,exits,categories,project,execute};
