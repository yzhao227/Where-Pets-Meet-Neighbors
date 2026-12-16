'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const domain=require('../miniprogram/services/pet-friendship');
function fixture(){
 const users=['a','b','c'].map(id=>({id,nickname:id,area:'PRIVATE_HOME',phone:'PRIVATE_PHONE',pets:[{id:'pet-'+id,name:id,type:'dog',ageMonths:12,photo:'https://example.invalid/'+id+'.jpg'}]}));
 const state={users,blocks:[]};domain.upgrade(state);let seq=0;
 const helpers={now:()=>1800000000000,id:()=>String(++seq),failure:(code,message)=>Object.assign(Error(message),{code}),isBlockedPair:(s,a,b)=>s.blocks.some(x=>x.userId===a&&x.blockedUserId===b||x.userId===b&&x.blockedUserId===a)};
 const call=(owner,action,p={})=>domain.dispatch(state,users.find(x=>x.id===owner),action,p,helpers);
 const enable=owner=>call(owner,'savePetFriendCard',{petId:'pet-'+owner,expectedRevision:0,enabled:true,city:'上海',district:'徐汇',size:'small',energy:'medium',meeting:'outdoor',traits:['慢热'],note:'喜欢慢慢认识新朋友'});
 const hub=owner=>call(owner,'getPetFriendHub',{petId:'pet-'+owner});
 const vote=(from,to,choice='like')=>{const h=hub(from),other=h.items.find(x=>x.ownerId===to);return call(from,'choosePetFriend',{petId:h.selectedPetId,targetUserId:to,targetPetId:other.petId,fromVersion:h.own.version,toVersion:other.version,choice});};
 return {state,call,enable,hub,vote};
}
test('default-off consent, public projection and mutual pet-specific choices',()=>{
 const f=fixture();assert.equal(f.hub('a').items.length,0);f.enable('a');f.enable('b');
 const h=f.hub('a');assert.equal(h.items.length,1);assert.doesNotMatch(JSON.stringify(h.items),/PRIVATE_HOME|PRIVATE_PHONE/);
 const first=f.vote('a','b');assert.equal(first.matched,false);assert.equal(f.hub('a').matches.length,0);
 const second=f.vote('b','a');assert.equal(second.matched,true);assert.equal(f.hub('a').matches.length,1);
 f.call('b','undoPetFriendChoice',{petId:'pet-b',choiceId:second.choiceId});assert.equal(f.hub('a').matches.length,0);
});
test('stale versions, ownership, blocks and deleted pets cannot authorize choices or chat',()=>{
 const f=fixture();f.enable('a');f.enable('b');const old=f.hub('a');
 assert.throws(()=>f.call('a','savePetFriendCard',{petId:'pet-b',enabled:false}),{code:'NOT_FOUND'});
 f.call('b','savePetFriendCard',{petId:'pet-b',expectedRevision:1,enabled:false});
 assert.throws(()=>f.call('a','choosePetFriend',{petId:'pet-a',targetUserId:'b',targetPetId:'pet-b',fromVersion:old.own.version,toVersion:old.items[0].version,choice:'like'}),{code:'NOT_FOUND'});
 f.call('b','savePetFriendCard',{petId:'pet-b',expectedRevision:2,enabled:true,city:'上海',district:'徐汇',size:'small',energy:'medium',meeting:'outdoor',traits:[],note:''});
 f.vote('a','b');f.vote('b','a');assert.equal(f.call('a','getPetFriendChatTarget',{petId:'pet-a',targetUserId:'b',targetPetId:'pet-b'}).targetId,'b');
 f.state.blocks.push({userId:'b',blockedUserId:'a'});assert.equal(f.hub('a').matches.length,0);assert.throws(()=>f.call('a','getPetFriendChatTarget',{petId:'pet-a',targetUserId:'b',targetPetId:'pet-b'}),{code:'NOT_FOUND'});
 f.state.blocks=[];f.state.users[1].pets=[];assert.equal(f.hub('a').items.length,0);
});
test('skip is silent, retry idempotent, undo only latest and independent pet selection',()=>{
 const f=fixture();f.enable('a');f.enable('b');f.enable('c');const h=f.hub('a'),b=h.items.find(x=>x.ownerId==='b');
 const p={petId:'pet-a',targetUserId:'b',targetPetId:'pet-b',fromVersion:h.own.version,toVersion:b.version,choice:'skip'};
 const one=f.call('a','choosePetFriend',p);assert.deepEqual(f.call('a','choosePetFriend',p),one);assert.equal(f.state.petFriendChoices.length,1);
 const two=f.vote('a','c','skip');assert.throws(()=>f.call('a','undoPetFriendChoice',{petId:'pet-a',choiceId:one.choiceId}),{code:'STALE_CHOICE'});
 f.call('a','undoPetFriendChoice',{petId:'pet-a',choiceId:two.choiceId});assert.ok(f.hub('a').items.some(x=>x.ownerId==='c'));
 f.state.users[0].pets.push({id:'a-other',name:'另一只',type:'cat',photo:'test://photo'});
 assert.equal(f.call('a','getPetFriendHub',{petId:'a-other'}).own.enabled,false);
 assert.equal(f.hub('b').matches.length,0);
});
test('profile edits invalidate old intent, filters exclude unknown age, corrupt storage is not overwritten',()=>{
 const f=fixture();f.enable('a');f.enable('b');f.vote('a','b');f.vote('b','a');
 f.state.users[1].pets[0].photo='https://example.invalid/updated.jpg';assert.equal(f.hub('a').matches.length,0);
 f.state.users[1].pets[0].ageMonths=null;
 assert.equal(f.call('a','getPetFriendHub',{petId:'pet-a',filters:{age:'young'}}).items.length,0);
 assert.throws(()=>domain.upgrade({petFriendCards:{},petFriendChoices:[]}),{code:'STORAGE_INVALID'});
});
