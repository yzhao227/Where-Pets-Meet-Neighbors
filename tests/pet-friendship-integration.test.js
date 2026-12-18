'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createDemoService}=require('../miniprogram/services/demo');
const {createSeed,newUser}=require('../miniprogram/data/seed');
const {createApi}=require('../miniprogram/services/api');
const consent={accepted:true,termsVersion:'2026-09-29',privacyVersion:'2026-09-29'};
test('real demo adapter commits mutual choices/chat once, rolls back storage failure and cleans account data',async()=>{
 let saved=createSeed(Date.now()),fail=false;
 for(const id of ['a','b'])saved.users.push({...newUser(id,false),verification:{status:'demo_verified'},pets:[{id:'pet-'+id,name:id,type:'dog',photo:'https://example.invalid/'+id+'.jpg',ageMonths:12}]});
 saved.currentUserId='a';
 const platform={getStorageSync:()=>structuredClone(saved),setStorageSync:(_,x)=>{if(fail)throw Error('full');saved=structuredClone(x);}};
 const service=createDemoService(platform);await service.call('bootstrap');
 for(const owner of ['a','b']){saved.currentUserId=owner;await service.call('demoVerifyIdentity',{consent});await service.call('savePetFriendCard',{petId:'pet-'+owner,expectedRevision:0,enabled:true,city:'上海',district:'徐汇',size:'small',energy:'medium',meeting:'outdoor',traits:[],note:''});}
 saved.currentUserId='a';let hub=await service.call('getPetFriendHub',{petId:'pet-a'});
 const p={petId:'pet-a',targetUserId:'b',targetPetId:'pet-b',fromVersion:hub.own.version,toVersion:hub.items[0].version,choice:'like'};
 const before=structuredClone(saved);fail=true;await assert.rejects(service.call('choosePetFriend',p),{code:'STORAGE_UNAVAILABLE'});assert.deepEqual(saved,before);fail=false;
 await service.call('choosePetFriend',p);
 await assert.rejects(service.call('openPetFriendChat',p),{code:'MATCH_REQUIRED'});
 saved.currentUserId='b';hub=await service.call('getPetFriendHub',{petId:'pet-b'});
 await service.call('choosePetFriend',{petId:'pet-b',targetUserId:'a',targetPetId:'pet-a',fromVersion:hub.own.version,toVersion:hub.items[0].version,choice:'like'});
 const chat=await service.call('openPetFriendChat',{petId:'pet-b',targetUserId:'a',targetPetId:'pet-a'});
 assert.equal(chat.conversation.kind,'direct');assert.equal(saved.chatMessages.length,0,'matching must not send a message');
 await service.call('openPetFriendChat',{petId:'pet-b',targetUserId:'a',targetPetId:'pet-a'});assert.equal(saved.conversations.length,1);
 await service.call('deleteAccount');assert.ok(saved.petFriendCards.every(x=>x.ownerId!=='b'));assert.equal(saved.petFriendChoices.length,0);
});
test('online mode fails closed and never silently writes friendship to local demo',async()=>{
 let cloud=0,writes=0;const api=createApi({cloud:{callFunction(){cloud++;}},setStorageSync(){writes++;}}, {mode:'cloud',productMode:'community',cloudEnv:'test'});
 await assert.rejects(api.call('getPetFriendHub',{petId:'x'}),{code:'FEATURE_UNAVAILABLE'});assert.equal(cloud,0);assert.equal(writes,0);
});

test('pet profile saves friendship fields atomically without opting in or overwriting a concurrent revision',async()=>{
 let state=createSeed(Date.now()),offline=false;
 const api=createDemoService({getStorageSync:()=>structuredClone(state),setStorageSync:(_,v)=>{if(offline)throw Error('disk full');state=structuredClone(v);}});
 await api.call('bootstrap');await api.call('demoVerifyIdentity',{consent});
 const ticket=await api.call('createPetUploadTicket',{extension:'jpg'});await api.call('completeUpload',{ticketId:ticket.ticketId,fileId:'wxfile://profile-test.jpg'});
 const friendship={expectedRevision:0,city:'上海',district:'莘庄',size:'small',energy:'low',meeting:'outdoor',traits:[],note:'',socialStyle:'slow',friendTypes:['dog'],friendSexes:['male','female'],friendAges:['adult','senior'],friendSizes:[],friendEnergies:[],availableTimes:['weekend-evening']};
 const input={name:'统一资料测试',type:'dog',photoTicketId:ticket.ticketId,friendship};
 const before=structuredClone(state);offline=true;await assert.rejects(api.call('savePet',input),{code:'STORAGE_UNAVAILABLE'});assert.deepEqual(state,before);offline=false;
 const result=await api.call('savePet',input),pet=result.pets[0];let hub=await api.call('getPetFriendHub',{petId:pet.id});
 assert.deepEqual(hub.own.friendSexes,['male','female']);assert.equal(hub.own.friendAges,undefined);assert.equal(hub.own.enabled,false);assert.equal(hub.own.city,'上海');assert.equal(hub.own.socialStyle,'slow');assert.deepEqual(hub.own.availableTimes,['weekend-evening']);
 await api.call('savePet',input);assert.equal((await api.call('listPets')).pets.length,1,'retry does not create a duplicate');
 await api.call('savePetFriendCard',{...hub.own,expectedRevision:hub.own.revision,enabled:true});hub=await api.call('getPetFriendHub',{petId:pet.id});
 const settings={...friendship,expectedRevision:hub.own.revision,district:'徐汇'};
 await api.call('savePet',{id:pet.id,name:pet.name,type:pet.type,friendship:settings});
 const active=await api.call('getPetFriendHub',{petId:pet.id});assert.equal(active.own.enabled,true);assert.equal(active.own.district,'徐汇');
 const latest=structuredClone(state);
 await assert.rejects(api.call('savePet',{id:pet.id,name:'不应落盘',type:pet.type,friendship:{...settings,district:'长宁'}}),{code:'STALE_PROFILE'});assert.deepEqual(state,latest);
});
