'use strict';
const terms=require('./care-terms');
// Single-record safety state; copied to the cloud package by sync-market.js.
const ACTIONS=['prepareCarePlan','confirmCarePlan','startCareVisit','finishCareVisit','reportCareIncident'];
const tasks=[['feed','按约定喂食'],['water','更换饮水'],['clean','清理猫砂 / 排泄物'],['walk','牵引遛狗']];
const accesses=[['present','主人在场交接'],['trusted','主人指定亲友交接'],['temporary','限时门锁密码'],['key','钥匙交接']];
const cameras=[['none','服务区域无摄像头'],['disclosed','已告知服务区域摄像头']];
const checks=[['identity','已核对本次服务人员，未经同意不换人'],['areas','已明确可进入区域、禁入房间及物品边界'],['pet','已沟通喂食量、宠物性格、健康及逃逸风险'],['emergency','已确认紧急联系人、就医安排和费用授权范围'],['noGuest','不带无关人员，不拍摄家庭隐私，不擅自用药或放绳']];
const exits=[['petSafe','已核对宠物数量、所在位置与状态'],['doorSafe','已检查门窗、围栏与约定设备'],['accessSafe','已按约定处理钥匙 / 临时门锁权限']];
const categories=[['pet','宠物不适 / 受伤 / 走失'],['access','入户 / 钥匙 / 门锁问题'],['property','财物或隐私问题'],['person','人身安全或骚扰'],['other','其他服务异常']];
const allowedTasks=service=>service==='walk'?['water','clean','walk']:['feed','water','clean'];
const hasIssues=r=>(r.activeCases||[]).length>0;
function validPlan(p,need,text,service){
 need(p&&Number.isInteger(p.visits)&&p.visits>=1&&p.visits<=10,'INVALID_INPUT','请选择本次任务服务次数（1–10次）');
 for(const [key,options] of [['access',accesses],['camera',cameras]])need(options.some(([id])=>id===p[key]),'INVALID_INPUT','请选择交接方式和摄像头情况');
 need(Array.isArray(p.tasks)&&p.tasks.length>0&&p.tasks.every(id=>allowedTasks(service).includes(id))&&p.tasks.includes(service==='walk'?'walk':'feed'),'INVALID_INPUT','请选择与任务一致的照护项目');
 need(checks.every(([key])=>p.checks&&p.checks[key]===true),'INVALID_INPUT','请逐项确认交接清单');
 return {visits:p.visits,access:p.access,camera:p.camera,tasks:tasks.map(([id])=>id).filter(id=>p.tasks.includes(id)),checks:Object.fromEntries(checks.map(([id])=>[id,true])),note:text(p.note||'','补充说明',0,500)};
}
function project(row,result,ctx,detail){
 if(row.kind!=='care'||!detail)return;
 const allowed=row.ownerId===ctx.userId||row.selectedId===ctx.userId||ctx.marketCaseListingId===row.id;
 if(!allowed)return;
 Object.assign(result,{carePlan:row.carePlan||null,carePlanHistory:row.carePlanHistory||[],careVisits:row.careVisits||[],careIncidents:row.careIncidents||[],careBlocked:hasIssues(row),careRevision:row.careRevision||0});
}
function* execute(action,p,row,ctx,h){
 const {need,text,now,request,get,put,key}=h;
 const own=row.ownerId===ctx.userId,selected=row.selectedId===ctx.userId;
 need(row.kind==='care'&&(own||selected),'FORBIDDEN','仅本次照护双方可操作');
 const plan=row.carePlan,visits=row.careVisits||[];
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
 if(action==='prepareCarePlan'){
  need(own,'FORBIDDEN','请由主人填写交接清单');need(!hasIssues(row),'CARE_INCIDENT_OPEN','有未处理异常，请先处理');
  const input=validPlan(p.plan,need,text,row.serviceType),req=request(p.requestId);
  if(plan&&plan.requestId===req){need(JSON.stringify(plan.input)===JSON.stringify(input),'IDEMPOTENCY_CONFLICT','本次交接清单内容已变化');return {};}
  need(!visits.length,'CONFLICT','服务已开始，不能更改交接清单');need(p.version===(plan?plan.version:0),'CARE_CHANGED','交接清单已更新，请刷新后重新确认');
  if(plan)row.carePlanHistory=(row.carePlanHistory||[]).concat(plan);
  row.carePlan={...input,input,requestId:req,version:(plan?plan.version:0)+1,ownerAcceptedAt:null,applicantAcceptedAt:null,ownerReceipt:null,applicantReceipt:null,createdAt:now()};row.careVisits=[];row.ownerConfirmed=false;row.applicantConfirmed=false;row.careRevision=(row.careRevision||0)+1;return {};
 }
 need(plan,'CARE_PLAN_REQUIRED','请先由主人准备交接清单，并由双方确认');
 need(p.version===plan.version,'CARE_CHANGED','交接清单已更新，请查看最新内容');
 if(action==='confirmCarePlan'){
  need(!hasIssues(row),'CARE_INCIDENT_OPEN','有未处理异常，请先处理');need(p.accepted===true,'INVALID_INPUT','请阅读并确认本版本交接清单');
  const consent=terms.receipt(p,'agreement',ctx.userId,row.id,now(),need,plan.version);
  const receiptKey=own?'ownerReceipt':'applicantReceipt';
  if(!terms.signed(plan[receiptKey],plan))row.carePlan[receiptKey]=consent;
  row.carePlan[own?'ownerAcceptedAt':'applicantAcceptedAt']=plan[own?'ownerAcceptedAt':'applicantAcceptedAt']||now();return {};
 }
 need(terms.planReady(plan),'CARE_PLAN_REQUIRED','等待双方确认同一版本交接清单');
 if(action==='confirmMarketCompletion'){
  need(!hasIssues(row)&&!row.hidden,'CARE_INCIDENT_OPEN','异常尚未处理或任务已暂停，暂不能确认完成');
  need(p.revision===(row.careRevision||0),'CARE_CHANGED','服务记录或异常有更新，请查看后重新确认');
  need(visits.length===plan.visits&&visits.every(v=>v.finishedAt&&v.result.outcome==='done'),'CONFLICT','请先完成全部约定次数；中断服务需通过异常处理结束');
  need(p.accepted===true&&exits.every(([id])=>p.checks&&p.checks[id]===true),'INVALID_INPUT','请逐项确认宠物、门窗及钥匙 / 门锁权限');
  row[own?'ownerConfirmed':'applicantConfirmed']=true;if(row.ownerConfirmed&&row.applicantConfirmed)row.status='completed';return {};
 }
 need(selected,'FORBIDDEN','仅选定的照护人可以填写服务记录');
 need(Number.isInteger(p.visit)&&p.visit>=1&&p.visit<=plan.visits,'INVALID_INPUT','服务次数无效');
 const req=request(p.requestId),visit=visits.find(v=>v.number===p.visit);
 if(action==='startCareVisit'){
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
  if(visit.finishedAt){need(visit.finishRequest===req&&JSON.stringify(visit.result)===JSON.stringify(result),'IDEMPOTENCY_CONFLICT','本次服务记录已提交或内容发生变化');return {};}
  Object.assign(visit,{finishedAt:now(),finishRequest:req,result});row.careVisits=visits;row.careRevision=(row.careRevision||0)+1;return {};
 }
 need(false,'CARE_PLAN_REQUIRED','请通过逐次服务清单记录照护');
}
module.exports={ACTIONS,allowedTasks,tasks,accesses,cameras,checks,exits,categories,project,execute};
