'use strict';
const s=require('../../../pages/_shared'),m=require('../../../services/market-view'),care=require('../../../services/care-safety');
const careDocs=require('../../care-documents');
const carePhotos=require('./_care-photos');
const finance=require('./_care-payment');
const options=rows=>rows.map(([id,label])=>({id,label}));
const label=(rows,id)=>(rows.find(([key])=>key===id)||['','待选择'])[1];
function present(page,item,boot){
 if(page._careOwner!==boot.user.id){page._careOwner=boot.user.id;page._careAttempt=null;page._careReset=true;}
 const p=item.careService||care.executionPlan(item),visits=item.careVisits||[],active=visits.find(v=>!v.finishedAt),next=visits.length+1,ready=!!p;
 const data={carePhotoRequired:!!p&&p.tasks.includes('photo'),careDocuments:careDocs.forStage(item.status==='matched'||item.status==='completed'?'agreement':item.isOwner?'publisher':'applicant'),carePublicationText:careDocs.receiptText(item.careDeclarationReceipt),careApplicationText:careDocs.receiptText(item.myApplication&&item.myApplication.consentReceipt),careVisible:item.kind==='care'&&item.isParticipant&&(['matched','completed'].includes(item.status)||visits.length>0||(item.careIncidents||[]).length>0),careReady:!!ready,careActive:active||null,careNext:next,careDone:!!p&&visits.length===p.visits&&visits.every(v=>v.finishedAt&&v.result.outcome==='done'),careVisitRows:visits.map(v=>({...v,timeText:new Date(v.startedAt).toLocaleString('zh-CN'),endText:v.finishedAt?new Date(v.finishedAt).toLocaleString('zh-CN'):'',resultText:v.result?v.result.tasks.map(id=>label(care.tasks,id)).join('、'):'',exitRows:v.result?care.exits.map(([id,title])=>({id,text:title+'：'+(v.result.exit[id]?'已确认':'未确认')})):[]})),careTaskChoices:options(p?p.tasks.map(id=>[id,label(care.tasks,id)]):[])};
 const context=item.id+'|'+item.status+'|'+boot.user.id;
 if(page._careTermsContext!==context){page._careTermsContext=context;data.careTermsExpanded=false;}
 if(page._careReset){Object.assign(data,{paymentAccepted:false,paymentCancelOpen:false,paymentCancelReason:'',careLocked:false,careError:'',carePanel:'',careChosen:[],careTaskSelected:{},careExit:{},careCategory:'',careNote:'',careInterrupted:false});page._careReset=false;}
 Object.assign(data,carePhotos.restore(page,item,boot,active),finance.present(item));
 return data;
}
const editable=['AGREEMENT_CHANGED','INVALID_INPUT','CARE_CHANGED','CARE_SERVICE_REQUIRED','CARE_FLOW_UPDATED','CARE_INCIDENT_OPEN','CONFLICT','FORBIDDEN','CARE_UNAVAILABLE','VERIFICATION_REQUIRED','ACCOUNT_CHANGED','UPLOAD_UNAVAILABLE','CONTENT_REJECTED','CARE_PAYMENT_REQUIRED','CARE_PAYMENT_UNAVAILABLE','CARE_CANCELLATION_REQUIRED','IDEMPOTENCY_CONFLICT'];
const methods={
 ...carePhotos.methods,
 ...finance.methods,
 toggleCareDocument:careDocs.toggleCareDocument,
 toggleCareTerms(){if(!this.data.busy)s.safe(this,{careTermsExpanded:!this.data.careTermsExpanded});},
 careCheck(e){if(this.data.busy||this.data.careLocked)return;const {field,id}=e.currentTarget.dataset;if(field==='task'){const values=this.data.careChosen;const chosen=values.includes(id)?values.filter(v=>v!==id):values.concat(id);s.safe(this,{careChosen:chosen,careTaskSelected:Object.fromEntries(chosen.map(id=>[id,true]))});}else s.safe(this,{careExit:{...this.data.careExit,[id]:!this.data.careExit[id]}});},
 careInput(e){if(this.data.busy||this.data.careLocked)return;s.safe(this,{careNote:e.detail.value});},
 careCategory(e){if(!this.data.busy&&!this.data.careLocked)s.safe(this,{careCategory:e.currentTarget.dataset.id});},
 careOutcome(e){if(!this.data.busy&&!this.data.careLocked)s.safe(this,{careInterrupted:e.currentTarget.dataset.id==='interrupted'});},
 openCarePanel(e){if(this.data.busy||this.data.careLocked||!['finish','incident'].includes(e.currentTarget.dataset.id))return;this._careVersion=this.data.item.careService&&this.data.item.careService.version;s.safe(this,{carePanel:e.currentTarget.dataset.id,careChosen:[],careTaskSelected:{},careExit:{},careCategory:'',careNote:'',careInterrupted:false,careError:''});},
 cancelCarePanel(){if(!this.data.busy&&!this.data.careLocked)s.safe(this,{carePanel:'',careError:''});},
 startCare(){return s.action(this,async()=>{const version=this.data.item.careService.version,visit=this.data.careNext;if(!await s.confirm('已到达并核对现场？','请确认实际服务人员、宠物和入户安排与发布的服务内容一致。本操作仅记录本人确认，不代表定位核验。','记录到达'))return;await this.runCare('startCareVisit',{version,visit,accepted:true,requestId:m.requestId()});});},
 confirmCareCompletion(){const item=this.data.item;if(this.data.busy||this.data.careLocked||!this.data.careDone||!item.isParticipant||item.status!=='matched'||item.careBlocked||(item.isOwner?item.ownerConfirmed:item.applicantConfirmed))return;return this.careRequest('confirmMarketCompletion',{version:item.careService.version,revision:item.careRevision||0,accepted:true});},
 submitCarePanel(){const p=this.data.carePanel;if(p==='incident')return this.careRequest('reportCareIncident',{category:this.data.careCategory,note:this.data.careNote,requestId:m.requestId()});if(p==='finish')return this.careRequest('finishCareVisit',{version:this._careVersion,visit:this.data.careActive.number,photoTickets:this.data.carePhotoTickets.slice(),tasks:this.data.careChosen,exit:this.data.careExit,note:this.data.careNote,outcome:this.data.careInterrupted?'interrupted':'done',requestId:m.requestId()});},
 careRequest(action,p){return s.action(this,()=>this.runCare(action,p));},
 retryCare(){return s.action(this,()=>this.runCare());},
 async runCare(action,p){
  if(!this._careAttempt)this._careAttempt={action,payload:JSON.parse(JSON.stringify({id:this.id,...p})),owner:this._careOwner};s.safe(this,{careLocked:true,careError:''});
  try{const a=this._careAttempt,boot=await s.api.call('bootstrap');if(this._closed)return;if(boot.user.id!==a.owner)throw Object.assign(new Error('账号已变化，请重新进入任务'),{code:'ACCOUNT_CHANGED'});const result=await s.api.call(a.action,a.payload);if(!result.item||!result.item.id)throw new Error('提交结果待确认，请重试');if(a.action==='finishCareVisit')carePhotos.clear(this);this._careAttempt=null;s.safe(this,{careLocked:false,carePanel:'',careError:''});await this.refresh();}
  catch(error){if(editable.includes(error.code)){this._careAttempt=null;s.safe(this,{careLocked:false});}s.safe(this,{careError:error.message||'结果待确认，请重试本次操作'});}
 }
};
module.exports={present,methods,data:{...finance.data,...carePhotos.data,careVisible:false,careTermsExpanded:false,careExits:options(care.exits),careCategories:options(care.categories),carePanel:'',careChosen:[],careTaskSelected:{},careExit:{},careCategory:'',careNote:'',careInterrupted:false,careLocked:false,careError:''}};
