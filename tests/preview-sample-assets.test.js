'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {handleRequest}=require('../scripts/preview-server');
const root=path.join(__dirname,'..');
function request(url){
 const result={};
 handleRequest({method:'GET',url,headers:{}},{writeHead(code,headers){result.code=code;result.headers=headers;},end(body){result.body=body;}});
 return result;
}
test('preview-only cat and dog images remain available after upload exclusion',()=>{
 const project=require('../project.config.json');
 for(const name of ['story-cat.png','story-dog.png']){
  assert.ok(project.packOptions.ignore.some(item=>item.type==='file'&&item.value==='assets/'+name));
  const response=request('/assets/'+name);
  assert.equal(response.code,200);
  assert.deepEqual(response.body,fs.readFileSync(path.join(root,'miniprogram/assets',name)));
 }
});
test('sample exception does not expose other excluded assets or traverse directories',()=>{
 assert.equal(request('/assets/tab-publish.png').code,404);
 assert.equal(request('/preview/..%2fproject.config.json').code,404);
});
