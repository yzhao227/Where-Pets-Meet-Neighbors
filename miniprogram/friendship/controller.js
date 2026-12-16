const s = require('../pages/_shared');
const pets = require('../data/pets');
const { TRAITS } = require('../services/pet-friendship');
const options = {
  size: [['small','小体型'],['medium','中体型'],['large','大体型'],['unknown','暂不确定']],
  energy: [['low','悠闲型'],['medium','适中'],['high','活力满满']],
  meeting: [['outdoor','一起出门'],['online','先在线认识']],
  type: [['dog','狗狗'],['cat','猫咪'],['rabbit','兔兔'],['small-mammal','小型哺乳动物'],['bird','鸟类'],['fish','鱼类'],['reptile','爬行动物'],['amphibian','两栖动物'],['invertebrate','无脊椎动物'],['other','其他']],
  age: [['young','1岁以下'],['adult','1–6岁'],['senior','7岁及以上']]
};
const labels = {size:'体型',energy:'活跃程度',meeting:'相处方式',type:'宠物种类',age:'年龄',district:'公开区域'};
const decorate = card => ({...card,typeLabel:(options.type.find(x=>x[0]===card.type)||['','宠物'])[1],meetingLabel:(options.meeting.find(x=>x[0]===card.meeting)||['',''])[1]});
module.exports = {
  data: {loading:true,busy:false,error:'',pets:[],selectedPetId:'',own:null,items:[],card:null,matches:[],undoId:'',filters:{},filterCount:0,sheet:'',dragX:0,dragAngle:0,dragLabel:'',imageFailed:false,matched:null},
  onShow() { this._hidden=false; return this.refresh(); },
  onHide() { this._hidden=true; this._epoch=(this._epoch||0)+1; this._gesture=null; s.safe(this,{sheet:'',matched:null,dragX:0,dragAngle:0,dragLabel:''}); },
  onUnload() { this._epoch=(this._epoch||0)+1; this._gesture=null; },
  alive(epoch) { return !this._closed&&!this._hidden&&this._epoch===epoch; },
  async refresh() {
    const epoch=this._epoch=(this._epoch||0)+1; this._gesture=null;
    s.safe(this,{loading:true,error:'',dragX:0,dragAngle:0,dragLabel:''});
    try {
      const boot=await s.api.call('bootstrap');
      if(!this.alive(epoch))return;
      if(boot.mode!=='demo')throw Error('宠物交友正在准备中，线上服务暂未开放');
      const ownPets=pets.list(boot.user);
      const petId=ownPets.some(x=>x.id===this.data.selectedPetId)?this.data.selectedPetId:ownPets[0]?.id;
      if(!petId){s.safe(this,{loading:false,pets:[],own:null,card:null,items:[],matches:[],undoId:''});return;}
      const hub=await s.api.call('getPetFriendHub',{petId,filters:this.data.filters});
      if(!this.alive(epoch))return;
      s.safe(this,{...hub,items:hub.items.map(decorate),matches:hub.matches.map(decorate),card:hub.items[0]?decorate(hub.items[0]):null,loading:false,imageFailed:false});
    } catch(error) { if(this.alive(epoch))s.safe(this,{loading:false,error:error.message||'暂时无法读取，请重试',card:null}); }
  },
  async selectPet() {
    if(this.data.busy||this.data.loading)return;
    const epoch=this._epoch;const index=await s.choose(this.data.pets.map(x=>x.name));
    if(index<0||!this.alive(epoch))return;
    s.safe(this,{selectedPetId:this.data.pets[index].id,sheet:'',matched:null});return this.refresh();
  },
  editPet(){
    const epoch=this._epoch;
    return s.action(this,async()=>{const boot=await s.api.call('bootstrap');if(!this.alive(epoch))return;
      if(!['demo_verified','phone_verified'].includes(boot.user?.verification?.status))throw Object.assign(Error('请先完成身份核验，再添加宠物资料'),{code:'VERIFICATION_REQUIRED'});
      s.go('/pages/profile/index?section=pets');
    });
  },
  showSettings(){
    if(this.data.busy||this.data.loading||!this.data.own)return;
    const own=this.data.own;
    const draft={city:'',district:'',size:'unknown',energy:'medium',meeting:'outdoor',traits:[],note:'',...own};
    s.safe(this,{draft,sheet:'settings'});this.updateGroups();
  },
  updateGroups(){
    const filter=this.data.sheet==='filters',values=filter?this.data.filterDraft:this.data.draft;
    const keys=filter?['district','type','size','age','energy','meeting']:['size','energy','meeting'];
    s.safe(this,{groups:keys.map(key=>({key,label:labels[key],choices:(filter?[['','不限']]:[]).concat(key==='district'?(this.data.districts||[]).map(x=>[x,x]):options[key]).map(([value,label])=>({value,label,selected:(values[key]||'')===value}))})),traits:TRAITS.map(label=>({label,selected:(values.traits||[]).includes(label)}))});
  },
  changeField(e){if(this.data.busy)return;const key=e.currentTarget.dataset.key;if(!['city','district','note'].includes(key))return;s.safe(this,{draft:{...this.data.draft,[key]:e.detail.value}});},
  toggleEnabled(){if(!this.data.busy)s.safe(this,{draft:{...this.data.draft,enabled:!this.data.draft.enabled}});},
  pickOption(e){if(this.data.busy)return;const {key,value}=e.currentTarget.dataset;const field=this.data.sheet==='filters'?'filterDraft':'draft';s.safe(this,{[field]:{...this.data[field],[key]:value}});this.updateGroups();},
  pickTrait(e){if(this.data.busy)return;const value=e.currentTarget.dataset.value,traits=this.data.draft.traits.slice();const i=traits.indexOf(value);if(i>=0)traits.splice(i,1);else if(traits.length<4)traits.push(value);else return s.toast('最多选4个性格标签');s.safe(this,{draft:{...this.data.draft,traits}});this.updateGroups();},
  submitSheet(){return this.data.sheet==='settings'?this.saveSettings():this.applyFilters();},
  saveSettings(){return s.action(this,async()=>{const epoch=this._epoch;await s.api.call('savePetFriendCard',{...this.data.draft,petId:this.data.selectedPetId,expectedRevision:this.data.draft.revision});if(!this.alive(epoch))return;s.safe(this,{sheet:''});await this.refresh();});},
  showFilters(){if(this.data.busy||this.data.loading)return;s.safe(this,{sheet:'filters',filterDraft:{...this.data.filters}});this.updateGroups();},
  applyFilters(){if(this.data.busy)return;const filters={...this.data.filterDraft};s.safe(this,{filters,filterCount:Object.values(filters).filter(Boolean).length,sheet:''});return this.refresh();},
  resetFilters(){if(this.data.busy)return;s.safe(this,{filterDraft:{}});this.updateGroups();},
  closeSheet(){if(!this.data.busy)s.safe(this,{sheet:'',matched:null});},
  noop(){},
  showMatches(){if(!this.data.busy&&!this.data.loading)s.safe(this,{sheet:'matches'});},
  showDetails(){if(this.data.card&&!this.data.busy&&!this.data.loading&&Date.now()>(this._suppressTapUntil||0))s.safe(this,{sheet:'details'});},
  imageError(){s.safe(this,{imageFailed:true});},
  skip(){return this.choose('skip');},
  like(){return this.choose('like');},
  choose(choice){
    if(this.data.loading||this.data.busy||this.data.sheet||!this.data.card||Date.now()<(this._choiceUntil||0))return;
    const card=this.data.card,petId=this.data.selectedPetId,epoch=this._epoch;
    return s.action(this,async()=>{
      const result=await s.api.call('choosePetFriend',{petId,targetUserId:card.ownerId,targetPetId:card.petId,fromVersion:this.data.own.version,toVersion:card.version,choice});
      this._choiceUntil=Date.now()+400;
      if(!this.alive(epoch))return;
      await this.refresh();
      if(!this._hidden&&!this._closed&&this.data.selectedPetId===petId&&result.matched)s.safe(this,{matched:card,sheet:'matched'});
    });
  },
  undo(){if(this.data.loading||this.data.busy||!this.data.undoId)return;return s.action(this,async()=>{const epoch=this._epoch;await s.api.call('undoPetFriendChoice',{petId:this.data.selectedPetId,choiceId:this.data.undoId});if(this.alive(epoch))await this.refresh();});},
  chat(e){
    const target=this.data.matched||this.data.matches.find(x=>x.petId===e.currentTarget.dataset.pet&&x.ownerId===e.currentTarget.dataset.owner);
    if(!target)return;
    return s.action(this,async()=>{const epoch=this._epoch;const result=await s.api.call('openPetFriendChat',{petId:this.data.selectedPetId,targetUserId:target.ownerId,targetPetId:target.petId});if(this.alive(epoch)){s.safe(this,{sheet:'',matched:null});s.go('/social/pages/chat/index?id='+encodeURIComponent(result.conversation.id));}});
  },
  touchStart(e){if(this.data.loading||this.data.busy||this.data.sheet||!this.data.card||e.touches.length!==1)return;const p=e.touches[0];this._gesture={x:p.clientX,y:p.clientY,dx:0,dy:0,epoch:this._epoch};},
  touchMove(e){const g=this._gesture;if(!g||e.touches.length!==1)return this.touchCancel();const p=e.touches[0];g.dx=p.clientX-g.x;g.dy=p.clientY-g.y;if(g.vertical)return;if(Math.abs(g.dy)>12&&Math.abs(g.dy)>Math.abs(g.dx)){g.vertical=true;return this.resetDrag();}if(Math.abs(g.dx)>Math.abs(g.dy)*1.3)s.safe(this,{dragX:g.dx,dragAngle:Math.max(-12,Math.min(12,g.dx/18)),dragLabel:Math.abs(g.dx)>40?(g.dx>0?'想认识':'暂时跳过'):''});},
  touchEnd(e){const g=this._gesture;if(!g)return;this._gesture=null;const p=e.changedTouches&&e.changedTouches[0];if(p){g.dx=p.clientX-g.x;g.dy=p.clientY-g.y;}this.resetDrag();if(Math.abs(g.dx)>12||Math.abs(g.dy)>12)this._suppressTapUntil=Date.now()+400;if(!g.vertical&&this.alive(g.epoch)&&Math.abs(g.dx)>=70&&Math.abs(g.dx)>Math.abs(g.dy)*1.3)return this.choose(g.dx>0?'like':'skip');},
  resetDrag(){s.safe(this,{dragX:0,dragAngle:0,dragLabel:''});},
  touchCancel(){this._gesture=null;this.resetDrag();}
};
