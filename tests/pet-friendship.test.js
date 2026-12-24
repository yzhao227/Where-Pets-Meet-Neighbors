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
 assert.equal(f.hub('a').matches.length,1);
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
test('skip is silent, retry idempotent, recorded decisions persist and pet selection is independent',()=>{
 const f=fixture();f.enable('a');f.enable('b');f.enable('c');const h=f.hub('a'),b=h.items.find(x=>x.ownerId==='b');
 const p={petId:'pet-a',targetUserId:'b',targetPetId:'pet-b',fromVersion:h.own.version,toVersion:b.version,choice:'skip'};
 const one=f.call('a','choosePetFriend',p);assert.deepEqual(f.call('a','choosePetFriend',p),one);assert.equal(f.state.petFriendChoices.length,1);
 f.vote('a','c','skip');assert.equal(f.hub('a').items.length,0);
 assert.throws(()=>f.call('a','choosePetFriend',{...p,choice:'like'}),{code:'STALE_CHOICE'});assert.equal(f.state.petFriendChoices[0].choice,'skip');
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

function update(f, id, fields) {
 const old=f.state.petFriendCards.find(x=>x.ownerId===id);
 return f.call(id,'savePetFriendCard',{...old,...fields,expectedRevision:old.revision});
}
test('basic friend type preferences stay mutual while saved size preferences do not restrict candidates',()=>{
 const f=fixture();for(const id of ['a','b','c'])f.enable(id);
 f.state.users[2].pets[0].type='cat';
 update(f,'a',{friendTypes:['dog'],friendSizes:['small'],friendEnergies:[]});
 assert.deepEqual(f.hub('a').items.map(x=>x.ownerId),['b']);
 update(f,'b',{friendTypes:['cat']});assert.equal(f.hub('a').items.length,0);
 update(f,'b',{friendTypes:[],size:'unknown'});assert.equal(f.hub('a').items.length,1);
 update(f,'a',{friendTypes:[],friendSizes:[]});assert.equal(f.hub('a').items.length,2);
});
test('public area ranks before meeting; available times do not affect ranking',()=>{
 const f=fixture();for(const id of ['a','b','c'])f.enable(id);
 update(f,'b',{city:'上海市',district:'闵行',energy:'medium',meeting:'outdoor',availableTimes:['weekend-afternoon']});
 update(f,'c',{district:'徐汇区',energy:'high',meeting:'online',availableTimes:['weekday-morning']});
 assert.deepEqual(f.hub('a').items.map(x=>x.ownerId),['c','b']);
 update(f,'b',{district:'徐汇',meeting:'outdoor'});
 assert.deepEqual(f.hub('a').items.map(x=>x.ownerId),['b','c']);
 update(f,'a',{availableTimes:['weekday-morning']});
 assert.deepEqual(f.hub('a').items.map(x=>x.ownerId),['b','c']);
 assert.match(f.hub('a').items[0].recommendationReason,/片区/);
 update(f,'b',{city:'杭州',district:'徐汇'});assert.equal(f.hub('a').items[0].ownerId,'c');
});
test('new social fields validate, preserve omitted values and never publish private home data',()=>{
 const f=fixture();f.enable('a');f.enable('b');
 update(f,'b',{socialStyle:'slow',friendTypes:['dog'],friendSizes:['small'],friendEnergies:['medium'],availableTimes:['weekend-morning']});
 const old=f.state.petFriendCards.find(x=>x.ownerId==='b');
 f.call('b','savePetFriendCard',{petId:'pet-b',expectedRevision:old.revision,enabled:true,city:'上海',district:'徐汇',size:'small',energy:'medium',meeting:'outdoor',traits:[],note:''});
 const card=f.hub('a').items[0];assert.equal(card.socialStyle,'slow');assert.deepEqual(card.availableTimes,['weekend-morning']);
 assert.doesNotMatch(JSON.stringify(card),/PRIVATE_HOME|PRIVATE_PHONE/);
 for(const change of [{socialStyle:'guess'},{friendTypes:['dragon']},{friendSizes:'small'},{availableTimes:['all-day']},{friendEnergies:['medium','medium']}])assert.throws(()=>update(f,'b',change),{code:'INVALID_INPUT'});
});

test('legacy choice versions remain valid until the owner actually changes pet details',()=>{
 const f=fixture();f.enable('a');f.enable('b');
 const legacyVersion=id=>{const settings=f.state.petFriendCards.find(x=>x.ownerId===id),pet=f.state.users.find(x=>x.id===id).pets[0];return JSON.stringify([settings.revision,pet.name,pet.type,pet.breed,pet.birthDate,pet.ageMonths,pet.ageRecordedAt,pet.photo]);};
 for(const [from,to] of [['a','b'],['b','a']])f.state.petFriendChoices.push({id:from,fromUserId:from,fromPetId:'pet-'+from,toUserId:to,toPetId:'pet-'+to,fromVersion:legacyVersion(from),toVersion:legacyVersion(to),choice:'like'});
 assert.equal(f.hub('a').matches.length,1);
 f.state.users[1].pets[0].sex='female';assert.equal(f.hub('a').matches.length,0);
});

test('retired undo cannot change saved choices or existing matches',()=>{
 const f=fixture();f.enable('a');f.enable('b');f.vote('a','b');const second=f.vote('b','a');
 const before=structuredClone(f.state.petFriendChoices);
 assert.equal(domain.handles('undoPetFriendChoice'),false);
 assert.throws(()=>f.call('b','undoPetFriendChoice',{petId:'pet-b',choiceId:second.choiceId}),{code:'UNKNOWN_ACTION'});
 assert.deepEqual(f.state.petFriendChoices,before);assert.equal(f.hub('a').matches.length,1);
 assert.equal('undoId' in f.hub('a'),false);
});

test('sex preferences remain mutual while retired age preferences no longer restrict friends',()=>{
 const pref=require('../miniprogram/data/pet-friend-preferences');
 const a={sex:'male',ageMonths:24,friendAges:['young']},b={sex:'female',ageMonths:12,friendAges:['senior']};
 assert.equal(pref.mutual({...a,friendSexes:['female']},b),true);
 for(const ageMonths of [0,11,12,83,84,120,null,undefined])assert.equal(pref.mutual(a,{...b,ageMonths}),true);
 assert.equal(pref.mutual({...a,friendSexes:['female']},{...b,sex:'unknown'}),false);
 assert.equal(pref.mutual(a,{...b,friendSexes:['female']}),false);
 assert.equal(pref.GROUPS.some(x=>x.key==='friendAges'),false);
 assert.equal('friendAges' in pref.defaults(a),false);
 const fail=(code)=>{throw Object.assign(Error(code),{code});};
 for(const change of [{friendSexes:['unknown']},{friendSexes:['male','male']}])assert.throws(()=>pref.validate(change,{},fail),{code:'INVALID_INPUT'});
 const saved=pref.validate({friendSexes:['male','female']},{},fail);
 assert.deepEqual(pref.validate({},saved,fail),saved);
 assert.deepEqual(pref.validate({friendSexes:[]},saved,fail).friendSexes,[]);
});

test('basic recommendations ignore advanced preferences and stale advanced filters without losing saved data',()=>{
 const f=fixture();for(const id of ['a','b','c'])f.enable(id);
 update(f,'a',{friendSizes:['large'],friendEnergies:['high']});
 update(f,'b',{friendSizes:['large'],friendEnergies:['low'],size:'unknown',energy:'low'});
 f.state.users[1].pets[0].breed='品种乙';f.state.users[2].pets[0].breed='品种丙';
 const h=f.call('a','getPetFriendHub',{petId:'pet-a',filters:{breed:'不匹配',size:'large',energy:'high'}});
 assert.deepEqual(h.items.map(x=>x.ownerId),['b','c']);
 assert.deepEqual(h.own.friendSizes,['large']);assert.deepEqual(h.items[0].friendEnergies,['low']);
 assert.equal(h.items[0].size,'unknown');assert.equal(h.items[0].breed,'品种乙');
 assert.equal(f.vote('a','b').matched,false);assert.equal(f.vote('b','a').matched,true);
});
test('breed size and energy neither reorder ordinary recommendations nor generate recommendation reasons',()=>{
 const pref=require('../miniprogram/data/pet-friend-preferences');
 const from={ownerId:'me',petId:'me',breed:'品种甲',size:'small',energy:'medium'};
 const cards=[{ownerId:'b',petId:'b',breed:'品种乙',size:'large',energy:'high'},{ownerId:'c',petId:'c',breed:'品种甲',size:'small',energy:'medium'}];
 assert.deepEqual(pref.recommend(from,cards).map(x=>x.ownerId),['b','c']);
 assert.ok(pref.recommend(from,cards).every(x=>x.recommendationReason===''));
});
