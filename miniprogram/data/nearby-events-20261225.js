'use strict';

// Organizer announcement read on 2026-12-25. Volunteer check-in is not public
// opening time; ticket prices and visitors' own-pet admission remain unknown.
const source = {
  publisher: '上海领养日 · 网易号官方平台',
  title: '毛孩子们需要很多很多爱，欢迎更多有爱的你们加入|志愿者招募ing',
  url: 'https://www.163.com/dy/article/LEV5O96F0525FDCD.html',
  publishedAt: '2026-12-25', checkedAt: '2026-12-25'
};
const common = {
  type: 'event', city: '上海', hostName: '上海领养日', categoryLabel: '公益领养活动',
  feeType: 'unknown', ticketText: '观众票价与预约要求待公布；公益活动不等于已确认免票入场。',
  noPetRequired: true, playTags: ['exhibition'], petPlayTags: [], needsRecheck: true,
  petPolicy: { status: 'unknown', text: '公告未明确观众自带宠物的准入要求，携宠前需向主办方确认。' },
  visitAdvice: '查看上海领养日原公告，区分观众参与与体验义工报名；志愿者须服从岗位安排并阅读线上培训要求，观众预约及领养条件另询主办方。',
  sources: [source]
};
module.exports = [{
  ...common,
  id: 'event-adoption-mini-xuhui-20261226', title: '上海领养日 · 徐汇 mini 宠物领养',
  district: '徐汇区', area: '龙华', venue: '徐汇阿里中心 · SKYOASIS东门B1 BAJIBAZAAR',
  address: '上海市徐汇区龙华机场路8号 · 徐汇阿里中心 SKYOASIS东门B1 BAJIBAZAAR',
  startsAt: '2026-12-26T13:00:00+08:00', endsAt: '2026-12-27T17:00:00+08:00',
  dateLabel: '2026年12月26日—27日 · 每天13:00—17:00',
  summary: '了解待领养宠物与公益领养，也可向主办方申请体验义工岗位。',
  notice: '两天分别13:00—17:00开放，不是连续营业；12:00是体验义工签到时间。',
  highlights: [
    '主办方12月25日公告列出12月26—27日13:00—17:00，在徐汇阿里中心SKYOASIS东门B1 BAJIBAZAAR举行mini宠物领养。',
    '体验义工需12:00签到，接受现场岗位安排，并提前阅读线上岗位培训说明；不能将义工签到时刻当作公众开放时间。',
    '具体待领养宠物、观众预约、领养申请条件和携宠要求待主办方进一步确认。'
  ]
}, {
  ...common,
  id: 'event-adoption-106-maqiao-20270101', title: '第106届上海宠物领养日',
  district: '闵行区', area: '马桥', venue: '马桥万达广场5号门室内',
  address: '上海市闵行区马桥富岩路121号 · 马桥万达广场5号门室内',
  startsAt: '2027-01-01T13:00:00+08:00', endsAt: '2027-01-01T17:00:00+08:00',
  dateLabel: '2027年1月1日 · 13:00—17:00',
  summary: '元旦到马桥了解公益领养，与志愿者交流如何帮助宠物找到合适的家。',
  notice: '12:00为体验义工签到时间，公告活动时段为13:00—17:00。',
  highlights: [
    '主办方12月25日公告确认第106届上海宠物领养日于2027年1月1日13:00—17:00在马桥万达广场5号门室内举行。',
    '体验义工12:00签到，须服从岗位安排、完成线上培训阅读并遵守活动要求；观众参与方式需另行确认。',
    '公告未列观众票价、自带宠物准入或具体领养条件，不据公益属性推定免费、免预约或可自由携宠。'
  ]
}];
