const api = require('../services/api');
const choices = require('../data/publish-choices');
const tabs = [
  { id: 'home', text: '首页', route: 'pages/community/index', icon: 'community' },
  { id: 'market', text: '爱心岛', route: 'pages/market/index', icon: 'market' },
  { id: 'publish', action: true },
  { id: 'messages', text: '消息', route: 'pages/messages/index', icon: 'messages' },
  { id: 'me', text: '我的', route: 'pages/me/index', icon: 'me' }
];
Component({
  options: { styleIsolation: 'isolated' },
  data: { tabs, choices: choices.filter(x=>x.id!=='carer'), selected: 'pages/community/index', visible: false, entered: false, careEnabled: false },
  lifetimes: {
    attached() { this._alive = true; const pages = getCurrentPages(); this.syncRoute(pages[pages.length - 1]?.route || 'pages/community/index'); },
    detached() { this._alive = false; this._version = (this._version || 0) + 1; clearTimeout(this._enterTimer); clearTimeout(this._closeTimer); }
  },
  pageLifetimes: {
    hide() { this.closePublish(true); },
    show() { const pages=getCurrentPages(); this.syncRoute(pages[pages.length-1]?.route || this.data.selected); }
  },
  methods: {
    syncRoute(route) { if (!this._alive) return; this.closePublish(true); if (tabs.some(x=>x.route===route)) this.setData({ selected: route }); },
    async togglePublish() {
      if (!this._alive || this._navigating) return;
      if (this.data.visible && !this._closing) return this.closePublish();
      if (typeof wx.hideKeyboard === 'function') wx.hideKeyboard();
      clearTimeout(this._enterTimer); clearTimeout(this._closeTimer); this._closing = false;
      const version=this._version=(this._version||0)+1;
      this.setData({visible:true,entered:false,careEnabled:false,choices:choices.filter(x=>x.id!=='carer')});
      this._enterTimer=setTimeout(()=>{if(this._alive&&version===this._version)this.setData({entered:true});},20);
      try { const result=await api.call('getMarketCarer'); if(this._alive&&version===this._version&&this.data.visible&&result.careEnabled===true)this.setData({careEnabled:true,choices}); }
      catch (_) { /* Public choices remain usable; unavailable care applications stay hidden. */ }
    },
    closePublish(immediate) {
      this._version=(this._version||0)+1; clearTimeout(this._enterTimer); clearTimeout(this._closeTimer);
      if (!this._alive) return;
      if (immediate===true || !this.data.visible) { this._closing=false; this.setData({visible:false,entered:false,careEnabled:false}); return; }
      this._closing=true; this.setData({entered:false});
      this._closeTimer=setTimeout(()=>{if(this._alive){this._closing=false;this.setData({visible:false,careEnabled:false});}},180);
    },
    switchTab(e) {
      if (!this._alive || this._navigating || this.data.visible) return;
      const tab=tabs.find(x=>x.id===e.currentTarget.dataset.id&&!x.action);
      if(!tab||tab.route===this.data.selected)return;
      this._navigating=true;
      wx.switchTab({url:'/'+tab.route,fail:()=>wx.showToast({title:'暂时无法切换，请重试',icon:'none'}),complete:()=>{this._navigating=false;}});
    },
    choosePublish(e) {
      if(!this._alive||!this.data.visible||!this.data.entered||this._closing||this._navigating)return;
      const choice=this.data.choices.find(x=>x.id===e.currentTarget.dataset.id);
      if(!choice)return;
      this._navigating=true; this.closePublish(true);
      wx.navigateTo({url:choice.url,fail:()=>wx.showToast({title:'编辑页暂时无法打开，请重试',icon:'none'}),complete:()=>{this._navigating=false;}});
    },
    stopTouch() {}
  }
});
