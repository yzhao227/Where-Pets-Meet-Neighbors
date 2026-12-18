'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const {createService,idFor}=require('../cloudfunctions/community/service');
const {createSqliteRepository}=require('./helpers/sqlite-repository');
const {ACCOUNTS,EPOCH,CONSENT}=require('./helpers/acceptance-accounts');
const O='qa-owner',A='qa-adopter',C='qa-carer',V='qa-viewer',R='qa-reviewer-a',U='qa-unverified';
// Local test transport, never shipped. These sessions model independent actors,
// not WeChat authentication. Real CloudBase, phone/media checks remain untested.
async function fixture(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pet-qa-http-')),filename=path.join(dir,'qa.sqlite');
 let repo=createSqliteRepository(filename),service,serial=0,requests=0;
 const boot=()=>createService({repository:repo,now:()=>EPOCH,randomId:()=>String(++serial).padStart(24,'0'),adminOpenids:ACCOUNTS.filter(a=>a.admin).map(a=>a.id),
  runtimeConfig:{name:'隔离多账号验收团队',contact:'qa@example.invalid',retention:'合成测试数据仅存在临时数据库中，运行结束即清理。',policyApproved:true},
  phoneVerifier:{enabled:true,verifyCode:async code=>{if(!code.startsWith('synthetic-proof-'))throw Error('Synthetic proof required');return {phoneKey:'ph_'+crypto.createHash('sha256').update(code).digest('hex'),maskedPhone:'+86 138****0000'};}},
  moderateText:async value=>{if(value.includes('QA_REJECT'))throw Object.assign(Error('Synthetic moderation rejection'),{code:'CONTENT_REJECTED'});},
  storage:{enabled:true,privateMediaEnabled:true,remove:async()=>{},resolvePostMedia:async files=>Object.fromEntries(files.map(file=>[file,'https://media.example.invalid/'+encodeURIComponent(file)]))}
 });
 service=boot();
 const sessions=new Map(ACCOUNTS.map(a=>[crypto.randomUUID(),a.id]));
 const tokenFor=who=>[...sessions].find(([,id])=>id===who)?.[0];
 const server=http.createServer(async(req,res)=>{
  res.setHeader('Content-Type','application/json');
  try{
   const who=sessions.get((req.headers.authorization||'').replace(/^Bearer /,''));
   if(!who){res.statusCode=401;res.end(JSON.stringify({error:{code:'QA_SESSION_REQUIRED'}}));return;}
   let raw='';for await(const part of req){raw+=part;if(raw.length>65536)throw Error('Payload too large');}
   const {action,payload={}}=JSON.parse(raw);requests++;
   const value=await service.handle(action,payload,{openid:who});res.end(JSON.stringify({value}));
  }catch(e){res.statusCode=400;res.end(JSON.stringify({error:{code:e.code||'QA_TRANSPORT_ERROR',message:e.message}}));}
 });
 t.after(async()=>{await new Promise(resolve=>server.listening?server.close(resolve):resolve());await repo.close();fs.rmSync(dir,{recursive:true,force:true});});
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 const url='http://127.0.0.1:'+server.address().port;
 const request=async(token,action,payload={})=>{
  const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({action,payload}),signal:AbortSignal.timeout(10000)});
  const body=await response.json();if(body.error)throw Object.assign(Error(body.error.message||body.error.code),{code:body.error.code});return body.value;
 };
 const client=who=>(action,p={})=>request(tokenFor(who),action,p);
 const clients=Object.fromEntries(ACCOUNTS.map(a=>[a.id,client(a.id)]));
 await clients[R]('initialize',{city:'隔离测试城市',areas:['合成公共公园'],contact:'qa@example.invalid'});
 for(const a of ACCOUNTS){await clients[a.id]('bootstrap');if(!a.unverified){await clients[a.id]('verifyPhone',{code:'synthetic-proof-'+a.id,consent:CONSENT});await clients[a.id]('updateProfile',{nickname:a.name,publicProfile:true});}}
 return {clients,request,uid:idFor,photo:async(who,key)=>repo.set('uploads',key,{ownerId:idFor(who),userId:idFor(who),status:'complete',fileId:'cloud://qa-fixture/'+key}),
  restart:async()=>{await repo.close();repo=createSqliteRepository(filename);service=boot();},requests:()=>requests};
}

test('QA-HTTP-01 independent sessions exchange posts/comments/notifications and data survives database reopen',async t=>{
 const f=await fixture(t),o=f.clients[O],a=f.clients[A],v=f.clients[V];
 await o('joinCircle',{id:'neighbors',join:true});
 const post=(await o('createPost',{circleId:'neighbors',text:'QA共享数据库的宠物日常',images:[]})).post;
 assert.ok((await a('listPosts')).items.some(x=>x.id===post.id));
 await a('addComment',{targetType:'post',targetId:post.id,text:'QA另一会话的评论'});await a('likePost',{id:post.id,like:true});
 assert.equal((await o('getPost',{id:post.id})).post.likeCount,1);
 assert.ok((await o('listMessages')).items.some(x=>x.targetId===post.id));
 await f.restart();
 const loaded=await v('getPost',{id:post.id});assert.equal(loaded.post.likeCount,1);assert.equal(loaded.comments.length,1);
 assert.doesNotMatch(JSON.stringify(loaded),/phoneKey|maskedPhone|synthetic-proof/);
 await o('setPostVisibility',{id:post.id,visibility:'private'});
 await assert.rejects(a('getPost',{id:post.id}),{code:'NOT_FOUND'});
 t.diagnostic('HTTP requests='+f.requests()+'; actual loopback sockets and temporary SQLite restart; external identity/moderation are stubs.');
});

test('QA-HTTP-02 two sessions race opening/sending chats; duplicate request IDs do not duplicate messages',async t=>{
 const f=await fixture(t),o=f.clients[O],a=f.clients[A],v=f.clients[V];
 const opened=await Promise.all([o('openDirectChat',{targetId:f.uid(A)}),a('openDirectChat',{targetId:f.uid(O)})]);
 const id=opened[0].conversation.id;assert.equal(opened[1].conversation.id,id);
 const payload={conversationId:id,text:'QA并发消息',requestId:'qa-same-request'};
 const sent=await Promise.all([o('sendChatMessage',payload),o('sendChatMessage',payload)]);assert.equal(sent[0].message.id,sent[1].message.id);
 await assert.rejects(o('sendChatMessage',{...payload,text:'同请求号不同内容'}),{code:'IDEMPOTENCY_CONFLICT'});
 await a('sendChatMessage',{conversationId:id,text:'QA另一端回复',requestId:'qa-reply-request'});
 let read=await a('getChatMessages',{conversationId:id});assert.equal(read.items.length,2);assert.equal(read.conversation.unreadCount,1);
 await a('readConversation',{conversationId:id,throughSeq:2});
 await o('sendChatMessage',{conversationId:id,text:'QA读完后新消息',requestId:'qa-new-request'});
 await a('readConversation',{conversationId:id,throughSeq:1});assert.equal((await a('listConversations')).unreadCount,1);
 await assert.rejects(v('getChatMessages',{conversationId:id,userId:f.uid(O),openid:O,isAdmin:true}),{code:'INVALID_INPUT'});
 await assert.rejects(v('sendChatMessage',{...payload,requestId:'qa-attack-request',userId:f.uid(O),openid:O}),{code:'INVALID_INPUT'});
 await assert.rejects(v('getChatMessages',{conversationId:id}),{code:'NOT_FOUND'});
 await assert.rejects(f.request('not-a-session','bootstrap'),{code:'QA_SESSION_REQUIRED'});
 await f.restart();read=await a('getChatMessages',{conversationId:id});assert.equal(read.items.length,3);assert.equal(read.conversation.unreadCount,1);
 t.diagnostic('Concurrent open and duplicate sends, stale read cursor, actor spoofing rejection, cross-session history after restart.');
});

test('QA-HTTP-03 independent applicants contend for one remaining activity slot without overbooking',async t=>{
 const f=await fixture(t),r=f.clients[R],o=f.clients[O];
 const event=(await r('createEvent',{title:'QA合成活动',description:'仅用于隔离并发测试的活动',location:'合成公共公园',startAt:EPOCH+3600000,endAt:EPOCH+7200000,capacity:2,petPolicy:'optional',circleId:'neighbors'})).event;
 await o('joinEvent',{id:event.id,join:true});
 const race=await Promise.allSettled([A,V,C].map(who=>f.clients[who]('joinEvent',{id:event.id,join:true})));
 assert.equal(race.filter(x=>x.status==='fulfilled').length,1);assert.equal(race.filter(x=>x.status==='rejected').length,2);
 assert.equal((await o('getEvent',{id:event.id})).event.attendeeCount,2);
 const before=(await o('getEvent',{id:event.id})).event.attendeeCount;
 await o('joinEvent',{id:event.id,join:true});assert.equal((await o('getEvent',{id:event.id})).event.attendeeCount,before);
 t.diagnostic('Three distinct HTTP sessions compete for one slot; sample concurrency only, not a capacity benchmark.');
});

test('QA-HTTP-04 hospital recommendation review crosses sessions, foreign photos/admin spoofing fail, live gates remain closed',async t=>{
 const f=await fixture(t),o=f.clients[O],v=f.clients[V],r=f.clients[R];
 await f.photo(O,'qa-hospital-cover');
 const payload={kind:'hospital',title:'QA合成宠物医院',address:'合成路100号（非真实地址）',photoTickets:['qa-hospital-cover'],requestId:'qa-hospital-create'};
 const row=(await o('createMarketListing',payload)).item;
 assert.equal((await v('listMarket',{kind:'hospital'})).items.length,0);
 await assert.rejects(v('reviewMarketListing',{id:row.id,decision:'approved',confirmed:true,isAdmin:true}),{code:'INVALID_INPUT'});
 await assert.rejects(v('reviewMarketListing',{id:row.id,decision:'approved',confirmed:true}),{code:'FORBIDDEN'});
 await r('reviewMarketListing',{id:row.id,decision:'approved',confirmed:true});
 const shown=(await v('getMarketListing',{id:row.id})).item;assert.equal(shown.title,payload.title);assert.equal(shown.photos.length,1);assert.match(shown.photos[0],/^https:/);
 await assert.rejects(v('createMarketListing',{...payload,requestId:'qa-stolen-photo'}),{code:'UPLOAD_UNAVAILABLE'});
 await assert.rejects(f.clients[U]('createMarketListing',{...payload,requestId:'qa-unverified-create'}),{code:'VERIFICATION_REQUIRED'});
 await assert.rejects(o('createMarketListing',{kind:'adoption',adoptionTestMode:true,adoptionEnabled:true}),{code:'ADOPTION_UNAVAILABLE'});
 await assert.rejects(f.clients[C]('submitMarketCarer',{careEnabled:true}),{code:'CARE_UNAVAILABLE'});
 t.diagnostic('Hospital photo approval/signing simulated. Default production adoption/care gates deliberately remain closed.');
});

 test('QA-REPO array membership queries include only the requested actor',async t=>{
 const repo=createSqliteRepository(':memory:');t.after(()=>repo.close());
 await repo.set('conversations','ab',{memberIds:['a','b']});
 await repo.set('conversations','bc',{memberIds:['b','c']});
 assert.deepEqual((await repo.find('conversations',{memberIds:'a'})).map(x=>x._id),['ab']);
 assert.deepEqual((await repo.find('conversations',{memberIds:'b'})).map(x=>x._id),['ab','bc']);
 assert.deepEqual(await repo.find('conversations',{memberIds:'outsider'}),[]);
 });
