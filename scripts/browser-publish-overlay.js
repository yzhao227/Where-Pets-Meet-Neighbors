const path=require('node:path'),assert=require('node:assert/strict');
const {createRequire}=require('node:module');
const req=process.env.PET_RUNTIME_MODULES?createRequire(path.join(process.env.PET_RUNTIME_MODULES,'check.js')):require;
const {chromium}=req('playwright'),root=path.resolve(__dirname,'..');
(async()=>{
 const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 try{
 const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage(),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto('http://127.0.0.1:4173/#/pages/community/index');
 await page.waitForFunction(()=>window.MiniPreview?.current&&!window.MiniPreview.current.data.loading);
 const ready=route=>page.waitForFunction(route=>window.MiniPreview.current.route===route&&!window.MiniPreview.current.data.loading,route);
 for(const [label,route]of [['首页','pages/community/index'],['爱心岛','pages/market/index'],['消息','pages/messages/index'],['我的','pages/me/index']]){
  await page.locator('#native-tabs').getByRole('button',{name:label,exact:true}).click();await ready(route);
  await page.locator('#mini-page').evaluate(el=>{el.scrollTop=Math.min(230,el.scrollHeight-el.clientHeight);});
  const before=await page.evaluate(()=>{window.__overlayOrigin=window.MiniPreview.current;return {route:window.MiniPreview.current.route,feed:window.MiniPreview.current.data.feed,kind:window.MiniPreview.current.data.kind,scroll:document.getElementById('mini-page').scrollTop,stack:getCurrentPages().length,url:location.href};});
  await page.getByRole('button',{name:'打开发布菜单',exact:true}).click();await page.locator('.publish-layer.is-entered').waitFor();await page.waitForTimeout(300);
  const opened=await page.evaluate(()=>({same:window.__overlayOrigin===window.MiniPreview.current,route:window.MiniPreview.current.route,scroll:document.getElementById('mini-page').scrollTop,url:location.href,blur:getComputedStyle(document.querySelector('.publish-backdrop')).backdropFilter,blocked:document.getElementById('mini-page').inert}));
  assert.equal(opened.same,true);assert.equal(opened.route,before.route);assert.equal(opened.url,before.url);assert.equal(opened.scroll,before.scroll);assert.equal(opened.blocked,true);assert.match(opened.blur,/blur/);
  assert.equal(await page.locator('#native-tabs .publish-trigger').innerText(),'');assert.equal(await page.locator('#native-tabs .action-tab.is-selected').innerText(),label);
  await page.locator('#device').screenshot({path:path.join(root,'output/publish-overlay-'+route.split('/')[1]+'-20261216.png')});
  await page.getByRole('button',{name:'收起发布菜单',exact:true}).click();await page.locator('.publish-layer').waitFor({state:'detached'});
  const after=await page.evaluate(()=>({same:window.__overlayOrigin===window.MiniPreview.current,route:window.MiniPreview.current.route,feed:window.MiniPreview.current.data.feed,kind:window.MiniPreview.current.data.kind,scroll:document.getElementById('mini-page').scrollTop,stack:getCurrentPages().length,url:location.href,blocked:document.getElementById('mini-page').inert}));
  assert.equal(after.same,true);assert.equal(after.blocked,false);for(const key of Object.keys(before))assert.deepEqual(after[key],before[key]);
 }
 // Backdrop dismissal and selecting a form have different navigation semantics.
 await page.getByRole('button',{name:'打开发布菜单',exact:true}).click();await page.locator('.publish-layer.is-entered').waitFor();await page.locator('.publish-backdrop').click({position:{x:20,y:60}});await page.locator('.publish-layer').waitFor({state:'detached'});assert.equal(await page.evaluate(()=>window.MiniPreview.current.route),'pages/me/index');
 await page.getByRole('button',{name:'打开发布菜单',exact:true}).click();await page.locator('.publish-layer.is-entered').waitFor();await page.getByRole('button',{name:'分享日常',exact:true}).click();await ready('pages/compose/index');assert.equal(await page.locator('#mini-page').evaluate(el=>el.inert),false);await page.locator('#native-back').click();await ready('pages/me/index');
 await page.setViewportSize({width:320,height:640});await page.getByRole('button',{name:'打开发布菜单',exact:true}).click();await page.locator('.publish-layer.is-entered').waitFor();await page.waitForTimeout(300);await page.locator('#device').screenshot({path:path.join(root,'output/publish-overlay-small-20261216.png')});
 const bounds=await page.locator('.publish-popover').boundingBox();assert.ok(bounds.x>=0&&bounds.x+bounds.width<=320&&bounds.y>=0);await page.keyboard.press('Escape');await page.locator('.publish-layer').waitFor({state:'detached'});
 assert.deepEqual(errors,[]);console.log('Four tabs: route, instance, feed/kind, stack and scroll preserved; backdrop blur and dismissal, form/back, 320px layout and Escape passed.');
 await context.close();
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
