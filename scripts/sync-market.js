'use strict';
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const files=[['miniprogram/services/market-engine.js','cloudfunctions/community/market-engine.js'],
 ['miniprogram/services/care-safety.js','cloudfunctions/community/care-safety.js'],
 ['miniprogram/services/carer-profile.js','cloudfunctions/community/carer-profile.js'],
 ['miniprogram/services/adoption-engine.js','cloudfunctions/community/adoption-engine.js'],
 ...['compose','detail','mine','manage'].map(page=>['miniprogram/market/shared.wxss','miniprogram/market/pages/'+page+'/index.wxss'])];
for(const [from,to] of files){
 const source=fs.readFileSync(path.join(root,from)),target=path.join(root,to);
 if(process.argv.includes('--check')){if(!fs.existsSync(target)||!source.equals(fs.readFileSync(target)))throw new Error('Run node scripts/sync-market.js: '+to+' is stale');}
 else fs.writeFileSync(target,source);
}
