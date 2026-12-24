'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {createRequire}=require('node:module');
const file=require.resolve('../miniprogram/pages/profile/friend-fields');
function fixture(){
 const pending=[];
 const shared={personalMode:false,safe:(p,v)=>Object.assign(p.data,v),api:{call:()=>new Promise((resolve,reject)=>pending.push({resolve,reject}))}};
 const module={exports:{}};
 vm.runInNewContext(fs.readFileSync(file,'utf8'),{module,require:id=>id==='../_shared'?shared:createRequire(file)(id)});
 return {p:{...module.exports.methods,data:{...structuredClone(module.exports.data),mode:'demo',petEditorOpen:true}},pending,shared};
}
test('switching pets ignores older replies and preserves only the selected public settings',async()=>{
 const {p,pending}=fixture();const first=p.openFriendFields('one'),second=p.openFriendFields('two');
 assert.throws(()=>p.petFriendPayload(),/正在读取/);
 pending[1].resolve({own:{revision:3,enabled:true,city:'上海',district:'徐汇',socialStyle:'slow'}});await second;
 pending[0].resolve({own:{revision:1,enabled:false,city:'旧城市'}});await first;
 assert.equal(p.data.petFriendDraft.city,'上海');assert.equal(p.data.friendEnabled,true);assert.equal(p.petFriendPayload().expectedRevision,3);
 assert.equal('enabled' in p.petFriendPayload(),false);
 p.pickFriendField({currentTarget:{dataset:{key:'friendSexes',value:'female'}}});
 p.pickFriendField({currentTarget:{dataset:{key:'friendAges',value:'adult'}}});
 assert.equal(p.petFriendPayload().friendSexes[0],'female');assert.equal('friendAges' in p.petFriendPayload(),false);
});
test('load failure blocks save, reload recovers, and new pet starts with no public location or opt-in',async()=>{
 const {p,pending}=fixture();const load=p.openFriendFields('one');pending[0].reject(Error('读取失败'));await load;
 assert.throws(()=>p.petFriendPayload(),/读取失败/);
 p.openFriendFields('');assert.equal(p.data.friendError,'');assert.equal(p.data.friendEnabled,false);assert.equal(p.petFriendPayload().city,'');
 p.pickFriendField({currentTarget:{dataset:{key:'friendTypes',value:'cat'}}});assert.equal(p.petFriendPayload().friendTypes[0],'cat');
 p.pickFriendField({currentTarget:{dataset:{key:'friendTypes',value:''}}});assert.equal(p.petFriendPayload().friendTypes.length,0);
});
test('personal and cloud editors do not send unsupported friendship changes',()=>{
 const {p,shared}=fixture();p.data.mode='cloud';p.openFriendFields('one');assert.equal(p.petFriendPayload(),undefined);
 p.data.mode='demo';shared.personalMode=true;p.openFriendFields('one');assert.equal(p.petFriendPayload(),undefined);
});

test('ordinary profile keeps pet attributes and saved advanced preferences without offering advanced matching controls',async()=>{
 const {p,pending}=fixture();const loading=p.openFriendFields('one');
 pending[0].resolve({own:{revision:1,enabled:true,size:'large',energy:'high',friendSizes:['small'],friendEnergies:['low']}});await loading;
 assert.ok(p.data.friendSingleGroups.some(x=>x.key==='size'));assert.ok(p.data.friendSingleGroups.some(x=>x.key==='energy'));
 assert.ok(p.data.friendMultiGroups.every(x=>!['friendSizes','friendEnergies'].includes(x.key)));
 p.pickFriendField({currentTarget:{dataset:{key:'friendSizes',value:'large'}}});
 assert.deepEqual(Array.from(p.petFriendPayload().friendSizes),['small']);assert.deepEqual(Array.from(p.petFriendPayload().friendEnergies),['low']);
});
