'use strict';

// Permanent place facts from government sources; lookup date is not an on-site
// confirmation of current hours, fees, pet rules or individual shop admission.
module.exports = [{
  id: 'place-rongpu-gardening', type: 'place', title: '融圃·园艺生活+',
  city: '上海', district: '闵行区', area: '沪闵路沿线', categoryLabel: '园艺空间 · 花园散步',
  placeKind: 'commercial', hostName: '园区运营单位待确认',
  address: '上海市闵行区沪闵路3045号 · 融圃·园艺生活+（具体入园口请行前确认）',
  summary: '逛花园、看花房，给日常遛宠换个绿色去处；进入店铺前先确认携宠规则。',
  dateLabel: '营业时间待向园方确认',
  ticketText: '入园及体验费用待确认；购物、餐饮另询商户', feeType: 'unknown',
  noPetRequired: true, playTags: ['walk', 'hangout'], petPlayTags: ['walk'],
  petPolicy: { status: 'conditional', text: '2026年6月今日闵行报道将园区介绍为宠物友好遛狗地；具体开放区域、犬种体型、证明及牵引要求请先向园方确认，店内准入另询。' },
  visitAdvice: '出发前确认当天营业和携宠条件，现场持续牵引并清理排泄物；花房、草坪和店铺是否开放需分别确认。',
  needsRecheck: true, notice: '携宠依据为2026年6月官方报道，现行规则、开放时段和费用待确认；不代表允许脱绳或可进入所有店铺。',
  highlights: [
    '市绿化市容局2024年6月报道确认沪闵路3045号地址，并介绍花园、主题植物馆与园艺休闲业态。',
    '今日闵行2026年6月报道介绍园区持续运营及宠物友好属性；本条仅收录常设园区，不提供已结束直播或福利活动的报名。',
    '适合了解花园景观与植物、沿开放园路散步；报道中的草坪和花房不代表均可携宠进入。',
    '咖啡、餐饮、园艺及手工体验的现行商户、场次与收费请到访前确认，未核实免费入园或停车价格。'
  ],
  sources: [
    { publisher: '今日闵行 · 官方澎湃号', title: '闵行新晋“顶流”？浪漫花园+宠物友好+治愈美食，我们带你探（有福利）', url: 'https://www.thepaper.cn/newsDetail_forward_33359923', publishedAt: '2026-06-11', checkedAt: '2026-10-30' },
    { publisher: '上海市绿化和市容管理局 · 绿色上海', title: '醉入花香里的市民园艺中心，从闵行“融圃•园艺生活+”说起', url: 'https://lhsr.sh.gov.cn/ywdt/20240627/4761e4ad-c18b-4c39-ad28-01d241d5693b.html', publishedAt: '2024-06-27', checkedAt: '2026-10-30' }
  ]
}];
