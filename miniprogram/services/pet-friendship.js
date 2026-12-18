'use strict';
const pets=require('../data/pets');
const preferences=require('../data/pet-friend-preferences');
const daily=require('./pet-friend-daily');
const READS=['getPetFriendHub','getPetFriendChatTarget'];
const WRITES=['savePetFriendCard','choosePetFriend'];
const TABLES=['petFriendCards','petFriendChoices','petFriendDays'];
const TRAITS=['慢热','亲人','活泼','安静','喜欢散步','爱追球','怕生','适合小型犬'];
function upgrade(state){let changed=false;for(const key of TABLES){if(state[key]===undefined){state[key]=[];changed=true;}else if(!Array.isArray(state[key]))throw Object.assign(Error('交友资料暂时无法读取，请保留数据后重试'),{code:'STORAGE_INVALID'});}if(state.petFriendDays.some(x=>!daily.valid(x)))throw Object.assign(Error('每日推荐记录暂时无法读取，请保留数据后重试'),{code:'STORAGE_INVALID'});return changed;}
function removeUser(state,userId){daily.remove(state,userId);state.petFriendCards=state.petFriendCards.filter(x=>x.ownerId!==userId);state.petFriendChoices=state.petFriendChoices.filter(x=>x.fromUserId!==userId&&x.toUserId!==userId);}
function dispatch(state,me,action,p,h){
 const fail=(code,message)=>{throw h.failure(code,message);};
 const active=u=>u&&!u.isEditorial&&(!u.status||u.status==='active');
 const owner=id=>state.users.find(u=>u.id===id&&active(u));
 const pet=(u,id)=>u&&pets.list(u).find(x=>x.id===id);
 const stored=(u,id)=>state.petFriendCards.find(x=>x.ownerId===u&&x.petId===id);
 const blocked=(a,b)=>h.isBlockedPair(state,a,b);
 const publicCard=(u,id)=>{const animal=pet(u,id),settings=stored(u.id,id);if(!animal||!settings||!settings.enabled||!animal.photo)return null;
  return {ownerId:u.id,petId:id,name:animal.name,type:animal.type,breed:animal.breed||'',photo:animal.photo,ageLabel:pets.ageLabel(animal,h.now()),ageMonths:pets.monthsAt(animal,h.now()),ownerName:u.nickname,
   sex:animal.sex||'unknown',neuter:animal.neuter||'unknown',...preferences.defaults(settings),
   city:settings.city,district:settings.district,size:settings.size,energy:settings.energy,meeting:settings.meeting,traits:settings.traits,note:settings.note,
   version:JSON.stringify([settings.revision,animal.name,animal.type,animal.breed,animal.birthDate,animal.ageMonths,animal.ageRecordedAt,animal.photo].concat([animal.sex,animal.neuter].some(x=>x&&x!=='unknown')?[animal.sex||'unknown',animal.neuter||'unknown']:[]))};};
 const currentPet=pet(me,p.petId);if(!currentPet)fail('NOT_FOUND','请先选择自己的宠物');
 const from=publicCard(me,p.petId);
 const choiceFor=(a,b)=>state.petFriendChoices.find(x=>x.fromUserId===a.ownerId&&x.fromPetId===a.petId&&x.toUserId===b.ownerId&&x.toPetId===b.petId&&x.fromVersion===a.version&&x.toVersion===b.version);
 const matched=(a,b)=>a&&b&&choiceFor(a,b)?.choice==='like'&&choiceFor(b,a)?.choice==='like';
 const seen=card=>state.petFriendChoices.some(x=>x.fromUserId===me.id&&x.fromPetId===p.petId&&x.toUserId===card.ownerId&&x.toPetId===card.petId);
 const allCards=()=>from?state.users.filter(u=>active(u)&&u.id!==me.id&&!blocked(me.id,u.id)).flatMap(u=>pets.list(u).map(x=>publicCard(u,x.id)).filter(Boolean)):[];
 const getDaily=all=>{const result=daily.batchFor(state,me.id,p.petId,preferences.recommend(from,all.filter(x=>!seen(x))),h.now());if(result.changed)h.dailyChanged=true;return result;};
 const target=()=>{const u=owner(p.targetUserId);if(!u||u.id===me.id||blocked(me.id,u.id))fail('NOT_FOUND','这位小伙伴暂时不可见');const c=publicCard(u,p.targetPetId);if(!c)fail('NOT_FOUND','这位小伙伴暂时不可见');return c;};
 if(action==='savePetFriendCard'){
  const old=stored(me.id,p.petId);
  if(typeof p.enabled!=='boolean')fail('INVALID_INPUT','请选择是否开启交友');
  const text=(value,max,label,required=false)=>{if(typeof value!=='string'||Array.from(value.trim()).length>max||required&&!value.trim())fail('INVALID_INPUT','请填写有效的'+label);return value.trim();};
  let fields={};
  if(p.enabled||p.saveDraft===true){
   if(p.enabled&&!currentPet.photo)fail('PHOTO_REQUIRED','先为这只宠物添加一张真实照片');
   if(!['small','medium','large','unknown'].includes(p.size)||!['low','medium','high'].includes(p.energy)||!['outdoor','online'].includes(p.meeting))fail('INVALID_INPUT','请选择相处偏好');
   if(!Array.isArray(p.traits)||p.traits.length>4||p.traits.some(x=>!TRAITS.includes(x)))fail('INVALID_INPUT','最多选择4个性格标签');
   fields={...preferences.validate(p,old,fail),city:text(p.city,20,'公开城市',p.enabled),district:text(p.district,20,'公开区域'),size:p.size,energy:p.energy,meeting:p.meeting,traits:[...new Set(p.traits)],note:text(p.note,120,'相处介绍')};
  }
  const same=old&&old.enabled===p.enabled&&Object.entries(fields).every(([key,value])=>JSON.stringify(old[key])===JSON.stringify(value));
  if(same&&(old.revision===p.expectedRevision||p.saveDraft===true&&old.revision===p.expectedRevision+1))return {saved:true};
  if((old?.revision||0)!==p.expectedRevision)fail('STALE_PROFILE','资料已变化，请重新打开后保存');
  const record={...old,...fields,ownerId:me.id,petId:p.petId,enabled:p.enabled,revision:(old?.revision||0)+1};
  if(old)Object.assign(old,record);else state.petFriendCards.push(record);
  return {saved:true};
 }
 if(action==='getPetFriendHub'){
  const settings=stored(me.id,p.petId);
  const all=allCards();
  const filters=p.filters||{};
  const matches=all.filter(x=>matched(from,x));
  const recommendation=from?getDaily(all):null;
  const items=(recommendation?recommendation.items:[]).filter(x=>
   (!filters.district||[x.city,x.district].filter(Boolean).join(' · ')===filters.district)&&(!filters.type||x.type===filters.type)&&
   (!filters.size||x.size===filters.size)&&(!filters.energy||x.energy===filters.energy)&&(!filters.meeting||x.meeting===filters.meeting)&&
   (!filters.age||x.ageMonths!==null&&(filters.age==='young'?x.ageMonths<12:filters.age==='adult'?x.ageMonths>=12&&x.ageMonths<84:filters.age==='senior'?x.ageMonths>=84:false)));
  return {selectedPetId:p.petId,pets:pets.list(me).map(x=>({id:x.id,name:x.name,photo:x.photo||'',type:x.type})),own:{petId:p.petId,name:currentPet.name,sex:currentPet.sex||'unknown',neuter:currentPet.neuter||'unknown',photo:currentPet.photo||'',enabled:false,revision:0,...settings,version:from?.version||''},items,matches,
   daily:recommendation?{day:recommendation.batch.day,limit:daily.LIMIT,total:recommendation.batch.targets.length,chosen:recommendation.batch.targets.filter(seen).length,remaining:recommendation.items.length,exhausted:recommendation.batch.targets.filter(seen).length>=daily.LIMIT,refreshAt:Date.parse(recommendation.batch.day+'T00:00:00+08:00')+daily.DAY}:null,
   districts:[...new Set(all.map(x=>[x.city,x.district].filter(Boolean).join(' · ')))],mode:'demo'};
 }
 if(!from)fail('NOT_FOUND','请先开启这只宠物的交友资料');
 if(action==='choosePetFriend'){
  const to=target();if(p.fromVersion!==from.version||p.toVersion!==to.version)fail('STALE_PROFILE','资料有更新，请刷新后再选择');
  if(!preferences.mutual(from,to))fail('PREFERENCES_CHANGED','朋友偏好已变化，请刷新后再选择');
  if(!['like','skip'].includes(p.choice))fail('INVALID_INPUT','请选择想认识或暂时跳过');
  const previous=choiceFor(from,to);
  if(previous){if(previous.choice!==p.choice)fail('STALE_CHOICE','已经记录这次选择，请继续认识其他小伙伴');return {choiceId:previous.id,matched:matched(from,to)};}
  if(seen(to))fail('STALE_CHOICE','已经记录过对这只宠物的选择');
  const old=state.petFriendDays.find(x=>x.ownerId===me.id&&x.petId===p.petId),day=[daily.dayKey(h.now()),old?.day||''].sort().pop();
  if(p.recommendationDay!==undefined&&p.recommendationDay!==day)fail('DAILY_BATCH_CHANGED','今天的推荐已更新，请重新查看');
  const recommendation=getDaily(allCards());
  if(!recommendation.items.some(x=>x.ownerId===to.ownerId&&x.petId===to.petId))fail('DAILY_RECOMMENDATION_REQUIRED','请选择今日推荐中的小伙伴，明天会更新推荐');
  const record={id:h.id(state,'pet-choice'),fromUserId:me.id,fromPetId:p.petId,toUserId:to.ownerId,toPetId:to.petId,fromVersion:from.version,toVersion:to.version,choice:p.choice,createdAt:h.now()};
  state.petFriendChoices.push(record);return {choiceId:record.id,matched:matched(from,to)};
 }
 if(action==='getPetFriendChatTarget'){
  const to=target();if(!matched(from,to))fail('MATCH_REQUIRED','双方都想认识后，才能从这里开启聊天');return {targetId:to.ownerId};
 }
 fail('UNKNOWN_ACTION','暂不支持这个交友操作');
}
module.exports={READS,WRITES,TABLES,TRAITS,upgrade,removeUser,dispatch,handles:action=>READS.includes(action)||WRITES.includes(action)};
