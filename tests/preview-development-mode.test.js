'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const mode=require('../preview/development-mode');
test('ordinary preview hides development tools while local opt-in and saved trial links still work',()=>{
 for(const hostname of ['localhost','127.0.0.1','[::1]']){
  assert.deepEqual(mode({hostname,search:''}),{development:false,trial:false,careTrial:false,hospitalTrial:false});
  assert.deepEqual(mode({hostname,search:'?dev=1'}),{development:true,trial:false,careTrial:false,hospitalTrial:false});
  assert.deepEqual(mode({hostname,search:'?adoptionTrial=1'}),{development:true,trial:true,careTrial:false,hospitalTrial:false});
  assert.deepEqual(mode({hostname,search:'?dev=1&adoptionTrial=1'}),{development:true,trial:true,careTrial:false,hospitalTrial:false});
 }
 for(const search of ['', '?dev=1','?adoptionTrial=1','?dev=1&adoptionTrial=1'])assert.deepEqual(mode({hostname:'pets.example.com',search}),{development:false,trial:false,careTrial:false,hospitalTrial:false});
});

test('care trial is local-only and adoption takes precedence when both flags are present',()=>{
 assert.deepEqual(mode({hostname:'localhost',search:'?careTrial=1'}),{development:true,trial:false,careTrial:true,hospitalTrial:false});
 assert.deepEqual(mode({hostname:'example.com',search:'?dev=1&careTrial=1'}),{development:false,trial:false,careTrial:false,hospitalTrial:false});
 assert.deepEqual(mode({hostname:'localhost',search:'?adoptionTrial=1&careTrial=1'}),{development:true,trial:true,careTrial:false,hospitalTrial:false});
});

test('care trial initializes the shared adoption shortcuts before starting its isolated app',async()=>{
 const fs=require('node:fs'),vm=require('node:vm'),loaded=[],events=[],storage={};
 const context={URLSearchParams,location:{hostname:'localhost',search:'?careTrial=1'},resolveDevelopmentMode:mode,wx:{},localStorage:storage,
  fetch:async url=>({ok:true,text:async()=>url}),
  MiniPreview:{start:async()=>events.push('ordinary-start'),fatal:e=>{throw e;}},
  document:{head:{append(){}},querySelector:()=>({after(){}}),getElementById:()=>({classList:{add(){}}}),
   createElement:()=>({content:{querySelector:()=>({})},append(){}}),
   body:{append(node){
    if(!node.src)return;
    loaded.push(node.src);
    if(node.src==='/preview/adoption-reference.js')context.AdoptionReference={createFeedbackStore:s=>{assert.equal(s,storage);return {};}};
    if(node.src==='/preview/adoption-utilities.js')context.installAdoptionUtilities=()=>{events.push('utilities');context.wx.__openAdoptionUtility=()=>{};};
    if(node.src==='/preview/care-experience.js'){events.push('care-start');assert.equal(typeof context.wx.__openAdoptionUtility,'function','shortcuts must exist before the market page onLoad');}
    node.onload();
   }}
  }};
 await vm.runInNewContext(fs.readFileSync('preview/boot.js','utf8'),context);
 assert.deepEqual(events,['utilities','care-start']);
 assert.equal(loaded.filter(x=>x==='/preview/adoption-utilities.js').length,1);
 assert.equal(loaded.includes('/preview/adoption-session.js'),false,'care data must stay isolated from adoption trial data');
 assert.equal(context.wx.__careTrial,true);
});

test('hospital trial starts once with isolated tools and preserves adoption shortcuts',async()=>{
 const fs=require('node:fs'),vm=require('node:vm'),loaded=[],events=[],storage={};
 const context={URLSearchParams,location:{hostname:'localhost',search:'?hospitalTrial=1'},resolveDevelopmentMode:mode,wx:{},localStorage:storage,
  fetch:async url=>({ok:true,text:async()=>url}),
  MiniPreview:{start:async()=>events.push('ordinary-start'),fatal:e=>{throw e;}},
  document:{head:{append(){}},querySelector:()=>({after(){}}),getElementById:()=>({classList:{add(){}}}),
   createElement:()=>({content:{querySelector:()=>({})},append(){}}),
   body:{append(node){
    if(!node.src)return;
    loaded.push(node.src);
    if(node.src==='/preview/adoption-reference.js')context.AdoptionReference={createFeedbackStore:s=>{assert.equal(s,storage);return {};}};
    if(node.src==='/preview/adoption-utilities.js')context.installAdoptionUtilities=()=>{events.push('utilities');context.wx.__openAdoptionUtility=()=>{};};
    if(node.src==='/preview/hospital-experience.js'){events.push('hospital-start');assert.equal(typeof context.wx.__openAdoptionUtility,'function','shortcuts must exist before the market page onLoad');}
    node.onload();
   }}
  }};
 await vm.runInNewContext(fs.readFileSync('preview/boot.js','utf8'),context);
 assert.deepEqual(events,['utilities','hospital-start']);
 assert.equal(loaded.filter(x=>x==='/preview/adoption-utilities.js').length,1);
 assert.equal(loaded.includes('/preview/adoption-session.js'),false,'hospital data must stay isolated from adoption trial data');
 assert.equal(context.wx.__hospitalTrial,true);
});


test('hospital experience is local-only and cannot activate two data sessions',()=>{
 assert.deepEqual(mode({hostname:'localhost',search:'?hospitalTrial=1'}),{development:true,trial:false,careTrial:false,hospitalTrial:true});
 assert.deepEqual(mode({hostname:'pets.example.com',search:'?dev=1&hospitalTrial=1'}),{development:false,trial:false,careTrial:false,hospitalTrial:false});
 assert.deepEqual(mode({hostname:'localhost',search:'?careTrial=1&hospitalTrial=1'}),{development:true,trial:false,careTrial:true,hospitalTrial:false});
 assert.deepEqual(mode({hostname:'localhost',search:'?adoptionTrial=1&hospitalTrial=1'}),{development:true,trial:true,careTrial:false,hospitalTrial:false});
});
