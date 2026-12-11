'use strict';

// District-government coverage supports the outdoor scope only.
// A later lookup date does not confirm current hours, charges or admission rules.
module.exports = [{
  id: 'place-ffc-bingjiang-yueli-outdoor', type: 'place', title: 'FFC滨江悦里 · 室外公共区',
  city: '上海', district: '徐汇区', area: '西岸', categoryLabel: '户外街区散步',
  placeKind: 'commercial', hostName: 'FFC滨江悦里',
  address: '上海市徐汇区瑞宁路2号 · FFC滨江悦里室外公共区域（携宠入口请先确认）',
  summary: '在下沉广场和屋顶花园之间走走，带毛孩子探索街区的室外空间。',
  dateLabel: '室外公共区域开放时段待向商场确认',
  ticketText: '入场及体验项目费用待确认', feeType: 'unknown',
  noPetRequired: true, playTags: ['walk'], petPlayTags: ['walk'],
  petPolicy: { status: 'conditional', text: '2026年9月徐汇官方指引明确携宠服务仅限室外公共区域；现行开放范围、宠物种类体型、证明及牵引要求请先向商场确认。' },
  visitAdvice: '在现场允许进入的室外公共区牵绳散步，及时清理、避让行人；电梯路线和各商户准入请分别向工作人员确认。',
  needsRecheck: true,
  notice: '依据2026年9月官方报道收录，携宠范围限室外公共区域；当前开放时段、收费及入场细则待确认。',
  highlights: [
    '徐汇区新闻办公室9月5日报道确认商场于2026年8月开业，地址为瑞宁路2号。',
    '报道介绍下沉广场、室外旋转步道与屋顶空中花园相连，屋顶设有“爱宠高地”；具体开放区域以商场现场标识为准。',
    '原文同时明确宠物友好服务仅限室外公共区域，不能据商场名称推定室内餐饮、商铺或全部楼层均可携宠。',
    '报道介绍下沉广场的PetMix宠物公园及相关互动，但未给出具体活动日期，不代表当前有活动或可随到参与；场地使用和项目收费请向商场或商户询问。'
  ],
  sources: [{
    publisher: '上海徐汇 · 上海市徐汇区新闻办公室官方账号',
    title: '悄悄火起来的徐汇3座新商场，本地人先逛为敬',
    url: 'https://news.qq.com/rain/a/20260905A0A0QW00',
    publishedAt: '2026-09-05', checkedAt: '2026-11-25'
  }]
}];
