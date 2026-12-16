const s=require('../../../pages/_shared');
const fields=[{key:'vaccination',label:'疫苗'},{key:'deworming',label:'驱虫'},{key:'neutering',label:'绝育'}];
const data={medicalUploads:{},medicalExcluded:[],existingMedicalPhotos:{},medicalRows:fields.map(f=>({...f,uploads:[],existing:[]}))};
function rows(values){return fields.map(f=>({...f,uploads:(values.medicalUploads||{})[f.key]||[],existing:(values.existingMedicalPhotos||{})[f.key]||[]}));}
function payload(page){const result={};for(const f of fields){const uploads=page.data.medicalUploads[f.key]||[];result[f.key]=[];if(page.data.adoptionDetails[f.key]!=='document_available')continue;if(uploads.some(u=>u.status!=='complete'))throw new Error(f.label+'证明仍在审核或上传失败，请重查或移除后再提交');result[f.key]=uploads.map(u=>u.ticketId);if(!result[f.key].length&&!(page.data.existingMedicalPhotos[f.key]||[]).length)throw new Error('请上传'+f.label+'就医记录或证明照片');}return result;}
const methods={
 medicalIds(){return [...this.data.medicalExcluded,...Object.values(this.data.medicalUploads).flat().map(u=>u.ticketId)];},
 applyMedical(result,field,added=[]){
  const all=[...result.completed.map(u=>({...u,status:'complete'})),...result.pending.map(u=>({...u,status:'pending'})),...result.failures.map(u=>({...u,status:'failed'}))];
  const uploads={...this.data.medicalUploads};if(field)uploads[field]=(uploads[field]||[]).concat(added.map(ticketId=>({ticketId,status:'pending'}))).slice(0,3);
  for(const f of fields)uploads[f.key]=(uploads[f.key]||[]).map(old=>all.find(u=>u.ticketId===old.ticketId)||old);
  s.safe(this,{medicalUploads:uploads,medicalRows:rows({...this.data,medicalUploads:uploads})});this.dirty();
 },
 uploadMedical(e){return s.action(this,async()=>{
  const field=e.currentTarget.dataset.field;if(this.data.locked||!fields.some(f=>f.key===field)||this.data.adoptionDetails[field]!=='document_available')return;
  const count=(this.data.medicalUploads[field]||[]).length;if(count>=3)return;
  const before=await s.api.resumeUploads(),known=[...before.completed,...before.pending,...before.failures].map(u=>u.ticketId);let result,error;
  try{result=await s.api.uploadImages(3-count);}catch(e){error=e;result=await s.api.resumeUploads();}
  const added=[...result.completed,...result.pending,...result.failures].filter(u=>!known.includes(u.ticketId)&&u.mediaType!=='video').map(u=>u.ticketId);
  this.applyMedical(result,field,added);this.applyPhotos(result);if(error)throw error;
 });},
 checkMedical(){return s.action(this,async()=>{if(!this.data.locked)this.applyMedical(await s.api.resumeUploads());});},
 removeMedical(e){if(this.data.busy||this.data.locked)return;const {field,id}=e.currentTarget.dataset,uploads={...this.data.medicalUploads,[field]:(this.data.medicalUploads[field]||[]).filter(u=>u.ticketId!==id)};s.safe(this,{medicalUploads:uploads,medicalExcluded:[...new Set(this.data.medicalExcluded.concat(id))],medicalRows:rows({...this.data,medicalUploads:uploads})});this.dirty();},
 previewMedical(e){const field=e.currentTarget.dataset.field,urls=[...(this.data.medicalUploads[field]||[]).map(u=>u.fileId).filter(Boolean),...(this.data.existingMedicalPhotos[field]||[])];s.preview(urls,e.currentTarget.dataset.url);}
};
module.exports={data,rows,payload,methods};
