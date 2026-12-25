'use strict';
const petTypes=require('./market-pet-types');
const care=require('./care-safety');
const adoptionStatus=require('./market-adoption-status');
const kinds=[{id:'adoption',name:'宠物领养',verb:'发布送养',empty:'还没有待领养的小伙伴',hint:'坚持免费领养，不收押金，不捆绑消费。',symbol:'♡'},
{id:'care',name:'喂养遛狗',verb:'发布任务',empty:'暂时没有照护任务',hint:'填写时间、照护要求和酬金，等合适的人来申请。',symbol:'⌁'},
{id:'hospital',name:'宠物医院/店',verb:'推荐医院/店',empty:'推荐你信赖的医院/店',hint:'一起完善这份宠物地图',symbol:'+'}];
const statuses={pending:'待审核',open:'寻找中',invited:'待接受邀请',matched:'待完成',followup:'已交接 · 回访中',completed:'已完成',closed:'已关闭',rejected:'已退回',approved:'已通过',withdrawn:'已撤回',selected:'已选定',not_selected:'未被选中',resolved:'已处理'};
function applicationStatusText(kind,status){if(kind==='care'&&status==='pending')return '待挑选';if(kind==='care'&&status==='rejected')return '已婉拒';if(kind==='adoption'&&status==='pending')return '待评估';if(kind==='adoption'&&status==='rejected')return '申请未通过';return statuses[status]||status;}
function decorate(row){const kind=kinds.find(k=>k.id===row.kind)||kinds[0];const stage=adoptionStatus.stage(row),stageText=(adoptionStatus.options.find(s=>s.id===stage)||{}).name||'';return {...row,serviceItemsText:(row.serviceTasks||[]).map(id=>(care.tasks.find(t=>t[0]===id)||[])[1]).filter(Boolean).join('、'),adoptionStatus:stage,adoptionStatusText:stageText,coverOnly:['processing','adopted'].includes(stage),locationText:row.kind==='hospital'?row.address:[row.city,row.district,row.kind==='care'?row.street:''].filter(Boolean).join(' · '),kindName:row.kind==='feedback'?'我的反馈':kind.name,symbol:kind.symbol,statusText:row.careStageText||stageText|| (row.kind==='hospital'&&row.hidden?'已下架':row.kind==='hospital'&&row.status==='open'?'已上线':statuses[row.status]||row.status),petText:petTypes.labels[row.petType]||'',serviceText:row.serviceType==='walk'?'遛狗陪伴':'上门喂养',priceText:(Number(row.priceCents||0)/100).toFixed(2).replace(/\.00$/,''),checkedText:row.checkedAt?new Date(row.checkedAt).toISOString().slice(0,10):'',applications:(row.applications||[]).map(a=>({...a,statusText:applicationStatusText(row.kind,a.status)})),applicationText:row.myApplication?(applicationStatusText(row.kind,row.myApplication.status)):''};}
let seq=0;
function requestId(){return 'market-'+Date.now().toString(36)+'-'+(++seq)+'-'+Math.random().toString(36).slice(2,10);}
module.exports={kinds,statuses,adoptionStatuses:adoptionStatus.options,decorate,requestId};
