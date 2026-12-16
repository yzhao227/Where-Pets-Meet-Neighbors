const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const shared=require('../miniprogram/pages/_shared');
test('publishing is a custom bar action rather than a page and other publish buttons stay removed',()=>{
 const app=require('../miniprogram/app.json');assert.deepEqual(app.tabBar.list.map(x=>x.text),['首页','爱心岛','消息','我的']);assert.equal(app.tabBar.custom,true);assert.equal(app.pages.includes('pages/publish/index'),false);assert.equal(require('../miniprogram/product').allowsNavigation('/pages/publish/index'),false);assert.equal(app.tabBar.list.some(x=>x.pagePath==='pages/pet-friends/index'),false);
 for(const name of ['community','market']){const text=fs.readFileSync(require.resolve('../miniprogram/pages/'+name+'/index.wxml'),'utf8');assert.doesNotMatch(text,/bindtap="(?:compose|publish)"/);}
 const home=fs.readFileSync(require.resolve('../miniprogram/pages/community/index.wxml'),'utf8');assert.match(home,/friendshipTouchStart/);assert.match(home,/friendship\.card/);assert.doesNotMatch(home,/item\.pf-selected/);
});
