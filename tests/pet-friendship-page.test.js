'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {createRequire}=require('node:module');
const file=require.resolve('../miniprogram/friendship/controller');
function fixture(){
 let definition;const calls=[],toasts=[],routes=[];let fail=false,pending=null;
 const pet={id:'mine',name:'豆豆',type:'dog',photo:'/photo.jpg'};
 const card={ownerId:'b',petId:'b1',name:'团团',type:'dog',traits:[],photo:'/photo.jpg',version:'b1'};
 let choices=0;
 const shared={register:d=>definition=d,safe:(p,x)=>{if(!p._closed)Object.assign(p.data,x);},toast:x=>toasts.push(x),choose:async()=>0,go:x=>routes.push(x),
  async action(p,fn){if(p.data.busy)return;p.data.busy=true;try{return await fn();}catch(e){toasts.push(e.message);}finally{p.data.busy=false;}},
  api:{async call(action,payload){calls.push({action,payload});if(action==='bootstrap')return {mode:'demo',user:{pets:[pet]}};
   if(action==='getPetFriendHub'){if(pending)return pending;return {selectedPetId:'mine',pets:[pet],own:{name:'豆豆',version:'a1',enabled:true},items:choices?[]:[card],matches:[],undoId:choices?'c1':''};}
   if(action==='choosePetFriend'){if(fail)throw Error('存储失败');choices++;return {matched:false};}
   if(action==='undoPetFriendChoice'){choices=0;return {undone:true};}
   throw Error(action);}}
 };
 const module={exports:{}};
 vm.runInNewContext(fs.readFileSync(file,'utf8'),{module,require:id=>id==='../pages/_shared'?shared:createRequire(file)(id),Date,console});
 definition=module.exports;
 const page={...definition,data:structuredClone(definition.data)};
 return {page,calls,toasts,routes,setFail:x=>fail=x,setPending:x=>pending=x};
}
const touch=(x,y,phase='touches')=>({[phase]:[{clientX:x,clientY:y}]});
test('horizontal choice, vertical scroll, cancel and failed storage preserve the correct card',async()=>{
 const f=fixture(),p=f.page;await p.onShow();
 p.touchStart(touch(0,0));p.touchMove(touch(5,80));await p.touchEnd(touch(100,90,'changedTouches'));assert.equal(f.calls.filter(x=>x.action==='choosePetFriend').length,0);
 p.touchStart(touch(0,0));p.touchMove(touch(100,4));p.touchCancel();await p.touchEnd(touch(120,4,'changedTouches'));assert.equal(p.data.card.name,'团团');
 f.setFail(true);p.touchStart(touch(0,0));p.touchMove(touch(100,4));await p.touchEnd(touch(100,4,'changedTouches'));assert.equal(p.data.card.name,'团团');assert.equal(p.data.dragX,0);assert.deepEqual(f.toasts,['存储失败']);
 f.setFail(false);p.touchStart(touch(0,0));p.touchMove(touch(-100,4));await p.touchEnd(touch(-100,4,'changedTouches'));assert.equal(p.data.card,null);assert.equal(f.calls.filter(x=>x.action==='choosePetFriend').at(-1).payload.choice,'skip');
 await p.undo();assert.equal(p.data.card.name,'团团');
});
test('duplicate taps serialize, hidden loads do not replace state, and gestures are cancelled on hide',async()=>{
 const f=fixture(),p=f.page;await p.onShow();await Promise.all([p.like(),p.like()]);assert.equal(f.calls.filter(x=>x.action==='choosePetFriend').length,1);
 await p.undo();let resolve;f.setPending(new Promise(r=>resolve=r));const loading=p.refresh();await new Promise(r=>setImmediate(r));p.onHide();resolve({items:[],pets:[],own:null,selectedPetId:'stale',matches:[]});await loading;assert.equal(p.data.selectedPetId,'mine');assert.equal(p._gesture,null);
});
test('a newer hub refresh wins over an older response and preserves the selected pet',async()=>{
 const f=fixture(),p=f.page;await p.onShow();let resolve;f.setPending(new Promise(r=>resolve=r));const old=p.refresh();await new Promise(r=>setImmediate(r));f.setPending(null);await p.refresh();resolve({items:[],pets:[],own:null,selectedPetId:'old-pet',matches:[]});await old;assert.equal(p.data.selectedPetId,'mine');assert.equal(p.data.card.name,'团团');
});
