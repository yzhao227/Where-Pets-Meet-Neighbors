'use strict';
const path=require('node:path'),assert=require('node:assert/strict'),{createRequire}=require('node:module');
const {chromium}=createRequire(path.join(process.env.PET_RUNTIME_MODULES,'check.js'))('playwright');
(async()=>{const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});try{
 const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.clock.setFixedTime(new Date('2026-12-17T19:00:00+08:00'));
 await page.goto('http://127.0.0.1:4173/#/pages/community/index?feed=activities');await page.waitForFunction(()=>window.MiniPreview?.current?.data.calendar?.externalItems?.length);
 for(const period of ['upcoming','past']){
  await page.evaluate(period=>window.MiniPreview.current.calendarSelectPeriod({currentTarget:{dataset:{id:period}}}),period);
  await page.waitForFunction(period=>window.MiniPreview.current.data.calendar.period===period,period);
  for(const width of [390,320]){
   await page.setViewportSize({width,height:844});
   const cards=await page.locator('.cal-external-card').evaluateAll(es=>es.map(e=>{const t=e.querySelector('.cal-local-card-title'),d=e.querySelector('.cal-event-date-row'),m=e.querySelector('.cal-event-card-main');return {id:e.dataset.id,overflow:e.scrollWidth>e.clientWidth+1,titleHeight:t.getBoundingClientRect().height,lineHeight:parseFloat(getComputedStyle(t).lineHeight),dateBelow:d.getBoundingClientRect().top>=m.getBoundingClientRect().bottom};}));
   for(const card of cards){assert.equal(card.overflow,false,card.id);assert.ok(card.titleHeight<=card.lineHeight*2+1,card.id);assert.ok(card.dateBelow,card.id);}
   await page.locator('.cal-external-card').first().scrollIntoViewIfNeeded();await page.waitForFunction(()=>[...document.querySelectorAll('.cal-external-card img')].slice(0,4).every(im=>im.complete),null,{timeout:20000});await page.locator('#device').screenshot({path:path.join(__dirname,`../output/activities-${period}-${width}-20261217.png`)});
  }
 }
 const ids=['event-petfair-asia-2027','event-tops-shanghai-2028','event-tabo-rongrong-christmas-2026','event-dogbuddy-qingpu-newcity-2026','event-british-library-cats-2026','event-yuyuan-christmas-pet-market-2026','event-ace-pet-zone-2026'];
 for(const id of ids){
  await page.goto('http://127.0.0.1:4173/#/pages/local-detail/index?id='+id);await page.reload();await page.waitForFunction(id=>window.MiniPreview?.current?.data.item?.id===id,id);
  assert.equal(await page.locator('.photo-zoom').count(),0);
  if(id!=='event-ace-pet-zone-2026')await page.waitForFunction(()=>{const im=document.querySelector('.scene-photo');return im&&im.complete&&im.naturalWidth>0;},null,{timeout:20000});
  else assert.equal(await page.locator('.event-scene').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(255, 240, 238)');
  if(id==='event-dogbuddy-qingpu-newcity-2026'||id==='event-yuyuan-christmas-pet-market-2026') {
   const sourceWidth=await page.locator('.scene-photo').evaluate(e=>e.getBoundingClientRect().width);
   await page.locator('.scene-photo').click();await page.locator('.viewer-stage img').waitFor();
   const zoomed=await page.locator('.viewer-stage img').evaluate(e=>e.getBoundingClientRect().width);
   assert.ok(zoomed<=sourceWidth+30);
   assert.equal(await page.locator('.image-viewer').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(250, 247, 245)');
   assert.ok(await page.locator('.image-viewer').evaluate(e=>{const height=e.getBoundingClientRect().height,screen=e.closest('#overlay').getBoundingClientRect().height;return height/screen>.60&&height/screen<.68;}));
   await page.getByRole('button',{name:'放大图片',exact:true}).click();
   assert.ok(await page.locator('.viewer-stage img').evaluate(e=>e.getBoundingClientRect().width)>zoomed);
   await page.getByRole('button',{name:'放大图片',exact:true}).click();
   assert.ok(await page.locator('.viewer-stage').evaluate(e=>e.scrollWidth>e.clientWidth||e.scrollHeight>e.clientHeight));
   await page.getByRole('button',{name:'恢复完整图片',exact:true}).click();
   await page.locator('#device').screenshot({path:path.join(__dirname,'../output/activity-image-viewer-'+id+'-20261217.png')});
   await page.getByRole('button',{name:'关闭图片',exact:true}).click();
   assert.equal(await page.locator('.image-viewer').count(),0);
  }
  await page.setViewportSize({width:390,height:844});await page.locator('#device').screenshot({path:path.join(__dirname,'../output/activity-detail-'+id+'-20261217.png')});
 }
 await page.goto('http://127.0.0.1:4173/#/pages/community/index?feed=activities');await page.reload();await page.waitForFunction(()=>window.MiniPreview?.current?.data.calendar?.externalItems?.length);
 const thumbnail=page.locator('.cal-external-card img').first();await thumbnail.waitFor();await thumbnail.click();await page.locator('.viewer-stage img').waitFor();
 assert.equal(await page.evaluate(()=>window.MiniPreview.current.route),'pages/community/index');
 await page.getByRole('button',{name:'关闭图片',exact:true}).click();
 assert.deepEqual(errors,[]);console.log('PASS: upcoming/past list cards at 320/390px; two-line titles; date footer; five source images in details; warm fallback without yellow; isolated browser.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
