'use strict';

// Public visitor schedule from the July report, not the separate autumn/winter
// trade-fair filing period. Current booking inventory has not been verified.
module.exports = [{
  id: 'event-miaosheng-museum-2026', type: 'exhibition', title: '世博喵生博物馆 · 猫咪主题体验展',
  city: '上海', district: '浦东新区', area: '世博片区', categoryLabel: '猫咪科普 · 沉浸互动',
  venue: '上海世博展览馆北广场 STATION X', address: '上海市浦东新区博成路850号 · 上海世博展览馆北广场 STATION X',
  hostName: '主办及运营单位待确认',
  startsAt: '2026-07-03T10:00:00+08:00', endsAt: '2026-12-31T20:00:00+08:00',
  dateLabel: '7月3日—12月31日 · 每天10:00—20:00（据7月公告）',
  ticketText: '7月公布价：单人88元 / 双人138元 / 亲子188元 · 现价另询', feeType: 'paid',
  summary: '沿着猫咪的演化与城市生活故事逛展，体验角色互动和主题剧场，也可提前预约带猫同行。',
  noPetRequired: true, playTags: ['exhibition'], petPlayTags: ['hangout'],
  petPolicy: { status: 'conditional', text: '携猫需提前通过「喵生博物馆」官方公众号预约，限量接待，由主人陪同；适合能适应陌生环境的猫。7月29日报道称小程序预约需上传免疫证明和猫咪头像照片；当前材料要求及其他宠物准入请另询。' },
  notice: '开放时间和价格据2026年7月9日报道，携猫材料据7月29日报道；当前排期、余量和要求请行前核实，购票不等于携猫预约成功。',
  highlights: [
    '六个主题空间围绕猫科演化、人猫历史与城市猫生活展开，结合科普、角色互动、剧场和文创。具体演出随排期调整。',
    '7月报道票价为单人88元、双人138元、2大1小亲子票188元；当前适用条件、票价和剩余场次请先咨询。',
    '设有猫友好餐厅与休憩空间，该餐厅不接待犬只；这一范围说明不代替整个展馆的携宠规则。',
    '7月16—20日曾短期闭馆；目前尚未核实新的临时开放调整，出发前通过公众号或公开电话确认。'
  ],
  sources: [
    { publisher: '新闻晨报 · 腾讯新闻官方账号', title: '魔都治愈新地标！世博喵生博物馆正式启幕，沉浸式 NPC 戏剧体验，铲屎官打卡天堂来了！', url: 'https://news.qq.com/rain/a/20260709A09OQT00', publishedAt: '2026-07-09', checkedAt: '2026-11-30' },
    { publisher: '新民晚报 · 腾讯新闻官方账号', title: '想成为一名合格的铲屎官？上海喵生博物馆里找答案', url: 'https://news.qq.com/rain/a/20260729A0ATE900', publishedAt: '2026-07-29', checkedAt: '2026-11-30' }
  ]
}];
