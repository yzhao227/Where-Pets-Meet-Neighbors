'use strict';
const {chromium}=require((process.env.PET_RUNTIME_MODULES||'/Users/yangzhao/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules')+'/playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:4173/?adoptionTrial=1#/market/pages/compose/index?kind=adoption');
  const ready=()=>page.waitForFunction(()=>window.AdoptionTrial&&MiniPreview.current&&!MiniPreview.current.data.loading&&!MiniPreview.current.data.busy);
  await ready();await page.locator('#trial-tools>summary').click();await page.locator('#trial-sample').click();
  for(const name of ['猫咪','狗狗','兔子','仓鼠','豚鼠','鸟类','鱼类','龟类','其他宠物'])assert.equal(await page.locator('#mini-page').getByRole('button',{name,exact:true}).count(),1);
  await page.locator('#mini-page').getByRole('button',{name:'兔子',exact:true}).click();
  await page.locator('#mini-page input[data-field="breed"]').fill('垂耳兔');
  assert.equal(await page.locator('#mini-page').getByRole('button',{name:'未知 / 没有',exact:true}).count(),3);
  await page.reload();await ready();assert.equal(await page.locator('#mini-page input[data-field="breed"]').inputValue(),'垂耳兔');
  assert.equal(await page.evaluate(()=>MiniPreview.current.data.petType),'rabbit');
  assert.equal(await page.locator('#mini-page').getByText('已恢复本账号的本机草稿。提交前请重新确认资料与声明。',{exact:true}).count(),0);
  for(const width of [390,320]){
    await page.setViewportSize({width,height:844});await page.locator('#mini-page input[data-field="breed"]').scrollIntoViewIfNeeded();
    await page.screenshot({path:'output/adoption-pet-fields-'+width+'-20261223.png'});
    assert.equal(await page.evaluate(()=>{const root=document.getElementById('mini-page');return root.scrollWidth<=root.clientWidth;}),true);
  }
  await page.evaluate(async()=>{MiniPreview.current.consent();await MiniPreview.current.submit();});await ready();
  assert.equal(await page.evaluate(()=>MiniPreview.current.route),'market/pages/detail/index');
  assert.equal(await page.evaluate(()=>MiniPreview.current.data.item.petType),'rabbit');assert.equal(await page.evaluate(()=>MiniPreview.current.data.item.adoptionDetails.breed),'垂耳兔');
  assert.equal(await page.locator('#mini-page').getByText('垂耳兔',{exact:true}).count(),1);
  await page.locator('#mini-page').getByRole('button',{name:'补充 / 修改资料并重新审核',exact:true}).click();await ready();
  assert.equal(await page.locator('#mini-page input[data-field="breed"]').inputValue(),'垂耳兔');assert.equal(await page.evaluate(()=>MiniPreview.current.data.petType),'rabbit');
  assert.deepEqual(errors,[]);console.log('PASS: species/breed controls, 3 medical labels, draft reload, submission, detail, edit recovery, 320/390 widths');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
