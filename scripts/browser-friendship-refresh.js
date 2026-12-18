const assert=require('node:assert/strict'),path=require('node:path');
const {createRequire}=require('node:module');
const req=process.env.PET_RUNTIME_MODULES?createRequire(path.join(process.env.PET_RUNTIME_MODULES,'check.js')):require;
const {chromium}=req('playwright');
(async()=>{const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});try{
 const context=await browser.newContext(),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 for(const [width,height] of [[390,844],[320,667]]){
  await page.setViewportSize({width,height});await page.goto('http://127.0.0.1:4173/#/pages/community/index?feed=friends');await page.reload();
  await page.locator('.pf-image-preloads img').first().waitFor({state:'attached'});
  const warmed=await page.locator('.pf-image-preloads img').first().getAttribute('src');
  await page.getByRole('button',{name:'免注册体验 ›',exact:true}).click();await page.locator('.pf-trial-page').waitFor();
  assert.equal(await page.locator('.pf-pet-photo').getAttribute('src'),warmed);
  const geometry=await page.evaluate(()=>{
   const box=s=>document.querySelector(s).getBoundingClientRect(),scroller=document.querySelector('#mini-page');
   const style=getComputedStyle(document.querySelector('.pf-pet-card'));
   const accent=getComputedStyle(document.querySelector('.pf-like')).backgroundColor;
   return {overflow:scroller.scrollHeight-scroller.clientHeight,hintBottom:box('.pf-swipe-hint').bottom,tabbarTop:box('.action-tabbar').top,photoHeight:box('.pf-pet-photo-wrap').height,controlsBottom:box('.pf-trial-controls').bottom,joinBottom:box('.pf-trial-join').bottom,controlsTop:box('.pf-trial-controls').top,accent,shadow:style.boxShadow,bottomRadius:style.borderBottomLeftRadius,preloadCount:document.querySelectorAll('.pf-image-preloads img').length};
  });
  assert.ok(geometry.overflow<=2);assert.ok(geometry.hintBottom<geometry.tabbarTop);assert.ok(geometry.photoHeight>=150);assert.notEqual(geometry.shadow,'none');assert.ok(parseFloat(geometry.bottomRadius)>0);assert.equal(geometry.preloadCount,2);assert.ok(geometry.controlsTop-geometry.joinBottom>=width/750*47);assert.equal(geometry.accent,'rgb(204, 74, 55)');
  console.log('GEOMETRY',width,geometry);
  const next=await page.evaluate(()=>window.MiniPreview.current.data.friendship.items[1].photo);
  assert.ok((await page.locator('.pf-image-preloads img').evaluateAll(nodes=>nodes.map(n=>n.src))).includes(next));
  await page.waitForFunction(()=>[document.querySelector('.pf-pet-photo'),...document.querySelectorAll('.pf-image-preloads img')].every(im=>im?.complete&&im.naturalWidth>0),null,{timeout:30000});
  await page.waitForFunction(()=>window.MiniPreview.current.data.friendship.imageReady&&getComputedStyle(document.querySelector('.pf-pet-photo')).opacity==='1');
  await page.locator('#device').screenshot({path:path.join(__dirname,`../output/friendship-coral-${width}-20261218.png`)});
  const begin=Date.now();await page.getByRole('button',{name:'想认识',exact:true}).click();
  await page.waitForFunction(src=>{const im=document.querySelector('.pf-pet-photo');return im?.src===src&&im.complete&&im.naturalWidth>0&&!window.MiniPreview.current.data.friendship.busy},next);
  console.log('PRELOADED_SWITCH_MS',width,Date.now()-begin);
  assert.deepEqual(errors,[]);
 }
 console.log('PASS coral palette, rounded floating card, lowered controls and smaller preloaded photos');
 const slow=await browser.newContext({viewport:{width:390,height:844}}),slowPage=await slow.newPage();
 let release;const gate=new Promise(r=>release=r),body=require('node:fs').readFileSync(path.join(__dirname,'../miniprogram/assets/story-cat.png'));
 await slow.route('https://thumb.wikimedia.org/**',async route=>{await gate;await route.fulfill({status:200,contentType:'image/png',body});});
 await slowPage.goto('http://127.0.0.1:4173/#/pages/community/index?feed=friends');
 await slowPage.getByRole('button',{name:'免注册体验 ›',exact:true}).click();
 await slowPage.locator('.pf-photo-loading').waitFor();
 assert.equal(await slowPage.locator('.pf-pet-photo').evaluate(el=>getComputedStyle(el).opacity),'0');
 release();await slowPage.waitForFunction(()=>window.MiniPreview.current.data.friendship.imageReady&&getComputedStyle(document.querySelector('.pf-pet-photo')).opacity==='1');
 assert.equal(await slowPage.locator('.pf-photo-loading').count(),0);await slow.close();
 const failed=await browser.newContext(),failedPage=await failed.newPage();await failed.route('https://thumb.wikimedia.org/**',route=>route.abort());
 await failedPage.goto('http://127.0.0.1:4173/#/pages/community/index?feed=friends');await failedPage.getByRole('button',{name:'免注册体验 ›',exact:true}).click();
 await failedPage.locator('.pf-photo-error').waitFor();assert.equal(await failedPage.locator('.pf-photo-loading').count(),0);await failed.close();
 console.log('PASS delayed image remains hidden until loaded; failed image shows error instead of permanent loading');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
