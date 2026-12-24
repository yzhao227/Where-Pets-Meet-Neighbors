const s=require('../../../pages/_shared'),m=require('../../../services/market-view');
const av=require('../../adoption-view');
const drafts=require('../../drafts');
const portrait=require('./_portrait');
const guide=require('../../adoption-form');
const prefill=require('../../adoption-prefill');
const slot=(kind,day)=>kind+':'+(Number(day)||0);
const forms={agreement:{title:'拟定双方领养约定',placeholder:'说明当面交接安排、已披露情况和双方补充约定，不填写证件或住址',action:'prepareAdoptionAgreement'},handover:{title:'填写实际交接记录',placeholder:'核对宠物、健康差异、随附用品及记录；重大变化请先暂停交接',action:'prepareAdoptionHandover'},followup:{title:'领养后动态',placeholder:'记录吃喝、精神状态和适应情况；照片避免家庭隐私',action:'recordAdoptionFollowup'},cancel:{title:'取消本次匹配',placeholder:'仅交接前使用；已实际移交请改用需要帮助',action:'cancelAdoptionMatch'}};
const data={...portrait.data,expandedApplicants:{},expandedFollowups:{},agreementPetExpanded:false,agreementTermsExpanded:false,workflowIntent:'',workflowDrafts:{},workflowFields:[],workflowPreview:'',workflowPreviewOpen:false,workflowForm:{note:'',day:0,wellbeing:'',date:'',time:''},workflowPrompt:{},workflowError:'',workflowLocked:false,followupPhotos:[],followupTickets:[],followupIssues:[],conditionFields:av.conditionFields,conditions:{},adultConfirmed:false,checks:{},reviewChecks:[{key:'source',label:'来源和送养权限已核查'},{key:'pet',label:'近期宠物影像已核查'},{key:'health',label:'健康与行为披露已核查'},{key:'free',label:'无收费或强制消费条件'},{key:'privacy',label:'公开内容无敏感个人信息'}]};
function restore(page,boot){const key='market:'+boot.mode+':'+boot.user.id+':detail:'+page.id;if(page._workflowDraftKey===key)return {};page._workflowDraftKey=key;page._workflowAttempt=null;page._applicationAttempt=null;const reset={...data,intent:'',note:'',accepted:false};const saved=drafts.read(key);if(saved.error)return {...reset,workflowError:saved.error};if(!saved.value)return reset;page._workflowAttempt=saved.value.attempt||null;const values={...saved.value.values};for(const key of ['portrait','conditions','adultConfirmed'])delete values[key];if(values.intent==='apply'){values.intent='';values.note='';values.accepted=false;}const kind=values.workflowIntent;if(forms[kind]){values.workflowForm=guide.hydrate(kind,values.workflowForm||{});values.workflowPrompt=forms[kind];Object.assign(values,guide.view(kind,values.workflowForm));}return {...reset,...values,workflowLocked:!!page._workflowAttempt,applicationLocked:false};}
const methods={...portrait.methods,
 toggleApplicant(e){const id=e.currentTarget.dataset.id;if(!this.data.item||(this.data.item.applications||[]).every(a=>a.userId!==id))return;s.safe(this,{expandedApplicants:{...this.data.expandedApplicants,[id]:!this.data.expandedApplicants[id]}});},
 toggleFollowup(e){const id=e.currentTarget.dataset.id;if(!this.data.item||!(this.data.item.followups||[]).some(entry=>entry.requestId===id))return;s.safe(this,{expandedFollowups:{...this.data.expandedFollowups,[id]:!this.data.expandedFollowups[id]}});},
 followupPhotoTap(e){if(this.data.expandedFollowups[e.currentTarget.dataset.id])this.previewFollowup(e);else this.toggleFollowup(e);},
 toggleAgreementSection(e){const key={pets:'agreementPetExpanded',terms:'agreementTermsExpanded'}[e.currentTarget.dataset.id];if(key)s.safe(this,{[key]:!this.data[key]});},
 saveWorkflowDraft(){if(!this._workflowDraftKey)return;const saved=drafts.read(this._workflowDraftKey);if(saved.error){s.safe(this,{workflowError:saved.error});return;}const previous=saved.value||{};const workflowDrafts={...this.data.workflowDrafts};if(forms[this.data.workflowIntent])workflowDrafts[slot(this.data.workflowIntent,this.data.workflowForm.day)]={form:{...this.data.workflowForm},tickets:this.data.followupTickets.slice(),photos:this.data.followupPhotos.slice()};this.data.workflowDrafts=workflowDrafts;const keys=['workflowIntent','workflowForm','workflowPrompt','workflowDrafts','followupTickets','followupPhotos'];if(!previous.values||previous.values.intent!=='apply')keys.push('intent','note','accepted');const values={...previous.values,...Object.fromEntries(keys.map(key=>[key,this.data[key]]))};const error=drafts.save(this._workflowDraftKey,{...previous,values,attempt:this._workflowAttempt||null});if(error)s.safe(this,{workflowError:error});},
 onHide(){this.saveWorkflowDraft();},onUnload(){this.saveWorkflowDraft();},
 conditionInput(e){if(this.data.busy||this.data.applicationLocked)return;const key=e.currentTarget.dataset.field;if(av.conditionFields.some(f=>f.key===key))s.safe(this,{conditions:{...this.data.conditions,[key]:e.detail.value}});},
 adultConsent(){if(!this.data.busy&&!this.data.applicationLocked)s.safe(this,{adultConfirmed:!this.data.adultConfirmed});},
 checkReview(e){if(!this.data.busy){const key=e.currentTarget.dataset.id;s.safe(this,{checks:{...this.data.checks,[key]:!this.data.checks[key]}});}},
 editAdoption(){s.go('/market/pages/compose/index?kind=adoption&id='+encodeURIComponent(this.id));},
 async experienceFollowup(e){
  const day=Number(e.currentTarget.dataset.day),item=this.data.item;
  if(!this.data.trialFollowupAvailable||this.data.busy||this.data.workflowLocked||!item||!item.isParticipant||item.isOwner||item.status!=='followup'||![3,7,15,30].includes(day))return;
  try{return await wx.__experienceAdoptionFollowup(this,day);}catch(error){s.toast(error.message||'暂时无法进入体验');}
 },
 scrollWorkflow(){
  if(this.data.workflowIntent==='followup')return;
  const scroll=()=>{if(!this._closed&&this.data.workflowIntent&&typeof wx.pageScrollTo==='function')wx.pageScrollTo({selector:'.adoption-guided',offsetTop:-12,duration:250});};
  if(typeof wx.nextTick==='function')wx.nextTick(scroll);else scroll();
 },
 adoptionIntent(e){
  if(this.data.busy||this.data.workflowLocked)return;
  const kind=e.currentTarget.dataset.id,day=Number(e.currentTarget.dataset.day)||0;if(!forms[kind])return;
  if(this.data.workflowIntent===kind&&this.data.workflowForm.day===day){if(kind==='followup')this.cancelWorkflow();else this.scrollWorkflow();return;}
  this.saveWorkflowDraft();
  const saved=(this.data.workflowDrafts||{})[slot(kind,day)],record=kind==='agreement'?this.data.item&&this.data.item.agreement:kind==='handover'?this.data.item&&this.data.item.handover:null;
  const form=saved?guide.hydrate(kind,saved.form):record?guide.fromRecord(kind,record.note,record.occurredAt):guide.create(kind,{day});
  s.safe(this,{workflowIntent:kind,workflowPrompt:forms[kind],workflowError:'',workflowForm:form,workflowPreviewOpen:false,followupTickets:saved?saved.tickets||[]:[],followupPhotos:saved?saved.photos||[]:[],followupIssues:[],...guide.view(kind,form)});
  this.saveWorkflowDraft();this.scrollWorkflow();
 },
 prefillWorkflow(){if(this.data.busy||this.data.workflowLocked)return;const kind=this.data.workflowIntent;if(!['agreement','handover','followup'].includes(kind))return;
  return s.action(this,async()=>{const boot=await s.api.call('bootstrap');if(this._closed||!this._workflowDraftKey||!this._workflowDraftKey.startsWith('market:'+boot.mode+':'+boot.user.id+':'))return;
   const form=prefill.workflowValues(kind,this.data.workflowForm,this.data.item);
   if(JSON.stringify(form)===JSON.stringify(this.data.workflowForm)){s.toast('没有可补填的已保存资料');return;}
   s.safe(this,{workflowForm:form,...guide.view(kind,form)});this.saveWorkflowDraft();s.toast(this.data.workflowError?'已填入，草稿保存失败，请保留当前页面':'已填入已有资料，请核对');
  });
 },
 workflowInput(e){
  if(this.data.busy||this.data.workflowLocked)return;
  const key=e.currentTarget.dataset.field,kind=this.data.workflowIntent;
  if(!guide.fields(kind,this.data.workflowForm).some(f=>f.key===key))return;
  const form={...this.data.workflowForm,[key]:e.currentTarget.dataset.id||e.detail.value};
  s.safe(this,{workflowForm:form,workflowError:'',...guide.view(kind,form)});this.saveWorkflowDraft();
 },
 toggleWorkflowPreview(){s.safe(this,{workflowPreviewOpen:!this.data.workflowPreviewOpen});},
 cancelWorkflow(){if(!this.data.busy&&!this.data.workflowLocked){this.saveWorkflowDraft();s.safe(this,{workflowIntent:'',workflowError:''});this.saveWorkflowDraft();}},
 followupSelect(e){if(this.data.busy||this.data.workflowLocked)return;const id=e.currentTarget.dataset.id,ids=this.data.followupTickets.slice();if(ids.includes(id))ids.splice(ids.indexOf(id),1);else if(ids.length<3)ids.push(id);s.safe(this,{followupTickets:ids,followupPhotos:this.data.followupPhotos.map(p=>({...p,selected:ids.includes(p.ticketId)}))});this.saveWorkflowDraft();},
 async updateFollowupPhotos(result,added=[]){const ids=[...new Set(this.data.followupTickets.concat(added))].slice(0,3);s.safe(this,{followupTickets:ids,followupPhotos:result.completed.filter(p=>p.mediaType!=='video').map(p=>({...p,selected:ids.includes(p.ticketId)})),followupIssues:result.pending.concat(result.failures).map(p=>p.message)});this.saveWorkflowDraft();},
 uploadFollowup(){return s.action(this,async()=>{if(this.data.workflowLocked)return;const before=await s.api.resumeUploads(),ids=before.completed.concat(before.pending,before.failures).map(p=>p.ticketId);const after=await s.api.uploadImages(3-this.data.followupTickets.length);await this.updateFollowupPhotos(after,after.completed.filter(p=>!ids.includes(p.ticketId)&&p.mediaType!=='video').map(p=>p.ticketId));});},
 resumeFollowupPhotos(){return s.action(this,async()=>{if(!this.data.workflowLocked)await this.updateFollowupPhotos(await s.api.resumeUploads());});},
 submitWorkflow(){return s.action(this,async()=>{
  if(!this._workflowAttempt){const form=this.data.workflowForm,kind=this.data.workflowIntent;if(!forms[kind])return;let note;try{note=guide.build(kind,form);}catch(error){s.safe(this,{workflowError:error.message});return;}const payload={id:this.id,note,requestId:m.requestId()};if(kind==='handover')payload.occurredAt=Date.parse(form.date+'T'+form.time+':00+08:00');if(kind==='followup')Object.assign(payload,{day:form.day,wellbeing:form.wellbeing,photoTickets:this.data.followupTickets.slice()});this._workflowAttempt={action:forms[kind].action,payload};}
  s.safe(this,{workflowLocked:true,workflowError:''});this.saveWorkflowDraft();
  try{const result=await s.api.call(this._workflowAttempt.action,this._workflowAttempt.payload);if(!result.item)throw new Error('保存结果待确认，请重试');this._workflowAttempt=null;const workflowDrafts={...this.data.workflowDrafts};delete workflowDrafts[slot(this.data.workflowIntent,this.data.workflowForm.day)];s.safe(this,{workflowDrafts,workflowLocked:false,workflowIntent:'',workflowError:'',followupTickets:[],followupPhotos:[]});this.saveWorkflowDraft();s.toast('已保存');await this.refresh();}
  catch(error){if(['INVALID_INPUT','CONFLICT','FORBIDDEN','TOO_EARLY','UPLOAD_UNAVAILABLE','CONTENT_REJECTED','ADOPTION_UNAVAILABLE','VERIFICATION_REQUIRED','PRIVATE_MEDIA_UNAVAILABLE','HANDOVER_REVIEW_REQUIRED','ADOPTION_UPDATE_REQUIRED','INVITATION_EXPIRED'].includes(error.code)){this._workflowAttempt=null;s.safe(this,{workflowLocked:false});}s.safe(this,{workflowError:error.message||'结果待确认，请保持内容不变后重试'});this.saveWorkflowDraft();}
 });},
 adoptionAction(e){return s.action(this,async()=>{
  const action=e.currentTarget.dataset.id,item=this.data.item,reviewedFollowupCount=(item.followups||[]).length;
  const messages={accept:['接受匹配邀请？','接受后与送养人确认协议和交接安排。'],decline:['婉拒这次邀请？','本次申请会撤回，宠物重新开放申请。'],agree:['确认这份领养约定？','请先阅读页面展示的完整条款、宠物披露和补充约定。'],finalize:['确认完成领养？','请查看近期回访。确认后平台流程结案，照护责任继续，记录和求助入口保留。']};
  if(!messages[action]||!await s.confirm(...messages[action],'确认'))return;
  const payload={id:this.id,accepted:action!=='decline'};if(action==='agree')payload.version=item.agreement.version;if(action==='finalize')payload.reviewedFollowupCount=reviewedFollowupCount;
  try{await s.api.call(action==='agree'?'confirmAdoptionAgreement':action==='finalize'?'finalizeAdoption':'respondAdoptionInvitation',payload);}catch(error){if(error.code==='FOLLOWUP_CHANGED')await this.refresh();throw error;}await this.refresh();
 });},
 previewMedicalProof(e){const photos=(this.data.item.medicalPhotos||{})[e.currentTarget.dataset.field]||[];s.preview(photos,e.currentTarget.dataset.url);},
 previewFollowup(e){const record=(this.data.item.followups||[]).find(r=>r.requestId===e.currentTarget.dataset.id);if(record)s.preview(record.photos,e.currentTarget.dataset.url);}
};
module.exports={data,methods,restore};
