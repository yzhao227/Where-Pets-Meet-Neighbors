'use strict';
const LIMIT=20,DAY=86400000;
const dayKey=now=>new Date(now+8*3600000).toISOString().slice(0,10);
const key=card=>JSON.stringify([card.ownerId,card.petId]);
function batchFor(state,ownerId,petId,candidates,now){
 let changed=false,batch=state.petFriendDays.find(x=>x.ownerId===ownerId&&x.petId===petId);
 const today=dayKey(now),day=batch&&batch.day>today?batch.day:today;
 if(!batch||batch.day!==day){
  const targets=[],seen=new Set();
  for(const choice of state.petFriendChoices){
   if(choice.fromUserId!==ownerId||choice.fromPetId!==petId||!Number.isFinite(choice.createdAt)||dayKey(choice.createdAt)!==day)continue;
   const card={ownerId:choice.toUserId,petId:choice.toPetId};if(!seen.has(key(card))&&targets.length<LIMIT){seen.add(key(card));targets.push(card);}
  }
  batch={ownerId,petId,day,targets};
  state.petFriendDays=state.petFriendDays.filter(x=>x.ownerId!==ownerId||x.petId!==petId).concat(batch);changed=true;
 }
 const assigned=new Set(batch.targets.map(key));
 for(const card of candidates){
  if(batch.targets.length>=LIMIT)break;
  if(!assigned.has(key(card))){batch.targets.push({ownerId:card.ownerId,petId:card.petId});assigned.add(key(card));changed=true;}
 }
 return {batch,changed,items:candidates.filter(card=>assigned.has(key(card)))};
}
function valid(batch){
 return batch&&typeof batch.ownerId==='string'&&typeof batch.petId==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(batch.day)&&Array.isArray(batch.targets)&&batch.targets.length<=LIMIT&&batch.targets.every(x=>x&&typeof x.ownerId==='string'&&typeof x.petId==='string');
}
function remove(state,userId,petId){
 const owns=x=>x.ownerId===userId&&(!petId||x.petId===petId);
 state.petFriendDays=state.petFriendDays.filter(x=>!owns(x));
 // Retain an anonymous occupied slot so deleting a target cannot refill a full day.
 for(const batch of state.petFriendDays)batch.targets=batch.targets.map(x=>owns(x)?{ownerId:'',petId:''}:x);
}
module.exports={LIMIT,DAY,dayKey,batchFor,remove,valid};
