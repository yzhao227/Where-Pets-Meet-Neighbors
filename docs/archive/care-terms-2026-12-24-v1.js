'use strict';
// Immutable local trial edition; retain this edition when introducing later wording.
const VERSION='care-docs-2026-12-24-v1';
const documents=[
 {id:'rules',title:'照护平台服务规则',summary:'提供信息、申请、交接和服务记录；审核不等于真实认证或履约保证。',text:'本功能用于发布照护需求、申请沟通、选择人员、确认交接清单、记录服务及反馈异常。当前仅开放本地体验，不产生真实订单、付款或结算，演示审核不等于实名认证、资质认证或实际履约核验。不得发布虚假任务、冒用身份、隐瞒重大风险，或借服务侵害宠物、人员及财产。平台可按已有流程核查反馈、暂停或关闭任务；相关当事人不能处理自己的纠纷。平台不作保险、赔偿兜底或绝对安全承诺，也不免除依法应承担的责任。正式服务开放前，应重新明确运营主体、客服响应及支付保障规则，并请用户确认届时有效的条款。'},
 {id:'owner',title:'照护需求发布规则与主人承诺',summary:'有权委托照护，如实披露健康和行为风险、服务安排及任务总酬金。',text:'本人已满18周岁，是宠物主人或已取得相应委托权限，有权安排本次照护及必要入户交接。宠物数量、种类、已知疾病、过敏、攻击或咬伤史、逃逸风险、喂食要求均应如实说明；不了解的情况注明未知，不作无依据的健康保证。明确服务日期、时段、次数、时长、项目和任务总酬金，不把总酬金误写成单次价格。提供必要食物、用品、合适牵引装备和安全服务环境；事先告知服务区域摄像头及禁入区域。选人前充分沟通，匹配后核对服务人员、入户安排、紧急联系、就医及费用授权边界；重大变化及时告知并协商，不擅自增加工作或降低报酬。出现问题如实反馈、保留与服务相关的记录，不仅凭单方勾选推定责任。'},
 {id:'provider',title:'照护服务申请规则与服务承诺',summary:'能力与时间真实，亲自履约，不擅自换人、转单、用药或带无关人员入户。',text:'本人已满18周岁，申请身份、经验、服务范围和可用时间真实；只申请能够安全完成的服务，不伪造资质或履约记录。未经主人同意不换人、转单或携带无关人员，不进入禁入区域、不使用无关物品、不拍摄家庭隐私。按双方约定喂食、换水、清理和牵引遛狗，不擅自用药、放绳或改变服务项目；明显超出自身能力或存在安全风险时及时沟通，不勉强继续。每次如实记录到达、已做项目、宠物状态及离开检查，不用提前勾选或虚假记录代替实际履约。发现宠物不适、走失、入户或人身安全问题时及时联系主人、兽医或必要的公共应急服务，并如实上报。'},
 {id:'privacy',title:'照护资料使用与隐私说明',summary:'公开需求不含住址、证件或门禁；身份材料限本人和审核人员查看。',text:'任务标题、城区、宠物与照护要求、日期和总酬金供浏览；申请人的脱敏服务简介供主人选择。姓名、电话、证件材料和本人合照仅供申请本人及有权限的审核人员核查，不作为公开简介；上传不代表真实认证。交接、逐次服务及异常详细记录限双方和获授权处理该事项的人员查看。当前体验仅使用合成材料，不上传真实证件；体验数据保存在当前浏览器标签页的独立存储中，可导出或经确认重置。公开文字和记录中不要填写详细住址、门锁密码、钥匙位置、证件号码或无关人员资料。必要入户信息仅在确定服务人员后按双方约定安全交接，本功能未提供私密住址或密码保管服务。任务照片或记录应只包含与照护相关的内容。正式收集真实资料前，须另行说明处理主体、用途、范围、保留期限、删除方式和所需授权。'},
 {id:'changes',title:'取消、变更与异常处理规则',summary:'开始前说明原因取消；开始后走异常处理，中断不算正常完成。',text:'服务前变更日期、项目、人员或费用须双方重新协商，不能单方增加工作。当前任务开始前可按页面入口说明原因关闭；服务开始后不能直接关闭，应提交异常、如实记录离开，由获授权人员认领并记录处理结果。迟到、失约或无法入户应尽快告知对方，保障人员和宠物安全，不强行进入住所。出现异常时保留有关沟通、时间、项目及必要证据；未结异常会暂停新一次服务和最终完成确认。中断服务不计正常完成，处理结果可按现有入口申诉，责任不能仅凭一方陈述或勾选确定。当前没有支付、自动扣款、退款比例、赔偿上限、保险或全天救援服务；完成确认不等于付款。正式上线支付前，需单独明确收费、取消退款、结算与争议规则并取得相应确认。'},
 {id:'agreement',title:'本次照护服务约定',summary:'结合任务信息和当前交接清单，双方确认同一版本后才开始服务。',text:'本约定与本任务的服务日期、时段、总酬金及当前版本交接清单共同确定本次服务内容。双方核对服务人员、每次项目和次数、宠物情况、交接方式、可进入区域、摄像头及紧急联系、就医和费用授权边界；敏感信息不写入公开字段。照护人按次记录到达、项目及离开，主人核对记录并及时反馈。清单修改后原确认失效，双方应重新阅读并确认新版本；开始服务后不得修改计划。完成全部约定次数且没有未结异常，双方分别核对宠物、门窗和钥匙权限并确认结束。发生变更或争议适用已阅读的取消与异常处理规则。此处保存条款和清单版本、确认人及时间，是普通在线确认，不等同于第三方电子签、真实身份核验或保险凭证。'}
];
const stages={publisher:['rules','owner','privacy','changes'],carer:['rules','provider','privacy'],applicant:['rules','provider','privacy','changes'],agreement:['agreement','privacy','changes']};
function forStage(stage){return (stages[stage]||[]).map(id=>({...documents.find(d=>d.id===id),version:VERSION}));}
function validate(p,need){need(p.consentVersion===VERSION,'AGREEMENT_CHANGED','照护条款已更新，请阅读并确认当前版本');need(p.accepted===true,'INVALID_INPUT','请阅读并同意照护条款');}
function receipt(p,stage,userId,listingId,at,need,planVersion){validate(p,need);return {version:VERSION,stage,documentIds:stages[stage].slice(),userId,listingId,acceptedAt:at,...(planVersion===undefined?{}:{planVersion})};}
function signed(r,plan){return !!r&&r.version===VERSION&&r.stage==='agreement'&&r.planVersion===plan.version;}
function planReady(plan){return !!plan&&signed(plan.ownerReceipt,plan)&&signed(plan.applicantReceipt,plan);}
function receiptText(r){return r?'已确认 '+r.version+' · '+new Date(r.acceptedAt+8*3600000).toISOString().slice(0,16).replace('T',' ')+'（北京时间，普通在线确认）':'尚无本版条款确认记录';}
module.exports={VERSION,documents,forStage,validate,receipt,signed,planReady,receiptText};
