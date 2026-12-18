'use strict';
const path=require('node:path'),assert=require('node:assert/strict');
const {createRequire}=require('node:module');
const req=createRequire(path.join(process.env.PET_RUNTIME_MODULES,'check.js'));
const {chromium}=req('playwright');
const {createSeed}=require('../miniprogram/data/seed');
(async()=>{
 const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 try{
  const ctx=await browser.newContext({viewport:{width:390,height:844}});
  await ctx.addInitScript(seed=>{if(location.origin==='http://127.0.0.1:4173'&&!localStorage.getItem('youban-preview:youban.demo.v1'))localStorage.setItem('youban-preview:youban.demo.v1',JSON.stringify(seed));},createSeed(Date.now()));
  const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const ready=()=>page.waitForFunction(()=>window.MiniPreview?.current?.route==='pages/profile/index'&&!window.MiniPreview.current.data.loading);
  await page.goto('http://127.0.0.1:4173/#/pages/profile/index?section=pets');await ready();
  assert.equal(await page.locator('.pet-empty .pet-add').count(),1);assert.equal(await page.locator('.pet-section-heading .pet-add').count(),0);
  assert.match(await page.locator('.profile-identity').innerText(),/实名认证\s*待接入/);
  await page.locator('input[data-field="privateArea"]').fill('自填莘庄片区');
  await page.locator('input[data-field="nickname"]').fill('隔离测试昵称');
  await page.locator('.identity-entry').click();await page.waitForFunction(()=>window.MiniPreview.current.route==='pages/register/index'&&!window.MiniPreview.current.data.loading);
  await page.locator('.agreement-selection').click();await page.getByRole('button',{name:'模拟手机号核验（不采集真实手机号）',exact:true}).click();await ready();
  await page.waitForFunction(()=>window.MiniPreview.current.data.verificationLabel==='模拟核验');
  assert.equal(await page.locator('input[data-field="privateArea"]').inputValue(),'自填莘庄片区');assert.equal(await page.locator('input[data-field="nickname"]').inputValue(),'隔离测试昵称');
  for(const width of [390,375]){
   await page.setViewportSize({width,height:844});await page.locator('.pet-empty').scrollIntoViewIfNeeded();
   assert.ok(await page.locator('.profile-page').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
   await page.locator('#device').screenshot({path:path.join(__dirname,'../output/profile-entry-'+width+'-20261217.png')});
  }
  await page.locator('.pet-empty .pet-add').click();await page.waitForFunction(()=>window.MiniPreview.current.data.petEditorOpen);
  await page.getByRole('button',{name:'取消',exact:true}).click();
  await page.locator('.profile-save .save-button').click();
  await page.waitForFunction(()=>{const s=JSON.parse(localStorage.getItem('youban-preview:youban.demo.v1'));return s.users.find(u=>u.id===s.currentUserId).area==='自填莘庄片区';});
  await page.goto('http://127.0.0.1:4173/#/pages/profile/index?section=pets');await page.reload();await ready();
  assert.equal(await page.locator('input[data-field="privateArea"]').inputValue(),'自填莘庄片区');assert.deepEqual(errors,[]);
  console.log('PASS: centered add-pet action, honest identity status, verification return preserves input, private area save/reload, 390/375px; isolated synthetic account.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
