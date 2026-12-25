(async function(){
 'use strict';
 const {createSession,stepForViewer,flowOverview,roles,flowStages}=CareExperience,$=id=>document.getElementById(id),cache={};
 function load(id){if(cache[id])return cache[id].exports;const m={exports:{}};cache[id]=m;window.__miniModules[id](request=>{const path=[];for(const p of (id.slice(0,id.lastIndexOf('/')+1)+request).split('/')){if(p==='..')path.pop();else if(p&&p!=='.')path.push(p);}return load(path.join('/').replace(/(?:\.js)?$/,'.js'));},m,m.exports);return m.exports;}
 let ready=false,queued=false,pending=0,switching=false,api;
 const progressMode=new URLSearchParams(location.search).get('careProgress')==='1';
 const trialStorage=progressMode?CareProgress.isolated(sessionStorage):sessionStorage;
 if(progressMode)await CareProgress.prepare({storage:trialStorage,createSession,seed:load('data/seed.js'),createDemoService:load('services/demo.js').createDemoService,termsVersion:load('services/care-terms.js').VERSION,ownerVersion:load('services/care-owner.js').VERSION,paymentVersion:load('services/care-payment.js').VERSION});
 const session=createSession({storage:trialStorage,seed:load('data/seed.js'),currentListingId:()=>progressMode&&MiniPreview.current?.route==='market/pages/detail/index'?MiniPreview.current.id:'',onChange:()=>{if(ready&&!queued){queued=true;queueMicrotask(()=>{queued=false;render();});}}});
 Object.assign(wx,session.platform);await session.initialize(load('services/demo.js').createDemoService);
 const originalApi=window.__miniModules['services/api.js'];
 window.__miniModules['services/api.js']=(require,module,exports)=>{originalApi(require,module,exports);api=module.exports.createApi(wx,{...require('../config'),mode:'demo'},{now:session.now});const call=api.call;api.call=async(action,payload)=>{pending++;try{return await call(action,payload);}finally{pending--;if(ready)render();}};module.exports=api;};
 const label=role=>roles.find(r=>r.id===role).label;
 const step=()=>stepForViewer(session.listing(),session.carer(),session.role());
 const message=title=>wx.showToast({title});
 const collapse=()=>{$('care-tools').open=false;};
 function guard(){const p=MiniPreview.current;if(pending||p&&(p.data.busy||p.data.loading))throw Error('页面正在保存或加载，请稍后再试');if(!$('overlay').hidden)throw Error('请先处理页面中的确认弹窗');}
 const detail=()=>'/market/pages/detail/index?id='+encodeURIComponent(session.listing().id);
 async function go(role,target,applicantId){
  guard();const old=MiniPreview.current;if(old?.onHide)old.onHide();if(applicantId)session.switchApplicant(applicantId);else session.switchRole(role);
  const current=step();let route=target;
  if(!route){
   if(role==='reviewer'&&['carer-review','incident-review'].includes(current.id))route='/market/pages/manage/index';
   else if(role==='carer'&&(!session.carer()||session.carer().status!=='approved'))route='/market/pages/mine/index?carer=1';
   else if(!session.listing()||['rejected','legacy'].includes(current.id)&&role==='owner')route=role==='owner'?'/market/pages/compose/index?kind=care':'/pages/market/index?kind=care';
   else route=detail();
  }
  await MiniPreview.navigate(route,true);const page=MiniPreview.current;await page.__loadingTask;
  if(page!==MiniPreview.current)throw Error('页面已切换');if(page.data.error)throw Error(page.data.error);
  if(page.route==='market/pages/manage/index'){page.setData({type:current.id==='carer-review'?'carers':'feedback'});await page.refresh();}
  render();return page;
 }
 function render(){if(!ready)return;const s=step(),r=session.role(),overview=flowOverview(session.listing(),session.carer(),r);$('care-step').textContent=s.title;$('care-hint').textContent=s.hint;$('care-role-label').textContent='当前身份：'+label(r)+(r==='carer'?' · '+session.applicants().find(a=>a.id===session.currentApplicantId()).label:'');$('care-next').textContent=(r===s.role?'': '切换为'+label(s.role)+'，')+(s.action==='前往当前环节'?'前往'+s.title:s.action);
  $('care-step-owner').textContent='负责角色 · '+label(s.role);$('care-following').hidden=!overview.following;
  if(overview.following){$('care-after-label').textContent=overview.afterLabel;$('care-following-title').textContent=overview.following.title;$('care-following-owner').textContent='负责角色 · '+label(overview.following.role);}
  const applicants=session.applicants();$('care-applicant-picker').hidden=r!=='carer'||applicants.length<2;$('care-applicant-messages').hidden=r!=='carer';$('care-applicant-messages').disabled=switching;
  const picker=$('care-applicants'),signature=applicants.map(a=>a.id).join('|');if(picker.dataset.signature!==signature){picker.dataset.signature=signature;picker.replaceChildren(...applicants.map((a,index)=>{const b=document.createElement('button');b.textContent='申请人 '+(index+1);b.dataset.id=a.id;b.setAttribute('aria-label',a.label);b.onclick=()=>selectApplicant(a.id);return b;}));}
  for(const b of picker.querySelectorAll('button')){b.disabled=switching;b.setAttribute('aria-pressed',String(b.dataset.id===session.currentApplicantId()));}
  const row=session.listing(),showConfirmation=s.stageId==='complete'||s.stageId==='done';$('care-confirmations').hidden=!showConfirmation;
  const added=applicants.length===3&&applicants.slice(1).every(a=>(row?.applications||[]).some(v=>v.userId===a.id));$('care-add-applicants').hidden=!row||row.status!=='open';$('care-add-applicants').disabled=switching||added;$('care-add-applicants').textContent=added?'已添加2位模拟申请人':'新增2位模拟申请人';
  if(showConfirmation)$('care-confirmations').textContent='主人：'+(row.ownerConfirmed?'已确认':'待确认')+'　照护人：'+(row.applicantConfirmed?'已确认':'待确认');
  document.querySelectorAll('#care-roles button').forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.role===r));b.disabled=switching;});
  $('care-prefill').disabled=switching||!['publish','rejected','legacy','register','apply'].includes(s.id);
  $('care-prefill').textContent=['publish','rejected','legacy','register','apply'].includes(s.id)?'快捷预填本环节资料':'本环节无需预填资料';
  $('care-date').hidden=!session.listing()||session.listing().status!=='matched';$('care-incident').hidden=!session.listing()||!['matched','completed'].includes(session.listing().status);
  const pay=row?.carePayment,blocked=(row?.activeCases||[]).length||row?.disputeOpen||pay?.cancellation?.status==='pending';
  for(const outcome of ['failed','cancelled'])$('care-pay-'+outcome).disabled=switching||!pay||row.status!=='matched'||pay.status==='paid'||!!blocked;
  for(const kind of ['settlement','refund'])for(const outcome of ['success','failed'])$('care-'+(kind==='settlement'?'transfer':'refund')+'-'+outcome).disabled=switching||!pay||!!blocked||!['processing','failed'].includes(pay[kind].status);
  for(const id of ['care-remind','care-auto-accept'])$(id).disabled=switching||!pay?.acceptance||row?.status!=='matched'||!!blocked;
  $('care-next').disabled=switching;if(!$('care-note').value)$('care-feedback-step').value=s.stageId;$('care-count').textContent='（'+session.feedback().length+'条）';
  for(const [target,exception] of [['care-steps',false],['care-exceptions',true]])$(target).replaceChildren(...flowStages.filter(item=>item.exception===exception).map(item=>{const li=document.createElement('li');li.textContent=item.title;if(item.id===s.stageId)li.setAttribute('aria-current','step');return li;}));
 }
 function action(id,fn){$(id).onclick=async()=>{if(switching)return;switching=true;render();try{guard();await fn();}catch(e){message(e.message);}finally{switching=false;render();}};}
 async function selectApplicant(id){if(switching)return;switching=true;render();try{await go('carer',undefined,id);$('care-role-status').textContent='已切换为'+session.applicants().find(a=>a.id===id).label;}catch(e){message(e.message);}finally{switching=false;render();}}
 action('care-add-applicants',async()=>{await session.addExampleApplicants(load('services/demo.js').createDemoService,load('services/care-terms.js').VERSION);await go('owner');collapse();message('已添加2位模拟申请人，原有申请保留');});
 action('care-applicant-messages',async()=>{await go('carer','/pages/messages/index',session.currentApplicantId());collapse();});
 for(const r of roles){const button=document.createElement('button');button.textContent=r.label;button.dataset.role=r.id;button.onclick=async()=>{if(switching)return;switching=true;render();try{await go(r.id);collapse();}catch(e){message(e.message);}finally{switching=false;render();}};$('care-roles').append(button);}
 for(const s of flowStages){const o=document.createElement('option');o.value=s.id;o.textContent=s.title;$('care-feedback-step').append(o);}
 action('care-next',async()=>{
  if(['settle','refund'].includes(step().id)){await go('owner');$('care-tools').open=true;$('care-transfer-success').closest('details').open=true;$('care-transfer-success').closest('details').scrollIntoView({block:'center'});return;}
  const p=await go(step().role),current=step();
  const panel=({'incident-exit':'finish','interrupted':'incident'})[current.id];
  if(panel&&p.route==='market/pages/detail/index'){
   p.openCarePanel({currentTarget:{dataset:{id:panel}}});
   if(current.id==='incident-exit')p.careOutcome({currentTarget:{dataset:{id:'interrupted'}}});
  }
  collapse();
 });
 function sampleImage(text){const c=document.createElement('canvas');c.width=520;c.height=300;const x=c.getContext('2d');x.fillStyle='#F8ECE1';x.fillRect(0,0,520,300);x.fillStyle='#855B49';x.font='26px sans-serif';x.fillText('合成体验材料 · 非真实证件',35,100);x.fillText(text,35,170);return c.toDataURL('image/png');}
 action('care-prefill',async()=>{
  const current=step(),service=MiniPreview.current?.data.serviceType||'feed';
  if(!confirm('将使用合成示例替换当前环节的未提交表单，是否继续？'))return;
  const p=await go(current.role);
  if(['publish','rejected','legacy'].includes(current.id)){const ticketId=session.samplePhoto(service);p.setData({...(p.data.careOwner?{}:{ownerForm:{phone:'13800000000',identityPhotos:{front:sampleImage('主人模拟人像面'),back:sampleImage('主人模拟国徽面')}},ownerDirty:true,ownerAccepted:false}),form:session.form(service),priceBasis:'unit',carePriceSummary:'任务总额 ¥120.00 · 共 2 次',serviceVisits:2,serviceTasks:session.form(service).serviceTasks,serviceTaskChoices:load('services/care-safety.js').tasks.filter(([id])=>load('services/care-safety.js').allowedTasks(service).includes(id)).map(([id,label])=>({id,label,lines:label.split(' / '),selected:session.form(service).serviceTasks.includes(id)})),serviceType:service,petType:service==='walk'?'dog':'cat',accepted:false,formError:'',photos:[{ticketId,fileId:service==='walk'?'/assets/story-dog.png':'/assets/story-cat.png',status:'complete',selected:true}],selectedTickets:[ticketId]});p.dirty();}
  else if(current.id==='register'){
   const form={realName:'体验照护人',phone:'13800000000',identityPhotos:{front:sampleImage('模拟人像面'),back:sampleImage('模拟国徽面')},petPhoto:sampleImage('模拟本人和宠物合照'),services:['feed','walk'],pets:['cat','dog'],experienceYears:'1to3',availability:['weekday','weekend','morning','evening'],introduction:'合成体验资料，用于检查服务申请与审核流程。'};
   const profile=load('services/carer-profile.js');p.setData({carerForm:form,carerGroups:profile.groups.map(g=>({...g,options:g.options.map(([id,label])=>({id,label,selected:g.multi?form[g.key].includes(id):form[g.key]===id}))})),carerIntro:profile.summary(form),carerAccepted:false});
  }else if(current.id==='apply'){p.intent({currentTarget:{dataset:{id:'apply'}}});p.setData({note:'体验申请：已了解本次日期、项目与服务要求。',accepted:false});}
  collapse();message('已预填，请核对并手动勾选后提交');
 });
 for(const outcome of ['failed','cancelled'])action('care-pay-'+outcome,async()=>{const row=session.listing();if(!row?.carePayment)throw Error('请先选定照护人');await go('owner');await api.call('simulateCarePayment',{id:row.id,requestId:'mock-pay-'+Date.now(),outcome,accepted:true,termsVersion:load('services/care-payment.js').VERSION});await go('owner');collapse();});
 for(const kind of ['settlement','refund'])for(const outcome of ['success','failed'])action('care-'+(kind==='settlement'?'transfer':'refund')+'-'+outcome,async()=>{const row=session.listing();if(!row?.carePayment)throw Error('本任务没有模拟资金记录');const previous=session.role(),applicant=session.currentApplicantId();try{await go('reviewer');await api.call('simulateCareTransfer',{id:row.id,requestId:'mock-'+kind+'-'+Date.now(),kind,outcome});}finally{await go(previous,undefined,previous==='carer'?applicant:undefined);}collapse();});
 for(const [id,hours] of [['care-remind',24],['care-auto-accept',48]])action(id,async()=>{session.advanceAcceptance(hours);await go('owner');await api.call('processCarePaymentTimers',{id:session.listing().id});await go('owner');collapse();});
 action('care-date',async()=>{session.advance();await go(session.role());collapse();message('体验时间已到约定服务日');});
 action('care-incident',async()=>{const role=session.role()==='reviewer'?'owner':session.role();const p=await go(role,detail());p.openCarePanel({currentTarget:{dataset:{id:'incident'}}});collapse();});
 action('care-save',()=>{session.addFeedback($('care-feedback-step').value,$('care-note').value);$('care-note').value='';message('意见已保存在本轮体验中');});
 action('care-export',()=>{const blob=new Blob([session.exportReport()],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='喂养遛狗体验记录.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
 action('care-reset',async()=>{if(!confirm('清除本轮照护体验进度和意见？请先导出需要保留的记录。'))return;for(const page of getCurrentPages()){page.onHide=()=>{};page.onUnload=()=>{};}session.reset();await session.initialize(load('services/demo.js').createDemoService);location.replace('/?dev=1&careTrial=1#/pages/market/index?kind=care');});
 action('care-exit',()=>location.assign('/?dev=1#/pages/market/index?kind=care'));
 $('care-collapse').onclick=collapse;
 if(!location.hash)history.replaceState({},'',progressMode?'/?dev=1&careTrial=1&careProgress=1#/market/pages/mine/index?kind=care':'/?dev=1&careTrial=1#/pages/market/index?kind=care');
 // Refreshing an open local trial adds the requested fixtures without resetting existing work.
 if(session.listing()?.status==='open')try{await session.addExampleApplicants(load('services/demo.js').createDemoService,load('services/care-terms.js').VERSION);}catch(e){$('care-role-status').textContent='模拟申请人未全部添加：'+e.message+'，可重试添加。';}
 await MiniPreview.start();ready=true;render();if(progressMode){$('care-tools').open=false;const title=$('care-tools').querySelector('summary > span');if(title)title.textContent='照护进度体验 · 模拟数据';}window.CareTrial={session,get api(){return api;},go};
})().catch(MiniPreview.fatal);
