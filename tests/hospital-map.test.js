'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {destinations}=require('../miniprogram/market/hospital-map');
test('Amap search contains public store name and full address; never invents coordinates or an origin',()=>{
 const d=destinations({title:'宠物店 & 新店',address:'上海市测试路100号'}),url=new URL(d.search);
 assert.equal(url.origin,'https://uri.amap.com');assert.equal(url.pathname,'/search');assert.equal(url.searchParams.get('keyword'),'宠物店 & 新店 上海市测试路100号');assert.equal(url.searchParams.get('city'),null);assert.equal(url.searchParams.get('center'),null);assert.equal(d.route,'');
});
test('Amap route uses GCJ02 longitude first and rejects invalid or mismatched coordinates',()=>{
 const row={title:'医院,分店',city:'上海',address:'上海市测试路100号',point:{latitude:31.2,longitude:121.4,coordinateSystem:'gcj02'}};
 const d=destinations(row),url=new URL(d.route);assert.equal(d.fullAddress,row.address);assert.equal(url.searchParams.get('to'),'121.4,31.2,医院，分店');assert.equal(url.searchParams.get('from'),null);assert.equal(new URL(d.search).searchParams.get('center'),'121.4,31.2');
 for(const point of [{latitude:NaN,longitude:121,coordinateSystem:'gcj02'},{latitude:31,longitude:121,coordinateSystem:'wgs84'}])assert.equal(destinations({...row,point}).route,'');
});
