/* Keep the same app shell; only this tab's explicit trial URL uses isolated data. */
(async()=>{
  const {development,trial:active,careTrial,hospitalTrial}=resolveDevelopmentMode(location);
  wx.__developmentMode=development;
  wx.__adoptionTrial=active;
  wx.__careTrial=careTrial;
  wx.__hospitalTrial=hospitalTrial;
  if(development)wx.__startHospitalTrial=()=>location.assign('/?dev=1&hospitalTrial=1#/pages/market/index?kind=hospital');
  if(development)wx.__startCareTrial=()=>location.assign('/?dev=1&careTrial=1#/pages/market/index?kind=care');
  if(development)wx.__startAdoptionTrial=()=>location.assign('/?dev=1&adoptionTrial=1#/pages/market/index');
  const css=document.createElement('link');css.rel='stylesheet';css.href='/preview/adoption.css';document.head.append(css);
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
    // Other trials also visit the adoption tab. Install its shared flow and
    // feedback bridge before that tab reads availability, without starting a
    // second app or creating an adoption trial session.
    if(careTrial||hospitalTrial){
      const experience=careTrial?'care':'hospital';
      const response=await fetch('/preview/'+experience+'-tools.html');
      if(!response.ok)throw new Error('体验工具暂时无法加载');
      const template=document.createElement('template');template.innerHTML=await response.text();
      document.querySelector('.native-bar').after(template.content);
      for(const src of ['/preview/'+experience+'-session.js',...(careTrial&&new URLSearchParams(location.search).get('careProgress')==='1'?['/preview/care-progress.js']:[]),'/preview/'+experience+'-experience.js'])await new Promise((resolve,reject)=>{
        const script=document.createElement('script');script.src=src;script.onload=resolve;script.onerror=()=>reject(new Error('体验暂时无法加载'));document.body.append(script);
      });
    }else await MiniPreview.start();
  }
})().catch(MiniPreview.fatal);
