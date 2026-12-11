'use strict';

// Historical operating reports support this dedicated pet area, not the whole park.
// Summer hours and trial prices are not current operating commitments.
module.exports = [{
  id: 'place-jiuting-langlang-island', type: 'place', title: '宠聚落·浪浪岛萌宠乐园',
  city: '上海', district: '松江区', area: '九亭', categoryLabel: '携宠园区散步',
  placeKind: 'park', hostName: '宠聚落（上海）宠物有限公司',
  address: '上海市松江区九亭镇九科绿洲西园E区 · 浪浪岛萌宠乐园（当前入园口请先确认）',
  summary: '到九亭的专门携宠园区散步、歇脚，出发前先向园方确认预约和开放安排。',
  dateLabel: '当前开放时段待确认 · 夏季夜场公告期已过',
  ticketText: '6月试运营报价成人68元、宠物48元；现行票价与项目费用待确认', feeType: 'paid',
  noPetRequired: true, playTags: ['walk', 'hangout'], petPlayTags: ['walk', 'hangout'],
  petPolicy: { status: 'conditional', text: '6—8月公开报道确认这里可携犬游园；现行预约、犬种体型、免疫证明及分区规则需向园方确认，其他宠物准入待确认。' },
  visitAdvice: '一般通行区域牵好绳并及时清理；仅在园方当日开放且许可的专用区按现场规则活动，不把分区脱绳安排扩大到全园。',
  needsRecheck: true,
  notice: '依据2026年6—8月报道补录，非11月新开；现行开放时段、票价及入园条件待确认，九科绿洲其他区域不包含在此携宠范围内。',
  highlights: [
    '6月29日上观新闻报道确认乐园位于九亭镇九科绿洲西园E区并已试点开放，文中介绍运营方为宠聚落（上海）宠物有限公司。',
    '试运营报道要求携宠市民通过“宠聚落・浪浪岛萌宠乐园”官方小程序等指定渠道实名预约；是否仍需预约、可约时段和现行票价请在官方渠道确认。',
    '报道介绍大小犬分开的专用撒绳区及安全员安排；当前开放范围、犬只适配和使用条件由园方确认，不代表所有区域均可脱绳。',
    '公开报道记录了宠物饮水、洗护和休憩设施；具体项目是否开放、服务时段和收费请分别确认，不保证所有设施每日可用。',
    '松江区政府8月1日公告中的夏季夜场仅为7月25日至9月30日18:00—20:30，该期限已过；当时的5号门、2号门指引不能直接作为当前入园安排。',
    '6月报道提到周末文明养宠公益课及后续计划引入的项目，未提供当前具体场次；不据此提供活动报名或承诺免费体验。'
  ],
  sources: [
    {
      publisher: '上海市松江区人民政府',
      title: '九亭这个宠物公园开放夜场 遛宠、戏水、洗护一站搞定',
      url: 'https://www.songjiang.gov.cn/xwzx/001001/20260803/08313efd-1111-4d6c-9351-71d7ef7c8802.html',
      publishedAt: '2026-08-01', checkedAt: '2026-11-26'
    },
    {
      publisher: '上观新闻 · 上观号',
      title: '打造携宠度假新地标，松江一座占地56亩的萌宠乐园试点开放',
      url: 'https://www.shobserver.cn/sgh/detail?id=4012432',
      publishedAt: '2026-06-29', checkedAt: '2026-11-26'
    }
  ]
}];
