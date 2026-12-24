/* Keep the same app shell; only this tab's explicit trial URL uses isolated data. */
(async()=>{
  const {development,trial:active,careTrial}=resolveDevelopmentMode(location);
  wx.__developmentMode=development;
  wx.__adoptionTrial=active;
  wx.__careTrial=careTrial;
  if(development)wx.__startCareTrial=()=>location.assign('/?dev=1&careTrial=1#/pages/market/index?kind=care');
  if(development)wx.__startAdoptionTrial=()=>location.assign('/?dev=1&adoptionTrial=1#/pages/market/index');
  const css=document.createElement('link');css.rel='stylesheet';css.href='/preview/adoption.css';document.head.append(css);
  if(careTrial){
    const response=await fetch('/preview/care-tools.html');
    if(!response.ok)throw new Error('照护体验工具暂时无法加载');
    const template=document.createElement('template');template.innerHTML=await response.text();
    document.querySelector('.native-bar').after(template.content);
    for(const src of ['/preview/care-session.js','/preview/care-experience.js'])await new Promise((resolve,reject)=>{
      const script=document.createElement('script');script.src=src;script.onload=resolve;script.onerror=()=>reject(new Error('照护体验暂时无法加载'));document.body.append(script);
    });
    return;
  }
  const response=await fetch('/preview/adoption-tools.html');
  if(!response.ok)throw new Error('体验工具暂时无法加载，请重试');
  const content=await response.text(),template=document.createElement('template');template.innerHTML=content;
  if(active){
    document.getElementById('device').classList.add('has-adoption-trial');
    document.querySelector('.native-bar').after(template.content);
  }else{
    const home=document.createElement('div');home.hidden=true;home.id='adoption-utilities-home';
    home.append(template.content.querySelector('.trial-utilities'));document.body.append(home);
  }
  const scripts=['/preview/adoption-reference.js','/preview/adoption-utilities.js',...(active?['/preview/adoption-session.js','/preview/adoption-experience.js']:[])];
  for(const src of scripts)await new Promise((resolve,reject)=>{
    const script=document.createElement('script');script.src=src;script.onload=resolve;script.onerror=()=>reject(new Error('体验工具暂时无法加载'));document.body.append(script);
  });
  if(!active){
    installAdoptionUtilities({session:AdoptionReference.createFeedbackStore(localStorage),trial:false});
    await MiniPreview.start();
  }
})().catch(MiniPreview.fatal);
