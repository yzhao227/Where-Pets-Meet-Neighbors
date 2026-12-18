// Short list copy, based on the catalogue. Full conditions and sources stay in details.
const PET_HINTS = {
  "place-shanghai-zoo": "不带宠参观 · 按园方指引观察动物",
  "place-shanghai-natural-history-museum": "馆内禁止携宠 · 提前实名购票",
  "place-changfeng-ocean-world": "建议不带宠参观 · 行前确认开放",
  "event-longhua-pet-cruise-2026": "仅指定萌宠航班 · 登船条件需确认",
  "event-monaco-dog-show-2026": "参赛需三项证明 · 年龄、健康限制见详情",
  'place-xinzhuang-weijing': '室内携宠需向商场确认',
  'place-zhongsheng': '携宠规则需向商场及店铺确认',
  'place-libopark': '可牵绳带宠 · 及时清理',
  'place-xincheng-central': '先按不带宠安排 · 现行规则待复核',
  'place-yuanjiang-tod': '可牵绳带宠 · 留意现场管理',
  'place-pujiang-pet-zones': '仅森林游憩区、滨江漫步区可携宠',
  'place-lanxiang-lake': '环湖绿道可牵绳带宠',
  'place-starbucks-zizhu': '仅外摆区已确认 · 室内另询门店',
  'place-hanxiang-water-garden': '烈犬及大型犬禁入 · 标准询园方',
  'place-menghuayuan': '宠物需另购票 · 现价与规则待确认',
  'place-gubei-citizen-park': '牵绳携宠试点 · 当前范围需确认',
  'place-haisu-park-pet-zones': '仅指定广场、草坪试点区 · 牵绳，行前确认',
  'place-xuhui-westbund-walk': '仅公共步道 · 馆舍与商铺另询',
  'place-shangsheng-xinsuo': '历史要求推车、不落地 · 现行规则待确认',
  'place-zhongshan-park': '先按不带宠安排 · 携宠依据待确认',
  'place-yuehu-sculpture': '凭票、犬证/免疫证明入园 · 牵绳，大型犬戴嘴套',
  'place-fuyuehui-pet-park': '仅外广场 · 活动期禁烈性或攻击性宠物，现规需确认',
  'event-dingfeng-pets-2026': '欢迎携宠 · 健康、牵引与场次要求需确认',
  'event-baijia-pet-market-2026': '设宠物友好区 · 通行与牵引规则需确认',
  'event-cpark-lifestyle-2026': '携宠入场规则待公布',
  'event-shenlong-pet-adventure-2026': '犬种、体型、免疫及参赛条件待确认 · 动物互动须现场评估，入口需复核',
  'notice-pfa-boutique-2027': '携宠规则与票务待公布'
};
const TICKET_HINTS = {
  'event-dingfeng-pets-2026': '免费 · 需公众号报名',
  'event-baijia-pet-market-2026': '票价与预约待公布',
  'event-cpark-lifestyle-2026': '票价与报名待公布',
  'event-shenlong-pet-adventure-2026': '198元/宠含3人 · 项目及预约另询'
};

// Revert to full catalogue copy when an editor or scheduled update changes a rule.
const COPY_REVISIONS = {
  "place-shanghai-zoo": [1059225898,3106669616],
  "place-shanghai-natural-history-museum": [3031955651,706921756],
  "place-changfeng-ocean-world": [1078536785,2791950824],
  "event-longhua-pet-cruise-2026": [767562971,465336665],
  "event-monaco-dog-show-2026": [554192075,4040567411],
  'place-xinzhuang-weijing': [2912830287, 2166136261],
  'place-zhongsheng': [4161997113, 2166136261],
  'place-libopark': [1461456696, 2166136261],
  'place-xincheng-central': [1273412032, 2166136261],
  'place-yuanjiang-tod': [1733545027, 2166136261],
  'place-pujiang-pet-zones': [72646306, 2166136261],
  'notice-pfa-boutique-2027': [72209801, 320907968],
  'event-petfair-asia-2026': [1952320671, 2087607405],
  'event-weijing-spartan-2026': [1739556780, 2651479751],
  'place-lanxiang-lake': [3358148713, 2166136261],
  'place-starbucks-zizhu': [1519192476, 2166136261],
  'place-hanxiang-water-garden': [2849441806, 2166136261],
  'place-menghuayuan': [4024853476, 2166136261],
  'place-gubei-citizen-park': [1690891783, 2166136261],
  'place-haisu-park-pet-zones': [2537848537, 2166136261],
  'place-xuhui-westbund-walk': [3823796173, 2166136261],
  'place-shangsheng-xinsuo': [384689085, 2166136261],
  'place-zhongshan-park': [2856089998, 2166136261],
  'place-yuehu-sculpture': [1489968796, 2166136261],
  'place-fuyuehui-pet-park': [181670942, 2166136261],
  'event-dingfeng-pets-2026': [676207085, 1440632992],
  'event-baijia-pet-market-2026': [3380652607, 2231768939],
  'event-cpark-lifestyle-2026': [1028524128, 3998013010],
  'event-shenlong-pet-adventure-2026': [2227326536, 3560682242]
};
function fingerprint(value) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) hash = Math.imul(hash ^ value.charCodeAt(i), 16777619);
  return hash >>> 0;
}

// Reviewed list summaries are tied to their source fields. Scheduled or manual
// updates invalidate only the affected summary; full facts remain in details.
const EVENT_PREVIEWS = {
  'event-miaosheng-museum-2026': {
    revisions: [1772626614, 4132935179, 502305034],
    pet: '携猫需预约 · 当前材料要求另询',
    price: '需购票 · 现价另询',
    date: '2026年7月3日—12月31日 · 时段据7月公告，行前确认',
    listDate: '2026.7.3—12.31 · 时段另询'
  },
  'event-yuyuan-christmas-pet-market-2026': {
    revisions: [785550356, 593410813, 3027767863],
    pet: '携宠要求待公布 · 到场前确认',
    price: '免费入场券 · 体验费用另询',
    date: '2026年12月24日—27日 · 每日时段待公布',
    listDate: '2026.12.24—27 · 时段待公布'
  }
};
// Date-only list range; keep opening hours and admission details in eventDate.
function eventCardDate(record) {
  if (!record.startsAt || !record.endsAt) return record.dateLabel || '日期待公布';
  const start = Date.parse(record.startsAt), end = Date.parse(record.endsAt);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return record.dateLabel || '日期待公布';
  const a = new Date(start + 8 * 3600000);
  // Midnight ends are exclusive in catalogue ranges.
  const rawEnd = new Date(end + 8 * 3600000);
  const b = new Date(end + 8 * 3600000 - (rawEnd.getUTCHours() === 0 && rawEnd.getUTCMinutes() === 0 && end > start ? 1 : 0));
  const date = d => (d.getUTCMonth() + 1) + '.' + d.getUTCDate();
  const first = a.getUTCFullYear() + '.' + date(a);
  const sameDay = a.toISOString().slice(0,10) === b.toISOString().slice(0,10);
  const last = (a.getUTCFullYear() === b.getUTCFullYear() ? '' : b.getUTCFullYear() + '.') + date(b);
  return (/改期/.test(record.dateLabel || '') ? '改期至 ' : '') + first + (sameDay ? '' : '—' + last) + (/公众开放日待公布/.test(record.dateLabel || '') ? ' · 展期' : '');
}
function eventPreview(record) {
  const reviewed = EVENT_PREVIEWS[record.id];
  const policy = record.petPolicy || {};
  const revisions = [fingerprint(JSON.stringify(record.petPolicy || null)), fingerprint(record.ticketText || ''),
    fingerprint(JSON.stringify([record.startsAt, record.endsAt, record.dateLabel]))];
  const valid = index => reviewed && reviewed.revisions[index] === revisions[index];
  const pet = { allowed: '携宠可参加 · 完整要求见详情', conditional: '携宠有限制 · 请先查看要求',
    not_allowed: '不可携宠', unknown: '携宠规则待确认' };
  const ticket = record.ticketText || '';
  return {
    eventPet: record.timeStatus === 'ended' ? '已结束 · 携宠条件仅适用当时场次'
      : valid(0) ? reviewed.pet : pet[policy.status] || pet.unknown,
    eventPrice: record.timeStatus === 'ended' ? '当时费用见详情'
      : valid(1) ? reviewed.price : !ticket ? '票务信息待公布'
        : Array.from(ticket).length <= 28 ? ticket : '费用与参与方式见详情',
    // Keep the editorial date label, including public-day caveats. Do not
    // derive a date from an exclusive midnight end or assume daily hours.
    eventDate: valid(2) ? reviewed.date : record.dateLabel || '具体时段待公布',
    eventListDate: valid(2) ? reviewed.listDate : record.dateLabel || '具体时段待公布',
    eventPlace: record.venue === '上海世博展览馆北广场 STATION X'
      ? '世博展览馆北广场' : record.venue || record.address || '地点待公布'
  };
}

// Reviewed price cards are invalidated when the underlying ticket terms change.
const TICKET_COVERS = {
  "event-weijing-spartan-2026": [
    2651479751,
    "300积分",
    "需积分预约"
  ],
  "event-dingfeng-pets-2026": [
    1440632992,
    "活动免费",
    "需公众号报名"
  ],
  "event-shenlong-pet-adventure-2026": [
    3560682242,
    "198元/宠",
    "含3人·项目另询"
  ],
  "event-monaco-dog-show-2026": [
    3574571849,
    "288元/组",
    "参赛·2人1犬"
  ],
  "event-changtan-langhua-market-2026": [
    1307547586,
    "市集免费",
    "其他活动另询"
  ],
  "event-shanghai-turtle-expo-2026": [
    1149134879,
    "20—70元",
    "分日/票种·转载参考"
  ],
  "event-british-library-cats-2026": [
    1550713271,
    "60元起",
    "以所选票种为准"
  ],
  "event-shanghai-pet-fashion-week-2026": [
    1745781664,
    "观秀免费",
    "限量预约·体验另询"
  ],
  "event-century-park-pet-charity-2026": [
    3927739038,
    "公益活动免费",
    "入园与其他项目另询"
  ],
  "event-yuyuan-christmas-pet-market-2026": [
    593410813,
    "免费入场券",
    "消费与体验另付费"
  ]
};
function ticketCover(record) {
  const copy = TICKET_COVERS[record.id];
  return copy && copy[0] === fingerprint(record.ticketText || '')
    ? { label: record.timeStatus === 'ended' ? '当时票价' : '票价信息', price: copy[1], note: copy[2] } : null;
}

function presentation(record) {
  const revision = COPY_REVISIONS[record.id] || [];
  const petUnchanged = revision[0] === fingerprint(JSON.stringify(record.petPolicy || null));
  const ticketUnchanged = revision[1] === fingerprint(record.ticketText || "");
  let stampMonth = '', stampDay = '', stampYear = '';
  if (record.startsAt && Number.isFinite(Date.parse(record.startsAt))) {
    const day = new Date(Date.parse(record.startsAt) + 8 * 3600000);
    stampMonth = (day.getUTCMonth() + 1) + '月';
    stampDay = String(day.getUTCDate()).padStart(2, '0');
    stampYear = String(day.getUTCFullYear());
  } else if (/^\d{4}-\d{2}$/.test(record.announcementMonth || '')) {
    stampMonth = Number(record.announcementMonth.slice(5)) + '月';
    stampDay = '待定';
    stampYear = record.announcementMonth.slice(0, 4);
  }
  const sceneKind = /湖|滨江/.test(record.categoryLabel) ? 'water'
    : (record.playTags || []).includes('walk') ? 'park' : 'city';
  return {
    ...eventPreview(record),
    ticketCover: ticketCover(record),
    eventCardDate: eventCardDate(record),
    eventCoverLines: (record.categoryLabel || "活动介绍").split(/\s*[·・]\s*/).filter(Boolean),
    sceneKind, stampMonth, stampDay, stampYear,
    ticketTheme: /航班|游船/.test(record.title || '') ? 'cruise' : (record.petPlayTags || []).includes('agility') ? 'sport' : 'party',
    locationLabel: [record.district, record.area].filter(Boolean).join(' · '),
    petHint: record.timeStatus === 'ended' ? '已结束 · 携宠条件仅适用当时场次'
      : (petUnchanged && PET_HINTS[record.id]) || record.petPolicy && record.petPolicy.text || '携宠规则待确认',
    ticketHint: (ticketUnchanged && TICKET_HINTS[record.id]) || record.ticketText || '票务信息待公布'
  };
}

module.exports = presentation;
