// Regression: the public trial must fit inside the simulated phone, not the host window.
const assert=require('node:assert/strict'),path=require('node:path');
const {createRequire}=require('node:module');
const req=process.env.PET_RUNTIME_MODULES?createRequire(path.join(process.env.PET_RUNTIME_MODULES,'check.js')):require;
const {chromium}=req('playwright');
(async()=>{const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});try{
 const context=await browser.newContext(),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 for(const [width,height] of [[390,844],[320,667],[1440,1000]]){
  await page.setViewportSize({width,height});await page.goto('http://127.0.0.1:4173/#/pages/community/index?feed=friends');await page.reload();
  await page.getByRole('button',{name:'免注册体验 ›',exact:true}).click();await page.locator('.pf-trial-page').waitFor();
  const geometry=await page.evaluate(()=>{
   const box=s=>document.querySelector(s).getBoundingClientRect(),scroller=document.querySelector('#mini-page');
   return {overflow:scroller.scrollHeight-scroller.clientHeight,navBottom:box('.community-navbar').bottom,tabsTop:box('.feed-navigation').top,photoTop:box('.pf-pet-photo-wrap').top,panelTop:box('.friendship-panel').top,tabsBottom:box('.feed-navigation').bottom,hintBottom:box('.pf-swipe-hint').bottom,tabbarTop:box('.action-tabbar').top,photoHeight:box('.pf-pet-photo-wrap').height,controlsBottom:box('.pf-trial-controls').bottom,hintTop:box('.pf-swipe-hint').top};
  });
  console.log(width,height,geometry);assert.ok(geometry.overflow<=2,'trial must not scroll under navigation');assert.ok(geometry.tabsTop>=geometry.navBottom-1);assert.ok(geometry.photoTop>=geometry.tabsBottom-1);assert.ok(geometry.hintBottom<=geometry.tabbarTop,'hint must clear bottom navigation');assert.ok(Math.abs(geometry.photoTop-geometry.panelTop)<=1,'no white strip above photo');assert.ok(geometry.photoHeight>=150,'photo must remain useful');assert.ok(geometry.hintTop-geometry.controlsBottom<=10,'trial controls stay near hint');
  console.log('Trial photo:',await page.locator('.pf-pet-photo').getAttribute('src'));
  await page.waitForFunction(()=>{const im=document.querySelector('.pf-pet-photo');return im?.complete&&im.naturalWidth>0},null,{timeout:30000});
  await page.locator('#device').screenshot({path:path.join(__dirname,`../output/friendship-fit-${width}.png`)});
  const firstName=await page.evaluate(()=>window.MiniPreview.current.data.friendship.card.name);
  await page.getByRole('button',{name:'想认识',exact:true}).click();
  await page.waitForFunction(()=>window.MiniPreview.current.data.friendship.matches.length===1&&!window.MiniPreview.current.data.friendship.busy);
  await page.locator('.pf-trial-friends-entry').click();await page.locator('.pf-match-row').waitFor();
  assert.equal(await page.locator('.pf-match-row').count(),1);
  await page.locator('.pf-match-row').click();await page.getByRole('button',{name:'‹ 返回新朋友',exact:true}).waitFor();
  assert.ok((await page.locator('.pf-detail-panel .pf-empty-title').textContent()).includes(firstName));
  await page.getByRole('button',{name:'‹ 返回新朋友',exact:true}).click();await page.locator('.pf-match-row').waitFor();
  if(width===390)await page.locator('#device').screenshot({path:path.join(__dirname,'../output/friendship-trial-list-390.png')});
  await page.getByRole('button',{name:'关闭',exact:true}).click();
  await page.locator('.feed-tab[data-id=discover]').click();await page.getByRole('button',{name:'宠邻',exact:true}).click();
  await page.locator('.pf-trial-friends-entry').click();assert.equal(await page.locator('.pf-match-row').count(),1);await page.getByRole('button',{name:'关闭',exact:true}).click();
  await page.getByRole('button',{name:'添加我的宠物 ›',exact:true}).click();await page.waitForURL('**/pages/profile/index?section=pets');await page.locator('#native-back').click();await page.locator('.pf-trial-page').waitFor();
  const rounds=[];
  for(let round=0;round<12;round++){
   await page.getByRole('button',{name:'再体验一次',exact:true}).click();
   const cards=await page.evaluate(()=>window.MiniPreview.current.data.friendship.items.map(x=>({id:x.petId,photo:x.photo})));
   assert.equal(cards.length,5);for(const card of cards)assert.ok(!rounds.slice(-10).flat().some(x=>x.id===card.id||x.photo===card.photo));rounds.push(cards);
  }
  for(let n=0;n<5;n++){
   await page.getByRole('button',{name:'暂时跳过',exact:true}).click();
   await page.waitForFunction(expected=>window.MiniPreview.current.data.friendship.items.length===expected&&!window.MiniPreview.current.data.friendship.busy,4-n);
   await page.waitForTimeout(410);
  }
  await page.getByText('本轮 5 只宠物已看完',{exact:true}).waitFor();
  await page.getByRole('button',{name:'退出体验',exact:true}).click();await page.getByRole('button',{name:'免注册体验 ›',exact:true}).waitFor();
 }
 assert.deepEqual(errors,[]);console.log('PASS: phone viewport fit and trial controls across three viewports');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
