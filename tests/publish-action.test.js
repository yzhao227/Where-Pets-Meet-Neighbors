const test=require('node:test'),assert=require('node:assert/strict');
const api=require('../miniprogram/services/api');
function bar(t,options={}){
 const previous={wx:global.wx,Component:global.Component,getCurrentPages:global.getCurrentPages,call:api.call};let definition;const routes=[],switches=[],timers=[];
 global.Component=d=>definition=d;global.getCurrentPages=()=>[{route:options.route||'pages/community/index'}];
 global.wx={navigateTo:o=>{routes.push(o.url);o.complete?.();},switchTab:o=>{switches.push(o.url);o.complete?.();},showToast(){}};
 api.call=options.call|| (async()=>({careEnabled:false}));
 const file=require.resolve('../miniprogram/custom-tab-bar/index');delete require.cache[file];require(file);
 const instance={...definition.methods,data:structuredClone(definition.data),setData(x){Object.assign(this.data,x);}};definition.lifetimes.attached.call(instance);
 t.after(()=>{definition.lifetimes.detached.call(instance);global.wx=previous.wx;global.Component=previous.Component;global.getCurrentPages=previous.getCurrentPages;api.call=previous.call;});
 return {instance,routes,switches,definition};
}
const event=id=>({currentTarget:{dataset:{id}}});
test('message tab unread badge combines global notices and chats and formats zero and large totals',async t=>{
 let notices=0,chats=2;const calls=[];
 const {instance:b}=bar(t,{call:async(action,payload)=>{calls.push({action,payload});if(action==='bootstrap')return {mode:'demo',user:{id:'first'}};if(action==='listMessages')return {unreadCount:notices};if(action==='listConversations')return {unreadCount:chats};return {};}});
 await b.refreshUnread();assert.equal(b.data.messagesUnreadCount,2);assert.equal(b.data.messagesBadge,'2');
 notices=98;chats=3;await b.refreshUnread();assert.equal(b.data.messagesBadge,'99+');
 notices=0;chats=0;await b.refreshUnread();assert.equal(b.data.messagesBadge,'');
 assert.ok(calls.filter(x=>x.action==='listMessages'||x.action==='listConversations').every(x=>!x.payload?.query&&!x.payload?.category));
});
test('message tab hides unknown totals and never restores a stale refresh after a page read receipt',async t=>{
 let finish;const {instance:b}=bar(t,{call:async action=>action==='bootstrap'?{mode:'demo',user:{id:'first'}}:action==='listMessages'?{unreadCount:0}:new Promise(resolve=>{finish=resolve;})});
 const pending=b.refreshUnread();await new Promise(resolve=>setImmediate(resolve));
 b.updateUnread(0);finish({unreadCount:2});await pending;assert.equal(b.data.messagesBadge,'');
 for(const value of [null,undefined,-1,1.5,NaN]){b.updateUnread(value);assert.equal(b.data.messagesUnreadCount,null);assert.equal(b.data.messagesBadge,'');}
 b.updateUnread(2);assert.equal(b.data.messagesBadge,'2');
});
test('message badge refresh is discarded on hiding and a new account never inherits old unread counts',async t=>{
 let finish,account='first';const {instance:b,definition}=bar(t,{call:async action=>action==='bootstrap'?{mode:'demo',user:{id:account}}:action==='listMessages'?{unreadCount:0}:account==='first'?new Promise(resolve=>{finish=resolve;}):{unreadCount:0}});
 const pending=b.refreshUnread();await new Promise(resolve=>setImmediate(resolve));definition.pageLifetimes.hide.call(b);finish({unreadCount:9});await pending;assert.equal(b.data.messagesBadge,'');
 account='second';definition.pageLifetimes.show.call(b);await b.refreshUnread();assert.equal(b.data.messagesUnreadCount,0);
});
test('publish opens in place, toggles closed, and navigating only occurs after selecting a type',async t=>{
 const {instance:b,routes,switches}=bar(t);const selected=b.data.selected;
 await b.togglePublish();assert.equal(b.data.visible,true);assert.equal(b.data.selected,selected);assert.deepEqual(routes,[]);assert.deepEqual(switches,[]);
 b.closePublish(true);assert.equal(b.data.visible,false);await b.togglePublish();await new Promise(r=>setTimeout(r,30));b.choosePublish(event('adoption'));assert.deepEqual(routes,['/market/pages/compose/index?kind=adoption']);assert.equal(b.data.visible,false);assert.deepEqual(switches,[]);
});
test('late permission reads cannot reopen a closed layer and unrelated tabs never activate publishing',async t=>{
 let resolve;const pending=new Promise(r=>resolve=r);const {instance:b,switches,routes}=bar(t,{route:'pages/messages/index',call:()=>pending});
 const opening=b.togglePublish();b.closePublish(true);resolve({careEnabled:true});await opening;assert.equal(b.data.visible,false);assert.equal(b.data.careEnabled,false);
 b.switchTab(event('market'));assert.deepEqual(switches,['/pages/market/index']);assert.equal(routes.length,0);assert.equal(b.data.selected,'pages/messages/index','selection follows actual page show, not the requested switch');
 b.syncRoute('pages/market/index');assert.equal(b.data.selected,'pages/market/index');
});
test('unknown and admin-only choices cannot navigate; route resync dismisses the menu',async t=>{
 const {instance:b,routes}=bar(t);await b.togglePublish();b.choosePublish(event('unknown'));b.choosePublish(event('manage-events'));assert.equal(routes.length,0);
 b.syncRoute('pages/me/index');assert.equal(b.data.visible,false);assert.equal(b.data.selected,'pages/me/index');
});

test('carer application moves into the menu only when the existing care gate is enabled',async t=>{
 const {instance:b,routes}=bar(t,{call:async()=>({careEnabled:true})});await b.togglePublish();await new Promise(r=>setTimeout(r,30));
 assert.equal(b.data.choices.some(x=>x.id==='nearby'),false);assert.equal(b.data.choices.some(x=>x.id==='carer'),true);b.choosePublish(event('carer'));assert.deepEqual(routes,['/market/pages/mine/index?carer=1']);
});
