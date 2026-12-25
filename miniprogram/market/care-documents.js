const terms=require('../services/care-terms');
// Keep the stored consent edition intact; omit developer context from page copy.
function present(d){return {...d,text:d.text
 .replace('当前仅开放本地体验，不产生真实订单、付款或结算，演示审核不等于','当前仅模拟付款与结算，不发生真实资金流动；材料审核不等于')
 .replace('当前体验仅使用合成材料，不上传真实证件；体验数据保存在当前浏览器标签页的独立存储中，可导出或经确认重置。',''),expanded:false};}
function forStage(stage){return terms.forStage(stage).map(present);}
function receiptText(r){return r?terms.receiptText(r).replace('已确认 '+r.version+' · ','已确认 · '):terms.receiptText(r);}
function toggleCareDocument(e){const id=e.currentTarget.dataset.id;if(this._closed||!this.data.careDocuments?.some(d=>d.id===id))return;this.setData({careDocuments:this.data.careDocuments.map(d=>d.id===id?{...d,expanded:!d.expanded}:d)});}
module.exports={...terms,forStage,receiptText,toggleCareDocument};
