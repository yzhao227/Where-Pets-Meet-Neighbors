'use strict';
const {photoValid}=require('./carer-profile');
const VERSION='care-owner-2026-12-24-v1';
const NOTICE='手机号和身份证正反面照片仅用于主人资料登记，不在公开任务、照护人页面或体验导出中展示。';
function validate(p,need){
 need(Object.keys(p).every(k=>['phone','identityPhotos','accepted','consentVersion','requestId','revision'].includes(k)),'INVALID_INPUT','主人登记仅需手机号和身份证正反面照片');
 need(p.consentVersion===VERSION,'AGREEMENT_CHANGED','请阅读并确认最新主人资料使用说明');
 need(p.accepted===true,'INVALID_INPUT','请确认主人资料使用说明');
 const phone=typeof p.phone==='string'?p.phone.trim():'';
 need(/^1[3-9]\d{9}$/.test(phone),'INVALID_INPUT','请填写11位手机号码');
 need(p.identityPhotos&&photoValid(p.identityPhotos.front)&&photoValid(p.identityPhotos.back),'INVALID_INPUT','请添加身份证人像面和国徽面测试图片，每张不超过约260KB');
 need(Number.isInteger(p.revision)&&p.revision>=0,'INVALID_INPUT','资料版本无效，请重新进入发布页');
 return {phone,identityPhotos:{front:p.identityPhotos.front,back:p.identityPhotos.back}};
}
function ready(row,ctx){return !!row&&row.userId===ctx.userId&&row.lifecycleId===ctx.lifecycleId&&row.status==='registered'&&row.consentReceipt?.version===VERSION&&/^1[3-9]\d{9}$/.test(row.phone)&&photoValid(row.identityPhotos?.front)&&photoValid(row.identityPhotos?.back);}
function project(row){return row?{id:row.id,phone:row.phone,identityPhotos:row.identityPhotos,status:'registered',identityStatus:'unverified',phoneStatus:'unverified',revision:row.revision,consentReceipt:row.consentReceipt}:null;}
module.exports={VERSION,NOTICE,validate,ready,project};
