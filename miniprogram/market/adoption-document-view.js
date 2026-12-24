'use strict';
const documents=require('./adoption-documents');
// Reading aids only; the versioned full documents and consent receipt stay intact.
const summaries={
 rules:'领养全程免费，不收押金、不捆绑消费。平台提供信息、沟通和回访支持；发现收费、虚假信息或安全问题，可提交反馈。',
 privacy:'宠物介绍和公开照片可供浏览；申请资料、本人照片及后续记录仅向相关当事人和获授权人员开放。请遮挡证件、住址等隐私。',
 sender:'请确认已成年、有权无偿送养，并如实说明来源、健康和行为情况。双方确认协议与交接后，跟进四次照片回访，再确认结案。',
 applicant:'请确认已成年、家人同意，并做好日常照护和就医安排。免费领养后承担长期照护责任，按第3、7、15、30天提交照片回访。'
};
function forStage(stage){return documents.forStage(stage).map(d=>({...d,summary:summaries[d.id],expanded:false}));}
function toggleAdoptionDocument(e){
 const id=e.currentTarget.dataset.id;
 if(this._closed||!this.data.adoptionDocuments.some(d=>d.id===id))return;
 this.setData({adoptionDocuments:this.data.adoptionDocuments.map(d=>d.id===id?{...d,expanded:!d.expanded}:d)});
}
module.exports={forStage,toggleAdoptionDocument};
