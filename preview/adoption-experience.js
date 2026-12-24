/* Browser-only controls around the unchanged mini-program pages and domain. */
(async function() {
  'use strict';
  const {createSession,nextStep,steps,roles,validateScreenshots,feedbackReport,flowOverview}=window.AdoptionExperience;
  const $=id=>document.getElementById(id),cache={};
  function load(id){
    if(cache[id])return cache[id].exports;
    const m={exports:{}};cache[id]=m;
    window.__miniModules[id](request=>{
      const parts=(request.startsWith('.')?id.slice(0,id.lastIndexOf('/')+1)+request:request).split('/'),path=[];
      for(const p of parts){if(p==='..')path.pop();else if(p&&p!=='.')path.push(p);}
      return load(path.join('/').replace(/(?:\.js)?$/,'.js'));
    },m,m.exports);return m.exports;
  }
  let ready=false,queued=false,api,pending=0,lastStep='',switchingRole=false;
  const session=createSession({storage:sessionStorage,seed:load('data/seed.js'),onChange:()=>{
    if(!ready||queued)return;queued=true;queueMicrotask(()=>{queued=false;render();});
  }});
  // Every wx storage method now resolves to this tab's isolated bag. The normal
  // localStorage namespace is never read, written, reset or copied.
  Object.assign(window.wx,session.platform);
  await session.initialize(load('services/demo.js').createDemoService);
  const originalApi=window.__miniModules['services/api.js'];
  window.__miniModules['services/api.js']=(require,module,exports)=>{
    originalApi(require,module,exports);
    api=module.exports.createApi(wx,{...require('../config'),mode:'demo'},{now:session.now});
    const call=api.call;
    api.call=async(action,payload)=>{pending++;try{return await call(action,payload);}finally{pending--;if(ready)render();}};
    module.exports=api;
  };
  function message(text){wx.showToast({title:text});}
  function collapse(){ $('trial-tools').open=false; }
  $('trial-collapse').onclick=()=>{collapse();document.querySelector('#trial-tools>summary').focus();};
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('trial-tools').open){collapse();document.querySelector('#trial-tools>summary').focus();}});
  function roleLabel(role){return roles.find(r=>r.id===role).label;}
  function canPrefill(step){return ['publish','rejected','apply','agreement','handover'].includes(step.id)||step.id.startsWith('followup');}
  function busy(){const page=MiniPreview.current;return pending>0||page&&(page.data.busy||page.data.loading);}
  function guard(){if(busy())throw new Error('页面正在保存或加载，请稍后再操作');if(!$('overlay').hidden)throw new Error('请先完成或取消小程序内的确认弹窗');}
  function action(id,fn){$(id).onclick=async()=>{try{guard();await fn();}catch(e){message(e.message);}finally{render();}};}
  function route(row=session.listing()) {return row?'/market/pages/detail/index?id='+encodeURIComponent(row.id):'/market/pages/compose/index?kind=adoption';}
  async function go(role,applicantId){
    guard();
    $('trial-role-status').textContent='';
    const previousRole=session.role();
    const page=MiniPreview.current;if(page&&page.onHide)page.onHide();
    if(applicantId)session.switchApplicant(applicantId);else session.switchRole(role);
    const row=session.listing();
    await MiniPreview.navigate(!row&&role!=='owner'?'/market/pages/mine/index':route(row),true);
    const opened=MiniPreview.current;await opened.__loadingTask;
    if(MiniPreview.current!==opened)throw new Error('页面已切换，请重新选择角色');
    if(opened.data.error)throw new Error(opened.data.error);
    $('trial-role-status').textContent=previousRole===role?'当前已是'+roleLabel(role):'已切换为'+roleLabel(role)+'，体验进度保持不变。';
    if(previousRole!==role)message('已切换为'+roleLabel(role));
    render();
  }
  function render(){
    if(!ready)return;
    $('trial-tools').classList.toggle('trial-market-tools',MiniPreview.current&&MiniPreview.current.route==='pages/market/index');
    const row=session.listing(),role=session.role(),overview=flowOverview(row,role),step=overview.current;
    $('trial-progress').textContent=step.id==='done'?'已完成':step.id==='closed'?'已关闭':'当前环节';
    $('trial-current-title').textContent=step.title;
    $('trial-current-owner').textContent=['done','closed'].includes(step.id)?'可查看本轮记录':'负责角色 · '+roleLabel(step.role);
    $('trial-following').hidden=!overview.following;
    if(overview.following){
      $('trial-after-label').textContent=overview.afterLabel;
      $('trial-following-title').textContent=overview.following.title;
      $('trial-following-owner').textContent=overview.following.id==='done'?'送养人确认后结束':'负责角色 · '+roleLabel(overview.following.role);
    }
    $('trial-next').textContent=overview.action;
    $('trial-sample').hidden=false;
    $('trial-sample').textContent=canPrefill(step)?(overview.differentRole?'切换为'+roleLabel(step.role)+'并预填':'快捷预填本环节资料'):'本环节无需预填资料';
    const applicants=session.applicants();
    $('trial-role-current').textContent='当前身份：'+roleLabel(role)+(role==='adopter'&&applicants.length>1?' · '+(applicants.find(a=>a.id===session.currentApplicantId())||{}).label:'');
    $('trial-applicant-picker').hidden=role!=='adopter'||applicants.length<2;
    $('trial-applicant-messages').hidden=role!=='adopter';
    $('trial-applicant-messages').disabled=switchingRole;
    const picker=$('trial-applicant'),signature=applicants.map(a=>a.id+':'+a.label).join('|');
    if(picker.dataset.signature!==signature){
      picker.dataset.signature=signature;
      picker.replaceChildren(...applicants.map((a,index)=>{
        const button=document.createElement('button');button.type='button';button.dataset.id=a.id;
        button.textContent='申请人 '+(index+1);button.setAttribute('aria-label',a.label);
        button.onclick=()=>selectApplicant(a.id);return button;
      }));
    }
    for(const button of picker.querySelectorAll('button')){
      button.disabled=switchingRole;button.setAttribute('aria-pressed',String(button.dataset.id===session.currentApplicantId()));
    }
    const added=applicants.length===3&&(row&&row.applications||[]).filter(a=>applicants.slice(1).some(b=>b.id===a.userId)).length===2;
    $('trial-add-applicants').hidden=!row||row.status!=='open';
    $('trial-add-applicants').disabled=switchingRole||added;
    $('trial-add-applicants').textContent=added?'已添加2位模拟申请人':'新增2位模拟申请人';
    $('trial-role-help').textContent=overview.differentRole?'当前需由'+roleLabel(step.role)+'完成「'+step.title+'」。你可切换身份继续体验。':(['done','closed'].includes(step.id)?'本轮已结束，可以查看记录。':'现在可'+step.title+'；切换身份不会自动提交或审核。');
    for(const button of $('trial-role').querySelectorAll('button')){
      button.disabled=switchingRole;
      button.setAttribute('aria-pressed',String(button.dataset.role===role));
    }
    const day=Number(step.id.replace('followup',''));
    $('trial-advance').hidden=!step.id.startsWith('followup');
    if(day)$('trial-advance').textContent='模拟来到交接后第 '+day+' 天';
    if(step.id!==lastStep){
      $('trial-steps').replaceChildren(...steps.map(s=>{const li=document.createElement('li');li.textContent=(s.index+1)+'. '+s.title+' · '+roleLabel(s.role);if(s.id===step.id)li.setAttribute('aria-current','step');return li;}));
      lastStep=step.id;
    }
    const count=session.feedback().length;
    $('trial-feedback-count').textContent=count?'（已存 '+count+' 条）':'';
    $('trial-next').disabled=switchingRole;
    $('trial-sample').disabled=switchingRole||!canPrefill(step);
  }
  for(const r of roles){
    const button=document.createElement('button');button.type='button';button.textContent=r.label;button.dataset.role=r.id;button.disabled=true;
    button.onclick=async()=>{
      if(switchingRole)return;
      switchingRole=true;$('trial-role-status').textContent='正在切换为'+r.label+'…';render();
      try{await go(r.id);}
      catch(e){$('trial-role-status').textContent=e.message;}
      finally{switchingRole=false;render();}
    };
    $('trial-role').append(button);
  }
  installAdoptionUtilities({session,feedbackStep:()=>nextStep(session.listing()).id,guard,message,onChange:render,trial:true});
  async function selectApplicant(id){
    if(switchingRole)return;
    switchingRole=true;render();
    try{await go('adopter',id);$('trial-role-status').textContent='已切换为'+session.applicants().find(a=>a.id===id).label;}
    catch(error){message(error.message);}finally{switchingRole=false;render();}
  }
  action('trial-applicant-messages',async()=>{
    if(session.role()!=='adopter')throw new Error('请先选择一位模拟申请人');
    const page=MiniPreview.current;if(page&&page.onHide)page.onHide();
    await MiniPreview.navigate('/pages/messages/index',true);
    const opened=MiniPreview.current;await opened.__loadingTask;collapse();
  });
  action('trial-add-applicants',async()=>{
    if(switchingRole)return;
    switchingRole=true;render();
    try{
      const page=MiniPreview.current;if(page&&page.onHide)page.onHide();
      await session.addExampleApplicants(load('services/demo.js').createDemoService,load('services/adoption-engine.js').CONSENT_VERSION);
      await go('owner');collapse();message('已添加2位模拟申请人，原有申请保留');
    }finally{switchingRole=false;}
  });
  action('trial-next',async()=>{await go(nextStep(session.listing()).role);collapse();});
  action('trial-advance',async()=>{const step=nextStep(session.listing());session.advance(Number(step.id.replace('followup','')));await go('adopter');collapse();message('已来到本次回访日期');});
  const event=(id,day)=>({currentTarget:{dataset:{id,day}}});
  function sampleFile(kind){const ticketId=session.samplePhoto(kind);return {ticketId,fileId:kind==='portrait'?'/preview/adoption-avatar.svg':'/assets/story-cat.png',status:'complete',selected:true};}
  function fillApplication(page){
    if(page!==MiniPreview.current||page.route!=='market/pages/apply/index'||session.role()!=='adopter')throw new Error('请以领养人身份打开申请表');
    if(page.data.error||!page.data.canApply)throw new Error(page.data.error||page.data.unavailableReason||'当前暂不能申请领养');
    if(page.data.applicationLocked)throw new Error('请先处理当前待确认的申请');
    if((page.data.portrait||Object.values(page.data.conditions).some(Boolean))&&!window.confirm('用示例替换当前申请资料和照片？'))return false;
    page.setData({conditions:{...session.examples.conditions},portrait:sampleFile('portrait'),adultConfirmed:false,accepted:false,formError:''});
    page.saveWorkflowDraft();
    if(page.data.formError)throw new Error(page.data.formError);
    return true;
  }
  wx.__experienceAdoptionFollowup=async(page,day)=>{
    guard();
    const row=session.listing();
    if(page!==MiniPreview.current||!row||page.id!==row.id||row.status!=='followup'||row.selectedId!==session.currentApplicantId()||session.role()!=='adopter'||![3,7,15,30].includes(day))throw new Error('请以本次领养人身份体验回访');
    page.saveWorkflowDraft();
    session.advance(day);
    await page.refresh();
    if(page!==MiniPreview.current||page.data.error)throw new Error(page.data.error||'页面已切换');
    page.adoptionIntent({currentTarget:{dataset:{id:'followup',day}}});
    render();
    message('已开放第 '+day+' 天回访体验');
  };
  wx.__prefillAdoptionApplication=async page=>{
    try{guard();await page.__loadingTask;if(fillApplication(page))message('已填入示例资料，请检查后再提交');}
    catch(error){message(error.message);}
  };
  action('trial-sample',async()=>{
    const step=nextStep(session.listing());
    if(!canPrefill(step))throw new Error('本环节无需预填，请查看资料并手动确认。');
    if(session.role()!==step.role)await go(step.role);
    const row=session.listing();
    const target=['publish','rejected'].includes(step.id)?'/market/pages/compose/index?kind=adoption'+(row?'&id='+encodeURIComponent(row.id):''):step.id==='apply'?'/market/pages/apply/index?id='+encodeURIComponent(row.id):'/market/pages/detail/index?id='+encodeURIComponent(row.id);
    if(MiniPreview.current.route!==target.slice(1).split('?')[0]){
      const previous=MiniPreview.current;if(previous&&previous.onHide)previous.onHide();
      await MiniPreview.navigate(target,true);
    }
    const page=MiniPreview.current;await page.__loadingTask;
    if(MiniPreview.current!==page)throw new Error('页面已切换，请重新点击预填');
    if(page.data.error)throw new Error(page.data.error);
    if(step.id==='apply'&&!page.data.canApply)throw new Error(page.data.unavailableReason||'当前暂不能申请领养');
    if(page.route==='market/pages/compose/index'){
      if(page.data.locked)throw new Error('请先处理当前待确认的提交');
      if(Object.values(page.data.form).some(Boolean)&&!window.confirm('用示例替换当前表单资料？尚未提交的填写会被替换。'))return;
      const photo=sampleFile();page.setData({form:{...session.examples.form},petType:'cat',adoptionDetails:{...session.examples.details},photos:[photo],selectedTickets:[photo.ticketId],formError:''});page.dirty();
    }else if(page.route==='market/pages/apply/index'&&step.id==='apply'){
      if(!fillApplication(page))return;
    }else if(page.route==='market/pages/detail/index'&&(['agreement','handover'].includes(step.id)||step.id.startsWith('followup'))){
      if(page.data.workflowLocked)throw new Error('请先处理当前待确认的保存');
      const kind=step.id.startsWith('followup')?'followup':step.id,day=kind==='followup'?Number(step.id.replace('followup','')):0;
      if(day&&session.now()<session.listing().handoverAt+day*86400000)throw new Error('请先点击「模拟来到交接后第 '+day+' 天」');
      page.adoptionIntent(event(kind,day));
      const guide=load('market/adoption-form.js');
      if((guide.fields(kind,page.data.workflowForm).some(f=>page.data.workflowForm[f.key])||page.data.followupTickets.length)&&!window.confirm('用示例替换当前未提交的记录？'))return;
      const date=new Date(session.now()+8*3600000).toISOString();
      const examples={agreement:{schedule:'待双方商定',place:'示例公园南门',supplies:'航空箱、猫粮',note:'交接前一天再次确认时间。'},handover:{date:date.slice(0,10),time:date.slice(11,16),check:'same'},followup:{wellbeing:'well',food:'正常吃饭、喝水',energy:'活跃，愿意玩耍',adaptation:'逐渐适应新环境'}};
      const form={...guide.create(kind,{day}),...examples[kind]};
      page.setData({workflowForm:form,...guide.view(kind,form)});
      if(day){const photo=sampleFile();page.setData({followupPhotos:[photo],followupTickets:[photo.ticketId]});}page.saveWorkflowDraft();
    }else if(step.id==='apply')throw new Error('请先点击「申请领养」进入申请页面');
    else throw new Error('这一环节没有要填的示例，请在小程序内查看、勾选或确认。');
    collapse();message('已填入示例资料，请检查后再提交');
  });
  action('trial-reset',async()=>{
    if(!window.confirm('重新开始会清除这一轮体验进度和意见。请确认这轮意见已无需保留。普通预览数据不受影响。'))return;
    // Old pagehide callbacks must not restore the previous round's drafts.
    for(const page of getCurrentPages()){page.onHide=()=>{};page.onUnload=()=>{};}
    session.reset();await session.initialize(load('services/demo.js').createDemoService);location.replace('/?adoptionTrial=1#/pages/market/index');
  });
  action('trial-exit',()=>{
    const page=MiniPreview.current;if(page&&page.onHide)page.onHide();
    location.assign('/#/pages/market/index');
  });
  if(!location.hash)history.replaceState({},'','/?adoptionTrial=1#/pages/market/index');
  await MiniPreview.start();ready=true;if(matchMedia('(max-width:760px)').matches)document.querySelector('.trial-feedback').open=false;render();
  window.AdoptionTrial={session,get api(){return api;},go};
})().catch(error=>{window.MiniPreview.fatal(error);});
