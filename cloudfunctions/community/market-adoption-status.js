'use strict';
const options=[{id:'available',name:'待领养'},{id:'processing',name:'领养中'},{id:'adopted',name:'已领养'}];
function stage(row){
 if(row.kind!=='adoption')return '';
 if(row.status==='open')return 'available';
 if(['invited','matched','followup'].includes(row.status))return 'processing';
 return row.status==='completed'?'adopted':'';
}
function canViewDetail(row,ctx){
 return !['processing','adopted'].includes(stage(row))||row.ownerId===ctx.userId||row.selectedId===ctx.userId||ctx.isAdmin===true||(row.applications||[]).some(a=>a.userId===ctx.userId);
}
module.exports={options,stage,canViewDetail};
