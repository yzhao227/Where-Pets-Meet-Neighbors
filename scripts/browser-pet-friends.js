const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {createRequire}=require('node:module');
const root=path.resolve(__dirname,'..');
const req=process.env.PET_RUNTIME_MODULES?createRequire(path.join(process.env.PET_RUNTIME_MODULES,'check.js')):require;
const {chromium}=req('playwright');
const {createSeed,newUser}=require(root+'/miniprogram/data/seed');
const {createDemoService}=require(root+'/miniprogram/services/demo');
const curated=require(root+'/miniprogram/data/curated').CURATED_POSTS;
(async()=>{
 let seed=createSeed(Date.now());const photo=curated.find(x=>x.id==='knowledge-052');const cat=curated.find(x=>x.id==='photo-b004-mammal-01');
 const users=[['sample-a','桃桃','dog',photo.images[0]],['sample-b','栗子','dog',photo.images[0]],['sample-c','糯米','cat',cat.images[0]]];
 for(const [id,name,type,image] of users)seed.users.push({...newUser(id,false),nickname:'样张主人',pets:[{id:'pet-'+id,name,type,photo:image,ageMonths:24,ageRecordedAt:Date.now()}]});
 seed.users.find(x=>x.id==='sample-a').pets.push({id:'second-pet',name:'豆豆',type:'dog',photo:photo.images[0],ageMonths:12});
 seed.currentUserId='sample-a';const api=createDemoService({getStorageSync:()=>structuredClone(seed),setStorageSync:(_,v)=>seed=structuredClone(v)});
 await api.call('bootstrap');
 for(const [id]of users){seed.currentUserId=id;await api.call('demoVerifyIdentity',{consent:{accepted:true,termsVersion:'2026-09-29',privacyVersion:'2026-09-29'}});await api.call('savePetFriendCard',{petId:'pet-'+id,expectedRevision:0,enabled:true,city:'上海',district:'闵行',size:'small',energy:'medium',meeting:'outdoor',traits:['慢热','喜欢散步'],note:'喜欢闻闻草地，也喜欢安静地陪伴。先一起散个步吧。'});}
 seed.currentUserId='sample-b';const hub=await api.call('getPetFriendHub',{petId:'pet-sample-b'});const own=hub.items.find(x=>x.ownerId==='sample-a');await api.call('choosePetFriend',{petId:'pet-sample-b',targetUserId:'sample-a',targetPetId:'pet-sample-a',fromVersion:hub.own.version,toVersion:own.version,choice:'like'});seed.currentUserId='sample-a';
 fs.writeFileSync(root+'/output/home-friendship-sample-credits.json',JSON.stringify({note:'虚构人物、宠物名字、区域与年龄，仅用于隔离浏览器样张；照片来自已有CC0目录。照片不代表真实推荐或报名。',images:[photo.imageCredits[0],cat.imageCredits[0]]},null,2));
 const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 try{
 const ctx=await browser.newContext({viewport:{width:430,height:980},deviceScaleFactor:1});
 await ctx.addInitScript(seed=>{if(location.origin==='http://127.0.0.1:4173')localStorage.setItem('youban-preview:youban.demo.v1',JSON.stringify(seed));},seed);
 const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:4173/#/pages/community/index?feed=friends');
 await page.waitForFunction(()=>window.MiniPreview?.current?.data.friendship?.card);
 await page.addStyleTag({content:'.pf-eyebrow{font-size:0!important}.pf-eyebrow:after{content:"视觉样张 · 虚构资料";font-size:11px;letter-spacing:1px}.pf-local-note:after{content:" · 照片 CC0 / W.carter"}'});
 await page.locator('.pf-pet-photo').evaluate(img=>img.decode().catch(()=>{}));
 await page.locator('#device').screenshot({path:root+'/output/home-friendship-preview-20261216.png'});
 assert.equal(await page.locator('.pf-pet-name').innerText(),'栗子');
 await page.getByRole('button',{name:'筛选',exact:true}).click();await page.getByRole('button',{name:'猫咪',exact:true}).click();await page.getByRole('button',{name:'看看小伙伴',exact:true}).click();await page.waitForFunction(()=>window.MiniPreview.current.data.friendship.card?.name==='糯米');
 await page.getByRole('button',{name:'筛选 · 1',exact:true}).click();await page.getByRole('button',{name:'重置',exact:true}).click();await page.getByRole('button',{name:'看看小伙伴',exact:true}).click();await page.waitForFunction(()=>window.MiniPreview.current.data.friendship.card?.name==='栗子');
 const swipe=async dx=>{const box=await page.locator('.pf-pet-card').boundingBox();const x=box.x+box.width/2,y=box.y+130;await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+dx,y+2,{steps:8});await page.mouse.up();};
 await swipe(-120);await page.waitForFunction(()=>window.MiniPreview.current.data.friendship.card?.name==='糯米');
 await page.getByRole('button',{name:'撤回上一次选择'}).click();await page.waitForFunction(()=>window.MiniPreview.current.data.friendship.card?.name==='栗子');await page.waitForTimeout(450);
 await swipe(120);await page.getByRole('button',{name:'跟主人聊聊',exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('youban-preview:youban.demo.v1')).chatMessages.length),0);
 await page.locator('#device').screenshot({path:root+'/output/home-friendship-match-20261216.png'});
 await page.getByRole('button',{name:'跟主人聊聊',exact:true}).click();await page.waitForFunction(()=>window.MiniPreview.current.route==='social/pages/chat/index');
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('youban-preview:youban.demo.v1')).chatMessages.length),0);
 await page.locator('#native-back').click();await page.waitForFunction(()=>window.MiniPreview.current.route==='pages/community/index'&&!window.MiniPreview.current.data.friendship.loading);
 await page.getByRole('button',{name:'交友资料',exact:true}).click();await page.getByPlaceholder('区域，例如闵行（选填）').fill('徐汇');await page.getByRole('button',{name:'保存资料',exact:true}).click();await page.waitForFunction(()=>!window.MiniPreview.current.data.friendship.sheet&&!window.MiniPreview.current.data.friendship.loading);
 assert.equal(await page.evaluate(()=>window.MiniPreview.current.data.friendship.own.district),'徐汇');
 await page.locator('.pf-pet-picker').click();await page.getByRole('button',{name:'豆豆',exact:true}).click();await page.getByRole('button',{name:'设置交友资料',exact:true}).waitFor();assert.equal(await page.evaluate(()=>window.MiniPreview.current.data.friendship.matches.length),0);
 await page.getByRole('button',{name:'设置交友资料',exact:true}).click();assert.equal(await page.getByPlaceholder('城市，例如上海').inputValue(),'');assert.equal(await page.getByPlaceholder('区域，例如闵行（选填）').inputValue(),'');
 await page.locator('#device').screenshot({path:root+'/output/home-friendship-settings-20261216.png'});
 await page.getByRole('button',{name:'关闭',exact:true}).click();await page.locator('.pf-pet-picker').click();await page.getByRole('button',{name:'桃桃',exact:true}).click();await page.waitForFunction(()=>window.MiniPreview.current.data.friendship.card?.name==='栗子');
 await page.setViewportSize({width:375,height:812});await page.locator('#device').screenshot({path:root+'/output/home-friendship-small-20261216.png'});assert.ok(await page.evaluate(()=>document.querySelector('#mini-page').scrollWidth<=document.querySelector('#mini-page').clientWidth+1));
 const cdp=await ctx.newCDPSession(page);await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true});const box=await page.locator('.pf-pet-card').boundingBox(),sx=box.x+box.width/2,sy=box.y+150;
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:sx,y:sy}]});for(let i=1;i<=6;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:sx-i*20,y:sy+2}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForFunction(()=>window.MiniPreview.current.data.friendship.card?.name==='糯米');
 const originUrl=page.url();await page.getByRole('button',{name:'打开发布菜单',exact:true}).click();await page.locator('.publish-layer.is-entered').waitFor();assert.equal(page.url(),originUrl);await page.waitForTimeout(300);await page.locator('#device').screenshot({path:root+'/output/publish-overlay-friendship-20261216.png'});
 const routes=[['post','pages/compose/index'],['adoption','market/pages/compose/index'],['care','market/pages/compose/index'],['hospital','market/pages/compose/index'],['carer','market/pages/mine/index']];
 for(const [id,route]of routes){if(!await page.locator('.publish-layer').count()){await page.getByRole('button',{name:'打开发布菜单',exact:true}).click();await page.locator('.publish-layer.is-entered').waitFor();}await page.locator('.publish-option[data-id="'+id+'"]').click();await page.waitForFunction(route=>window.MiniPreview.current.route===route,route);await page.locator('#native-back').click();await page.waitForFunction(()=>window.MiniPreview.current.route==='pages/community/index');assert.equal(page.url(),originUrl);}
 await page.getByRole('button',{name:'首页',exact:true}).click();await page.getByRole('button',{name:'发现',exact:true}).click();await page.waitForFunction(()=>window.MiniPreview.current.data.feed==='discover'&&!window.MiniPreview.current.data.loading);assert.equal(await page.locator('.publish-shortcut').count(),0);
 await page.getByRole('button',{name:'交友',exact:true}).click();await page.waitForFunction(()=>!window.MiniPreview.current.data.friendship.loading);await page.getByRole('button',{name:'活动',exact:true}).click();await page.waitForFunction(()=>window.MiniPreview.current.data.calendar&&!window.MiniPreview.current.data.calendar.loading);await page.getByRole('button',{name:'交友',exact:true}).click();await page.waitForFunction(()=>!window.MiniPreview.current.data.friendship.loading);
 assert.deepEqual(errors,[]);console.log('Sample: rendered, filter/reset, left swipe, undo, right swipe, mutual match, chat without auto-message passed');
 await ctx.close();
 const empty=await browser.newContext({viewport:{width:390,height:844}});const ep=await empty.newPage();await ep.goto('http://127.0.0.1:4173/#/pages/community/index?feed=friends');await ep.getByRole('button',{name:'添加宠物资料',exact:true}).waitFor();await ep.locator('#device').screenshot({path:root+'/output/home-friendship-empty-20261216.png'});assert.equal(await ep.locator('.pf-pet-card').count(),0);await ep.getByRole('button',{name:'添加宠物资料',exact:true}).click();await ep.waitForFunction(()=>window.MiniPreview.current.route==='pages/register/index');console.log('Clean context: honest empty screen and verification before adding pets passed');await empty.close();
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
