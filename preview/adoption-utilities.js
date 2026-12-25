/* Shared browser disclosures. Storage and progress are supplied by the caller. */
window.installAdoptionUtilities=function({session,feedbackStep=()=> 'general',guard=()=>{},message=text=>wx.showToast({title:text}),onChange=()=>{},trial=false}){
 const $=id=>document.getElementById(id);
 const {steps,roles,validateScreenshots}=AdoptionReference;
 const utilityNodes={outline:document.querySelector('.trial-outline'),feedback:document.querySelector('.trial-feedback')};
 function action(id,fn){$(id).onclick=async()=>{try{guard();await fn();onChange();}catch(error){message(error.message);}finally{updateCount();}};}
 function updateCount(){try{const count=session.feedback().length;$('trial-feedback-count').textContent=count?'（已存 '+count+' 条）':'';}catch(error){message(error.message);}}
  // Reuse the existing disclosures so unsaved feedback survives opening/closing.
  let utilityView=null;
  function closeUtility(){
    if(!utilityView)return;
    const {node,marker,panel,page}=utilityView;utilityView=null;
    marker.replaceWith(node);node.open=false;panel.remove();
    if(!page._closed)page.setData({trialUtility:''});
  }
  wx.__closeAdoptionUtility=closeUtility;
  wx.__openAdoptionUtility=(id,page)=>{
    if(!['outline','feedback'].includes(id)||page!==MiniPreview.current||page.route!=='pages/market/index')return;
    const same=utilityView&&utilityView.id===id;closeUtility();if(same)return;
    if($('trial-tools'))$('trial-tools').open=false;
    const node=utilityNodes[id],marker=document.createComment('trial-utility-home');
    const panel=document.createElement('section');panel.className='trial-panel trial-utility-popover';panel.setAttribute('aria-label',id==='outline'?'查看完整流程':'记录优化意见');
    node.before(marker);panel.append(node);$('device').append(panel);node.open=true;
    utilityView={id,node,marker,panel,page};page.setData({trialUtility:id});
    requestAnimationFrame(()=>{
      if(!utilityView||utilityView.panel!==panel)return;
      const anchor=document.querySelector('.adoption-filter-triggers'),device=$('device').getBoundingClientRect();
      if(!anchor)return closeUtility();
      const top=anchor.getBoundingClientRect().bottom-device.top+6;
      panel.style.top=top+'px';panel.style.maxHeight=Math.max(120,device.height-top-76)+'px';
    });
  };
  for(const node of Object.values(utilityNodes))node.addEventListener('toggle',()=>{if(utilityView&&utilityView.node===node&&!node.open)closeUtility();});
  document.addEventListener('click',e=>{if(utilityView&&!utilityView.panel.contains(e.target)&&!e.target.closest('.adoption-utility-trigger'))closeUtility();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closeUtility();});
  window.addEventListener('resize',closeUtility);
  for(const tag of ['填写太多','下一步不清楚','信息不足','操作不顺手','文案要调整','这一环节不错']){
    const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.value=tag;label.append(input,tag);$('trial-tags').append(label);
  }
  let feedbackScreenshots=[],readingScreenshots=false;
  function renderScreenshots(){
    $('trial-screenshot-list').replaceChildren(...feedbackScreenshots.map((image,index)=>{
      const figure=document.createElement('figure'),button=document.createElement('button'),img=document.createElement('img'),caption=document.createElement('figcaption'),remove=document.createElement('button');
      button.type='button';button.className='trial-screenshot-preview';button.setAttribute('aria-label','查看截图 '+(index+1));img.src=image.dataUrl;img.alt=image.name;button.append(img);
      button.onclick=()=>wx.previewImage({current:image.dataUrl,urls:feedbackScreenshots.map(item=>item.dataUrl)});
      caption.textContent=image.name;remove.type='button';remove.className='trial-screenshot-remove';remove.textContent='移除';remove.setAttribute('aria-label','移除截图 '+(index+1));
      remove.disabled=readingScreenshots;remove.onclick=()=>{feedbackScreenshots.splice(index,1);renderScreenshots();};figure.append(button,caption,remove);return figure;
    }));
  }
  async function prepareScreenshot(file){
    if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>12*1024*1024)throw new Error('请选择12MB以内的PNG、JPG或WebP截图');
    const dataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error('截图读取失败，请重新选择'));reader.readAsDataURL(file);});
    const img=await new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(new Error('无法识别这张截图，请重新选择'));image.src=dataUrl;});
    const scale=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight)),canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
    const context=canvas.getContext('2d');context.fillStyle='#FFFFFF';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(img,0,0,canvas.width,canvas.height);
    return {name:file.name||'粘贴的截图',dataUrl:canvas.toDataURL('image/jpeg',0.88),width:canvas.width,height:canvas.height};
  }
  async function addScreenshots(files){
    if(readingScreenshots)return;
    try{
      if(!files.length)return;
      if(files.length+feedbackScreenshots.length>3)throw new Error('最多添加3张截图，请先移除多余图片');
      readingScreenshots=true;$('trial-save-note').disabled=true;$('trial-screenshots').disabled=true;renderScreenshots();
      const images=await Promise.all(files.map(prepareScreenshot));feedbackScreenshots=validateScreenshots(feedbackScreenshots.concat(images));renderScreenshots();message('截图已添加，请填写补充说明后保存。');
    }catch(e){message(e.message);}finally{readingScreenshots=false;$('trial-save-note').disabled=false;$('trial-screenshots').disabled=false;$('trial-screenshots').value='';renderScreenshots();}
  }
  $('trial-screenshots').onchange=()=>addScreenshots(Array.from($('trial-screenshots').files));
  utilityNodes.feedback.addEventListener('paste',e=>{const files=Array.from(e.clipboardData&&e.clipboardData.files||[]).filter(file=>file.type.startsWith('image/'));if(files.length){e.preventDefault();addScreenshots(files);}});
  action('trial-save-note',()=>{
    const tags=Array.from(document.querySelectorAll('#trial-tags input:checked')).map(el=>el.value),note=$('trial-note').value.trim();
    if(readingScreenshots)throw new Error('截图正在处理，请稍后保存');
    session.addFeedback(feedbackStep(),tags,note,feedbackScreenshots);$('trial-note').value='';feedbackScreenshots=[];renderScreenshots();document.querySelectorAll('#trial-tags input').forEach(el=>el.checked=false);message('意见已保存到本机。');
  });

 if(!trial)$('trial-steps').replaceChildren(...steps.map(s=>{const li=document.createElement('li');li.textContent=(s.index+1)+'. '+s.title+' · '+roles.find(r=>r.id===s.role).label;return li;}));
 updateCount();
};
