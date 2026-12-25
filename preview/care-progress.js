/* Explicit localhost experience only. Build samples through the normal demo API
   into a separate session namespace; never replace the user's ongoing trial. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.CareProgress=factory();})(typeof window==='undefined'?globalThis:window,function(){
 'use strict';
 const KEY='youchong.care-experience.v1',PREFIX='youchong.care-progress-demo.v1:';
 const scenarios=[['unpaid','年糕'],['ready','团团'],['caring','布丁'],['acceptance','奶盖'],['settling','豆豆'],['settled','汤圆']];
 function isolated(storage){return {getItem:key=>storage.getItem(PREFIX+key),setItem:(key,value)=>storage.setItem(PREFIX+key,value),removeItem:key=>storage.removeItem(PREFIX+key)};}
 async function prepare({storage,createSession,seed,createDemoService,termsVersion,ownerVersion,paymentVersion,now=Date.now}){
  if(storage.getItem(KEY))return false;
  const values=new Map(),memory={getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v)};
  const session=createSession({storage:memory,seed,now});await session.initialize(createDemoService);
  const api=createDemoService(session.platform,{now:session.now});
  const call=(role,action,payload)=>{session.switchRole(role);return api.call(action,payload);};
  const photo='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jf9kAAAAASUVORK5CYII=';
  await call('owner','submitMarketOwner',{phone:'13800000000',identityPhotos:{front:photo,back:photo},accepted:true,consentVersion:ownerVersion,revision:0,requestId:'progress-owner-register'});
  await call('carer','submitMarketCarer',{realName:'示例照护人',phone:'13800000000',identityPhotos:{front:photo,back:photo},petPhoto:photo,services:['feed'],pets:['cat'],experienceYears:'1to3',availability:['weekday','weekend','morning','evening'],accepted:true,consentVersion:termsVersion});
  await call('reviewer','reviewMarketCarer',{id:session.userId('carer'),decision:'approved',confirmed:true,checks:{identity:true,phone:true,services:true,petPhoto:true}});
  const ids=[];
  for(const [stage,name] of scenarios){
   session.switchRole('owner');const {price,...form}=session.form();
   const {item}=await api.call('createMarketListing',{...form,title:'示例：'+name+'的上门喂养',kind:'care',petType:'cat',serviceType:'feed',unitPriceCents:3000,photoTickets:[session.samplePhoto()],accepted:true,consentVersion:termsVersion,requestId:'progress-publish-'+stage});const id=item.id;ids.push(id);
   await call('reviewer','reviewMarketListing',{id,decision:'approved',confirmed:true});
   await call('carer','applyMarket',{id,note:'已确认时间和每次服务项目，可以完成本次照护。',accepted:true,consentVersion:termsVersion});
   await call('owner','selectMarketApplicant',{id,applicantId:session.userId('carer')});
   if(stage==='unpaid')continue;
   await call('owner','simulateCarePayment',{id,requestId:'progress-payment-'+stage,outcome:'success',accepted:true,termsVersion:paymentVersion});
   if(stage==='ready')continue;
   for(let visit=1;visit<=2;visit++){
    await call('carer','startCareVisit',{id,version:1,visit,accepted:true,requestId:'progress-start-'+stage+'-'+visit});
    if(stage==='caring'&&visit===2)break;
    await call('carer','finishCareVisit',{id,version:1,visit,tasks:['feed','water'],exit:{petSafe:true,doorSafe:true,accessSafe:true},photoTickets:[session.samplePhoto()],note:'示例记录：精神、饮食正常，已完成本次照护。',requestId:'progress-finish-'+stage+'-'+visit});
   }
   if(stage==='caring')continue;
   const revision=session.platform.getStorageSync('youban.demo.v1').market_listings.find(r=>r.id===id).careRevision;
   await call('carer','confirmMarketCompletion',{id,version:1,revision,accepted:true});
   if(stage==='acceptance')continue;
   await call('owner','confirmMarketCompletion',{id,version:1,revision,accepted:true});
   if(stage==='settled')await call('reviewer','simulateCareTransfer',{id,requestId:'progress-transfer-'+stage,kind:'settlement',outcome:'success'});
  }
  session.switchRole('owner');
  // Stable illustrative order only; all business states above came from the API.
  const state=session.platform.getStorageSync('youban.demo.v1');for(const [index,id] of ids.entries())state.market_listings.find(r=>r.id===id).createdAt=session.now()-index;
  session.platform.setStorageSync('youban.demo.v1',state);
  storage.setItem(KEY,memory.getItem(KEY));return true;
 }
 return {isolated,prepare,scenarios};
});
