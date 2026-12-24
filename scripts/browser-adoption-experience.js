'use strict';
// Independent Playwright context; never connects to the user's browser profile.
const {chromium}=require((process.env.PET_RUNTIME_MODULES||'/Users/yangzhao/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules')+'/playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 try{
  const context=await browser.newContext({viewport:{width:1180,height:960}}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  await page.goto('http://127.0.0.1:4173/#/pages/market/index');
  await page.waitForFunction(()=>MiniPreview.current&&!MiniPreview.current.data.loading);
  await page.evaluate(()=>localStorage.setItem('youban-preview:trial-isolation-sentinel','keep'));
  const normalStorage=await page.evaluate(()=>JSON.stringify({...localStorage}));
  await page.screenshot({path:'output/adoption-integrated-entry.png',fullPage:true});
  await page.locator('#mini-page').getByRole('button',{name:'体验领养全流程',exact:true}).click({timeout:5000});
  await page.waitForFunction(()=>window.AdoptionTrial&&MiniPreview.current&&!MiniPreview.current.data.loading);
  assert.equal(new URL(page.url()).pathname,'/');assert.equal(new URL(page.url()).searchParams.get('adoptionTrial'),'1');
  assert.equal(await page.locator('#trial-tools').getAttribute('open'),null);
  const ready=()=>page.waitForFunction(()=>MiniPreview.current&&!MiniPreview.current.data.loading&&!MiniPreview.current.data.busy);
  const step=id=>page.waitForFunction(id=>AdoptionExperience.nextStep(AdoptionTrial.session.listing()).id===id,id);
  const button=name=>page.locator('#mini-page').getByRole('button',{name,exact:true});
  const openTools=async()=>{await ready();if(!await page.locator('#trial-tools').evaluate(el=>el.open))await page.locator('#trial-tools>summary').click();};
  const next=async()=>{await openTools();await page.locator('#trial-next').click();await ready();};
  const sample=async()=>{await openTools();await page.locator('#trial-sample').click();};
  const confirm=async()=>{await page.locator('#overlay .primary').click();await ready();};
  const checkGuided=async(kind)=>{
    const card=page.locator('#mini-page .adoption-guided');
    assert.equal(await card.count(),1);
    if(kind==='agreement'){
      assert.equal(await page.locator('.adoption-agreement-actions').isVisible(),false);
      assert.equal(await card.locator('.adoption-guided-heading').textContent(),'双方新增约定');
      assert.equal(await page.locator('.adoption-confirmation').count(),0);
    }
    if(kind==='agreement'){
      await card.locator('input[data-field="place"]').fill('示例公园东门');
      await card.locator('textarea[data-field="note"]').fill('提前一天确认时间。');
    }
    if(kind==='handover'){
      assert.equal(await card.locator('input[type="date"]').count(),1);
      assert.equal(await card.locator('input[type="time"]').count(),1);
      const form=await page.evaluate(()=>MiniPreview.current.data.workflowForm);
      const futureDate=new Date(Date.parse(form.date+'T12:00:00Z')+2*86400000).toISOString().slice(0,10);
      await card.locator('input[type="date"]').fill(futureDate);
      await card.locator('input[type="time"]').fill(form.time);
      assert.equal(await page.evaluate(()=>MiniPreview.current.data.workflowForm.time),form.time);
    }
    await card.getByRole('button',{name:/预览记录/}).click();
    assert.ok((await card.locator('.adoption-guided-preview').textContent()).length>5);
    const before=await page.evaluate(()=>MiniPreview.current.data.workflowForm);
    await card.getByRole('button',{name:'取消',exact:true}).click();
    await page.evaluate(({kind,day})=>MiniPreview.current.adoptionIntent({currentTarget:{dataset:{id:kind,day}}}),{kind,day:before.day});
    assert.deepEqual(await page.evaluate(()=>MiniPreview.current.data.workflowForm),before);
    for(const width of [390,320]){
      await page.setViewportSize({width,height:844});await card.scrollIntoViewIfNeeded();
      assert.equal(await page.evaluate(()=>{const el=document.getElementById('mini-page');return el.scrollWidth<=el.clientWidth;}),true);
      await page.locator('#toast').waitFor({state:'hidden'});
      await card.screenshot({path:'output/adoption-guided-'+kind+'-'+width+'-20261223.png'});

    }
    await page.setViewportSize({width:1180,height:960});
  };
  const checkAgreement=async()=>{
    const card=page.locator('.adoption-agreement-card');
    assert.deepEqual(await card.locator('.adoption-agreement-section-title').allTextContents(),['宠物信息','平台默认约定','双方新增约定']);
    assert.equal(await page.locator('.adoption-confirmation').count(),1);
    assert.equal(await card.locator('.adoption-confirmation').count(),1);
    assert.equal(await card.getByRole('button',{name:'复制协议与确认记录'}).count(),0);
    assert.ok(!(await card.textContent()).includes('版本'));
    await card.getByRole('button',{name:'查看完整约定',exact:true}).click();
    assert.equal((await card.locator('.adoption-agreement-term').allTextContents()).join(''),await page.evaluate(()=>MiniPreview.current.data.item.agreement.terms));
    assert.equal(await card.locator('.adoption-agreement-section input,.adoption-agreement-section textarea').count(),0);
    await card.getByRole('button',{name:'收起全文',exact:true}).click();
    const original=await page.evaluate(()=>MiniPreview.current.data.item.agreement);
    await card.getByRole('button',{name:'修改新增约定',exact:true}).click();
    const inputs=await page.locator('.adoption-guided [data-field]').evaluateAll(nodes=>nodes.map(n=>n.dataset.field));
    assert.deepEqual(inputs,['schedule','place','supplies','note']);
    assert.equal(await page.evaluate(()=>MiniPreview.current.data.workflowForm.place),'示例公园东门');
    await page.locator('.adoption-guided').getByRole('button',{name:'取消',exact:true}).click();
    assert.deepEqual(await page.evaluate(()=>MiniPreview.current.data.item.agreement),original);
    for(const width of [390,320]){
      await page.setViewportSize({width,height:844});await card.scrollIntoViewIfNeeded();
      assert.equal(await page.locator('#mini-page').evaluate(n=>n.scrollWidth<=n.clientWidth),true);
      const buttons=await card.locator('.adoption-record-actions button').evaluateAll(nodes=>nodes.map(n=>({y:n.getBoundingClientRect().y,height:n.getBoundingClientRect().height})));
      assert.equal(buttons.length,3);assert.ok(buttons.every(b=>Math.abs(b.y-buttons[0].y)<1&&Math.abs(b.height-buttons[0].height)<1));
      await page.locator('#toast').waitFor({state:'hidden'});
      await page.screenshot({path:'output/adoption-agreement-sections-'+width+'-20261223.png'});
    }
    await page.setViewportSize({width:1180,height:960});
  };
  const checkDocuments=async(stage)=>{
    const cards=page.locator('#mini-page .adoption-document');assert.equal(await cards.count(),3);
    assert.equal(await page.locator('.adoption-document-full').count(),0);
    for(let i=0;i<3;i++){
      const card=cards.nth(i),toggle=card.locator('button');
      assert.equal(await toggle.evaluate(el=>getComputedStyle(el).color),'rgb(184, 71, 53)');
      assert.ok((await card.locator('.adoption-document-summary').textContent()).trim().length>0);
      await toggle.click();assert.equal(await page.locator('.adoption-document-full').count(),1);
      assert.equal(await card.locator('.adoption-document-full .market-body').textContent(),await page.evaluate(i=>MiniPreview.current.data.adoptionDocuments[i].text,i));
      await toggle.click();assert.equal(await page.locator('.adoption-document-full').count(),0);
    }
    assert.equal(await page.evaluate(()=>MiniPreview.current.data.accepted),false);
    for(const width of [390,320]){
      await page.setViewportSize({width,height:844});await cards.first().scrollIntoViewIfNeeded();
      await page.screenshot({path:'output/adoption-rules-'+stage+'-'+width+'.png'});
      assert.equal(await page.evaluate(()=>{const root=document.getElementById('mini-page');return root.scrollWidth<=root.clientWidth;}),true);
    }
    await page.setViewportSize({width:1180,height:960});
  };
  await next();await sample();assert.equal(await page.locator('#trial-tools').getAttribute('open'),null);
  await checkDocuments('sender');
  // Explicit UI consent: sample fill must never check acceptance for the user.
  assert.equal(await page.evaluate(()=>MiniPreview.current.data.accepted),false);
  await page.evaluate(()=>MiniPreview.current.consent());
  await page.evaluate(()=>MiniPreview.current.submit());await step('review');await ready();
  await page.screenshot({path:'output/adoption-experience-published.png',fullPage:true});
  await openTools();await page.locator('.trial-feedback>summary').click();await page.locator('#trial-tags input').first().check();
  await page.locator('#trial-note').fill('审核界面希望明确每一项需要核对的资料。');
  await page.locator('#trial-screenshots').setInputFiles('output/adoption-experience-published.png');await page.waitForFunction(()=>document.querySelectorAll('#trial-screenshot-list img').length===1);
  await page.locator('#trial-save-note').click();
  await next();
  for(const name of ['来源和送养权限已核查','近期宠物影像已核查','健康与行为披露已核查','无收费或强制消费条件','公开内容无敏感个人信息'])await page.locator('#mini-page').getByRole('button',{name,exact:false}).click();
  await button('核实并通过').click();await confirm();await step('apply');
  await next();
  await button('联系发布者').click();await ready();
  assert.equal(await page.locator('#mini-page .local-note').count(),0);
  await page.evaluate(()=>wx.navigateBack());await ready();
  const info=page.locator('#mini-page').getByText('来源与信息依据',{exact:true});
  const flow=page.locator('#mini-page').getByText('领养流程',{exact:true});
  assert.equal(await flow.count(),1);
  assert.equal(await info.evaluate(el=>el.closest('.card').contains(Array.from(document.querySelectorAll('#mini-page .section-title')).find(node=>node.textContent==='领养流程'))),false);
  const behaviorLabel=page.locator('#mini-page').getByText('性格及已知行为',{exact:true});
  assert.equal(await behaviorLabel.count(),1);
  assert.ok(!(await info.evaluate(el=>el.closest('.card').textContent)).includes('示例资料：亲人但初见慢热'));

  const infoBox=await info.boundingBox(),flowBox=await flow.boundingBox(),applyBox=await button('申请领养').boundingBox(),chatBox=await button('联系发布者').boundingBox();
  assert.ok(infoBox.y<flowBox.y&&flowBox.y<applyBox.y&&flowBox.y<chatBox.y);
  await flow.scrollIntoViewIfNeeded();await page.screenshot({path:'output/adoption-detail-info-order.png',fullPage:true});
  await button('申请领养').click();await ready();
  assert.equal(await page.evaluate(()=>MiniPreview.current.route),'market/pages/apply/index');
  await sample();assert.equal(await page.locator('#trial-status').count(),0);
  const conditions=await page.evaluate(()=>MiniPreview.current.data.conditions);
  await page.evaluate(()=>wx.navigateBack());await ready();
  assert.equal(await page.evaluate(()=>MiniPreview.current.route),'market/pages/detail/index');
  await button('申请领养').click();await ready();
  assert.deepEqual(await page.evaluate(()=>MiniPreview.current.data.conditions),conditions);
  assert.equal(await page.locator('#mini-page').getByText('领养流程',{exact:true}).count(),0);
  assert.equal(await page.locator('#mini-page').getByText('来源与信息依据',{exact:true}).count(),0);
  assert.equal(await page.locator('#mini-page .market-title').count(),0);
  assert.equal(await page.locator('#mini-page .card .section-title').first().textContent(),'领养申请资料');
  assert.equal(await page.locator('#mini-page textarea[data-field="household"]').count(),0);
  assert.equal(await page.locator('#mini-page textarea').count(),4);
  assert.equal(await page.locator('#mini-page .warning').filter({hasText:'本机演示'}).count(),0);
  await checkDocuments('applicant');
  assert.equal(await page.evaluate(()=>MiniPreview.current.data.adultConfirmed),false);
  await page.evaluate(()=>{MiniPreview.current.adultConsent();MiniPreview.current.consent();});
  await button('提交申请').click();await step('select');await ready();
  assert.equal(await page.evaluate(()=>MiniPreview.current.route),'market/pages/detail/index');
  assert.equal(await page.locator('#mini-page').getByText('我的申请',{exact:true}).count(),1);
  await next();await page.locator('.adoption-applicant-summary').first().click();await button('选择这位').click();await confirm();await step('invite');
  await next();await button('接受邀请').click();await confirm();await step('agreement');
  await next();await button('填写新增约定').click();await button('保存').click();
  assert.match(await page.evaluate(()=>MiniPreview.current.data.workflowError),/交接时间/);
  await page.evaluate(()=>MiniPreview.current.adoptionIntent({currentTarget:{dataset:{id:'cancel'}}}));
  await page.locator('.adoption-guided').getByRole('button',{name:'其他原因',exact:true}).click();
  await page.locator('.adoption-guided textarea').fill('示例：时间需要重新商定');
  await checkGuided('cancel');await page.locator('.adoption-guided').getByRole('button',{name:'取消',exact:true}).click();
  await sample();await checkGuided('agreement');await button('保存').click();await step('owner-sign');await checkAgreement();
  for(const expected of ['adopter-sign','handover']){await next();await button('确认约定').click();await confirm();await step(expected);}
  await next();await sample();await checkGuided('handover');await button('保存').click();await step('owner-handover');
  assert.equal(await page.evaluate(()=>AdoptionTrial.session.listing().handover.occurredAt>AdoptionTrial.session.now()),true);
  for(const expected of ['adopter-handover','followup3']){await next();await button('确认交接完成').click();await confirm();await step(expected);}
  for(const day of [3,7,15,30]){
    await button('体验第 '+day+' 天回访').click();await ready();
    const inline=page.locator('.adoption-followup-inline');
    assert.equal(await inline.count(),1);
    assert.match(await inline.locator('..').textContent(),new RegExp('第\\s*'+day+'\\s*天'));
    assert.equal(await page.locator('#mini-page').getByText('领养流程结案',{exact:true}).count(),0);
    await sample();if(day===3)await checkGuided('followup');await button('保存').click();await step(day===30?'finalize':'followup'+({3:7,7:15,15:30}[day]));
  }
  await next();await button('确认结案').click();await confirm();await step('done');
  await page.screenshot({path:'output/adoption-experience-completed.png',fullPage:true});
  await page.reload();await ready();await step('done');
  assert.equal(await page.evaluate(()=>AdoptionTrial.session.feedback().length),1);
  assert.equal(await page.evaluate(()=>localStorage.getItem('youban-preview:trial-isolation-sentinel')),'keep');
  for(const width of [390,320]){
    await page.setViewportSize({width,height:844});await page.locator('#device').scrollIntoViewIfNeeded();await page.screenshot({path:'output/adoption-experience-'+width+'.png'});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await openTools();assert.equal(await page.evaluate(()=>{const a=document.querySelector('.trial-panel').getBoundingClientRect(),d=document.querySelector('#device').getBoundingClientRect();return a.left>=d.left&&a.right<=d.right&&a.bottom<=d.bottom;}),true);
    await page.screenshot({path:'output/adoption-integrated-tools-'+width+'.png'});await page.keyboard.press('Escape');assert.equal(await page.locator('#trial-tools').getAttribute('open'),null);
  }
  assert.equal(await page.evaluate(()=>JSON.stringify({...localStorage})),normalStorage);
  await openTools();await page.locator('.trial-feedback>summary').click();assert.equal(await page.locator('#trial-export').count(),0);assert.equal(await page.locator('#trial-feedback-stage').count(),0);
  await page.locator('#trial-exit').click();await page.waitForURL('http://127.0.0.1:4173/#/pages/market/index');await ready();assert.equal(await page.locator('#trial-tools').count(),0);
  await page.getByRole('button',{name:'体验领养全流程',exact:true}).click();await page.waitForFunction(()=>window.AdoptionTrial&&MiniPreview.current&&!MiniPreview.current.data.loading);await step('done');
  await page.goto('http://127.0.0.1:4173/preview/adoption.html');await page.waitForFunction(()=>window.AdoptionTrial&&MiniPreview.current&&!MiniPreview.current.data.loading);await step('done');assert.equal(new URL(page.url()).pathname,'/');
  await openTools();await page.locator('#trial-reset').click();await page.waitForFunction(()=>window.AdoptionTrial&&!AdoptionTrial.session.listing()&&MiniPreview.current&&!MiniPreview.current.data.loading);
  assert.equal(await page.evaluate(()=>AdoptionTrial.session.feedback().length),0);
  assert.equal(await page.evaluate(()=>localStorage.getItem('youban-preview:trial-isolation-sentinel')),'keep');
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({passed:true,workflow:'publish → review → apply → invite → bilateral agreement → bilateral handover → day3/7/15/30 → finalize',viewports:[1180,390,320],isolation:true,reload:true,feedbackCompact:true,errors},null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
