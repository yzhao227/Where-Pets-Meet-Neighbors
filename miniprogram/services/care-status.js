'use strict';
// Read model only: expiry removes unmatched listings from recruitment without
// deleting history, cancelling funded work, or changing financial records.
const options=[['pending','待审核'],['open','寻找照护人'],['unpaid','待付款'],['payment_failed','支付失败'],['ready','待开始照护'],['caring','照护中'],['confirming','待双方确认'],['acceptance','待主人验收'],['overdue','逾期待处理'],['cancel_pending','取消协商中'],['issue','异常处理中'],['settling','结算中'],['settlement_failed','结算失败'],['settled','已结算'],['refunding','退款中'],['refund_failed','退款失败'],['refunded','已退款'],['completed','已完成'],['closed','已关闭'],['expired','已过期'],['rejected','已退回']].map(([id,name])=>({id,name}));
const deadline=row=>Date.parse(row.serviceDate+'T00:00:00+08:00')+86400000;
const expired=(row,now)=>row.kind==='care'&&!row.selectedId&&['open','pending','rejected'].includes(row.status)&&Number.isFinite(deadline(row))&&now>=deadline(row);
const related=(row,ctx)=>row.ownerId===ctx.userId||row.selectedId===ctx.userId||(row.applications||[]).some(a=>a.userId===ctx.userId)||ctx.isAdmin===true&&ctx.marketCaseListingId===row.id;
function canView(row,ctx,now){return row.kind!=='care'||!(['completed','closed'].includes(row.status)||row.hidden||expired(row,now))||related(row,ctx);}
function stage(row,now){
 if(expired(row,now))return 'expired';
 if(['pending','open','rejected'].includes(row.status))return row.status;
 if((row.activeCases||[]).length||row.disputeOpen)return 'issue';
 const p=row.carePayment;
 if(p){
  if(p.cancellation?.status==='pending')return 'cancel_pending';
  if(p.refund.status==='failed')return 'refund_failed';
  if(p.settlement.status==='failed')return 'settlement_failed';
  if(p.refund.status==='processing')return 'refunding';
  if(p.settlement.status==='processing')return 'settling';
  if(p.settlement.status==='succeeded')return 'settled';
  if(p.refund.status==='succeeded')return 'refunded';
 }
 if(row.status==='closed')return 'closed';
 if(row.status==='completed')return 'completed';
 if(row.hidden)return 'issue';
 if(row.status==='matched'){
  if(p&&p.status!=='paid')return p.status==='failed'?'payment_failed':'unpaid';
  const visits=row.careVisits||[],total=row.serviceVisits||row.carePlan?.visits;
  if(total&&visits.length===total&&visits.every(v=>v.finishedAt&&v.result?.outcome==='done'))return row.applicantConfirmed&&!row.ownerConfirmed?'acceptance':'confirming';
  if(now>=deadline(row))return 'overdue';
  return visits.length?'caring':'ready';
 }
 return row.status;
}
function project(row,ctx,now){
 const privateView=row.ownerId===ctx.userId||row.selectedId===ctx.userId||ctx.isAdmin===true&&ctx.marketCaseListingId===row.id;
 const id=privateView||!['matched','completed','closed'].includes(row.status)?stage(row,now):row.status;
 const visits=row.careVisits||[],total=row.serviceVisits||row.carePlan?.visits,done=visits.filter(v=>v.finishedAt&&v.result?.outcome==='done').length,active=visits.find(v=>!v.finishedAt);
 return {careStage:id,careStageText:(options.find(o=>o.id===id)||{name:row.status==='matched'?'已匹配':'已结束'}).name,careExpired:expired(row,now),...(privateView&&total&&['matched','completed','closed'].includes(row.status)?{careProgressText:'已完成 '+done+'/'+total+' 次'+(active?' · 第 '+active.number+' 次进行中':'')}: {})};
}
module.exports={options,deadline,expired,related,canView,stage,project};
