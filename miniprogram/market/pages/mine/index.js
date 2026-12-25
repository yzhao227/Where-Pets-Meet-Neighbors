const s=require('../../../pages/_shared');const m=require('../../../services/market-view');
const carerUI=require('../../carer-form');
const careStatus=require('../../../services/care-status');
const kindOptions=[{id:'',name:'全部业务'},...m.kinds];
const careStatusOptions=[{id:'',name:'全部状态'},...careStatus.options];
s.register({
 data:{kind:'',careStage:'',kindOptions,careStatusOptions,kindIndex:0,careStageIndex:0,...carerUI.data,loading:true,error:'',busy:false,role:'published',items:[],nextCursor:null,moreBusy:false,mode:'',isAdmin:false,carer:null,carerText:'',careEnabled:false,carerOpen:false,appealId:'',appealNote:''},
 onLoad(options){const kindIndex=Math.max(0,kindOptions.findIndex(k=>k.id===options.kind));s.safe(this,{carerOpen:options.carer==='1',kind:kindOptions[kindIndex].id,kindIndex});return this.refresh();},onShow(){if(this._loaded)return this.refresh();},onPullDownRefresh(){return this.refresh();},onReachBottom(){return this.loadMore();},
 refresh(){const role=this.data.role,params=this.historyParams();return s.load(this,async()=>{const [result,boot,profile]=await Promise.all([s.api.call(role==='tasks'?'listMarketTasks':'listMyMarket',params),s.api.call('bootstrap'),s.api.call('getMarketCarer')]);return {items:role==='tasks'?result.items:result.items.map(m.decorate),nextCursor:result.nextCursor,mode:boot.mode,isAdmin:boot.user.isAdmin===true,...carerUI.present(this,profile.carer,boot),careEnabled:profile.careEnabled};});},
 loadMore(){return s.more(this,{key:'items',request:cursor=>s.api.call(this.data.role==='tasks'?'listMarketTasks':'listMyMarket',{...this.historyParams(),cursor}),decorate:this.data.role==='tasks'?x=>x:m.decorate});},
 historyParams(){return {role:this.data.role,...(['published','applied'].includes(this.data.role)?{kind:this.data.kind,careStage:this.data.kind==='care'?this.data.careStage:''}:{})};},
 chooseHistoryKind(e){const i=Number(e.detail.value);if(!kindOptions[i])return;s.safe(this,{kind:kindOptions[i].id,kindIndex:i,careStage:'',careStageIndex:0,items:[],nextCursor:null});return this.refresh();},
 chooseHistoryStatus(e){const i=Number(e.detail.value);if(this.data.kind!=='care'||!careStatusOptions[i])return;s.safe(this,{careStage:careStatusOptions[i].id,careStageIndex:i,items:[],nextCursor:null});return this.refresh();},
 select(e){s.safe(this,{role:e.currentTarget.dataset.id,items:[],nextCursor:null});return this.refresh();},open(e){if(this.data.role==='feedback')return;s.go('/market/pages/detail/index?id='+encodeURIComponent(e.currentTarget.dataset.listingId||e.currentTarget.dataset.id));},manage(){s.go('/market/pages/manage/index');},
 chooseAppeal(e){s.safe(this,{appealId:e.currentTarget.dataset.id,appealNote:''});},appealInput(e){s.safe(this,{appealNote:e.detail.value});},submitAppeal(){return s.action(this,async()=>{await s.api.call('appealMarketFeedback',{id:this.data.appealId,note:this.data.appealNote});s.safe(this,{appealId:'',appealNote:''});await this.refresh();});},
 toggleCarer(){s.safe(this,{carerOpen:!this.data.carerOpen});},
 ...carerUI.methods
});
