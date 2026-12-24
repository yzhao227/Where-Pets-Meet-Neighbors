'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {createRequire}=require('node:module');
const file=require.resolve('../miniprogram/friendship/controller');
function fixture(preview=false,deferAnimation=false){
 const animations=[];
 let definition;const calls=[],toasts=[],routes=[],updates=[];let fail=false,pending=null,daily=null,boot={mode:'demo',user:{pets:[{id:'mine',name:'豆豆',type:'dog',photo:'/photo.jpg'}]}};
 const pet={id:'mine',name:'豆豆',type:'dog',photo:'/photo.jpg'};
 const card={ownerId:'b',petId:'b1',name:'团团',type:'dog',traits:[],photo:'/photo.jpg',version:'b1'};
 let choices=0;
 const shared={register:d=>definition=d,safe:(p,x)=>{updates.push(x);if(!p._closed)Object.assign(p.data,x);},toast:x=>toasts.push(x),choose:async()=>0,go:x=>routes.push(x),
  async action(p,fn){if(p.data.busy)return;p.data.busy=true;try{return await fn();}catch(e){toasts.push(e.message);}finally{p.data.busy=false;}},
  api:{async call(action,payload){calls.push({action,payload});if(action==='bootstrap'){if(boot instanceof Error)throw boot;return boot;}
   if(action==='getPetFriendHub'){if(pending)return pending;return {daily,selectedPetId:'mine',pets:[pet],own:{name:'豆豆',version:'a1',enabled:true},items:choices?[]:[card],matches:[]};}
   if(action==='choosePetFriend'){if(fail)throw typeof fail==='object'?fail:Error('存储失败');choices++;return {matched:false};}
   throw Error(action);}}
 };
 const module={exports:{}};
 vm.runInNewContext(fs.readFileSync(file,'utf8'),{module,wx:{__preview:preview},require:id=>id==='../pages/_shared'?shared:createRequire(file)(id),Date,console,setTimeout:fn=>deferAnimation?animations.push(fn):setImmediate(fn)});
 definition=module.exports;
 const page={...definition,data:structuredClone(definition.data)};
 return {page,calls,toasts,routes,updates,finishAnimation:()=>animations.shift()?.(),setBoot:x=>boot=x,setFail:x=>fail=x,setPending:x=>pending=x,setDaily:x=>daily=x};
}
const touch=(x,y,phase='touches')=>({[phase]:[{clientX:x,clientY:y}]});
test('horizontal choice, vertical scroll, cancel and failed storage preserve the correct card',async()=>{
 const f=fixture(),p=f.page;await p.onShow();
 p.touchStart(touch(0,0));p.touchMove(touch(5,80));await p.touchEnd(touch(100,90,'changedTouches'));assert.equal(f.calls.filter(x=>x.action==='choosePetFriend').length,0);
 p.touchStart(touch(0,0));p.touchMove(touch(100,4));p.touchCancel();await p.touchEnd(touch(120,4,'changedTouches'));assert.equal(p.data.card.name,'团团');
 f.setFail(true);p.touchStart(touch(0,0));p.touchMove(touch(100,4));await p.touchEnd(touch(100,4,'changedTouches'));assert.equal(p.data.card.name,'团团');assert.equal(p.data.dragX,0);assert.deepEqual(f.toasts,['存储失败']);
 f.setFail(false);p.touchStart(touch(0,0));p.touchMove(touch(-100,4));await p.touchEnd(touch(-100,4,'changedTouches'));assert.equal(p.data.card,null);assert.equal(f.calls.filter(x=>x.action==='choosePetFriend').at(-1).payload.choice,'skip');
 assert.equal(p.undo,undefined);assert.equal('undoId' in p.data,false);
});
test('duplicate taps serialize, hidden loads do not replace state, and gestures are cancelled on hide',async()=>{
 const f=fixture(),p=f.page;await p.onShow();await Promise.all([p.like(),p.like()]);assert.equal(f.calls.filter(x=>x.action==='choosePetFriend').length,1);
 let resolve;f.setPending(new Promise(r=>resolve=r));const loading=p.refresh();await new Promise(r=>setImmediate(r));p.onHide();resolve({items:[],pets:[],own:null,selectedPetId:'stale',matches:[]});await loading;assert.equal(p.data.selectedPetId,'mine');assert.equal(p._gesture,null);
});
test('a newer hub refresh wins over an older response and preserves the selected pet',async()=>{
 const f=fixture(),p=f.page;await p.onShow();let resolve;f.setPending(new Promise(r=>resolve=r));const old=p.refresh();await new Promise(r=>setImmediate(r));f.setPending(null);await p.refresh();resolve({items:[],pets:[],own:null,selectedPetId:'old-pet',matches:[]});await old;assert.equal(p.data.selectedPetId,'mine');assert.equal(p.data.card.name,'团团');
});

test('new fields support multi-selection and unrestricted reset without mutating a saved card',async()=>{
 const f=fixture(),p=f.page;await p.onShow();p.showSettings();
 assert.deepEqual(Array.from(p.data.draft.friendTypes),[]);
 const pick=(key,value)=>p.pickPreference({currentTarget:{dataset:{key,value}}});
 pick('friendTypes','dog');pick('friendTypes','cat');pick('availableTimes','weekend-afternoon');
 assert.deepEqual(Array.from(p.data.draft.friendTypes),['dog','cat']);assert.equal(p.data.draft.availableTimes[0],'weekend-afternoon');
 pick('friendTypes','');assert.equal(p.data.draft.friendTypes.length,0);
 pick('friendTypes','dragon');assert.equal(p.data.draft.friendTypes.length,0);
 assert.equal(p.data.own.friendTypes,undefined);assert.ok(p.data.groups.some(x=>x.key==='socialStyle'));
 p.showFilters();pick('friendTypes','dog');assert.equal(p.data.draft.friendTypes.length,0);
});

test('stationary card taps do not redraw away the click target at touchend',async()=>{
 const f=fixture(),p=f.page;await p.onShow();const before=f.updates.length;
 p.touchStart(touch(40,50));p.touchEnd(touch(40,50,'changedTouches'));
 assert.equal(f.updates.length,before,'no drag state changed, so keep the pending click target');
 p.showDetails();assert.equal(p.data.sheet,'details');
});

test('left and right swipe thresholds submit exactly one skip or like; shorter gestures keep the card',async()=>{
 for(const dx of [-70,-69,0,69,70]){
  const f=fixture(),p=f.page;await p.onShow();
  p.touchStart(touch(100,100));p.touchMove(touch(100+dx,102));await p.touchEnd(touch(100+dx,102,'changedTouches'));
  const choices=f.calls.filter(x=>x.action==='choosePetFriend');
  if(Math.abs(dx)<70){assert.equal(choices.length,0);assert.equal(p.data.card.name,'团团');}
  else {assert.equal(choices.length,1);assert.equal(choices[0].payload.choice,dx>0?'like':'skip');assert.equal(p.data.card,null);await p.touchEnd(touch(100+dx,102,'changedTouches'));assert.equal(f.calls.filter(x=>x.action==='choosePetFriend').length,1);}
  assert.equal(p.data.dragX,0);
 }
});


test('daily summary and exhausted state are shown and stale midnight swipes refresh before retry',async()=>{
 const f=fixture(),p=f.page;f.setDaily({day:'2026-12-17',limit:20,total:20,chosen:0,remaining:20,exhausted:false});await p.onShow();
 assert.equal(p.data.dailySummary,'今日推荐 20 位 · 待认识 20 位');
 f.setDaily({day:'2026-12-18',limit:20,total:12,chosen:0,remaining:12,exhausted:false});f.setFail(Object.assign(Error('今天的推荐已更新'),{code:'DAILY_BATCH_CHANGED'}));
 await p.like();assert.equal(f.calls.find(x=>x.action==='choosePetFriend').payload.recommendationDay,'2026-12-17');assert.equal(p.data.daily.day,'2026-12-18');assert.equal(p.data.card.name,'团团');
 assert.equal(p.data.dailySummary,'今日推荐 12 位 · 待认识 12 位');
 f.setDaily({day:'2026-12-18',limit:20,total:20,chosen:20,remaining:0,exhausted:true});await p.refresh();assert.equal(p.data.emptyTitle,'今天的20位小伙伴已看完');assert.match(p.data.emptyNote,/明天/);
});


test('preview trial swipes without registration or API writes and exits back to real state',async()=>{
 const f=fixture(true),p=f.page;await p.onShow();const count=f.calls.length;
 p.startTrial();assert.equal(p.data.trial,true);assert.ok(p.data.card);const first=p.data.card.petId;
 p.touchStart(touch(200,100));await p.touchEnd(touch(100,102,'changedTouches'));
 assert.notEqual(p.data.card.petId,first);assert.equal(p.data.trialLikes,0);
 p._choiceUntil=0;p.touchStart(touch(100,100));await p.touchEnd(touch(200,102,'changedTouches'));
 assert.equal(p.data.trialLikes,1);assert.equal(f.calls.length,count);
 p.saveSettings();p.chat({});p.editPet();assert.equal(f.calls.length,count);assert.equal(f.routes.length,0);
 p.startTrial();assert.equal(p.data.trialLikes,0);assert.notEqual(p.data.card.petId,first);
 await p.exitTrial();assert.equal(p.data.trial,false);assert.equal(p.data.card.name,'团团');
 assert.equal(f.calls.filter(x=>x.action==='choosePetFriend').length,0);
});
test('trial entry is available on native clients and trial survives hide but is discarded on unload',async()=>{
 const real=fixture();await real.page.onShow();real.page.startTrial();assert.equal(real.page.data.trial,true);
 const f=fixture(true);await f.page.onShow();f.page.startTrial();f.page.onHide();assert.equal(f.page.data.trial,true);f.page.onUnload();assert.equal(f.page.data.trial,false);assert.equal(f.page._trial,null);
});

test('swipe exit animates the original card, locks duplicate taps and cancels writes after hide',async()=>{
 for(const choice of ['skip','like']){
  const f=fixture(false,true),p=f.page;await p.onShow();
  const task=p.choose(choice);assert.equal(p.data.swipeChoice,choice);assert.equal(p.data.card.name,'团团');assert.equal(p.data.busy,true);
  await p.choose(choice);assert.equal(f.calls.filter(x=>x.action==='choosePetFriend').length,0);
  f.finishAnimation();await task;
  assert.equal(f.calls.filter(x=>x.action==='choosePetFriend').length,1);assert.equal(p.data.swipeChoice,'');assert.equal(p.data.card,null);
 }
 const f=fixture(false,true),p=f.page;await p.onShow();const task=p.like();p.onHide();f.finishAnimation();await task;
 assert.equal(f.calls.filter(x=>x.action==='choosePetFriend').length,0);assert.equal(p.data.swipeChoice,'');
});

test('embedded Home keeps swipe state values and maps both button and drag choices to the correct classes',()=>{
 const markup=fs.readFileSync(require.resolve('../miniprogram/pages/community/index.wxml'),'utf8');
 const card=markup.match(/class="pf-pet-card {{([^}]+)}}"/)[1];
 const stamp=markup.match(/class="pf-swipe-stamp {{([^}]+)}}"/)[1];
 for(const swipeChoice of ['skip','like']){
  const friendship={swipeChoice,dragX:0};
  assert.equal(vm.runInNewContext(card,{friendship}),swipeChoice==='like'?'pf-swipe-right':'pf-swipe-left');
  assert.equal(vm.runInNewContext(stamp,{friendship}),swipeChoice==='like'?'pf-stamp-like':'pf-stamp-skip');
 }
 assert.equal(vm.runInNewContext(stamp,{friendship:{swipeChoice:'',dragX:90}}),'pf-stamp-like');
 assert.equal(vm.runInNewContext(stamp,{friendship:{swipeChoice:'',dragX:-90}}),'pf-stamp-skip');
});


test('trial likes appear in new friends, survive tab switches and open the chosen profile without chat writes',async()=>{
 const f=fixture(true),p=f.page;await p.onShow();p.startTrial();const liked=p.data.card,callCount=f.calls.length;
 await p.like();assert.equal(p.data.matches.length,1);assert.equal(p.data.matches[0].petId,liked.petId);
 p.showMatches();assert.equal(p.data.sheet,'matches');const next=p.data.card;
 p.chat({currentTarget:{dataset:{pet:liked.petId,owner:liked.ownerId}}});assert.equal(p.data.sheet,'details');assert.equal(p.data.detailCard.petId,liked.petId);assert.equal(p.data.card,next);
 p.backToTrialFriends();assert.equal(p.data.sheet,'matches');p.onHide();await p.onShow();p.showMatches();assert.equal(p.data.matches[0].petId,liked.petId);assert.equal(f.calls.length,callCount);assert.equal(f.routes.length,0);
 p.closeSheet();p._choiceUntil=0;await p.skip();assert.equal(p.data.matches.length,1);
 p.startTrial();assert.equal(p.data.matches.length,0);await p.exitTrial();assert.equal(p.data.trial,false);assert.equal(p.data.matches.length,0);
});


test('guests, cloud users and failed bootstrap can all try without profile or friendship writes',async()=>{
 for(const boot of [{mode:'demo',user:{pets:[]}},{mode:'cloud',user:null},Error('网络不可用')]){
  const f=fixture(),p=f.page;f.setBoot(boot);await p.onShow();p.startTrial();
  assert.equal(p.data.trial,true);assert.ok(p.data.card);
  const count=f.calls.length;await p.like();p.showMatches();
  p.chat({currentTarget:{dataset:{pet:p.data.matches[0].petId,owner:p.data.matches[0].ownerId}}});
  assert.equal(p.data.sheet,'details');assert.equal(f.calls.length,count);
  assert.equal(f.calls.filter(x=>x.action==='getPetFriendHub').length,0);
  p.closeSheet();p.startTrial();assert.equal(p.data.matches.length,0);
 }
});

test('trial can start during bootstrap and ignores its late response',async()=>{
 const f=fixture(),p=f.page;let resolve;f.setBoot(new Promise(r=>resolve=r));
 const loading=p.onShow();p.startTrial();assert.equal(p.data.trial,true);
 const card=p.data.card;resolve({mode:'demo',user:{pets:[]}});await loading;
 assert.equal(p.data.card,card);assert.equal(p.data.loading,false);assert.equal(p.data.error,'');
 assert.equal(f.calls.length,1);
});

test('trial profile entry is explicit, keeps choices when returning, and is disabled during swipes',async()=>{
 const f=fixture(),p=f.page;await p.onShow();p.startTrial();await p.like();
 const count=f.calls.length,card=p.data.card;
 p.data.busy=true;p.joinFromTrial();assert.equal(f.routes.length,0);p.data.busy=false;
 p.joinFromTrial();assert.deepEqual(f.routes,['/pages/profile/index?section=pets']);assert.equal(f.calls.length,count);
 p.onHide();await p.onShow();assert.equal(p.data.card,card);assert.equal(p.data.matches.length,1);
});


test('restarting early reserves all five cards and exit/reentry keeps the ten-round history',async()=>{
 const f=fixture(),p=f.page;await p.onShow();const rounds=[];
 for(let n=0;n<15;n++){
  p.startTrial();assert.equal(p.data.items.length,5);
  const previous=rounds.slice(-10).flat();
  for(const card of p.data.items)assert.ok(!previous.includes(card.petId));
  rounds.push(p.data.items.map(x=>x.petId));
  if(n%2===0)await p.exitTrial();
 }
 await p.exitTrial();p.onUnload();const next=fixture();await next.page.onShow();next.page.startTrial();
 for(const card of next.page.data.items)assert.ok(!rounds.slice(-10).flat().includes(card.petId));
});
test('entry warms the actual next round; swiping preloads only the next two images',async()=>{
 const f=fixture(),p=f.page;f.setBoot({mode:'demo',user:{pets:[]}});await p.onShow();
 const warmed=Array.from(p.data.preloadPhotos);assert.equal(warmed.length,2);p.startTrial();
 assert.equal(p.data.card.photo,warmed[0]);assert.deepEqual(Array.from(p.data.preloadPhotos),p.data.items.slice(1,3).map(x=>x.photo));
 await p.like();assert.deepEqual(Array.from(p.data.preloadPhotos),p.data.items.slice(1,3).map(x=>x.photo));
 p.imageError({currentTarget:{dataset:{photo:'previous-card'}}});assert.equal(p.data.imageFailed,false);
 p.imageError({currentTarget:{dataset:{photo:p.data.card.photo}}});assert.equal(p.data.imageFailed,true);
});
test('only fully loaded current photos appear; late load and error events cannot affect the next pet',async()=>{
 const f=fixture(),p=f.page;await p.onShow();p.startTrial();const first=p.data.card.photo;
 assert.equal(p.data.imageReady,false);
 p.imageLoaded({currentTarget:{dataset:{photo:'old-image'}}});assert.equal(p.data.imageReady,false);
 p.imageLoaded({currentTarget:{dataset:{photo:first}}});assert.equal(p.data.imageReady,true);
 await p.like();assert.equal(p.data.imageReady,false);
 p.imageLoaded({currentTarget:{dataset:{photo:first}}});assert.equal(p.data.imageReady,false);
 p.imageError({currentTarget:{dataset:{photo:first}}});assert.equal(p.data.imageFailed,false);
 p.imageError({currentTarget:{dataset:{photo:p.data.card.photo}}});assert.equal(p.data.imageFailed,true);
});
test('an earlier preload cannot expose a new image; refreshing the same loaded card preserves visibility',async()=>{
 const f=fixture(),p=f.page;await p.onShow();
 p.imageLoaded({currentTarget:{dataset:{photo:p.data.card.photo}}});await p.refresh();assert.equal(p.data.imageReady,true);
 p.startTrial();const next=p.data.items[1].photo;
 p.imageLoaded({currentTarget:{dataset:{photo:next}}});assert.equal(p.data.imageReady,false);
 await p.like();assert.equal(p.data.imageReady,false);
 p.imageLoaded({currentTarget:{dataset:{photo:next}}});assert.equal(p.data.imageReady,true);
});

test('ordinary filters hide advanced fields and discard stale selections while preserving pet attributes',async()=>{
 const f=fixture(),p=f.page;await p.onShow();
 p.data.filters={type:'dog',breed:'柯基',size:'large',energy:'high'};
 p.showFilters();assert.deepEqual(Array.from(p.data.groups,x=>x.key),['district','type','age','meeting']);
 await p.applyFilters();assert.equal(p.data.filterCount,1);
 assert.deepEqual(JSON.parse(JSON.stringify(f.calls.filter(x=>x.action==='getPetFriendHub').at(-1).payload.filters)),{type:'dog'});
 p.showSettings();assert.ok(p.data.groups.some(x=>x.key==='size'));assert.ok(p.data.groups.some(x=>x.key==='energy'));
 assert.ok(p.data.preferenceGroups.every(x=>!['friendSizes','friendEnergies'].includes(x.key)));
});
