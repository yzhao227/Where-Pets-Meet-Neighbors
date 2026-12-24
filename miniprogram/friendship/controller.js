const s = require('../pages/_shared');
const pets = require('../data/pets');
const preferences = require('../data/pet-friend-preferences');
const { TRAITS } = require('../services/pet-friendship');
const options = {
  socialStyle: preferences.SOCIAL,
  size: [['small','小体型'],['medium','中体型'],['large','大体型'],['unknown','暂不确定']],
  energy: [['low','悠闲型'],['medium','适中'],['high','活力满满']],
  meeting: [['outdoor','一起出门'],['online','先在线认识']],
  type: [['dog','狗狗'],['cat','猫咪'],['rabbit','兔兔'],['small-mammal','小型哺乳动物'],['bird','鸟类'],['fish','鱼类'],['reptile','爬行动物'],['amphibian','两栖动物'],['invertebrate','无脊椎动物'],['other','其他']],
  age: [['young','1岁以下'],['adult','1–6岁'],['senior','7岁及以上']]
};
const labels = {socialStyle:'与其他宠物相处',size:'体型',energy:'活跃程度',meeting:'相处方式',type:'宠物种类',age:'年龄',district:'公开区域'};
const petIdentity = card => [pets.SEXES.find(x=>x.id===card.sex)?.name || '性别未填写',pets.NEUTER_STATES.find(x=>x.id===card.neuter)?.name || '绝育情况未填写'].join(' · ');
const decorate = card => ({...card,identityLabel:petIdentity(card),socialLabel:preferences.SOCIAL.find(x=>x[0]===card.socialStyle&&x[0]!=='unknown')?.[1]||'尚未填写',preferenceDetails:preferences.BASIC_GROUPS.map(group=>({key:group.key,label:group.label,value:group.choices.filter(x=>(card[group.key]||[]).includes(x[0])).map(x=>x[1]).join('、')||(group.key==='availableTimes'?'暂未填写':'不限')})),typeLabel:(options.type.find(x=>x[0]===card.type)||['','宠物'])[1],meetingLabel:(options.meeting.find(x=>x[0]===card.meeting)||['',''])[1]});
module.exports = {
  data: {imageReady:false,preloadPhotos:[],canTrial:true,trial:false,trialLikes:0,detailCard:null,trialFriendDetails:false,daily:null,dailySummary:'',emptyTitle:'',emptyNote:'',loading:true,busy:false,error:'',pets:[],selectedPetId:'',own:null,items:[],card:null,matches:[],filters:{},filterCount:0,sheet:'',swipeChoice:'',dragX:0,dragAngle:0,dragLabel:'',imageFailed:false,matched:null},
  onShow() { this._hidden=false; return this.refresh(); },
  onHide() { this._hidden=true; this._epoch=(this._epoch||0)+1; this._gesture=null; s.safe(this,{sheet:'',matched:null,swipeChoice:'',dragX:0,dragAngle:0,dragLabel:''}); },
  onUnload() { this.discardTrial(); this._epoch=(this._epoch||0)+1; this._gesture=null; },
  alive(epoch) { return !this._closed&&!this._hidden&&this._epoch===epoch; },
  startTrial() {
    if(!this.data.canTrial||this.data.busy||this._hidden||this._closed)return;
    if(!this.data.trial)this._trialBefore={...this.data};
    this._epoch=(this._epoch||0)+1;this._gesture=null;this._choiceUntil=0;
    this._trial=require('./trial').cards().map(decorate);
    s.safe(this,{trial:true,trialLikes:0,detailCard:null,trialFriendDetails:false,loading:false,error:'',sheet:'',matched:null,pets:[{id:'trial',name:'体验宠物'}],selectedPetId:'trial',own:{name:'体验宠物',enabled:true,version:'trial'},matches:[],daily:null,items:this._trial,preloadPhotos:this._trial.slice(1,3).map(card=>card.photo),card:this._trial[0]||null,imageReady:this.photoReady(this._trial[0]),imageFailed:false,swipeChoice:'',dragX:0,dragAngle:0,dragLabel:'',emptyTitle:'本轮 5 只宠物已看完',emptyNote:'还想继续？可以再体验一次，也可以添加自己的宠物资料。'});
  },
  discardTrial() {
    if(!this.data.trial)return;
    const before=this._trialBefore;this._trial=null;this._trialBefore=null;this._choiceUntil=0;
    s.safe(this,{...before,trial:false,trialLikes:0});
  },
  joinFromTrial() {
    if(!this.data.trial||this.data.busy||this._hidden||this._closed)return;
    s.go('/pages/profile/index?section=pets');
  },
  exitTrial() { if(this.data.busy)return;this.discardTrial();return this.refresh(); },
  async refresh() {
    if(this.data.trial)return;
    const epoch=this._epoch=(this._epoch||0)+1; this._gesture=null;
    const filters=preferences.basicFilters(this.data.filters);
    s.safe(this,{filters,filterCount:Object.keys(filters).length,preloadPhotos:require('./trial').peek().slice(0,2).map(card=>card.photo),loading:true,error:'',swipeChoice:'',dragX:0,dragAngle:0,dragLabel:''});
    try {
      const boot=await s.api.call('bootstrap');
      if(!this.alive(epoch))return;
      if(boot.mode!=='demo')throw Error('宠物交友正在准备中，线上服务暂未开放');
      const ownPets=pets.list(boot.user);
      const petId=ownPets.some(x=>x.id===this.data.selectedPetId)?this.data.selectedPetId:ownPets[0]?.id;
      if(!petId){s.safe(this,{loading:false,pets:[],own:null,card:null,items:[],matches:[],daily:null,dailySummary:''});return;}
      const hub=await s.api.call('getPetFriendHub',{petId,filters:this.data.filters});
      if(!this.alive(epoch))return;
      const day=hub.daily,filtered=day&&day.remaining>0;
      const emptyTitle=day?.exhausted?'今天的20位小伙伴已看完':filtered?'当前筛选下没有小伙伴':'今天暂时没有新的推荐';
      const emptyNote=day?.exhausted?'明天再来认识新的小伙伴，也可以查看已互选的新朋友。':filtered?'试试放宽筛选，筛选只在今日推荐中进行。':'候选不足20位时按实际数量推荐，已选择的宠物不再重复。';
      s.safe(this,{daily:null,dailySummary:day?'今日推荐 '+day.total+' 位 · 待认识 '+day.remaining+' 位':'',emptyTitle,emptyNote,...hub,preloadPhotos:hub.items.slice(1,3).map(card=>card.photo),items:hub.items.map(decorate),matches:hub.matches.map(decorate),card:hub.items[0]?decorate(hub.items[0]):null,loading:false,imageReady:this.photoReady(hub.items[0]),imageFailed:false});
    } catch(error) { if(this.alive(epoch))s.safe(this,{loading:false,error:error.message||'暂时无法读取，请重试',card:null}); }
  },
  async selectPet() {
    if(this.data.trial)return;
    if(this.data.busy||this.data.loading)return;
    const epoch=this._epoch;const index=await s.choose(this.data.pets.map(x=>x.name));
    if(index<0||!this.alive(epoch))return;
    s.safe(this,{selectedPetId:this.data.pets[index].id,sheet:'',matched:null});return this.refresh();
  },
  editPet(){
    if(this.data.trial)return;
    const epoch=this._epoch;
    return s.action(this,async()=>{const boot=await s.api.call('bootstrap');if(!this.alive(epoch))return;
      if(!['demo_verified','phone_verified'].includes(boot.user?.verification?.status))throw Object.assign(Error('请先完成身份核验，再添加宠物资料'),{code:'VERIFICATION_REQUIRED'});
      s.go('/pages/profile/index?section=pets');
    });
  },
  showSettings(){
    if(this.data.trial)return;
    if(this.data.busy||this.data.loading||!this.data.own)return;
    const own=this.data.own;
    const draft={city:'',district:'',size:'unknown',energy:'medium',meeting:'outdoor',traits:[],note:'',...own,...preferences.defaults(own)};
    s.safe(this,{draft,ownIdentity:petIdentity(own),sheet:'settings'});this.updateGroups();
  },
  updateGroups(){
    const filter=this.data.sheet==='filters',values=filter?this.data.filterDraft:this.data.draft;
    const keys=filter?preferences.FILTER_KEYS:['size','energy','meeting','socialStyle'];
    s.safe(this,{groups:keys.map(key=>({key,label:labels[key],choices:(filter?[['','不限']]:[]).concat(key==='district'?(this.data.districts||[]).map(x=>[x,x]):options[key]).map(([value,label])=>({value,label,selected:(values[key]||'')===value}))})),preferenceGroups:filter?[]:preferences.BASIC_GROUPS.map(group=>({...group,choices:[['',group.key==='availableTimes'?'暂不填写':'不限']].concat(group.choices).map(([value,label])=>({value,label,selected:value?(values[group.key]||[]).includes(value):!(values[group.key]||[]).length}))})),traits:TRAITS.map(label=>({label,selected:(values.traits||[]).includes(label)}))});
  },
  changeField(e){if(this.data.busy)return;const key=e.currentTarget.dataset.key;if(!['city','district','note'].includes(key))return;s.safe(this,{draft:{...this.data.draft,[key]:e.detail.value}});},
  toggleEnabled(){if(!this.data.busy)s.safe(this,{draft:{...this.data.draft,enabled:!this.data.draft.enabled}});},
  pickOption(e){if(this.data.busy)return;const {key,value}=e.currentTarget.dataset;const field=this.data.sheet==='filters'?'filterDraft':'draft';s.safe(this,{[field]:{...this.data[field],[key]:value}});this.updateGroups();},
  pickPreference(e){
    if(this.data.busy||this.data.sheet!=='settings')return;
    const {key,value}=e.currentTarget.dataset,group=preferences.BASIC_GROUPS.find(x=>x.key===key);
    if(!group||value&&!group.choices.some(x=>x[0]===value))return;
    let selected=(this.data.draft[key]||[]).slice();
    selected=!value?[]:selected.includes(value)?selected.filter(x=>x!==value):selected.concat(value);
    s.safe(this,{draft:{...this.data.draft,[key]:selected}});this.updateGroups();
  },
  pickTrait(e){if(this.data.busy)return;const value=e.currentTarget.dataset.value,traits=this.data.draft.traits.slice();const i=traits.indexOf(value);if(i>=0)traits.splice(i,1);else if(traits.length<4)traits.push(value);else return s.toast('最多选4个性格标签');s.safe(this,{draft:{...this.data.draft,traits}});this.updateGroups();},
  submitSheet(){return this.data.sheet==='settings'?this.saveSettings():this.applyFilters();},
  saveSettings(){if(this.data.trial)return;return s.action(this,async()=>{const epoch=this._epoch;await s.api.call('savePetFriendCard',{...this.data.draft,petId:this.data.selectedPetId,expectedRevision:this.data.draft.revision});if(!this.alive(epoch))return;s.safe(this,{sheet:''});await this.refresh();});},
  showFilters(){
    if(this.data.trial)return;if(this.data.busy||this.data.loading)return;s.safe(this,{sheet:'filters',filterDraft:preferences.basicFilters(this.data.filters)});this.updateGroups();},
  applyFilters(){if(this.data.busy)return;const filters=preferences.basicFilters(this.data.filterDraft);s.safe(this,{filters,filterCount:Object.values(filters).filter(Boolean).length,sheet:''});return this.refresh();},
  resetFilters(){if(this.data.busy)return;s.safe(this,{filterDraft:{}});this.updateGroups();},
  closeSheet(){if(!this.data.busy)s.safe(this,{sheet:'',matched:null});},
  noop(){},
  showMatches(){
    if(!this.data.busy&&!this.data.loading)s.safe(this,{sheet:'matches'});},
  showDetails(){if(this.data.card&&!this.data.busy&&!this.data.loading&&Date.now()>(this._suppressTapUntil||0))s.safe(this,{sheet:'details',detailCard:this.data.card,trialFriendDetails:false});},
  photoReady(card){return !!card?.photo&&card.photo===this.data.card?.photo&&this.data.imageReady===true;},
  imageLoaded(e){
    if(e?.currentTarget?.dataset?.photo===this.data.card?.photo&&!this.data.imageReady)s.safe(this,{imageReady:true,imageFailed:false});
  },
  imageError(e){if(e?.currentTarget?.dataset?.photo===this.data.card?.photo)s.safe(this,{imageReady:false,imageFailed:true});},
  skip(){return this.choose('skip');},
  like(){return this.choose('like');},
  choose(choice){
    if(this.data.loading||this.data.busy||this.data.sheet||!this.data.card||Date.now()<(this._choiceUntil||0))return;
    const card=this.data.card,petId=this.data.selectedPetId,epoch=this._epoch;
    return s.action(this,async()=>{
      s.safe(this,{swipeChoice:choice,dragLabel:choice==='like'?'💘':'💔'});
      try {
        await new Promise(resolve=>setTimeout(resolve,320));
        if(!this.alive(epoch))return;
        if(this.data.trial){
          this._trial=this._trial.slice(1);this._choiceUntil=Date.now()+400;
          s.safe(this,{matches:choice==='like'?this.data.matches.concat(card):this.data.matches,trialLikes:this.data.trialLikes+(choice==='like'?1:0),items:this._trial,preloadPhotos:this._trial.slice(1,3).map(card=>card.photo),card:this._trial[0]||null,imageReady:this.photoReady(this._trial[0]),imageFailed:false});return;
        }
        const result=await s.api.call('choosePetFriend',{petId,targetUserId:card.ownerId,targetPetId:card.petId,fromVersion:this.data.own.version,toVersion:card.version,choice,recommendationDay:this.data.daily?.day}).catch(async error=>{if(this.alive(epoch)&&['DAILY_BATCH_CHANGED','DAILY_RECOMMENDATION_REQUIRED'].includes(error.code))await this.refresh();throw error;});
        this._choiceUntil=Date.now()+400;
        if(!this.alive(epoch))return;
        await this.refresh();
        if(!this._hidden&&!this._closed&&this.data.selectedPetId===petId&&result.matched)s.safe(this,{matched:card,sheet:'matched'});
      } finally { if(this.alive(epoch))this.resetDrag(); }
    });
  },
  backToTrialFriends(){if(this.data.trial&&!this.data.busy)s.safe(this,{sheet:'matches',detailCard:null,trialFriendDetails:false});},
  chat(e){
    if(this.data.trial){
      if(this.data.busy)return;
      const data=e?.currentTarget?.dataset;
      const target=data&&this.data.matches.find(x=>x.petId===data.pet&&x.ownerId===data.owner);
      if(target)s.safe(this,{sheet:'details',detailCard:target,trialFriendDetails:true});
      return;
    }
    const target=this.data.matched||this.data.matches.find(x=>x.petId===e.currentTarget.dataset.pet&&x.ownerId===e.currentTarget.dataset.owner);
    if(!target)return;
    return s.action(this,async()=>{const epoch=this._epoch;const result=await s.api.call('openPetFriendChat',{petId:this.data.selectedPetId,targetUserId:target.ownerId,targetPetId:target.petId});if(this.alive(epoch)){s.safe(this,{sheet:'',matched:null});s.go('/social/pages/chat/index?id='+encodeURIComponent(result.conversation.id));}});
  },
  touchStart(e){if(this.data.loading||this.data.busy||this.data.sheet||!this.data.card||e.touches.length!==1)return;const p=e.touches[0];this._gesture={x:p.clientX,y:p.clientY,dx:0,dy:0,epoch:this._epoch};},
  touchMove(e){const g=this._gesture;if(!g||e.touches.length!==1)return this.touchCancel();const p=e.touches[0];g.dx=p.clientX-g.x;g.dy=p.clientY-g.y;if(g.vertical)return;if(Math.abs(g.dy)>12&&Math.abs(g.dy)>Math.abs(g.dx)){g.vertical=true;return this.resetDrag();}if(Math.abs(g.dx)>Math.abs(g.dy)*1.3)s.safe(this,{dragX:g.dx,dragAngle:Math.max(-12,Math.min(12,g.dx/18)),dragLabel:Math.abs(g.dx)>40?(g.dx>0?'💘':'💔'):''});},
  touchEnd(e){const g=this._gesture;if(!g)return;this._gesture=null;const p=e.changedTouches&&e.changedTouches[0];if(p){g.dx=p.clientX-g.x;g.dy=p.clientY-g.y;}if(Math.abs(g.dx)>12||Math.abs(g.dy)>12)this._suppressTapUntil=Date.now()+400;if(!g.vertical&&this.alive(g.epoch)&&Math.abs(g.dx)>=70&&Math.abs(g.dx)>Math.abs(g.dy)*1.3)return this.choose(g.dx>0?'like':'skip');this.resetDrag();},
  resetDrag(){if(this.data.swipeChoice||this.data.dragX||this.data.dragAngle||this.data.dragLabel)s.safe(this,{swipeChoice:'',dragX:0,dragAngle:0,dragLabel:''});},
  touchCancel(){this._gesture=null;this.resetDrag();}
};
