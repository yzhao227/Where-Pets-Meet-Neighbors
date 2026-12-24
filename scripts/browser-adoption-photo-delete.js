'use strict';
const {chromium}=require((process.env.PET_RUNTIME_MODULES||'/Users/yangzhao/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules')+'/playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:4173/?adoptionTrial=1#/market/pages/compose/index?kind=adoption');
  const ready=()=>page.waitForFunction(()=>window.AdoptionTrial&&MiniPreview.current&&!MiniPreview.current.data.loading&&!MiniPreview.current.data.busy);
  await ready();
  const upload=async files=>{const chooser=page.waitForEvent('filechooser');await page.locator('#mini-page').getByRole('button',{name:'添加照片',exact:true}).click();await (await chooser).setFiles(files.map(file=>path.resolve('miniprogram/assets',file)));await ready();};
  await upload(['story-cat.png','editor-photo.png','editor-dog-life.png']);
  assert.equal(await page.locator('.market-photo-item').count(),3);
  assert.equal(await page.locator('#mini-page').getByRole('button',{name:'添加照片',exact:true}).isEnabled(),false);
  const original=await page.evaluate(()=>MiniPreview.current.data.selectedTickets);
  await page.locator('.market-photo-remove').first().click();await page.locator('#overlay').getByRole('button',{name:'再想想',exact:true}).click();await ready();
  assert.deepEqual(await page.evaluate(()=>MiniPreview.current.data.selectedTickets),original);
  await page.locator('.market-photo-remove').first().click();await page.locator('#overlay .primary').click();await ready();
  assert.equal(await page.locator('.market-photo-item').count(),2);assert.equal(await page.locator('#mini-page').getByRole('button',{name:'添加照片',exact:true}).isEnabled(),true);
  await page.locator('#mini-page').getByRole('button',{name:'查看已存 / 重查审核',exact:true}).click();await ready();
  assert.equal(await page.locator('.market-photo-item').count(),2);assert.equal(await page.evaluate(id=>MiniPreview.current.data.photos.some(p=>p.ticketId===id),original[0]),false);
  await page.reload();await ready();assert.equal(await page.locator('.market-photo-item').count(),2);
  await upload(['story-cat.png']);assert.equal(await page.locator('.market-photo-item').count(),3);
  for(const width of [390,320]){
   await page.setViewportSize({width,height:844});await page.locator('.market-photo-item').first().scrollIntoViewIfNeeded();
   await page.screenshot({path:'output/adoption-photo-delete-'+width+'-20261223.png'});
   assert.equal(await page.evaluate(()=>{const p=document.getElementById('mini-page');return p.scrollWidth<=p.clientWidth;}),true);
  }
  assert.deepEqual(errors,[]);console.log('PASS: delete confirmation/cancel, queue removal, no return after recheck/reload, upload slot reused, 320/390 layouts');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
