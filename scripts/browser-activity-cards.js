'use strict';
const path = require('node:path'), assert = require('node:assert/strict'), {createRequire} = require('node:module');
const {chromium} = createRequire(path.join(process.env.PET_RUNTIME_MODULES, 'check.js'))('playwright');
(async () => {
 const browser = await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 try {
  const context = await browser.newContext({viewport:{width:390,height:844}}), page = await context.newPage(), errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.clock.setFixedTime(new Date('2026-12-17T19:00:00+08:00'));
  const homeReady = () => page.waitForFunction(()=>window.MiniPreview?.current?.route==='pages/community/index' && window.MiniPreview.current.data.feed==='activities' && window.MiniPreview.current.data.calendar?.externalItems?.length);
  await page.goto('http://127.0.0.1:4173/#/pages/community/index?feed=activities'); await homeReady();
  assert.equal(await page.locator('.cal-event-cover-label,.cal-event-cover-note,.cal-event-photo-label').count(),0);
  await page.locator('.cal-external-card').first().click();
  await page.waitForFunction(()=>window.MiniPreview.current.route==='pages/local-detail/index'&&window.MiniPreview.current.data.item);
  await page.locator('#native-back').click(); await homeReady();
  await page.locator('.cal-external-card').first().click();
  await page.waitForFunction(()=>window.MiniPreview.current.route==='pages/local-detail/index');
  await page.reload(); await page.waitForFunction(()=>window.MiniPreview?.current?.data.item);
  await page.locator('#native-back').click(); await homeReady();
  for (const width of [390,320]) {
   await page.setViewportSize({width,height:844});
   assert.ok(await page.locator('.cal-external-card').first().evaluate(e=>e.scrollWidth<=e.clientWidth+1));
   await page.locator('#device').screenshot({path:path.join(__dirname,'../output/activity-cards-'+width+'-20261217.png')});
  }
  await page.evaluate(()=>window.MiniPreview.current.calendarSelectPeriod({currentTarget:{dataset:{id:'past'}}}));
  await page.waitForFunction(()=>window.MiniPreview.current.data.calendar.period==='past');
  const id='event-monaco-dog-show-2026';
  const card=page.locator('.cal-external-card[data-id="'+id+'"]');
  await card.scrollIntoViewIfNeeded();
  const photo=card.locator('img');
  await photo.waitFor();
  await page.waitForFunction(id=>{const el=document.querySelector('.cal-external-card[data-id="'+id+'"] img');return el&&el.complete&&el.naturalWidth>0;},id,{timeout:20000});
  assert.equal(await card.locator('.cal-event-ticket').count(),0);
  const photoUrl=await photo.getAttribute('src');
  await card.screenshot({path:path.join(__dirname,'../output/activity-photo-20261217.png')});
  await photo.evaluate(el=>el.dispatchEvent(new Event('error')));
  await card.locator('.cal-event-ticket').waitFor();
  assert.equal(await card.locator('img').count(),0);
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({result:'PASS',checks:['stacked return to activities','reloaded detail return to activities','redundant cover labels removed','320/390px card overflow','real source image loads before ticket cover','image error restores ticket fallback'],photoUrl}));
 } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
