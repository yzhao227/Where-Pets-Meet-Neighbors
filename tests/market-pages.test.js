'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const s=require('../miniprogram/pages/_shared');
const event=(field,value,id)=>({currentTarget:{dataset:{field,id}},detail:{value}});
const carerFixture=require('./helpers/carer-fixture');
async function fillCarer(page){
 for(const field of ['realName','phone'])page.carerInput(event(field,carerFixture.application[field]));
 for(const field of ['services','pets','availability'])for(const id of carerFixture.application[field])page.chooseCarerOption(event(field,null,id));
 page.chooseCarerOption(event('experienceYears',null,carerFixture.application.experienceYears));
 global.wx.chooseMedia=o=>o.success({tempFiles:[{tempFilePath:carerFixture.photo}]});
 for(const side of ['front','back','pet'])await page.chooseCarerPhoto({currentTarget:{dataset:{side}}});
 page.carerConsent();
}
test('carer choices generate an introduction and submit private materials without public uploads',async t=>{
 const {page,handlers,effects}=fixture(t,'market/pages/mine');handlers.listMyMarket=()=>({items:[]});await page.onLoad({carer:'1'});await fillCarer(page);
 assert.match(page.data.carerIntro,/猫咪.*上门喂养.*1–3年/);assert.equal(page.data.carerForm.introduction,'');
 handlers.submitMarketCarer=p=>({carer:{...p,id:'owner',status:'pending',profileVersion:3}});await page.submitCarer();
 assert.deepEqual(effects.calls.find(c=>c.action==='submitMarketCarer').payload,carerFixture.application);assert.equal(page.data.carerCanEdit,false);
 assert.ok(!effects.calls.some(c=>/upload|createPost/i.test(c.action)));
});
test('uncertain carer submission retries identical data and freezes choices until resolved',async t=>{
 const {page,handlers,effects}=fixture(t,'market/pages/mine');handlers.listMyMarket=()=>({items:[]});await page.onLoad({carer:'1'});await fillCarer(page);let n=0;
 handlers.submitMarketCarer=p=>{if(!n++)throw new Error('response lost');return {carer:{...p,id:'owner',status:'pending',profileVersion:3}};};
 await page.submitCarer();assert.equal(page.data.carerLocked,true);page.carerInput(event('realName','不得覆盖'));page.chooseCarerOption(event('services',null,'walk'));await page.submitCarer();
 const calls=effects.calls.filter(c=>c.action==='submitMarketCarer');assert.equal(calls.length,2);assert.deepEqual(calls[0].payload,calls[1].payload);assert.equal(page.data.carerLocked,false);
});
test('photo cancellation retains selections and account switching rejects late identity photos',async t=>{
 const {page,handlers}=fixture(t,'market/pages/mine');handlers.listMyMarket=()=>({items:[]});await page.onLoad({carer:'1'});await fillCarer(page);
 global.wx.chooseMedia=o=>o.fail({errMsg:'chooseMedia:fail cancel'});await page.chooseCarerPhoto({currentTarget:{dataset:{side:'front'}}});assert.equal(page.data.carerForm.identityPhotos.front,carerFixture.photo);assert.equal(page.data.carerError,'');
 page.removeCarerPhoto({currentTarget:{dataset:{side:'front'}}});global.wx.chooseMedia=o=>o.success({tempFiles:[{tempFilePath:carerFixture.photo}]});handlers.bootstrap=()=>({mode:'demo',user:{id:'other'}});await page.chooseCarerPhoto({currentTarget:{dataset:{side:'front'}}});assert.equal(page.data.carerForm.identityPhotos.front,undefined);assert.match(page.data.carerError,/账号已变化/);
});
function fixture(t,route){
 const previous={wx:global.wx,Page:global.Page,call:s.api.call};let definition;const storage={};const effects={calls:[],routes:[],toasts:[]},handlers={bootstrap:()=>({mode:'demo',user:{id:'owner',isAdmin:true}}),getMarketCarer:()=>({carer:null,careEnabled:true}),listMarket:()=>({items:[],careEnabled:true})};
 global.wx={getStorageSync:key=>structuredClone(storage[key]),setStorageSync:(key,value)=>{storage[key]=structuredClone(value);},showShareMenu(){},hideShareMenu(){},stopPullDownRefresh(){},enableAlertBeforeUnload(){},disableAlertBeforeUnload(){},showToast:o=>effects.toasts.push(o.title),navigateTo:o=>effects.routes.push(o.url),redirectTo:o=>effects.routes.push(o.url),showModal:o=>o.success({confirm:true})};
 global.Page=value=>{definition=value;};s.api.call=async(action,payload={})=>{effects.calls.push({action,payload:structuredClone(payload)});if(!handlers[action])throw new Error('Unexpected '+action);return handlers[action](payload);};
 const file=require.resolve('../miniprogram/'+route+'/index.js');delete require.cache[file];require(file);
 const spawnPage=()=>({...definition,data:structuredClone(definition.data),setData(values){assert.ok(!this._closed);Object.assign(this.data,values);}});const page=spawnPage();
 t.after(()=>{page.onUnload();global.wx=previous.wx;global.Page=previous.Page;s.api.call=previous.call;});return {page,handlers,effects,spawnPage,storage};
}
function fillAdoption(page){for(const [key,value] of Object.entries({title:'仅测试的小猫送养',city:'上海',district:'闵行区',description:'测试场景，填写足够完整的宠物介绍',age:'3个月',health:'尚未接种疫苗，已驱虫',reason:'照顾不了新生小猫',requirements:'有稳定住所，家人同意'}))page.input(event(key,value));page.consent();}
test('market tabs and filters send independent queries and retain empty states',async t=>{
 const {page,effects}=fixture(t,'pages/market');await page.onLoad();await page.filter(event('',null,'cat'));await page.selectTab(event('',null,'care'));
 const queries=effects.calls.filter(c=>c.action==='listMarket').map(c=>c.payload);assert.equal(queries[1].petType,'cat');assert.equal(queries[2].kind,'care');assert.equal(queries[2].serviceType,'');assert.equal(queries[2].petType,undefined);assert.deepEqual(page.data.items,[]);
 page.publish();assert.equal(effects.routes[0],'/market/pages/compose/index?kind=care');
});
test('ambiguous publish failures lock the same request and retry without duplicate content',async t=>{
 const {page,handlers,effects}=fixture(t,'market/pages/compose');await page.onLoad({kind:'adoption'});fillAdoption(page);let n=0;
 handlers.createMarketListing=payload=>{if(++n===1)throw new Error('network uncertain');return {item:{id:'saved',photos:[]}};};
 await page.submit();assert.equal(page.data.locked,true);page.input(event('title','不能更改已经在途的提交'));await page.submit();
 const posts=effects.calls.filter(c=>c.action==='createMarketListing');assert.equal(posts.length,2);assert.deepEqual(posts[0].payload,posts[1].payload);assert.equal(posts[0].payload.free,true);assert.deepEqual(effects.routes,['/market/pages/detail/index?id=saved']);
});
test('publisher identity switches and late responses never redirect an unrelated page',async t=>{
 const {page,handlers,effects}=fixture(t,'market/pages/compose');await page.onLoad({kind:'adoption'});fillAdoption(page);
 handlers.bootstrap=()=>({mode:'demo',user:{id:'other'}});await page.submit();assert.equal(effects.calls.filter(c=>c.action==='createMarketListing').length,0);assert.match(page.data.formError,/账号已切换/);
});
test('care form conversion preserves exact cents without sending a second price field',async t=>{
 const {page,handlers,effects}=fixture(t,'market/pages/compose');await page.onLoad({kind:'care'});handlers.createMarketListing=()=>({item:{id:'care-record'}});
 for(const field of page.data.fields)page.input(event(field.key,field.key==='price'?'60.25':field.key==='serviceDate'?'2099-01-01':'仅测试表单内容'));
 page.consent();await page.submit();const payload=effects.calls.find(c=>c.action==='createMarketListing').payload;assert.equal(payload.priceCents,6025);assert.equal(payload.price,undefined);assert.equal(payload.kind,'care');
});
test('successful publication after unloading preserves result without navigating',async t=>{
 const {page,handlers,effects}=fixture(t,'market/pages/compose');await page.onLoad({kind:'adoption'});fillAdoption(page);let finish,started;const entered=new Promise(resolve=>{started=resolve;});handlers.createMarketListing=()=>{started();return new Promise(resolve=>{finish=resolve;});};
 const pending=page.submit();await entered;page.onUnload();finish({item:{id:'saved'}});await pending;assert.deepEqual(effects.routes,[]);
});
test('hospital form sends only public directory fields and explicit map coordinates',async t=>{
 const {page,handlers,effects}=fixture(t,'market/pages/compose');await page.onLoad({kind:'hospital'});handlers.createMarketListing=()=>({item:{id:'hospital-record'}});
 for(const field of page.data.fields)page.input(event(field.key,'仅测试公开医院资料'));
 page.data.selectedTickets=['hospital-photo'];page.data.point={latitude:31.1,longitude:121.2};page.consent();await page.submit();const payload=effects.calls.find(c=>c.action==='createMarketListing').payload;
 assert.equal(payload.petType,undefined);assert.equal(payload.serviceType,undefined);assert.equal(payload.free,undefined);assert.equal(payload.latitude,31.1);assert.equal(payload.longitude,121.2);assert.ok(payload.address);assert.ok(payload.source);
});
test('adoption detail only enables handover confirmation with a record and sends its exact version',async t=>{
 const {page,handlers,effects}=fixture(t,'market/pages/detail');let row={id:'adopt',kind:'adoption',workflowVersion:2,title:'测试领养',status:'matched',isOwner:true,isParticipant:true,photos:[],applications:[],agreement:{version:2,pet:{title:'测试猫',details:{}},ownerAcceptedAt:1,applicantAcceptedAt:1}};
 handlers.getMarketListing=()=>({item:row});await page.onLoad({id:'adopt'});assert.equal(page.data.canComplete,false);
 row={...row,handover:{version:3,occurredAt:1800000000000,note:'已经当面交接'},ownerConfirmed:false};await page.refresh();assert.equal(page.data.canComplete,true);handlers.confirmMarketCompletion=()=>({item:row});await page.complete();assert.deepEqual(effects.calls.find(c=>c.action==='confirmMarketCompletion').payload,{id:'adopt',handoverVersion:3,accepted:true});
});
test('followup submission retains its payload and photo tickets through an ambiguous failure',async t=>{
 const {page,handlers,effects}=fixture(t,'market/pages/detail');handlers.bootstrap=()=>({mode:'demo',user:{id:'alice'}});handlers.getMarketListing=()=>({item:{id:'adopt',kind:'adoption',workflowVersion:2,title:'测试领养',status:'followup',isOwner:false,isParticipant:true,selectedId:'alice',photos:[],followups:[]}});await page.onLoad({id:'adopt'});
 page.adoptionIntent({currentTarget:{dataset:{id:'followup',day:7}}});page.workflowInput(event('note','吃喝状态正常，正在适应新环境'));page.data.followupTickets=['ticket-one'];let n=0;handlers.recordAdoptionFollowup=()=>{if(!n++)throw new Error('network uncertain');return {item:{id:'adopt'}};};await page.submitWorkflow();assert.equal(page.data.workflowLocked,true);page.workflowInput(event('note','不得覆盖已在途内容'));await page.submitWorkflow();const calls=effects.calls.filter(c=>c.action==='recordAdoptionFollowup');assert.equal(calls.length,2);assert.deepEqual(calls[0].payload,calls[1].payload);assert.deepEqual(calls[0].payload.photoTickets,['ticket-one']);assert.equal(page.data.workflowLocked,false);
});
test('my-market tasks link back to the original listing rather than the reminder identifier',async t=>{
 const {page,handlers,effects}=fixture(t,'market/pages/mine');handlers.listMyMarket=()=>({items:[]});handlers.listMarketTasks=()=>({items:[{id:'adopt-day-3',listingId:'adopt',title:'测试回访',note:'第3天回访'}]});await page.onLoad({});await page.select(event('',null,'tasks'));assert.equal(page.data.items[0].listingId,'adopt');page.open({currentTarget:{dataset:{id:'adopt-day-3',listingId:'adopt'}}});assert.equal(effects.routes[0],'/market/pages/detail/index?id=adopt');
});
test('publish drafts recover the same uncertain request after leaving and reopening the page',async t=>{
 const {page,handlers,effects,spawnPage,storage}=fixture(t,'market/pages/compose');await page.onLoad({kind:'adoption'});fillAdoption(page);handlers.createMarketListing=()=>{throw new Error('response lost');};await page.submit();page.onUnload();
 const next=spawnPage();await next.onLoad({kind:'adoption'});assert.equal(next.data.locked,true);assert.equal(next.data.draftRestored,true);assert.equal(next.data.form.title,'仅测试的小猫送养');handlers.createMarketListing=()=>({item:{id:'same-record'}});await next.submit();const calls=effects.calls.filter(c=>c.action==='createMarketListing');assert.deepEqual(calls[0].payload,calls[1].payload);assert.deepEqual(storage['youchong.privateDrafts.v1'],{});next.onUnload();assert.deepEqual(storage['youchong.privateDrafts.v1'],{});
});
test('followup draft recovery preserves its uncertain request across page instances',async t=>{
 const {page,handlers,effects,spawnPage}=fixture(t,'market/pages/detail');handlers.bootstrap=()=>({mode:'demo',user:{id:'alice'}});handlers.getMarketListing=()=>({item:{id:'adopt',kind:'adoption',workflowVersion:2,title:'测试领养',status:'followup',isOwner:false,isParticipant:true,selectedId:'alice',photos:[],followups:[]}});await page.onLoad({id:'adopt'});page.adoptionIntent({currentTarget:{dataset:{id:'followup',day:3}}});page.workflowInput(event('note','猫咪吃喝正常，正在适应环境'));handlers.recordAdoptionFollowup=()=>{throw new Error('response lost');};await page.submitWorkflow();page.onUnload();const next=spawnPage();await next.onLoad({id:'adopt'});assert.equal(next.data.workflowLocked,true);handlers.recordAdoptionFollowup=()=>({item:{id:'adopt'}});await next.submitWorkflow();const calls=effects.calls.filter(c=>c.action==='recordAdoptionFollowup');assert.deepEqual(calls[0].payload,calls[1].payload);next.onUnload();
});
test('account draft cleanup removes only that accounts market drafts alongside its community draft',()=>{
 const {clearCommunityDrafts}=require('../miniprogram/services/personal');let saved={'demo:alice':{},'market:demo:alice:compose:new':{},'market:demo:alice:detail:one':{},'market:demo:bob:compose:new':{text:'keep'},'market:cloud:alice:compose:new':{text:'keep cloud'}};clearCommunityDrafts({getStorageSync:()=>saved,setStorageSync:(_,v)=>saved=v},'alice','demo');assert.deepEqual(Object.keys(saved),['market:demo:bob:compose:new','market:cloud:alice:compose:new']);
});
test('finalization sends the displayed followup snapshot and refreshes changed feedback without retrying',async t=>{
 const {page,handlers,effects}=fixture(t,'market/pages/detail');let row={id:'adopt',kind:'adoption',workflowVersion:2,status:'followup',isOwner:true,isParticipant:true,photos:[],followups:[]};
 handlers.getMarketListing=()=>({item:row});await page.onLoad({id:'adopt'});
 let modal;global.wx.showModal=o=>{modal=o;};
 const pending=page.adoptionAction(event('',null,'finalize'));
 row={...row,followups:[{requestId:'new',note:'需要协商照护',wellbeing:'help',photos:[]}]};await page.refresh();
 handlers.finalizeAdoption=()=>{throw Object.assign(new Error('回访记录已变化，请查看最新动态后重新确认'),{code:'FOLLOWUP_CHANGED'});};
 const reads=effects.calls.filter(c=>c.action==='getMarketListing').length;modal.success({confirm:true});await pending;
 const calls=effects.calls.filter(c=>c.action==='finalizeAdoption');assert.equal(calls.length,1);assert.equal(calls[0].payload.reviewedFollowupCount,0);
 assert.equal(effects.calls.filter(c=>c.action==='getMarketListing').length,reads+1);assert.equal(page.data.item.followups.length,1);assert.match(effects.toasts.at(-1),/回访记录已变化/);
});
test('former applicant can read and copy their projected agreement history without current handover details',async t=>{
 const {page,handlers}=fixture(t,'market/pages/detail');let copied='';global.wx.setClipboardData=o=>{copied=o.data;o.success();};
 handlers.getMarketListing=()=>({item:{id:'adopt',kind:'adoption',workflowVersion:2,status:'matched',isParticipant:false,photos:[],agreementHistory:[{version:1,pet:{title:'测试猫',details:{}},note:'MY_OLD_AGREEMENT',cancelledAt:1800000000000}]}});
 await page.onLoad({id:'adopt'});assert.match(page.data.item.agreementHistory[0].readableText,/MY_OLD_AGREEMENT/);page.copyAdoptionRecord();assert.match(copied,/MY_OLD_AGREEMENT/);assert.doesNotMatch(copied,/交接记录|流程结案/);
 const template=require('node:fs').readFileSync(require('node:path').join(__dirname,'../miniprogram/market/pages/detail/index.wxml'),'utf8');assert.match(template,/wx:if="\{\{item.agreementHistory.length\}\}"/);
});
test('reapplication button is available for unselected adoption applicants only after reopening',async t=>{
 const {page,handlers}=fixture(t,'market/pages/detail');let row={id:'adopt',kind:'adoption',workflowVersion:2,status:'open',isOwner:false,photos:[],myApplication:{status:'not_selected'}};
 handlers.getMarketListing=()=>({item:row,careEnabled:true});await page.onLoad({id:'adopt'});assert.equal(page.data.canApply,true);
 for(const patch of [{status:'matched'},{status:'open',myApplication:{status:'rejected'}},{kind:'care',myApplication:{status:'not_selected'}}]){row={...row,...patch};await page.refresh();assert.equal(page.data.canApply,false);}
});
test('adoption form omits pet category and description and restores separate proof uploads',async t=>{
 const {page,handlers,effects,spawnPage}=fixture(t,'market/pages/compose');const old={upload:s.api.uploadImages,resume:s.api.resumeUploads};t.after(()=>{s.api.uploadImages=old.upload;s.api.resumeUploads=old.resume;});
 let result={completed:[],pending:[],failures:[]};s.api.resumeUploads=async()=>result;s.api.uploadImages=async()=>{result={completed:[{ticketId:'proof-vaccine',fileId:'local://proof'}],pending:[],failures:[]};return result;};
 await page.onLoad({kind:'adoption'});assert.ok(!page.data.fields.some(f=>f.key==='description'));
 page.adoptionInput(event('vaccination',null,'document_available'));await page.uploadMedical(event('vaccination'));assert.equal(page.data.medicalUploads.vaccination[0].ticketId,'proof-vaccine');
 page.applyPhotos(result);assert.equal(page.data.photos.length,0);page.onUnload();const next=spawnPage();await next.onLoad({kind:'adoption'});
 assert.equal(next.data.medicalUploads.vaccination[0].ticketId,'proof-vaccine');fillAdoption(next);handlers.createMarketListing=()=>({item:{id:'new'}});await next.submit();
 const payload=effects.calls.find(c=>c.action==='createMarketListing').payload;assert.equal(payload.petType,undefined);assert.equal(payload.description,undefined);assert.deepEqual(payload.medicalTickets.vaccination,['proof-vaccine']);next.onUnload();
});
test('pending medical proofs survive reload, can be rechecked and cannot be published prematurely',async t=>{
 const {page,handlers,effects}=fixture(t,'market/pages/compose');const old={upload:s.api.uploadImages,resume:s.api.resumeUploads};t.after(()=>{s.api.uploadImages=old.upload;s.api.resumeUploads=old.resume;});
 let result={completed:[],pending:[],failures:[]};s.api.resumeUploads=async()=>result;s.api.uploadImages=async()=>result={completed:[],pending:[{ticketId:'pending-proof',message:'审核中'}],failures:[]};
 await page.onLoad({kind:'adoption'});fillAdoption(page);page.adoptionInput(event('deworming',null,'document_available'));await page.uploadMedical(event('deworming'));await page.submit();
 assert.match(page.data.formError,/证明仍在审核/);assert.equal(effects.calls.some(c=>c.action==='createMarketListing'),false);assert.equal(page.data.photoIssues.length,0);
 result={completed:[{ticketId:'pending-proof',fileId:'local://cleared-proof'}],pending:[],failures:[]};await page.checkMedical();assert.equal(page.data.medicalUploads.deworming[0].status,'complete');
 page.removeMedical(event('deworming',null,'pending-proof'));await page.submit();assert.match(page.data.formError,/请上传驱虫/);
 page.adoptionInput(event('deworming',null,'self_reported'));handlers.createMarketListing=()=>({item:{id:'no-proof'}});await page.submit();assert.deepEqual(effects.calls.find(c=>c.action==='createMarketListing').payload.medicalTickets.deworming,[]);
});
test('hospital recommendation uploads photos and includes them in stable submission retries',async t=>{
 const {page,handlers,effects}=fixture(t,'market/pages/compose'),old={upload:s.api.uploadImages,resume:s.api.resumeUploads};t.after(()=>{s.api.uploadImages=old.upload;s.api.resumeUploads=old.resume;});
 let result={completed:[],pending:[],failures:[]};s.api.resumeUploads=async()=>result;s.api.uploadImages=async()=>result={completed:[{ticketId:'hospital-cover',fileId:'local://hospital.jpg'}],pending:[],failures:[]};
 await page.onLoad({kind:'hospital'});await page.photos();assert.deepEqual(page.data.selectedTickets,['hospital-cover']);
 for(const field of page.data.fields)page.input(event(field.key,'仅测试医院公开资料'));page.consent();let attempt=0;
 handlers.createMarketListing=()=>{if(!attempt++)throw new Error('response lost');return {item:{id:'hospital'}};};await page.submit();await page.submit();
 const calls=effects.calls.filter(c=>c.action==='createMarketListing');assert.deepEqual(calls[0].payload.photoTickets,['hospital-cover']);assert.deepEqual(calls[0].payload,calls[1].payload);
});
test('pet selfie can be removed, is required for submission and restores from private profile',async t=>{
 const {page,handlers,effects,spawnPage}=fixture(t,'market/pages/mine');handlers.listMyMarket=()=>({items:[]});await page.onLoad({carer:'1'});await fillCarer(page);
 assert.equal(page.data.carerForm.petPhoto,carerFixture.photo);
 global.wx.chooseMedia=o=>o.fail({errMsg:'chooseMedia:fail cancel'});await page.chooseCarerPhoto({currentTarget:{dataset:{side:'pet'}}});assert.equal(page.data.carerForm.petPhoto,carerFixture.photo);
 page.removeCarerPhoto({currentTarget:{dataset:{side:'pet'}}});await page.submitCarer();assert.match(page.data.carerError,/本人和宠物/);assert.equal(effects.calls.some(c=>c.action==='submitMarketCarer'),false);
 handlers.getMarketCarer=()=>({careEnabled:true,carer:{...carerFixture.application,id:'owner',status:'pending',profileVersion:3}});const next=spawnPage();await next.onLoad({carer:'1'});assert.equal(next.data.carerForm.petPhoto,carerFixture.photo);assert.equal(next.data.carerCanEdit,false);next.onUnload();
});
test('care handover choices and checks submit a versioned plan and retain identical retries',async t=>{
 const {page,handlers,effects}=fixture(t,'market/pages/detail');const row={id:'care',kind:'care',status:'matched',isOwner:true,isParticipant:true,photos:[],applications:[],careVisits:[],careRevision:0};handlers.getMarketListing=()=>({item:row,careEnabled:true});await page.onLoad({id:'care'});
 page.editCarePlan();for(const [field,id] of [['visits',2],['access','present'],['camera','none'],['tasks','feed'],['tasks','water']])page.chooseCarePlan(event(field,null,id));for(const id of ['identity','areas','pet','emergency','noGuest'])page.careCheck(event('plan',null,id));
 let n=0;handlers.prepareCarePlan=()=>{if(!n++)throw new Error('response lost');return {item:row};};await page.saveCarePlan();assert.equal(page.data.careLocked,true);page.chooseCarePlan(event('visits',null,3));await page.retryCare();const calls=effects.calls.filter(c=>c.action==='prepareCarePlan');assert.deepEqual(calls[0].payload,calls[1].payload);assert.equal(calls[0].payload.plan.visits,2);assert.equal(calls[0].payload.version,0);assert.equal(page.data.careLocked,false);
});
test('care visit checklist sends exact chosen items and never guesses safety confirmations',async t=>{
 const {page,handlers,effects}=fixture(t,'market/pages/detail');const {plan,exit}=require('./helpers/care-safety-fixture');const row={id:'care',kind:'care',status:'matched',isOwner:false,isParticipant:true,selectedId:'owner',photos:[],carePlan:{...plan,version:1,ownerAcceptedAt:1,applicantAcceptedAt:1},careVisits:[{number:1,startedAt:1800000000000}],careRevision:2};handlers.getMarketListing=()=>({item:row,careEnabled:true});await page.onLoad({id:'care'});
 page.openCarePanel(event('',null,'finish'));assert.deepEqual(page.data.careExit,{});for(const id of plan.tasks)page.careCheck(event('task',null,id));for(const id of Object.keys(exit))page.careCheck(event('exit',null,id));handlers.finishCareVisit=()=>({item:row});await page.submitCarePanel();const p=effects.calls.find(c=>c.action==='finishCareVisit').payload;assert.deepEqual(p.tasks,plan.tasks);assert.deepEqual(p.exit,exit);assert.equal(p.visit,1);assert.equal(p.version,1);assert.equal(p.outcome,'done');
});
test('care completion binds confirmation to displayed revision and account switching cannot replay it',async t=>{
 const {page,handlers,effects}=fixture(t,'market/pages/detail');const {plan,exit}=require('./helpers/care-safety-fixture');const row={id:'care',kind:'care',status:'matched',isOwner:true,isParticipant:true,photos:[],carePlan:{...plan,version:2},careVisits:[],careRevision:7};handlers.getMarketListing=()=>({item:row,careEnabled:true});await page.onLoad({id:'care'});page.openCarePanel(event('',null,'complete'));for(const id of Object.keys(exit))page.careCheck(event('exit',null,id));row.careRevision=8;await page.refresh();handlers.confirmMarketCompletion=()=>{throw Object.assign(new Error('记录已变化'),{code:'CARE_CHANGED'});};await page.submitCarePanel();assert.equal(effects.calls.find(c=>c.action==='confirmMarketCompletion').payload.revision,7);assert.equal(page.data.careLocked,false);
 handlers.bootstrap=()=>({mode:'demo',user:{id:'another'}});await page.submitCarePanel();assert.equal(effects.calls.filter(c=>c.action==='confirmMarketCompletion').length,1);assert.match(page.data.careError,/账号已变化/);
});
test('care task applications can submit without redundant typed experience',async t=>{
 const {page,handlers,effects}=fixture(t,'market/pages/detail');handlers.getMarketListing=()=>({item:{id:'care',kind:'care',status:'open',photos:[]},careEnabled:true});await page.onLoad({id:'care'});page.intent(event('',null,'apply'));page.consent();handlers.applyMarket=()=>({item:{id:'care'}});await page.submit();assert.match(effects.calls.find(c=>c.action==='applyMarket').payload.note,/确认可按约定时间/);
});

test('adoption applicant portrait is required, preserves pending uploads and freezes uncertain retries',async t=>{
 const {page,handlers,effects,spawnPage}=fixture(t,'market/pages/detail'),old={upload:s.api.uploadImages,resume:s.api.resumeUploads};t.after(()=>{s.api.uploadImages=old.upload;s.api.resumeUploads=old.resume;});
 handlers.getMarketListing=()=>({item:{id:'adopt',kind:'adoption',workflowVersion:2,status:'open',photos:[]}});await page.onLoad({id:'adopt'});page.intent(event('',null,'apply'));page.input(event('','认真准备长期照顾宠物'));page.consent();page.adultConsent();
 await page.submit();assert.match(page.data.formError,/半身照片/);assert.equal(effects.calls.some(c=>c.action==='applyMarket'),false);
 let result={completed:[],pending:[],failures:[]};s.api.resumeUploads=async()=>result;s.api.uploadImages=async()=>result={completed:[],pending:[{ticketId:'portrait-one',message:'审核中'}],failures:[]};
 await page.uploadPortrait();await page.submit();assert.match(page.data.formError,/尚未审核通过/);
 result={completed:[{ticketId:'portrait-one',fileId:'local://portrait'}],pending:[],failures:[]};await page.checkPortrait();
 handlers.applyMarket=()=>{throw new Error('response lost');};await page.submit();assert.equal(page.data.applicationLocked,true);page.removePortrait();page.input(event('','不能修改'));page.onUnload();
 const next=spawnPage();await next.onLoad({id:'adopt'});assert.equal(next.data.applicationLocked,true);assert.equal(next.data.portrait.ticketId,'portrait-one');handlers.applyMarket=()=>({item:{id:'adopt'}});await next.submit();
 const calls=effects.calls.filter(c=>c.action==='applyMarket');assert.equal(calls.length,2);assert.deepEqual(calls[0].payload,calls[1].payload);assert.equal(calls[0].payload.portraitTicket,'portrait-one');assert.equal(next.data.portrait,null);next.onUnload();
});
test('portrait upload ignores cancellation and rejects a photo returned after account switching',async t=>{
 const {page,handlers}=fixture(t,'market/pages/detail'),old={upload:s.api.uploadImages,resume:s.api.resumeUploads};t.after(()=>{s.api.uploadImages=old.upload;s.api.resumeUploads=old.resume;});
 handlers.getMarketListing=()=>({item:{id:'adopt',kind:'adoption',workflowVersion:2,status:'open',photos:[]}});await page.onLoad({id:'adopt'});
 const empty={completed:[],pending:[],failures:[]};s.api.resumeUploads=async()=>empty;s.api.uploadImages=async()=>empty;await page.uploadPortrait();assert.equal(page.data.portrait,null);
 s.api.uploadImages=async()=>{handlers.bootstrap=()=>({mode:'demo',user:{id:'other'}});return {completed:[{ticketId:'foreign',fileId:'local://foreign'}],pending:[],failures:[]};};await page.uploadPortrait();assert.equal(page.data.portrait,null);
});

test('hospital/store compose removes district and description and accepts just core fields',async t=>{
 const {page,handlers,effects}=fixture(t,'market/pages/compose');await page.onLoad({kind:'hospital'});
 assert.deepEqual(page.data.fields.filter(f=>!f.optional).map(f=>f.key),['title','address']);
 assert.ok(!page.data.fields.some(f=>['district','description'].includes(f.key)));
 page.input(event('title','测试宠物用品店'));page.input(event('address','上海市闵行区测试路100号'));page.consent();await page.submit();assert.match(page.data.formError,/照片/);assert.equal(effects.calls.some(c=>c.action==='createMarketListing'),false);
 page.data.selectedTickets=['store-photo'];handlers.createMarketListing=()=>({item:{id:'store'}});await page.submit();const p=effects.calls.find(c=>c.action==='createMarketListing').payload;assert.equal(p.district,undefined);assert.equal(p.description,undefined);assert.equal(p.phone,'');assert.deepEqual(p.photoTickets,['store-photo']);
});
test('editing hospital/store address invalidates a formerly selected map point',async t=>{
 const {page}=fixture(t,'market/pages/compose');await page.onLoad({kind:'hospital'});page.data.point={latitude:31,longitude:121};page.input(event('address','浙江省杭州市新门店地址'));assert.equal(page.data.point,null);
});

test('hospital Amap entry opens a public map URL in preview and offers an honest copy fallback in WeChat',async t=>{
 const {page,handlers}=fixture(t,'market/pages/detail');let opened='',copied='';
 handlers.getMarketListing=()=>({item:{id:'store',kind:'hospital',title:'测试宠物店',address:'上海市测试路100号',photos:[],point:{latitude:31.2,longitude:121.4,coordinateSystem:'gcj02'}}});
 global.wx.__preview=true;global.wx.__openExternal=o=>{opened=o.url;o.success({});};global.wx.setClipboardData=o=>{copied=o.data;o.success({});};await page.onLoad({id:'store'});
 await page.openHospitalMap(event('',null,'route'));assert.equal(new URL(opened).pathname,'/navigation');assert.equal(copied,'');
 global.wx.__preview=false;opened='';await page.refresh();assert.equal(page.data.hospitalCanOpen,false);await page.openHospitalMap(event('',null,'search'));assert.equal(opened,'');assert.equal(new URL(copied).pathname,'/search');
 await page.copyHospitalAddress();assert.equal(copied,'测试宠物店\n上海市测试路100号');
});
