'use strict';

// Publicly sourced park scope; no inferred coordinates, admission fee or photo.
module.exports = [{
  id: 'place-minhang-riverside-park', type: 'place', title: '闵行滨江公园 · 沪闵路至兰坪路段',
  city: '上海', district: '闵行区', area: '江川路街道', categoryLabel: '滨江散步',
  placeKind: 'park', hostName: '公园管理单位待确认',
  address: '上海市闵行区江川路街道 · 沪闵路至兰坪路之间，浦江路南侧、黄浦江北岸',
  summary: '沿江边步道牵绳散步，在滨江看台歇歇脚，看看江上的来往船只。',
  dateLabel: '公开资料为24小时开放 · 当前开放范围请行前确认',
  ticketText: '入园及周边项目费用待确认', feeType: 'unknown',
  noPetRequired: true, playTags: ['walk', 'hangout'], petPlayTags: ['walk'],
  petPolicy: { status: 'conditional', text: '文明上海公开介绍该段公园对猫狗友好，要求看管、清理排泄物及爱护草花；保持牵引，种类体型限制和临时封闭区域请行前确认。' },
  visitAdvice: '只在现场开放步道内牵绳散步，及时清理排泄物，避让行人与花境；不要据此携宠进入周边店铺、码头或其他滨江区域。',
  needsRecheck: true,
  notice: '本条仅指沪闵路至兰坪路、浦江路南侧这一段公园。2026年6月7日上观刊文曾提示临江部分区域改造中；本轮未核实到明确的改造结束公告，当前开放范围、夜景亮灯及携宠细则请行前确认，以现场公告为准。',
  highlights: [
    '文明上海转载上海发布、援引闵行区新闻办，确认公园东起沪闵路、西至兰坪路，北侧为浦江路、南侧临黄浦江；无围墙、全天候开放。',
    '官方介绍明确宠物友好，并提醒看管猫狗、清理排泄物，不踩踏或采摘草花；本条不提供脱绳活动或宠物赛事报名。',
    '滨江步道、林中小径及“南浦归帆”看台适合散步和休息；草坪景观介绍不代表全草坪均开放给宠物。',
    '2026年6月7日上观文章列出沪闵路浦江路口，并提示当时临江部分区域改造中；这是历史提醒，不代表11月仍在施工。',
    '2026年11月4日上海本地宝的公园指南再次列出相同岸段和24小时开放信息，但未明确说明上述改造是否结束；现行开放范围、费用和具体入园安排请在出发前确认。'
  ],
  sources: [{
    publisher: '文明上海 · 来源上海发布（闵行区新闻办）',
    title: '文明养宠 | 宠物友好的闵行滨江公园建成，24小时开放！',
    url: 'https://www.shwm.gov.cn/TrueCMS/shwmw/wmcjzx/content/c4252ac0-5c48-44d6-8069-7f2fcc4e9606.html',
    publishedAt: '', checkedAt: '2026-11-12'
  }, {
    publisher: '上海本地宝 · 腾讯新闻公开文章',
    title: '“毛孩子天堂”！上海3个宠物友好公园推荐',
    url: 'https://news.qq.com/rain/a/20261104A06KLY00',
    publishedAt: '2026-11-04', checkedAt: '2026-11-12'
  }, {
    publisher: '上观新闻 · 闵行公园公开指引',
    title: '可以带“毛孩子”去哪里撒欢？看这篇→',
    url: 'https://www.shobserver.com/sgh/detail?id=1761758',
    publishedAt: '2026-06-07', checkedAt: '2026-11-12'
  }]
}];
