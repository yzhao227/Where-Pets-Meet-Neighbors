/* Developer-only fixtures. Recommendations and feedback use the actual demo service. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.HospitalExperience=factory();})(typeof window==='undefined'?globalThis:window,function(){
 'use strict';
 const KEY='youchong.hospital-experience.v1',DATA='youban.demo.v1',QUEUE='youchong.uploadQueue.v1';
 const PHOTO='/preview/hospital-sample.svg';
 const roles=[{id:'recommender',label:'推荐人'},{id:'visitor',label:'访客'},{id:'reviewer',label:'审核员'}];
 const steps=[
  ['publish','推荐医院 / 店','recommender','填写名称、地址和照片，核对后提交。'],
  ['review','审核推荐','reviewer','核对推荐资料，选择通过或退回。'],
  ['browse','浏览与纠错','visitor','在列表搜索门店，查看详情、地图入口，也可提交纠错。'],
  ['feedback-review','处理纠错','reviewer','认领反馈，记录处理结果；确认信息失效时可下架。'],
  ['result','查看处理结果','visitor','在我的反馈中查看结果，并回到列表检查展示状态。'],
  ['rejected','推荐被退回','recommender','查看退回原因，修改资料后重新推荐。'],
  ['closed','推荐已关闭','recommender','查看关闭原因，或重新推荐其他门店。']
 ].map(([id,title,role,hint])=>({id,title,role,hint}));
 function nextStep(row,issue){
  const id=!row?'publish':issue?.status==='pending'?'feedback-review':issue?.status==='resolved'?'result':({pending:'review',open:'browse',rejected:'rejected',closed:'closed'})[row.status]||'closed';
  return steps.find(s=>s.id===id);
 }
 // Publication ends at approval; corrections are a separate maintenance action.
 const flowStages=[{id:'publish',title:'推荐'},{id:'review',title:'审核'}];
 function recommendationState(row){
  const id=!row?'publish':({pending:'review',open:'browse',rejected:'rejected',closed:'closed'})[row.status]||'closed';
  const base=steps.find(s=>s.id===id),stageId=({publish:'publish',review:'review',rejected:'publish'})[id]||'';
  return {...base,stageId,title:({publish:'推荐',review:'审核',browse:'已上线',rejected:'推荐需修改',closed:row?.hidden?'已下架':'已关闭'})[id],hint:id==='browse'?'审核已通过，门店已在公开列表展示。':base.hint};
 }
 function createSession({storage,seed,now=Date.now,onChange=()=>{}}){
  const clone=value=>JSON.parse(JSON.stringify(value)),raw=storage.getItem(KEY);let data=raw?JSON.parse(raw):null;
  if(data&&data.version!==1)throw Error('医院/店体验版本不匹配，请先保留记录');
  const userId=role=>'hospital-trial-'+role;
  function commit(next){storage.setItem(KEY,JSON.stringify(next));data=next;onChange();}
  function reset(){
   const clock=now(),state=seed.createSeed(clock);
   state.users=roles.concat({id:'reviewer2',label:'复核员'}).map(r=>({...seed.newUser(userId(r.id),['reviewer','reviewer2'].includes(r.id)),nickname:'体验'+r.label,publicProfile:true}));state.currentUserId=userId('recommender');
   for(const k of ['messages','posts','events','comments','chatMessages','conversations','market_listings','market_carers','market_owners','market_feedback','uploads'])state[k]=[];
   commit({version:1,clock,initialized:false,sequence:0,bag:{[DATA]:state},feedback:[]});
  }
  if(!data)reset();
  const platform={__preview:true,__hospitalTrial:true,
   getStorageSync:key=>data.bag[key]===undefined?'':clone(data.bag[key]),
   setStorageSync:(key,value)=>{const next=clone(data);next.bag[key]=clone(value);commit(next);},
   removeStorageSync:key=>{const next=clone(data);delete next.bag[key];commit(next);},
   getStorageInfoSync:()=>({keys:Object.keys(data.bag),currentSize:0,limitSize:5000})};
  const listing=()=>clone((data.bag[DATA].market_listings||[]).filter(r=>r.kind==='hospital'&&r.ownerId===userId('recommender')).at(-1)||null);
  const issue=()=>clone((data.bag[DATA].market_feedback||[]).filter(f=>f.listingId===listing()?.id).at(-1)||null);
  const role=()=>data.bag[DATA].currentUserId===userId('reviewer2')?'reviewer':roles.find(r=>userId(r.id)===data.bag[DATA].currentUserId)?.id||'visitor';
  function switchRole(value){if(!roles.some(r=>r.id===value))throw Error('未知体验角色');const next=clone(data);next.bag[DATA].currentUserId=userId(value==='reviewer'&&issue()?.appealed?'reviewer2':value);commit(next);}
  return {platform,userId,listing,issue,role,switchRole,reset,now:()=>data.clock,
   async initialize(createDemoService){if(data.initialized)return;const api=createDemoService(platform,{now:()=>data.clock});for(const r of roles){switchRole(r.id);await api.call('bootstrap');await api.call('demoVerifyIdentity',{consent:{accepted:true,termsVersion:'2026-09-29',privacyVersion:'2026-09-29'}});}switchRole('recommender');commit({...data,initialized:true});},
   form(){return {title:'示例宠物医院（体验店）',address:'上海市示例路100号（虚构地址，仅用于体验）',city:'上海',phone:'',hours:'每天 09:00–21:00',services:'猫犬诊疗、美容洗护',source:'合成示例资料，非真实门店'};},
   samplePhoto(){
    const next=clone(data),state=next.bag[DATA],id='hospital-photo-'+(++next.sequence);
    const photo={id,ticketId:id,userId:state.currentUserId,ownerId:state.currentUserId,status:'complete',fileId:PHOTO};state.uploads.push(photo);
    let queue=next.bag[QUEUE];if(queue&&(queue.version!==1||!Array.isArray(queue.items)))throw Error('附件草稿记录无法读取');
    if(!queue)queue=next.bag[QUEUE]={version:1,items:[]};queue.items.push({localId:id,ticketId:id,ownerId:state.currentUserId,scope:'demo',extension:'png',status:'complete',fileId:PHOTO,createdAt:next.clock});commit(next);return id;
   },
   feedback:()=>clone(data.feedback),
   addFeedback(step,note){note=String(note||'').trim();if(!steps.some(s=>s.id===step)||!note||note.length>1500)throw Error('请选择环节并填写1–1500字的意见');commit({...data,feedback:data.feedback.concat({step,role:role(),note,at:new Date(now()).toISOString()})});},
   exportReport(){const row=listing();return JSON.stringify({experience:'医院/店本地体验',exportedAt:new Date(now()).toISOString(),step:recommendationState(row),feedback:this.feedback(),listing:row?{id:row.id,title:row.title,status:row.status,hidden:!!row.hidden,reviewNote:row.reviewNote||'',closeReason:row.closeReason||''}:null,issue:issue()},null,2);}
  };
 }
 return {createSession,nextStep,recommendationState,flowStages,roles,steps,PHOTO};
});
