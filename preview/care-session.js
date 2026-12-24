/* Local browser experience only; actions still use the mini-program demo service. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.CareExperience=factory();})(typeof window==='undefined'?globalThis:window,function(){
 'use strict';
 const KEY='youchong.care-experience.v1',DATA='youban.demo.v1';
 const roles=[{id:'owner',label:'宠物主人'},{id:'carer',label:'照护人'},{id:'reviewer',label:'审核员'}];
 const steps=[
 ['publish','发布喂养 / 遛狗需求','owner','填写服务日期、时段、酬金和照护要求，确认后提交。'],
 ['review','审核照护任务','reviewer','核对任务信息，通过或退回。'],
 ['register','提交照护人资料','carer','填写服务能力和示例材料，手动勾选资料使用确认后提交。'],
 ['carer-review','审核照护人资料','reviewer','逐项核对模拟材料、联系方式、服务范围和合照。'],
 ['apply','申请本次照护','carer','查看任务并确认能按约定服务，然后申请。'],
 ['select','选择照护人','owner','查看申请人的服务简介，选定本次照护人。'],
 ['plan','准备交接清单','owner','约定次数、项目、交接方式及安全边界。'],
 ['owner-sign','主人确认交接清单','owner','核对并确认当前版本。'],
 ['carer-sign','照护人确认交接清单','carer','核对同一版本的服务和入户安排。'],
 ['start','记录到达并开始服务','carer','在约定日期开始本次服务；体验可推进到服务日。'],
 ['finish','记录照护与离开检查','carer','只勾选实际完成项目，核对宠物、门窗和钥匙权限。'],
 ['owner-complete','主人确认全部服务完成','owner','核对每次记录，再完成结束安全检查。'],
 ['carer-complete','照护人确认全部服务完成','carer','双方确认后才结束；完成不代表已付款。'],
 ['done','本次照护已完成','owner','可查看记录、导出意见，或重开一轮遛狗体验。'],
 ['incident-exit','异常后记录离开','carer','仍在服务中时，先如实记录中断离开，再由审核员处理。'],
 ['incident-review','认领并处理异常','reviewer','先认领，再核实并记录处理结果；中断服务可协商关闭。'],
 ['interrupted','中断服务需协商结束','owner','中断不能算正常履约。请在任务里报告未解决问题，再由审核员认领处理或关闭。'],
 ['rejected','任务被退回，查看原因后重新发布','owner','当前照护任务不支持原记录编辑，重新发布一条更正后的任务。'],
 ['closed','本次任务已关闭','owner','可查看关闭原因、保留意见或重新开始。']
 ].map(([id,title,role,hint])=>({id,title,role,hint}));
 function nextStep(row,carer){
  let id='publish';
  if(row){
   if(['pending','rejected','closed','completed'].includes(row.status))id=({pending:'review',completed:'done',rejected:'rejected',closed:'closed'})[row.status];
   else if(row.status==='open')id=(row.applications||[]).some(a=>a.status==='pending')?'select':!carer||carer.status==='rejected'||carer.profileVersion!==3?'register':carer.status==='pending'?'carer-review':'apply';
   else if(row.status==='matched'){
    const plan=row.carePlan,visits=row.careVisits||[],active=visits.find(v=>!v.finishedAt);
    id=(row.activeCases||[]).length?(active?'incident-exit':'incident-review'):visits.some(v=>v.result?.outcome==='interrupted')?'interrupted':!plan?'plan':!plan.ownerAcceptedAt||!plan.ownerReceipt?'owner-sign':!plan.applicantAcceptedAt||!plan.applicantReceipt?'carer-sign':active?'finish':visits.length<plan.visits?'start':!row.ownerConfirmed?'owner-complete':'carer-complete';
   }
   if(row.status==='completed'&&(row.activeCases||[]).length)id='incident-review';
  }
  return steps.find(s=>s.id===id);
 }
 function createSession({storage,seed,now=Date.now,onChange=()=>{}}){
  const clone=v=>JSON.parse(JSON.stringify(v)),raw=storage.getItem(KEY);
  let data=raw?JSON.parse(raw):null;
  if(data&&data.version!==1)throw Error('照护体验版本不匹配，请先保留记录');
  const userId=role=>'care-trial-'+role;
  function commit(next){storage.setItem(KEY,JSON.stringify(next));data=next;onChange();}
  function reset(){
   const clock=now(),state=seed.createSeed(clock);
   state.users=roles.map(r=>({...seed.newUser(userId(r.id),r.id==='reviewer'),nickname:'体验'+r.label,publicProfile:true}));state.currentUserId=userId('owner');
   for(const k of ['messages','events','posts','comments','chatMessages','conversations','market_listings','market_carers','market_feedback','uploads'])state[k]=[];
   commit({version:1,clock,initialized:false,bag:{[DATA]:state},feedback:[]});
  }
  if(!data)reset();
  const platform={__preview:true,__careTrial:true,
   getStorageSync:key=>data.bag[key]===undefined?'':clone(data.bag[key]),
   setStorageSync:(key,value)=>{const next=clone(data);next.bag[key]=clone(value);commit(next);},
   removeStorageSync:key=>{const next=clone(data);delete next.bag[key];commit(next);},
   getStorageInfoSync:()=>({keys:Object.keys(data.bag),currentSize:0,limitSize:5000})};
  const listing=()=>clone((data.bag[DATA].market_listings||[]).filter(r=>r.kind==='care'&&r.ownerId===userId('owner')).at(-1)||null);
  const carer=()=>clone((data.bag[DATA].market_carers||[]).find(r=>r.userId===userId('carer'))||null);
  function switchRole(role){if(!roles.some(r=>r.id===role))throw Error('未知体验角色');const next=clone(data);next.bag[DATA].currentUserId=userId(role);commit(next);}
  return {platform,userId,listing,carer,switchRole,reset,now:()=>data.clock,
   role:()=>roles.find(r=>userId(r.id)===data.bag[DATA].currentUserId).id,
   async initialize(createDemoService){if(data.initialized)return;const api=createDemoService(platform,{now:()=>data.clock});for(const r of roles){switchRole(r.id);await api.call('bootstrap');await api.call('demoVerifyIdentity',{consent:{accepted:true,termsVersion:'2026-09-29',privacyVersion:'2026-09-29'}});}switchRole('owner');commit({...data,initialized:true});},
   form(service='feed'){return {title:service==='walk'?'体验：豆豆的日常遛狗':'体验：年糕的上门喂养',city:'上海',district:'闵行区',description:'合成体验任务：请按约定时间照顾宠物，完成每次服务后记录状态。',health:'示例宠物精神食欲正常，初次见面慢热，请先熟悉再照护。',serviceDate:new Date(data.clock+8*3600000).toISOString().slice(0,10),timeSlot:'上午9点、下午6点',duration:'共2次，每次30分钟',price:'60'};},
   advance(){const row=listing();if(!row)throw Error('请先发布照护任务');const date=Date.parse(row.serviceDate+'T09:00:00+08:00');if(!Number.isFinite(date))throw Error('服务日期无效');commit({...data,clock:Math.max(data.clock,date)});},
   feedback:()=>clone(data.feedback),
   addFeedback(step,note){note=String(note||'').trim();if(!steps.some(s=>s.id===step)||!note||note.length>1500)throw Error('请选择环节并填写1–1500字的意见');commit({...data,feedback:data.feedback.concat({step,role:this.role(),note,at:new Date(now()).toISOString()})});},
   exportReport(){return JSON.stringify({experience:'喂养遛狗本地体验',exportedAt:new Date(now()).toISOString(),step:nextStep(listing(),carer()),feedback:this.feedback(),task:listing()},null,2);}
  };
 }
 return {createSession,nextStep,roles,steps};
});
