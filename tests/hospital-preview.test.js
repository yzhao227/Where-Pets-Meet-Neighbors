'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {handleRequest}=require('../scripts/preview-server');
// Execute the served module bundle and actual page handlers; DOM layout is covered separately by native compilation.
async function fixture(){
 const nodes=new Map(),storage=new Map(),toasts=[];
 function element(){return {children:[],dataset:{},value:'',hidden:false,open:true,disabled:false,append(...v){this.children.push(...v);},replaceChildren(...v){this.children=v;},setAttribute(k,v){this[k]=v;},querySelectorAll(){return this.children;}};}
 const html=fs.readFileSync('preview/hospital-tools.html','utf8');for(const m of html.matchAll(/id="([^"]+)"/g))nodes.set(m[1],element());nodes.set('overlay',{hidden:true});
 const dom={getElementById:id=>{if(!nodes.has(id)){for(const node of nodes.values())for(const child of node.children||[])if(child.id===id)return child;throw Error('Missing UI control '+id);}return nodes.get(id);},createElement:element};
 const context={document:dom,console,URL,URLSearchParams,queueMicrotask,setTimeout,clearTimeout,confirm:()=>true,
  location:{hash:'#/pages/market/index?kind=hospital'},sessionStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},
  wx:{__preview:true,__developmentMode:true,showToast:({title})=>toasts.push(title),showModal:o=>o.success({confirm:true}),stopPullDownRefresh(){},enableAlertBeforeUnload(){},disableAlertBeforeUnload(){}},
  HospitalExperience:require('../preview/hospital-session'),getCurrentPages:()=>[context.MiniPreview.current].filter(Boolean)};
 context.window=context;vm.createContext(context);
 let bundle;handleRequest({method:'GET',url:'/__bundle.js'},{writeHead(){},end:v=>{bundle=v;}});vm.runInContext(bundle,context);
 const cache={};function load(id){if(cache[id])return cache[id].exports;const m={exports:{}};cache[id]=m;context.__miniModules[id](r=>load(path.posix.normalize(path.posix.join(path.posix.dirname(id),r)).replace(/(?:\.js)?$/,'.js')),m,m.exports);return m.exports;}
 let definition;context.Page=d=>{definition=d;};
 async function navigate(url){
  if(context.MiniPreview.current)context.MiniPreview.current.onUnload?.();
  const parsed=new URL(url,'http://mini'),route=parsed.pathname.slice(1),key=route+'.js';delete cache[key];load(key);
  const page={...definition,route,data:JSON.parse(JSON.stringify(definition.data)),setData(p){Object.assign(this.data,p);}};
  context.MiniPreview.current=page;page.__loadingTask=page.onLoad(Object.fromEntries(parsed.searchParams));await page.__loadingTask;
 }
 context.MiniPreview={navigate,start:()=>navigate('/pages/market/index?kind=hospital'),fatal:e=>{throw e;}};
 context.wx.redirectTo=({url})=>navigate(url);context.wx.navigateTo=({url})=>navigate(url);
 await vm.runInContext(fs.readFileSync('preview/hospital-experience.js','utf8'),context);
 return {context,toasts,session:context.HospitalTrial.session,node:id=>dom.getElementById(id),page:()=>context.MiniPreview.current,async click(id){await dom.getElementById(id).onclick();await context.MiniPreview.current?.__loadingTask;}};
}
test('hospital toolbar drives real page forms, review, feedback and result without automatically submitting',async()=>{
 const f=await fixture();assert.deepEqual(f.node('hospital-steps').children.map(n=>n.textContent),['推荐','审核']);await f.click('hospital-prefill');let p=f.page();assert.equal(p.route,'market/pages/compose/index');assert.equal(p.data.accepted,false);assert.equal(f.session.listing(),null);
 await p.submit();assert.match(p.data.formError,/发布约定/);assert.equal(f.session.listing(),null);
 p.consent();await p.submit();await f.page().__loadingTask;assert.equal(f.session.listing().status,'pending');
 await f.click('hospital-next');assert.equal(f.session.role(),'reviewer');assert.equal(f.session.listing().status,'pending');
 await f.page().approve();assert.equal(f.session.listing().status,'open');
 await f.click('hospital-next');assert.equal(f.page().route,'pages/market/index');assert.equal(f.page().data.items.length,1);
 await f.context.HospitalTrial.go('visitor','/market/pages/detail/index?id='+f.session.listing().id);p=f.page();p.intent({currentTarget:{dataset:{id:'feedback'}}});assert.equal(p.data.intent,'feedback');assert.equal(f.session.issue(),null);
 p.input({detail:{value:'测试营业时间不准确，请核实'}});await p.submit();assert.equal(f.session.issue().status,'pending');
 assert.equal(f.node('hospital-step').textContent,'已上线');await f.click('hospital-issue-action');p=f.page();assert.equal(p.route,'market/pages/manage/index');assert.equal(p.data.type,'feedback');assert.equal(f.session.issue().assignedTo,undefined);
 await p.choose({currentTarget:{dataset:{id:f.session.issue().id}}});p.input({detail:{value:'已核实并下架示例门店'}});await p.process({currentTarget:{dataset:{id:'hide'}}});assert.equal(f.session.issue().status,'resolved');
 assert.equal(f.node('hospital-step').textContent,'已下架');await f.click('hospital-issue-action');p=f.page();assert.equal(p.route,'market/pages/mine/index');assert.equal(p.data.role,'feedback');assert.equal(p.data.items[0].resolution,'已核实并下架示例门店');
 await f.click('hospital-list');assert.equal(f.page().data.items.length,0);
 f.node('hospital-note').value='处理结果可以更明显';await f.click('hospital-save');assert.equal(f.session.feedback().length,1);assert.equal(f.node('hospital-note').value,'');
});
test('hospital role switching respects modal, in-flight page and unsaved form cancellation',async()=>{
 const f=await fixture();await f.click('hospital-prefill');const original=f.page();
 f.context.confirm=()=>false;await f.click('hospital-role-visitor');assert.equal(f.page(),original);assert.equal(f.session.role(),'recommender');
 f.context.confirm=()=>true;f.node('overlay').hidden=false;await f.click('hospital-role-reviewer');assert.equal(f.session.role(),'recommender');assert.match(f.toasts.at(-1),/弹窗/);
 f.node('overlay').hidden=true;original.data.busy=true;await f.click('hospital-list');assert.equal(f.page(),original);assert.match(f.toasts.at(-1),/保存或加载/);
});
