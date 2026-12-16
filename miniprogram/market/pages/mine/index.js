const s=require('../../../pages/_shared');const m=require('../../../services/market-view');
const carerUI=require('../../carer-form');
s.register({
 data:{...carerUI.data,loading:true,error:'',busy:false,role:'published',items:[],nextCursor:null,moreBusy:false,mode:'',isAdmin:false,carer:null,carerText:'',careEnabled:false,carerOpen:false,appealId:'',appealNote:''},
 onLoad(options){s.safe(this,{carerOpen:options.carer==='1'});return this.refresh();},onShow(){if(this._loaded)return this.refresh();},onPullDownRefresh(){return this.refresh();},onReachBottom(){return this.loadMore();},
 refresh(){return s.load(this,async()=>{const [result,boot,profile]=await Promise.all([s.api.call(this.data.role==='tasks'?'listMarketTasks':'listMyMarket',{role:this.data.role}),s.api.call('bootstrap'),s.api.call('getMarketCarer')]);return {items:this.data.role==='tasks'?result.items:result.items.map(m.decorate),nextCursor:result.nextCursor,mode:boot.mode,isAdmin:boot.user.isAdmin===true,...carerUI.present(this,profile.carer,boot),careEnabled:profile.careEnabled};});},
 loadMore(){return s.more(this,{key:'items',request:cursor=>s.api.call(this.data.role==='tasks'?'listMarketTasks':'listMyMarket',{role:this.data.role,cursor}),decorate:this.data.role==='tasks'?x=>x:m.decorate});},
 select(e){s.safe(this,{role:e.currentTarget.dataset.id});return this.refresh();},open(e){if(this.data.role==='feedback')return;s.go('/market/pages/detail/index?id='+encodeURIComponent(e.currentTarget.dataset.listingId||e.currentTarget.dataset.id));},manage(){s.go('/market/pages/manage/index');},
 chooseAppeal(e){s.safe(this,{appealId:e.currentTarget.dataset.id,appealNote:''});},appealInput(e){s.safe(this,{appealNote:e.detail.value});},submitAppeal(){return s.action(this,async()=>{await s.api.call('appealMarketFeedback',{id:this.data.appealId,note:this.data.appealNote});s.safe(this,{appealId:'',appealNote:''});await this.refresh();});},
 toggleCarer(){s.safe(this,{carerOpen:!this.data.carerOpen});},
 ...carerUI.methods
});
