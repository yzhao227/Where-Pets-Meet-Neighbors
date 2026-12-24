const s = require('../_shared');
const preferences = require('../../data/pet-friend-preferences');
const singles = [
 {key:'socialStyle',label:'社交表现',choices:preferences.SOCIAL},
 {key:'size',label:'体型',choices:[['unknown','暂不确定'],['small','小体型'],['medium','中体型'],['large','大体型']]},
 {key:'energy',label:'活跃程度',choices:[['low','悠闲型'],['medium','适中'],['high','活力满满']]},
 {key:'meeting',label:'相处方式',choices:[['outdoor','一起出门'],['online','先在线认识']]}
];
const empty = () => ({city:'',district:'',size:'unknown',energy:'medium',meeting:'outdoor',traits:[],note:'',...preferences.defaults()});
const selected = (choices, predicate) => choices.map(([value,label])=>({value,label,selected:predicate(value)}));
module.exports = {
 data: {friendFieldsVisible:false,friendLoading:false,friendError:'',petFriendDraft:null,friendRevision:0,friendEnabled:false,friendSingleGroups:[],friendMultiGroups:[]},
 methods: {
  openFriendFields(id) {
   const epoch=this._friendFieldsEpoch=(this._friendFieldsEpoch||0)+1;
   const visible=!s.personalMode&&this.data.mode==='demo';
   s.safe(this,{friendFieldsVisible:visible,friendLoading:visible&&!!id,friendError:'',petFriendDraft:empty(),friendRevision:0,friendEnabled:false});
   if(!visible)return;
   this.renderFriendFields();
   if(!id)return;
   return s.api.call('getPetFriendHub',{petId:id}).then(hub=>{
    if(this._closed||this._friendFieldsEpoch!==epoch||!this.data.petEditorOpen)return;
    const own=hub.own;
    s.safe(this,{petFriendDraft:{...empty(),...own,...preferences.defaults(own)},friendRevision:own.revision,friendEnabled:own.enabled===true,friendLoading:false});
    this.renderFriendFields();
   }).catch(error=>{
    if(!this._closed&&this._friendFieldsEpoch===epoch)s.safe(this,{friendLoading:false,friendError:error.message||'交友资料读取失败，请重试'});
   });
  },
  reloadFriendFields(){if(!this.data.busy)return this.openFriendFields(this.data.editingPetId);},
  renderFriendFields(){
   const draft=this.data.petFriendDraft;
   s.safe(this,{
    friendSingleGroups:singles.map(group=>({...group,choices:selected(group.choices,value=>draft[group.key]===value)})),
    friendMultiGroups:preferences.BASIC_GROUPS.map(group=>({...group,choices:selected([['',group.key==='availableTimes'?'暂不填写':'不限']].concat(group.choices),value=>value?(draft[group.key]||[]).includes(value):!(draft[group.key]||[]).length)}))
   });
  },
  inputFriendField(e){
   const key=e.currentTarget.dataset.key;
   if(!this.data.busy&&!this.data.friendLoading&&!this.data.friendError&&['city','district'].includes(key))s.safe(this,{petFriendDraft:{...this.data.petFriendDraft,[key]:e.detail.value}});
  },
  pickFriendField(e){
   if(this.data.busy||this.data.friendLoading||this.data.friendError)return;
   const {key,value}=e.currentTarget.dataset,one=singles.find(x=>x.key===key),many=preferences.BASIC_GROUPS.find(x=>x.key===key);
   if(!one&&!many)return;
   let next=value;
   if(one&&!one.choices.some(x=>x[0]===value)||many&&value&&!many.choices.some(x=>x[0]===value))return;
   if(many){const old=this.data.petFriendDraft[key]||[];next=!value?[]:old.includes(value)?old.filter(x=>x!==value):old.concat(value);}
   s.safe(this,{petFriendDraft:{...this.data.petFriendDraft,[key]:next}});this.renderFriendFields();
  },
  petFriendPayload(){
   if(!this.data.friendFieldsVisible)return undefined;
   if(this.data.friendLoading||this.data.friendError)throw Error(this.data.friendError||'交友资料正在读取，请稍后保存');
   const draft=this.data.petFriendDraft,result={expectedRevision:this.data.friendRevision};
   for(const key of ['city','district','size','energy','meeting','traits','note','socialStyle','friendTypes','friendSexes','friendSizes','friendEnergies','availableTimes'])result[key]=draft[key];
   return result;
  }
 }
};
