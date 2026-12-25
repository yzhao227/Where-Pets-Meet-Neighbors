'use strict';
const VERSION='care-payment-2026-12-25-v1',HOUR=3600000;
const ACTIONS=['simulateCarePayment','simulateCareTransfer','requestCareCancellation','respondCareCancellation','processCarePaymentTimers'];
const RULES='选定照护人后预付任务全款，未付款不能开始服务。未开始时取消全额退款；开始后双方确认按已正常完成次数结算、退回剩余金额。全部服务记录提交且照护人确认完成后，主人有48小时验收；期间提供提醒，无未处理异常时到期自动验收。异常暂停结算，可在期限内提出问题。当前支付、退款和到账均为本地模拟，不发生真实资金流动；暂不收佣金。';
const amounts=row=>Array.from({length:row.serviceVisits},(_,i)=>Math.floor(row.priceCents/row.serviceVisits)+(i<row.priceCents%row.serviceVisits?1:0));
function create(row){return {version:VERSION,mode:'demo',status:'unpaid',amountCents:row.priceCents,visitAmounts:amounts(row),feeCents:0,settlement:{status:'none',amountCents:0},refund:{status:'none',amountCents:0},events:[]};}
const issues=row=>(row.activeCases||[]).length>0||!!row.disputeOpen;
const blocked=row=>issues(row)||row.carePayment?.cancellation?.status==='pending'||!!row.hidden&&row.status!=='closed';
const paid=row=>!row.carePayment||row.carePayment.status==='paid';
function transfers(row,earned,now){const p=row.carePayment;p.settlement={status:earned?'processing':'none',amountCents:earned,requestedAt:now};const refund=p.amountCents-earned;p.refund={status:refund?'processing':'none',amountCents:refund,requestedAt:now};}
function reconcile(row,now){const p=row.carePayment;if(!p)return;
 if(p.cancellation?.status==='pending'&&(issues(row)||p.cancellation.revision!==(row.careRevision||0))){p.cancellation.status='stale';p.cancellation.invalidatedAt=now;}
 if(issues(row)){delete p.acceptance;return;}
 if(p.status!=='paid'||blocked(row))return;
 if(row.status==='completed'&&p.settlement.status==='none'&&p.refund.status==='none')transfers(row,p.amountCents,now);
}
function confirmed(row,now){const p=row.carePayment;if(!p||p.status!=='paid')return;
 if(row.applicantConfirmed&&!row.ownerConfirmed&&!p.acceptance)p.acceptance={startedAt:now,deadline:now+48*HOUR};
 reconcile(row,now);
}
function advance(row,now){const p=row.carePayment;if(!p)return false;const before=JSON.stringify(row);
 reconcile(row,now);
 if(issues(row))delete p.acceptance;
 const a=p.acceptance;
 if(a&&row.status==='matched'&&row.applicantConfirmed&&!row.ownerConfirmed&&!blocked(row)&&p.status==='paid'){
  if(now>=a.startedAt+24*HOUR&&!a.remindedAt)a.remindedAt=now;
  if(now>=a.deadline){row.ownerConfirmed=true;row.status='completed';a.automaticAt=now;}
 }
 reconcile(row,now);return before!==JSON.stringify(row);
}
function summary(row){const p=row.carePayment;if(!p)return null;
 let state=p.status==='paid'?'已付款':p.status==='failed'?'支付失败':'待付款';
 if(blocked(row)&&p.status==='paid')state='结算暂停';
 else if(p.refund.status==='failed')state='退款失败';else if(p.settlement.status==='failed')state='结算失败';
 else if(p.refund.status==='processing')state='退款中';else if(p.settlement.status==='processing')state='结算中';
 else if(p.refund.status==='succeeded')state=p.settlement.amountCents?'部分结算已完成':'已退款';
 else if(p.settlement.status==='succeeded')state='已结算';
 else if(row.status==='closed')state='已取消';
 else if(p.acceptance&&!row.ownerConfirmed)state='待验收';
 else if(p.status==='paid'&&(row.careVisits||[]).some(v=>!v.finishedAt))state='照护中';
 return {...p,state,blocked:blocked(row)};
}
function execute(action,payload,row,ctx,{need,request,text,now}){
 need(ctx.demo===true,'CARE_UNAVAILABLE','真实支付与结算尚未接通');
 const own=row.ownerId===ctx.userId,selected=row.selectedId===ctx.userId,p=row.carePayment;
 need(row.kind==='care'&&p,'CARE_PAYMENT_UNAVAILABLE','这条旧任务未启用付款，请通过新任务体验');
 need(action==='simulateCareTransfer'?ctx.isAdmin&&!own&&!selected:own||selected,'FORBIDDEN','没有权限处理本次资金记录');
 if(action==='processCarePaymentTimers'){advance(row,now());return;}
 const req=request(payload.requestId),input=JSON.stringify({action,actor:ctx.userId,outcome:payload.outcome,accepted:payload.accepted,termsVersion:payload.termsVersion,reason:payload.reason,decision:payload.decision,revision:payload.revision,kind:payload.kind,cancellationId:payload.cancellationId});
 const old=p.events.find(e=>e.requestId===req);if(old){need(old.input===input,'IDEMPOTENCY_CONFLICT','同一请求的内容已变化');return;}
 need(p.events.length<80,'LIMIT_REACHED','本任务模拟操作次数已达上限');
 if(action==='simulateCarePayment'){
  need(own,'FORBIDDEN','仅主人可以预付');need(row.status==='matched'&&!blocked(row)&&!(row.careVisits||[]).length&&p.status!=='paid','CONFLICT','当前不能付款');
  need(payload.accepted===true&&payload.termsVersion===VERSION,'AGREEMENT_CHANGED','请阅读并确认付款、退款和48小时验收规则');
  need(['success','failed','cancelled'].includes(payload.outcome),'INVALID_INPUT','请选择模拟支付结果');
  need(new Date(row.serviceDate+'T23:59:59+08:00').getTime()>now(),'CONFLICT','任务日期已过期，请取消后重新发布');
  if(payload.outcome==='success'){p.status='paid';p.paidAt=now();p.receipt={userId:ctx.userId,version:VERSION,acceptedAt:now(),amountCents:p.amountCents};}
  else p.status=payload.outcome==='failed'?'failed':'unpaid';
 }else if(action==='simulateCareTransfer'){
  need(!blocked(row)&&['completed','closed'].includes(row.status),'CARE_INCIDENT_OPEN','服务尚未结束或异常未解决，暂不能结算');
  need(['settlement','refund'].includes(payload.kind)&&['success','failed'].includes(payload.outcome),'INVALID_INPUT','模拟资金结果无效');
  const transfer=p[payload.kind];need(p.status==='paid'&&['processing','failed'].includes(transfer.status),'CONFLICT','当前没有待处理的资金结果');
  transfer.status=payload.outcome==='success'?'succeeded':'failed';transfer.updatedAt=now();transfer.resultRequest=req;
 }else if(action==='requestCareCancellation'){
  need(['matched','closed'].includes(row.status)&&p.settlement.status==='none'&&p.refund.status==='none'&&p.cancellation?.status!=='accepted','CONFLICT','当前不能取消服务');
  need(!issues(row)&&(row.careVisits||[]).every(v=>v.finishedAt),'CARE_INCIDENT_OPEN','请先处理异常并记录本次离开');
  need(!p.cancellation||p.cancellation.status!=='pending','CONFLICT','已有取消申请，请先回应');
  const reason=text(payload.reason,'取消原因',2,300);const earned=(row.careVisits||[]).reduce((sum,v)=>sum+(v.result.outcome==='done'?p.visitAmounts[v.number-1]:0),0);
  const immediate=!(row.careVisits||[]).length;
  p.cancellation={id:req,status:immediate?'accepted':'pending',requestedBy:ctx.userId,reason,earnedCents:earned,refundCents:p.status==='paid'?p.amountCents-earned:0,revision:row.careRevision||0,createdAt:now()};
  delete p.acceptance;
  if(immediate){row.status='closed';row.closeReason=reason;if(p.status==='paid')transfers(row,0,now());}
 }else if(action==='respondCareCancellation'){
  const c=p.cancellation;need(c&&c.status==='pending'&&c.id===payload.cancellationId&&c.requestedBy!==ctx.userId,'FORBIDDEN','仅对方可以回应当前取消申请');
  need(!issues(row)&&c.revision===(row.careRevision||0)&&payload.revision===c.revision,'CARE_CHANGED','记录或异常已变化，请重新协商取消');
  need(['accept','reject'].includes(payload.decision),'INVALID_INPUT','请选择处理方式');
  c.status=payload.decision==='accept'?'accepted':'rejected';c.respondedBy=ctx.userId;c.respondedAt=now();
  if(c.status==='rejected'&&row.applicantConfirmed&&!row.ownerConfirmed)confirmed(row,now());
  if(c.status==='accepted'){row.status='closed';row.closeReason=c.reason;if(p.status==='paid')transfers(row,c.earnedCents,now());}
 }else need(false,'INVALID_INPUT','未知资金操作');
 p.events.push({requestId:req,input,action,actor:ctx.userId,at:now()});
}
module.exports={VERSION,HOUR,ACTIONS,RULES,create,paid,blocked,confirmed,advance,reconcile,summary,execute};
