(async function(){
 'use strict';
 const {createSession,recommendationState,flowStages,roles,steps,PHOTO}=HospitalExperience,$=id=>document.getElementById(id),cache={};
 function load(id){if(cache[id])return cache[id].exports;const m={exports:{}};cache[id]=m;window.__miniModules[id](request=>{const path=[];for(const p of (id.slice(0,id.lastIndexOf('/')+1)+request).split('/')){if(p==='..')path.pop();else if(p&&p!=='.')path.push(p);}return load(path.join('/').replace(/(?:\.js)?$/,'.js'));},m,m.exports);return m.exports;}
 let ready=false,queued=false,pending=0,switching=false,api;
 const session=createSession({storage:sessionStorage,seed:load('data/seed.js'),onChange:()=>{if(ready&&!queued){queued=true;queueMicrotask(()=>{queued=false;render();});}}});
 Object.assign(wx,session.platform);await session.initialize(load('services/demo.js').createDemoService);
 const originalApi=window.__miniModules['services/api.js'];
 window.__miniModules['services/api.js']=(require,module,exports)=>{originalApi(require,module,exports);api=module.exports.createApi(wx,{...require('../config'),mode:'demo'},{now:session.now});const call=api.call;api.call=async(action,payload)=>{pending++;try{return await call(action,payload);}finally{pending--;if(ready)render();}};module.exports=api;};
 const step=()=>recommendationState(session.listing()),label=role=>roles.find(r=>r.id===role).label;
 const list='/pages/market/index?kind=hospital',compose='/market/pages/compose/index?kind=hospital',mine='/market/pages/mine/index',manage='/market/pages/manage/index';
 const detail=()=>'/market/pages/detail/index?id='+encodeURIComponent(session.listing().id);
 const message=title=>wx.showToast({title}),collapse=()=>{$('hospital-tools').open=false;};
 function guard(){const p=MiniPreview.current;if(pending||p&&(p.data.busy||p.data.loading))throw Error('页面正在保存或加载，请稍后再试');if(!$('overlay').hidden)throw Error('请先处理页面中的确认弹窗');}
 function canLeave(){const p=MiniPreview.current;return !(p?.route==='market/pages/compose/index'&&Object.values(p.data.form||{}).some(Boolean)||p?.data.note?.trim()||p?.data.appealNote?.trim())||confirm('当前页面有未提交的内容，确认离开？');}
 async function go(role,target,tab){
  guard();const old=MiniPreview.current;if(old?.onHide)old.onHide();session.switchRole(role);
  let route=target;const row=session.listing(),current=step();
  if(!route)route=role==='recommender'?(row?detail():compose):role==='visitor'?list:current.id==='review'?detail():manage;
  await MiniPreview.navigate(route,true);const p=MiniPreview.current;await p.__loadingTask;
  if(p!==MiniPreview.current)throw Error('页面已切换');if(p.data.error)throw Error(p.data.error);
  if(p.route==='pages/market/index'){if(p.data.kind!=='hospital')await p.selectTab({currentTarget:{dataset:{id:'hospital'}}});else await p.refresh();}
  if(route===manage){p.setData({type:tab||'feedback'});await p.refresh();}
  if(route===mine&&tab){p.setData({role:tab});await p.refresh();}
  if(p.data.error)throw Error(p.data.error);
  render();return p;
 }
 function render(){
  if(!ready)return;const current=step(),row=session.listing(),busy=switching||pending>0;
  $('hospital-phase-label').textContent=current.stageId?'当前环节':'收录状态';
  $('hospital-step').textContent=current.title;$('hospital-hint').textContent=current.hint;
  $('hospital-next').textContent=({'publish':'填写推荐资料','review':'以审核员身份核查','browse':'查看已上线门店','rejected':'查看退回原因','closed':'查看关闭原因'})[current.id];
  const issue=session.issue();$('hospital-issue').hidden=!issue;
  if(issue){$('hospital-issue-status').textContent=issue.status==='pending'?'纠错反馈 · 待处理':'纠错反馈 · 已处理';$('hospital-issue-action').textContent=issue.status==='pending'?(issue.appealed?'以复核员身份处理':'以审核员身份处理'):'查看纠错结果';}
  const p=MiniPreview.current,canPrefill=['publish','rejected','closed'].includes(current.id)||p?.route==='market/pages/compose/index'&&p.data.kind==='hospital';
  $('hospital-prefill').hidden=!canPrefill;
  $('hospital-recommend').hidden=!['rejected','closed','result'].includes(current.id);
  for(const b of $('hospital-tools').querySelectorAll('button'))b.disabled=busy;
  for(const b of $('hospital-roles').querySelectorAll('button')){b.setAttribute('aria-pressed',String(b.dataset.role===session.role()));b.textContent=b.dataset.role==='reviewer'&&session.issue()?.appealed?'复核员':label(b.dataset.role);}
  if(!$('hospital-note').value)$('hospital-feedback-step').value=current.id;
  $('hospital-count').textContent='（'+session.feedback().length+'）';
  $('hospital-steps').replaceChildren(...flowStages.map(s=>{const li=document.createElement('li');li.textContent=s.title;if(s.id===current.stageId)li.setAttribute('aria-current','step');return li;}));
 }
 function action(id,fn,leaving=false){$(id).onclick=async()=>{if(switching)return;switching=true;render();try{guard();if(leaving&&!canLeave())return;await fn();}catch(e){message(e.message);}finally{switching=false;render();}};}
 for(const r of roles){const b=document.createElement('button');b.id='hospital-role-'+r.id;b.textContent=r.label;b.dataset.role=r.id;$('hospital-roles').append(b);action(b.id,async()=>{await go(r.id);collapse();},true);}
 for(const s of steps){const o=document.createElement('option');o.value=s.id;o.textContent=s.title;$('hospital-feedback-step').append(o);}
 action('hospital-next',async()=>{const current=step();await go(current.role,current.id==='browse'?list:current.id==='publish'?compose:detail());collapse();},true);
 action('hospital-list',async()=>{await go('visitor',list);collapse();},true);
 action('hospital-recommend',async()=>{await go('recommender',compose);collapse();},true);
 action('hospital-issue-action',async()=>{const issue=session.issue();if(!issue)return;await go(issue.status==='pending'?'reviewer':'visitor',issue.status==='pending'?manage:mine,'feedback');collapse();},true);
 action('hospital-prefill',async()=>{
  if(!confirm('使用虚构门店资料和示意图预填？请核对后手动提交。'))return;
  let p=MiniPreview.current;
  if(session.role()!=='recommender'||p?.route!=='market/pages/compose/index'||p.data.kind!=='hospital'){if(!canLeave())return;p=await go('recommender',compose);}
  if(p.data.locked)throw Error('上一笔提交结果尚未确认，请先重试提交');
  const ticket=session.samplePhoto();p.setData({form:session.form(),point:null,accepted:false,formError:'',photos:[{ticketId:ticket,fileId:PHOTO,status:'complete',selected:true}],selectedTickets:[ticket]});p.dirty();collapse();message('已预填，请核对并确认发布约定');
 });
 action('hospital-save',()=>{session.addFeedback($('hospital-feedback-step').value,$('hospital-note').value);$('hospital-note').value='';message('意见已保存');});
 action('hospital-export',()=>{const blob=new Blob([session.exportReport()],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='医院店体验记录.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
 action('hospital-reset',async()=>{if(!confirm('清除本轮医院/店体验和优化意见？需要保留时请先导出。'))return;for(const p of getCurrentPages()){p.onHide=()=>{};p.onUnload=()=>{};}session.reset();await session.initialize(load('services/demo.js').createDemoService);location.replace('/?dev=1&hospitalTrial=1#'+list);});
 action('hospital-exit',()=>location.assign('/?dev=1#'+list),true);$('hospital-collapse').onclick=collapse;
 if(!location.hash)history.replaceState({},'','/?dev=1&hospitalTrial=1#'+list);
 await MiniPreview.start();ready=true;render();window.HospitalTrial={session,get api(){return api;},go};
})().catch(MiniPreview.fatal);
