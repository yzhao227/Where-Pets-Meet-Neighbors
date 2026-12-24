'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const mode=require('../preview/development-mode');
test('ordinary preview hides development tools while local opt-in and saved trial links still work',()=>{
 for(const hostname of ['localhost','127.0.0.1','[::1]']){
  assert.deepEqual(mode({hostname,search:''}),{development:false,trial:false,careTrial:false});
  assert.deepEqual(mode({hostname,search:'?dev=1'}),{development:true,trial:false,careTrial:false});
  assert.deepEqual(mode({hostname,search:'?adoptionTrial=1'}),{development:true,trial:true,careTrial:false});
  assert.deepEqual(mode({hostname,search:'?dev=1&adoptionTrial=1'}),{development:true,trial:true,careTrial:false});
 }
 for(const search of ['', '?dev=1','?adoptionTrial=1','?dev=1&adoptionTrial=1'])assert.deepEqual(mode({hostname:'pets.example.com',search}),{development:false,trial:false,careTrial:false});
});

test('care trial is local-only and adoption takes precedence when both flags are present',()=>{
 assert.deepEqual(mode({hostname:'localhost',search:'?careTrial=1'}),{development:true,trial:false,careTrial:true});
 assert.deepEqual(mode({hostname:'example.com',search:'?dev=1&careTrial=1'}),{development:false,trial:false,careTrial:false});
 assert.deepEqual(mode({hostname:'localhost',search:'?adoptionTrial=1&careTrial=1'}),{development:true,trial:true,careTrial:false});
});
