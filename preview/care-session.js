/* Local browser experience only; actions still use the mini-program demo service. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.CareExperience=factory();})(typeof window==='undefined'?globalThis:window,function(){
 'use strict';
 const KEY='youchong.care-experience.v1',DATA='youban.demo.v1',QUEUE='youchong.uploadQueue.v1';
 const roles=[{id:'owner',label:'宠物主人'},{id:'carer',label:'照护人'},{id:'reviewer',label:'审核员'}];
 const extraApplicants=[
  {id:'care-trial-carer-2',label:'模拟申请人2',realName:'陈小禾',experienceYears:'over3',availability:['weekday','morning','evening'],introduction:'熟悉猫狗日常照护，可按要求记录饮食和精神状态。',note:'已阅读任务要求，确认可按约定时间提供照护并逐次反馈。可以提前沟通喂食份量。'},
  {id:'care-trial-carer-3',label:'模拟申请人3',realName:'周小安',experienceYears:'1to3',availability:['weekend','morning','afternoon','evening'],introduction:'有日常喂养和遛狗经验，习惯服务后发送照片反馈。',note:'已阅读任务要求，确认可按约定时间提供照护并逐次反馈。希望先确认出入方式和宠物习惯。'}
 ];
 const steps=[
 ['publish','发布喂养 / 遛狗需求','owner','先登记主人手机号和证件测试图片，再填写任务并确认提交。'],
 ['review','审核照护任务','reviewer','核对任务信息，通过或退回。'],
 ['register','提交照护人资料','carer','填写服务能力和示例材料，手动勾选资料使用确认后提交。'],
 ['carer-review','审核照护人资料','reviewer','逐项核对模拟材料、联系方式、服务范围和合照。'],
 ['apply','申请本次照护','carer','查看任务并确认能按约定服务，然后申请。'],
 ['select','选择照护人','owner','查看申请人的服务简介，选定本次照护人。'],
 ['pay','主人预付任务款','owner','确认金额与48小时验收规则后模拟付款，付款成功才能开始服务。'],
 ['legacy','重新发布旧任务','owner','这条旧任务缺少服务项目或次数，请关闭后重新发布。'],
 ['start','记录到达并开始服务','carer','在约定日期开始本次服务；体验可推进到服务日。'],
 ['finish','记录照护与离开检查','carer','只勾选实际完成项目，核对宠物、门窗和钥匙权限。'],
 ['owner-complete','确认完成','owner','查看每次服务记录后点击确认完成；双方确认后结束。'],
 ['carer-complete','确认完成','carer','查看每次服务记录后点击确认完成；双方确认后结束。'],
 ['settle','处理模拟结算','reviewer','服务完成已触发结算；在体验工具模拟到账或失败，不会转移真实资金。'],
 ['done','服务完成','owner','双方已确认，可查看服务记录。'],
 ['incident-exit','异常处理','carer','先如实记录中断离开，再由审核员核实处理。'],
 ['incident-review','异常处理','reviewer','认领问题，核实并记录处理结果，再决定继续服务或关闭任务。'],
 ['interrupted','异常处理','owner','中断不能算正常完成，请报告待协商的问题，由审核员跟进。'],
 ['rejected','修改任务','owner','查看退回原因，更正内容后重新发布。'],
 ['refund','处理模拟退款','reviewer','取消已确认，在体验工具模拟退款结果。'],
 ['cancel','协商取消与退款','owner','双方确认已完成次数与退款明细，处理期间暂停新服务。'],
 ['closed','任务关闭','owner','可查看关闭原因和服务记录。']
 ].map(([id,title,role,hint])=>({id,title,role,hint,
  stageId:({ 'legacy':'rejected','owner-complete':'complete','carer-complete':'complete','incident-exit':'incident','incident-review':'incident','interrupted':'incident'})[id]||id,
  action:({'owner-complete':'确认完成','carer-complete':'确认完成','done':'查看服务记录','incident-exit':'记录中断离开','incident-review':'认领并处理','interrupted':'协商结束','rejected':'更正后重新发布','closed':'查看关闭记录'})[id]||'前往当前环节'
 }));
 const flowStages=steps.reduce((list,s)=>{
  if(s.id==='legacy')return list;
  const existing=list.find(item=>item.id===s.stageId);
  if(existing)existing.stepIds.push(s.id);
  else list.push({id:s.stageId,title:s.title,stepIds:[s.id],exception:['legacy','incident','rejected','closed','refund','cancel'].includes(s.stageId)});
  return list;
 },[]);
 function nextStep(row,carer){
  let id='publish';
  if(row){
   if(['pending','rejected','closed','completed'].includes(row.status))id=({pending:'review',completed:'done',rejected:'rejected',closed:'closed'})[row.status];
   else if(row.status==='open')id=(row.applications||[]).some(a=>a.status==='pending')?'select':!carer||carer.status==='rejected'||carer.profileVersion!==3?'register':carer.status==='pending'?'carer-review':'apply';
   else if(row.status==='matched'){
    const plan=row.serviceVisits&&row.serviceTasks?.length?{visits:row.serviceVisits,tasks:row.serviceTasks}:row.carePlan,visits=row.careVisits||[],active=visits.find(v=>!v.finishedAt);
    id=(row.activeCases||[]).length?(active?'incident-exit':'incident-review'):visits.some(v=>v.result?.outcome==='interrupted')?'interrupted':!plan?'legacy':active?'finish':visits.length<plan.visits?'start':!row.ownerConfirmed?'owner-complete':'carer-complete';
   }
   const payment=row.carePayment;
   if(payment&&!(row.activeCases||[]).length&&!row.disputeOpen){if(payment.cancellation?.status==='pending')id='cancel';else if(['processing','failed'].includes(payment.refund.status))id='refund';else if(['processing','failed'].includes(payment.settlement.status))id='settle';else if(row.status==='matched'&&payment.status!=='paid')id='pay';}
   if(['completed','closed'].includes(row.status)&&(row.activeCases||[]).length)id='incident-review';
  }
  return steps.find(s=>s.id===id);
 }
 function stepForViewer(row,carer,viewer){
  const current=nextStep(row,carer);
  if(current.id==='cancel'){const requester=row.carePayment.cancellation.requestedBy;return {...current,role:requester===row.ownerId?'carer':'owner'};}
  if(current.stageId!=='complete')return current;
  if(viewer==='owner'&&!row.ownerConfirmed)return steps.find(s=>s.id==='owner-complete');
  if(viewer==='carer'&&!row.applicantConfirmed)return steps.find(s=>s.id==='carer-complete');
  return current;
 }
 function flowOverview(row,carer,viewer){
  const current=stepForViewer(row,carer,viewer),plan=row&&(row.serviceVisits?{visits:row.serviceVisits}:row.carePlan),visits=row&&row.careVisits||[];
  const next={publish:'review',review:carer?.status==='approved'?'apply':carer?.status==='pending'?'carer-review':'register',register:'carer-review','carer-review':'apply',apply:'select',select:'pay',pay:'start',settle:'done',refund:'closed',start:'finish',finish:plan&&visits.length<plan.visits?'start':'owner-complete','owner-complete':row&&row.applicantConfirmed?(row.carePayment?'settle':'done'):'carer-complete','carer-complete':row&&row.ownerConfirmed?(row.carePayment?'settle':'done'):'owner-complete',rejected:'review',legacy:'review','incident-exit':'incident-review'};
  const following=steps.find(s=>s.id===next[current.id])||null;
  return {current,following,afterLabel:({publish:'提交任务后',review:'审核通过后',register:'提交资料后','carer-review':'审核通过后',apply:'提交申请后',select:'选定照护人后',pay:'付款成功后',settle:'模拟到账后',refund:'模拟退款后',start:'到达并开始后',finish:'提交本次记录后'})[current.id]||'完成本环节后'};
 }
 function createSession({storage,seed,now=Date.now,onChange=()=>{},currentListingId=()=>''}){
  const clone=v=>JSON.parse(JSON.stringify(v)),raw=storage.getItem(KEY);
  let data=raw?JSON.parse(raw):null;
  if(data&&data.version!==1)throw Error('照护体验版本不匹配，请先保留记录');
  const userId=role=>'care-trial-'+role;
  function commit(next){storage.setItem(KEY,JSON.stringify(next));data=next;onChange();}
  function reset(){
   const clock=now(),state=seed.createSeed(clock);
   state.users=roles.map(r=>({...seed.newUser(userId(r.id),r.id==='reviewer'),nickname:'体验'+r.label,publicProfile:true}));state.currentUserId=userId('owner');
   for(const k of ['messages','events','posts','comments','chatMessages','conversations','market_listings','market_carers','market_owners','market_feedback','uploads'])state[k]=[];
   commit({version:1,photoQueueVersion:1,clock,initialized:false,bag:{[DATA]:state},feedback:[]});
  }
  if(!data)reset();
  function rememberPhoto(next,photo){
   let queue=next.bag[QUEUE];
   if(queue&&(queue.version!==1||!Array.isArray(queue.items)))throw Error('附件草稿记录无法读取，请先保留本轮体验');
   if(!queue)queue=next.bag[QUEUE]={version:1,items:[]};
   if(queue.items.some(item=>item.ticketId===photo.ticketId))return;
   queue.items.push({localId:photo.ticketId,ticketId:photo.ticketId,ownerId:photo.ownerId||photo.userId,scope:'demo',extension:'png',status:'complete',fileId:photo.fileId,createdAt:next.clock});
  }
  function restoreLegacyPhotos(){
   if(data.photoQueueVersion===1)return;
   const next=clone(data);
   for(const photo of next.bag[DATA].uploads||[])if(/^care-photo-\d+$/.test(photo.id||'')&&photo.status==='complete'&&!photo.marketId&&!photo.postId&&!photo.purpose&&['/assets/story-cat.png','/assets/story-dog.png'].includes(photo.fileId))rememberPhoto(next,{...photo,ticketId:photo.ticketId||photo.id});
   next.photoQueueVersion=1;commit(next);
  }
  const platform={__preview:true,__careTrial:true,
   getStorageSync:key=>data.bag[key]===undefined?'':clone(data.bag[key]),
   setStorageSync:(key,value)=>{const next=clone(data);next.bag[key]=clone(value);commit(next);},
   removeStorageSync:key=>{const next=clone(data);delete next.bag[key];commit(next);},
   getStorageInfoSync:()=>({keys:Object.keys(data.bag),currentSize:0,limitSize:5000})};
  const listing=()=>{const rows=(data.bag[DATA].market_listings||[]).filter(r=>r.kind==='care'&&r.ownerId===userId('owner'));return clone(rows.find(r=>r.id===currentListingId())||rows.at(-1)||null);};
  const applicantIds=[userId('carer'),...extraApplicants.map(a=>a.id)];
  const role=()=>applicantIds.includes(data.bag[DATA].currentUserId)?'carer':roles.find(r=>userId(r.id)===data.bag[DATA].currentUserId).id;
  const currentApplicantId=()=>role()==='carer'?data.bag[DATA].currentUserId:data.activeApplicant||userId('carer');
  const carer=()=>clone((data.bag[DATA].market_carers||[]).find(r=>r.userId===currentApplicantId())||null);
  function switchApplicant(id){if(!applicantIds.includes(id)||!data.bag[DATA].users.some(u=>u.id===id))throw Error('模拟申请人尚未添加');const next=clone(data);next.activeApplicant=id;next.bag[DATA].currentUserId=id;commit(next);}
  function switchRole(value){if(!roles.some(r=>r.id===value))throw Error('未知体验角色');if(value==='carer'){const selected=listing()?.selectedId;switchApplicant(applicantIds.includes(selected)?selected:currentApplicantId());}else{const next=clone(data);next.bag[DATA].currentUserId=userId(value);commit(next);}}
  return {platform,userId,listing,carer,switchRole,switchApplicant,currentApplicantId,reset,now:()=>data.clock,role,
   applicants:()=>[{id:userId('carer'),label:'模拟申请人1'},...extraApplicants].filter(a=>data.bag[DATA].users.some(u=>u.id===a.id)).map(({id,label})=>({id,label})),
   async addExampleApplicants(createDemoService,consentVersion){
    const row=listing();if(!row||row.status!=='open')throw Error('请在照护任务开放申请时添加模拟申请人');
    const previous=data.bag[DATA].currentUserId,active=data.activeApplicant,service=createDemoService(platform,{now:()=>data.clock});
    // Synthetic fixture only. All applications still pass through the normal service rules.
    const photo='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jf9kAAAAASUVORK5CYII=';
    try{for(const sample of extraApplicants){
     if((listing().applications||[]).some(a=>a.userId===sample.id))continue;
     if(!data.bag[DATA].users.some(u=>u.id===sample.id)){const next=clone(data);next.bag[DATA].users.push({...seed.newUser(sample.id,false),nickname:sample.label,publicProfile:true});commit(next);}
     switchApplicant(sample.id);await service.call('bootstrap');await service.call('demoVerifyIdentity',{consent:{accepted:true,termsVersion:'2026-09-29',privacyVersion:'2026-09-29'}});
     if(!carer())await service.call('submitMarketCarer',{realName:sample.realName,phone:'13800000000',identityPhotos:{front:photo,back:photo},petPhoto:photo,services:['feed','walk'],pets:['cat','dog','other'],experienceYears:sample.experienceYears,availability:sample.availability,introduction:sample.introduction,accepted:true,consentVersion});
     if(carer().status!=='approved'){switchRole('reviewer');await service.call('reviewMarketCarer',{id:sample.id,decision:'approved',confirmed:true,checks:{identity:true,phone:true,services:true,petPhoto:true}});switchApplicant(sample.id);}
     await service.call('applyMarket',{id:row.id,note:sample.note,accepted:true,consentVersion});
    }}finally{const next=clone(data);next.bag[DATA].currentUserId=previous;next.activeApplicant=active;commit(next);}
   },
   async initialize(createDemoService){restoreLegacyPhotos();if(data.initialized)return;const api=createDemoService(platform,{now:()=>data.clock});for(const r of roles){switchRole(r.id);await api.call('bootstrap');await api.call('demoVerifyIdentity',{consent:{accepted:true,termsVersion:'2026-09-29',privacyVersion:'2026-09-29'}});}switchRole('owner');commit({...data,initialized:true});},
   form(service='feed'){return {title:service==='walk'?'体验：豆豆的日常遛狗':'体验：年糕的上门喂养',city:'上海',district:'闵行区',street:'莘庄镇',petIntroduction:service==='walk'?'示例狗狗豆豆，2岁，性格温和，习惯牵引散步。':'示例猫咪年糕，1岁，性格慢热，习惯早晚定时喂食。',health:'示例宠物精神食欲正常，初次见面慢热，请先熟悉再照护。',serviceDate:new Date(data.clock+8*3600000).toISOString().slice(0,10),timeSlot:'上午9点、下午6点',duration:'每次30分钟',serviceVisits:2,serviceTasks:service==='walk'?['walk','water']:['feed','water'],price:'60'};},
   samplePhoto(service='feed'){const next=clone(data),state=next.bag[DATA],id='care-photo-'+((next.sequence||0)+1);next.sequence=(next.sequence||0)+1;const photo={id,ticketId:id,userId:state.currentUserId,ownerId:state.currentUserId,status:'complete',fileId:service==='walk'?'/assets/story-dog.png':'/assets/story-cat.png'};state.uploads.push(photo);rememberPhoto(next,photo);commit(next);return id;},
   advance(){const row=listing();if(!row)throw Error('请先发布照护任务');const date=Date.parse(row.serviceDate+'T09:00:00+08:00');if(!Number.isFinite(date))throw Error('服务日期无效');commit({...data,clock:Math.max(data.clock,date)});},
   advanceAcceptance(hours){const row=listing(),a=row?.carePayment?.acceptance;if(!a)throw Error('照护人确认完成后才会开始验收计时');if(![24,48].includes(hours))throw Error('体验时间无效');commit({...data,clock:Math.max(data.clock,a.startedAt+hours*3600000)});},
   feedback:()=>clone(data.feedback),
   addFeedback(step,note){note=String(note||'').trim();if(!steps.some(s=>s.id===step)&&!flowStages.some(s=>s.id===step)||!note||note.length>1500)throw Error('请选择环节并填写1–1500字的意见');commit({...data,feedback:data.feedback.concat({step,role:this.role(),note,at:new Date(now()).toISOString()})});},
   exportReport(){return JSON.stringify({experience:'喂养遛狗本地体验',exportedAt:new Date(now()).toISOString(),step:nextStep(listing(),carer()),feedback:this.feedback(),task:listing()},null,2);}
  };
 }
 return {createSession,nextStep,stepForViewer,flowOverview,roles,steps,flowStages};
});
