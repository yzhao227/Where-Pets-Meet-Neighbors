'use strict';
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {createRequire}=require('node:module');
const root=path.resolve(__dirname,'..');
const req=process.env.PET_RUNTIME_MODULES?createRequire(path.join(process.env.PET_RUNTIME_MODULES,'check.js')):require;
const {chromium}=req('playwright');
const {createSeed,newUser}=require('../miniprogram/data/seed');
const {createDemoService}=require('../miniprogram/services/demo');
(async()=>{
 let seed=createSeed(Date.now());
 for(const [id,name,type] of [['sample-a','样本阿豆','dog'],['sample-b','样本团团','dog'],['sample-c','样本栗子','cat']])seed.users.push({...newUser(id,false),pets:[{id:'pet-'+id,name,type,photo:'/assets/tab-community-active.png',sex:'male',neuter:'yes',ageMonths:24}]});
 const api=createDemoService({getStorageSync:()=>structuredClone(seed),setStorageSync:(_,v)=>seed=structuredClone(v)});
 for(const id of ['sample-a','sample-b','sample-c']){
  seed.currentUserId=id;await api.call('bootstrap');await api.call('demoVerifyIdentity',{consent:{accepted:true,termsVersion:'2026-09-29',privacyVersion:'2026-09-29'}});
  await api.call('savePetFriendCard',{petId:'pet-'+id,expectedRevision:0,enabled:true,city:'上海',district:id==='sample-c'?'长宁':'闵行',size:'small',energy:id==='sample-b'?'high':'medium',meeting:id==='sample-b'?'online':'outdoor',traits:[],note:'仅供隔离测试',socialStyle:'slow',availableTimes:['weekend-morning']});
 }
 seed.currentUserId='sample-a';
 const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 try{
  const ctx=await browser.newContext({viewport:{width:390,height:844}});
  await ctx.addInitScript(seed=>{if(location.origin==='http://127.0.0.1:4173'&&!localStorage.getItem('youban-preview:youban.demo.v1'))localStorage.setItem('youban-preview:youban.demo.v1',JSON.stringify(seed));},seed);
  const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const ready=()=>page.waitForFunction(()=>window.MiniPreview?.current?.data.friendship?.loading===false);
  await page.goto('http://127.0.0.1:4173/#/pages/community/index?feed=friends');await ready();
  assert.equal(await page.locator('.pf-pet-name').innerText(),'样本团团');
  assert.match(await page.locator('.pf-recommendation-reason').innerText(),/片区相同/);
  await page.getByRole('button',{name:'交友资料',exact:true}).click();
  assert.match(await page.locator('.pf-pet-identity-row').innerText(),/公 · 已绝育/);
  const pick=(key,value)=>page.locator('.pf-option[data-key="'+key+'"][data-value="'+value+'"]').click();
  await pick('socialStyle','space');await pick('friendTypes','cat');await pick('friendSexes','male');await pick('friendSexes','female');await pick('friendSizes','small');await pick('friendEnergies','medium');await pick('availableTimes','weekend-afternoon');
  await page.getByRole('button',{name:'保存资料',exact:true}).click();await ready();
  assert.equal(await page.locator('.pf-pet-name').innerText(),'样本栗子');
  const stored=await page.evaluate(()=>JSON.parse(localStorage.getItem('youban-preview:youban.demo.v1')).petFriendCards.find(x=>x.ownerId==='sample-a'));
  assert.deepEqual(stored.friendSexes,['male','female']);assert.equal(stored.socialStyle,'space');assert.deepEqual(stored.friendTypes,['cat']);assert.deepEqual(stored.friendSizes,['small']);assert.deepEqual(stored.friendEnergies,['medium']);assert.deepEqual(stored.availableTimes,['weekend-morning','weekend-afternoon']);
  await page.locator('.pf-detail-hint').click();
  assert.match(await page.locator('.pf-detail-facts').innerText(),/常用时间：周末上午/);
  await page.locator('#device').screenshot({path:root+'/output/friend-preferences-details-20261217.png'});
  await page.getByRole('button',{name:'关闭',exact:true}).click();await page.getByRole('button',{name:'交友资料',exact:true}).click();
  assert.ok(await page.locator('.pf-option[data-key="friendTypes"][data-value="cat"]').evaluate(e=>e.classList.contains('pf-selected')));
  for(const width of [390,375]){
   await page.setViewportSize({width,height:844});await page.locator('.pf-option[data-key="friendTypes"][data-value="cat"]').scrollIntoViewIfNeeded();
   assert.ok(await page.locator('.pf-friend-sheet').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
   assert.ok(await page.locator('.pf-option').evaluateAll(nodes=>nodes.every(e=>e.getBoundingClientRect().height>=43.9)));
   await page.locator('#device').screenshot({path:root+'/output/friend-preferences-'+width+'-20261217.png'});
  }
  await pick('friendTypes','');await pick('friendSizes','');await pick('friendEnergies','');await page.getByRole('button',{name:'保存资料',exact:true}).click();await ready();
  assert.equal(await page.locator('.pf-pet-name').innerText(),'样本团团');
  await page.getByRole('button',{name:'交友资料',exact:true}).click();await page.getByRole('button',{name:'修改宠物档案 ›',exact:true}).click();
  await page.waitForFunction(()=>window.MiniPreview?.current?.route==='pages/profile/index'&&!window.MiniPreview.current.data.loading);
  await page.getByRole('button',{name:'编辑资料',exact:true}).click();
  await page.waitForFunction(()=>!window.MiniPreview.current.data.friendLoading);
  const profilePick=(key,value)=>page.locator('.pet-friend-options button[data-key="'+key+'"][data-value="'+value+'"]').click();
  assert.match(await page.locator('.pet-friend-fields').innerText(),/公开活动范围/);
  assert.equal(await page.locator('.pet-friend-options button[data-key="friendAges"]').count(),0);
  assert.ok(await page.locator('.pet-friend-options button[data-key="socialStyle"][data-value="space"]').evaluate(e=>e.classList.contains('active')));
  await page.locator('.pet-area-fields input[data-key="district"]').fill('徐汇');
  await profilePick('socialStyle','slow');await profilePick('friendTypes','cat');await profilePick('friendSexes','female');await profilePick('availableTimes','weekday-evening');
  for(const width of [390,375]){
   await page.setViewportSize({width,height:844});
   await page.locator('.pet-friend-fields').scrollIntoViewIfNeeded();
   assert.ok(await page.locator('.pet-editor').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
   await page.locator('#device').screenshot({path:root+'/output/profile-friend-fields-'+width+'-20261217.png'});
  }
  await page.locator('[data-field="petSexIndex"] select').selectOption('2');await page.locator('[data-field="petNeuterIndex"] select').selectOption('2');
  await page.getByRole('button',{name:'保存宠物',exact:true}).click();await page.waitForFunction(()=>!window.MiniPreview.current.data.busy&&!window.MiniPreview.current.data.petEditorOpen);
  assert.match(await page.locator('.pet-record-copy').innerText(),/母 · 未绝育/);
  const profileSaved=await page.evaluate(()=>JSON.parse(localStorage.getItem('youban-preview:youban.demo.v1')).petFriendCards.find(x=>x.ownerId==='sample-a'));
  assert.deepEqual(profileSaved.friendSexes,['male']);assert.equal(profileSaved.enabled,true);assert.equal(profileSaved.district,'徐汇');assert.equal(profileSaved.socialStyle,'slow');assert.deepEqual(profileSaved.friendTypes,['cat']);assert.ok(profileSaved.availableTimes.includes('weekday-evening'));
  await page.locator('#native-back').click();await ready();await page.getByRole('button',{name:'交友资料',exact:true}).click();
  assert.match(await page.locator('.pf-pet-identity-row').innerText(),/母 · 未绝育/);
  await page.reload();await ready();await page.getByRole('button',{name:'交友资料',exact:true}).click();
  assert.match(await page.locator('.pf-pet-identity-row').innerText(),/母 · 未绝育/);
  assert.ok(await page.locator('.pf-option[data-key="socialStyle"][data-value="slow"]').evaluate(e=>e.classList.contains('pf-selected')));
  assert.ok(await page.locator('.pf-option[data-key="friendSexes"][data-value="male"]').evaluate(e=>e.classList.contains('pf-selected')));
  assert.equal(await page.locator('.pf-option[data-key="friendAges"]').count(),0);
  await pick('friendSexes','');await page.getByRole('button',{name:'保存资料',exact:true}).click();await ready();
  const reset=await page.evaluate(()=>JSON.parse(localStorage.getItem('youban-preview:youban.demo.v1')).petFriendCards.find(x=>x.ownerId==='sample-a'));
  assert.deepEqual(reset.friendSexes,[]);
  assert.deepEqual(errors,[]);console.log('PASS: area priority, five fields, multiple preferences, reset, shared pet identity, reload, 390/375px layout and option touch targets; isolated synthetic data only.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
