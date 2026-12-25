'use strict';
const profile=require('../services/carer-profile');
const acknowledgement='已阅读任务要求，确认可按约定时间提供照护并逐次反馈。';
function rows(value){
 if(!value)return [];
 return [['pets','照看宠物'],['services','服务内容'],['experienceYears','照护经验'],['availability','服务时间']].map(([key,label])=>({key,label,value:profile.labels(key,value[key])})).concat(value.introduction?[{key:'introduction',label:'补充介绍',value:value.introduction}]:[]).filter(row=>row.value);
}
function application(value){const note=value.note||'',confirmed=note.startsWith(acknowledgement);return {...value,profileRows:rows(value.carerProfile),careAcknowledged:confirmed,careNote:confirmed?note.slice(acknowledgement.length).trim():note};}
module.exports={rows,application};
