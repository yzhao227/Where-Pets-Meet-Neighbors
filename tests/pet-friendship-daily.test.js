'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createSeed,newUser}=require('../miniprogram/data/seed');
const {createDemoService}=require('../miniprogram/services/demo');
const consent={accepted:true,termsVersion:'2026-09-29',privacyVersion:'2026-09-29'};
const start=Date.parse('2026-12-17T04:00:00Z');
async function fixture(count=30){
 let now=start,fail=false,state=createSeed(now),api;
 state.users=Array.from({length:count+1},(_,i)=>{const id='daily-'+String(i).padStart(2,'0');return {...newUser(id,false),pets:[{id:'pet-'+id,name:id,type:'cat',photo:'/assets/story-cat.png',ageMonths:12,ageRecordedAt:now}]};});
 state.currentUserId='daily-00';
 const platform={getStorageSync:()=>structuredClone(state),setStorageSync:(_,v)=>{if(fail)throw Error('disk full');state=structuredClone(v);}};
 const restart=()=>{api=createDemoService(platform,{now:()=>now});};restart();
 const call=(action,p={})=>api.call(action,p);
 const as=id=>{state.currentUserId=id;};
 const enable=async(id,changes={})=>{as(id);await call('bootstrap');await call('demoVerifyIdentity',{consent});const old=state.petFriendCards.find(x=>x.ownerId===id);await call('savePetFriendCard',{petId:'pet-'+id,expectedRevision:old?.revision||0,enabled:true,city:'上海',district:'徐汇',size:'small',energy:'medium',meeting:'outdoor',traits:[],note:'',...changes});};
 for(const u of state.users)await enable(u.id);as('daily-00');
 const hub=(filters={},petId='pet-daily-00')=>call('getPetFriendHub',{petId,filters});
 const choose=(h,card=h.items[0],choice='skip')=>call('choosePetFriend',{petId:h.selectedPetId,targetUserId:card.ownerId,targetPetId:card.petId,fromVersion:h.own.version,toVersion:card.version,choice,recommendationDay:h.daily?.day});
 return {call,as,enable,hub,choose,restart,setTime:t=>now=t,setFail:v=>fail=v,state:()=>structuredClone(state),edit:fn=>fn(state)};
}

test('daily pool has at most twenty distinct candidates and filtering cannot replace it',async()=>{
 const f=await fixture(),h=await f.hub();assert.equal(h.items.length,20);assert.equal(h.daily.limit,20);assert.equal(h.daily.day,'2026-12-17');
 const ids=h.items.map(x=>x.petId);assert.equal(new Set(ids).size,20);
 assert.equal((await f.hub({type:'dog'})).items.length,0);assert.deepEqual((await f.hub()).items.map(x=>x.petId),ids);
 assert.deepEqual((await f.hub({limit:100,day:'2099-01-01'})).items.map(x=>x.petId),ids);
 f.restart();assert.deepEqual((await f.hub()).items.map(x=>x.petId),ids);
});

test('twenty choices exhaust a day, same retries are idempotent, and next day offers only unchosen pets',async()=>{
 const f=await fixture();const first=await f.hub(),ids=first.items.map(x=>x.petId);
 const payload=first.items[0];await f.choose(first,payload);await f.choose(first,payload);
 for(let i=1;i<20;i++)await f.choose(await f.hub());
 let h=await f.hub();assert.equal(h.items.length,0);assert.equal(h.daily.chosen,20);assert.equal(h.daily.exhausted,true);assert.equal(f.state().petFriendChoices.length,20);
 f.restart();assert.equal((await f.hub()).items.length,0);
 f.setTime(Date.parse('2026-12-17T15:59:59.999Z'));assert.equal((await f.hub()).daily.day,'2026-12-17');
 f.setTime(Date.parse('2026-12-17T16:00:00Z'));h=await f.hub();assert.equal(h.daily.day,'2026-12-18');assert.equal(h.items.length,10);assert.ok(h.items.every(x=>!ids.includes(x.petId)));
});

test('out-of-batch requests and expired-day swipes cannot consume hidden recommendations',async()=>{
 const f=await fixture(),h=await f.hub();f.as('daily-30');const target=await f.call('getPetFriendHub',{petId:'pet-daily-30'});f.as('daily-00');
 const outsider={ownerId:'daily-30',petId:'pet-daily-30',version:target.own.version};
 await assert.rejects(f.choose(h,outsider),{code:'DAILY_RECOMMENDATION_REQUIRED'});
 assert.equal(f.state().petFriendChoices.length,0);
 f.setTime(Date.parse('2026-12-17T16:00:00Z'));await assert.rejects(f.choose(h),{code:'DAILY_BATCH_CHANGED'});assert.equal(f.state().petFriendChoices.length,0);
});

test('profile toggles, edits and hidden targets do not issue replacement slots beyond twenty',async()=>{
 const f=await fixture(),h=await f.hub();await f.choose(h,h.items[0]);
 await f.enable('daily-00',{enabled:false});await f.enable('daily-00',{note:'修改本人资料后仍保持当天额度'});
 f.as('daily-01');await f.enable('daily-01',{note:'修改已被选择的宠物资料'});f.as('daily-00');
 assert.equal((await f.hub()).items.some(x=>x.ownerId==='daily-01'),false);
 await f.call('blockUser',{userId:'daily-02',block:true});const after=await f.hub();assert.equal(after.items.length,18);assert.equal(after.daily.total,20);
 assert.ok(after.items.every(x=>h.items.some(old=>old.petId===x.petId)));
});

test('small candidate pools can fill unused slots, but never fabricate candidates',async()=>{
 const f=await fixture(2),h=await f.hub();assert.equal(h.items.length,2);assert.equal(h.daily.total,2);
 for(const card of h.items)await f.choose(h,card);
 const empty=await f.hub();assert.equal(empty.items.length,0);assert.equal(empty.daily.exhausted,false);
 f.edit(s=>s.users.push({...newUser('daily-new',false),pets:[{id:'pet-daily-new',name:'新测试伙伴',type:'cat',photo:'/assets/story-cat.png',ageMonths:12}]}));
 await f.enable('daily-new');f.as('daily-00');const added=await f.hub();assert.equal(added.items.length,1);assert.equal(added.daily.total,3);
});

test('daily batches are pet-specific and account-specific and persist atomically on failed storage',async()=>{
 const f=await fixture();const before=f.state();f.setFail(true);await assert.rejects(f.hub(),{code:'STORAGE_UNAVAILABLE'});assert.deepEqual(f.state(),before);f.setFail(false);
 const h=await f.hub();await f.choose(h);
 f.edit(s=>s.users[0].pets.push({id:'second',name:'第二只测试宠物',type:'cat',photo:'/assets/story-cat.png',ageMonths:12}));
 await f.call('savePetFriendCard',{petId:'second',expectedRevision:0,enabled:true,city:'上海',district:'徐汇',size:'small',energy:'medium',meeting:'outdoor',traits:[],note:''});
 const other=await f.hub({},'second');assert.equal(other.items.length,20);assert.equal(other.daily.chosen,0);assert.equal((await f.hub()).items.length,19);
 f.as('daily-01');assert.equal((await f.hub({},'pet-daily-01')).daily.chosen,0);
 f.as('daily-00');const state=f.state();f.setFail(true);await assert.rejects(f.choose(await f.hub()),{code:'STORAGE_UNAVAILABLE'});assert.deepEqual(f.state(),state);
});

test('concurrent refresh and repeated swipes share the same persisted batch without extra choices',async()=>{
 const f=await fixture();const [a,b]=await Promise.all([f.hub(),f.hub()]);assert.deepEqual(a.items,b.items);assert.equal(f.state().petFriendDays.length,1);
 await Promise.all([f.choose(a),f.choose(b)]);assert.equal(f.state().petFriendChoices.length,1);assert.equal((await f.hub()).daily.chosen,1);
});

test('legacy same-day choices count toward the limit and backward time does not reopen an old day',async()=>{
 const f=await fixture();f.edit(s=>{for(let i=1;i<=21;i++)s.petFriendChoices.push({id:'old-'+i,fromUserId:'daily-00',fromPetId:'pet-daily-00',toUserId:'daily-'+String(i).padStart(2,'0'),toPetId:'pet-daily-'+String(i).padStart(2,'0'),choice:'skip',createdAt:start});});
 let h=await f.hub();assert.equal(h.items.length,0);assert.equal(h.daily.exhausted,true);
 f.setTime(start+86400000);h=await f.hub();assert.equal(h.items.length,9);await f.choose(h);
 f.setTime(start);assert.equal((await f.hub()).daily.day,'2026-12-18');assert.equal((await f.hub()).items.length,8);
});

test('deleting a pet or account cleans owned daily batches without refilling another owners used slots',async()=>{
 const f=await fixture(),h=await f.hub();f.as('daily-01');await f.call('getPetFriendHub',{petId:'pet-daily-01'});await f.call('deleteAccount');f.as('daily-00');
 assert.equal(f.state().petFriendDays.some(x=>x.ownerId==='daily-01'),false);
 assert.equal((await f.hub()).daily.total,20);assert.equal((await f.hub()).items.length,19);
 await f.call('deletePet',{petId:'pet-daily-00'});assert.equal(f.state().petFriendDays.some(x=>x.ownerId==='daily-00'),false);
});


test('corrupt persisted daily batches fail closed without overwriting stored data',async()=>{
 const f=await fixture(1);f.edit(s=>{s.petFriendDays=[{ownerId:'daily-00',petId:'pet-daily-00',day:'2026-12-17',targets:null}];});
 const before=f.state();await assert.rejects(f.hub(),{code:'STORAGE_INVALID'});assert.deepEqual(f.state(),before);
});
