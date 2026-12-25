'use strict';
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const files=[['miniprogram/services/market-engine.js','cloudfunctions/community/market-engine.js'],
 ['miniprogram/services/market-adoption-status.js','cloudfunctions/community/market-adoption-status.js'],
 ['miniprogram/services/market-pet-types.js','cloudfunctions/community/market-pet-types.js'],
 ['miniprogram/services/care-terms.js','cloudfunctions/community/care-terms.js'],
 ['miniprogram/services/care-status.js','cloudfunctions/community/care-status.js'],
 ['miniprogram/services/care-payment.js','cloudfunctions/community/care-payment.js'],
 ['miniprogram/services/care-safety.js','cloudfunctions/community/care-safety.js'],
 ['miniprogram/services/care-owner.js','cloudfunctions/community/care-owner.js'],
 ['miniprogram/services/carer-profile.js','cloudfunctions/community/carer-profile.js'],
 ['miniprogram/services/adoption-engine.js','cloudfunctions/community/adoption-engine.js']];
// Page WXSS files are maintained individually; never replace their accepted layouts.
for(const [from,to] of files){
 const source=fs.readFileSync(path.join(root,from)),target=path.join(root,to);
 if(process.argv.includes('--check')){if(!fs.existsSync(target)||!source.equals(fs.readFileSync(target)))throw new Error('Run node scripts/sync-market.js: '+to+' is stale');}
 else fs.writeFileSync(target,source);
}
