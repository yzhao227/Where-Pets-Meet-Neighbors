const s=require('../../../pages/_shared');
const m=require('../../../services/market-view');
const adoptionUI=require('./_adoption');
const av=require('../../adoption-view');
const careUI=require('./_care');
const hospitalUI=require('./_hospital');
const prompts={apply:{title:'提交申请',placeholder:'介绍养宠经验、家庭意见与照顾安排；照护任务请说明服务经验和可用时间。',button:'提交申请'},record:{title:'添加服务记录',placeholder:'记录喂食、饮水、清洁、遛狗及宠物状态，不要写住宅地址或门禁。',button:'保存记录'},feedback:{title:'纠错 / 举报',placeholder:'请说明不准确、收费送养、虚假或不当信息，便于运营核实。',button:'提交反馈'},close:{title:'关闭这条信息',placeholder:'请说明关闭原因。已匹配时，关闭会结束本次交接或服务。',button:'确认关闭'},reject:{title:'退回发布',placeholder:'说明需要补充或修改的资料。',button:'确认退回'}};
function modeEligible(mode,item){return mode==='demo'&&!item.needsAdoptionUpdate;}
s.register({
 data:{...adoptionUI.data,...careUI.data,loading:true,error:'',busy:false,item:null,mode:'',isAdmin:false,careEnabled:false,intent:'',prompt:{},note:'',accepted:false,formError:'',canApply:false,canComplete:false,canRecord:false,canClose:false,canChatOwner:false},
 onLoad(options){this.id=options.id||'';return this.refresh();},onShow(){if(this._loaded)return this.refresh();},onPullDownRefresh(){return this.refresh();},
 refresh(){return s.load(this,async()=>{const [result,boot]=await Promise.all([s.api.call('getMarketListing',{id:this.id}),s.api.call('bootstrap')]);const item=av.adoptionView(m.decorate(result.item));return {...(item.kind==='adoption'?adoptionUI.restore(this,boot):{}),...careUI.present(this,item,boot),...hospitalUI.present(item),item,mode:boot.mode,isAdmin:boot.user.isAdmin===true,careEnabled:result.careEnabled,
  canApply:(item.kind!=='adoption'||modeEligible(boot.mode,item))&&item.kind!=='hospital'&&item.status==='open'&&!item.isOwner&&(!item.myApplication||item.myApplication.status==='withdrawn'||(item.kind==='adoption'&&item.myApplication.status==='not_selected'))&&(item.kind!=='care'||result.careEnabled),
  canComplete:item.kind!=='care'&&item.status==='matched'&&item.isParticipant&&!(item.isOwner?item.ownerConfirmed:item.applicantConfirmed)&&(item.kind!=='adoption'||!!item.handover),canRecord:false,
  canClose:!(item.kind==='care'&&((item.careVisits||[]).length||item.careBlocked))&&!['completed','followup','closed','rejected'].includes(item.status)&&(item.isParticipant||boot.user.isAdmin)&&!(item.kind==='adoption'&&(item.ownerConfirmed||item.applicantConfirmed||item.handover)),canChatOwner:!!item.ownerId&&item.ownerId!==boot.user.id};});},
 intent(e){if(this.data.applicationLocked)return;const intent=e.currentTarget.dataset.id;if(prompts[intent]){this._requestId=null;s.safe(this,{intent,prompt:prompts[intent],note:'',accepted:false,formError:''});}},
 cancelIntent(){if(!this.data.busy&&!this.data.applicationLocked)s.safe(this,{intent:'',formError:''});},input(e){if(this.data.applicationLocked)return;s.safe(this,{note:e.detail.value,formError:''});},consent(){if(this.data.applicationLocked)return;s.safe(this,{accepted:!this.data.accepted});},
 submit(){if(this.data.intent==='apply'&&this.data.item.kind==='adoption')return this.submitAdoptionApplication();return s.action(this,async()=>{const intent=this.data.intent,careApply=intent==='apply'&&this.data.item.kind==='care',note=careApply?'已阅读任务要求，确认可按约定时间提供照护并逐次反馈。'+this.data.note.trim():this.data.note.trim();if(note.length<(intent==='apply'?8:5)){s.safe(this,{formError:'请填写更完整的说明，至少'+(intent==='apply'?8:5)+'个字'});return;}if(intent==='apply'&&!this.data.accepted){s.safe(this,{formError:'请先确认申请约定'});return;}this._requestId=this._requestId||m.requestId();const action={apply:'applyMarket',record:'recordMarketService',feedback:'submitMarketFeedback',close:'closeMarketListing',reject:'reviewMarketListing'}[intent];const payload={id:this.id,note,...(intent==='apply'?{accepted:true,...(this.data.item.kind==='adoption'?{conditions:{...this.data.conditions,adultConfirmed:this.data.adultConfirmed}}:{})}:{}),...(['record','feedback'].includes(intent)?{requestId:this._requestId}:{}),...(intent==='reject'?{decision:'rejected'}:{})};
  try{await s.api.call(action,payload);s.safe(this,{intent:'',note:'',formError:''});this._requestId=null;s.toast(this.data.mode==='demo'?'已保存在本机':'已提交');await this.refresh();}catch(error){s.safe(this,{formError:error.message});if(error.code==='CARER_REQUIRED')s.go('/market/pages/mine/index?carer=1');else throw error;}
 });},
 select(e){const applicantId=e.currentTarget.dataset.id;return s.action(this,async()=>{if(!await s.confirm('选择这位申请人？',this.data.item.kind==='adoption'?'请先充分沟通养宠条件。邀请需对方接受，随后确认协议、实际交接与30天回访。':'请先沟通服务安排和总酬金。选定后停止接收其他申请。','确认选择'))return;await s.api.call('selectMarketApplicant',{id:this.id,applicantId});await this.refresh();});},
 rejectApplicant(e){return s.action(this,async()=>{if(!await s.confirm('婉拒这位申请人？','申请会标记为未通过，可先通过聊天说明原因。','确认婉拒'))return;await s.api.call('rejectMarketApplicant',{id:this.id,applicantId:e.currentTarget.dataset.id});await this.refresh();});},
 withdraw(){return s.action(this,async()=>{if(!await s.confirm('撤回申请？','撤回后可重新申请。','撤回'))return;await s.api.call('withdrawMarketApplication',{id:this.id});await this.refresh();});},
 complete(){return s.action(this,async()=>{if(!await s.confirm('确认已完成？',this.data.item.kind==='adoption'?'请核对页面的实际交接时间和记录。双方确认后进入回访期，满30天后由送养人确认结案。':'请在约定照护结束后确认。这里只记录完成状态，不代表已经付款。','确认完成'))return;await s.api.call('confirmMarketCompletion',{id:this.id,...(this.data.item.kind==='adoption'?{handoverVersion:this.data.item.handover.version,accepted:true}:{})});await this.refresh();});},
 approve(){return s.action(this,async()=>{if(!await s.confirm('核实并通过？',this.data.item.kind==='hospital'?'请核实医院/店名称、照片与详细地址；如填写了电话、服务范围或来源，也需核查。通过后进入公开目录。':'请核实真实性、宠物情况与发布约定。通过后进入公开列表。','核实并通过'))return;await s.api.call('reviewMarketListing',{id:this.id,decision:'approved',confirmed:true,checks:this.data.checks});await this.refresh();});},
 chat(e){return s.action(this,async()=>{const targetId=e.currentTarget.dataset.id||this.data.item.ownerId;const result=await s.api.call('openDirectChat',{targetId});s.go('/social/pages/chat/index?id='+encodeURIComponent(result.conversation.id));});},
 preview(e){s.preview(this.data.item.photos,e.currentTarget.dataset.url);},
 phone(){const phoneNumber=this.data.item.phone;if(!phoneNumber)return;if(typeof wx.makePhoneCall==='function')wx.makePhoneCall({phoneNumber,fail:()=>s.toast('未能拨号，可长按复制公开电话')});else wx.setClipboardData({data:phoneNumber,success:()=>s.toast('电话已复制，请在手机拨打')});},
 mine(){s.go('/market/pages/mine/index');},
 ...adoptionUI.methods,
 ...careUI.methods,
 ...hospitalUI.methods
});
