(async function(){
 'use strict';
 const {createSession,nextStep,roles,steps}=CareExperience,$=id=>document.getElementById(id),cache={};
 function load(id){if(cache[id])return cache[id].exports;const m={exports:{}};cache[id]=m;window.__miniModules[id](request=>{const path=[];for(const p of (id.slice(0,id.lastIndexOf('/')+1)+request).split('/')){if(p==='..')path.pop();else if(p&&p!=='.')path.push(p);}return load(path.join('/').replace(/(?:\.js)?$/,'.js'));},m,m.exports);return m.exports;}
 let ready=false,queued=false,pending=0,switching=false,api;
 const session=createSession({storage:sessionStorage,seed:load('data/seed.js'),onChange:()=>{if(ready&&!queued){queued=true;queueMicrotask(()=>{queued=false;render();});}}});
 Object.assign(wx,session.platform);await session.initialize(load('services/demo.js').createDemoService);
 const originalApi=window.__miniModules['services/api.js'];
 window.__miniModules['services/api.js']=(require,module,exports)=>{originalApi(require,module,exports);api=module.exports.createApi(wx,{...require('../config'),mode:'demo'},{now:session.now});const call=api.call;api.call=async(action,payload)=>{pending++;try{return await call(action,payload);}finally{pending--;if(ready)render();}};module.exports=api;};
 const label=role=>roles.find(r=>r.id===role).label;
 const step=()=>nextStep(session.listing(),session.carer());
 const message=title=>wx.showToast({title});
 const collapse=()=>{$('care-tools').open=false;};
 function guard(){const p=MiniPreview.current;if(pending||p&&(p.data.busy||p.data.loading))throw Error('页面正在保存或加载，请稍后再试');if(!$('overlay').hidden)throw Error('请先处理页面中的确认弹窗');}
 const detail=()=>'/market/pages/detail/index?id='+encodeURIComponent(session.listing().id);
 async function go(role,target){
  guard();const old=MiniPreview.current;if(old?.onHide)old.onHide();session.switchRole(role);
  const current=step();let route=target;
  if(!route){
   if(role==='reviewer'&&['carer-review','incident-review'].includes(current.id))route='/market/pages/manage/index';
   else if(role==='carer'&&(!session.carer()||session.carer().status!=='approved'))route='/market/pages/mine/index?carer=1';
   else if(!session.listing()||current.id==='rejected'&&role==='owner')route=role==='owner'?'/market/pages/compose/index?kind=care':'/pages/market/index?kind=care';
   else route=detail();
  }
  await MiniPreview.navigate(route,true);const page=MiniPreview.current;await page.__loadingTask;
  if(page!==MiniPreview.current)throw Error('页面已切换');if(page.data.error)throw Error(page.data.error);
  if(page.route==='market/pages/manage/index'){page.setData({type:current.id==='carer-review'?'carers':'feedback'});await page.refresh();}
  render();return page;
 }
 function render(){if(!ready)return;const s=step(),r=session.role();$('care-step').textContent=s.title;$('care-hint').textContent=s.hint;$('care-role-label').textContent='当前身份：'+label(r)+' · 本环节由'+label(s.role)+'处理';$('care-next').textContent=(r===s.role?'': '切换为'+label(s.role)+'，')+'前往当前环节';
  document.querySelectorAll('#care-roles button').forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.role===r));b.disabled=switching;});
  $('care-prefill').disabled=switching||!['publish','rejected','register','apply','plan'].includes(s.id);
  $('care-date').hidden=!session.listing()||session.listing().status!=='matched';$('care-incident').hidden=!session.listing()||!['matched','completed'].includes(session.listing().status);
  $('care-next').disabled=switching;if(!$('care-note').value)$('care-feedback-step').value=s.id;$('care-count').textContent='（'+session.feedback().length+'条）';
  $('care-steps').replaceChildren(...steps.map(item=>{const li=document.createElement('li');li.textContent=label(item.role)+' · '+item.title;if(item.id===s.id)li.setAttribute('aria-current','step');return li;}));
 }
 function action(id,fn){$(id).onclick=async()=>{if(switching)return;switching=true;render();try{guard();await fn();}catch(e){message(e.message);}finally{switching=false;render();}};}
 for(const r of roles){const button=document.createElement('button');button.textContent=r.label;button.dataset.role=r.id;button.onclick=async()=>{if(switching)return;switching=true;render();try{await go(r.id);collapse();}catch(e){message(e.message);}finally{switching=false;render();}};$('care-roles').append(button);}
 for(const s of steps){const o=document.createElement('option');o.value=s.id;o.textContent=s.title;$('care-feedback-step').append(o);}
 action('care-next',async()=>{await go(step().role);collapse();});
 function sampleImage(text){const c=document.createElement('canvas');c.width=520;c.height=300;const x=c.getContext('2d');x.fillStyle='#F8ECE1';x.fillRect(0,0,520,300);x.fillStyle='#855B49';x.font='26px sans-serif';x.fillText('合成体验材料 · 非真实证件',35,100);x.fillText(text,35,170);return c.toDataURL('image/png');}
 action('care-prefill',async()=>{
  const current=step(),service=MiniPreview.current?.data.serviceType||'feed';
  if(!confirm('将使用合成示例替换当前环节的未提交表单，是否继续？'))return;
  const p=await go(current.role);
  if(['publish','rejected'].includes(current.id))p.setData({form:session.form(service),serviceType:service,petType:service==='walk'?'dog':'cat',accepted:false,formError:''});
  else if(current.id==='register'){
   const form={realName:'体验照护人',phone:'13800000000',identityPhotos:{front:sampleImage('模拟人像面'),back:sampleImage('模拟国徽面')},petPhoto:sampleImage('模拟本人和宠物合照'),services:['feed','walk'],pets:['cat','dog'],experienceYears:'1to3',availability:['weekday','weekend','morning','evening'],introduction:'合成体验资料，用于检查服务申请与审核流程。'};
   const profile=load('services/carer-profile.js');p.setData({carerForm:form,carerGroups:profile.groups.map(g=>({...g,options:g.options.map(([id,label])=>({id,label,selected:g.multi?form[g.key].includes(id):form[g.key]===id}))})),carerIntro:profile.summary(form),carerAccepted:false});
  }else if(current.id==='apply'){p.intent({currentTarget:{dataset:{id:'apply'}}});p.setData({note:'体验申请：已了解本次日期、项目与服务要求。',accepted:false});}
  else if(current.id==='plan'){
   p.editCarePlan();for(const [field,id] of [['visits',2],['access','present'],['camera','none'],['tasks',session.listing().serviceType],['tasks','water']])p.chooseCarePlan({currentTarget:{dataset:{field,id}}});
   p.setData({careForm:{...p.data.careForm,note:'合成体验交接安排，请逐项核对安全约定。'}});
  }
  collapse();message('已预填，请核对并手动勾选后提交');
 });
 action('care-date',async()=>{session.advance();await go(session.role());collapse();message('体验时间已到约定服务日');});
 action('care-incident',async()=>{const role=session.role()==='reviewer'?'owner':session.role();const p=await go(role,detail());p.openCarePanel({currentTarget:{dataset:{id:'incident'}}});collapse();});
 action('care-save',()=>{session.addFeedback($('care-feedback-step').value,$('care-note').value);$('care-note').value='';message('意见已保存在本轮体验中');});
 action('care-export',()=>{const blob=new Blob([session.exportReport()],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='喂养遛狗体验记录.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
 action('care-reset',async()=>{if(!confirm('清除本轮照护体验进度和意见？请先导出需要保留的记录。'))return;for(const page of getCurrentPages()){page.onHide=()=>{};page.onUnload=()=>{};}session.reset();await session.initialize(load('services/demo.js').createDemoService);location.replace('/?dev=1&careTrial=1#/pages/market/index?kind=care');});
 action('care-exit',()=>location.assign('/?dev=1#/pages/market/index?kind=care'));
 $('care-collapse').onclick=collapse;
 if(!location.hash)history.replaceState({},'','/?dev=1&careTrial=1#/pages/market/index?kind=care');
 await MiniPreview.start();ready=true;render();window.CareTrial={session,get api(){return api;},go};
})().catch(MiniPreview.fatal);
