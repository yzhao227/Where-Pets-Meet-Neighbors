'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const s=require('../miniprogram/pages/_shared');
const event=(field,value,id)=>({currentTarget:{dataset:{field,id}},detail:{value}});
const carerFixture=require('./helpers/carer-fixture');
test('assigned reviewer sees the published service items when handling a care incident',async t=>{
 const {page,handlers}=fixture(t,'market/pages/manage');page.data.type='feedback';
 handlers.claimMarketFeedback=()=>({item:{id:'care-task',kind:'care',careService:{version:1,visits:2,tasks:['feed','water'],source:'publication'},careVisits:[]}});
 await page.choose(event('',null,'issue'));
 assert.equal(page.data.caseItem.careTaskText,'按约定喂食、更换饮水');
 assert.equal(page.data.caseItem.careService.visits,2);
 const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../miniprogram/market/pages/manage/index.wxml'),'utf8');
 assert.match(source,/caseItem\.careService\.visits/);assert.doesNotMatch(source,/caseItem\.carePlan/);
});
test('care details show applicant facts separately and expose service records only after matching',async t=>{
 const {page,handlers}=fixture(t,'market/pages/detail');
 let row={id:'care-layout',kind:'care',status:'open',isOwner:true,isParticipant:true,photos:[],serviceType:'feed',serviceVisits:2,serviceTasks:['feed'],applications:[{userId:'alice',status:'pending',note:'已阅读任务要求，确认可按约定时间提供照护并逐次反馈。可以提前沟通喂食量。',carerProfile:{...carerFixture.application,displayName:'测**'}}]};
 handlers.getMarketListing=()=>({item:row,careEnabled:true});await page.onLoad({id:row.id});
 assert.equal(page.data.careVisible,false);assert.equal(page.data.careTermsExpanded,false);assert.equal(page.data.item.applications[0].profileRows.length,4);assert.equal(page.data.item.applications[0].careNote,'可以提前沟通喂食量。');assert.equal(page.data.item.applications[0].careAcknowledged,true);
 row={...row,status:'matched',selectedId:'alice'};await page.refresh();assert.equal(page.data.careVisible,true);assert.equal(page.data.careTermsExpanded,false);
 page.toggleCareTerms();assert.equal(page.data.careTermsExpanded,true);await page.refresh();assert.equal(page.data.careTermsExpanded,true);
 row={...row,isOwner:false,isParticipant:false};await page.refresh();assert.equal(page.data.careVisible,false);
});
test('application assessment labels remain distinct from publication review',()=>{
 const view=require('../miniprogram/services/market-view');
 const adoption=view.decorate({kind:'adoption',status:'pending',applications:[{status:'pending'}],myApplication:{status:'pending'}});
 assert.equal(adoption.statusText,'待审核');
 assert.equal(adoption.applications[0].statusText,'待评估');
 assert.equal(adoption.applicationText,'待评估');
 const care=view.decorate({kind:'care',status:'pending',applications:[{status:'pending'},{status:'rejected'}],myApplication:{status:'pending'}});
 assert.equal(care.statusText,'待审核');assert.equal(care.applications[0].statusText,'待挑选');assert.equal(care.applications[1].statusText,'已婉拒');assert.equal(care.applicationText,'待挑选');
});
test('pending adoption applicants explain paused assessment and recover actions when an invitation ends',async t=>{
 const {page,handlers}=fixture(t,'market/pages/detail');
 let row={id:'adopt',kind:'adoption',status:'open',isOwner:true,photos:[],applications:[{userId:'first',status:'pending'},{userId:'second',status:'pending'}]};
 handlers.getMarketListing=()=>({item:row});await page.onLoad({id:'adopt'});
 assert.equal(page.data.item.applications[0].canAssess,true);
 assert.equal(page.data.item.applications[0].assessmentHint,'');
 row={...row,status:'invited',selectedId:'second',applications:[row.applications[0],{userId:'second',status:'invited'}]};await page.refresh();
 assert.equal(page.data.item.applications[0].statusText,'待评估');
 assert.equal(page.data.item.applications[0].canAssess,false);
 assert.match(page.data.item.applications[0].assessmentHint,/已向另一位申请人发出邀请/);
 assert.equal(page.data.item.applications[1].canAssess,false);
 row={...row,status:'open',selectedId:'',applications:[row.applications[0],{userId:'second',status:'withdrawn'}]};await page.refresh();
 assert.equal(page.data.item.applications[0].canAssess,true);
 for(const status of ['pending','matched','followup','completed','closed','rejected']){
  row={...row,status};await page.refresh();assert.equal(page.data.item.applications[0].canAssess,false,status);assert.ok(page.data.item.applications[0].assessmentHint,status);
 }
 row={...row,status:'open',hidden:true};await page.refresh();assert.equal(page.data.item.applications[0].canAssess,false);
 row={...row,hidden:false,isOwner:false};await page.refresh();assert.equal(page.data.item.applications[0].canAssess,false);
});
test('paused adoption assessment never sends a select or reject request and reopens for the same applicant',async t=>{
 const {page,handlers,effects}=fixture(t,'market/pages/detail');
 let row={id:'adopt',kind:'adoption',status:'invited',selectedId:'second',isOwner:true,photos:[],applications:[{userId:'first',status:'pending'}]};
 handlers.getMarketListing=()=>({item:row});await page.onLoad({id:'adopt'});
 await page.select(event('',null,'first'));await page.rejectApplicant(event('',null,'first'));
 assert.ok(!effects.calls.some(c=>['selectMarketApplicant','rejectMarketApplicant'].includes(c.action)));
 assert.match(effects.toasts.at(-1),/邀请/);
 row={...row,status:'open',selectedId:''};await page.refresh();handlers.selectMarketApplicant=()=>({item:row});handlers.rejectMarketApplicant=()=>({item:row});
 await page.select(event('',null,'first'));await page.rejectApplicant(event('',null,'first'));
 assert.deepEqual(effects.calls.filter(c=>['selectMarketApplicant','rejectMarketApplicant'].includes(c.action)).map(c=>c.payload),[{id:'adopt',applicantId:'first'},{id:'adopt',applicantId:'first'}]);
});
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
test('registered carers can edit and cancel platform details without registering again',async t=>{
 const {page,handlers,effects}=fixture(t,'market/pages/mine');handlers.listMyMarket=()=>({items:[]});
 let row={...carerFixture.application,id:'owner',status:'approved',profileVersion:3,revision:2};handlers.getMarketCarer=()=>({carer:row,careEnabled:true});await page.onLoad({carer:'1'});
 assert.equal(page.data.carerCanEdit,false);await page.editCarer();assert.equal(page.data.carerCanEdit,true);assert.equal(page.data.carerForm.phone,row.phone);
 page.carerInput(event('introduction','临时修改，不保存'));page.cancelCarerEdit();assert.equal(page.data.carerCanEdit,false);assert.equal(page.data.carerForm.introduction,row.introduction);
 await page.editCarer();page.carerInput(event('introduction','周末可安排照护'));page.carerConsent();let attempts=0;
 handlers.updateMarketCarer=p=>{if(!attempts++)throw Error('response lost');row={...row,...p,status:'approved',revision:3};return {carer:row};};
 await page.submitCarer();assert.equal(page.data.carerLocked,true);page.cancelCarerEdit();assert.equal(page.data.carerEditing,true);await page.submitCarer();
 const updates=effects.calls.filter(c=>c.action==='updateMarketCarer');assert.equal(updates.length,2);assert.deepEqual(updates[0].payload,updates[1].payload);assert.equal(updates[0].payload.revision,2);assert.ok(updates[0].payload.requestId);
 assert.equal(page.data.carerCanEdit,false);assert.equal(page.data.carer.status,'approved');assert.equal(page.data.carer.revision,3);assert.ok(!effects.calls.some(c=>c.action==='submitMarketCarer'));
});
test('photo cancellation retains selections and account switching rejects late identity photos',async t=>{
 const {page,handlers}=fixture(t,'market/pages/mine');handlers.listMyMarket=()=>({items:[]});await page.onLoad({carer:'1'});await fillCarer(page);
 global.wx.chooseMedia=o=>o.fail({errMsg:'chooseMedia:fail cancel'});await page.chooseCarerPhoto({currentTarget:{dataset:{side:'front'}}});assert.equal(page.data.carerForm.identityPhotos.front,carerFixture.photo);assert.equal(page.data.carerError,'');
 page.removeCarerPhoto({currentTarget:{dataset:{side:'front'}}});global.wx.chooseMedia=o=>o.success({tempFiles:[{tempFilePath:carerFixture.photo}]});handlers.bootstrap=()=>({mode:'demo',user:{id:'other'}});await page.chooseCarerPhoto({currentTarget:{dataset:{side:'front'}}});assert.equal(page.data.carerForm.identityPhotos.front,undefined);assert.match(page.data.carerError,/账号已变化/);
});
function fixture(t,route){
 const previous={wx:global.wx,Page:global.Page,call:s.api.call};let definition;const storage={};const effects={calls:[],routes:[],toasts:[]},handlers={getMarketOwner:()=>({owner:{id:'owner',revision:1,phone:'13800000000',identityPhotos:carerFixture.application.identityPhotos,status:'registered'}}),bootstrap:()=>({mode:'demo',user:{id:'owner',isAdmin:true}}),getMarketCarer:()=>({carer:null,careEnabled:true}),listMarket:()=>({items:[],careEnabled:true})};
 global.wx={getStorageSync:key=>structuredClone(storage[key]),setStorageSync:(key,value)=>{storage[key]=structuredClone(value);},showShareMenu(){},hideShareMenu(){},stopPullDownRefresh(){},enableAlertBeforeUnload(){},disableAlertBeforeUnload(){},showToast:o=>effects.toasts.push(o.title),navigateTo:o=>effects.routes.push(o.url),redirectTo:o=>effects.routes.push(o.url),showModal:o=>o.success({confirm:true})};
 global.Page=value=>{definition=value;};s.api.call=async(action,payload={})=>{effects.calls.push({action,payload:structuredClone(payload)});if(!handlers[action])throw new Error('Unexpected '+action);return handlers[action](payload);};
 const file=require.resolve('../miniprogram/'+route+'/index.js');delete require.cache[file];require(file);
 const spawnPage=()=>({...definition,data:structuredClone(definition.data),setData(values){assert.ok(!this._closed);Object.assign(this.data,values);}});const page=spawnPage();
 t.after(()=>{page.onUnload();global.wx=previous.wx;global.Page=previous.Page;s.api.call=previous.call;});return {page,handlers,effects,spawnPage,storage};
}
test('adoption trial entrance requires the browser bridge and never appears in native or active trial',async t=>{
 const {page,spawnPage}=fixture(t,'pages/market');await page.onLoad();assert.equal(page.data.adoptionTrialAvailable,false);
 let entered=0;global.wx.__preview=true;global.wx.__startAdoptionTrial=()=>entered++;
 const normal=spawnPage();await normal.onLoad();assert.equal(normal.data.adoptionTrialAvailable,false);normal.startAdoptionTrial();assert.equal(entered,0);
 global.wx.__developmentMode=true;
 const preview=spawnPage();await preview.onLoad();assert.equal(preview.data.adoptionTrialAvailable,true);preview.startAdoptionTrial();assert.equal(entered,1);
 global.wx.__adoptionTrial=true;const active=spawnPage();await active.onLoad();assert.equal(active.data.adoptionTrialAvailable,false);active.startAdoptionTrial();assert.equal(entered,1);
});
function fillAdoption(page){for(const [key,value] of Object.entries({title:'仅测试的小猫送养',city:'上海',district:'闵行区',description:'测试场景，填写足够完整的宠物介绍',age:'3个月',health:'尚未接种疫苗，已驱虫',reason:'照顾不了新生小猫',requirements:'有稳定住所，家人同意'}))page.input(event(key,value));page.consent();}
test('care publication restores photos, selections and service choices after reopening, isolated by account',async t=>{
 const {page,spawnPage,handlers}=fixture(t,'market/pages/compose'),old=s.api.resumeUploads;
 t.after(()=>s.api.resumeUploads=old);
 let uploads={completed:[{ticketId:'pet-photo',fileId:'local://pet.png'}],pending:[],failures:[]};s.api.resumeUploads=async()=>uploads;
 await page.onLoad({kind:'care'});assert.equal(page.data.photos.length,1);assert.deepEqual(page.data.selectedTickets,[]);
 page.selectPhoto(event('',null,'pet-photo'));page.input(event('title','主人尚未发布的照护任务'));page.chooseCareVisits({detail:{value:2}});page.chooseServiceTask(event('',null,'brush'));page.onUnload();
 const next=spawnPage();await next.onLoad({kind:'care'});
 assert.deepEqual(next.data.selectedTickets,['pet-photo']);assert.equal(next.data.photos[0].selected,true);assert.equal(next.data.serviceVisits,3);assert.ok(next.data.serviceTasks.includes('brush'));assert.ok(next.data.serviceTaskChoices.find(x=>x.id==='brush').selected);assert.equal(next.data.form.title,'主人尚未发布的照护任务');
 await next.checkPhotos();assert.equal(next.data.photos.length,1);next.onUnload();
 handlers.bootstrap=()=>({mode:'demo',user:{id:'another'}});uploads={completed:[],pending:[],failures:[]};const other=spawnPage();await other.onLoad({kind:'care'});assert.deepEqual(other.data.photos,[]);assert.deepEqual(other.data.form,{});assert.equal(other.data.serviceVisits,0);other.onUnload();
});
test('care photo refresh failure keeps the saved photo and reports the error',async t=>{
 const {page,spawnPage}=fixture(t,'market/pages/compose'),old=s.api.resumeUploads;t.after(()=>s.api.resumeUploads=old);
 s.api.resumeUploads=async()=>({completed:[{ticketId:'pet-photo',fileId:'local://pet.png'}],pending:[],failures:[]});await page.onLoad({kind:'care'});page.selectPhoto(event('',null,'pet-photo'));page.onUnload();
 s.api.resumeUploads=async()=>{throw Error('照片列表暂时无法读取');};const next=spawnPage();await next.onLoad({kind:'care'});assert.equal(next.data.photos.length,1);assert.match(next.data.photoLoadError,/照片列表暂时无法读取/);next.onUnload();
});
test('care uploaded photos expand and collapse without clearing selections or refetching to collapse',async t=>{
 const {page}=fixture(t,'market/pages/compose'),old=s.api.resumeUploads;t.after(()=>s.api.resumeUploads=old);let calls=0;
 s.api.resumeUploads=async()=>{calls++;return {completed:[{ticketId:'chosen',fileId:'local://chosen'},{ticketId:'history',fileId:'local://history'}],pending:[],failures:[]};};
 await page.onLoad({kind:'care'});page.selectPhoto(event('',null,'chosen'));assert.equal(page.data.photosExpanded,false);
 await page.checkPhotos();assert.equal(page.data.photosExpanded,true);const openedCalls=calls;
 await page.checkPhotos();assert.equal(page.data.photosExpanded,false);assert.equal(calls,openedCalls);assert.deepEqual(page.data.selectedTickets,['chosen']);assert.equal(page.data.photos.length,2);
 s.api.resumeUploads=async()=>{throw Error('暂时无法读取照片');};await page.checkPhotos();assert.equal(page.data.photosExpanded,false);assert.equal(page.data.photos.length,2);assert.deepEqual(page.data.selectedTickets,['chosen']);
});
test('care photo refresh ignores another account and deleted photos stay deleted on reopen',async t=>{
 const {page,handlers,spawnPage}=fixture(t,'market/pages/compose'),old={resume:s.api.resumeUploads,discard:s.api.discardUploads};t.after(()=>Object.assign(s.api,{resumeUploads:old.resume,discardUploads:old.discard}));
 let result={completed:[{ticketId:'pet-photo',fileId:'local://pet.png'}],pending:[],failures:[]};s.api.resumeUploads=async()=>result;await page.onLoad({kind:'care'});page.selectPhoto(event('',null,'pet-photo'));
 s.api.resumeUploads=async()=>{handlers.bootstrap=()=>({mode:'demo',user:{id:'another'}});return {completed:[{ticketId:'other-private-photo',fileId:'local://other.png'}],pending:[],failures:[]};};
 await page.checkPhotos();assert.deepEqual(page.data.photos.map(p=>p.ticketId),['pet-photo']);
 handlers.bootstrap=()=>({mode:'demo',user:{id:'owner'}});s.api.resumeUploads=async()=>result;s.api.discardUploads=async()=>{result={completed:[],pending:[],failures:[]};return result;};await page.removePhoto(event('',null,'pet-photo'));page.onUnload();
 const next=spawnPage();await next.onLoad({kind:'care'});assert.deepEqual(next.data.photos,[]);assert.deepEqual(next.data.selectedTickets,[]);next.onUnload();
});
test('market tabs and filters send independent queries and retain empty states',async t=>{
 const {page,effects}=fixture(t,'pages/market');await page.onLoad();await page.filter(event('',null,'cat'));await page.selectTab(event('',null,'care'));
 const queries=effects.calls.filter(c=>c.action==='listMarket').map(c=>c.payload);assert.equal(queries[1].petType,'cat');assert.equal(queries[2].kind,'care');assert.equal(queries[2].serviceType,'');assert.equal(queries[2].petType,undefined);assert.deepEqual(page.data.items,[]);
 page.publish();assert.equal(effects.routes[0],'/market/pages/compose/index?kind=care');
});
test('trial utility shortcuts require the preview bridge and close when filtering or leaving',async t=>{
 const {page,spawnPage}=fixture(t,'pages/market');await page.onLoad();assert.equal(page.data.trialUtilitiesAvailable,false);
 let opened='',closed=0;global.wx.__preview=true;global.wx.__adoptionTrial=true;global.wx.__openAdoptionUtility=(id)=>opened=id;global.wx.__closeAdoptionUtility=()=>closed++;
 global.wx.__adoptionTrial=false;const ordinary=spawnPage();await ordinary.onLoad();assert.equal(ordinary.data.trialUtilitiesAvailable,true);assert.equal(ordinary.data.adoptionTrialAvailable,false);
 global.wx.__adoptionTrial=true; const trial=spawnPage();await trial.onLoad();assert.equal(trial.data.trialUtilitiesAvailable,true);
 trial.toggleFilterMenu(event('',null,'pet'));trial.openTrialUtility(event('',null,'feedback'));assert.equal(opened,'feedback');assert.equal(trial.data.filterMenu,'');
 trial.openTrialUtility(event('',null,'invalid'));assert.equal(opened,'feedback');
 trial.toggleFilterMenu(event('',null,'status'));const before=closed;trial.onHide();assert.equal(closed,before+1);
});
test('adoption filter menus open independently and collapse after selection or tab change',async t=>{
 const {page,effects}=fixture(t,'pages/market');await page.onLoad();const calls=effects.calls.length;
 assert.equal(page.data.filterMenu,'');page.toggleFilterMenu(event('',null,'pet'));assert.equal(page.data.filterMenu,'pet');
 page.toggleFilterMenu(event('',null,'status'));assert.equal(page.data.filterMenu,'status');assert.equal(effects.calls.length,calls);
 page.toggleFilterMenu(event('',null,'status'));assert.equal(page.data.filterMenu,'');
 page.toggleFilterMenu(event('',null,'pet'));await page.filter(event('',null,'dog'));assert.equal(page.data.filterMenu,'');assert.equal(page.data.petFilterLabel,'狗狗');
 page.toggleFilterMenu(event('',null,'status'));await page.selectAdoptionStatus(event('',null,'adopted'));assert.equal(page.data.filterMenu,'');assert.equal(page.data.statusFilterLabel,'已领养');assert.equal(page.params().petType,'dog');
 page.toggleFilterMenu(event('',null,'pet'));await page.selectTab(event('',null,'care'));assert.equal(page.data.filterMenu,'');
 await page.selectTab(event('',null,'adoption'));assert.equal(page.data.petFilterLabel,'全部类型');assert.equal(page.data.statusFilterLabel,'全部状态');
});
test('adoption status filters combine with search and prevent opening unrelated cover cards',async t=>{
 const {page,handlers,effects}=fixture(t,'pages/market');
 handlers.listMarket=()=>({items:[{id:'available',kind:'adoption',status:'open',photos:[],canViewDetail:true},{id:'private',kind:'adoption',status:'matched',photos:['cover'],canViewDetail:false},{id:'mine',kind:'adoption',status:'completed',photos:['cover'],canViewDetail:true}]});
 await page.onLoad();assert.deepEqual(page.data.items.map(r=>r.adoptionStatusText),['待领养','领养中','已领养']);assert.deepEqual(page.data.items.map(r=>r.coverOnly),[false,true,true]);
 page.input(event('query','猫'));page.input(event('city','上海'));await page.filter(event('',null,'cat'));await page.selectAdoptionStatus(event('',null,'processing'));
 assert.deepEqual(page.params(),{kind:'adoption',query:'猫',city:'上海',petType:'cat',adoptionStatus:'processing'});
 page.open(event('',null,'private'));page.open(event('',null,'missing'));assert.equal(effects.routes.length,0);
 page.open(event('',null,'mine'));assert.equal(effects.routes[0],'/market/pages/detail/index?id=mine');
 await page.selectTab(event('',null,'care'));assert.equal(page.params().adoptionStatus,undefined);
 await page.selectTab(event('',null,'adoption'));assert.equal(page.data.adoptionStatus,'');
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
 const {page,handlers,effects}=fixture(t,'market/pages/compose');await page.onLoad({kind:'care'});assert.ok(!page.data.fields.some(f=>f.key==='description'));handlers.createMarketListing=()=>({item:{id:'care-record'}});
 for(const field of page.data.fields)page.input(event(field.key,field.key==='price'?'60.25':field.key==='serviceDate'?'2099-01-01':'仅测试表单内容'));
 page.data.serviceVisits=1;page.data.selectedTickets=['care-photo'];page.consent();await page.submit();const payload=effects.calls.find(c=>c.action==='createMarketListing').payload;assert.equal(payload.photoTickets[0],'care-photo');assert.equal(payload.unitPriceCents,6025);assert.equal(payload.priceCents,undefined);assert.equal(payload.price,undefined);assert.equal(payload.kind,'care');assert.equal(payload.description,undefined);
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
 page.adoptionIntent({currentTarget:{dataset:{id:'followup',day:7}}});page.workflowInput(event('food','吃喝正常'));page.workflowInput(event('energy','活跃'));page.workflowInput(event('wellbeing',null,'well'));page.workflowInput(event('note','正在适应新环境'));page.data.followupTickets=['ticket-one'];let n=0;handlers.recordAdoptionFollowup=()=>{if(!n++)throw new Error('network uncertain');return {item:{id:'adopt'}};};await page.submitWorkflow();assert.equal(page.data.workflowLocked,true);page.workflowInput(event('note','不得覆盖已在途内容'));await page.submitWorkflow();const calls=effects.calls.filter(c=>c.action==='recordAdoptionFollowup');assert.equal(calls.length,2);assert.deepEqual(calls[0].payload,calls[1].payload);assert.deepEqual(calls[0].payload.photoTickets,['ticket-one']);assert.equal(page.data.workflowLocked,false);
});
test('my-market tasks link back to the original listing rather than the reminder identifier',async t=>{
 const {page,handlers,effects}=fixture(t,'market/pages/mine');handlers.listMyMarket=()=>({items:[]});handlers.listMarketTasks=()=>({items:[{id:'adopt-day-3',listingId:'adopt',title:'测试回访',note:'第3天回访'}]});await page.onLoad({});await page.select(event('',null,'tasks'));assert.equal(page.data.items[0].listingId,'adopt');page.open({currentTarget:{dataset:{id:'adopt-day-3',listingId:'adopt'}}});assert.equal(effects.routes[0],'/market/pages/detail/index?id=adopt');
});
test('publish drafts recover the same uncertain request after leaving and reopening the page',async t=>{
 const {page,handlers,effects,spawnPage,storage}=fixture(t,'market/pages/compose');await page.onLoad({kind:'adoption'});fillAdoption(page);handlers.createMarketListing=()=>{throw new Error('response lost');};await page.submit();page.onUnload();
 const next=spawnPage();await next.onLoad({kind:'adoption'});assert.equal(next.data.locked,true);assert.equal(next.data.draftRestored,true);assert.equal(next.data.form.title,'仅测试的小猫送养');handlers.createMarketListing=()=>({item:{id:'same-record'}});await next.submit();const calls=effects.calls.filter(c=>c.action==='createMarketListing');assert.deepEqual(calls[0].payload,calls[1].payload);assert.deepEqual(storage['youchong.privateDrafts.v1'],{});next.onUnload();assert.deepEqual(storage['youchong.privateDrafts.v1'],{});
});
test('followup draft recovery preserves its uncertain request across page instances',async t=>{
 const {page,handlers,effects,spawnPage}=fixture(t,'market/pages/detail');handlers.bootstrap=()=>({mode:'demo',user:{id:'alice'}});handlers.getMarketListing=()=>({item:{id:'adopt',kind:'adoption',workflowVersion:2,title:'测试领养',status:'followup',isOwner:false,isParticipant:true,selectedId:'alice',photos:[],followups:[]}});await page.onLoad({id:'adopt'});page.adoptionIntent({currentTarget:{dataset:{id:'followup',day:3}}});page.workflowInput(event('food','猫咪吃喝正常'));page.workflowInput(event('energy','活跃'));page.workflowInput(event('wellbeing',null,'well'));page.workflowInput(event('note','正在适应环境'));handlers.recordAdoptionFollowup=()=>{throw new Error('response lost');};await page.submitWorkflow();page.onUnload();const next=spawnPage();await next.onLoad({id:'adopt'});assert.equal(next.data.workflowLocked,true);handlers.recordAdoptionFollowup=()=>({item:{id:'adopt'}});await next.submitWorkflow();const calls=effects.calls.filter(c=>c.action==='recordAdoptionFollowup');assert.deepEqual(calls[0].payload,calls[1].payload);next.onUnload();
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
test('historical agreement data is retained without rendering the removed history section',async t=>{
 const {page,handlers}=fixture(t,'market/pages/detail');
 handlers.getMarketListing=()=>({item:{id:'adopt',kind:'adoption',workflowVersion:2,status:'matched',isParticipant:false,photos:[],agreementHistory:[{version:1,pet:{title:'测试猫',details:{}},note:'MY_OLD_AGREEMENT',cancelledAt:1800000000000}]}});
 await page.onLoad({id:'adopt'});assert.match(page.data.item.agreementHistory[0].readableText,/MY_OLD_AGREEMENT/);assert.equal(page.data.item.agreementHistory[0].note,'MY_OLD_AGREEMENT');
 const template=require('node:fs').readFileSync(require('node:path').join(__dirname,'../miniprogram/market/pages/detail/index.wxml'),'utf8');assert.doesNotMatch(template,/历史领养约定|复制可查看的协议记录|copyAdoptionRecord|item.agreementHistory/);
});
test('reapplication button is available for unselected adoption applicants only after reopening',async t=>{
 const {page,handlers}=fixture(t,'market/pages/detail');let row={id:'adopt',kind:'adoption',workflowVersion:2,status:'open',isOwner:false,photos:[],myApplication:{status:'not_selected'}};
 handlers.getMarketListing=()=>({item:row,careEnabled:true});await page.onLoad({id:'adopt'});assert.equal(page.data.canApply,true);
 for(const patch of [{status:'matched'},{status:'open',myApplication:{status:'rejected'}},{kind:'care',myApplication:{status:'not_selected'}}]){row={...row,...patch};await page.refresh();assert.equal(page.data.canApply,false);}
});
test('adoption form saves pet species and breed with separate proof uploads',async t=>{
 const {page,handlers,effects,spawnPage}=fixture(t,'market/pages/compose');const old={upload:s.api.uploadImages,resume:s.api.resumeUploads};t.after(()=>{s.api.uploadImages=old.upload;s.api.resumeUploads=old.resume;});
 let result={completed:[],pending:[],failures:[]};s.api.resumeUploads=async()=>result;s.api.uploadImages=async()=>{result={completed:[{ticketId:'proof-vaccine',fileId:'local://proof'}],pending:[],failures:[]};return result;};
 await page.onLoad({kind:'adoption'});assert.ok(!page.data.fields.some(f=>f.key==='description'));
 page.select(event('petType',null,'dog'));page.adoptionInput(event('breed','柯基'));
 page.adoptionInput(event('vaccination',null,'document_available'));await page.uploadMedical(event('vaccination'));assert.equal(page.data.medicalUploads.vaccination[0].ticketId,'proof-vaccine');
 page.applyPhotos(result);assert.equal(page.data.photos.length,0);page.onUnload();const next=spawnPage();await next.onLoad({kind:'adoption'});
 assert.equal(next.data.medicalUploads.vaccination[0].ticketId,'proof-vaccine');assert.equal(next.data.petType,'dog');assert.equal(next.data.adoptionDetails.breed,'柯基');fillAdoption(next);handlers.createMarketListing=()=>({item:{id:'new'}});await next.submit();
 const payload=effects.calls.find(c=>c.action==='createMarketListing').payload;assert.equal(payload.petType,'dog');assert.equal(payload.adoptionDetails.breed,'柯基');assert.equal(payload.description,undefined);assert.deepEqual(payload.medicalTickets.vaccination,['proof-vaccine']);assert.equal(next.data.evidenceOptions[0].label,'未知 / 没有');next.onUnload();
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
test('care publication selects count and tasks, keeps the primary service and removes incompatible tasks',async t=>{
 const {page}=fixture(t,'market/pages/compose');await page.onLoad({kind:'care'});
 page.chooseCareVisits({detail:{value:'1'}});assert.equal(page.data.serviceVisits,2);
 page.chooseServiceTask(event('',null,'water'));assert.deepEqual(page.data.serviceTasks,['feed','water']);
 page.select(event('serviceType',null,'walk'));assert.deepEqual(page.data.serviceTasks,['water','walk']);
 page.chooseServiceTask(event('',null,'walk'));assert.ok(page.data.serviceTasks.includes('walk'));
 assert.ok(!page.data.serviceTaskChoices.some(t=>t.id==='feed'));
});
test('care visit checklist sends exact chosen items and never guesses safety confirmations',async t=>{
 const {page,handlers,effects}=fixture(t,'market/pages/detail');const {plan,exit}=require('./helpers/care-safety-fixture');const row={id:'care',kind:'care',status:'matched',isOwner:false,isParticipant:true,selectedId:'owner',photos:[],careService:{...plan,version:1,ownerAcceptedAt:1,applicantAcceptedAt:1},careVisits:[{number:1,startedAt:1800000000000}],careRevision:2};handlers.getMarketListing=()=>({item:row,careEnabled:true});await page.onLoad({id:'care'});
 page.openCarePanel(event('',null,'finish'));assert.deepEqual(page.data.careExit,{});for(const id of plan.tasks)page.careCheck(event('task',null,id));for(const id of Object.keys(exit))page.careCheck(event('exit',null,id));handlers.finishCareVisit=()=>({item:row});await page.submitCarePanel();const p=effects.calls.find(c=>c.action==='finishCareVisit').payload;assert.deepEqual(p.tasks,plan.tasks);assert.deepEqual(p.exit,exit);assert.equal(p.visit,1);assert.equal(p.version,1);assert.equal(p.outcome,'done');
});
test('care completion directly submits the displayed revision, preserves uncertain retries and blocks account switching',async t=>{
 const {page,handlers,effects}=fixture(t,'market/pages/detail');const {plan,exit}=require('./helpers/care-safety-fixture');
 const row={id:'care',kind:'care',status:'matched',isOwner:true,isParticipant:true,photos:[],careService:{...plan,version:2},careVisits:[1,2].map(number=>({number,startedAt:1,finishedAt:2,result:{tasks:plan.tasks,exit,outcome:'done'}})),careRevision:7};
 handlers.getMarketListing=()=>({item:row,careEnabled:true});await page.onLoad({id:'care'});
 handlers.confirmMarketCompletion=()=>{throw Error('网络中断');};await page.confirmCareCompletion();
 const sent=effects.calls.find(c=>c.action==='confirmMarketCompletion').payload;assert.deepEqual(sent,{id:'care',version:2,revision:7,accepted:true});assert.equal(page.data.carePanel,'');assert.equal(page.data.careLocked,true);
 row.careRevision=8;await page.refresh();handlers.confirmMarketCompletion=()=>{throw Object.assign(new Error('记录已变化'),{code:'CARE_CHANGED'});};await page.retryCare();
 assert.equal(effects.calls.filter(c=>c.action==='confirmMarketCompletion')[1].payload.revision,7);assert.equal(page.data.careLocked,false);
 handlers.bootstrap=()=>({mode:'demo',user:{id:'another'}});await page.confirmCareCompletion();assert.equal(effects.calls.filter(c=>c.action==='confirmMarketCompletion').length,2);assert.match(page.data.careError,/账号已变化/);
});
test('care task applications can submit without redundant typed experience',async t=>{
 const {page,handlers,effects}=fixture(t,'market/pages/detail');handlers.getMarketListing=()=>({item:{id:'care',kind:'care',status:'open',photos:[]},careEnabled:true});await page.onLoad({id:'care'});page.intent(event('',null,'apply'));page.consent();handlers.applyMarket=()=>({item:{id:'care'}});await page.submit();assert.match(effects.calls.find(c=>c.action==='applyMarket').payload.note,/确认可按约定时间/);
});

test('adoption applicant portrait is required, preserves pending uploads and freezes uncertain retries',async t=>{
 const {page,handlers,effects,spawnPage}=fixture(t,'market/pages/apply'),old={upload:s.api.uploadImages,resume:s.api.resumeUploads};t.after(()=>{s.api.uploadImages=old.upload;s.api.resumeUploads=old.resume;});
 handlers.getMarketListing=()=>({item:{id:'adopt',kind:'adoption',workflowVersion:2,status:'open',photos:[]}});await page.onLoad({id:'adopt'});page.consent();page.adultConsent();
 await page.submit();assert.match(page.data.formError,/半身照片/);assert.equal(effects.calls.some(c=>c.action==='applyMarket'),false);
 let result={completed:[],pending:[],failures:[]};s.api.resumeUploads=async()=>result;s.api.uploadImages=async()=>result={completed:[],pending:[{ticketId:'portrait-one',message:'审核中'}],failures:[]};
 await page.uploadPortrait();await page.submit();assert.match(page.data.formError,/尚未审核通过/);
 result={completed:[{ticketId:'portrait-one',fileId:'local://portrait'}],pending:[],failures:[]};await page.checkPortrait();
 handlers.applyMarket=()=>{throw new Error('response lost');};await page.submit();assert.equal(page.data.applicationLocked,true);page.removePortrait();page.onUnload();
 const next=spawnPage();await next.onLoad({id:'adopt'});assert.equal(next.data.applicationLocked,true);assert.equal(next.data.portrait.ticketId,'portrait-one');handlers.applyMarket=()=>({item:{id:'adopt'}});await next.submit();
 const calls=effects.calls.filter(c=>c.action==='applyMarket');assert.equal(calls.length,2);assert.deepEqual(calls[0].payload,calls[1].payload);assert.equal(calls[0].payload.portraitTicket,'portrait-one');assert.equal(next.data.portrait,null);next.onUnload();
});
test('new adoption applications omit removed fields even when older draft text exists',async t=>{
 const {page,handlers,effects}=fixture(t,'market/pages/apply');handlers.getMarketListing=()=>({item:{id:'adopt',kind:'adoption',workflowVersion:2,status:'open',photos:[]}});handlers.applyMarket=()=>({item:{id:'adopt'}});
 await page.onLoad({id:'adopt'});page.setData({portrait:{status:'complete',ticketId:'portrait-new'},conditions:{household:'旧草稿内容',housing:'住所允许养宠',experience:'具有养宠经验',carePlan:'每天照顾宠物',medicalPlan:'及时就医'},note:'旧草稿中已删除的申请说明',adultConfirmed:true,accepted:true});
 assert.equal(page.data.conditionFields.some(f=>f.key==='household'),false);await page.submit();
 const payload=effects.calls.find(c=>c.action==='applyMarket').payload;assert.equal(Object.hasOwn(payload,'note'),false);assert.equal(Object.hasOwn(payload.conditions,'household'),false);assert.equal(payload.conditions.housing,'住所允许养宠');
});
test('portrait upload ignores cancellation and rejects a photo returned after account switching',async t=>{
 const {page,handlers}=fixture(t,'market/pages/apply'),old={upload:s.api.uploadImages,resume:s.api.resumeUploads};t.after(()=>{s.api.uploadImages=old.upload;s.api.resumeUploads=old.resume;});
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

 test('adoption apply navigates to its own page without expanding an inline form',async t=>{
 const {page,handlers,effects}=fixture(t,'market/pages/detail');handlers.getMarketListing=()=>({item:{id:'adopt',kind:'adoption',workflowVersion:2,status:'open',photos:[]}});
 await page.onLoad({id:'adopt'});page.intent(event('',null,'apply'));
 assert.deepEqual(effects.routes,['/market/pages/apply/index?id=adopt']);assert.equal(page.data.intent,'');
 });

test('separate application page migrates the inline draft once and survives detail saves',async t=>{
 const {page,handlers,storage,spawnPage,effects}=fixture(t,'market/pages/apply');
 const draftKey='market:demo:owner:detail:adopt',newKey='market:demo:owner:apply:adopt';
 storage['youchong.privateDrafts.v1']={[draftKey]:{values:{intent:'apply',conditions:{housing:'允许养猫的住所'},portrait:{ticketId:'saved-photo',status:'complete'},adultConfirmed:true,accepted:true}}};
 handlers.getMarketListing=()=>({item:{id:'adopt',kind:'adoption',workflowVersion:2,status:'open',photos:[]}});
 await page.onLoad({id:'adopt'});assert.equal(page.data.conditions.housing,'允许养猫的住所');
 page.conditionInput(event('housing','返回前修改的住所'));page.onHide();
 const adoption=require('../miniprogram/market/pages/detail/_adoption');
 const detail={id:'adopt',data:{},setData(v){Object.assign(this.data,v);}};
 Object.assign(detail.data,adoption.restore(detail,{mode:'demo',user:{id:'owner'}}));
 assert.equal(detail.data.intent,'');assert.equal(detail.data.applicationLocked,false);
 adoption.methods.saveWorkflowDraft.call(detail);
 assert.equal(storage['youchong.privateDrafts.v1'][newKey].values.conditions.housing,'返回前修改的住所');
 const next=spawnPage();await next.onLoad({id:'adopt'});assert.equal(next.data.conditions.housing,'返回前修改的住所');
 handlers.applyMarket=()=>({item:{id:'adopt'}});await next.submit();
 assert.equal(effects.routes.at(-1),'/market/pages/detail/index?id=adopt');next.onUnload();
 const again=spawnPage();await again.onLoad({id:'adopt'});assert.deepEqual(again.data.conditions,{});assert.equal(again.data.portrait,null);again.onUnload();
 // The first instance is now obsolete; don't simulate an impossible unload
 // after a new instance has already submitted and left the same stack slot.
 page._workflowDraftKey=null;
});

test('direct application routes block owners, other listing kinds and unavailable listings',async t=>{
 const {page,handlers,effects}=fixture(t,'market/pages/apply');
 for(const row of [
  {kind:'care',status:'open'},
  {kind:'adoption',status:'open',isOwner:true},
  {kind:'adoption',status:'open',ownerId:'owner'},
  {kind:'adoption',status:'closed'},
  {kind:'adoption',status:'open',myApplication:{status:'pending'}}
 ]){
  handlers.getMarketListing=()=>({item:{id:'adopt',workflowVersion:2,photos:[],...row}});
  await page.onLoad({id:'adopt'});assert.ok(page.data.error||!page.data.canApply);await page.submit();
 }
 assert.equal(effects.calls.some(c=>c.action==='applyMarket'),false);
});

test('application drafts remain scoped to the applicant account',async t=>{
 const {page,handlers,spawnPage}=fixture(t,'market/pages/apply');handlers.getMarketListing=()=>({item:{id:'adopt',kind:'adoption',workflowVersion:2,status:'open',photos:[]}});
 await page.onLoad({id:'adopt'});page.conditionInput(event('housing','第一个人的住所'));page.onHide();
 handlers.bootstrap=()=>({mode:'demo',user:{id:'another'}});const other=spawnPage();await other.onLoad({id:'adopt'});assert.deepEqual(other.data.conditions,{});assert.equal(other.data.portrait,null);other.onUnload();
});

test('expanded adoption species restore from drafts without showing the restoration notice',async t=>{
 const {page,spawnPage}=fixture(t,'market/pages/compose');await page.onLoad({kind:'adoption'});
 const expected=['cat','dog','rabbit','hamster','guinea_pig','bird','fish','turtle','other'];
 assert.deepEqual(page.data.petTypeOptions.map(o=>o.id),expected);
 for(const petType of expected){page.select(event('petType',null,petType));assert.equal(page.data.petType,petType);}
 page.select(event('petType',null,'rabbit'));page.onUnload();const next=spawnPage();await next.onLoad({kind:'adoption'});assert.equal(next.data.petType,'rabbit');next.onUnload();
 const template=require('node:fs').readFileSync(require('node:path').join(__dirname,'../miniprogram/market/pages/compose/index.wxml'),'utf8');
 assert.doesNotMatch(template,/已恢复本账号的本机草稿|提交前请重新确认资料与声明/);
});

test('removing an uploaded pet photo cancels selection, frees its slot and persists the draft',async t=>{
 const {page,spawnPage}=fixture(t,'market/pages/compose');const old=s.api.discardUploads;t.after(()=>s.api.discardUploads=old);const discarded=[];
 s.api.discardUploads=async ids=>{discarded.push(ids);return {completed:[],pending:[],failures:[]};};await page.onLoad({kind:'adoption'});
 page.setData({photos:[{ticketId:'history',fileId:'local://history',selected:true},{ticketId:'keep',fileId:'local://keep',selected:true}],selectedTickets:['history','keep'],existingPhotos:['local://published'],medicalUploads:{vaccination:[{ticketId:'medical'}]}});page.dirty();
 await page.removePhoto(event('',null,'history'));assert.deepEqual(discarded,[['history']]);assert.deepEqual(page.data.selectedTickets,['keep']);assert.deepEqual(page.data.photos.map(p=>p.ticketId),['keep']);assert.deepEqual(page.data.existingPhotos,['local://published']);assert.equal(page.data.medicalUploads.vaccination[0].ticketId,'medical');
 page.onUnload();const restored=spawnPage();await restored.onLoad({kind:'adoption'});assert.deepEqual(restored.data.selectedTickets,['keep']);assert.deepEqual(restored.data.photos.map(p=>p.ticketId),['keep']);restored.onUnload();
});
test('photo deletion protects cancellation, failed cleanup, locked submissions and account changes',async t=>{
 const {page,handlers}=fixture(t,'market/pages/compose');const old=s.api.discardUploads;t.after(()=>s.api.discardUploads=old);let calls=0;
 s.api.discardUploads=async()=>{calls++;throw new Error('删除失败，请重试');};await page.onLoad({kind:'adoption'});page.setData({photos:[{ticketId:'history',selected:true}],selectedTickets:['history'],photoIssues:[{ticketId:'pending',message:'审核中'}]});
 global.wx.showModal=o=>o.success({confirm:false});await page.removePhoto(event('',null,'history'));assert.equal(calls,0);
 global.wx.showModal=o=>o.success({confirm:true});page.setData({locked:true});await page.removePhoto(event('',null,'history'));assert.equal(calls,0);page.setData({locked:false});
 await page.removePhoto(event('',null,'history'));assert.equal(calls,1);assert.deepEqual(page.data.selectedTickets,['history']);assert.equal(page.data.photos.length,1);
 handlers.bootstrap=()=>({mode:'demo',user:{id:'different'}});await page.removePhoto(event('',null,'history'));assert.equal(calls,1);assert.deepEqual(page.data.selectedTickets,['history']);
});
test('failed and pending photo uploads can be removed without dropping other attachments',async t=>{
 const {page}=fixture(t,'market/pages/compose');const old=s.api.discardUploads;t.after(()=>s.api.discardUploads=old);s.api.discardUploads=async ids=>{assert.deepEqual(ids,['failed']);return {completed:[],pending:[],failures:[]};};await page.onLoad({kind:'adoption'});
 page.setData({photos:[{ticketId:'keep',selected:true}],selectedTickets:['keep'],photoIssues:[{ticketId:'failed',message:'上传失败'},{ticketId:'pending',message:'审核中'}]});await page.removePhoto(event('',null,'failed'));assert.deepEqual(page.data.photoIssues.map(p=>p.ticketId),['pending']);assert.deepEqual(page.data.selectedTickets,['keep']);
});

test('application prefill is only available in the browser adoption trial and respects locked forms',async t=>{
 const {page,handlers}=fixture(t,'market/pages/apply');let fills=0;
 handlers.getMarketListing=()=>({item:{id:'adopt',kind:'adoption',workflowVersion:2,status:'open',photos:[]}});
 wx.__prefillAdoptionApplication=p=>{assert.equal(p,page);fills++;};
 for(const flags of [{},{__preview:true},{__adoptionTrial:true},{__preview:true,__adoptionTrial:true}]){
  delete wx.__preview;delete wx.__adoptionTrial;Object.assign(wx,flags);
  await page.onLoad({id:'adopt'});
  const allowed=flags.__preview===true&&flags.__adoptionTrial===true;
  assert.equal(page.data.trialPrefillAvailable,allowed);page.prefillTrial();
 }
 assert.equal(fills,1);page.setData({applicationLocked:true});page.prefillTrial();assert.equal(fills,1);
 page.setData({applicationLocked:false,busy:true});page.prefillTrial();assert.equal(fills,1);
});
test('guided agreement validates before submission and saves an assembled record',async t=>{
 const {page,handlers,effects}=fixture(t,'market/pages/detail');
 handlers.getMarketListing=()=>({item:{id:'adopt',kind:'adoption',workflowVersion:2,status:'matched',isOwner:true,isParticipant:true,photos:[]}});
 await page.onLoad({id:'adopt'});page.adoptionIntent(event('',null,'agreement'));
 await page.submitWorkflow();assert.match(page.data.workflowError,/交接时间/);assert.equal(page.data.workflowLocked,false);assert.ok(!effects.calls.some(c=>c.action==='prepareAdoptionAgreement'));
 page.workflowInput(event('schedule','周六15:00'));await page.submitWorkflow();assert.match(page.data.workflowError,/交接地点/);
 page.workflowInput(event('place','公园南门'));page.workflowInput(event('supplies','航空箱'));
 assert.match(page.data.workflowPreview,/交接地点：公园南门/);
 handlers.prepareAdoptionAgreement=()=>({item:{id:'adopt'}});await page.submitWorkflow();
 assert.equal(effects.calls.find(c=>c.action==='prepareAdoptionAgreement').payload.note,'交接时间：周六15:00\n交接地点：公园南门\n随附用品：航空箱');
 assert.equal(page.data.workflowIntent,'');assert.equal(page.data.workflowDrafts['agreement:0'],undefined);
});
test('guided drafts preserve each stage and followup day through close and reload',async t=>{
 const {page,handlers,spawnPage}=fixture(t,'market/pages/detail');
 handlers.getMarketListing=()=>({item:{id:'adopt',kind:'adoption',workflowVersion:2,status:'matched',isOwner:true,isParticipant:true,photos:[]}});
 await page.onLoad({id:'adopt'});page.adoptionIntent(event('',null,'agreement'));page.workflowInput(event('schedule','待商定'));page.workflowInput(event('place','公园'));
 page.adoptionIntent(event('',null,'cancel'));page.workflowInput(event('reason',null,'other'));page.workflowInput(event('note','时间需重新安排'));page.cancelWorkflow();page.adoptionIntent(event('',null,'agreement'));assert.equal(page.data.workflowForm.place,'公园');
 page.adoptionIntent({currentTarget:{dataset:{id:'followup',day:3}}});assert.equal(page.data.workflowForm.wellbeing,'');page.workflowInput(event('food','正常'));page.data.followupPhotos=[{ticketId:'three'}];page.followupSelect(event('',null,'three'));
 page.adoptionIntent({currentTarget:{dataset:{id:'followup',day:7}}});assert.equal(page.data.workflowForm.food,'');assert.deepEqual(page.data.followupTickets,[]);page.workflowInput(event('food','吃得好'));page.onUnload();
 const next=spawnPage();await next.onLoad({id:'adopt'});assert.equal(next.data.workflowForm.food,'吃得好');assert.match(next.data.workflowPreview,/吃喝情况：吃得好/);
 next.adoptionIntent({currentTarget:{dataset:{id:'followup',day:3}}});assert.equal(next.data.workflowForm.food,'正常');assert.deepEqual(next.data.followupTickets,['three']);
 next.adoptionIntent(event('',null,'cancel'));assert.equal(next.data.workflowForm.note,'时间需重新安排');next.onUnload();
});
test('legacy workflow notes remain intact when reopening a saved old draft',async t=>{
 const {page,handlers,storage}=fixture(t,'market/pages/detail');
 const note='双方约好周末交接，原始文字\n保留第二行。';
 storage['youchong.privateDrafts.v1']={'market:demo:owner:detail:adopt':{values:{workflowIntent:'agreement',workflowForm:{note,day:0}},attempt:null}};
 handlers.getMarketListing=()=>({item:{id:'adopt',kind:'adoption',workflowVersion:2,status:'matched',isOwner:true,isParticipant:true,photos:[]}});
 await page.onLoad({id:'adopt'});assert.equal(page.data.workflowForm.note,note);assert.equal(page.data.workflowPreview,note);
 page.cancelWorkflow();page.adoptionIntent(event('',null,'agreement'));assert.equal(page.data.workflowForm.note,note);
});
test('agreement presentation hides version labels but confirms the exact stored revision and only edits additions',async t=>{
 const {page,handlers,effects}=fixture(t,'market/pages/detail');
 const agreement={version:8,terms:'平台固定约定，不可由用户修改。',pet:{title:'年糕',details:{}},note:'交接时间：周六\n交接地点：公园'};
 handlers.getMarketListing=()=>({item:{id:'adopt',kind:'adoption',status:'matched',isParticipant:true,isOwner:true,photos:[],agreement}});
 await page.onLoad({id:'adopt'});
 page.toggleAgreementSection(event('',null,'terms'));assert.equal(page.data.agreementTermsExpanded,true);
 page.adoptionIntent(event('',null,'agreement'));page.workflowInput(event('terms','不得保存这段输入'));
 assert.equal(page.data.workflowForm.terms,undefined);assert.equal(page.data.item.agreement.terms,agreement.terms);
 handlers.confirmAdoptionAgreement=()=>({item:{id:'adopt'}});await page.adoptionAction(event('',null,'agree'));
 assert.deepEqual(effects.calls.find(c=>c.action==='confirmAdoptionAgreement').payload,{id:'adopt',accepted:true,version:8});
});

test('adoption applicant details start collapsed, toggle independently and reset on account change',async t=>{
 const {page,handlers}=fixture(t,'market/pages/detail');
 handlers.getMarketListing=()=>({item:{id:'adopt',kind:'adoption',workflowVersion:2,status:'open',isOwner:true,photos:[],applications:[{userId:'alice',status:'pending'},{userId:'bob',status:'selected'}]}});
 await page.onLoad({id:'adopt'});assert.deepEqual(page.data.expandedApplicants,{});
 page.toggleApplicant(event('',null,'alice'));assert.equal(page.data.expandedApplicants.alice,true);assert.equal(page.data.expandedApplicants.bob,undefined);
 page.toggleApplicant(event('',null,'bob'));page.toggleApplicant(event('',null,'alice'));assert.equal(page.data.expandedApplicants.alice,false);assert.equal(page.data.expandedApplicants.bob,true);
 await page.refresh();assert.equal(page.data.expandedApplicants.bob,true);
 page.toggleApplicant(event('',null,'stranger'));assert.equal(page.data.expandedApplicants.stranger,undefined);
 handlers.bootstrap=()=>({mode:'demo',user:{id:'other'}});await page.refresh();assert.deepEqual(page.data.expandedApplicants,{});
});

test('scheduled followup trial entry is isolated and respects role and unsaved attempts',async t=>{
 const {page,handlers}=fixture(t,'market/pages/detail');let calls=[];
 handlers.getMarketListing=()=>({item:{id:'adopt',kind:'adoption',status:'followup',isParticipant:true,isOwner:false,photos:[]}});
 global.wx.__experienceAdoptionFollowup=async(p,day)=>calls.push(day);
 await page.onLoad({id:'adopt'});assert.equal(page.data.trialFollowupAvailable,false);
 await page.experienceFollowup({currentTarget:{dataset:{day:3}}});assert.deepEqual(calls,[]);
 global.wx.__preview=true;global.wx.__adoptionTrial=true;await page.refresh();assert.equal(page.data.trialFollowupAvailable,true);
 for(const day of [3,7,15,30])await page.experienceFollowup({currentTarget:{dataset:{day}}});assert.deepEqual(calls,[3,7,15,30]);
 for(const blocked of [{busy:true},{workflowLocked:true},{item:{...page.data.item,isOwner:true}},{item:{...page.data.item,isParticipant:false}}]){
  const old={...page.data};Object.assign(page.data,blocked);await page.experienceFollowup({currentTarget:{dataset:{day:3}}});page.data=old;
 }
 await page.experienceFollowup({currentTarget:{dataset:{day:4}}});assert.deepEqual(calls,[3,7,15,30]);
});

test('followup toggles inline and preserves text and photos independently for each day',async t=>{
 const {page,handlers}=fixture(t,'market/pages/detail'),scrolls=[];
 global.wx.nextTick=fn=>fn();global.wx.pageScrollTo=options=>scrolls.push(options);
 handlers.getMarketListing=()=>({item:{id:'adopt',kind:'adoption',status:'followup',isParticipant:true,isOwner:false,photos:[]}});
 await page.onLoad({id:'adopt'});
 const click={currentTarget:{dataset:{id:'followup',day:3}}};
 page.adoptionIntent(click);assert.equal(scrolls.length,0);
 page.workflowInput(event('food','吃饭正常'));
 assert.equal(page.data.workflowForm.food,'吃饭正常');
 page.data.followupTickets=['kept-photo'];page.data.followupPhotos=[{ticketId:'kept-photo',fileId:'local-photo',selected:true}];
 const draft=structuredClone(page.data.workflowForm);
 page.adoptionIntent(click);assert.equal(page.data.workflowIntent,'');assert.equal(scrolls.length,0);
 page.adoptionIntent(click);assert.equal(page.data.workflowIntent,'followup');assert.deepEqual(page.data.workflowForm,draft);assert.deepEqual(page.data.followupTickets,['kept-photo']);
 page.adoptionIntent({currentTarget:{dataset:{id:'followup',day:7}}});assert.equal(page.data.workflowForm.day,7);assert.deepEqual(page.data.followupTickets,[]);
 page.adoptionIntent(click);assert.deepEqual(page.data.workflowForm,draft);assert.deepEqual(page.data.followupTickets,['kept-photo']);
 page.data.workflowLocked=true;page.adoptionIntent(click);assert.equal(page.data.workflowIntent,'followup');page.data.workflowLocked=false;
 page.data.busy=true;page.adoptionIntent(click);assert.equal(page.data.workflowIntent,'followup');page.data.busy=false;
 assert.equal(scrolls.length,0);
});

test('saved followup summaries toggle independently without opening an editor',async t=>{
 const {page,handlers}=fixture(t,'market/pages/detail');
 handlers.getMarketListing=()=>({item:{id:'adopt',kind:'adoption',status:'followup',isParticipant:true,isOwner:false,photos:[],followups:[{requestId:'day3',day:3,createdAt:3},{requestId:'day7',day:7,createdAt:7}]}});
 await page.onLoad({id:'adopt'});assert.deepEqual(page.data.expandedFollowups,{});
 page.toggleFollowup(event('',null,'day3'));assert.equal(page.data.expandedFollowups.day3,true);assert.equal(page.data.workflowIntent,'');
 page.toggleFollowup(event('',null,'day7'));assert.equal(page.data.expandedFollowups.day7,true);
 page.toggleFollowup(event('',null,'day3'));assert.equal(page.data.expandedFollowups.day3,false);assert.equal(page.data.expandedFollowups.day7,true);
 page.toggleFollowup(event('',null,'missing'));assert.equal(page.data.expandedFollowups.missing,undefined);
 handlers.bootstrap=()=>({mode:'demo',user:{id:'another'}});await page.refresh();assert.deepEqual(page.data.expandedFollowups,{});
});

test('native publish prefill uses owned pet data without replacing entered fields or declarations',async t=>{
 const {page,handlers,effects}=fixture(t,'market/pages/compose');
 handlers.bootstrap=()=>({mode:'demo',user:{id:'owner',pets:[{id:'my-dog',name:'我的宠物',type:'dog',breed:'柯基',ageMonths:12}]}});
 await page.onLoad({kind:'adoption'});page.input(event('reason','用户填写的送养原因'));
 await page.prefillAdoption();
 assert.equal(page.data.petType,'dog');assert.equal(page.data.adoptionDetails.breed,'柯基');assert.match(page.data.form.age,/1.*岁/);
 assert.equal(page.data.form.reason,'用户填写的送养原因');assert.equal(page.data.accepted,false);assert.deepEqual(page.data.selectedTickets,[]);
 assert.ok(!effects.calls.some(c=>c.action==='createMarketListing'));
});
test('native application prefill reuses only own conditions and ignores sample bridge without trial flag',async t=>{
 const {page,handlers,effects}=fixture(t,'market/pages/apply');let sampleCalled=false;
 global.wx.__prefillAdoptionApplication=()=>{sampleCalled=true;};
 handlers.getMarketListing=({id})=>({item:{id,kind:'adoption',status:'open',isOwner:false,ownerId:'someone',photos:[],...(id==='old'?{myApplication:{conditions:{housing:'旧住房条件',experience:'有养猫经验',carePlan:'每日照护',medicalPlan:'定期就医',adultConfirmed:true}}}:{})}});
 handlers.listMyMarket=()=>({items:[{id:'old',kind:'adoption',title:'本人以前的申请',myApplication:{status:'withdrawn'}}]});
 await page.onLoad({id:'new'});page.conditionInput(event('housing','手工填写条件'));
 await page.prefillApplication();
 assert.equal(page.data.conditions.housing,'手工填写条件');assert.equal(page.data.conditions.experience,'有养猫经验');
 assert.equal(page.data.adultConfirmed,false);assert.equal(page.data.accepted,false);assert.equal(page.data.portrait,null);assert.equal(sampleCalled,false);
 assert.ok(!effects.calls.some(c=>c.action==='applyMarket'));
});
test('application prefill ignores a late response after switching accounts',async t=>{
 const {page,handlers}=fixture(t,'market/pages/apply');
 handlers.getMarketListing=()=>({item:{id:'new',kind:'adoption',status:'open',isOwner:false,photos:[]}});
 await page.onLoad({id:'new'});
 handlers.listMyMarket=()=>({items:[{id:'old',kind:'adoption',title:'旧申请',myApplication:{status:'withdrawn'}}]});
 handlers.getMarketListing=()=>{handlers.bootstrap=()=>({mode:'demo',user:{id:'other'}});return {item:{myApplication:{conditions:{experience:'不能填到其他账号'}}}};};
 await page.prefillApplication();assert.equal(page.data.conditions.experience,undefined);
});

test('care experience entry is browser-development-only and care route selects the right tab',async t=>{
 const {spawnPage}=fixture(t,'pages/market');let entered=0;
 global.wx.__preview=true;global.wx.__startCareTrial=()=>entered++;
 const ordinary=spawnPage();await ordinary.onLoad({kind:'care'});assert.equal(ordinary.data.kind,'care');assert.equal(ordinary.data.careTrialAvailable,false);
 global.wx.__developmentMode=true;
 const dev=spawnPage();await dev.onLoad({kind:'care'});assert.equal(dev.data.careTrialAvailable,true);dev.startCareTrial();assert.equal(entered,1);
 global.wx.__careTrial=true;
 const active=spawnPage();await active.onLoad({kind:'care'});assert.equal(active.data.careTrialAvailable,false);active.startCareTrial();assert.equal(entered,1);
 global.wx.__careTrial=false;global.wx.__preview=false;
 const native=spawnPage();await native.onLoad({kind:'care'});assert.equal(native.data.careTrialAvailable,false);
});

test('care owner registration saves only phone and identity sides and blocks publication until saved',async t=>{
 const {page,handlers,effects}=fixture(t,'market/pages/compose');handlers.getMarketOwner=()=>({owner:null});await page.onLoad({kind:'care'});
 await page.submit();assert.match(page.data.formError,/先保存主人/);assert.ok(!effects.calls.some(c=>c.action==='createMarketListing'));
 page.ownerInput(event('', '13800000000'));global.wx.chooseMedia=o=>o.success({tempFiles:[{tempFilePath:carerFixture.photo}]});
 for(const side of ['front','back'])await page.chooseOwnerPhoto({currentTarget:{dataset:{side}}});
 await page.saveOwner();assert.match(page.data.ownerError,/资料使用说明/);
 page.ownerConsent();handlers.submitMarketOwner=p=>({owner:{id:'owner',...p,revision:1,status:'registered'}});await page.saveOwner();
 const sent=effects.calls.find(c=>c.action==='submitMarketOwner').payload;
 assert.deepEqual(Object.keys(sent).sort(),['accepted','consentVersion','identityPhotos','phone','requestId','revision']);assert.equal(page.data.ownerDirty,false);assert.equal(page.data.careOwner.status,'registered');
 page.removeOwnerPhoto({currentTarget:{dataset:{side:'back'}}});await page.submit();assert.match(page.data.formError,/先保存主人/);
});
test('uncertain owner registration freezes payload and retries without erasing task fields',async t=>{
 const {page,handlers,effects}=fixture(t,'market/pages/compose');handlers.getMarketOwner=()=>({owner:null});await page.onLoad({kind:'care'});
 page.setData({form:{title:'保留任务标题'},ownerForm:{phone:'13800000000',identityPhotos:carerFixture.application.identityPhotos},ownerAccepted:true});let n=0;handlers.submitMarketOwner=p=>{if(!n++)throw Error('network');return {owner:{id:'owner',phone:p.phone,identityPhotos:p.identityPhotos,revision:1,status:'registered'}};};
 await page.saveOwner();assert.equal(page.data.ownerLocked,true);page.ownerInput(event('','13900000000'));page.removeOwnerPhoto({currentTarget:{dataset:{side:'front'}}});await page.saveOwner();
 const calls=effects.calls.filter(c=>c.action==='submitMarketOwner');assert.deepEqual(calls[0].payload,calls[1].payload);assert.equal(page.data.form.title,'保留任务标题');assert.equal(page.data.ownerLocked,false);
});
test('owner photo cancellation and account changes never attach an image to another account',async t=>{
 const {page,handlers,effects}=fixture(t,'market/pages/compose');await page.onLoad({kind:'care'});
 global.wx.chooseMedia=o=>o.fail({errMsg:'cancel'});await page.chooseOwnerPhoto({currentTarget:{dataset:{side:'front'}}});assert.equal(page.data.ownerError,'');
 page.removeOwnerPhoto({currentTarget:{dataset:{side:'front'}}});global.wx.chooseMedia=o=>o.success({tempFiles:[{tempFilePath:carerFixture.photo}]});handlers.bootstrap=()=>({mode:'demo',user:{id:'other'}});await page.chooseOwnerPhoto({currentTarget:{dataset:{side:'front'}}});assert.equal(page.data.ownerForm.identityPhotos.front,undefined);assert.match(page.data.ownerError,/账号已切换/);
 page.setData({ownerForm:{phone:'13800000000',identityPhotos:carerFixture.application.identityPhotos},ownerAccepted:true});await page.saveOwner();assert.ok(!effects.calls.some(c=>c.action==='submitMarketOwner'));assert.match(page.data.ownerError,/账号已切换/);
});

test('registered owners reopen care publishing with registration collapsed and publish without registering again',async t=>{
 const {page,handlers,effects}=fixture(t,'market/pages/compose');await page.onLoad({kind:'care'});
 assert.equal(page.data.ownerEditing,false);assert.equal(page.data.ownerAccepted,false);
 page.setData({form:{title:'再次发布喂养',city:'上海',district:'闵行区',street:'莘庄镇',petIntroduction:'猫咪一岁，习惯早晚定时喂食',health:'精神食欲正常',serviceDate:'2099-01-01',timeSlot:'上午九点',duration:'一次30分钟',price:'60'},selectedTickets:['second-pet-photo'],serviceVisits:2,accepted:true});
 handlers.createMarketListing=()=>({item:{id:'second-care-task'}});await page.submit();
 assert.ok(effects.calls.some(c=>c.action==='createMarketListing'));assert.ok(!effects.calls.some(c=>c.action==='submitMarketOwner'));
});
test('registered owners can explicitly edit or cancel changes without repeating saved registration',async t=>{
 const {page}=fixture(t,'market/pages/compose');await page.onLoad({kind:'care'});
 page.editOwner();assert.equal(page.data.ownerEditing,true);page.ownerInput(event('','13900000000'));assert.equal(page.data.ownerDirty,true);
 page.cancelOwnerEdit();assert.equal(page.data.ownerEditing,false);assert.equal(page.data.ownerDirty,false);assert.equal(page.data.ownerForm.phone,'13800000000');
 page.setData({ownerLocked:true});page.editOwner();assert.equal(page.data.ownerEditing,false);
});

test('reject review reveals reason in place, scrolls into view and preserves a typed reason on repeated clicks',async t=>{
 const {page,handlers,effects}=fixture(t,'market/pages/detail');let row={id:'care',kind:'care',status:'pending',isOwner:false,photos:[]};handlers.getMarketListing=()=>({item:row,careEnabled:true});await page.onLoad({id:'care'});
 const scrolls=[];global.wx.nextTick=fn=>fn();global.wx.pageScrollTo=p=>scrolls.push(p.selector);
 page.intent(event('',null,'reject'));assert.equal(page.data.intent,'reject');assert.deepEqual(scrolls,['.market-reject-form']);
 await page.submit();assert.match(page.data.formError,/至少5个字/);assert.ok(!effects.calls.some(c=>c.action==='reviewMarketListing'));
 page.input(event('','请补充宠物喂食量和注意事项'));page.intent(event('',null,'reject'));assert.equal(page.data.note,'请补充宠物喂食量和注意事项');
 handlers.reviewMarketListing=p=>{row={...row,status:'rejected',reviewNote:p.note};return {item:row};};await page.submit();assert.equal(page.data.item.status,'rejected');assert.equal(page.data.intent,'');assert.equal(effects.calls.filter(c=>c.action==='reviewMarketListing').length,1);
});

test('care visit photos survive reopening, remain scoped to carer and visit, and freeze during uncertain submissions',async t=>{
 const {page,handlers,spawnPage}=fixture(t,'market/pages/detail'),oldResume=s.api.resumeUploads,oldUpload=s.api.uploadImages;
 t.after(()=>{s.api.resumeUploads=oldResume;s.api.uploadImages=oldUpload;});
 const row={id:'photo-care',kind:'care',status:'matched',isOwner:false,isParticipant:true,photos:[],serviceType:'feed',serviceVisits:2,serviceTasks:['feed','photo'],careVisits:[{number:1,startedAt:1}],applications:[]};
 handlers.bootstrap=()=>({mode:'demo',user:{id:'carer'}});handlers.getMarketListing=()=>({item:row});
 s.api.resumeUploads=async()=>({completed:[],pending:[],failures:[]});s.api.uploadImages=async()=>({completed:[{ticketId:'pet-image',fileId:'/test.png'}],pending:[],failures:[]});
 await page.onLoad({id:row.id});page.openCarePanel(event('',null,'finish'));await page.uploadCarePhotos();assert.deepEqual(page.data.carePhotoTickets,['pet-image']);assert.equal(page.data.carePhotoRequired,true);
 page.cancelCarePanel();page.openCarePanel(event('',null,'finish'));assert.deepEqual(page.data.carePhotoTickets,['pet-image']);page.onUnload();
 const next=spawnPage();await next.onLoad({id:row.id});assert.deepEqual(next.data.carePhotoTickets,['pet-image']);next.openCarePanel(event('',null,'finish'));
 handlers.finishCareVisit=()=>{throw Error('network');};await next.submitCarePanel();assert.equal(next.data.careLocked,true);next.carePhotoSelect(event('',null,'pet-image'));assert.deepEqual(next.data.carePhotoTickets,['pet-image']);
 const sent=effectsPayload();function effectsPayload(){return next._careAttempt.payload;}assert.deepEqual(sent.photoTickets,['pet-image']);
 next.onUnload();handlers.bootstrap=()=>({mode:'demo',user:{id:'other'}});const other=spawnPage();await other.onLoad({id:row.id});assert.deepEqual(other.data.carePhotoTickets,[]);other.onUnload();
});
test('late care upload response after account switch does not attach photos',async t=>{
 const {page,handlers}=fixture(t,'market/pages/detail'),oldResume=s.api.resumeUploads,oldUpload=s.api.uploadImages;
 t.after(()=>{s.api.resumeUploads=oldResume;s.api.uploadImages=oldUpload;});let who='carer';
 handlers.bootstrap=()=>({mode:'demo',user:{id:who}});handlers.getMarketListing=()=>({item:{id:'photo-care',kind:'care',status:'matched',isOwner:false,isParticipant:true,photos:[],serviceType:'feed',serviceVisits:2,serviceTasks:['feed'],careVisits:[{number:1,startedAt:1}],applications:[]}});
 s.api.resumeUploads=async()=>({completed:[],pending:[],failures:[]});s.api.uploadImages=async()=>{who='other';return {completed:[{ticketId:'wrong-photo',fileId:'/private.png'}],pending:[],failures:[]};};
 await page.onLoad({id:'photo-care'});await page.uploadCarePhotos();assert.deepEqual(page.data.carePhotos,[]);
});

test('view uploaded care photos opens preview without changing selection and explains an empty list',async t=>{
 const {page,handlers,effects}=fixture(t,'market/pages/detail'),oldResume=s.api.resumeUploads;
 t.after(()=>s.api.resumeUploads=oldResume);
 const previews=[];global.wx.previewImage=value=>previews.push(value);
 handlers.bootstrap=()=>({mode:'demo',user:{id:'carer'}});
 handlers.getMarketListing=()=>({item:{id:'photo-view',kind:'care',status:'matched',isOwner:false,isParticipant:true,photos:[],serviceType:'feed',serviceVisits:2,serviceTasks:['feed'],careVisits:[{number:1,startedAt:1}],applications:[]}});
 const photos=[{ticketId:'pet-one',fileId:'/pet-one.png'},{ticketId:'pet-two',fileId:'/pet-two.png'}];
 s.api.resumeUploads=async()=>({completed:photos,pending:[],failures:[]});
 await page.onLoad({id:'photo-view'});page.setData({carePhotos:photos,carePhotoTickets:['pet-two']});
 await page.resumeCarePhotos();assert.equal(previews.length,1);assert.deepEqual(previews[0].urls,['/pet-one.png','/pet-two.png']);assert.deepEqual(page.data.carePhotoTickets,['pet-two']);assert.equal(page.data.carePhotos[1].selected,true);
 s.api.resumeUploads=async()=>({completed:[],pending:[],failures:[]});await page.resumeCarePhotos();assert.equal(previews.length,1);assert.match(effects.toasts.at(-1),/还没有已上传的照片/);
 s.api.resumeUploads=async()=>{handlers.bootstrap=()=>({mode:'demo',user:{id:'other'}});return {completed:photos,pending:[],failures:[]};};
 await page.resumeCarePhotos();assert.equal(previews.length,1);
});

test('care incident entry gives way to its editor until cancel or successful save',async t=>{
 const {page,handlers}=fixture(t,'market/pages/detail');
 const markup=require('node:fs').readFileSync(require('node:path').join(__dirname,'../miniprogram/market/pages/detail/index.wxml'),'utf8');
 const condition=markup.match(/<view wx:if="{{([^}]+)}}" class="care-task-section care-safety care-incident-section[^"]*"/)[1];
 const visible=()=>Boolean(require('node:vm').runInNewContext(condition,page.data));
 let row={id:'care-incident-toggle',kind:'care',status:'matched',isOwner:true,isParticipant:true,photos:[],careService:{version:1,visits:1,tasks:['feed']},careVisits:[],careIncidents:[]};
 handlers.getMarketListing=()=>({item:row,careEnabled:true});await page.onLoad({id:row.id});
 assert.equal(visible(),true);
 page.openCarePanel(event('',null,'incident'));assert.equal(page.data.carePanel,'incident');assert.equal(visible(),false);
 page.cancelCarePanel();assert.equal(page.data.carePanel,'');assert.equal(visible(),true);
 page.openCarePanel(event('',null,'incident'));page.careInput(event('','等待确认宠物状态'));
 handlers.reportCareIncident=()=>{throw Object.assign(new Error('请选择异常类型'),{code:'INVALID_INPUT'});};
 await page.submitCarePanel();assert.equal(page.data.carePanel,'incident');assert.equal(visible(),false);assert.equal(page.data.careNote,'等待确认宠物状态');
 handlers.reportCareIncident=()=>{row={...row,careIncidents:[{id:'issue',status:'open',note:'等待确认宠物状态'}],careBlocked:true};return {item:row};};
 await page.submitCarePanel();assert.equal(page.data.carePanel,'');assert.equal(visible(),true);assert.equal(page.data.item.careIncidents.length,1);
 for(const status of ['matched','completed','closed']){page.data.item={...page.data.item,status};page.openCarePanel(event('',null,'incident'));assert.equal(visible(),false,status);page.cancelCarePanel();assert.equal(visible(),true,status);}
});

test('hospital experience entry is browser-development-only and selects the right tab',async t=>{
 const {spawnPage}=fixture(t,'pages/market');let entered=0;
 global.wx.__preview=true;global.wx.__startHospitalTrial=()=>entered++;
 const ordinary=spawnPage();await ordinary.onLoad({kind:'hospital'});assert.equal(ordinary.data.kind,'hospital');assert.equal(ordinary.data.hospitalTrialAvailable,false);
 global.wx.__developmentMode=true;
 const dev=spawnPage();await dev.onLoad({kind:'hospital'});assert.equal(dev.data.hospitalTrialAvailable,true);dev.startHospitalTrial();assert.equal(entered,1);
 global.wx.__hospitalTrial=true;
 const active=spawnPage();await active.onLoad({kind:'hospital'});assert.equal(active.data.hospitalTrialAvailable,false);active.startHospitalTrial();assert.equal(entered,1);
 global.wx.__hospitalTrial=false;global.wx.__preview=false;
 const native=spawnPage();await native.onLoad({kind:'hospital'});assert.equal(native.data.hospitalTrialAvailable,false);
});

test('hospital uploaded photos visibly expand and collapse while keeping the chosen cover',async t=>{
 const {page}=fixture(t,'market/pages/compose'),old=s.api.resumeUploads;t.after(()=>s.api.resumeUploads=old);let calls=0;
 const result={completed:[{ticketId:'cover',fileId:'local://cover'},{ticketId:'history',fileId:'local://history'}],pending:[],failures:[]};
 s.api.resumeUploads=async()=>{calls++;return result;};await page.onLoad({kind:'hospital'});
 page.setData({selectedTickets:['cover'],photos:[{...result.completed[0],selected:true}]});
 await page.checkPhotos();assert.equal(page.data.photosExpanded,true);assert.equal(page.data.photos.length,2);assert.equal(page.data.photos[0].selected,true);assert.equal(page.data.photos[1].selected,false);
 await page.checkPhotos();assert.equal(page.data.photosExpanded,false);assert.equal(calls,1);assert.deepEqual(page.data.selectedTickets,['cover']);
 s.api.resumeUploads=async()=>{throw Error('照片读取失败');};await page.checkPhotos();assert.equal(page.data.photosExpanded,false);assert.equal(page.data.photos.length,2);assert.match(page.data.photoLoadError,/照片读取失败/);
 s.api.resumeUploads=async()=>result;await page.checkPhotos();assert.equal(page.data.photosExpanded,true);assert.equal(page.data.photoLoadError,'');
});
test('hospital empty photo list opens, and account changes cannot replace it with another user photos',async t=>{
 const {page,handlers}=fixture(t,'market/pages/compose'),old=s.api.resumeUploads;t.after(()=>s.api.resumeUploads=old);
 s.api.resumeUploads=async()=>({completed:[],pending:[],failures:[]});await page.onLoad({kind:'hospital'});await page.checkPhotos();assert.equal(page.data.photosExpanded,true);assert.equal(page.data.photos.length,0);await page.checkPhotos();
 s.api.resumeUploads=async()=>{handlers.bootstrap=()=>({mode:'demo',user:{id:'other'}});return {completed:[{ticketId:'other-private',fileId:'local://private'}],pending:[],failures:[]};};
 await page.checkPhotos();assert.equal(page.data.photosExpanded,false);assert.equal(page.data.photos.length,0);assert.match(page.data.photoLoadError,/账号已切换/);
});

test('hospital browser map control explains unavailable capability without attempting native selection or altering form',async t=>{
 const {page}=fixture(t,'market/pages/compose');global.wx.__preview=true;const dialogs=[];let attempted=0;
 global.wx.showModal=o=>{dialogs.push(o);o.success?.({confirm:true});};global.wx.chooseLocation=()=>attempted++;
 await page.onLoad({kind:'hospital'});page.input(event('title','已填写的医院'));page.input(event('address','上海市已填写的公开地址'));
 const before=structuredClone(page.data.form);await page.chooseHospital();
 assert.equal(page.data.hospitalMapPreview,true);assert.equal(attempted,0);assert.equal(dialogs.length,1);assert.match(dialogs[0].content,/浏览器/);assert.equal(dialogs[0].showCancel,false);assert.deepEqual(page.data.form,before);assert.equal(page.data.point,null);
});
test('native hospital map selection fills real API results, seeds current point and ignores cancelled or stale selection',async t=>{
 const {page,effects}=fixture(t,'market/pages/compose');await page.onLoad({kind:'hospital'});let request;
 global.wx.chooseLocation=o=>{request=o;};page.chooseHospital();request.success({name:'实际选择的门店',address:'上海市门店公开地址100号',latitude:31.2,longitude:121.4});
 assert.equal(page.data.form.title,'实际选择的门店');assert.equal(page.data.form.address,'上海市门店公开地址100号');assert.deepEqual(page.data.point,{latitude:31.2,longitude:121.4});
 page.chooseHospital();assert.equal(request.latitude,31.2);assert.equal(request.longitude,121.4);request.fail({errMsg:'chooseLocation:fail cancel'});assert.equal(effects.toasts.length,0);
 page.chooseHospital();page.input(event('address','上海市手动修改的新地址'));request.success({name:'旧的门店',address:'迟到的地址',latitude:30,longitude:120});assert.equal(page.data.form.address,'上海市手动修改的新地址');assert.equal(page.data.point,null);
 page.chooseHospital();request.success({name:'无效坐标',address:'错误地点',latitude:NaN,longitude:120});assert.equal(page.data.point,null);assert.match(effects.toasts.at(-1),/坐标无效/);
});

test('ordinary hospital presentation shares the approved online and removed states',()=>{
 const {decorate}=require('../miniprogram/services/market-view');
 assert.equal(decorate({kind:'hospital',status:'pending'}).statusText,'待审核');
 assert.equal(decorate({kind:'hospital',status:'open'}).statusText,'已上线');
 assert.equal(decorate({kind:'hospital',status:'closed',hidden:true}).statusText,'已下架');
 assert.equal(decorate({kind:'hospital',status:'rejected'}).statusText,'已退回');
});
test('care history kind and stage selections filter every page and clear stale cursors',async t=>{const {page,handlers,effects}=fixture(t,'market/pages/mine');handlers.listMyMarket=p=>({items:[{id:p.careStage||'all',kind:'care',status:'matched',careStageText:'待付款',careProgressText:'已完成 0/2 次'}],nextCursor:p.cursor?null:'page-two'});await page.onLoad({kind:'care'});assert.equal(page.data.kind,'care');const i=page.data.careStatusOptions.findIndex(o=>o.id==='unpaid');await page.chooseHistoryStatus({detail:{value:i}});assert.equal(page.data.items[0].statusText,'待付款');await page.loadMore();const calls=effects.calls.filter(c=>c.action==='listMyMarket');assert.equal(calls.at(-1).payload.kind,'care');assert.equal(calls.at(-1).payload.careStage,'unpaid');assert.equal(calls.at(-1).payload.cursor,'page-two');await page.chooseHistoryKind({detail:{value:0}});assert.equal(page.data.careStage,'');assert.equal(effects.calls.filter(c=>c.action==='listMyMarket').at(-1).payload.cursor,undefined);await page.select(event('',null,'applied'));assert.equal(effects.calls.filter(c=>c.action==='listMyMarket').at(-1).payload.role,'applied');});
