const test = require('node:test');
const assert = require('node:assert/strict');
const presentation = require('../miniprogram/pages/nearby/presentation');
const { records } = require('../miniprogram/data/nearby-catalogue');
const find = id => structuredClone(records.find(record => record.id === id));

test('event previews preserve entry-only pricing, unpublished hours and pet restrictions', () => {
  const market = presentation(find('event-yuyuan-christmas-pet-market-2026'));
  assert.equal(market.eventPrice, '免费入场券 · 体验费用另询');
  assert.match(market.eventPet, /携宠.*确认/);
  assert.match(market.eventDate, /2026年12月24日—27日.*每日时段待公布/);
  assert.doesNotMatch(market.eventDate, /12:00.*19:00/);
  assert.equal(market.eventListDate, '2026.12.24—27 · 时段待公布');
  assert.equal(market.eventPlace, '愚园路905号');
  const museum = presentation(find('event-miaosheng-museum-2026'));
  assert.match(museum.eventPrice, /现价.*确认|现价.*另询/);
  assert.doesNotMatch(museum.eventPrice, /88/);
  assert.match(museum.eventPet, /携猫.*预约.*材料.*另询/);
  assert.match(museum.eventDate, /7月公告.*确认/);
  assert.equal(museum.eventListDate, '2026.7.3—12.31 · 时段另询');
  assert.equal(museum.eventPlace, '世博展览馆北广场');
});

test('editor changes invalidate reviewed event copy and never imply permission or free entry', () => {
  const record = find('event-yuyuan-christmas-pet-market-2026');
  record.petPolicy = { status: 'not_allowed', text: '最新要求禁止携宠' };
  record.ticketText = '最新规则：按预约场次收费，所有参加者均需先购票，不能凭旧免费券进入';
  record.dateLabel = '2026年12月28日 · 延期后的最新场次';
  const preview = presentation(record);
  assert.equal(preview.eventPet, '不可携宠');
  assert.doesNotMatch(preview.eventPrice, /免费/);
  assert.equal(preview.eventDate, record.dateLabel);
  assert.equal(preview.eventListDate, record.dateLabel);
  record.venue = '改期后的新场馆';
  assert.equal(presentation(record).eventPlace, '改期后的新场馆');
  const unknown = presentation({ petPolicy: { status: 'unknown', text: '待确认' }, feeType: 'free' });
  assert.match(unknown.eventPet, /待确认/);
  assert.match(unknown.eventPrice, /待公布/);
});

test('future fair dates keep public-day caveats and exclusive end days are not displayed', () => {
  for (const id of ['event-petfair-asia-2027', 'event-tops-shanghai-2028']) {
    const record = find(id), preview = presentation(record);
    assert.equal(preview.eventDate, record.dateLabel);
    assert.equal(preview.eventListDate, record.dateLabel);
    assert.match(preview.eventDate, /公众开放日待公布/);
    assert.match(preview.eventPet, /待确认/);
  }
  const past = presentation({ ...find('event-miaosheng-museum-2026'), timeStatus: 'ended' });
  assert.match(past.eventPet, /已结束/);
  assert.match(past.eventPrice, /当时/);
});

test('ticket covers keep scope, historical labels and stale-price guards', () => {
  const free = presentation(find('event-yuyuan-christmas-pet-market-2026')).ticketCover;
  assert.equal(free.price, '免费入场券');
  assert.match(free.note, /消费与体验/);
  const race = presentation({...find('event-monaco-dog-show-2026'),timeStatus:'ended'}).ticketCover;
  assert.equal(race.label, '当时票价');
  assert.equal(race.price, '288元/组');
  assert.match(race.note, /参赛.*2人1犬/);
  for (const id of ['event-longhua-pet-cruise-2026','event-miaosheng-museum-2026','event-tabo-rongrong-christmas-2026']) {
    assert.equal(presentation(find(id)).ticketCover, null, 'unknown or stale amounts must not become current prices');
  }
  const changed = find('event-shanghai-turtle-expo-2026');
  assert.equal(presentation(changed).ticketCover.price, '20—70元');
  changed.ticketText = '票价待重新公布';
  assert.equal(presentation(changed).ticketCover, null);
  assert.equal(presentation({feeType:'free'}).ticketCover,null);
});


test('compact dates omit daily hours and respect exclusive midnight ends', () => {
  assert.equal(presentation(find('event-tabo-rongrong-christmas-2026')).eventCardDate, '2026.11.27—11.29');
  assert.equal(presentation(find('event-dogbuddy-qingpu-newcity-2026')).eventCardDate, '2026.11.22');
  assert.equal(presentation(find('event-petfair-asia-2027')).eventCardDate, '2027.8.18—8.22 · 展期');
  assert.equal(presentation(find('event-tops-shanghai-2028')).eventCardDate, '2028.4.6—4.9 · 展期');
  assert.equal(presentation({dateLabel:'12月预告'}).eventCardDate, '12月预告');
  assert.match(presentation(find('event-tabo-rongrong-christmas-2026')).eventDate, /15:00/);
});
