'use strict';
const adoption=require('./adoption-engine');
const adoptionStatus=require('./market-adoption-status');
const petTypes=require('./market-pet-types');
const carers=require('./carer-profile');
const owners=require('./care-owner');
const care=require('./care-safety');
const careTerms=require('./care-terms');
const payment=require('./care-payment');
const careStatus=require('./care-status');
// Canonical domain; scripts/sync-market.js copies this file to the cloud package.
// An entire matching decision lives in one document, so selecting a person and
// confirming completion never depend on a non-transactional query result.
const TABLES = ['market_listings', 'market_carers', 'market_feedback', 'market_owners'];
const READS = ['getMarketOwner', 'listMarket', 'getMarketListing', 'listMyMarket', 'getMarketCarer', 'listMarketReview','listMarketTasks'];
const WRITES = ['submitMarketOwner', 'createMarketListing', 'updateAdoptionListing', 'reviewMarketListing', 'closeMarketListing', 'applyMarket', 'withdrawMarketApplication', 'selectMarketApplicant', 'rejectMarketApplicant', 'confirmMarketCompletion', 'recordMarketService', 'submitMarketCarer', 'updateMarketCarer', 'reviewMarketCarer', 'submitMarketFeedback', 'reviewMarketFeedback','claimMarketFeedback','appealMarketFeedback',...adoption.ACTIONS,...care.ACTIONS,...payment.ACTIONS];
const ACTIONS = READS.concat(WRITES);
const VERIFIED = ['submitMarketOwner', 'createMarketListing','updateAdoptionListing', 'applyMarket', 'selectMarketApplicant', 'recordMarketService', 'submitMarketCarer', 'updateMarketCarer', 'submitMarketFeedback',...adoption.ACTIONS,...care.ACTIONS,...payment.ACTIONS];
const COMMON = ['kind','title','city','district','description'];
const FIELDS = { adoption: ['petType','age','health','reason','requirements','free','photoTickets','adoptionDetails','medicalTickets','consentVersion'], care: ['street','petIntroduction','photoTickets','petType','health','serviceVisits','serviceTasks','serviceType','serviceDate','timeSlot','duration','unitPriceCents','priceCents','consentVersion','accepted'], hospital: ['address','phone','hours','source','services','latitude','longitude','photoTickets'] };
function failure(code,message) { throw Object.assign(new Error(message),{code}); }
function key(parts) {
  const input=JSON.stringify(parts);
  return 'market_'+[2166136261,2246822519,3266489917,668265263].map(seed=>{let value=seed;for(let i=0;i<input.length;i++)value=Math.imul(value^input.charCodeAt(i),16777619);return (value>>>0).toString(16).padStart(8,'0');}).join('');
}
function createMarketEngine({now=Date.now,careEnabled=false,fail=failure}={}) {
  const need=(condition,code,message)=>{if(!condition)fail(code,message);};
  const text=(v,label,min=1,max=500)=>{need(typeof v==='string'&&v.trim().length>=min&&v.trim().length<=max,'INVALID_INPUT',label+'请填写 '+min+'–'+max+' 个字');return v.trim();};
  const ident=v=>text(v,'记录编号',1,500);
  const request=v=>{need(typeof v==='string'&&/^[a-zA-Z0-9_-]{8,64}$/.test(v),'INVALID_INPUT','请求编号无效，请重新进入页面');return v;};
  const admin=ctx=>need(ctx.isAdmin===true,'FORBIDDEN','仅运营人员可以处理');
  const get=function*(table,id){return yield ['get',table,id];};
  const put=function*(table,id,row){yield ['set',table,id,{...row,id}];};
  const all=function*(table,filters={}){return yield ['all',table,filters];};
  const requireRow=function*(id){const row=yield*get('market_listings',ident(id));need(row,'NOT_FOUND','这条信息不存在或已移除');return row;};
  const owner=(row,ctx)=>need(row.ownerId===ctx.userId,'FORBIDDEN','只有发布者可以操作');
  const participant=(row,ctx)=>row.ownerId===ctx.userId||row.selectedId===ctx.userId;
  function fields(p) {
    need(Object.keys(FIELDS).includes(p.kind),'INVALID_INPUT','请选择爱心岛分类');
    need(Object.keys(p).every(k=>COMMON.concat(FIELDS[p.kind],['requestId']).includes(k)||p[k]===undefined),'INVALID_INPUT','请勿提交不支持的字段');
    const optional=(value,label,max)=>value===undefined||value===''?'':text(value,label,0,max);
    const hospital=p.kind==='hospital';
    const r={kind:p.kind,title:text(p.title,'标题',2,60),city:hospital?optional(p.city,'城市',30):text(p.city,'城市',2,30),district:hospital?'':text(p.district,'区县',2,30),description:hospital||['adoption','care'].includes(p.kind)&&!p.description?'':text(p.description,'说明',10,1500)};
    if(p.kind!=='hospital') {
      need(p.kind==='adoption'?(!p.petType||petTypes.ids.includes(p.petType)):['cat','dog','other'].includes(p.petType),'INVALID_INPUT','请选择宠物类型');r.petType=p.petType||'';r.health=text(p.health,'健康与照护情况',2,300);
    }
    if(p.kind==='adoption') {
      need(p.consentVersion===adoption.CONSENT_VERSION,'AGREEMENT_CHANGED','请阅读并确认最新送养协议');r.consentVersion=p.consentVersion;
      r.adoptionDetails=adoption.details(p.adoptionDetails,need,text);r.medicalTickets=adoption.tickets(p.medicalTickets,need);r.workflowVersion=2;
      need(p.free===true,'INVALID_INPUT','领养必须完全免费，不得收取押金或捆绑消费');
      Object.assign(r,{free:true,age:text(p.age,'年龄',1,30),reason:text(p.reason,'送养原因',2,300),requirements:text(p.requirements,'领养要求',2,500)});

    }
    if(['adoption','hospital','care'].includes(p.kind)){
      need(p.photoTickets===undefined||Array.isArray(p.photoTickets)&&p.photoTickets.length<=3&&p.photoTickets.every(t=>typeof t==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(t)),'INVALID_INPUT','最多添加三张已审核照片');r.photoTickets=[...new Set(p.photoTickets||[])];
    }
    if(p.kind==='care') {
      need(careEnabled,'CARE_UNAVAILABLE','真实照护接单尚未开放');careTerms.validate(p,need);
      need(['feed','walk'].includes(p.serviceType),'INVALID_INPUT','请选择喂养或遛狗');Object.assign(r,care.serviceFields(p,need));
      need(/^\d{4}-\d{2}-\d{2}$/.test(p.serviceDate||'')&&new Date(p.serviceDate+'T00:00:00+08:00').getTime()+86400000>now()&&new Date(p.serviceDate+'T00:00:00Z').toISOString().slice(0,10)===p.serviceDate,'INVALID_INPUT','请选择有效的未来服务日期');
      const total=p.unitPriceCents===undefined?p.priceCents:p.unitPriceCents*p.serviceVisits;
      need(p.unitPriceCents===undefined||Number.isInteger(p.unitPriceCents)&&p.unitPriceCents>=100,'INVALID_INPUT','每次单价至少1元，最多两位小数');
      need(Number.isInteger(total)&&total>=100&&total<=1000000,'INVALID_INPUT','任务总价须在1–10000元之间');
      need(p.priceCents===undefined||p.priceCents===total,'INVALID_INPUT','单价、次数与总价不一致');
      if(p.unitPriceCents!==undefined)r.unitPriceCents=p.unitPriceCents;
      Object.assign(r,{petIntroduction:text(p.petIntroduction,'宠物简介',10,500),street:text(p.street,'街道 / 乡镇',2,40),consentVersion:p.consentVersion,serviceType:p.serviceType,serviceDate:p.serviceDate,timeSlot:text(p.timeSlot,'服务时段',2,100),duration:text(p.duration,'次数与时长',2,100),priceCents:total});
    }
    if(p.kind==='hospital') {
      Object.assign(r,{address:text(p.address,'详细地址',5,200),phone:optional(p.phone,'公开电话',30),hours:optional(p.hours,'营业时间',100),source:optional(p.source,'信息来源',300),services:optional(p.services,'服务范围',300)});
      need(!r.phone||/^[0-9+()\-\s]{7,30}$/.test(r.phone),'INVALID_INPUT','请填写有效的门店公开电话');
      if(p.latitude!==undefined||p.longitude!==undefined) {need(Number.isFinite(p.latitude)&&p.latitude>=-90&&p.latitude<=90&&Number.isFinite(p.longitude)&&p.longitude>=-180&&p.longitude<=180,'INVALID_INPUT','门店坐标不正确');r.point={latitude:p.latitude,longitude:p.longitude,coordinateSystem:'gcj02'};}
    }
    return r;
  }
  function view(row,ctx,detail=false) {
    const stage=adoptionStatus.stage(row),canViewDetail=adoptionStatus.canViewDetail(row,ctx),coverOnly=['processing','adopted'].includes(stage);
    if(!detail&&coverOnly&&!canViewDetail)return {id:row.id,kind:row.kind,status:row.status,createdAt:row.createdAt,photos:(row.photos||[]).slice(0,1),adoptionStatus:stage,canViewDetail:false,coverOnly:true};
    const own=row.ownerId===ctx.userId, privileged=own||(ctx.isAdmin&&(row.status==='pending'||ctx.marketCaseListingId===row.id)), app=(row.applications||[]).find(a=>a.userId===ctx.userId);
    const result={id:row.id,kind:row.kind,title:row.title,city:row.city,district:row.district,description:row.description,status:row.status,createdAt:row.createdAt,checkedAt:row.checkedAt||null,isOwner:own,
      photos:row.photos||[],isParticipant:participant(row,ctx),myApplication:app?{status:app.status,note:app.note,createdAt:app.createdAt}:null};
    for(const name of FIELDS[row.kind]) if(!['photoTickets','medicalTickets','latitude','longitude'].includes(name)&&row[name]!==undefined) result[name]=row[name];
    if(row.point)result.point=row.point;
    if(detail) {
      if(row.kind==='care'){
        if(own||privileged)result.careDeclarationReceipt=row.careDeclarationReceipt||null;
        if(app)result.myApplication.consentReceipt=app.consentReceipt||null;
      }
      if(row.kind!=='hospital'&&row.status==='open') result.ownerId=row.ownerId;
      if(privileged){result.reviewNote=row.reviewNote||'';result.applications=(row.applications||[]).map(a=>({userId:a.userId,note:a.note,status:a.status,createdAt:a.createdAt,conditions:a.conditions||null,...(row.kind==='care'?{carerProfile:a.carerProfile||null,consentReceipt:a.consentReceipt||null}:{})}));}
      if(participant(row,ctx)||(ctx.isAdmin&&(row.kind!=='care'||ctx.marketCaseListingId===row.id))){result.selectedId=row.selectedId||'';result.records=row.records||[];result.ownerConfirmed=!!row.ownerConfirmed;result.applicantConfirmed=!!row.applicantConfirmed;result.closeReason=row.closeReason||'';if(row.kind!=='hospital')result.ownerId=row.ownerId;}
    }
    adoption.project(row,result,ctx,detail,now());care.project(row,result,ctx,detail);if(row.kind==='care'&&(participant(row,ctx)||ctx.marketCaseListingId===row.id)){result.carePayment=payment.summary(row);}
    if(row.kind==='care')Object.assign(result,careStatus.project(row,ctx,now()));
    if(row.kind==='adoption')Object.assign(result,{adoptionStatus:stage,canViewDetail,coverOnly});
    return result;
  }
  const visible=(r,ctx)=>careStatus.canView(r,ctx,now())&&((!r.hidden&&['open','invited','matched','followup','completed'].includes(r.status))||r.ownerId===ctx.userId||r.selectedId===ctx.userId||ctx.isAdmin||(r.applications||[]).some(a=>a.userId===ctx.userId));
  function page(rows,p,decorate=r=>r){
    const limit=p.limit===undefined?20:p.limit;
    need(Number.isInteger(limit)&&limit>=1&&limit<=30,'INVALID_INPUT','每页数量需为1–30');
    let before=null;
    if(p.cursor){try{before=JSON.parse(p.cursor);}catch(_){fail('INVALID_INPUT','分页位置不正确');}need(Array.isArray(before)&&before.length===2&&Number.isFinite(before[0])&&typeof before[1]==='string','INVALID_INPUT','分页位置不正确');}
    const sorted=rows.filter(r=>!before||r.createdAt<before[0]||r.createdAt===before[0]&&r.id.localeCompare(before[1])<0).sort((a,b)=>b.createdAt-a.createdAt||b.id.localeCompare(a.id));
    const items=sorted.slice(0,limit),last=items[items.length-1];
    return {items:items.map(decorate),nextCursor:sorted.length>limit&&last?JSON.stringify([last.createdAt,last.id]):null};
  }
  function* execute(action,p={},ctx={}) {
    need(ctx.userId,'FORBIDDEN','请先进入应用');
    if(care.ACTIONS.includes(action)||payment.ACTIONS.includes(action))need(careEnabled&&ctx.demo===true,'CARE_UNAVAILABLE','真实照护接单尚未开放');
    if(action==='listMarketTasks') {
      const rows=yield*all('market_listings'),items=[];
      for(const row of rows){
        if(careStatus.expired(row,now()))continue;
        const own=row.ownerId===ctx.userId,selected=row.selectedId===ctx.userId,app=(row.applications||[]).find(a=>a.userId===ctx.userId);
        const add=(suffix,note)=>items.push({id:row.id+'-'+suffix,listingId:row.id,title:row.title,note,createdAt:row.updatedAt||row.createdAt,kind:row.kind});
        if(ctx.isAdmin&&row.ownerId!==ctx.userId&&row.status==='pending')add('review','发布待审核');
        if(own&&row.status==='rejected')add('rejected',row.reviewNote||'资料需要补充');
        if(own&&row.status==='open'&&(row.applications||[]).some(a=>a.status==='pending'))add('application','收到领养/照护申请，请查看条件并沟通');
        if(row.kind==='care'&&(own||selected)&&row.carePayment){const pay=row.carePayment;if(own&&row.status==='matched'&&pay.status!=='paid')add('payment','请先模拟预付，再开始服务');if(own&&pay.acceptance&&!row.ownerConfirmed)add('acceptance',now()>=pay.acceptance.startedAt+24*payment.HOUR?'验收提醒：请查看服务记录，48小时无未处理异常将自动验收':'照护人已确认完成，请在48小时内验收');}
        if(row.kind==='care'&&(own||selected)&&row.status==='matched')add('care', (row.activeCases||[]).length?'有照护异常待处理':!care.executionPlan(row)?'旧任务缺少服务项目和次数，请重新发布':'请按发布项目记录逐次服务与结束确认');
        if(row.kind!=='adoption'||(!own&&!selected))continue;
        if(row.status==='invited')add('invitation',now()>=row.invitationExpiresAt?'邀请已过期，可取消匹配重新开放':selected?'收到匹配邀请，请回应':'等待申请人接受邀请');
        if(row.status==='matched')add('handover',!row.agreement?'请先填写双方领养约定':!(own?row.agreement.ownerAcceptedAt:row.agreement.applicantAcceptedAt)?'请阅读并确认最新领养约定':!(own?row.ownerConfirmed:row.applicantConfirmed)?'请核对实际交接记录':'等待对方确认交接');
        if(row.status==='followup'){
          if(selected)for(const slot of adoption.schedule(row,now()))if(slot.due&&!slot.photoComplete)add('day-'+slot.day,'第'+slot.day+'天回访待反馈');
          if(own&&(row.followups||[]).length)add('updates','已收到领养后动态，可在原任务查看');
          if(own&&row.handoverAt+30*adoption.DAY<=now())add('finalize',adoption.DAYS.every(day=>adoption.photoDone(row,day,now()))?'已满30天，四次照片回访齐全，请查看并确认完成领养':'已满30天，照片回访尚未齐全，请沟通补交');
        }
        if(row.status==='completed'&&row.finalizedAt&&app)add('completed','送养人已确认完成领养');
      }
      return page(items,p);
    }
    if(action==='listMarket') {
      need(Object.keys(FIELDS).includes(p.kind),'INVALID_INPUT','请选择爱心岛分类');
      if(p.kind==='adoption')need(!p.adoptionStatus||adoptionStatus.options.some(s=>s.id===p.adoptionStatus),'INVALID_INPUT','请选择有效的领养状态');
      const query=String(p.query||'').trim().toLowerCase().slice(0,80);
      const rows=(yield*all('market_listings',p.kind==='adoption'?{kind:p.kind}:{kind:p.kind,status:'open'})).filter(r=>!r.hidden&&!careStatus.expired(r,now())&&(p.kind!=='adoption'||!!adoptionStatus.stage(r)&&(!p.adoptionStatus||adoptionStatus.stage(r)===p.adoptionStatus))&&(!p.city||(r.city||'').includes(p.city)||r.kind==='hospital'&&(r.address||'').includes(p.city))&&(!p.petType||r.petType===p.petType)&&(!p.serviceType||r.serviceType===p.serviceType)&&(!query||[r.title,r.city,r.district,r.street,r.petIntroduction,r.description,r.services,r.address].join(' ').toLowerCase().includes(query)));
      return {...page(rows,p,r=>view(r,ctx)),careEnabled};
    }
    if(action==='listMyMarket') {
      if(p.role==='feedback')return page(yield*all('market_feedback',{userId:ctx.userId}),p,r=>({id:r.id,kind:'feedback',title:r.title,status:r.status,note:r.note,resolution:r.resolution||'',appealed:!!r.appealed,createdAt:r.createdAt}));
      need(!p.kind||Object.keys(FIELDS).includes(p.kind),'INVALID_INPUT','请选择有效的业务类型');
      need(!p.careStage||p.kind==='care'&&careStatus.options.some(o=>o.id===p.careStage),'INVALID_INPUT','请选择有效的照护状态');
      const rows=yield*all('market_listings');
      for(const row of rows)if(row.kind==='care'&&ctx.demo===true&&participant(row,ctx)&&payment.advance(row,now()))yield*put('market_listings',row.id,row);
      return page(rows.filter(r=>(p.role==='applied'?(r.applications||[]).some(a=>a.userId===ctx.userId):r.ownerId===ctx.userId)&&(!p.kind||r.kind===p.kind)&&(!p.careStage||careStatus.project(r,ctx,now()).careStage===p.careStage)),p,r=>view(r,ctx));
    }
    if(action==='getMarketListing') {const row=yield*requireRow(p.id);need(visible(row,ctx)&&adoptionStatus.canViewDetail(row,ctx),'NOT_FOUND','这条信息未公开或当前仅相关人员可查看');if(row.kind==='care'&&ctx.demo===true&&payment.advance(row,now()))yield*put('market_listings',row.id,row);return {item:view(row,ctx,true),careEnabled};}
    if(action==='getMarketOwner') {
      if(!careEnabled||ctx.demo!==true)return {owner:null,careEnabled:false};
      const row=yield*get('market_owners',ctx.userId);return {owner:owners.ready(row,ctx)?owners.project(row):null,careEnabled};
    }
    if(action==='submitMarketOwner') {
      need(careEnabled&&ctx.demo===true,'CARE_UNAVAILABLE','真实主人认证材料收集尚未开放');
      const input=owners.validate(p,need),req=request(p.requestId),stored=yield*get('market_owners',ctx.userId),old=stored&&stored.lifecycleId===ctx.lifecycleId?stored:null;
      const fingerprint=JSON.stringify(input);
      if(old&&old.requestId===req){need(old.fingerprint===fingerprint,'IDEMPOTENCY_CONFLICT','本次登记内容已变化，请刷新查看已存资料');return {owner:owners.project(old)};}
      need(p.revision===(old?old.revision:0),'CONFLICT','主人资料已更新，请刷新后重试');
      const row={...input,id:ctx.userId,userId:ctx.userId,lifecycleId:ctx.lifecycleId,status:'registered',identityStatus:'unverified',phoneStatus:'unverified',revision:p.revision+1,requestId:req,fingerprint,consentReceipt:{version:owners.VERSION,userId:ctx.userId,acceptedAt:now()},updatedAt:now()};
      yield*put('market_owners',ctx.userId,row);return {owner:owners.project(row)};
    }
    if(action==='getMarketCarer') {const row=yield*get('market_carers',ctx.userId);return {carer:carers.project(row,true),careEnabled};}
    if(action==='listMarketReview') {admin(ctx);need(['listings','carers','feedback'].includes(p.type),'INVALID_INPUT','请选择审核类型');const table={listings:'market_listings',carers:'market_carers',feedback:'market_feedback'}[p.type];return page((yield*all(table,{status:'pending'})).filter(r=>!careStatus.expired(r,now())),p,r=>p.type==='listings'?view(r,ctx,true):p.type==='carers'?{...carers.project(r,true),isOwner:r.userId===ctx.userId}:r.careIncident?{...r,note:'照护异常 · 请认领后查看详情',detail:undefined}:r);}
    if(action==='updateAdoptionListing'){
      const row=yield*requireRow(p.id);owner(row,ctx);need(row.kind==='adoption'&&['pending','rejected','open','closed'].includes(row.status)&&!row.ownerConfirmed&&!row.applicantConfirmed&&!row.handoverAt,'CONFLICT','仅交接前未匹配的信息可补充资料');
      const {id,...payload}=p,input=fields(payload),req=request(p.requestId);if(p.petType===undefined)input.petType=row.petType||'';if(p.description===undefined)input.description=row.description||'';need(input.kind==='adoption','INVALID_INPUT','仅可修改领养资料');
      if(row.updateRequestId===req){need(row.updateFingerprint===JSON.stringify(input),'IDEMPOTENCY_CONFLICT','本次修改内容已变化');return {item:view(row,ctx,true)};}
      // Retain previously attached cover photos unless new tickets are supplied.
      const photos=yield*adoption.photos(input.photoTickets,ctx,row.id,{need,get,put});
      const medicalPhotos=yield*adoption.proofs(input,row,ctx,row.id,{need,get,put});
      const updated={...row,...input,declarationReceipt:adoption.receipt(p.consentVersion,'sender',ctx.userId,row.id,now(),need),medicalPhotos,photos:photos.length?photos:row.photos||[],status:'pending',checkedAt:null,reviewNote:'',updateRequestId:req,updateFingerprint:JSON.stringify(input),updatedAt:now(),applications:(row.applications||[]).map(a=>({...a,status:'withdrawn'}))};
      need(updated.photos.length>0,'INVALID_INPUT','请至少添加一张真实宠物照片');yield*put('market_listings',row.id,updated);return {item:view(updated,ctx,true)};
    }
    if(action==='createMarketListing') {
      const input=fields(p), req=request(p.requestId),id=key([ctx.userId,ctx.lifecycleId,req]);const existing=yield*get('market_listings',id);
      if(existing){need(existing.ownerId===ctx.userId&&existing.lifecycleId===ctx.lifecycleId&&existing.requestId===req&&existing.fingerprint===JSON.stringify(input),'IDEMPOTENCY_CONFLICT','本次提交内容已变更，请先查看我的爱心岛');return {item:view(existing,ctx,true)};}
      if(input.kind==='care'){need(ctx.demo===true,'CARE_UNAVAILABLE','真实照护接单尚未开放');const registered=yield*get('market_owners',ctx.userId);need(owners.ready(registered,ctx),'OWNER_REGISTRATION_REQUIRED','请先登记主人手机号和身份证正反面照片');}
      const photos=yield*adoption.photos(input.photoTickets,ctx,id,{need,get,put});
      const medicalPhotos=input.kind==='adoption'?yield*adoption.proofs(input,{},ctx,id,{need,get,put}):{};
      if(['adoption','hospital','care'].includes(input.kind))need(photos.length>0,'INVALID_INPUT',input.kind==='hospital'?'请至少添加一张医院/店的实拍照片':'请至少添加一张真实宠物照片');
      const row={...input,id,photos,medicalPhotos,ownerId:ctx.userId,lifecycleId:ctx.lifecycleId,requestId:req,fingerprint:JSON.stringify(input),status:'pending',createdAt:now(),applications:[],records:[],declarationVersion:input.kind==='adoption'?adoption.TERMS_VERSION:null,...(input.kind==='adoption'?{declarationReceipt:adoption.receipt(p.consentVersion,'sender',ctx.userId,id,now(),need)}:{})};if(input.kind==='care')row.careDeclarationReceipt={...careTerms.receipt(p,'publisher',ctx.userId,id,now(),need),serviceVersion:1};yield*put('market_listings',id,row);return {item:view(row,ctx,true)};
    }
    if(action==='submitMarketCarer') {
      need(careEnabled&&ctx.demo===true,'CARE_UNAVAILABLE','真实照护接单尚未开放');const input=carers.validate(p,need,text),old=yield*get('market_carers',ctx.userId);
      if(old&&old.status!=='rejected'&&old.lifecycleId===ctx.lifecycleId&&Object.keys(input).every(k=>JSON.stringify(old[k])===JSON.stringify(input[k])))return {carer:carers.project(old,true)};
      need(!old||old.status==='rejected'||old.profileVersion!==3,'CONFLICT','申请已经提交，请先查看审核结果');
      const row={...input,consentReceipt:careTerms.receipt(p,'carer',ctx.userId,'',now(),need),id:ctx.userId,userId:ctx.userId,lifecycleId:ctx.lifecycleId,status:'pending',createdAt:now()};yield*put('market_carers',row.id,row);return {carer:carers.project(row,true)};
    }
    if(action==='updateMarketCarer') {
      need(careEnabled&&ctx.demo===true,'CARE_UNAVAILABLE','真实照护接单尚未开放');
      const old=yield*get('market_carers',ctx.userId);need(old&&old.lifecycleId===ctx.lifecycleId,'NOT_FOUND','请先提交照护人资料');
      const input=carers.validate(p,need,text),req=request(p.requestId);
      need(Number.isInteger(p.revision)&&p.revision>=0,'INVALID_INPUT','资料版本无效，请刷新后重试');
      const same=Object.keys(input).every(k=>JSON.stringify(old[k])===JSON.stringify(input[k]));
      if(old.lastUpdate&&old.lastUpdate.requestId===req){need(old.lastUpdate.baseRevision===p.revision&&same,'IDEMPOTENCY_CONFLICT','本次修改内容已变化，请刷新后重新修改');return {carer:carers.project(old,true)};}
      need(p.revision===(old.revision||0),'CARER_CHANGED','照护资料已更新，请刷新后重新修改');
      const recheck=old.status!=='approved'||old.profileVersion!==3||['realName','phone','identityPhotos','petPhoto','services','pets','experienceYears'].some(k=>JSON.stringify(old[k])!==JSON.stringify(input[k]));
      const row={...old,...input,revision:(old.revision||0)+1,updatedAt:now(),status:recheck?'pending':'approved',lastUpdate:{requestId:req,baseRevision:p.revision},consentReceipt:careTerms.receipt(p,'carer',ctx.userId,'',now(),need)};
      if(recheck)Object.assign(row,{reviewNote:'',reviewChecks:null,reviewerId:'',reviewedAt:null});
      yield*put('market_carers',row.id,row);return {carer:carers.project(row,true)};
    }
    if(action==='reviewMarketCarer') {
      admin(ctx);need(careEnabled&&ctx.demo===true,'CARE_UNAVAILABLE','真实照护接单尚未开放');const row=yield*get('market_carers',ident(p.id));need(row,'NOT_FOUND','申请不存在');need(row.userId!==ctx.userId,'FORBIDDEN','不能审核自己的照护申请');const status=p.decision;
      need(!(row.revision>0)||p.revision===row.revision,'CARER_CHANGED','照护资料已修改，请重新查看后审核');
      need(['approved','rejected'].includes(status),'INVALID_INPUT','请选择审核结果');need(row.status==='pending'||row.status===status,'CONFLICT','申请已经处理');need(status!=='approved'||row.profileVersion===3&&carers.photoValid(row.petPhoto)&&p.confirmed===true&&['identity','phone','services','petPhoto'].every(k=>p.checks&&p.checks[k]===true),'INVALID_INPUT','请逐项核查身份资料、联系方式、服务范围及本人和宠物合照');
      row.status=status;row.reviewNote=status==='rejected'?text(p.note,'退回原因',2,500):'';row.reviewChecks=status==='approved'?{identity:true,phone:true,services:true,petPhoto:true}:null;row.reviewerId=ctx.userId;row.reviewedAt=now();yield*put('market_carers',row.id,row);return {carer:carers.project(row,true)};
    }
    if(action==='submitMarketFeedback') {const row=yield*requireRow(p.id);need(visible(row,ctx),'NOT_FOUND','信息不可见');const note=text(p.note,'纠错或举报说明',5,1000),id=key([ctx.userId,ctx.lifecycleId,request(p.requestId)]),old=yield*get('market_feedback',id);if(old){need(old.userId===ctx.userId&&old.lifecycleId===ctx.lifecycleId&&old.requestId===p.requestId&&old.listingId===row.id&&old.note===note,'IDEMPOTENCY_CONFLICT','反馈内容发生变化');return {feedback:old};}const feedback={id,userId:ctx.userId,lifecycleId:ctx.lifecycleId,requestId:p.requestId,listingId:row.id,title:row.title,note,status:'pending',createdAt:now()};yield*put('market_feedback',id,feedback);return {feedback};}
    if(action==='claimMarketFeedback'){
      admin(ctx);const f=yield*get('market_feedback',ident(p.id));need(f,'NOT_FOUND','反馈不存在');const row=yield*requireRow(f.listingId);
      need(f.userId!==ctx.userId&&!participant(row,ctx)&&f.previousReviewerId!==ctx.userId,'FORBIDDEN','本次事项需要其他无关联人员处理');need(f.status==='pending','CONFLICT','反馈已处理');need(!f.assignedTo||f.assignedTo===ctx.userId,'CONFLICT','其他审核人员正在处理');
      f.assignedTo=ctx.userId;f.claimedAt=f.claimedAt||now();if(p.pause===true){need(row.kind==='adoption','INVALID_INPUT','仅领养流程有结案暂停');f.pauseReason=text(p.note,'暂停结案依据',5,500);row.activeCases=[...new Set((row.activeCases||[]).concat(f.id))];row.disputeOpen=true;yield*put('market_listings',row.id,row);}yield*put('market_feedback',f.id,f);return {feedback:f,item:view(row,{...ctx,marketCaseListingId:row.id},true)};
    }
    if(action==='appealMarketFeedback'){
      const f=yield*get('market_feedback',ident(p.id));need(f&&f.userId===ctx.userId,'FORBIDDEN','仅反馈提交人可以申诉');const note=text(p.note,'申诉说明',5,1000);
      if(f.status==='pending'&&f.appealNote===note)return {feedback:f};need(f.status==='resolved'&&!f.appealed,'CONFLICT','本条反馈已申诉或仍在处理中');
      f.previousReviewerId=f.reviewerId;f.previousResolution=f.resolution;f.assignedTo='';f.status='pending';f.appealed=true;f.appealNote=note;f.resolution='';if(f.careIncident){const target=yield*requireRow(f.listingId);target.activeCases=[...new Set((target.activeCases||[]).concat(f.id))];target.disputeOpen=true;target.ownerConfirmed=false;target.applicantConfirmed=false;target.careRevision=(target.careRevision||0)+1;target.careIncidents=(target.careIncidents||[]).map(i=>i.id===f.id?{...i,status:'pending',resolution:''}:i);yield*put('market_listings',target.id,target);}yield*put('market_feedback',f.id,f);return {feedback:f};
    }
    if(action==='reviewMarketFeedback') {admin(ctx);const f=yield*get('market_feedback',ident(p.id));need(f,'NOT_FOUND','反馈不存在');const target=yield*requireRow(f.listingId);need(f.userId!==ctx.userId&&!participant(target,ctx)&&f.previousReviewerId!==ctx.userId,'FORBIDDEN','相关当事人或原处理人不能处理本次反馈');need(!f.assignedTo||f.assignedTo===ctx.userId,'FORBIDDEN','仅已认领的审核人员可以处理');if(f.status==='resolved')return {feedback:f};const note=text(p.note,'处理结果',2,500);if(f.careIncident)need(f.assignedTo===ctx.userId,'FORBIDDEN','请先认领本次异常再处理');if(p.hide===true){if(f.careIncident){need((target.careVisits||[]).every(v=>v.finishedAt),'CONFLICT','请先由照护人记录离开，再结束异常服务');need((target.activeCases||[]).every(id=>id===f.id),'CARE_INCIDENT_OPEN','请先处理其他未结异常，再关闭任务');}target.hidden=true;target.closeReason=note;if(!target.handoverAt&&!target.ownerConfirmed&&!target.applicantConfirmed&&(!(target.careVisits||[]).length||f.careIncident))target.status='closed';yield*put('market_listings',target.id,target);}if(f.careIncident){need(f.assignedTo===ctx.userId,'FORBIDDEN','请先认领本次异常再处理');target.careIncidents=(target.careIncidents||[]).map(i=>i.id===f.id?{...i,status:'resolved',resolution:note,resolvedAt:now()}:i);target.careRevision=(target.careRevision||0)+1;}if((target.activeCases||[]).includes(f.id)){target.activeCases=target.activeCases.filter(id=>id!==f.id);target.disputeOpen=target.activeCases.length>0;yield*put('market_listings',target.id,target);}const updated={...f,status:'resolved',resolution:note,resolvedAt:now(),reviewerId:ctx.userId};yield*put('market_feedback',f.id,updated);return {feedback:updated};}
    const row=yield*requireRow(p.id);
    if(payment.ACTIONS.includes(action)){need(careEnabled&&ctx.demo===true,'CARE_UNAVAILABLE','真实支付与结算尚未接通');payment.execute(action,p,row,ctx,{need,text,now,request});row.updatedAt=now();yield*put('market_listings',row.id,row);return {item:view(row,ctx,true)};}
    if(care.ACTIONS.includes(action)||row.kind==='care'&&['recordMarketService','confirmMarketCompletion'].includes(action)){
      need(careEnabled&&ctx.demo===true,'CARE_UNAVAILABLE','真实照护接单尚未开放');
      const extra=yield*care.execute(action,p,row,ctx,{need,text,now,request,get,put,key});payment.reconcile(row,now());row.updatedAt=now();yield*put('market_listings',row.id,row);return {item:view(row,ctx,true),...extra};
    }
    if(adoption.ACTIONS.includes(action)||(action==='confirmMarketCompletion'&&row.kind==='adoption')) {
      yield*adoption.execute(action,p,row,ctx,{need,text,now,get,put,request});row.updatedAt=now();yield*put('market_listings',row.id,row);return {item:view(row,ctx,true)};
    }
    if(action==='reviewMarketListing') {
      admin(ctx);need(row.ownerId!==ctx.userId,'FORBIDDEN','不能审核自己发布的信息，请由其他审核人员处理');need(['approved','rejected'].includes(p.decision),'INVALID_INPUT','请选择审核结果');const status=p.decision==='approved'?'open':'rejected';
      if(row.kind==='adoption'&&status==='open'){need(row.workflowVersion===2,'ADOPTION_UPDATE_REQUIRED','请发布者补齐来源与健康资料后重新提交');need(p.checks&&['source','pet','health','free','privacy'].every(k=>p.checks[k]===true),'INVALID_INPUT','请逐项核查来源、宠物、健康披露、免费及隐私');}
      if(row.status===status)return {item:view(row,ctx,true)};
      need(row.status==='pending','CONFLICT','这条信息已处理');need(status!=='open'||p.confirmed===true,'INVALID_INPUT','请先核实发布资料');if(row.kind==='care'){need(careEnabled,'CARE_UNAVAILABLE','真实照护接单尚未开放');need(status!=='open'||!careStatus.expired(row,now()),'CONFLICT','服务日期已过期，不能重新开放申请');}
      row.status=status;row.reviewNote=status==='rejected'?text(p.note,'退回原因',2,500):'';if(status==='open'){row.checkedAt=now();row.hidden=false;}row.reviews=(row.reviews||[]).concat({reviewerId:ctx.userId,at:now(),decision:p.decision,note:row.reviewNote,checks:row.kind==='adoption'&&status==='open'?{source:true,pet:true,health:true,free:true,privacy:true}:null});
    } else if(action==='closeMarketListing') {
      need(row.kind!=='care'||!row.carePayment,'CARE_CANCELLATION_REQUIRED','请通过付款卡片的取消服务入口处理退款');
      if(row.kind==='care'){need(!(row.activeCases||[]).length,'CARE_INCIDENT_OPEN','有未处理异常，请先处理');need(!(row.careVisits||[]).length,'CONFLICT','服务已开始，请通过异常反馈协商处理，不能直接关闭');}
      if(row.kind==='adoption')need(!row.ownerConfirmed&&!row.applicantConfirmed&&!row.handover&&!row.handoverAt&&!row.disputeOpen,'HANDOVER_REVIEW_REQUIRED','已经交接或有待核实问题，请通过需要帮助处理');
      need(participant(row,ctx)||ctx.isAdmin,'FORBIDDEN','仅发布者或已选中的申请人可取消');if(row.status==='closed')return {item:view(row,ctx,true)};need(row.status!=='completed','CONFLICT','已完成的记录不能取消');row.closeReason=text(p.note,'关闭原因',2,500);row.status='closed';
    } else if(action==='applyMarket') {
      if(row.kind==='care')careTerms.validate(p,need);
      need(!row.hidden,'CONFLICT','这条信息已暂停申请');
      if(row.kind==='adoption'){need(row.workflowVersion===2,'ADOPTION_UPDATE_REQUIRED','请等待发布者补齐资料并重新审核');adoption.conditions(p.conditions,need,text);adoption.receipt(p.consentVersion,'applicant',ctx.userId,row.id,now(),need);}
      need(row.kind!=='hospital'&&row.ownerId!==ctx.userId,'FORBIDDEN','不能申请这条信息');need(p.accepted===true,'INVALID_INPUT','请确认申请约定');const note=row.kind==='adoption'?text(p.note===undefined?'':p.note,'申请说明',0,1000):text(p.note,'申请说明',8,1000);
      need(!(yield*get('blocks',row.ownerId+'__'+ctx.userId))&&!(yield*get('blocks',ctx.userId+'__'+row.ownerId)),'FORBIDDEN','当前无法与这位用户互动');
      const existing=row.applications.find(a=>a.userId===ctx.userId);if(existing&&existing.status==='pending'){need(existing.note===note&&(row.kind!=='adoption'||JSON.stringify(existing.conditions)===JSON.stringify(adoption.conditions(p.conditions,need,text))&&existing.portraitTicket===p.portraitTicket),'IDEMPOTENCY_CONFLICT','已提交申请，请先查看进度');return {item:view(row,ctx,true)};}
      need(row.status==='open','CONFLICT','当前已不接受申请');let carerProfile=null;if(row.kind==='care'){need(careEnabled,'CARE_UNAVAILABLE','真实照护接单尚未开放');need(new Date(row.serviceDate+'T23:59:59+08:00').getTime()>now(),'CONFLICT','任务日期已过期');const carer=yield*get('market_carers',ctx.userId);need(carers.supports(carer,row)&&carer.lifecycleId===ctx.lifecycleId,'CARER_REQUIRED','请先补齐照护资料并通过对应服务审核');carerProfile=carers.project(carer);}
      need(!existing||existing.status==='withdrawn'||(row.kind==='adoption'&&existing.status==='not_selected'),'CONFLICT','申请已经处理');need(existing||row.applications.length<50,'CONFLICT','申请人数已满');
      let portraitPhoto='';if(row.kind==='adoption'){
        need(typeof p.portraitTicket==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(p.portraitTicket),'INVALID_INPUT','请上传一张本人近期半身照片');
        if(existing&&existing.portraitTicket===p.portraitTicket&&existing.portraitPhoto)portraitPhoto=existing.portraitPhoto;
        else portraitPhoto=(yield*adoption.photos([p.portraitTicket],ctx,row.id,{need,get,put}))[0];
      }
      row.applications=row.applications.filter(a=>a.userId!==ctx.userId).concat({userId:ctx.userId,lifecycleId:ctx.lifecycleId,note,status:'pending',createdAt:now(),...(row.kind==='adoption'?{conditions:adoption.conditions(p.conditions,need,text),termsVersion:adoption.TERMS_VERSION,consentReceipt:adoption.receipt(p.consentVersion,'applicant',ctx.userId,row.id,now(),need),portraitTicket:p.portraitTicket,portraitPhoto}: {carerProfile,consentReceipt:{...careTerms.receipt(p,'applicant',ctx.userId,row.id,now(),need),...(row.serviceVisits?{serviceVersion:1}:{})}})});
    } else if(action==='withdrawMarketApplication') {
      const app=row.applications.find(a=>a.userId===ctx.userId);need(app,'NOT_FOUND','没有找到申请');need(['pending','withdrawn'].includes(app.status),'CONFLICT','已选中的申请请通过取消处理');app.status='withdrawn';
    } else if(action==='selectMarketApplicant'||action==='rejectMarketApplicant') {
      need(!row.hidden,'CONFLICT','这条信息已暂停匹配');
      owner(row,ctx);const app=row.applications.find(a=>a.userId===p.applicantId);need(app,'NOT_FOUND','申请不存在');
      if(action==='selectMarketApplicant'&&row.selectedId===app.userId)return {item:view(row,ctx,true)};
      if(row.kind==='adoption'&&action==='rejectMarketApplicant'&&app.status==='rejected')return {item:view(row,ctx,true)};
      need(row.status==='open'&&app.status==='pending','CONFLICT','申请状态已变化，请刷新');
      if(action==='rejectMarketApplicant')app.status='rejected';else {
        need(!(yield*get('blocks',row.ownerId+'__'+app.userId))&&!(yield*get('blocks',app.userId+'__'+row.ownerId)),'FORBIDDEN','当前无法与这位申请人互动');
        if(row.kind==='adoption')need(app.portraitPhoto,'INVALID_INPUT','请申请人先撤回旧申请，补充本人半身照片后重新申请');
        if(row.kind==='care'){need(careEnabled,'CARE_UNAVAILABLE','真实照护接单尚未开放');need(new Date(row.serviceDate+'T23:59:59+08:00').getTime()>now(),'CONFLICT','任务日期已过期');const carer=yield*get('market_carers',app.userId);need(carers.supports(carer,row)&&carer.lifecycleId===app.lifecycleId,'CARER_REQUIRED','对方照护资料或服务范围已变化');}
        row.selectedId=app.userId;row.status=row.kind==='adoption'?'invited':'matched';if(row.kind==='care')row.carePayment=payment.create(row);if(row.kind==='adoption'){row.invitationExpiresAt=now()+2*adoption.DAY;app.status='invited';}else row.applications.forEach(a=>{if(a.status==='pending')a.status=a===app?'selected':'not_selected';});
      }
    } else if(action==='recordMarketService') {
      need(careEnabled,'CARE_UNAVAILABLE','真实照护接单尚未开放');need(row.kind==='care'&&row.selectedId===ctx.userId,'FORBIDDEN','仅已选中的照护人可记录');const note=text(p.note,'服务记录',5,1000),req=request(p.requestId),existing=row.records.find(r=>r.requestId===req);
      if(existing){need(existing.note===note,'IDEMPOTENCY_CONFLICT','同一记录内容发生变化');return {item:view(row,ctx,true)};}
      need(row.status==='matched'&&row.records.length<30&&!row.applicantConfirmed,'CONFLICT','当前不能添加服务记录');row.records.push({requestId:req,note,createdAt:now()});
    } else if(action==='confirmMarketCompletion') {
      need(participant(row,ctx),'FORBIDDEN','仅本次交接双方可以确认');if(row.status==='completed')return {item:view(row,ctx,true)};need(row.status==='matched','CONFLICT','请先确定交接对象');need(row.kind!=='care'||row.records.length>0,'CONFLICT','照护人需要先提交服务记录');row[row.ownerId===ctx.userId?'ownerConfirmed':'applicantConfirmed']=true;if(row.ownerConfirmed&&row.applicantConfirmed)row.status='completed';
    } else fail('UNKNOWN_ACTION','暂不支持此操作');
    row.updatedAt=now();yield*put('market_listings',row.id,row);return {item:view(row,ctx,true)};
  }
  // Candidate scans only locate records; the driver re-reads each under a transaction.
  function* cleanupUser(userId) {for(const r of yield*all('market_listings'))if(r.ownerId===userId||(r.applications||[]).some(a=>a.userId===userId))yield ['cleanupMarket',r.id,userId];yield ['remove','market_carers',userId];yield ['remove','market_owners',userId];for(const r of yield*all('market_feedback',{userId}))yield ['remove','market_feedback',r.id];}
  return {execute,cleanupUser};
}
function cleanUserRecord(row,userId){if(!row)return null;if(row.ownerId===userId)return null;const selected=row.selectedId===userId;return {...row,applications:(row.applications||[]).filter(a=>a.userId!==userId),agreementHistory:(row.agreementHistory||[]).filter(a=>a.applicantId!==userId),...(selected?{selectedId:'',carePlan:null,carePlanHistory:[],careVisits:[],careIncidents:[],careRevision:0,agreement:null,agreementHistory:[],handover:null,followups:[],followupSchedule:[],activeCases:[],disputeOpen:false,records:[],ownerConfirmed:false,applicantConfirmed:false,status:row.status==='completed'?'completed':'closed',closeReason:'对方已清除账号'}:{})};}
module.exports={createMarketEngine,TABLES,ACTIONS,WRITES,VERIFIED,cleanUserRecord,adoptionMedia:row=>adoption.media(row).concat((row.careVisits||[]).flatMap(v=>v.result&&v.result.photos||[]))};
