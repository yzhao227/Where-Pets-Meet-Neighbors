'use strict';
const s=require('../../../pages/_shared'),m=require('../../../services/market-view'),care=require('../../../services/care-safety');
const options=rows=>rows.map(([id,label])=>({id,label}));
const form=()=>({visits:0,access:'',camera:'',tasks:[],checks:{},note:''});
const group=(key,label,rows,multi=false)=>({key,label,multi,options:options(rows)});
const groups=[group('visits','约定服务次数',Array.from({length:10},(_,i)=>[i+1,(i+1)+'次'])),group('access','进门与交接方式',care.accesses),group('camera','服务区域摄像头',care.cameras),group('tasks','每次照护项目',care.tasks,true)];
const label=(rows,id)=>(rows.find(([key])=>key===id)||['','待选择'])[1];
function planGroups(p,service){return groups.map(g=>({...g,options:g.options.filter(o=>g.key!=='tasks'||care.allowedTasks(service).includes(o.id)).map(o=>({...o,selected:g.multi?p[g.key].includes(o.id):p[g.key]===o.id}))}));}
function present(page,item,boot){
 if(page._careOwner!==boot.user.id){page._careOwner=boot.user.id;page._careAttempt=null;page._careReset=true;}
 const p=item.carePlan,visits=item.careVisits||[],active=visits.find(v=>!v.finishedAt),next=visits.length+1,ready=p&&p.ownerAcceptedAt&&p.applicantAcceptedAt;
 const data={careVisible:item.kind==='care'&&item.isParticipant,carePlanLines:p?[['服务次数',p.visits+'次'],['交接方式',label(care.accesses,p.access)],['摄像头',label(care.cameras,p.camera)],['照护项目',p.tasks.map(id=>label(care.tasks,id)).join('、')]].map(([label,value])=>({label,value})):[],careReady:!!ready,careActive:active||null,careNext:next,careDone:!!p&&visits.length===p.visits&&visits.every(v=>v.finishedAt&&v.result.outcome==='done'),careVisitRows:visits.map(v=>({...v,timeText:new Date(v.startedAt).toLocaleString('zh-CN'),endText:v.finishedAt?new Date(v.finishedAt).toLocaleString('zh-CN'):'',resultText:v.result?v.result.tasks.map(id=>label(care.tasks,id)).join('、'):'',exitText:v.result?care.exits.map(([id,title])=>title+'：'+(v.result.exit[id]?'已确认':'未确认')).join('；'):''})),careTaskChoices:options(p?p.tasks.map(id=>[id,label(care.tasks,id)]):[])};
 if(page._careReset){Object.assign(data,{careEditing:false,careForm:form(),carePlanGroups:planGroups(form()),careLocked:false,careError:'',carePanel:'',careChosen:[],careTaskSelected:{},careExit:{},careCategory:'',careNote:'',careInterrupted:false});page._careReset=false;}
 return data;
}
const editable=['INVALID_INPUT','CARE_CHANGED','CARE_PLAN_REQUIRED','CARE_INCIDENT_OPEN','CONFLICT','FORBIDDEN','CARE_UNAVAILABLE','VERIFICATION_REQUIRED','ACCOUNT_CHANGED'];
const methods={
 editCarePlan(){if(this.data.busy||this.data.careLocked)return;const p=this.data.item.carePlan,f=p?{visits:p.visits,access:p.access,camera:p.camera,tasks:p.tasks.slice(),checks:{},note:p.note}:form();this._careVersion=p?p.version:0;s.safe(this,{careForm:f,carePlanGroups:planGroups(f,this.data.item.serviceType),careEditing:true,carePanel:'',careError:''});},
 chooseCarePlan(e){if(this.data.busy||this.data.careLocked)return;const {field,id}=e.currentTarget.dataset,g=groups.find(g=>g.key===field);if(!g)return;const value=field==='visits'?Number(id):id;if(!g.options.some(o=>o.id===value))return;const p={...this.data.careForm};p[field]=g.multi?(p[field].includes(value)?p[field].filter(v=>v!==value):p[field].concat(value)):value;s.safe(this,{careForm:p,carePlanGroups:planGroups(p,this.data.item.serviceType)});},
 careCheck(e){if(this.data.busy||this.data.careLocked)return;const {field,id}=e.currentTarget.dataset;if(field==='plan'){const f=this.data.careForm;s.safe(this,{careForm:{...f,checks:{...f.checks,[id]:!f.checks[id]}}});}else if(field==='task'){const values=this.data.careChosen;const chosen=values.includes(id)?values.filter(v=>v!==id):values.concat(id);s.safe(this,{careChosen:chosen,careTaskSelected:Object.fromEntries(chosen.map(id=>[id,true]))});}else s.safe(this,{careExit:{...this.data.careExit,[id]:!this.data.careExit[id]}});},
 careInput(e){if(this.data.busy||this.data.careLocked)return;if(e.currentTarget.dataset.field==='plan')s.safe(this,{careForm:{...this.data.careForm,note:e.detail.value}});else s.safe(this,{careNote:e.detail.value});},
 careCategory(e){if(!this.data.busy&&!this.data.careLocked)s.safe(this,{careCategory:e.currentTarget.dataset.id});},
 careOutcome(e){if(!this.data.busy&&!this.data.careLocked)s.safe(this,{careInterrupted:e.currentTarget.dataset.id==='interrupted'});},
 openCarePanel(e){if(this.data.busy||this.data.careLocked)return;this._careRevision=this.data.item.careRevision||0;this._careVersion=this.data.item.carePlan&&this.data.item.carePlan.version;s.safe(this,{carePanel:e.currentTarget.dataset.id,careEditing:false,careChosen:[],careTaskSelected:{},careExit:{},careCategory:'',careNote:'',careInterrupted:false,careError:''});},
 cancelCarePanel(){if(!this.data.busy&&!this.data.careLocked)s.safe(this,{carePanel:'',careEditing:false,careError:''});},
 saveCarePlan(){return this.careRequest('prepareCarePlan',{version:this._careVersion,plan:this.data.careForm,requestId:m.requestId()});},
 confirmCarePlan(){return s.action(this,async()=>{const version=this.data.item.carePlan.version;if(!await s.confirm('确认当前交接清单？','请先核对服务人员、服务区域、宠物情况、摄像头和紧急处置安排。修改清单后双方需重新确认。','确认清单'))return;await this.runCare('confirmCarePlan',{version,accepted:true});});},
 startCare(){return s.action(this,async()=>{const version=this.data.item.carePlan.version,visit=this.data.careNext;if(!await s.confirm('已到达并核对现场？','请确认实际服务人员、宠物和入户安排与交接清单一致。本操作仅记录本人确认，不代表定位核验。','记录到达'))return;await this.runCare('startCareVisit',{version,visit,accepted:true,requestId:m.requestId()});});},
 submitCarePanel(){const p=this.data.carePanel;if(p==='incident')return this.careRequest('reportCareIncident',{category:this.data.careCategory,note:this.data.careNote,requestId:m.requestId()});if(p==='finish')return this.careRequest('finishCareVisit',{version:this._careVersion,visit:this.data.careActive.number,tasks:this.data.careChosen,exit:this.data.careExit,note:this.data.careNote,outcome:this.data.careInterrupted?'interrupted':'done',requestId:m.requestId()});if(p==='complete')return this.careRequest('confirmMarketCompletion',{version:this._careVersion,revision:this._careRevision,checks:this.data.careExit,accepted:true});},
 careRequest(action,p){return s.action(this,()=>this.runCare(action,p));},
 retryCare(){return s.action(this,()=>this.runCare());},
 async runCare(action,p){
  if(!this._careAttempt)this._careAttempt={action,payload:JSON.parse(JSON.stringify({id:this.id,...p})),owner:this._careOwner};s.safe(this,{careLocked:true,careError:''});
  try{const a=this._careAttempt,boot=await s.api.call('bootstrap');if(this._closed)return;if(boot.user.id!==a.owner)throw Object.assign(new Error('账号已变化，请重新进入任务'),{code:'ACCOUNT_CHANGED'});const result=await s.api.call(a.action,a.payload);if(!result.item||!result.item.id)throw new Error('提交结果待确认，请重试');this._careAttempt=null;s.safe(this,{careLocked:false,careEditing:false,carePanel:'',careError:''});await this.refresh();}
  catch(error){if(editable.includes(error.code)){this._careAttempt=null;s.safe(this,{careLocked:false});}s.safe(this,{careError:error.message||'结果待确认，请重试本次操作'});}
 }
};
module.exports={present,methods,data:{careVisible:false,careForm:form(),carePlanGroups:planGroups(form()),careChecks:options(care.checks),careExits:options(care.exits),careCategories:options(care.categories),careEditing:false,carePanel:'',careChosen:[],careTaskSelected:{},careExit:{},careCategory:'',careNote:'',careInterrupted:false,careLocked:false,careError:''}};
