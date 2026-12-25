'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const terms=require('../miniprogram/services/care-terms');
const view=require('../miniprogram/market/care-documents');
test('care page documents omit trial commentary without changing consent editions or safety boundaries',()=>{
 const before=JSON.stringify(terms.documents);
 for(const stage of ['publisher','carer','applicant','agreement']){
  const rows=view.forStage(stage);
  assert.ok(rows.length);assert.doesNotMatch(rows.map(r=>r.text).join(''),/体验|演示/);
  assert.ok(rows.every(r=>r.version===terms.VERSION&&!r.expanded));
 }
 const rules=view.forStage('publisher').find(r=>r.id==='rules').text;
 assert.match(rules,/仅模拟付款与结算，不发生真实资金流动/);assert.match(rules,/材料审核不等于实名认证/);
 assert.match(rules,/平台不作保险、赔偿兜底或绝对安全承诺/);
 assert.equal(JSON.stringify(terms.documents),before);
 const receipt={version:terms.VERSION,acceptedAt:Date.parse('2026-12-24T04:00:00Z')};
 assert.doesNotMatch(view.receiptText(receipt),/care-docs/);assert.match(view.receiptText(receipt),/2026-12-24 12:00/);
 assert.equal(receipt.version,terms.VERSION);
});
