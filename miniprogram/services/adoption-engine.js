'use strict';
const DAY=86400000;
const DAYS=[3,7,15,30];
const ACTIONS=['respondAdoptionInvitation','prepareAdoptionAgreement','confirmAdoptionAgreement','prepareAdoptionHandover','recordAdoptionFollowup','finalizeAdoption','cancelAdoptionMatch'];
const TERMS_VERSION='adoption-2026-12-16-v2';
const CONSENT_VERSION='adoption-docs-2026-12-16-v1';
function receipt(version,stage,userId,listingId,at,need){need(version===CONSENT_VERSION,'AGREEMENT_CHANGED','协议版本已更新，请重新阅读并确认');return {version,documents:['rules','privacy',stage],userId,listingId,acceptedAt:at,method:'online_confirmation'};}
const TERMS='双方确认本次领养完全无偿，不收押金、保证金或强制捆绑消费。送养方有权送养，并如实披露来源、已知健康及行为情况；领养方按约照护，不遗弃、转卖或以繁育牟利。交接时共同核对宠物、健康差异、诊疗记录及用品，重大差异先协商，不提前确认交接。交接前日常照护由送养人负责，交接后由领养人负责；因隐瞒既有疾病等产生的费用与责任按事实、约定及法律协商处理，不以领养免费免除故意隐瞒责任。紧急情况先安排必要救助并保留记录，及时通知对方。交接后第3、7、15、30天分别在原任务提交近期照片与近况，相关动态仅向双方及必要处理人员开放。满30天且四次照片回访齐全后，由原送养人主动确认平台流程完成，持续照护义务不因此终止。无法继续饲养或出现争议时先保障宠物安全并协商安置；不得单方抢回或遗弃。平台可协助核查与协调，不保证健康或代替司法裁判。本记录为普通在线确认，正式对外服务须使用经审阅的协议及身份核验方案。';
const imageRef=value=>typeof value==='string'&&value.trim().length>0;
function photoDone(row,day,at=Infinity){return Number.isFinite(row.handoverAt)&&row.handoverAt>0&&DAYS.includes(day)&&(row.followups||[]).some(r=>r.day===day&&r.userId===row.selectedId&&Number.isFinite(r.createdAt)&&r.createdAt>=row.handoverAt+day*DAY&&r.createdAt<=at&&Array.isArray(r.photos)&&r.photos.some(imageRef));}
// Dates derive from the actual handover, never from a legacy cached schedule.
function schedule(row,at){return Number.isFinite(row.handoverAt)&&row.handoverAt>0?DAYS.map(day=>{const old=(row.followupSchedule||[]).find(s=>s.day===day)||{},dueAt=row.handoverAt+day*DAY;return {day,dueAt,submittedAt:old.submittedAt||null,photoComplete:photoDone(row,day,at),due:dueAt<=at};}):[];}
const HEALTH=['vaccination','deworming','neutering'];
function tickets(value={},need){
 need(value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).every(k=>HEALTH.includes(k)),'INVALID_INPUT','证明照片分类无效');
 const out={};for(const k of HEALTH){const ids=value[k]||[];need(Array.isArray(ids)&&ids.length<=3&&ids.every(id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(id)),'INVALID_INPUT','每项最多上传3张证明照片');out[k]=ids;}
 return out;
}
function* photos(ids=[],ctx,id,{need,get,put}){
 const files=[];for(const ticket of ids){const u=yield*get('uploads',ticket);need(u&&(u.ownerId||u.userId)===ctx.userId&&u.status==='complete'&&!u.marketId&&!u.postId&&u.purpose!=='pet'&&u.mediaType!=='video','UPLOAD_UNAVAILABLE','请使用本人已审核且未绑定的照片');files.push(u.fileId);yield*put('uploads',ticket,{...u,marketId:id});}return files;
}
function* proofs(input,row,ctx,id,h){
 const out={};for(const k of HEALTH){const ids=input.medicalTickets[k];const has=input.adoptionDetails[k]==='document_available';h.need(has||!ids.length,'INVALID_INPUT','上传证明时请选择有就医记录或证明');out[k]=has?(ids.length?yield*photos(ids,ctx,id,h):(row.medicalPhotos||{})[k]||[]):[];h.need(!has||out[k].length,'INVALID_INPUT',({vaccination:'疫苗',deworming:'驱虫',neutering:'绝育'}[k])+'：请上传就医记录或证明照片');}return out;
}
function details(value,need,text){
 need(value&&typeof value==='object'&&!Array.isArray(value),'INVALID_INPUT','请补充来源、健康和送养声明');
 need(['owner','authorized','rescue'].includes(value.sourceKind),'INVALID_INPUT','请选择宠物来源');
 need(value.adultConfirmed===true&&value.authorityConfirmed===true,'INVALID_INPUT','请确认已成年并有权送养；来源有争议时先寻主核实');
 const result={sourceKind:value.sourceKind,sourceEvidence:text(value.sourceEvidence,'来源依据',8,600),behavior:text(value.behavior,'性格与已知行为',5,500),adultConfirmed:true,authorityConfirmed:true};
 if(value.breed!==undefined)result.breed=text(value.breed,'宠物品种',0,40);
 for(const field of ['vaccination','deworming','neutering']){need(['unknown','self_reported','document_available'].includes(value[field]),'INVALID_INPUT','请分别说明疫苗、驱虫和绝育的依据');result[field]=value[field];}
 return result;
}
function conditions(value,need,text){
 need(value&&value.adultConfirmed===true,'INVALID_INPUT','请确认已成年并填写领养条件');
 const r={adultConfirmed:true};for(const field of ['household','housing','experience','carePlan','medicalPlan']){if(field==='household'&&value[field]===undefined)continue;r[field]=text(value[field],{household:'同住人意见',housing:'住房养宠条件',experience:'养宠经验与现有宠物',carePlan:'日常照护安排',medicalPlan:'就医准备'}[field],3,400);}return r;
}
function project(row,result,ctx,detail,now){
 if(row.kind!=='adoption')return;
 result.workflowVersion=row.workflowVersion||1;result.needsAdoptionUpdate=row.workflowVersion!==2;
 if(row.adoptionDetails){result.adoptionDetails={...row.adoptionDetails};delete result.adoptionDetails.sourceEvidence;delete result.adoptionDetails.adultConfirmed;delete result.adoptionDetails.authorityConfirmed;}
 result.identityLabel=ctx.demo?'本机模拟 · 未实名认证':'身份核验尚未接通';
 if(!detail)return;
 const mine=(row.applications||[]).find(a=>a.userId===ctx.userId);
 if(mine&&result.myApplication)Object.assign(result.myApplication,{portraitPhoto:mine.portraitPhoto||'',consentReceipt:mine.consentReceipt||null,conditions:{...mine.conditions}});
 for(const a of result.applications||[]){const old=(row.applications||[]).find(old=>old.userId===a.userId)||{};Object.assign(a,{portraitPhoto:old.portraitPhoto||'',consentReceipt:old.consentReceipt||null});}
 if(row.ownerId===ctx.userId||result.applications)result.declarationReceipt=row.declarationReceipt||null;
 const party=row.ownerId===ctx.userId||row.selectedId===ctx.userId||(ctx.isAdmin&&ctx.marketCaseListingId===row.id);
 const history=(row.agreementHistory||[]).filter(a=>row.ownerId===ctx.userId||a.applicantId===ctx.userId||(ctx.isAdmin&&ctx.marketCaseListingId===row.id));
 if(history.length)result.agreementHistory=history;
 if(row.ownerId===ctx.userId||(ctx.isAdmin&&(row.status==='pending'||ctx.marketCaseListingId===row.id))){result.adoptionDetails=row.adoptionDetails;result.reviews=row.reviews||[];}
 if(party||(ctx.isAdmin&&row.status==='pending'))result.medicalPhotos=row.medicalPhotos||{};
 if(party){
  result.invitationExpiresAt=row.invitationExpiresAt||null;
  result.agreement=row.agreement||null;result.handover=row.handover||null;
  result.followups=(row.followups||[]).map(({requestId,day,note,wellbeing,photos,createdAt})=>({requestId,day,note,wellbeing,photos,createdAt}));result.handoverAt=row.handoverAt||null;result.finalizedAt=row.finalizedAt||null;
  result.followupSchedule=schedule(row,now);
  result.finalizeAvailableAt=row.handoverAt?row.handoverAt+30*DAY:null;
  result.canFinalize=row.status==='followup'&&row.ownerId===ctx.userId&&now>=result.finalizeAvailableAt&&!row.disputeOpen&&DAYS.every(day=>photoDone(row,day,now));
  result.disputeOpen=!!row.disputeOpen;
 }
}
function* execute(action,p,row,ctx,h){
 const {need,text,now,get,put,request}=h;
 const isOwner=row.ownerId===ctx.userId,isApplicant=row.selectedId===ctx.userId,party=isOwner||isApplicant;
 need(row.kind==='adoption','INVALID_INPUT','此操作只用于宠物领养');
 need(row.workflowVersion===2,'ADOPTION_UPDATE_REQUIRED','旧信息需要发布者补齐资料并重新审核');
 const noHandover=()=>need(!row.ownerConfirmed&&!row.applicantConfirmed&&!row.handoverAt&&!row.disputeOpen,'HANDOVER_REVIEW_REQUIRED','已交接或存在待核实问题，请通过需要帮助处理');
 const matching=()=>need(row.status==='matched','CONFLICT','请先由双方确认匹配');
 const selected=()=>need(party,'FORBIDDEN','仅本次领养双方可以操作');
 const owner=()=>need(isOwner,'FORBIDDEN','仅原送养人可以操作');
 const existingRequest=(records,req,input)=>{const old=records.find(r=>r.requestId===req);if(old)need(old.fingerprint===JSON.stringify(input),'IDEMPOTENCY_CONFLICT','同一请求内容已变化，请先查看已保存结果');return old;};
 if(action==='respondAdoptionInvitation'){
  need(isApplicant,'FORBIDDEN','仅被邀请的申请人可以回应');
  if(row.status==='matched'&&p.accepted===true)return;
  need(row.status==='invited','CONFLICT','邀请状态已变化');need(now()<row.invitationExpiresAt,'INVITATION_EXPIRED','邀请已过期，请送养人重新开放匹配');
  need(typeof p.accepted==='boolean','INVALID_INPUT','请选择是否接受邀请');
  if(p.accepted){need(!(yield*get('blocks',row.ownerId+'__'+ctx.userId))&&!(yield*get('blocks',ctx.userId+'__'+row.ownerId)),'FORBIDDEN','当前无法与这位用户互动');row.status='matched';row.applications.forEach(a=>{if(a.userId===ctx.userId)a.status='selected';else if(a.status==='pending')a.status='not_selected';});row.matchedAt=now();}
  else {row.applications.find(a=>a.userId===ctx.userId).status='withdrawn';row.status='open';row.selectedId='';row.invitationExpiresAt=null;}
 }else if(action==='cancelAdoptionMatch'){
  selected();noHandover();need(!row.handover,'HANDOVER_REVIEW_REQUIRED','已有实际交接记录，请先通过需要帮助核实');need(['invited','matched'].includes(row.status),'CONFLICT','当前不能取消匹配');
  row.matchCancellation={by:ctx.userId,note:text(p.note,'取消原因',5,500),at:now()};
  if(row.agreement){row.agreementHistory=(row.agreementHistory||[]).concat({...row.agreement,cancelledAt:now()});row.agreement=null;}
  row.applications.forEach(a=>{if(a.userId===row.selectedId)a.status='withdrawn';});row.selectedId='';row.status='open';row.handover=null;row.invitationExpiresAt=null;
 }else if(action==='prepareAdoptionAgreement'){
  owner();matching();noHandover();need(!row.handover,'HANDOVER_REVIEW_REQUIRED','已经登记实际交接，不能替换此前约定');const req=request(p.requestId),input={note:text(p.note,'交接安排与补充约定',8,1000)};
  if(existingRequest([...(row.agreementHistory||[]),...(row.agreement?[row.agreement]:[])],req,input))return;
  need((row.agreementHistory||[]).length<20,'CONFLICT','协议变更次数较多，请联系平台协助');
  if(row.agreement)row.agreementHistory=(row.agreementHistory||[]).concat(row.agreement);
  row.agreement={version:(row.agreementSequence||0)+1,termsVersion:TERMS_VERSION,terms:TERMS,note:input.note,requestId:req,fingerprint:JSON.stringify(input),createdAt:now(),ownerId:row.ownerId,applicantId:row.selectedId,pet:{title:row.title,petType:row.petType,age:row.age,health:row.health,reason:row.reason,requirements:row.requirements,details:row.adoptionDetails},ownerAcceptedAt:null,applicantAcceptedAt:null};
  row.agreement.conditions=(row.applications.find(a=>a.userId===row.selectedId)||{}).conditions||null;
  row.agreementSequence=row.agreement.version;row.handover=null;
 }else if(action==='confirmAdoptionAgreement'){
  selected();matching();need(row.agreement&&p.version===row.agreement.version,'CONFLICT','协议已更新，请阅读最新版本');need(p.accepted===true,'INVALID_INPUT','请阅读并确认完整协议');
  row.agreement[isOwner?'ownerAcceptedAt':'applicantAcceptedAt']=row.agreement[isOwner?'ownerAcceptedAt':'applicantAcceptedAt']||now();
 }else if(action==='prepareAdoptionHandover'){
  owner();matching();noHandover();need(row.agreement&&row.agreement.ownerAcceptedAt&&row.agreement.applicantAcceptedAt,'CONFLICT','双方确认同一份协议后才能交接');
  const req=request(p.requestId),input={occurredAt:p.occurredAt,note:text(p.note,'交接核对记录',8,1000)};
  need(Number.isSafeInteger(input.occurredAt)&&input.occurredAt>0&&Number.isFinite(new Date(input.occurredAt).getTime()),'INVALID_INPUT','请填写有效的实际交接时间');
  // Only the isolated browser trial supplies this trusted context, never request payloads.
  if(!(ctx.demo===true&&ctx.allowTrialHandoverTime===true))need(input.occurredAt>=row.matchedAt&&input.occurredAt<=now(),'INVALID_INPUT','实际交接时间须在双方匹配后且不能是未来');
  if(row.handover&&existingRequest([row.handover],req,input))return;
  row.handover={version:(row.handoverSequence||0)+1,agreementVersion:row.agreement.version,...input,requestId:req,fingerprint:JSON.stringify(input),createdAt:now()};row.handoverSequence=row.handover.version;
 }else if(action==='confirmMarketCompletion'){
  selected();if(['followup','completed'].includes(row.status))return;matching();
  need(row.agreement&&row.agreement.ownerAcceptedAt&&row.agreement.applicantAcceptedAt&&row.handover&&row.handover.agreementVersion===row.agreement.version,'CONFLICT','请先确认协议并填写实际交接记录');
  need(p.handoverVersion===row.handover.version,'CONFLICT','交接记录有变化，请重新核对');need(p.accepted===true,'INVALID_INPUT','请核对实际交接事实后确认');
  row[isOwner?'ownerConfirmed':'applicantConfirmed']=true;const confirmedAt=isOwner?'ownerConfirmedAt':'applicantConfirmedAt';row[confirmedAt]=row[confirmedAt]||now();
  if(row.ownerConfirmed&&row.applicantConfirmed){row.status='followup';row.handoverAt=row.handover.occurredAt;row.followupSchedule=DAYS.map(day=>({day,dueAt:row.handoverAt+day*DAY,submittedAt:null}));row.followups=[];}
 }else if(action==='recordAdoptionFollowup'){
  need(isApplicant,'FORBIDDEN','仅本次领养人可以提交回访');need(['followup','completed'].includes(row.status),'CONFLICT','双方确认交接后才能回访');
  const req=request(p.requestId),input={day:p.day,note:typeof p.note==='string'?p.note.trim():'',wellbeing:p.wellbeing,photoTickets:p.photoTickets||[]};
  need([0,...DAYS].includes(input.day),'INVALID_INPUT','请选择回访节点或普通动态');need(['well','adjusting','help','rehoming'].includes(input.wellbeing),'INVALID_INPUT','请选择整体情况');
  need(input.note.length<=1000,'INVALID_INPUT','说明最多1000字');need(Array.isArray(input.photoTickets)&&input.photoTickets.length<=3&&new Set(input.photoTickets).size===input.photoTickets.length,'INVALID_INPUT','最多选择3张不同的近期照片');
  need(input.day===0||input.photoTickets.length>0,'INVALID_INPUT','第3、7、15、30天回访须上传近期照片；无法上传可先用普通动态或求助说明');
  need(input.photoTickets.length||input.note.length>=5,'INVALID_INPUT','请添加近期照片，或至少5字说明');
  if(existingRequest(row.followups||[],req,input))return;
  need(Number.isFinite(row.handoverAt)&&row.handoverAt>0,'CONFLICT','缺少有效实际交接时间，请先核实交接记录');
  const slots=schedule(row,now()),slot=input.day&&slots.find(s=>s.day===input.day);if(slot)need(now()>=slot.dueAt,'TOO_EARLY','尚未到本次回访日期，可发布普通动态');
  need((row.followups||[]).length<60,'CONFLICT','动态数量已满，问题可通过需要帮助提交');
  const photos=[];for(const id of input.photoTickets){need(typeof id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(id),'INVALID_INPUT','照片编号无效');const upload=yield*get('uploads',id);need(upload&&(upload.ownerId||upload.userId)===ctx.userId&&upload.status==='complete'&&imageRef(upload.fileId)&&!upload.marketId&&!upload.postId&&upload.purpose!=='pet'&&upload.mediaType!=='video','UPLOAD_UNAVAILABLE','照片须为本人已审核且未用于其他内容的照片');photos.push(upload.fileId);yield*put('uploads',id,{...upload,marketId:row.id,marketPurpose:'adoption-followup'});}
  row.followups=(row.followups||[]).concat({requestId:req,fingerprint:JSON.stringify(input),day:input.day,note:input.note,wellbeing:input.wellbeing,photos,createdAt:now(),userId:ctx.userId});if(slot)slot.submittedAt=slot.submittedAt||now();row.followupSchedule=slots.map(({day,dueAt,submittedAt})=>({day,dueAt,submittedAt}));
 }else if(action==='finalizeAdoption'){
  owner();need(p.accepted===true,'INVALID_INPUT','请查看回访记录后确认完成领养');if(row.status==='completed'&&row.finalizedAt)return;
  need(row.status==='followup'&&row.handoverAt,'CONFLICT','双方交接确认并完成回访期后才能结案');need(now()>=row.handoverAt+30*DAY,'TOO_EARLY','交接满30天后才能确认完成领养');need(!row.disputeOpen,'CONFLICT','存在待核实的交接或安置问题，请先处理');
  need(p.reviewedFollowupCount===(row.followups||[]).length,'FOLLOWUP_CHANGED','回访记录已变化，请查看最新动态后重新确认');
  need(DAYS.every(day=>photoDone(row,day,now())),'FOLLOWUP_INCOMPLETE','请先完成第3、7、15、30天的照片回访，缺少照片的旧回访需补交');
  row.status='completed';row.finalizedAt=now();row.finalizedBy=ctx.userId;row.finalizedFollowupCount=(row.followups||[]).length;
 }
}
function media(row){return [...(row.applications||[]).map(a=>a.portraitPhoto).filter(Boolean),...(row.myApplication&&row.myApplication.portraitPhoto?[row.myApplication.portraitPhoto]:[]),...(row.photos||[]),...Object.values(row.medicalPhotos||{}).flat(),...(row.followups||[]).flatMap(r=>r.photos||[])];}
module.exports={CONSENT_VERSION,receipt,photoDone,schedule,ACTIONS,DAY,DAYS,TERMS,TERMS_VERSION,details,conditions,project,execute,media,tickets,photos,proofs};
