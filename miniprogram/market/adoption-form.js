'use strict';
// Guided inputs compile to the existing note contract; no new cloud schema.
const text=(key,label,placeholder,required=false,maxlength=120)=>({key,label,placeholder,required,maxlength,type:'text'});
const note={key:'note',label:'补充说明',placeholder:'还有什么需要对方知道？',required:false,maxlength:800,type:'textarea'};
const schemas={
 agreement:[text('schedule','交接时间','如：12月25日15:00，或待商定',true),text('place','交接地点','公共地点名称，不填住宅门牌',true),text('supplies','随附用品','如：航空箱、猫粮；没有可填“无”'),note],
 handover:[{key:'date',label:'实际交接日期',type:'date',required:true},{key:'time',label:'实际交接时间',type:'time',required:true},
  {key:'check',label:'现场核对',type:'choice',required:true,options:[{id:'same',label:'与已披露情况一致'},{id:'changed',label:'有差异'}]},
  {...text('differences','差异说明','写明变化及双方沟通结果',true,200),when:'changed'},note],
 followup:[{key:'wellbeing',label:'整体情况',type:'choice',required:true,options:[{id:'well',label:'适应良好'},{id:'adjusting',label:'仍在适应'},{id:'help',label:'需要帮助'},{id:'rehoming',label:'无法继续饲养'}]},
  {...text('food','吃喝情况','也可填写其他吃喝情况',true),suggestions:['吃喝正常','食量减少','饮水减少','暂未观察']},
  {...text('energy','精神状态','也可填写其他精神状态',true),suggestions:['精神活跃','状态平稳','精神欠佳','暂未观察']},
  note],
 cancel:[{key:'reason',label:'取消原因',type:'choice',required:true,options:[{id:'schedule',label:'时间安排变化'},{id:'conditions',label:'照护条件不合适'},{id:'mutual',label:'双方协商取消'},{id:'other',label:'其他原因'}]},note]
};
function create(kind,options={}){
 const form={guidedVersion:1,note:'',day:Number(options.day)||0,legacy:false};
 for(const field of schemas[kind]||[])form[field.key]='';
 return form;
}
function hydrate(kind,value={}){
 const result={...create(kind,{day:value.day}),...value};
 if(value.guidedVersion!==1)result.legacy=!!(typeof value.note==='string'&&value.note.trim());
 // Keep previously typed supplies visible in optional notes when restoring old drafts.
 if(kind==='handover'&&typeof result.supplies==='string'&&result.supplies.trim())result.note=[result.note,'已交接用品：'+result.supplies.trim()].filter(Boolean).join('\n');
 if(kind==='handover')delete result.supplies;
 if(kind==='followup'){
  if(typeof result.adaptation==='string'&&result.adaptation.trim())result.note=[result.note,'适应情况：'+result.adaptation.trim()].filter(Boolean).join('\n');
  delete result.adaptation;
 }
 result.guidedVersion=1;return result;
}
function fields(kind,value={}){
 return (schemas[kind]||[]).filter(f=>!f.when||value.check===f.when).map(f=>({...f,
  required:f.key==='note'?kind==='cancel'&&value.reason==='other':f.required,
  label:f.key==='note'&&value.legacy?'原有说明':f.label,
  maxlength:f.key==='note'&&value.legacy?(kind==='cancel'?500:1000):f.maxlength,
  suggestions:f.suggestions&&f.suggestions.map(label=>({id:label,label,selected:value[f.key]===label})),
  options:f.options&&f.options.map(o=>({...o,selected:value[f.key]===o.id}))
 }));
}
function validDate(date){if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return false;const d=new Date(date+'T00:00:00+08:00');return Number.isFinite(d.getTime())&&new Date(d.getTime()+8*3600000).toISOString().slice(0,10)===date;}
function build(kind,form,strict=true){
 const defs=fields(kind,form),value=k=>typeof form[k]==='string'?form[k].trim():'';
 const entered=defs.some(f=>!['note','date','time','wellbeing'].includes(f.key)&&value(f.key));
 if(form.legacy&&value('note')&&!entered){if(strict&&value('note').length>(kind==='cancel'?500:1000))throw new Error('原有说明过长，请缩短后保存');return form.note;}
 const lines=[];
 for(const field of defs){
  const raw=value(field.key),option=field.options&&field.options.find(o=>o.id===raw);
  if(strict){
   if(field.required&&!raw)throw new Error('请填写'+field.label);
   if(field.maxlength&&raw.length>field.maxlength)throw new Error(field.label+'最多'+field.maxlength+'字');
   if(field.type==='choice'&&raw&&!option)throw new Error('请选择'+field.label);
   if(field.type==='date'&&raw&&!validDate(raw))throw new Error('请选择有效的实际交接日期');
   if(field.type==='time'&&raw&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(raw))throw new Error('请选择有效的实际交接时间');
  }
  if(raw)lines.push((field.key==='note'?'补充说明':field.label)+'：'+(option?option.label:raw));
 }
 const result=lines.join('\n');if(strict&&result.length>(kind==='cancel'?500:1000))throw new Error('记录过长，请精简填写内容');return result;
}
function fromRecord(kind,note='',occurredAt){
 const form=create(kind),defs=schemas[kind]||[];let complete=true;
 for(const line of String(note).split('\n')){
  const field=defs.find(f=>line.startsWith(f.label+'：'));
  if(!field){complete=false;break;}
  const raw=line.slice(field.label.length+1),choice=field.options&&field.options.find(o=>o.label===raw);
  form[field.key]=choice?choice.id:raw;
 }
 try{if(complete&&build(kind,form)===note)return form;}catch(_){}
 const old={...form,...create(kind),legacy:!!note,note};
 if(kind==='handover'&&Number.isFinite(occurredAt)){
  const date=new Date(occurredAt+8*3600000).toISOString();old.date=date.slice(0,10);old.time=date.slice(11,16);
 }
 return old;
}
function view(kind,form){return {workflowFields:fields(kind,form),workflowPreview:build(kind,form,false)};}
module.exports={create,hydrate,fields,build,fromRecord,view};
