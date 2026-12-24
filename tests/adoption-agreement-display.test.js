'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const view=require('../miniprogram/market/adoption-view');
test('agreement display separates immutable snapshot facts, exact default terms, and added notes',()=>{
 const agreement={version:4,terms:'平台第一条。平台第二条。',pet:{title:'年糕',petType:'cat',age:'1岁',health:'健康原文',requirements:'封窗',details:{breed:'田园猫',sourceEvidence:'来源原文',behavior:'慢热'}},conditions:{housing:'住所允许养宠'},note:'交接时间：周六下午\n交接地点：公园'};
 const before=structuredClone(agreement),display=view.agreementDisplay(agreement);
 assert.equal(display.petTitle,'年糕');assert.match(display.petMeta,/田园猫/);
 assert.equal(display.terms.join(''),agreement.terms);
 assert.equal(display.note,agreement.note);assert.equal(display.primaryRows[0].value,'健康原文');
 assert.ok(display.extraRows.some(r=>r.value==='住所允许养宠'));
 assert.deepEqual(agreement,before);
});
