'use strict';
const s=require('../../../pages/_shared'),drafts=require('../../drafts');
const data={carePhotos:[],carePhotoTickets:[],carePhotoIssues:[]};
function restore(page,item,boot,active){
 const key=item.kind==='care'&&item.isParticipant&&!item.isOwner&&active?'market:'+boot.mode+':'+boot.user.id+':care-photos:'+item.id+':'+active.number:'';
 if(page._carePhotoKey===key)return {};
 page._carePhotoKey=key;
 if(!key)return {...data};
 const saved=drafts.read(key);
 return saved.error?{...data,carePhotoIssues:[saved.error]}:{...data,...saved.value};
}
function save(page){if(!page._carePhotoKey)return;const error=drafts.save(page._carePhotoKey,{carePhotos:page.data.carePhotos,carePhotoTickets:page.data.carePhotoTickets});if(error)s.safe(page,{carePhotoIssues:[error]});}
async function valid(page,key,owner){const boot=await s.api.call('bootstrap');return !page._closed&&page._carePhotoKey===key&&page._careOwner===owner&&boot.user.id===owner;}
function update(page,result,added=[]){
 const photos=result.completed.filter(p=>p.mediaType!=='video'),ids=[...new Set(page.data.carePhotoTickets.concat(added))].filter(id=>photos.some(p=>p.ticketId===id)).slice(0,3);
 s.safe(page,{carePhotos:photos.map(p=>({...p,selected:ids.includes(p.ticketId)})),carePhotoTickets:ids,carePhotoIssues:result.pending.concat(result.failures).map(p=>p.message)});save(page);
}
const methods={
 carePhotoSelect(e){if(this.data.busy||this.data.careLocked)return;const id=e.currentTarget.dataset.id,ids=this.data.carePhotoTickets.slice();if(ids.includes(id))ids.splice(ids.indexOf(id),1);else if(ids.length<3)ids.push(id);s.safe(this,{carePhotoTickets:ids,carePhotos:this.data.carePhotos.map(p=>({...p,selected:ids.includes(p.ticketId)}))});save(this);},
 uploadCarePhotos(){return s.action(this,async()=>{
  if(this.data.careLocked||!this._carePhotoKey)return;
  const key=this._carePhotoKey,owner=this._careOwner,before=await s.api.resumeUploads();if(!await valid(this,key,owner))return;
  const old=before.completed.concat(before.pending,before.failures).map(p=>p.ticketId),after=await s.api.uploadImages(3-this.data.carePhotoTickets.length);
  if(await valid(this,key,owner))update(this,after,after.completed.filter(p=>!old.includes(p.ticketId)&&p.mediaType!=='video').map(p=>p.ticketId));
 });},
 resumeCarePhotos(){return s.action(this,async()=>{if(this.data.careLocked||!this._carePhotoKey)return;const key=this._carePhotoKey,owner=this._careOwner,result=await s.api.resumeUploads();if(!await valid(this,key,owner))return;update(this,result);const urls=this.data.carePhotos.map(photo=>photo.fileId).filter(Boolean);if(urls.length)s.preview(urls);else s.toast(this.data.carePhotoIssues[0]||'还没有已上传的照片');});},
 previewCareVisit(e){const visit=this.data.careVisitRows.find(v=>v.number===Number(e.currentTarget.dataset.visit));if(visit&&visit.result)s.preview(visit.result.photos||[],e.currentTarget.dataset.url);}
};
function clear(page){if(page._carePhotoKey)drafts.save(page._carePhotoKey,null);s.safe(page,{...data});}
module.exports={data,restore,methods,clear};
