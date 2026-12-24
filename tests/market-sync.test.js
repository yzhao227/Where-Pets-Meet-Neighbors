'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
test('market synchronization never overwrites customized page layouts',()=>{
 const writes=[];
 const source=fs.readFileSync(path.join(__dirname,'../scripts/sync-market.js'),'utf8');
 vm.runInNewContext(source,{__dirname:path.join(__dirname,'../scripts'),process:{argv:[]},require:name=>name==='node:fs'?{...fs,writeFileSync:(file)=>writes.push(file)}:require(name)});
 assert.ok(writes.length>=1);
 assert.ok(writes.every(file=>file.includes('/cloudfunctions/community/')),writes.join('\n'));
});
