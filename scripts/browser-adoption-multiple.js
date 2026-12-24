'use strict';
const {chromium}=require((process.env.PET_RUNTIME_MODULES||'/Users/yangzhao/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules')+'/playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:4173/?adoptionTrial=1#/pages/market/index');
 const ready=()=>page.waitForFunction(()=>window.AdoptionTrial&&!MiniPreview.current.data.loading&&!MiniPreview.current.data.busy);
 const open=async()=>{await ready();if(!await page.locator('#trial-tools').evaluate(el=>el.open))await page.locator('#trial-tools>summary').click();};
 await ready();
 await page.evaluate(async()=>{
  const {session:s,api}=AdoptionTrial,version='adoption-docs-2026-12-16-v1';
  const id=(await api.call('createMarketListing',{kind:'adoption',...s.examples.form,petType:'cat',free:true,consentVersion:version,requestId:'browser-multiple',photoTickets:[s.samplePhoto()],adoptionDetails:s.examples.details})).item.id;
  s.switchRole('reviewer');await api.call('reviewMarketListing',{id,decision:'approved',confirmed:true,checks:{source:true,pet:true,health:true,free:true,privacy:true}});
  s.switchRole('adopter');await api.call('applyMarket',{id,conditions:{...s.examples.conditions,adultConfirmed:true},accepted:true,consentVersion:version,portraitTicket:s.samplePhoto('portrait')});
  await AdoptionTrial.go('owner');
 });await ready();
 const original=await page.evaluate(()=>AdoptionTrial.session.listing().applications[0]);
 await open();await page.locator('#trial-add-applicants').click();await page.waitForFunction(()=>AdoptionTrial.session.listing().applications.length===3&&!MiniPreview.current.data.loading);await ready();
 assert.deepEqual(await page.evaluate(()=>AdoptionTrial.session.listing().applications[0]),original);
 assert.equal(await page.locator('.adoption-applicant').count(),3);
 assert.equal(await page.locator('.adoption-applicant-details').count(),0);
 await page.locator('#toast').waitFor({state:'hidden'});
 for(const width of [390,320]){
  await page.setViewportSize({width,height:844});await page.locator('.adoption-applicant').first().scrollIntoViewIfNeeded();
  assert.equal(await page.evaluate(()=>document.querySelector('#mini-page').scrollWidth<=document.querySelector('#mini-page').clientWidth),true);
  for(const card of await page.locator('.adoption-applicant').all()){
   await card.locator('.adoption-applicant-summary').click();
   for(const name of ['聊一聊','选择这位','婉拒'])assert.equal(await card.getByRole('button',{name,exact:true}).count(),1);
   await card.locator('.adoption-applicant-summary').click();
  }
  await page.screenshot({path:'output/adoption-multiple-'+width+'-20261223.png'});
 }
 await page.reload();await ready();assert.equal(await page.locator('.adoption-applicant').count(),3);
 await open();assert.equal(await page.locator('#trial-add-applicants').isEnabled(),false);await page.keyboard.press('Escape');
 const ids=await page.evaluate(()=>AdoptionTrial.session.listing().applications.map(a=>a.userId));
 // Each chat action must open its own applicant, without sending any message.
 for(let index=0;index<3;index++){
  await page.locator('.adoption-applicant-summary').nth(index).click();
  await page.locator('.adoption-applicant').nth(index).getByRole('button',{name:'聊一聊',exact:true}).click();
  await page.waitForFunction(()=>MiniPreview.current.route==='social/pages/chat/index'&&!MiniPreview.current.data.loading);
  const members=await page.evaluate(()=>MiniPreview.current.data.members.map(m=>m.id));assert.ok(members.includes(ids[index]),JSON.stringify(members));
  await page.evaluate(()=>AdoptionTrial.go('owner'));await ready();
 }
 await page.locator('.adoption-applicant-summary').nth(2).click();
 await page.locator('.adoption-applicant').nth(2).getByRole('button',{name:'婉拒',exact:true}).click();
 await page.getByRole('dialog').getByRole('button',{name:'确认婉拒',exact:true}).click();await ready();
 await open();await page.locator('#trial-role').getByRole('button',{name:'领养人',exact:true}).click();await ready();
 assert.equal(await page.getByRole('group',{name:'当前模拟申请人',exact:true}).count(),1);
 const selectedBefore=await page.evaluate(()=>AdoptionTrial.session.currentApplicantId());
 await page.evaluate(()=>{window.pickerButton=document.querySelector('#trial-applicant button');MiniPreview.current.setData({busy:true});});
 await page.getByRole('group',{name:'当前模拟申请人',exact:true}).getByRole('button',{name:'模拟申请人3',exact:true}).click();
 assert.equal(await page.evaluate(()=>AdoptionTrial.session.currentApplicantId()),selectedBefore);
 await page.evaluate(async()=>{MiniPreview.current.setData({busy:false});await AdoptionTrial.api.call('listMessages');});
 assert.equal(await page.evaluate(()=>window.pickerButton===document.querySelector('#trial-applicant button')),true);
 for(const width of [390,320]){
   await page.setViewportSize({width,height:844});await page.locator('#trial-applicant').scrollIntoViewIfNeeded();
   assert.equal(await page.locator('#trial-applicant button[aria-pressed="true"]').count(),1);
   assert.equal(await page.locator('#trial-applicant').evaluate(el=>el.scrollWidth<=el.clientWidth),true);
   await page.locator('#toast').waitFor({state:'hidden'});
   await page.screenshot({path:'output/adoption-applicant-buttons-'+width+'-20261223.png'});
 }

 await page.getByRole('group',{name:'当前模拟申请人',exact:true}).getByRole('button',{name:'模拟申请人3',exact:true}).click();await ready();
 await page.locator('#trial-applicant-messages').click();await ready();
 await page.waitForFunction(()=>MiniPreview.current.route==='pages/messages/index'&&!MiniPreview.current.data.loading);
 assert.equal(await page.locator('.message-title').filter({hasText:'领养申请结果'}).count(),1);
 assert.equal(await page.locator('.message-title').filter({hasText:'收到领养邀请'}).count(),0);
 await page.setViewportSize({width:390,height:844});await page.locator('#toast').waitFor({state:'hidden'});
 await page.screenshot({path:'output/adoption-rejected-notice-390-20261223.png'});
 await page.locator('.message-card').filter({hasText:'领养申请结果'}).click();await ready();
 assert.equal(await page.evaluate(()=>MiniPreview.current.route),'market/pages/detail/index');
 assert.equal(await page.evaluate(()=>MiniPreview.current.data.item.applicationText),'已婉拒');
 await page.evaluate(()=>AdoptionTrial.go('owner'));await ready();
 await page.locator('.adoption-applicant-summary').nth(1).click();
 await page.locator('.adoption-applicant').nth(1).getByRole('button',{name:'选择这位',exact:true}).click();
 await page.getByRole('dialog').getByRole('button',{name:'确认选择',exact:true}).click();await ready();
 await page.waitForFunction(()=>AdoptionTrial.session.listing().status==='invited');
 assert.deepEqual(await page.evaluate(()=>AdoptionTrial.session.listing().applications.map(a=>a.status)),['pending','invited','rejected']);
 await open();await page.locator('#trial-next').click();await ready();
 assert.equal(await page.evaluate(()=>AdoptionTrial.session.currentApplicantId()),ids[1]);
 assert.equal(await page.locator('.adoption-applicant').count(),0);
 await open();await page.locator('#trial-applicant-messages').click();await ready();
 await page.waitForFunction(()=>MiniPreview.current.route==='pages/messages/index'&&!MiniPreview.current.data.loading);
 assert.equal(await page.locator('.message-title').filter({hasText:'收到领养邀请'}).count(),1);
 assert.equal(await page.locator('.message-title').filter({hasText:'领养申请结果'}).count(),0);
 await page.screenshot({path:'output/adoption-invited-notice-390-20261223.png'});
 await page.locator('.message-card').filter({hasText:'收到领养邀请'}).click();await ready();
 assert.equal(await page.evaluate(()=>MiniPreview.current.route),'market/pages/detail/index');
 assert.equal(await page.evaluate(async()=>{const result=await AdoptionTrial.api.call('listMessages');return result.items.find(m=>m.title==='收到领养邀请').isRead;}),true);

 await open();await page.getByRole('group',{name:'当前模拟申请人',exact:true}).getByRole('button',{name:'模拟申请人1',exact:true}).click();await ready();
 assert.equal(await page.locator('#mini-page').getByRole('button',{name:'接受邀请',exact:true}).count(),0);
 await page.getByRole('group',{name:'当前模拟申请人',exact:true}).getByRole('button',{name:'模拟申请人2',exact:true}).click();await ready();await page.keyboard.press('Escape');
 await page.locator('#mini-page').getByRole('button',{name:'接受邀请',exact:true}).click();
 await page.getByRole('dialog').getByRole('button',{name:'确认',exact:true}).click();await ready();
 await page.waitForFunction(()=>AdoptionTrial.session.listing().status==='matched');
 assert.deepEqual(await page.evaluate(()=>AdoptionTrial.session.listing().applications.map(a=>a.status)),['not_selected','selected','rejected']);
 assert.deepEqual(errors,[]);
 console.log('PASS: 3 distinct applicants, preserved original/reload, separate chat recipients, correct invitation identity, private applicant views, match status propagation, 320/390 layouts');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
