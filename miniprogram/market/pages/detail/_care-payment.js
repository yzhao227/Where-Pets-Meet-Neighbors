'use strict';
const s=require('../../../pages/_shared'),m=require('../../../services/market-view'),payment=require('../../../services/care-payment');
const money=cents=>(Number(cents||0)/100).toFixed(2);
function present(item){const p=item.carePayment;if(item.kind!=='care'||!p)return {carePayment:null,careCanPay:false,careCanCancel:false,careCanRespondCancel:false};
 const c=p.cancellation;
 return {carePayment:{...p,amountText:money(p.amountCents),settlementText:money(p.settlement.amountCents),refundText:money(p.refund.amountCents),unitText:p.visitAmounts.map(money).filter((v,i,a)=>a.indexOf(v)===i).join(' / '),deadlineText:p.acceptance?new Date(p.acceptance.deadline+8*3600000).toISOString().slice(0,16).replace('T',' '):'',cancellation:c?{...c,earnedText:money(c.earnedCents),refundText:money(c.refundCents)}:null},
  careCanPay:item.isOwner&&item.status==='matched'&&p.status!=='paid'&&!p.blocked,
  careCanCancel:item.isParticipant&&['matched','closed'].includes(item.status)&&p.settlement.status==='none'&&p.refund.status==='none'&&!item.careBlocked&&(!c||!['pending','accepted'].includes(c.status))&&(item.careVisits||[]).every(v=>v.finishedAt),
  careCanRespondCancel:item.isParticipant&&c&&c.status==='pending'&&c.requestedBy!==(item.isOwner?item.ownerId:item.selectedId)&&!item.careBlocked};
}
const methods={
 togglePaymentRules(){s.safe(this,{paymentRulesOpen:!this.data.paymentRulesOpen});},
 acceptPaymentRules(){if(!this.data.busy&&!this.data.careLocked)s.safe(this,{paymentAccepted:!this.data.paymentAccepted});},
 payCare(){if(!this.data.careCanPay||this.data.busy||this.data.careLocked)return;if(!this.data.paymentAccepted){s.safe(this,{careError:'请先阅读并确认付款与验收规则'});return;}return this.careRequest('simulateCarePayment',{requestId:m.requestId(),outcome:'success',accepted:true,termsVersion:payment.VERSION});},
 toggleCareCancellation(){if(!this.data.busy&&!this.data.careLocked)s.safe(this,{paymentCancelOpen:!this.data.paymentCancelOpen});},
 careCancellationInput(e){if(!this.data.busy&&!this.data.careLocked)s.safe(this,{paymentCancelReason:e.detail.value});},
 requestCareCancellation(){if(!this.data.careCanCancel||this.data.busy||this.data.careLocked)return;return this.careRequest('requestCareCancellation',{requestId:m.requestId(),reason:this.data.paymentCancelReason.trim()});},
 respondCareCancellation(e){if(!this.data.careCanRespondCancel||this.data.busy||this.data.careLocked)return;const c=this.data.carePayment.cancellation;return this.careRequest('respondCareCancellation',{requestId:m.requestId(),cancellationId:c.id,revision:c.revision,decision:e.currentTarget.dataset.id});}
};
module.exports={present,methods,data:{carePayment:null,careCanPay:false,careCanCancel:false,careCanRespondCancel:false,paymentAccepted:false,paymentRulesOpen:false,paymentRules:payment.RULES,paymentCancelOpen:false,paymentCancelReason:''}};
