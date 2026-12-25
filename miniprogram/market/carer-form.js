'use strict';
const s=require('../pages/_shared'),profile=require('../services/carer-profile');
const careDocs=require('./care-documents');
const market=require('../services/market-view');
const blank=()=>({realName:'',phone:'',petPhoto:'',identityPhotos:{},services:[],pets:[],experienceYears:'',availability:[],introduction:''});
function selections(form){return profile.groups.map(group=>({...group,options:group.options.map(([id,label])=>({id,label,selected:group.multi?(form[group.key]||[]).includes(id):form[group.key]===id}))}));}
function preview(form){return form.services.length&&form.pets.length?profile.summary(form):'选好下方服务和经验后，自动生成简介。';}
function present(page,carer,boot){
 const editing=page._carerOwner===boot.user.id&&page.data.carerEditing===true;
 const result={carerEditing:editing,careConsentText:careDocs.receiptText(carer&&carer.consentReceipt),carer,carerText:!carer?'尚未提交':carer.needsUpdate?'需要补齐资料':({pending:'等待资料审核',approved:'本机资料审核通过',rejected:'请补充资料'})[carer.status],carerCanEdit:editing||!carer||carer.needsUpdate||carer.status==='rejected'};
 if(page._carerOwner!==boot.user.id){page._carerOwner=boot.user.id;page._carerAttempt=null;const form=blank();if(carer)for(const key of Object.keys(form))if(carer[key]!==undefined)form[key]=carer[key];Object.assign(result,{carerForm:form,carerGroups:selections(form),carerIntro:preview(form),carerAccepted:false,carerError:'',carerLocked:false});}
 return result;
}
const native=(method,options)=>new Promise((resolve,reject)=>wx[method]({...options,success:resolve,fail:error=>reject(new Error(error.errMsg||'图片选择失败'))}));
async function localPhoto(){
 const selected=typeof wx.chooseMedia==='function'?await native('chooseMedia',{count:1,mediaType:['image'],sourceType:['album','camera'],sizeType:['compressed']}):await native('chooseImage',{count:1,sourceType:['album','camera'],sizeType:['compressed']});
 const path=selected.tempFiles&&selected.tempFiles[0]&&(selected.tempFiles[0].tempFilePath||selected.tempFiles[0].path)||selected.tempFilePaths&&selected.tempFilePaths[0];
 if(!path)throw new Error('没有选中图片');
 let data=path;
 if(!path.startsWith('data:image/')){if(typeof wx.getFileSystemManager!=='function')throw new Error('当前环境无法读取图片，请在小程序中重试');const file=await new Promise((resolve,reject)=>wx.getFileSystemManager().readFile({filePath:path,encoding:'base64',success:resolve,fail:reject}));data='data:image/'+(/\.png$/i.test(path)?'png':/\.webp$/i.test(path)?'webp':'jpeg')+';base64,'+file.data;}
 if(!profile.photoValid(data))throw new Error('请选择 JPG、PNG 或 WebP 测试图片，每张不超过约260KB');
 return data;
}
const methods={
 toggleCareDocument:careDocs.toggleCareDocument,
 editCarer(){return s.action(this,async()=>{
  if(this.data.carerLocked)return;const owner=this._carerOwner;
  const result=await s.api.call('getMarketCarer'),boot=await s.api.call('bootstrap');
  if(this._closed)return;if(boot.user.id!==owner)throw new Error('账号已变化，请重新进入照护资料页');
  if(!result.carer)throw new Error('请先提交照护人申请');
  const form=blank();for(const key of Object.keys(form))if(result.carer[key]!==undefined)form[key]=result.carer[key];
  this._carerEditRevision=result.carer.revision||0;this._carerAttempt=null;
  s.safe(this,{carer:result.carer,carerEditing:true,carerCanEdit:true,carerForm:form,carerGroups:selections(form),carerIntro:preview(form),carerAccepted:false,carerError:''});
 });},
 cancelCarerEdit(){if(this.data.busy||this.data.carerLocked)return;const form=blank();for(const key of Object.keys(form))if(this.data.carer&&this.data.carer[key]!==undefined)form[key]=this.data.carer[key];this._carerEditRevision=null;s.safe(this,{carerEditing:false,carerCanEdit:!this.data.carer||this.data.carer.needsUpdate||this.data.carer.status==='rejected',carerForm:form,carerGroups:selections(form),carerIntro:preview(form),carerAccepted:false,carerError:''});},
 carerInput(e){if(this.data.busy||this.data.carerLocked)return;const key=e.currentTarget.dataset.field;if(!['realName','phone','introduction'].includes(key))return;const form={...this.data.carerForm,[key]:e.detail.value};s.safe(this,{carerForm:form,carerIntro:preview(form),carerError:''});},
 chooseCarerOption(e){if(this.data.busy||this.data.carerLocked)return;const {field,id}=e.currentTarget.dataset,group=profile.groups.find(g=>g.key===field);if(!group||!group.options.some(([key])=>key===id))return;const previous=this.data.carerForm[field],value=group.multi?(previous.includes(id)?previous.filter(key=>key!==id):previous.concat(id)):id,form={...this.data.carerForm,[field]:value};s.safe(this,{carerForm:form,carerGroups:selections(form),carerIntro:preview(form),carerError:''});},
 carerConsent(){if(!this.data.busy&&!this.data.carerLocked)s.safe(this,{carerAccepted:!this.data.carerAccepted,carerError:''});},
 chooseCarerPhoto(e){return s.action(this,async()=>{const side=e.currentTarget.dataset.side;if(!['front','back','pet'].includes(side)||this.data.carerLocked)return;if(this.data.mode!=='demo'||!this.data.careEnabled){s.safe(this,{carerError:'真实认证材料收集尚未开放'});return;}const owner=this._carerOwner;
  try{const photo=await localPhoto();if(this._closed)return;const boot=await s.api.call('bootstrap');if(boot.user.id!==owner||this._carerOwner!==owner){s.safe(this,{carerError:'账号已变化，请重新进入申请页'});return;}s.safe(this,{carerForm:{...this.data.carerForm,...(side==='pet'?{petPhoto:photo}:{identityPhotos:{...this.data.carerForm.identityPhotos,[side]:photo}})},carerError:''});}
  catch(error){if(!/cancel|取消/i.test(error.message||''))s.safe(this,{carerError:error.message||'图片读取失败，请重试'});}
 });},
 removeCarerPhoto(e){if(this.data.busy||this.data.carerLocked)return;const side=e.currentTarget.dataset.side,photos={...this.data.carerForm.identityPhotos};delete photos[side];s.safe(this,{carerForm:{...this.data.carerForm,...(side==='pet'?{petPhoto:''}:{identityPhotos:photos})},carerError:''});},
 previewCarerPhoto(e){const side=e.currentTarget.dataset.side,source=this.data.carerCanEdit?this.data.carerForm:this.data.carer;const url=source&&(side==='pet'?source.petPhoto:(source.identityPhotos||{})[side]);if(url)s.preview([url],url);},
 submitCarer(){return s.action(this,async()=>{
  if(this.data.mode!=='demo'||!this.data.careEnabled){s.safe(this,{carerError:'真实照护接单尚未开放'});return;}
  try{
   if(!this._carerAttempt){const payload={...this.data.carerForm,accepted:this.data.carerAccepted,consentVersion:careDocs.VERSION,...(this.data.carer?{revision:this._carerEditRevision==null?this.data.carer.revision||0:this._carerEditRevision,requestId:market.requestId()}:{})};const need=(ok,code,message)=>{if(!ok)throw Object.assign(new Error(message),{code});};profile.validate(payload,need,(value,label,min,max)=>{need(typeof value==='string'&&value.trim().length>=min&&value.trim().length<=max,'INVALID_INPUT','请填写'+label);return value.trim();});this._carerAttempt=JSON.parse(JSON.stringify(payload));}
   s.safe(this,{carerLocked:true,carerError:''});const boot=await s.api.call('bootstrap');if(this._closed)return;if(boot.user.id!==this._carerOwner)throw Object.assign(new Error('账号已变化，请重新进入申请页'),{code:'ACCOUNT_CHANGED'});
   const result=await s.api.call(this._carerAttempt.requestId?'updateMarketCarer':'submitMarketCarer',this._carerAttempt);if(!result.carer||!result.carer.id)throw new Error('提交结果待确认，请重试本次申请');this._carerAttempt=null;if(this._closed)return;this._carerEditRevision=null;s.safe(this,{carerEditing:false});s.safe(this,{carerLocked:false,carerAccepted:false,...present(this,result.carer,boot)});s.toast(result.carer.status==='approved'?'照护资料已保存':'资料已提交，等待审核');
  }catch(error){if(['INVALID_INPUT','AGREEMENT_CHANGED','VERIFICATION_REQUIRED','CARE_UNAVAILABLE','CONFLICT','ACCOUNT_CHANGED','CARER_CHANGED','IDEMPOTENCY_CONFLICT'].includes(error.code)){this._carerAttempt=null;s.safe(this,{carerLocked:false});}s.safe(this,{carerError:error.message||'提交结果待确认，请重试'});if(error.code==='VERIFICATION_REQUIRED')s.openVerification();}
 });}
};
module.exports={localPhoto,data:{careDocuments:careDocs.forStage('carer'),careConsentText:'',carerForm:blank(),carerGroups:selections(blank()),carerIntro:preview(blank()),carerAccepted:false,carerError:'',carerLocked:false,carerCanEdit:true,carerEditing:false,carerPhotoSlots:[{id:'front',label:'身份证人像面'},{id:'back',label:'身份证国徽面'}]},present,methods};
