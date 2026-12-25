'use strict';
const terms=require('./care-terms');
const groups=[
 {key:'services',label:'可以提供的服务',multi:true,options:[['feed','上门喂养'],['walk','遛狗陪伴']]},
 {key:'pets',label:'可以照看的宠物',multi:true,options:[['cat','猫咪'],['dog','狗狗'],['other','其他宠物']]},
 {key:'experienceYears',label:'养宠 / 照护经验',multi:false,options:[['none','暂无经验'],['under1','不到1年'],['1to3','1–3年'],['over3','3年以上']]},
 {key:'availability',label:'通常可服务的时间',multi:true,options:[['weekday','工作日'],['weekend','周末'],['morning','上午'],['afternoon','下午'],['evening','晚上']]}
];
function labels(key,values){const group=groups.find(g=>g.key===key);return group.options.filter(([id])=>(Array.isArray(values)?values:[values]).includes(id)).map(([,label])=>label).join('、');}
function summary(p){return [labels('pets',p.pets),labels('services',p.services),'经验：'+labels('experienceYears',p.experienceYears),'常用时间：'+labels('availability',p.availability),p.introduction||''].filter(Boolean).join('；');}
function photoValid(value){return typeof value==='string'&&value.length<=360000&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value);}
function validate(p,need,text){
 terms.validate(p,need);
 need(p.accepted===true,'INVALID_INPUT','请确认资料仅供申请审核使用');
 const realName=text(p.realName,'真实姓名',2,40),phone=text(p.phone,'联系电话',11,11);
 need(/^1[3-9]\d{9}$/.test(phone),'INVALID_INPUT','请填写11位手机号码');
 need(p.identityPhotos&&photoValid(p.identityPhotos.front)&&photoValid(p.identityPhotos.back),'INVALID_INPUT','请分别添加身份证人像面和国徽面测试图片，每张不超过约260KB');
 need(photoValid(p.petPhoto),'INVALID_INPUT','请添加一张本人和宠物的合照，每张不超过约260KB');
 const result={realName,phone,petPhoto:p.petPhoto,identityPhotos:{front:p.identityPhotos.front,back:p.identityPhotos.back},introduction:text(p.introduction===undefined?'':p.introduction,'补充介绍',0,300)};
 for(const group of groups){const value=p[group.key],ids=group.options.map(([id])=>id);need(group.multi?Array.isArray(value)&&value.length>0&&value.length<=ids.length&&value.every(id=>ids.includes(id)):ids.includes(value),'INVALID_INPUT','请选择'+group.label);result[group.key]=group.multi?ids.filter(id=>value.includes(id)):value;}
 need(!result.services.includes('walk')||result.pets.includes('dog'),'INVALID_INPUT','选择遛狗服务时，请同时选择可以照看狗狗');
 return {...result,experience:summary(result),profileVersion:3,identityStatus:'unverified',phoneStatus:'unverified'};
}
function project(row,privateFields=false){
 if(!row)return null;
 const result={id:row.id,revision:row.revision||0,status:row.status,profileVersion:row.profileVersion||1,needsUpdate:row.profileVersion!==3,displayName:row.realName?row.realName.slice(0,1)+'**':'照护申请人',services:row.services||[],pets:row.pets||[],experienceYears:row.experienceYears||'',availability:row.availability||[],introduction:row.introduction||'',experience:row.experience||'',identityStatus:'unverified',phoneStatus:'unverified'};
 if(privateFields)Object.assign(result,{consentReceipt:row.consentReceipt||null,realName:row.realName||'',phone:row.phone||'',petPhoto:row.petPhoto||'',identityPhotos:row.identityPhotos||{},reviewNote:row.reviewNote||'',reviewChecks:row.reviewChecks||null,createdAt:row.createdAt,isDemo:true});
 return result;
}
function supports(row,task){return !!row&&row.profileVersion===3&&row.status==='approved'&&(row.services||[]).includes(task.serviceType)&&(row.pets||[]).includes(task.petType);}
module.exports={groups,labels,summary,photoValid,validate,project,supports};
