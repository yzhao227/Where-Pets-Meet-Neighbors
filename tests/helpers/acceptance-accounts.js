'use strict';
// Synthetic roles only. No real WeChat login, phone, document or credential.
const {createSeed,newUser}=require('../../miniprogram/data/seed');
const {createDemoService}=require('../../miniprogram/services/demo');
const ACCOUNTS=[
 {id:'qa-owner',name:'测试主人',role:'主人/送养人'},
 {id:'qa-adopter',name:'测试领养人',role:'领养人'},
 {id:'qa-carer',name:'测试照护人',role:'照护人'},
 {id:'qa-viewer',name:'测试旁观者',role:'普通用户/第二申请人'},
 {id:'qa-reviewer-a',name:'测试审核甲',role:'审核员',admin:true},
 {id:'qa-reviewer-b',name:'测试审核乙',role:'独立复核员',admin:true},
 {id:'qa-unverified',name:'测试未核验',role:'未核验账号',unverified:true}
];
const EPOCH=Date.parse('2026-12-17T04:00:00Z');
const CONSENT={accepted:true,termsVersion:'2026-09-29',privacyVersion:'2026-09-29'};
async function createDemoFixture(){
 let clock=EPOCH,saved=createSeed(clock);
 saved.users=ACCOUNTS.map(a=>({...newUser(a.id,!!a.admin),nickname:a.name,publicProfile:true,pets:[{id:'pet-'+a.id,name:a.name+'的合成宠物',type:'cat',photo:'/assets/story-cat.png',ageMonths:12,ageRecordedAt:clock}]}));
 saved.currentUserId=ACCOUNTS[0].id;
 saved.messages=[];saved.events=[];saved.posts=[];saved.comments=[];
 const storageKey='qa-acceptance-memory-only';
 const service=createDemoService({getStorageSync:key=>key===storageKey?structuredClone(saved):'',setStorageSync:(key,value)=>{if(key!==storageKey)throw Error('Unexpected storage');saved=structuredClone(value);}},{storageKey,now:()=>clock});
 const call=async(who,action,p={})=>{if(!ACCOUNTS.some(x=>x.id===who))throw Error('Unknown QA role');saved.currentUserId=who;return service.call(action,p);};
 for(const a of ACCOUNTS){await call(a.id,'bootstrap');if(!a.unverified)await call(a.id,'demoVerifyIdentity',{consent:CONSENT});}
 // Only the external media approval result is synthetic; domain operations remain unchanged.
 const photo=(who,key)=>{saved.uploads.push({id:key,ticketId:key,userId:who,ownerId:who,status:'complete',fileId:'test://qa-media/'+key});return key;};
 return {call,photo,state:()=>structuredClone(saved),setTime:time=>{clock=time;}};
}
module.exports={ACCOUNTS,EPOCH,CONSENT,createDemoFixture};
