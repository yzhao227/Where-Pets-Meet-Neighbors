'use strict';
// Uses an isolated browser context; leaves the user's current experience intact.
const {chromium}=require((process.env.PET_RUNTIME_MODULES||'/Users/yangzhao/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules')+'/playwright');
const assert=require('node:assert/strict'),fs=require('node:fs/promises');
(async()=>{
 const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:4173/?adoptionTrial=1#/pages/market/index');
  const ready=()=>page.waitForFunction(()=>window.AdoptionTrial&&MiniPreview.current&&!MiniPreview.current.data.loading&&!MiniPreview.current.data.busy);
  const open=async()=>{await ready();await page.locator('#trial-tools').evaluate(el=>el.open=true);await page.locator('.trial-feedback').evaluate(el=>el.open=true);};
  await ready();const screenshot=await page.locator('#device').screenshot();await open();
  await page.locator('#trial-tags input').first().check();await page.locator('#trial-save-note').click();
  assert.match(await page.locator('#toast').textContent(),/填写补充说明/);assert.equal(await page.evaluate(()=>AdoptionTrial.session.feedback().length),0);
  await page.locator('#trial-note').fill('希望审核界面说明应该核对哪些资料。');await page.locator('#trial-save-note').click();
  assert.match(await page.locator('#toast').textContent(),/截图/);
  await page.locator('#trial-screenshots').setInputFiles({name:'坏图片.png',mimeType:'image/png',buffer:Buffer.from('not an image')});
  await page.waitForFunction(()=>document.querySelector('#toast').textContent.includes('无法识别'));assert.equal(await page.locator('#trial-screenshot-list img').count(),0);
  const file={name:'相关界面.png',mimeType:'image/png',buffer:screenshot};await page.locator('#trial-screenshots').setInputFiles([file,file]);
  await page.waitForFunction(()=>document.querySelectorAll('#trial-screenshot-list img').length===2);
  await page.getByRole('button',{name:'移除截图 2',exact:true}).click();assert.equal(await page.locator('#trial-screenshot-list img').count(),1);
  assert.equal(await page.locator('#trial-export').count(),0);assert.equal(await page.locator('#trial-feedback-stage').count(),0);
  for(const width of [390,320]){
    await page.setViewportSize({width,height:844});await page.locator('#trial-note').scrollIntoViewIfNeeded();
    await page.screenshot({path:'output/adoption-feedback-'+width+'-20261223.png'});
    assert.equal(await page.evaluate(()=>{const p=document.querySelector('.trial-panel');return p.scrollWidth<=p.clientWidth;}),true);
  }
  await page.locator('#trial-save-note').click();assert.equal(await page.evaluate(()=>AdoptionTrial.session.feedback().length),1);
  assert.equal(await page.locator('#trial-note').inputValue(),'');assert.equal(await page.locator('#trial-screenshot-list img').count(),0);
  await page.reload();await open();
  assert.equal(await page.evaluate(()=>AdoptionTrial.session.feedback()[0].screenshots.length),1);
  assert.deepEqual(errors,[]);
  console.log('PASS: required text + screenshot, invalid image, removal, persistence, compact feedback controls, 320/390 widths');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
