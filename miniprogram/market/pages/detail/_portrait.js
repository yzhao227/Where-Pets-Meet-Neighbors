const s=require('../../../pages/_shared');
const documents=require('../../adoption-documents');
const data={adoptionDocuments:documents.forStage('applicant'),portrait:null,applicationLocked:false};
const entries=result=>[...result.completed.map(p=>({...p,status:'complete'})),...result.pending.map(p=>({...p,status:'pending'})),...result.failures.map(p=>({...p,status:'failed'}))];
async function sameAccount(page,key){const boot=await s.api.call('bootstrap');if(page._closed||key!==page._workflowDraftKey||key!=='market:'+boot.mode+':'+boot.user.id+':detail:'+page.id)throw Object.assign(new Error('账号已变化，请重新进入领养详情'),{code:'ACCOUNT_CHANGED'});}
const methods={
 uploadPortrait(){return s.action(this,async()=>{
  if(this.data.applicationLocked)return;const key=this._workflowDraftKey;await sameAccount(this,key);
  const known=entries(await s.api.resumeUploads()).map(p=>p.ticketId);let result,error;
  try{result=await s.api.uploadImages(1);}catch(e){error=e;result=await s.api.resumeUploads();}
  await sameAccount(this,key);const photo=entries(result).find(p=>!known.includes(p.ticketId)&&p.mediaType!=='video');
  if(photo){s.safe(this,{portrait:photo,formError:''});this.saveWorkflowDraft();}if(error)throw error;
 });},
 checkPortrait(){return s.action(this,async()=>{if(this.data.applicationLocked||!this.data.portrait)return;const key=this._workflowDraftKey;await sameAccount(this,key);const result=await s.api.resumeUploads();await sameAccount(this,key);const photo=entries(result).find(p=>p.ticketId===this.data.portrait.ticketId);if(photo){s.safe(this,{portrait:photo});this.saveWorkflowDraft();}});},
 removePortrait(){if(!this.data.busy&&!this.data.applicationLocked){s.safe(this,{portrait:null});this.saveWorkflowDraft();}},
 previewPortrait(e){const id=e.currentTarget.dataset.id,app=id?(this.data.item.applications||[]).find(a=>a.userId===id):this.data.item.myApplication;const photo=e.currentTarget.dataset.draft?this.data.portrait&&this.data.portrait.fileId:app&&app.portraitPhoto;if(photo)s.preview([photo],photo);},
 submitAdoptionApplication(){return s.action(this,async()=>{
  const key=this._workflowDraftKey;
  if(!this._applicationAttempt){
   const portrait=this.data.portrait,note=this.data.note.trim();
   if(!portrait||portrait.status!=='complete'){s.safe(this,{formError:portrait?'半身照片尚未审核通过，请重查或更换后提交':'请上传一张本人近期半身照片'});return;}
   if(note.length<8||!this.data.accepted||!this.data.adultConfirmed){s.safe(this,{formError:'请填写至少8字申请说明，并确认成年及申请约定'});return;}
   this._applicationAttempt={id:this.id,note,accepted:true,consentVersion:documents.VERSION,conditions:{...this.data.conditions,adultConfirmed:true},portraitTicket:portrait.ticketId};
  }
  s.safe(this,{applicationLocked:true,formError:''});this.saveWorkflowDraft();
  try{
   await sameAccount(this,key);const result=await s.api.call('applyMarket',this._applicationAttempt);if(!result.item)throw new Error('提交结果待确认，请重试');await sameAccount(this,key);
   this._applicationAttempt=null;s.safe(this,{applicationLocked:false,intent:'',portrait:null,note:'',accepted:false,adultConfirmed:false,conditions:{}});this.saveWorkflowDraft();await this.refresh();s.toast('申请已提交');
  }catch(error){
   if(['AGREEMENT_CHANGED','INVALID_INPUT','UPLOAD_UNAVAILABLE','CONTENT_REJECTED','ADOPTION_UNAVAILABLE','PRIVATE_MEDIA_UNAVAILABLE','VERIFICATION_REQUIRED','CONFLICT','FORBIDDEN'].includes(error.code)){this._applicationAttempt=null;s.safe(this,{applicationLocked:false});}
   if(!this._closed&&key===this._workflowDraftKey){s.safe(this,{formError:error.message||'提交结果待确认，请保持内容不变后重试'});this.saveWorkflowDraft();}
  }
 });}
};
module.exports={data,methods};
