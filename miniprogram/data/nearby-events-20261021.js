'use strict';

// Adoption announcements confirm programme times, venues and the separately
// sourced Shih Tzu adoption conditions, not public admission or live availability.
// The TOPS footer confirms a future Shanghai exhibition interval only.
const source = {
  publisher: '上海领养日shanghai · 官方平台',
  title: '26年10月线下公益活动体验义工招募',
  url: 'https://www.163.com/dy/article/L9NH60250525FDCD.html',
  publishedAt: '2026-10-20', checkedAt: '2026-10-21'
};
const volunteerNote = '体验义工需喜欢且不怕猫狗，接受岗位安排，不迟到早退，并提前阅读线上岗位培训说明；报名入口、资格确认和剩余名额待核实，不表示到场即可上岗。';

module.exports = [{
  id: 'event-financial-street-shih-tzu-adoption-2026', type: 'event', title: '上海领养日 · 金融街西施繁殖犬专场领养',
  city: '上海', district: '静安区', area: '金融街购物中心', categoryLabel: '公益领养 · 义工招募',
  venue: '上海金融街购物中心1F中庭', address: '上海市静安区中兴路1683号 · 上海金融街购物中心1F中庭',
  hostName: '上海领养日 × 上海金融街购物中心',
  startsAt: '2026-11-07T13:00:00+08:00', endsAt: '2026-11-07T17:00:00+08:00',
  dateLabel: '改期至11月7日13:00—17:00 · 萌宠聚会与DIY 14:00—16:00',
  ticketText: '本场日期已过 · 公告说明领养本身免费；公众入场及DIY费用未核实', feeType: 'unknown',
  summary: '原定10月24日的领养活动因台风取消，后改为11月7日，安排犬只领养、萌宠聚会、围脖DIY及健康科普；现保留作往期资料。',
  noPetRequired: true, playTags: [], petPlayTags: ['social'],
  petPolicy: { status: 'conditional', text: '11月5日公告欢迎携带自家宠物参加当场萌宠聚会；种类、体型、证件及牵引细则未核实，不代表商场日常准入规则。' },
  visitAdvice: '本场日期已过，请勿按旧海报到场或报名；后续领养活动与办理条件需查看主办方新公告。',
  needsRecheck: true,
  notice: '主办方11月5日公告确认：10月24日场次因台风取消，11月7日在原商场重启。改期后的场次也已过期；下列流程仅作历史说明，不保证现场领养或当前可申请。',
  highlights: [
    '11月5日公告及海报明确：原10月24日场次取消，改期11月7日13:00—17:00，在上海金融街购物中心1F中庭举行；萌宠聚会与宠物围脖DIY为14:00—16:00。',
    '当场领养须知要求独立经济能力、稳定工作、足够的养宠空间及全家同意；科学喂养，按时驱虫和接种疫苗，适龄绝育。',
    '海报说明领养本身免费：先与救助人交流，再到审核区填写申请；审核结果预计7天内通知，通过后联系家访、签订领养协议及领养，之后接受回访。该流程不是当前报名承诺。',
    '当时公告另安排小型犬健康科普讲座，并招募当天志愿者；讲座时段、公众入场、DIY收费及志愿者签到时间未核实。'
  ],
  sources: [{ ...source, checkedAt: '2026-10-24' }, {
    publisher: '上海领养日shanghai · 官方平台',
    title: '西施繁殖犬专场领养，10.24赴一场温柔小狗之约',
    url: 'https://www.163.com/dy/article/L9VKQ66Q0525FDCD.html',
    publishedAt: '2026-10-24', checkedAt: '2026-10-24'
  }, {
    publisher: '上海领养日shanghai · 官方平台',
    title: '11.7西施繁殖犬专场领养|26个宝宝已经有家啦！',
    url: 'https://www.163.com/dy/article/LAUGD15Q0525FDCD.html',
    publishedAt: '2026-11-05', checkedAt: '2026-11-12'
  }]
}, {
  id: 'event-pufa-shiguangli-ragdoll-adoption-2026', type: 'event', title: '上海领养日 · 奇喵幸福制造局布偶繁殖猫专场领养',
  city: '上海', district: '浦东新区', area: '浦发时光里', categoryLabel: '公益领养 · 义工招募',
  venue: '浦发时光里 · 奇喵幸福制造局', address: '上海市浦东新区浦三路3088号 · 浦发时光里商场外街1楼L120号铺奇喵幸福制造局',
  hostName: '上海领养日 × 奇喵幸福制造局 × 浦发时光里',
  startsAt: '2026-10-25T13:00:00+08:00', endsAt: '2026-10-25T17:00:00+08:00',
  dateLabel: '10月25日13:00—17:00',
  ticketText: '公众入场、领养审核及相关费用待确认', feeType: 'unknown',
  summary: '到奇喵幸福制造局了解布偶繁殖猫的领养信息，也可关注本场体验义工岗位及参加条件。',
  noPetRequired: true, playTags: [], petPlayTags: [],
  petPolicy: { status: 'unknown', text: '未公布访客自带宠物的准入条件；领养猫咪在场不代表可以携带自家宠物入内。' },
  visitAdvice: '先确认公众入场和领养审核流程；体验义工须另行确认报名资格与岗位安排，不要求自带宠物。',
  needsRecheck: true,
  notice: '仅确认本场日期、时段和活动地点；公众票价、预约要求、领养条件及费用待公布或确认，不承诺现场即可领养或上岗。',
  highlights: [
    '布偶繁殖猫专场领养为10月25日13:00—17:00，活动地点为商场外街1楼L120号铺。',
    '公告要求当场义工12:00签到；该时刻仅供已确认岗位的义工安排到岗，不作公众开放依据。',
    volunteerNote
  ],
  sources: [source]
}, {
  id: 'event-changfeng-mag-cat-adoption-2026', type: 'event', title: 'MAG令喵心动的offer第二季 · 猫咪领养专场',
  city: '上海', district: '普陀区', area: '长风大悦城', categoryLabel: '公益领养 · 义工招募',
  venue: '长风大悦城室外L1中央广场', address: '上海市普陀区大渡河路196号 · 长风大悦城室外L1中央广场',
  hostName: 'MAG × 上海领养日 × 长风大悦城',
  startsAt: '2026-10-31T13:00:00+08:00', endsAt: '2026-11-01T18:00:00+08:00',
  dateLabel: '10月31日—11月1日 · 每天13:00—18:00',
  ticketText: '本场已结束 · 领养公益无偿；公众入场及其他项目费用未核实', feeType: 'unknown',
  summary: '长风大悦城两天的猫咪领养专场已结束，保留当时的公益领养条件与互动安排作回顾。',
  noPetRequired: true, playTags: [], petPlayTags: [],
  petPolicy: { status: 'unknown', text: '公告未说明访客自带宠物的种类、体型及通行条件；室外活动场地不等于已获携宠许可。' },
  visitAdvice: '本场已结束，请勿按旧时段到场；后续活动、领养申请与义工岗位请查看主办方新公告。',
  needsRecheck: true,
  notice: '10月31日公告确认领养公益无偿，须审核、签约并接受回访；不等于公众入场或全部体验免费。10月31日和11月1日场次均已结束。',
  highlights: [
    'MAG、上海领养日与长风大悦城联合开展猫咪领养专场，10月31日和11月1日每天13:00—18:00。',
    '10月31日专场公告要求全家同意、住所稳定及独立经济能力，暂不接受学生宿舍或短期合租；全屋封窗、不散养，科学喂养、按时疫苗驱虫及适龄绝育。',
    '领养为公益无偿，需接受审核、签署领养协议并同意后续回访，禁止弃养、转送及二次转卖。现场可了解救助故事和流程、参与公益互动，不据此承诺当前仍开放。',
    '公告要求义工每天12:00签到；公众活动从13:00开始，领养审核与动物交接流程需另行确认。',
    volunteerNote
  ],
  sources: [source, {
    publisher: '上海领养日shanghai · 官方平台',
    title: '“令咪心动的offer” 猫咪领养|上海领养日xMAG一起让咪有家',
    url: 'https://www.163.com/dy/article/LAHHBSUB0525FDCD.html',
    publishedAt: '2026-10-31', checkedAt: '2026-11-12'
  }]
}, {
  id: 'event-tops-shanghai-2028', type: 'exhibition', title: '2028 TOPS它博会 · 上海展期预告',
  city: '上海', area: '国家会展中心', categoryLabel: '2028展期预告',
  venue: '国家会展中心（上海）', address: '国家会展中心（上海）· 本届展馆及入口待公布',
  hostName: '上海它布斯展览有限公司',
  startsAt: '2028-04-06T00:00:00+08:00', endsAt: '2028-04-10T00:00:00+08:00', datePrecision: 'day',
  dateLabel: '2028年4月6日—9日 · 公众开放日待公布',
  ticketText: '2028届票价、公众开放日与参与方式待公布', feeType: 'unknown',
  summary: '主办方公布2028年上海它博会展期，可先收藏日期，等候本届展区、公众参观和携宠安排。',
  noPetRequired: false, playTags: ['exhibition'], petPlayTags: [],
  petPolicy: { status: 'unknown', text: '2028上海场的携宠种类、体型、证件和牵引要求尚未公布；不沿用往届或杭州场规则，也不表示必须携宠。' },
  visitAdvice: '目前适合收藏展期；待本届公众开放日、票务和携宠规则公布后再安排参观。',
  needsRecheck: true,
  notice: '目前仅确认整体展期和场馆，不代表4天均对普通观众开放；每日开放时段、具体展馆、票价、预约和携宠条件待公布。',
  highlights: [
    '官网列明2028年4月6日—9日在国家会展中心（上海）举办，主办方为上海它布斯展览有限公司；该展期预告未标注发布日期。',
    '官网另列的2027年4月15日—18日为杭州场，不与本条上海展期合并。',
    '首页仍展示2026届的会议和活动；这些旧节目、时段及报名信息不作为2028届参与依据。'
  ],
  sources: [{ publisher: 'TOPS它博会 · 上海它布斯展览有限公司', title: 'TOPS它博会官网 · 2028上海展期预告', url: 'https://www.theonepetshow.com/', publishedAt: '', checkedAt: '2026-10-21' }]
}];
