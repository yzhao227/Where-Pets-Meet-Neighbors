const s=require('../_shared');
const m=require('../../services/market-view');
const location=require('../../services/nearby-location');
function navigationSize() {
  try {
    const info = typeof wx.getWindowInfo === 'function' ? wx.getWindowInfo() : typeof wx.getSystemInfoSync === 'function' ? wx.getSystemInfoSync() : {};
    const statusBarHeight = Number.isFinite(info.statusBarHeight) ? Math.max(0, Math.min(100, info.statusBarHeight)) : 0;
    const capsule = typeof wx.getMenuButtonBoundingClientRect === 'function' ? wx.getMenuButtonBoundingClientRect() : null;
    const row = capsule && capsule.top >= statusBarHeight && capsule.height > 0 ? capsule.height + 2 * (capsule.top - statusBarHeight) : 44;
    const inset = capsule && Number.isFinite(info.windowWidth) && capsule.left > info.windowWidth / 2 ? info.windowWidth - capsule.left + 8 : 96;
    return { statusBarHeight, navigationHeight: Math.max(44, Math.min(64, row)), navigationInset: Math.max(80, Math.min(120, inset)) };
  } catch (_) { return { statusBarHeight: 0, navigationHeight: 44, navigationInset: 96 }; }
}
function decorate(row){const result=m.decorate(row),distance=location.distanceFor(row.point);return {...result,distanceText:distance?'距'+distance.referenceLabel+'直线 '+distance.label:''};}
s.register({
 data:{statusBarHeight:0,navigationHeight:44,navigationInset:96,loading:true,error:'',busy:false,kind:'adoption',tabs:m.kinds,section:m.kinds[0],items:[],nextCursor:null,moreBusy:false,query:'',city:'',filter:'',searchOpen:false,mode:'',careEnabled:false},
 onLoad(){s.safe(this,navigationSize());return this.refresh();},onResize(){s.safe(this,navigationSize());},onShow(){if(this._loaded)return this.refresh();},onPullDownRefresh(){return this.refresh();},onReachBottom(){return this.loadMore();},
 params(){return {kind:this.data.kind,query:this.data.query,city:this.data.city,...(this.data.kind==='adoption'?{petType:this.data.filter}:this.data.kind==='care'?{serviceType:this.data.filter}:{})};},
 refresh(){const params=this.params();return s.load(this,async()=>{const [result,boot]=await Promise.all([s.api.call('listMarket',params),s.api.call('bootstrap')]);return {items:result.items.map(decorate),nextCursor:result.nextCursor,mode:boot.mode,careEnabled:result.careEnabled};});},
 loadMore(){return s.more(this,{key:'items',request:cursor=>s.api.call('listMarket',{...this.params(),cursor}),decorate});},
 selectTab(e){const section=m.kinds.find(k=>k.id===e.currentTarget.dataset.id);if(!section||section.id===this.data.kind)return;s.safe(this,{kind:section.id,section,filter:'',query:'',items:[]});return this.refresh();},
 filter(e){s.safe(this,{filter:e.currentTarget.dataset.id});return this.refresh();},
 toggleSearch(){s.safe(this,{searchOpen:!this.data.searchOpen});},
 input(e){const key=e.currentTarget.dataset.field;if(['query','city'].includes(key))s.safe(this,{[key]:e.detail.value});},
 search(){return this.refresh();},
 reference(){return s.action(this,async()=>{const options=['使用当前位置','在地图上选择参照'];if(location.getReference())options.push('清除距离参照');const choice=await s.choose(options);if(choice<0)return;if(choice===2)location.clearReference();else await (choice===0?location.locate():location.chooseReference());await this.refresh();});},
 publish(){s.go('/market/pages/compose/index?kind='+this.data.kind);},
 mine(){s.go('/market/pages/mine/index');},
 carer(){s.go('/market/pages/mine/index?carer=1');},
 open(e){s.go('/market/pages/detail/index?id='+encodeURIComponent(e.currentTarget.dataset.id));}
});
