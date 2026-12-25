'use strict';
const s=require('../pages/_shared'),profile=require('../services/care-owner'),{localPhoto}=require('./carer-form'),{requestId}=require('../services/market-view');
const blank=()=>({phone:'',identityPhotos:{}});
function present(owner){return {careOwner:owner,ownerEditing:!owner,ownerForm:owner?{phone:owner.phone,identityPhotos:owner.identityPhotos}:blank(),ownerAccepted:false,ownerDirty:false,ownerLocked:false,ownerError:''};}
const methods={
 editOwner(){if(this.data.busy||this.data.locked||this.data.ownerLocked||!this.data.careOwner)return;s.safe(this,{ownerEditing:true,ownerError:''});},
 cancelOwnerEdit(){if(this.data.busy||this.data.locked||this.data.ownerLocked||!this.data.careOwner)return;s.safe(this,present(this.data.careOwner));},
 ownerInput(e){if(this.data.busy||this.data.locked||this.data.ownerLocked)return;s.safe(this,{ownerForm:{...this.data.ownerForm,phone:e.detail.value},ownerDirty:true,ownerError:''});},
 ownerConsent(){if(!this.data.busy&&!this.data.locked&&!this.data.ownerLocked)s.safe(this,{ownerAccepted:!this.data.ownerAccepted});},
 chooseOwnerPhoto(e){return s.action(this,async()=>{
  const side=e.currentTarget.dataset.side;if(!['front','back'].includes(side)||this.data.locked||this.data.ownerLocked)return;
  if(this.data.mode!=='demo'||!this.data.careEnabled){s.safe(this,{ownerError:'真实主人认证材料收集尚未开放'});return;}
  const account=this._owner;
  try{const photo=await localPhoto();if(this._closed)return;const boot=await s.api.call('bootstrap');if(boot.user.id!==account||this._owner!==account)throw Error('账号已切换，请重新进入发布页');s.safe(this,{ownerForm:{...this.data.ownerForm,identityPhotos:{...this.data.ownerForm.identityPhotos,[side]:photo}},ownerDirty:true,ownerError:''});}
  catch(error){if(!/cancel|取消/i.test(error.message||''))s.safe(this,{ownerError:error.message||'图片读取失败'});}
 });},
 removeOwnerPhoto(e){if(this.data.busy||this.data.locked||this.data.ownerLocked)return;const photos={...this.data.ownerForm.identityPhotos};delete photos[e.currentTarget.dataset.side];s.safe(this,{ownerForm:{...this.data.ownerForm,identityPhotos:photos},ownerDirty:true});},
 previewOwnerPhoto(e){const url=this.data.ownerForm.identityPhotos[e.currentTarget.dataset.side];if(url)s.preview([url],url);},
 saveOwner(){return s.action(this,async()=>{
  if(this.data.locked)return;
  try{
   if(this.data.mode!=='demo'||!this.data.careEnabled)throw Object.assign(Error('真实主人认证材料收集尚未开放'),{code:'CARE_UNAVAILABLE'});
   if(!this._ownerAttempt){const p={...this.data.ownerForm,accepted:this.data.ownerAccepted,consentVersion:profile.VERSION,revision:this.data.careOwner?.revision||0,requestId:requestId()};profile.validate(p,(ok,code,message)=>{if(!ok)throw Object.assign(Error(message),{code});});this._ownerAttempt=JSON.parse(JSON.stringify(p));}
   s.safe(this,{ownerLocked:true,ownerError:''});const boot=await s.api.call('bootstrap');if(this._closed)return;if(boot.user.id!==this._owner)throw Object.assign(Error('账号已切换，请重新进入发布页'),{code:'ACCOUNT_CHANGED'});
   const result=await s.api.call('submitMarketOwner',this._ownerAttempt);if(!result.owner?.id)throw Error('登记结果待确认，请重试');
   this._ownerAttempt=null;s.safe(this,present(result.owner));s.toast('资料已登记，认证服务未接通');
  }catch(error){if(['INVALID_INPUT','AGREEMENT_CHANGED','VERIFICATION_REQUIRED','CARE_UNAVAILABLE','CONFLICT','ACCOUNT_CHANGED','IDEMPOTENCY_CONFLICT'].includes(error.code)){this._ownerAttempt=null;s.safe(this,{ownerLocked:false});}s.safe(this,{ownerError:error.message||'登记结果待确认，请保持资料不变后重试'});}
 });}
};
module.exports={present,methods,data:{...present(null),ownerNotice:profile.NOTICE,ownerPhotoSlots:[{id:'front',label:'身份证人像面'},{id:'back',label:'身份证国徽面'}]}};
