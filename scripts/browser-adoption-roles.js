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
  await open();
  for(const [role,label] of [['reviewer','审核员'],['adopter','领养人'],['owner','送养人']]){
    await open();await page.locator('#trial-role').getByRole('button',{name:label,exact:true}).click({timeout:3000});
    await page.waitForFunction(role=>AdoptionTrial.session.role()===role,role);await ready();
    assert.equal(await page.locator('#trial-title').textContent(),'领养体验');
    assert.equal(await page.locator('#trial-status, #trial-role-badge, #trial-role-label, #trial-hint').count(),0);
    assert.equal(await page.locator('#trial-role button[aria-pressed="true"]').textContent(),label);
    assert.equal(await page.locator('#trial-role-current').textContent(),'当前身份：'+label);
    assert.match(await page.locator('#trial-role-status').textContent(),new RegExp('已切换为'+label));
    assert.equal(await page.locator('#trial-tools').evaluate(el=>el.open),true);
    assert.equal(await page.locator('#trial-sample').isVisible(),true);
  }
  // Preserve an owner's pending form while switching to review and back.
  await open();await page.locator('#trial-sample').click();await page.evaluate(()=>MiniPreview.current.input({currentTarget:{dataset:{field:'title'}},detail:{value:'保留我的送养草稿'}}));
  await open();await page.locator('#trial-role').getByRole('button',{name:'审核员',exact:true}).click();await ready();
  await open();await page.locator('#trial-role').getByRole('button',{name:'送养人',exact:true}).click();await ready();
  assert.equal(await page.evaluate(()=>MiniPreview.current.data.form.title),'保留我的送养草稿');
  await open();await page.evaluate(()=>MiniPreview.current.setData({busy:true}));
  await page.locator('#trial-role').getByRole('button',{name:'审核员',exact:true}).click();
  assert.equal(await page.evaluate(()=>AdoptionTrial.session.role()),'owner');assert.match(await page.locator('#trial-role-status').textContent(),/保存或加载/);
  await page.evaluate(()=>MiniPreview.current.setData({busy:false}));await page.keyboard.press('Escape');
  await page.evaluate(async()=>{MiniPreview.current.consent();await MiniPreview.current.submit();});await ready();
  await page.waitForFunction(()=>AdoptionExperience.nextStep(AdoptionTrial.session.listing()).id==='review');
  await page.evaluate(()=>MiniPreview.navigate('/pages/market/index',true));await ready();
  await open();await page.locator('#trial-role').getByRole('button',{name:'审核员',exact:true}).click();await ready();
  assert.equal(await page.evaluate(()=>MiniPreview.current.route),'market/pages/detail/index');
  assert.equal(await page.evaluate(()=>MiniPreview.current.data.isAdmin),true);
  assert.equal(await page.locator('#mini-page').getByRole('button',{name:'核实并通过',exact:true}).count(),1);
  await open();assert.equal(await page.locator('#trial-sample').isVisible(),true);assert.equal(await page.locator('#trial-sample').isEnabled(),false);assert.match(await page.locator('#trial-sample').textContent(),/无需预填/);assert.equal(await page.locator('#trial-current-title').textContent(),'审核送养信息');
  assert.equal(await page.locator('#trial-following-title').textContent(),'提交领养申请');assert.equal(await page.locator('#trial-after-label').textContent(),'审核通过后');
  assert.equal(await page.locator('#trial-next').textContent(),'前往审核送养信息');
  await open();await page.screenshot({path:'output/adoption-role-buttons-390.png'});
  await page.setViewportSize({width:320,height:667});await page.screenshot({path:'output/adoption-role-buttons-320.png'});
  await page.evaluate(async()=>{await AdoptionTrial.api.call('reviewMarketListing',{id:AdoptionTrial.session.listing().id,decision:'approved',confirmed:true,checks:{source:true,pet:true,health:true,free:true,privacy:true}});});await ready();await open();
  assert.equal(await page.evaluate(()=>AdoptionTrial.session.role()),'reviewer');
  assert.equal(await page.locator('#trial-current-title').textContent(),'提交领养申请');assert.equal(await page.locator('#trial-current-owner').textContent(),'负责角色 · 领养人');
  assert.equal(await page.locator('#trial-following-title').textContent(),'筛选并发出邀请');assert.equal(await page.locator('#trial-following-owner').textContent(),'负责角色 · 送养人');
  assert.equal(await page.locator('#trial-hint').count(),0);assert.equal(await page.locator('#trial-next').textContent(),'切换为领养人，前往提交领养申请');
  assert.equal(await page.locator('#trial-sample').isVisible(),true);assert.equal(await page.locator('#trial-sample').textContent(),'切换为领养人并预填');
  for(const width of [390,320]){
    await page.setViewportSize({width,height:844});await page.locator('.trial-panel').evaluate(el=>el.scrollTop=0);
    assert.equal(await page.evaluate(()=>{const next=document.querySelector('#trial-following').getBoundingClientRect(),action=document.querySelector('#trial-next').getBoundingClientRect(),roles=document.querySelector('#trial-role').getBoundingClientRect();return next.bottom<=action.top&&action.bottom<=roles.top;}),true);
    await page.screenshot({path:'output/adoption-flow-roles-'+width+'-20261223.png'});
    assert.equal(await page.evaluate(()=>{const p=document.querySelector('.trial-panel'),d=document.querySelector('#device'),r=p.getBoundingClientRect(),b=d.getBoundingClientRect();return p.scrollWidth<=p.clientWidth&&r.left>=b.left&&r.right<=b.right&&r.bottom<=b.bottom;}),true);
  }
  await page.locator('#trial-sample').click();await ready();
  assert.equal(await page.evaluate(()=>MiniPreview.current.route),'market/pages/apply/index');
  assert.ok(await page.evaluate(()=>MiniPreview.current.data.conditions.housing));
  assert.equal(await page.locator('#mini-page').getByRole('button',{name:'预填申请资料',exact:true}).count(),1);
  // Direct shortcut remains visible with tools collapsed; cancelling keeps user drafts.
  await page.locator('#mini-page textarea[data-field="housing"]').fill('保留我的申请条件');
  page.once('dialog',dialog=>dialog.dismiss());
  await page.locator('#mini-page').getByRole('button',{name:'预填申请资料',exact:true}).click();
  assert.equal(await page.evaluate(()=>MiniPreview.current.data.conditions.housing),'保留我的申请条件');
  await page.evaluate(()=>MiniPreview.current.setData({adultConfirmed:true,accepted:true}));
  page.once('dialog',dialog=>dialog.accept());
  await page.locator('#mini-page').getByRole('button',{name:'预填申请资料',exact:true}).click();
  assert.deepEqual(await page.evaluate(()=>MiniPreview.current.data.conditions),await page.evaluate(()=>AdoptionTrial.session.examples.conditions));
  assert.equal(await page.evaluate(()=>MiniPreview.current.data.adultConfirmed),false);
  assert.equal(await page.evaluate(()=>MiniPreview.current.data.accepted),false);
  assert.ok(await page.evaluate(()=>MiniPreview.current.data.portrait.ticketId));
  await page.reload();await ready();
  assert.deepEqual(await page.evaluate(()=>MiniPreview.current.data.conditions),await page.evaluate(()=>AdoptionTrial.session.examples.conditions));
  await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:'output/adoption-apply-prefill-390-20261223.png'});

  assert.equal(await page.evaluate(()=>MiniPreview.current.data.accepted),false);
  assert.equal(await page.evaluate(()=>AdoptionTrial.session.role()),'adopter');assert.equal(await page.evaluate(()=>AdoptionTrial.session.listing().applications.length),0);
  await open();assert.equal(await page.locator('#trial-next').textContent(),'前往提交领养申请');assert.equal(await page.locator('#trial-sample').isVisible(),true);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.deepEqual(errors,[]);
  const fresh=await browser.newPage({viewport:{width:390,height:844}});
  await fresh.goto('http://127.0.0.1:4173/?adoptionTrial=1#/pages/market/index');
  await fresh.waitForFunction(()=>window.AdoptionTrial&&!MiniPreview.current.data.loading);
  await fresh.locator('#trial-tools>summary').click();await fresh.locator('#trial-sample').click();
  await fresh.waitForFunction(()=>MiniPreview.current.route==='market/pages/compose/index'&&MiniPreview.current.data.form.title);
  assert.equal(await fresh.evaluate(()=>AdoptionTrial.session.listing()),null);
  assert.equal(await fresh.evaluate(()=>MiniPreview.current.data.accepted),false);
  await fresh.locator('#mini-page input[data-field="title"]').fill('我的原始送养内容');
  await fresh.locator('#trial-tools>summary').click();
  await fresh.locator('#trial-role').getByRole('button',{name:'审核员',exact:true}).click();
  await fresh.waitForFunction(()=>AdoptionTrial.session.role()==='reviewer'&&!MiniPreview.current.data.loading);
  fresh.once('dialog',dialog=>dialog.dismiss());await fresh.locator('#trial-sample').click();
  await fresh.waitForFunction(()=>MiniPreview.current.route==='market/pages/compose/index'&&!MiniPreview.current.data.loading);
  assert.equal(await fresh.evaluate(()=>MiniPreview.current.data.form.title),'我的原始送养内容');
  assert.equal(await fresh.evaluate(()=>AdoptionTrial.session.listing()),null);
  await fresh.screenshot({path:'output/adoption-prefill-role-feedback-390-20261223.png'});await fresh.close();
  console.log('PASS: visible prefill shortcut, cross-role prefill, cancellation preserves drafts, no auto submission, active role and switch feedback, busy guard, 320/390 layouts');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
