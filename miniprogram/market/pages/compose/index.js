const s=require('../../../pages/_shared');
const m=require('../../../services/market-view');
const petTypes=require('../../../services/market-pet-types');
const av=require('../../adoption-view');
const drafts=require('../../drafts');
const prefill=require('../../adoption-prefill');
const pets=require('../../../data/pets');
const medical=require('./_medical');
const documents=require('../../adoption-documents');
const documentView=require('../../adoption-document-view');
const careDocs=require('../../care-documents');
const ownerForm=require('../../owner-form');
const care=require('../../../services/care-safety');
function careChoices(service,selected){return care.tasks.filter(([id])=>care.allowedTasks(service).includes(id)).map(([id,label])=>({id,label,lines:label.split(' / '),selected:selected.includes(id)}));}
function priceSummary(form,visits,basis){const value=Number(form.price);return visits&&value>0?'任务总额 ¥'+((basis==='total'?value:value*visits).toFixed(2))+' · 共 '+visits+' 次':'';}
function photoValues(result,selected,excluded){return {photos:result.completed.filter(p=>p.mediaType!=='video'&&!excluded.includes(p.ticketId)).map(p=>({...p,selected:selected.includes(p.ticketId)})),photoIssues:result.pending.concat(result.failures).filter(p=>!excluded.includes(p.ticketId)).map(p=>({ticketId:p.ticketId,message:p.message}))};}
const common=[['title','标题','用一句话说明'],['city','城市','例如：上海'],['district','区县','只填写区县，不写住宅地址'],['description','详细说明','介绍具体情况，勿填写住址、门禁或私人联系方式','textarea']];
const extras={
 adoption:[['age','宠物年龄','例如：3个月'],['health','健康情况','疫苗、驱虫、绝育及已知疾病','textarea'],['reason','送养原因','如实说明送养原因','textarea'],['requirements','领养要求','家人意见、居住条件与照顾安排','textarea']],
 care:[['petIntroduction','宠物简介','介绍宠物名字、年龄、性格和生活习惯，至少10字','textarea'],['health','宠物与照护要求','宠物数量、体型、性格、健康及注意事项','textarea'],['serviceDate','服务日期','请选择日期','date'],['timeSlot','约定时段','例如：上午9点和下午6点'],['duration','每次服务时长','例如：每次30分钟'],['price','每次酬金（元）','输入每次服务单价，至少1元','digit']],
 hospital:[['address','详细地址','请包含省市、街道、门牌号及楼层'],['city','城市','选填，便于按城市筛选'],['phone','公开电话','选填，医院或店铺的公开联系电话'],['hours','营业时间','选填，例如：每天9:00至21:00'],['services','服务范围','选填，例如：猫犬诊疗、美容洗护、宠物用品'],['source','信息来源','选填，例如：本人到店、门店官网或公开电话核实','textarea']]
};
function inputs(kind){return common.flatMap(f=>kind==='care'&&f[0]==='district'?[f,['street','街道 / 乡镇','例如：莘庄镇，仅填写街道或乡镇，不写门牌号']]:[f]).filter(f=>kind==='hospital'?f[0]==='title':f[0]!=='description').concat(extras[kind]).map(([key,label,placeholder,type])=>({key,label,placeholder,type:type||'text',optional:kind==='hospital'&&!['title','address'].includes(key),...(kind==='hospital'&&key==='title'?{placeholder:'医院或店铺名称，建议包含分店名'}:{})}));}
const editable=['OWNER_REGISTRATION_REQUIRED','AGREEMENT_CHANGED','INVALID_INPUT','VERIFICATION_REQUIRED','CARE_UNAVAILABLE','ADOPTION_UNAVAILABLE','UPLOAD_UNAVAILABLE','PRIVATE_MEDIA_UNAVAILABLE','CONTENT_REJECTED'];
s.register({
 data:{priceBasis:'unit',carePriceSummary:'',serviceVisits:0,serviceVisitOptions:Array.from({length:10},(_,i)=>(i+1)+'次'),serviceTasks:['feed'],serviceTaskChoices:careChoices('feed',['feed']),...ownerForm.data,careDocuments:careDocs.forStage('publisher'),petTypeOptions:petTypes.options,adoptionDocuments:documentView.forStage('sender'),...medical.data,draftError:'',draftRestored:false,kind:'adoption',section:m.kinds[0],fields:inputs('adoption'),form:{},petType:'cat',serviceType:'feed',accepted:false,loading:true,error:'',busy:false,mode:'',careEnabled:false,formError:'',locked:false,photos:[],selectedTickets:[],photoIssues:[],photoLoadError:'',photosExpanded:false,point:null,adoptionDetails:{breed:'',sourceKind:'owner',sourceEvidence:'',behavior:'',vaccination:'unknown',deworming:'unknown',neutering:'unknown'},sourceOptions:[{id:'owner',label:'原主人'},{id:'authorized',label:'获授权送养'},{id:'rescue',label:'救助者'}],evidenceOptions:av.evidenceOptions,healthFields:[{key:'vaccination',label:'疫苗'},{key:'deworming',label:'驱虫'},{key:'neutering',label:'绝育'}],editing:false,existingPhotos:[]},
 onLoad(options){this.editId=options.id||'';const section=m.kinds.find(k=>k.id===options.kind)||m.kinds[0];s.safe(this,{kind:section.id,section,hospitalMapPreview:wx.__preview===true,fields:inputs(section.id),editing:!!this.editId});return this.refresh();},
 refresh(){return s.load(this,async()=>{const [boot,result]=await Promise.all([s.api.call('bootstrap'),s.api.call('getMarketCarer')]);this._owner=boot.user.id;const data={mode:boot.mode,careEnabled:result.careEnabled};if(this.data.kind==='care'){const registered=await s.api.call('getMarketOwner');Object.assign(data,ownerForm.present(registered.owner));this._ownerAttempt=null;}if(this.editId){const {item}=await s.api.call('getMarketListing',{id:this.editId});if(!item.isOwner||item.kind!=='adoption')throw new Error('只有发布者可修改领养资料');data.form=Object.fromEntries(inputs('adoption').map(f=>[f.key,item[f.key]||'']));data.petType=item.petType;data.petTypeChosen=true;data.existingPhotos=item.photos||[];data.existingMedicalPhotos=item.medicalPhotos||{};if(item.adoptionDetails)data.adoptionDetails={...this.data.adoptionDetails,...item.adoptionDetails};}if(['adoption','care'].includes(this.data.kind)&&!this._draftKey){this._draftKey='market:'+boot.mode+':'+boot.user.id+':compose:'+(this.data.kind==='care'?'care:':'')+(this.editId||'new');const stored=drafts.read(this._draftKey);if(stored.error)data.draftError=stored.error;if(stored.value){Object.assign(data,stored.value.values,{draftRestored:true});if(this.data.kind==='care'&&!stored.value.values.priceBasis)data.priceBasis='total';this._attempt=stored.value.attempt||null;data.locked=!!this._attempt;}}if(this.data.kind==='care'){
 const values={...this.data,...data};data.serviceTaskChoices=careChoices(values.serviceType,values.serviceTasks);data.carePriceSummary=priceSummary(values.form,values.serviceVisits,values.priceBasis);if(values.priceBasis==='total')data.fields=inputs('care').map(f=>f.key==='price'?{...f,label:'任务总酬金（元）',placeholder:'保留这份旧草稿的总金额'}:f);
 try{const result=await s.api.resumeUploads();const current=await s.api.call('bootstrap');if(current.user.id!==this._owner)throw new Error('账号已切换，请重新进入发布页');Object.assign(data,photoValues(result,values.selectedTickets,[]),{photoLoadError:''});}
 catch(error){data.photoLoadError=error.message||'照片列表暂时无法读取，请点击查看已上传照片重试';}
 }data.medicalRows=medical.rows({...this.data,...data});return data;});},
 adoptionInput(e){if(this.data.busy||this.data.locked)return;const key=e.currentTarget.dataset.field;if(!['breed','sourceEvidence','behavior','sourceKind','vaccination','deworming','neutering'].includes(key))return;s.safe(this,{adoptionDetails:{...this.data.adoptionDetails,[key]:e.currentTarget.dataset.id||e.detail.value}});this.dirty();},
 prefillAdoption(){if(this.data.busy||this.data.locked||this.data.kind!=='adoption')return;return s.action(this,async()=>{
  const boot=await s.api.call('bootstrap');if(boot.user.id!==this._owner)throw new Error('账号已切换，请重新进入发布页');
  const pet=await prefill.choose(pets.list(boot.user),pet=>pet.name||'宠物档案');
  if(!pet){s.toast('暂无宠物档案，可直接填写');return;}
  const current=await s.api.call('bootstrap');if(this._closed||current.user.id!==this._owner)return;
  const values=prefill.petValues(pet,this.data);s.safe(this,values);this.dirty();s.toast(this.data.draftError?'已填入，草稿保存失败，请保留当前页面':'已填入已有资料，请核对');
 });},
 onHide(){this.saveAdoptionDraft();},onUnload(){this.saveAdoptionDraft();},
 saveAdoptionDraft(){if(!this._draftKey||this._draftDone)return;const keys=this.data.kind==='care'?['priceBasis','form','petType','serviceType','serviceVisits','serviceTasks','photos','selectedTickets','photoIssues']:['form','petType','petTypeChosen','adoptionDetails','photos','selectedTickets','existingPhotos','medicalUploads','medicalExcluded','existingMedicalPhotos'];const values=Object.fromEntries(keys.map(key=>[key,this.data[key]]));const error=drafts.save(this._draftKey,{values,attempt:this._attempt||null});if(error!==this.data.draftError)s.safe(this,{draftError:error});},
 dirty(){this.saveAdoptionDraft();if(typeof wx.enableAlertBeforeUnload==='function')wx.enableAlertBeforeUnload({message:this._draftKey&&!this.data.draftError?'已保存本机草稿，离开后可继续填写。':'填写的内容尚未提交，离开可能丢失。'});},
 input(e){if(this.data.busy||this.data.locked)return;const key=e.currentTarget.dataset.field;if(!this.data.fields.some(f=>f.key===key))return;s.safe(this,{form:{...this.data.form,[key]:e.detail.value},carePriceSummary:priceSummary({...this.data.form,[key]:e.detail.value},this.data.serviceVisits,this.data.priceBasis),formError:'',...(this.data.kind==='hospital'&&['address','city','title'].includes(key)&&e.detail.value!==this.data.form[key]?{point:null}:{})});this.dirty();},
 select(e){if(this.data.busy||this.data.locked)return;const field=e.currentTarget.dataset.field,value=e.currentTarget.dataset.id;if(field==='petType'&&(this.data.kind==='adoption'?petTypes.ids:['cat','dog','other']).includes(value)||field==='serviceType'&&['feed','walk'].includes(value)){const patch={[field]:value,...(field==='petType'?{petTypeChosen:true}:{})};if(field==='serviceType'){patch.serviceTasks=[...new Set(this.data.serviceTasks.filter(id=>care.allowedTasks(value).includes(id)).concat(value))];patch.serviceTaskChoices=careChoices(value,patch.serviceTasks);}s.safe(this,patch);this.dirty();}},
 chooseCareVisits(e){if(this.data.busy||this.data.locked)return;const value=Number(e.detail.value)+1;if(Number.isInteger(value)&&value>=1&&value<=10){s.safe(this,{serviceVisits:value,carePriceSummary:priceSummary(this.data.form,value,this.data.priceBasis),formError:''});this.dirty();}},
 chooseServiceTask(e){if(this.data.busy||this.data.locked)return;const id=e.currentTarget.dataset.id;if(!care.allowedTasks(this.data.serviceType).includes(id))return;if(id===this.data.serviceType)return;const tasks=this.data.serviceTasks.includes(id)?this.data.serviceTasks.filter(x=>x!==id):this.data.serviceTasks.concat(id);s.safe(this,{serviceTasks:tasks,serviceTaskChoices:careChoices(this.data.serviceType,tasks),formError:''});this.dirty();},
 consent(){if(!this.data.busy&&!this.data.locked)s.safe(this,{accepted:!this.data.accepted});},
 applyPhotos(result){s.safe(this,{...photoValues(result,this.data.selectedTickets,this.medicalIds()),photoLoadError:''});},
 photos(){return s.action(this,async()=>{if(this.data.locked)return;const before=await s.api.resumeUploads();const ids=before.completed.concat(before.pending,before.failures).map(p=>p.ticketId);const after=await s.api.uploadImages(3-this.data.selectedTickets.length);const added=after.completed.filter(p=>!ids.includes(p.ticketId)&&p.mediaType!=='video').map(p=>p.ticketId);s.safe(this,{selectedTickets:this.data.selectedTickets.concat(added).slice(0,3)});this.applyPhotos(after);this.dirty();});},
 checkPhotos(){return s.action(this,async()=>{
  if(this.data.locked)return;
  if(['care','hospital'].includes(this.data.kind)&&this.data.photosExpanded){s.safe(this,{photosExpanded:false});if(typeof wx.pageScrollTo==='function')wx.pageScrollTo({selector:'.market-photo-card',duration:160});return;}
  try{
   const result=await s.api.resumeUploads();const current=await s.api.call('bootstrap');if(this._closed)return;if(current.user.id!==this._owner)throw new Error('账号已切换，请重新进入发布页');this.applyPhotos(result);if(['care','hospital'].includes(this.data.kind))s.safe(this,{photosExpanded:true});this.saveAdoptionDraft();
  }catch(error){if(this.data.kind==='hospital')s.safe(this,{photoLoadError:error.message||'照片暂时无法读取，请重试'});throw error;}
 });},
 selectPhoto(e){if(this.data.busy||this.data.locked)return;const id=e.currentTarget.dataset.id,selected=this.data.selectedTickets.slice();if(selected.includes(id))selected.splice(selected.indexOf(id),1);else if(selected.length<3)selected.push(id);s.safe(this,{selectedTickets:selected,photos:this.data.photos.map(p=>({...p,selected:selected.includes(p.ticketId)}))});this.dirty();},
 removePhoto(e){return s.action(this,async()=>{
  if(this.data.locked)return;
  const id=e.currentTarget.dataset.id;
  if(!id||!this.data.photos.concat(this.data.photoIssues).some(p=>p.ticketId===id)||this.medicalIds().includes(id))return;
  if(!await s.confirm('删除这张照片？','将从待选历史中删除，并取消本次选择。已发布的信息不受影响。','删除'))return;
  if(this._closed||this.data.locked)return;
  const boot=await s.api.call('bootstrap');if(boot.user.id!==this._owner)throw new Error('账号已切换，请重新进入发布页');
  await s.api.discardUploads([id]);
  if(this._closed)return;
  const current=await s.api.call('bootstrap');if(current.user.id!==this._owner)throw new Error('账号已切换，请重新进入发布页');
  s.safe(this,{photos:this.data.photos.filter(p=>p.ticketId!==id),selectedTickets:this.data.selectedTickets.filter(ticket=>ticket!==id),photoIssues:this.data.photoIssues.filter(p=>p.ticketId!==id)});
  this.dirty();s.toast(this.data.draftError?'照片已删除，但草稿保存失败，请重试':'已删除照片');
 });},
 chooseHospital(){
  if(this.data.kind!=='hospital'||this.data.locked||this.data.busy||this._hospitalPicker)return;
  if(wx.__preview===true){wx.showModal({title:'地图选点需在微信中使用',content:'当前浏览器预览尚未接入地图选点。请直接填写医院/店名称和完整地址，也可以先用预填资料继续体验推荐、审核流程。微信端的选点功能需在开发者工具或手机上测试。',showCancel:false,confirmText:'知道了'});return;}
  if(typeof wx.chooseLocation!=='function'){wx.showModal({title:'当前环境不支持地图选点',content:'可以直接填写医院/店名称和完整地址，地图位置为选填项。',showCancel:false,confirmText:'知道了'});return;}
  const before=JSON.stringify(this.data.form);this._hospitalPicker=true;
  const fail=error=>{this._hospitalPicker=false;if(this._closed||/cancel/i.test(String(error&&error.errMsg)))return;wx.showModal({title:'未能打开地图',content:'请检查微信位置权限和网络后重试，也可以直接填写完整地址继续推荐。',showCancel:false,confirmText:'知道了'});};
  try{wx.chooseLocation({...this.data.point,success:point=>{this._hospitalPicker=false;if(this._closed||this.data.locked||before!==JSON.stringify(this.data.form))return;if(!Number.isFinite(point.latitude)||!Number.isFinite(point.longitude)||Math.abs(point.latitude)>90||Math.abs(point.longitude)>180)return s.toast('地点坐标无效，请重新选择');s.safe(this,{point:{latitude:point.latitude,longitude:point.longitude},form:{...this.data.form,title:this.data.form.title||point.name||'',address:point.address||this.data.form.address}});this.dirty();},fail});}catch(error){fail(error);}
 },
 toggleAdoptionDocument:documentView.toggleAdoptionDocument,
 toggleCareDocument:careDocs.toggleCareDocument,
 ...medical.methods,
 ...ownerForm.methods,
 submit(){return s.action(this,async()=>{
  s.safe(this,{formError:''});
  if(this.data.kind==='care'&&(!this.data.careOwner||this.data.ownerDirty||this.data.ownerLocked)){s.safe(this,{formError:'请先保存主人手机号和身份证正反面照片'});return;}
  if(!this._attempt){
   if(!this.data.accepted){s.safe(this,{formError:'请先确认下方发布约定'});return;}
   const form=this.data.form,payload={kind:this.data.kind,requestId:m.requestId()};
   this.data.fields.forEach(f=>{payload[f.key]=String(form[f.key]||'').trim();});
   if(['adoption','care'].includes(this.data.kind)){payload.petType=this.data.petType;}
   if(this.data.kind==='adoption'){try{payload.medicalTickets=medical.payload(this);}catch(error){s.safe(this,{formError:error.message});return;}payload.consentVersion=documents.VERSION;payload.free=true;payload.photoTickets=this.data.selectedTickets;payload.adoptionDetails={...this.data.adoptionDetails,adultConfirmed:true,authorityConfirmed:true};if(this.editId)payload.id=this.editId;}
   if(this.data.kind==='care'){payload.serviceVisits=this.data.serviceVisits;payload.serviceTasks=this.data.serviceTasks.slice();if(!payload.serviceVisits){s.safe(this,{formError:'请选择服务次数'});return;}if(!this.data.selectedTickets.length){s.safe(this,{formError:'请至少上传并选择一张宠物照片'});return;}payload.photoTickets=this.data.selectedTickets.slice();payload.accepted=true;payload.consentVersion=careDocs.VERSION;if(!/^\d{1,5}(\.\d{1,2})?$/.test(payload.price)){s.safe(this,{formError:'酬金请输入最多两位小数的金额'});return;}if(this.data.priceBasis==='total')payload.priceCents=Math.round(Number(payload.price)*100);else payload.unitPriceCents=Math.round(Number(payload.price)*100);delete payload.price;payload.serviceType=this.data.serviceType;}
   if(this.data.kind==='hospital'){if(!this.data.selectedTickets.length){s.safe(this,{formError:'请至少添加一张医院/店的实拍照片'});return;}payload.photoTickets=this.data.selectedTickets.slice();}
   if(this.data.kind==='hospital'&&this.data.point)Object.assign(payload,this.data.point);
   this._attempt=payload;
  }
  s.safe(this,{locked:true});this.saveAdoptionDraft();
  try {
   const boot=await s.api.call('bootstrap');if(boot.user.id!==this._owner)throw Object.assign(new Error('账号已切换，请重新进入发布页'),{code:'ACCOUNT_CHANGED'});
   if(this._closed)return;
   const result=await s.api.call(this.editId?'updateAdoptionListing':'createMarketListing',this._attempt);
   if(!result.item||!result.item.id)throw new Error('尚未确认提交结果，请重试');
   this._attempt=null;this._draftDone=true;const draftError=this._draftKey?drafts.save(this._draftKey,null):'';if(draftError){s.safe(this,{draftError});s.toast('已提交，本机草稿清理失败，请勿重复发布');}if(this._closed)return;if(typeof wx.disableAlertBeforeUnload==='function')wx.disableAlertBeforeUnload();
   s.toast(result.localCleanup?'已提交，附件草稿还需清理':'已提交，等待核实');
   wx.redirectTo({url:'/market/pages/detail/index?id='+encodeURIComponent(result.item.id)});
  }catch(error){if(editable.includes(error.code)){this._attempt=null;s.safe(this,{locked:false});}this.saveAdoptionDraft();s.safe(this,{formError:error.message||'提交结果尚未确认，请保持内容不变后重试'});if(error.code==='VERIFICATION_REQUIRED')s.openVerification();}
 });}
});
