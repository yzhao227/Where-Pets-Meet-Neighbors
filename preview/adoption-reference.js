/* Shared flow and feedback helpers; no simulated users, clock or data initialization. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.AdoptionReference=factory();})(typeof window==='undefined'?globalThis:window,function(){
'use strict';
  const roles = [{id:'owner',label:'送养人'},{id:'adopter',label:'领养人'},{id:'reviewer',label:'审核员'}];
  const steps = [
    ['publish','发布送养','owner','检查照片、宠物来源、健康披露和送养要求是否容易填写。'],
    ['review','审核送养信息','reviewer',''],
    ['apply','提交领养申请','adopter','查看宠物资料，点击申请；体验照片、家庭条件和照护计划的填写。'],
    ['select','筛选并发出邀请','owner','查看申请资料，可以先「聊一聊」，再选择申请人。'],
    ['invite','回应领养邀请','adopter','确认接受；也可以婉拒，信息将重新开放申请。'],
    ['agreement','拟定领养约定','owner','填写交接安排与补充约定，检查条款是否清楚。'],
    ['owner-sign','送养人确认约定','owner','阅读当前完整协议，再确认。'],
    ['adopter-sign','领养人确认约定','adopter','阅读同一版本协议，再确认。'],
    ['handover','记录实际交接','owner','填写交接时间、宠物状态和随附用品。体验中使用模拟交接。'],
    ['owner-handover','送养人确认交接','owner','核对交接记录后确认完成；单方确认不会进入回访。'],
    ['adopter-handover','领养人确认交接','adopter','核对同一份交接记录，双方确认后开始回访计时。'],
    ...[3,7,15,30].map(day=>['followup'+day,'第'+day+'天照片回访','adopter','先推进模拟日期，再添加近期照片与适应情况；送养人可切换查看。']),
    ['finalize','送养人确认结案','owner','查看全部四次照片回访后确认；存在待处理争议时不能结案。'],
    ['done','领养流程完成','owner','可查看双方记录，或重新开始一轮。']
  ].map(([id,title,role,hint],index)=>({id,title,role,hint,index}));
  function validateScreenshots(images){
    if(!Array.isArray(images)||!images.length||images.length>3)throw new Error('请添加1—3张相关界面的截图');
    let size=0;
    const result=images.map(image=>{
      if(!image||typeof image.dataUrl!=='string'||!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(image.dataUrl)||!Number.isInteger(image.width)||!Number.isInteger(image.height)||image.width<1||image.height<1||image.width>1600||image.height>1600)throw new Error('截图无效，请重新选择PNG、JPG或WebP图片');
      size+=image.dataUrl.length;
      return {name:String(image.name||'界面截图').slice(0,120),dataUrl:image.dataUrl,width:image.width,height:image.height};
    });
    if(size>2000000)throw new Error('截图总大小过大，请减少截图或裁剪后重试');
    return result;
  }
  function feedbackReport(notes,progress,trial=true){
    const escape=value=>String(value||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const sections=notes.map((note,index)=>{
      let images='';
      if(note.screenshots&&note.screenshots.length){
        images=validateScreenshots(note.screenshots).map(image=>'<figure><img src="'+image.dataUrl+'" alt="'+escape(image.name)+'"><figcaption>'+escape(image.name)+'</figcaption></figure>').join('');
      }
      return '<section><h2>'+escape((index+1)+'. '+((steps.find(s=>s.id===note.step)||{}).title||note.step)+' / '+((roles.find(r=>r.id===note.role)||{}).label||note.role))+'</h2><p>'+escape(note.at)+'</p><p>标签：'+escape((note.tags||[]).join('、')||'无')+'</p><h3>补充说明</h3><p class="note">'+escape(note.note)+'</p><h3>相关界面截图</h3>'+(images||'<p>此条旧意见未附截图。</p>')+'</section>';
    }).join('');
    return '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+ (trial?'领养体验意见':'领养优化意见') +'</title><style>body{max-width:840px;margin:32px auto;padding:0 20px;background:#faf8f5;color:#403a36;font:16px/1.7 system-ui,sans-serif}section{background:white;padding:20px;margin:20px 0;border:1px solid #e6ded8;border-radius:12px}h1{font-size:26px}h2{font-size:20px}h3{font-size:16px}figure{margin:16px 0}img{display:block;max-width:100%;max-height:1000px;height:auto;border:1px solid #eee;border-radius:8px}figcaption{font-size:13px;color:#746a62}.note{white-space:pre-wrap;overflow-wrap:anywhere}</style><h1>'+ (trial?'宠物领养体验记录':'宠物领养优化意见') +'</h1><p>当前进度：'+escape(progress)+'</p>'+(trial?'<p>本记录来自隔离的本机模拟体验，未验证真实身份、电子签或云端服务。</p>':'<p>本记录为本机保存的优化意见。</p>')+sections+'</html>';
  }

function createFeedbackStore(storage,key='youchong.adoption-feedback.v1'){
 const feedback=()=>{const raw=storage.getItem(key);if(!raw)return [];const rows=JSON.parse(raw);if(!Array.isArray(rows))throw new Error('意见记录读取失败，请保留已有数据');return rows;};
 return {feedback,addFeedback(step,tags,note,screenshots){
  const explanation=String(note||'').trim();
  if(!explanation||explanation.length>1500)throw new Error('请填写1—1500字的补充说明');
  if(step!=='general'&&!steps.some(s=>s.id===step))throw new Error('请选择对应环节');
  const images=validateScreenshots(screenshots),rows=feedback();
  const next=rows.concat({step,role:'用户',tags:tags.slice(),note:explanation,screenshots:images,at:new Date().toISOString()});
  try{storage.setItem(key,JSON.stringify(next));}catch(e){throw new Error('本机存储空间不足，意见未保存，请减少截图后重试');}
 }};
}
return {steps,roles,validateScreenshots,feedbackReport,createFeedbackStore};
});
