// Fictional trial profiles reuse selected CC0 catalogue photos and their credits.
// One source photo per profile; known alternate photos of the same animal omitted.
const { CURATED_POSTS } = require('../data/curated');
const { cardPhoto } = require('./photo');
const TYPES = ['cat','dog','rabbit','bird','small-mammal'];
const SOURCES = [
  'photo-b004-mammal-01',
  'photo-b004-mammal-02',
  'photo-b004-mammal-04',
  'photo-b004-mammal-05',
  'photo-b004-mammal-06',
  'photo-b004-mammal-07',
  'photo-b004-mammal-08',
  'photo-commons-126144013',
  'photo-commons-138384797',
  'photo-commons-143121979',
  'photo-commons-147230400',
  'photo-commons-148351244',
  'photo-b004-mammal-09',
  'photo-b004-mammal-10',
  'photo-b004-mammal-11',
  'photo-b004-mammal-13',
  'photo-b004-mammal-14',
  'photo-b004-mammal-15',
  'photo-b004-mammal-16',
  'photo-commons-111181383',
  'photo-commons-123228797',
  'photo-commons-123858522',
  'photo-commons-12910032',
  'photo-commons-131127210',
  'photo-b004-mammal-17',
  'photo-b004-mammal-18',
  'photo-b004-mammal-19',
  'photo-b004-mammal-20',
  'photo-b004-mammal-30',
  'photo-commons-138202191',
  'photo-commons-141266248',
  'photo-commons-143883376',
  'photo-commons-147342436',
  'photo-commons-147359521',
  'photo-commons-147718507',
  'photo-commons-150949970',
  'photo-b004-budgie-blue-feathers',
  'photo-b004-budgie-branch-and-wall',
  'photo-b004-budgie-distant-close',
  'photo-b004-budgie-pale-feathers',
  'photo-b004-budgie-perches-indoors',
  'photo-b004-budgie-side-and-front',
  'photo-b004-budgie-three-on-branch',
  'photo-b004-cockatiel-downy-close',
  'photo-b004-fischer-feeding-platforms',
  'photo-b004-masked-lovebird-portraits',
  'photo-b004-rosy-lovebirds',
  'photo-commons-105720241',
  'photo-b004-mammal-21',
  'photo-b004-mammal-22',
  'photo-b004-mammal-23',
  'photo-b004-mammal-24',
  'photo-b004-mammal-25',
  'photo-b004-mammal-26',
  'photo-commons-108429446',
  'photo-commons-175313100',
  'photo-commons-69408720',
  'photo-commons-155967668',
  'photo-commons-56628996',
  'photo-commons-198496329'
];
const names = '糯米 桃桃 奶糖 布丁 云朵 团团 橘子 栗子 豆豆 可乐 芝麻 巧克力 奥利 雪糕 米粒 汤圆 饼干 元宝 福宝 小麦 咖啡 可可 椰子 花生 奶酪 蛋挞 柚子 芒果 蜜糖 奶昔 包子 馒头 小满 十一 七喜 乐乐 安安 点点 朵朵 星星 月牙 棉花 核桃 毛球 雪球 酥酥 桃酥 草莓 山竹 菠萝 葡萄 蓝莓 小葵 茉莉 泡芙 麻薯 土豆 地瓜 年糕 饺子'.split(' ');
const ROUND_SIZE = 5, HISTORY_ROUNDS = 10;
let pool;
function profiles() {
  if (pool) return pool;
  const posts = new Map(CURATED_POSTS.map(post => [post.id, post]));
  const sources = new Set(), photos = new Set();
  pool = SOURCES.map((id,index) => {
    const post = posts.get(id), photo = post?.images[0];
    const credit = post?.imageCredits.find(item => item.imageUrl === photo);
    if (!TYPES.includes(post?.animalTypes[0]) || !credit || credit.licenseName !== 'CC0' || sources.has(credit.sourceUrl) || photos.has(photo)) throw Error('体验宠物素材需要更新');
    sources.add(credit.sourceUrl); photos.add(photo);
    return {petId:'trial-'+id,ownerId:'trial-owner-'+id,name:names[index],type:post.animalTypes[0],photo:cardPhoto(photo),imageCredits:[credit],breed:post.title.match(/仓鼠|豚鼠|龙猫|雪貂|刺猬/)?.[0]||'',ageLabel:post.animalTypes[0]==='small-mammal'?['6个月','8个月','1岁','1岁半'][index%4]:(index%5+1)+'岁',ownerName:'示例主人',city:'示例区域',district:'',traits:[['慢热','安静','活泼','好奇'][index%4]],meeting:'online',note:'示例宠物资料，用来体验左滑跳过、右滑想认识。',sex:'unknown',neuter:'unknown'};
  });
  if (pool.length < (HISTORY_ROUNDS+1)*ROUND_SIZE || names.length !== pool.length) throw Error('体验宠物数量不足');
  return pool;
}
function createDeck(random = Math.random) {
  let rounds = [], pending = null;
  function prepare() {
    if (pending) return pending;
    const excluded = new Set(rounds.flat());
    const available = profiles().filter(card => !excluded.has(card.petId));
    // Shuffle eligible profiles, then reserve the whole round, even if skipped early.
    for (let i=available.length-1;i>0;i--) {
      const j=Math.floor(random()*(i+1));
      [available[i],available[j]]=[available[j],available[i]];
    }
    pending = TYPES.map(type => available.find(card => card.type === type));
    if (pending.some(card => !card)) throw Error('体验宠物类型素材不足');
    // Keep each round diverse without fixing the order of the species.
    for (let i=pending.length-1;i>0;i--) {
      const j=Math.floor(random()*(i+1));
      [pending[i],pending[j]]=[pending[j],pending[i]];
    }
    return pending;
  }
  return {
    peek() { return JSON.parse(JSON.stringify(prepare())); },
    cards() {
      const selected = prepare(), result = JSON.parse(JSON.stringify(selected));
      rounds = rounds.concat([selected.map(card=>card.petId)]).slice(-HISTORY_ROUNDS);
      pending = null;
      return result;
    }
  };
}
// Shared by both page hosts; navigating away does not reset the session history.
// No account data or trial choices are persisted. A full app restart resets it.
const session = createDeck();
module.exports = { cards: () => session.cards(), peek: () => session.peek(), createDeck };
