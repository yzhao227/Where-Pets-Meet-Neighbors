(function(root,factory){
 const resolve=factory();
 if(typeof module==='object'&&module.exports)module.exports=resolve;
 else root.resolveDevelopmentMode=resolve;
})(typeof window==='object'?window:globalThis,function(){
 return function(location){
  const local=['localhost','127.0.0.1','[::1]','::1'].includes(location.hostname);
  const params=new URLSearchParams(location.search);
  // Existing local trial bookmarks remain development-only entry points.
  const trial=local&&params.get('adoptionTrial')==='1';
  const careTrial=local&&!trial&&params.get('careTrial')==='1';
  const hospitalTrial=local&&!trial&&!careTrial&&params.get('hospitalTrial')==='1';
  return {development:local&&(params.get('dev')==='1'||trial||careTrial||hospitalTrial),trial,careTrial,hospitalTrial};
 };
});
