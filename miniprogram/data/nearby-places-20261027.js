'use strict';

// Permanent places documented by the district government in May 2026.
// The October lookup date does not confirm current hours, prices or pet rules.
const source = () => ({
  publisher: '上海市长宁区人民政府 · 上海长宁',
  title: '长宁这两家“宠物百货”，“毛孩子”来了就不想走~',
  url: 'https://www.shcn.gov.cn/col7344/20260510/1309396.html',
  publishedAt: '2026-05-10', checkedAt: '2026-10-27'
});

module.exports = [{
  id: 'place-dianli-changning-raffles', type: 'place', title: '電力宠物百货 · 长宁来福士',
  city: '上海', district: '长宁区', area: '长宁来福士', categoryLabel: '宠物百货 · 户外休憩',
  placeKind: 'commercial', hostName: '電力宠物百货',
  address: '上海市长宁区 · 长宁来福士H5古建（具体入场口请向门店确认）',
  summary: '给毛孩子挑些用品，再到小院歇歇脚；也可向店员了解洗护和领养安排。',
  dateLabel: '营业时间待向门店确认',
  ticketText: '入场及服务费用待确认；购物、洗护与寄养另询门店', feeType: 'unknown',
  noPetRequired: true, playTags: ['hangout'], petPlayTags: ['hangout'],
  petPolicy: { status: 'conditional', text: '2026年5月官方报道记载携宠到店、小院及户外草坪场景；犬种、体型、证明、牵引和室内推车要求请先向门店确认。' },
  visitAdvice: '到访前确认当天营业、犬只条件及可进入的区域；本条携宠依据不覆盖商场其他店铺。',
  needsRecheck: true, notice: '依据2026年5月官方报道收录；现行营业、费用与携宠细则待确认。',
  highlights: [
    '长宁区政府5月10日报道明确门店位于长宁来福士H5古建，介绍了宠物用品、洗护、寄养和二楼领养专区。',
    '报道提及门店小院和商场户外草坪；草坪不代表允许脱绳，开放范围及使用规则请看现场指引。',
    '领养接待、待领养动物及服务预约均需另询；过去的领养活动和购物节快闪不作为当前可报名活动。',
    '仅采用官方给出的商场及楼栋位置，未核实街道门牌、入口坐标或停车安排。'
  ],
  sources: [source()]
}, {
  id: 'place-dawang-jinhongqiao', type: 'place', title: '大王宠物百货 · 金虹桥商场',
  city: '上海', district: '长宁区', area: '金虹桥商场', categoryLabel: '宠物百货 · 咖啡外摆',
  placeKind: 'commercial', hostName: '大王宠物百货',
  address: '上海市长宁区 · 金虹桥商场一层（具体铺位与入场口请向门店确认）',
  summary: '逛逛宠物用品，在门店外摆歇一会儿，给日常遛宠换个停留点。',
  dateLabel: '营业时间待向门店确认',
  ticketText: '入场及服务费用待确认；商品、餐饮与推车租借另询', feeType: 'unknown',
  noPetRequired: true, playTags: ['hangout'], petPlayTags: ['hangout'],
  petPolicy: { status: 'conditional', text: '2026年5月官方报道记载携宠逛店、门店外摆可带宠；现行犬种、体型、证明、牵引及室内不落地要求请向门店确认。' },
  visitAdvice: '先向门店确认当天营业及携宠条件，进入商场其他区域和商户前分别询问。',
  needsRecheck: true, notice: '依据2026年5月官方报道收录；推车服务、开放区域与现行收费请行前确认。',
  highlights: [
    '长宁区政府5月10日报道明确门店位于金虹桥商场一层，介绍宠物用品及门店内外的休憩、餐饮空间。',
    '报道明确门店露天外摆允许宠物进入；店中餐饮品牌及具体座位的现行准入要求需单独确认。',
    '当时商场设有宠物推车租借点与宠物友好电梯；租金、适用体型、可用数量和路线尚未核实。',
    '文中嘉年华、市集及公益活动没有可用的新场次日期，本条仅收录常设门店，不提供活动报名。'
  ],
  sources: [source()]
}];
