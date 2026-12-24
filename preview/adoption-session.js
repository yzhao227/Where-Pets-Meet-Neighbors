/* Preview-only fixture. Never bundled into the mini program or cloud functions. */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.AdoptionExperience = factory();
})(typeof window === 'undefined' ? globalThis : window, function() {
  'use strict';
  const KEY = 'youchong.adoption-experience.v1', DATA = 'youban.demo.v1', DAY = 86400000;
  const {roles,steps,validateScreenshots,feedbackReport}=typeof module==='object'&&module.exports?require('./adoption-reference'):globalThis.AdoptionReference;
  function nextStep(row) {
    let id='publish';
    if(row){
      if(row.status==='pending')id='review';
      else if(['closed','rejected'].includes(row.status))return {id:row.status,title:row.status==='rejected'?'修改被退回的信息':'本次信息已关闭',role:'owner',hint:row.status==='rejected'?'查看审核说明，修改资料后重新提交。':'可以保留意见，然后重新开始体验。',index:0};
      else if(row.status==='open')id=(row.applications||[]).some(a=>a.status==='pending')?'select':'apply';
      else if(row.status==='invited')id='invite';
      else if(row.status==='matched')id=!row.agreement?'agreement':!row.agreement.ownerAcceptedAt?'owner-sign':!row.agreement.applicantAcceptedAt?'adopter-sign':!row.handover?'handover':!row.ownerConfirmed?'owner-handover':'adopter-handover';
      else if(row.status==='followup'){const day=[3,7,15,30].find(d=>!(row.followups||[]).some(f=>f.day===d&&f.photos&&f.photos.length));id=day?'followup'+day:'finalize';}
      else if(row.status==='completed')id='done';
    }
    return steps.find(s=>s.id===id);
  }
  function flowOverview(row,role){
    const current=nextStep(row),finished=['done','closed'].includes(current.id),differentRole=role!==current.role;
    const label=id=>(roles.find(r=>r.id===id)||{}).label||id;
    const following=finished?null:current.id==='rejected'?steps.find(s=>s.id==='review'):steps[current.index+1]||null;
    const afterLabel=({publish:'提交送养信息后',review:'审核通过后',apply:'提交申请后',select:'发出邀请后',invite:'接受邀请后',rejected:'修改并重新提交后',finalize:'确认结案后'})[current.id]||'完成本环节后';
    const task=finished?(current.id==='done'?'查看结案记录':'查看关闭记录'):'前往'+current.title;
    return {current,following,differentRole,afterLabel,
      action:(differentRole?'切换为'+label(current.role)+'，':'')+task,
      relationship:finished?'本轮'+(current.id==='done'?'领养流程已完成':'信息已关闭')+'，没有下一环节。':differentRole?'你当前是'+label(role)+'，本环节需由'+label(current.role)+'处理。':'你当前是'+label(role)+'，可以继续处理本环节。'};
  }
  const examples={
    form:{title:'体验猫咪「年糕」寻找新家',city:'上海',district:'浦东新区',age:'1岁',health:'示例资料：日常精神食欲正常，未提供正式诊疗证明。',reason:'示例资料：家庭安排改变，希望找到长期照护的新家。',requirements:'全家同意、封窗防护，愿意长期照护并按时回访。'},
    details:{breed:'中华田园猫',sourceKind:'owner',sourceEvidence:'示例资料：从幼猫时期开始照顾，保留日常养宠记录。',behavior:'示例资料：亲人但初见慢热，需要安静的适应空间。',vaccination:'unknown',deworming:'unknown',neutering:'unknown',adultConfirmed:true,authorityConfirmed:true},
    conditions:{housing:'住所允许养猫，窗户和阳台已做好防护。',experience:'有养猫经验，目前没有其他宠物。',carePlan:'每天早晚照料，出门时由家人协助。',medicalPlan:'愿意承担日常医疗，出现异常及时就诊。'}
  };
  const extraApplicants=[
    {id:'adoption-trial-adopter-2',label:'模拟申请人2',conditions:{housing:'与家人同住，已封窗，有独立房间帮助猫咪适应。',experience:'照顾过成年猫，目前家中没有宠物。',carePlan:'居家办公，白天可照料，外出时由家人接替。',medicalPlan:'已了解附近宠物医院，预留医疗费用。'}},
    {id:'adoption-trial-adopter-3',label:'模拟申请人3',conditions:{housing:'自住公寓允许养宠，阳台有防护，可分区适应。',experience:'家中有一只性格温和的猫，愿意逐步隔离介绍。',carePlan:'早晚固定照顾，出差时由熟悉的家人上门。',medicalPlan:'定期体检，出现异常及时就医并反馈。'}}
  ];
  // Keep one lossless copy of each embedded photo across uploads, records and drafts.
  // The envelope is written atomically under the same tab-isolated storage key.
  function encodeSession(data) {
    const raw=JSON.stringify(data),images=[],indexes=new Map();
    let marker='__adoptionPhotoRef';
    while(raw.includes(marker))marker+='_';
    const payload=JSON.stringify(data,(_key,value)=>{
      if(typeof value!=='string'||!value.startsWith('data:image/'))return value;
      if(!indexes.has(value)){indexes.set(value,images.length);images.push(value);}
      return {[marker]:indexes.get(value)};
    });
    return images.length?JSON.stringify({storageFormat:'adoption-images-v1',marker,images,payload}):raw;
  }
  function decodeSession(raw) {
    const stored=JSON.parse(raw);
    if(!stored||stored.storageFormat!=='adoption-images-v1')return stored;
    if(typeof stored.marker!=='string'||!Array.isArray(stored.images)||typeof stored.payload!=='string')throw new Error('体验记录读取失败，请保留当前数据');
    return JSON.parse(stored.payload,(_key,value)=>{
      if(!value||typeof value!=='object'||!Object.prototype.hasOwnProperty.call(value,stored.marker))return value;
      const index=value[stored.marker];
      if(Object.keys(value).length!==1||!Number.isInteger(index)||index<0||index>=stored.images.length||typeof stored.images[index]!=='string')throw new Error('体验照片读取失败，请保留当前数据');
      return stored.images[index];
    });
  }
  function createSession({storage,seed,now=Date.now,onChange=()=>{}}) {
    const clone=v=>JSON.parse(JSON.stringify(v));
    let saved=storage.getItem(KEY),data=saved?decodeSession(saved):null;
    if(data&&data.version!==1)throw new Error('体验数据版本不匹配，请保留记录后重新开始');
    const userId=role=>'adoption-trial-'+role;
    function save(){
      try{storage.setItem(KEY,encodeSession(data));}
      catch(error){
        if(error.name==='QuotaExceededError'||/quota/i.test(error.message||''))throw new Error('体验存储空间不足，本次未保存；已保存内容仍保留，请勿清空浏览器数据');
        throw error;
      }
      onChange();
    }
    function reset(){
      const clock=Math.floor(now()/60000)*60000,state=seed.createSeed(clock);
      state.users=roles.map(r=>({...seed.newUser(userId(r.id),r.id==='reviewer'),nickname:'体验'+r.label,publicProfile:true}));
      state.currentUserId=userId('owner');
      for(const key of ['messages','events','posts','comments','chatMessages','conversations','market_listings','uploads'])state[key]=[];
      data={version:1,clock,bag:{[DATA]:state},feedback:[],sequence:0,initialized:false};save();
    }
    if(!data)reset();
    const platform={
      __preview:true,
      __adoptionTrial:true,
      getStorageSync:key=>data.bag[key]===undefined?'':clone(data.bag[key]),
      setStorageSync:(key,value)=>{const before=data.bag[key];data.bag[key]=clone(value);try{save();}catch(e){data.bag[key]=before;throw e;}},
      removeStorageSync:key=>{delete data.bag[key];save();},
      getStorageInfoSync:()=>({keys:Object.keys(data.bag),currentSize:0,limitSize:5000})
    };
    const applicantIds=[userId('adopter'),...extraApplicants.map(a=>a.id)];
    const role=()=>applicantIds.includes(data.bag[DATA].currentUserId)?'adopter':roles.find(r=>userId(r.id)===data.bag[DATA].currentUserId).id;
    function switchApplicant(id){
      if(!applicantIds.includes(id)||!data.bag[DATA].users.some(u=>u.id===id))throw new Error('模拟申请人尚未添加');
      data.activeApplicant=id;data.bag[DATA].currentUserId=id;save();
    }
    function switchRole(value){
      if(!roles.some(r=>r.id===value))throw new Error('未知体验角色');
      if(value==='adopter'){
        const selected=listing()&&listing().selectedId;
        switchApplicant(applicantIds.includes(selected)?selected:data.activeApplicant||userId('adopter'));
      }else{data.bag[DATA].currentUserId=userId(value);save();}
    }
    const listing=()=>clone((data.bag[DATA].market_listings||[]).filter(r=>r.kind==='adoption'&&r.ownerId===userId('owner')).slice(-1)[0]||null);
    return {
      platform,role,userId,switchRole,switchApplicant,reset,listing,examples,now:()=>data.clock,
      currentApplicantId:()=>role()==='adopter'?data.bag[DATA].currentUserId:data.activeApplicant||userId('adopter'),
      applicants:()=>[{id:userId('adopter'),label:'模拟申请人1'},...extraApplicants].filter(a=>data.bag[DATA].users.some(u=>u.id===a.id)).map(a=>({id:a.id,label:a.label})),
      async addExampleApplicants(createDemoService,consentVersion){
        const row=listing();if(!row||row.status!=='open')throw new Error('请在送养信息开放申请时添加模拟申请人');
        const previous=data.bag[DATA].currentUserId,active=data.activeApplicant;
        const service=createDemoService(platform,{now:()=>data.clock});
        try{
          for(const sample of extraApplicants){
            if((listing().applications||[]).some(a=>a.userId===sample.id))continue;
            if(!data.bag[DATA].users.some(u=>u.id===sample.id)){data.bag[DATA].users.push({...seed.newUser(sample.id,false),nickname:sample.label,publicProfile:true});save();}
            switchApplicant(sample.id);
            await service.call('bootstrap');await service.call('demoVerifyIdentity',{consent:{accepted:true,termsVersion:'2026-09-29',privacyVersion:'2026-09-29'}});
            const portraitTicket=this.samplePhoto('portrait');
            await service.call('applyMarket',{id:row.id,conditions:{...sample.conditions,adultConfirmed:true},accepted:true,consentVersion,portraitTicket});
          }
        }finally{data.activeApplicant=active;data.bag[DATA].currentUserId=previous;save();}
      },
      async initialize(createDemoService){
        if(data.initialized)return;
        const service=createDemoService(platform,{now:()=>data.clock});
        for(const r of roles){switchRole(r.id);await service.call('bootstrap');await service.call('demoVerifyIdentity',{consent:{accepted:true,termsVersion:'2026-09-29',privacyVersion:'2026-09-29'}});}
        switchRole('owner');data.initialized=true;save();
      },
      samplePhoto(kind='pet'){
        const id='trial-photo-'+(++data.sequence),state=data.bag[DATA];
        state.uploads.push({id,ticketId:id,userId:state.currentUserId,ownerId:state.currentUserId,status:'complete',fileId:kind==='portrait'?'/preview/adoption-avatar.svg':'/assets/story-cat.png'});save();return id;
      },
      advance(day){const row=listing();if(!row||!row.handoverAt||![3,7,15,30].includes(day))throw new Error('请先完成双方交接');data.clock=Math.max(data.clock,row.handoverAt+day*DAY);save();},
      feedback:()=>clone(data.feedback),
      addFeedback(step,tags,note,screenshots){
        const explanation=String(note||'').trim();
        if(!explanation)throw new Error('请填写补充说明，描述相关界面的问题或建议');
        if(explanation.length>1500)throw new Error('补充说明不能超过1500字');
        const images=validateScreenshots(screenshots);
        const previous=data.feedback;
        data.feedback=previous.concat({step,role:role(),tags:tags.slice(),note:explanation,screenshots:images,at:new Date(now()).toISOString()});
        try{save();}catch(e){data.feedback=previous;throw new Error('本机存储空间不足，意见未保存；请减少截图后重试');}
      }
    };
  }
  return {createSession,nextStep,steps,roles,validateScreenshots,feedbackReport,flowOverview};
});
