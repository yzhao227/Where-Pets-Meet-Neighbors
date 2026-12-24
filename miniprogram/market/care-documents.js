const terms=require('../services/care-terms');
function forStage(stage){return terms.forStage(stage).map(d=>({...d,expanded:false}));}
function toggleCareDocument(e){const id=e.currentTarget.dataset.id;if(this._closed||!this.data.careDocuments?.some(d=>d.id===id))return;this.setData({careDocuments:this.data.careDocuments.map(d=>d.id===id?{...d,expanded:!d.expanded}:d)});}
module.exports={...terms,forStage,toggleCareDocument};
