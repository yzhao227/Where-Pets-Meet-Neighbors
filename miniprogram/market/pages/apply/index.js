const s=require('../../../pages/_shared');
const m=require('../../../services/market-view');
const av=require('../../adoption-view');
const drafts=require('../../drafts');
const prefill=require('../../adoption-prefill');
const portrait=require('../detail/_portrait');
const fields=['conditions','adultConfirmed','portrait','accepted'];
const empty=()=>({conditions:{},adultConfirmed:false,portrait:null,accepted:false});

function restore(page,boot){
 const prefix='market:'+boot.mode+':'+boot.user.id;
 const key=prefix+':apply:'+page.id;
 if(page._workflowDraftKey===key)return {};
 const saved=drafts.read(key);
 if(saved.error)throw new Error(saved.error);
 // Import the old inline form once. Keep the original record intact so an
 // interrupted migration or an older detail page cannot destroy the draft.
 const legacy=saved.value?null:drafts.read(prefix+':detail:'+page.id);
 if(legacy&&legacy.error)throw new Error(legacy.error);
 const record=saved.value||(legacy&&legacy.value)||{};
 const values={...empty(),...Object.fromEntries(fields.filter(k=>record.values&&Object.hasOwn(record.values,k)).map(k=>[k,record.values[k]]))};
 const attempt=record.applicationAttempt||null;
 const error=drafts.save(key,{values,applicationAttempt:attempt});
 if(error)throw new Error(error);
 page._workflowDraftKey=key;page._applicationAttempt=attempt;
 return {...values,applicationLocked:!!attempt,formError:''};
}

s.register({
 data:{...portrait.data,...empty(),trialPrefillAvailable:false,conditionFields:av.conditionFields,loading:true,error:'',formError:'',busy:false,item:null,canApply:false,unavailableReason:''},
 onLoad(options){this.id=options.id||'';s.safe(this,{trialPrefillAvailable:wx.__preview===true&&wx.__adoptionTrial===true&&typeof wx.__prefillAdoptionApplication==='function'});return this.refresh();},
 prefillTrial(){if(this.data.trialPrefillAvailable&&!this.data.busy&&!this.data.applicationLocked)return wx.__prefillAdoptionApplication(this);},
 prefillApplication(){if(this.data.busy||this.data.applicationLocked||!this.data.canApply)return;
  if(this.data.trialPrefillAvailable)return this.prefillTrial();
  return s.action(this,async()=>{
   const boot=await s.api.call('bootstrap');if(boot.user.id!==this._prefillOwner)throw new Error('账号已切换，请重新进入申请页');
   const result=await s.api.call('listMyMarket',{role:'applied',limit:30});
   const source=await prefill.choose((result.items||[]).filter(item=>item.kind==='adoption'&&item.myApplication),item=>item.title);
   if(!source){s.toast('暂无已保存的申请资料，可直接填写');return;}
   const detail=await s.api.call('getMarketListing',{id:source.id});
   const current=await s.api.call('bootstrap');if(this._closed||current.user.id!==this._prefillOwner)return;
   const old=detail.item.myApplication&&detail.item.myApplication.conditions;
   if(!old){s.toast('该记录没有可预填的资料');return;}
   s.safe(this,{conditions:prefill.applicationValues(this.data.conditions,old),formError:''});this.saveWorkflowDraft();s.toast(this.data.formError?'已填入，草稿保存失败，请保留当前页面':'已填入已有资料，请核对');
  });
 },
 onShow(){if(this._loaded)return this.refresh();},
 onPullDownRefresh(){return this.refresh();},
 refresh(){return s.load(this,async()=>{
  const [result,boot]=await Promise.all([s.api.call('getMarketListing',{id:this.id}),s.api.call('bootstrap')]);
  const item=av.adoptionView(m.decorate(result.item));
  if(item.kind!=='adoption')throw new Error('此信息不支持申请领养');
  if(item.isOwner||item.ownerId===boot.user.id)throw new Error('不能申请自己发布的宠物');
  if(boot.mode!=='demo'||item.needsAdoptionUpdate)throw new Error('当前信息暂不支持申请领养');
  this._prefillOwner=boot.user.id;
  const restored=restore(this,boot);
  const canApply=item.status==='open'&&(!item.myApplication||['withdrawn','not_selected'].includes(item.myApplication.status));
  return {...restored,item,canApply,unavailableReason:item.myApplication&&!['withdrawn','not_selected'].includes(item.myApplication.status)?'你已提交申请，可返回详情查看进度。':'当前送养信息已停止接收申请。'};
 });},
 saveWorkflowDraft(){
  if(!this._workflowDraftKey)return;
  const values=Object.fromEntries(fields.map(key=>[key,this.data[key]]));
  const error=drafts.save(this._workflowDraftKey,{values,applicationAttempt:this._applicationAttempt||null});
  if(error)s.safe(this,{formError:error});
 },
 onHide(){this.saveWorkflowDraft();},onUnload(){this.saveWorkflowDraft();},
 conditionInput(e){if(this.data.busy||this.data.applicationLocked)return;const key=e.currentTarget.dataset.field;if(av.conditionFields.some(f=>f.key===key))s.safe(this,{conditions:{...this.data.conditions,[key]:e.detail.value},formError:''});},
 adultConsent(){if(!this.data.busy&&!this.data.applicationLocked)s.safe(this,{adultConfirmed:!this.data.adultConfirmed});},
 consent(){if(!this.data.busy&&!this.data.applicationLocked)s.safe(this,{accepted:!this.data.accepted});},
 submit(){if(this.data.loading||this.data.error||(!this.data.canApply&&!this._applicationAttempt))return;return this.submitAdoptionApplication();},
 backToDetail(){
  this.saveWorkflowDraft();
  const pages=typeof getCurrentPages==='function'?getCurrentPages():[];
  const previous=pages[pages.length-2];
  if(previous&&previous.route==='market/pages/detail/index'&&previous.id===this.id)wx.navigateBack({delta:1});
  else wx.redirectTo({url:'/market/pages/detail/index?id='+encodeURIComponent(this.id)});
 },
 applicationSubmitted(){this.backToDetail();},
 ...portrait.methods
});
