'use strict';
const path=require('node:path'),assert=require('node:assert/strict'),{createRequire}=require('node:module');
const {chromium}=createRequire(path.join(process.env.PET_RUNTIME_MODULES,'check.js'))('playwright');
(async()=>{const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});try{
 const ctx=await browser.newContext({viewport:{width:390,height:844}}),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.clock.setFixedTime(new Date('2026-12-17T19:00:00+08:00'));
 const open=async id=>{await page.goto('http://127.0.0.1:4173/#/pages/local-detail/index?id='+id);await page.reload();await page.waitForFunction(id=>window.MiniPreview?.current?.data.item?.id===id&&!window.MiniPreview.current.data.loading,id);};
 for(const id of ['event-dogbuddy-qingpu-newcity-2026','event-petfair-asia-2027']){
  await open(id);assert.equal(await page.locator('.participation-card').count(),0);assert.equal(await page.locator('.quick-participation button').count(),1);assert.equal(await page.locator('.quick-fee').count(),0);
  for(const width of [390,375,320]){await page.setViewportSize({width,height:844});await page.locator('.detail-heading').scrollIntoViewIfNeeded();
   assert.equal(await page.locator('.address-heading').evaluate(e=>getComputedStyle(e).fontSize),await page.locator('.disclosure-title').evaluate(e=>getComputedStyle(e).fontSize));
   assert.ok(await page.locator('.local-detail-page').evaluate(e=>e.scrollWidth<=e.clientWidth+1));assert.ok(await page.locator('.participation-source-button').evaluate(e=>e.getBoundingClientRect().height>=44));
   if(id.includes('dogbuddy'))await page.locator('#device').screenshot({path:path.join(__dirname,'../output/event-sunny-'+width+'-20261217.png')});
  }
 }
 const expected=await page.evaluate(()=>window.MiniPreview.current.data.item.participation.sourceUrl);let requested='';await page.route('https://**',async route=>{requested=route.request().url();await route.fulfill({status:200,contentType:'text/html',body:'<title>Isolated link target check</title>'});});
 await page.locator('.participation-source-button').click();await page.waitForURL(expected);assert.equal(requested,expected);
 await open('place-libopark');assert.equal(await page.locator('.quick-participation').count(),0);assert.equal(await page.locator('.sunny-event').count(),0);assert.deepEqual(errors,[]);
 console.log('PASS: current/past event layouts, title size parity, compact source link and correct target, 320/375/390px overflow/touch checks, place scope preserved; isolated browser.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
