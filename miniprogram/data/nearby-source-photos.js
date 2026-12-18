'use strict';

// Verified images from the listed articles; original CDN files preserve their credits.
const sources = ["https://www.scpgroup.com/business/data?cname=project&id=62", "https://www.shobserver.com/sgh/detail?id=1744115", "https://whlyj.sh.gov.cn/gqfc/20240221/7ffebbbb812e4dcbb7eaa82feb796066.html", "https://finance.sina.com.cn/wm/2026-09-26/doc-initcyyy8482170.shtml", "https://www.meet-in-shanghai.net/cn/attraction/shanghai-changfeng-park-and-changfeng-ocean-world-scenic-area-750928/", "https://news.qq.com/rain/a/20251027A06CW700", "https://www.sohu.com/a/1041579336_121124417", "https://www.petfairasia.com/news/441.html", "https://m.thepaper.cn/newsDetail_forward_32958308", "https://finance.sina.com.cn/wm/2026-09-29/doc-initnscx7762391.shtml", "https://www.jinshan.gov.cn/shfw-bmxx/20260917/878841.html", "https://news.sina.cn/sx/2026-09-24/detail-inisxnvc0383733.d.html?vt=4", "https://www.shobserver.com/staticsg/res/html/web/newsDetail.html?id=1186234", "https://finance.sina.com.cn/jjxw/2026-06-07/doc-iniapryw9995725.shtml", "https://feng.ifeng.com/c/8wqULdudONJ", "https://news.qq.com/rain/a/20260929A0BPRQ00", "https://finance.sina.com.cn/wm/2026-09-29/doc-initnfqc7877861.shtml", "https://finance.sina.com.cn/wm/2026-09-21/doc-inispymz0859685.shtml", "https://www.jfdaily.com/wx/detail.do?id=1179292", "https://news.qq.com/rain/a/20260709A09OQT00", "https://www.shyp.gov.cn/shypq/ggfw-bmgg/20261012/514899.html", "https://www.petfairasia.com/", "https://finance.sina.com.cn/jjxw/2026-10-17/doc-inivpnhc6456157.shtml", "https://newsghexport.shobserver.cn/html/baijiahao/2026/10/04/4069063.html", "https://www.163.com/dy/article/L9VKQ66Q0525FDCD.html", "https://www.163.com/dy/article/L9NH60250525FDCD.html", "https://www.163.com/dy/article/LAHHBSUB0525FDCD.html", "https://www.theonepetshow.com/", "https://www.thepaper.cn/newsDetail_forward_34410260", "https://www.thepaper.cn/newsDetail_forward_34489664", "https://news.qq.com/rain/a/20261119A0D07O00", "https://chongyejia.com/projects/shanghai-christmas", "https://bj.huodongxing.com/event/8888829565000?qd=8828363103856", "https://www.library.sh.cn/activityDetail?id=252&code=199999"];
const images = {
  "event-british-library-cats-2026": ["https://yuyue.library.sh.cn/upload/pl2t9zwby9m73iiiir86/%E5%B0%8F%E7%A8%8B%E5%BA%8F%E4%B8%8A%E4%BC%A0%E5%B1%95%E8%A7%88%E6%A0%BC%E5%BC%8F-02-20260617105235771.jpg", 33, "上海图书馆", "大英图书馆·奇喵史官方展览海报", "poster", "2026-12-17"],
  "event-cpark-lifestyle-2026": ["https://x0.ifengimg.com/res/2026/6D29AC863DF7A7768ACC5A6582B6D09155E73391_size302_w900_h513.jpg", 14, "文汇网（凤凰网大风号）", "悠享生活季官方活动海报", "poster", "2026-12-17"],
  "event-longhua-pet-cruise-2026": ["https://inews.gtimg.com/om_bt/Oq0H-SBr7SEs95-oKlWJLxgADOYwyOkmuMfKJVoEPTQFEAA/641", 15, "上海徐汇 · 徐汇区新闻办公室官方账号", "国庆萌宠航班 · 原文配图", "photo", "2026-12-17"],
  "event-changtan-langhua-market-2026": ["https://n.sinaimg.cn/spider20260929/130/w1080h1450/20260929/27d6-7cae4272a08fb50d9d7bc9c8c226266e.jpg", 16, "上海宝山（新浪转载）", "浪花市集原文活动海报", "poster", "2026-12-17"],
  "event-m515-camping-2026": ["https://n.sinaimg.cn/spider20260921/110/w1080h630/20260921/339e-7b74283e7e5c3bca8b376ab1b4d9156e.jpg", 17, "上海崇明（新浪转载，资料：崇明M515）", "M515秒针露营季原文海报", "poster", "2026-12-17"],
  "event-shanghai-turtle-expo-2026": ["https://images.shobserver.com/img/2026/09/18/l_CB20260918144701764093.jpg", 18, "上观新闻 · 新民晚报", "上海龟博会报道配图 · 往届现场回顾", "photo", "2026-12-17"],
  "event-miaosheng-museum-2026": ["https://inews.gtimg.com/news_bt/Oo5sBfPLvzwURLC8K81--JWCFWOrCB-l1Nytxex9xJ0s4AA/641", 19, "新闻晨报 · 腾讯新闻官方账号", "喵生博物馆展厅 · 原文实拍", "photo", "2026-12-17"],
  "event-shanghai-pet-fashion-week-2026": ["https://www.shyp.gov.cn/shypq/ggfw-bmgg/20261012/514899/2e6f22781201498bb4b9ccdee2181848.jpeg", 20, "上海市杨浦区人民政府 · 上海杨浦", "上海宠物时装周原文宣传配图", "photo", "2026-12-17"],
  "event-petfair-asia-2027": ["https://www.petfairasia.com/public/upload/20250828/250RQS6421V.png", 21, "亚洲宠物展主办方", "官网配图 · 2026第28届回顾，非2027届现场", "poster", "2026-12-17"],
  "event-kunxiu-lake-pet-carnival-2026": ["https://n.sinaimg.cn/spider20261017/267/w640h427/20261017/dc31-47ccd01f8c1db29f872a936ec19791cd.jpg", 22, "上观新闻（新浪转载）", "昆秀湖宠物生活嘉年华 · 原文实拍", "photo", "2026-12-17"],
  "event-century-park-pet-charity-2026": ["https://sghimages.shobserver.cn/img/sgh/20261004/G33yuxDW4L/fc128c3d452b4f6c9bce108591337f06.png", 23, "上观号 · 素材来源：上海世纪公园", "世纪宠物乐园场地 · 非活动当日照片", "photo", "2026-12-17"],
  "event-financial-street-shih-tzu-adoption-2026": ["https://nimg.ws.126.net/?url=http%3A%2F%2Fdingyue.ws.126.net%2F2026%2F1024%2F25ce7ff4j00tndi1b000td200es00esg00es00es.jpg&thumbnail=660x2147483647&quality=80&type=jpg", 24, "上海领养日shanghai · 官方平台", "当时待领养犬原文照片 · 当前领养状态另询", "photo", "2026-12-17"],
  "event-pufa-shiguangli-ragdoll-adoption-2026": ["https://nimg.ws.126.net/?url=http%3A%2F%2Fdingyue.ws.126.net%2F2026%2F1020%2Ff9c5e2c6j00tn7nzl003kd200n800yug00n800yu.jpg&thumbnail=660x2147483647&quality=80&type=jpg", 25, "上海领养日shanghai · 官方平台", "布偶繁殖猫专场领养原文海报", "poster", "2026-12-17"],
  "event-changfeng-mag-cat-adoption-2026": ["https://nimg.ws.126.net/?url=http%3A%2F%2Fdingyue.ws.126.net%2F2026%2F1031%2Fd8f04963j00tnqda20015d200fk00m2g00fk00m2.jpg&thumbnail=660x2147483647&quality=80&type=jpg", 26, "上海领养日shanghai · 官方平台", "当时待领养猫原文资料 · 当前领养状态另询", "poster", "2026-12-17"],
  "event-tops-shanghai-2028": ["https://fs.31huiyi.com/0cabf0b4-3cb4-41d6-bd7d-f68553c20c80.jpg?width=1920", 27, "TOPS它博会 · 上海它布斯展览有限公司", "官方联合预告 · 2027杭州／2028上海", "poster", "2026-12-17"],
  "event-shuxin-pet-fashion-week-2026": ["https://imgpai.thepaper.cn/pphimage/20261105/6b15c452-cc80-41a1-97f0-de5de9d2be38.jpg", 28, "上海崇明 · 澎湃号政务（资料：竖新镇）", "宠爱竖新秋冬潮宠时装周原文海报", "poster", "2026-12-17"],
  "event-dongping-minyuan-dog-agility-2026": ["https://imgpai.thepaper.cn/pphimage/20261116/cf660fd5-71bc-4fea-9094-253c314ce652.jpg", 29, "上海崇明 · 澎湃号政务（资料：韵东平）", "活力东平萌友季 · 民远杯犬敏捷挑战赛海报", "poster", "2026-12-17"],
  "event-dogbuddy-qingpu-newcity-2026": ["https://inews.gtimg.com/om_bt/OLYhfTvCeTZvMIY9u2WOOx6tVyja0VtJJyzu60bDAWOiIAA/1000", 30, "绿色青浦 · 腾讯新闻（青浦区人民政府新闻办公室官方账号，资料：区文旅局）", "狗巴迪勇士赛上海青浦新城站原文海报", "poster", "2026-12-17"],
  "event-tabo-rongrong-christmas-2026": ["https://chongyejia.com/assets/optimized-v5/D06-1.webp", 31, "宠业家 · 它博集项目页", "茸茸圣诞集官方活动海报", "poster", "2026-12-17"],
  "event-yuyuan-christmas-pet-market-2026": ["https://wimg.huodongxing.com/logo/202611/8888829565000/406172447912161_v2.jpg@!wmlogo", 32, "毛髦研究所 MAOMAO LAB · 活动行主办方页", "愚园路圣诞宠物生活市集活动海报", "poster", "2026-12-17"],
  "place-xinzhuang-weijing": ["https://www.scpgroup.com/uploads/2022-03-30/6243f7f128b28.jpg",0,"印力集团","莘庄维璟印象城外观 · 原文实拍","photo"],
  "place-zhongsheng": ["https://sghimages.shobserver.com/img/catch/2026/05/02/53f3e33f-d656-4972-9178-f22b5d941044.jpg",1,"今日闵行（上观新闻）","仲盛世界商城南下沉广场 · 原文实拍","photo"],
  "place-xincheng-central": ["https://whlyj.sh.gov.cn/cmsres/9b/9bb2c3d9e517444389b3fbaab7f891b8/bd9a3cd4ca76075c32173c20d536dbb6.jpg",2,"上海市文化和旅游局 · 失落地方","莘城中央公园银杏 · 原文秋景，非当前叶色","photo"],
  "place-fuyuehui-pet-park": ["https://n.sinaimg.cn/sinakd20260926s/178/w1080h698/20260926/8a35-49a8469fada13a754db4c8eb83157965.png",3,"上海普陀（新浪转载）","复悦荟宠物公园障碍设施 · 原文实拍","photo"],
  "place-changfeng-ocean-world": ["https://www.meet-in-shanghai.net/static//upload/mainpic/20211222145725_192209961.jpg",4,"上海旅游会展推广中心","长风海洋世界入口 · 原文实拍","photo"],
  "place-gubei-citizen-park": ["https://inews.gtimg.com/om_bt/OT59NK1uV1qXfZjN8qejzE_U2abIAthZyh2W3C3EDzh4EAA/641",5,"新闻晨报（极目新闻·腾讯转载）","古北市民公园草坪 · 原文实拍","photo"],
  "place-haisu-park-pet-zones": ["https://inews.gtimg.com/om_bt/Ow4lRuNBYZYlS-ZDPrfJgCU57daKBiFBe18Aur5L72sx4AA/641",5,"新闻晨报（极目新闻·腾讯转载）","海粟公园宠物饮水与清洁设施 · 原文实拍","photo"],
  "place-yuehu-sculpture": ["https://q9.itc.cn/q_70/images03/20260625/89d356b37546462d81ba40d02975d67c.jpeg",6,"月湖雕塑公园（搜狐转载）","月湖雕塑公园湖畔 · 原文实拍","photo"],
  "notice-pfa-boutique-2027": ["https://www.petfairasia.com/public/upload/20260826/260R61143132H.jpg",7,"亚洲宠物展主办方","亚宠甄选特展官方预告海报","poster"],
  "event-petfair-asia-2026": ["https://www.petfairasia.com/public/upload/20260826/260R6113002362.jpg",7,"亚洲宠物展主办方","第28届亚洲宠物展官方收官报道配图","photo"],
  "event-weijing-spartan-2026": ["https://imgpai.thepaper.cn/pphimage/20260413/6f868747-a569-420e-80db-e7a047a4992c.jpg",8,"今日闵行 · 素材：辛向荣","莘庄维璟狗狗斯巴达勇士赛原文海报","poster"],
  "event-dingfeng-pets-2026": ["https://n.sinaimg.cn/spider20260929/199/w1080h719/20260929/9a9e-3d758a00f98c22c0a36749e3b68aa9a0.jpg",9,"上海奉贤 / 奉发集团（新浪转载）","鼎丰酱园宠物活动原文配图","photo"],
  "event-baijia-pet-market-2026": ["https://www.jinshan.gov.cn/shfw-bmxx/20260917/878841/29b7e170f982400aaf8df969ba21911a.jpg",10,"上海市金山区人民政府","百家村萌宠市集原文招募海报","poster"],
  "event-shenlong-pet-adventure-2026": ["https://k.sinaimg.cn/n/spider20260924/72/w558h314/20260924/4134-1c3c3b6a351046a49434141289924adb.png/w700d1q75cms.jpg?by=cms_fixed_width",11,"资讯中国（新浪转载宣传稿）","申隆·宠物冒险岛水上活动原文配图","photo"],
  "event-monaco-dog-show-2026": ["https://images.shobserver.com/img/2026/09/28/l_CB20260928215124504031.jpeg",12,"岑佳宁 / 上观新闻·新民晚报","旗忠网球中心ACE萌友天地原文实拍","photo"],
  "place-libopark": ["https://n.sinaimg.cn/spider20260607/264/w640h424/20260607/3560-8f0f0d658d8f41c756f600c3eebf5f36.jpg",13,"上观新闻（新浪财经转载）","力波公园 · 原文实拍","photo"],
  "place-yuanjiang-tod": ["https://n.sinaimg.cn/spider20260607/266/w640h426/20260607/070c-1897f7871c6daf0849af6ce4ffd26621.jpg",13,"上观新闻（新浪财经转载）","元江路 TOD 公园 · 原文实拍","photo"],
  "place-lanxiang-lake": ["https://n.sinaimg.cn/spider20260607/245/w640h405/20260607/1293-131c6629fb3af1d2005a5c1229819138.jpg",13,"上观新闻（新浪财经转载）","兰香湖 · 原文实拍","photo"],
  "place-starbucks-zizhu": ["https://n.sinaimg.cn/spider20260607/586/w576h810/20260607/4ec2-997e00cdb4e0aa29c408884cbfa58591.jpg",13,"上观新闻（新浪财经转载）","星巴克（上海紫竹半岛店） · 原文实拍","photo"],
};

// Overlay existing saved records as well as the bundled catalogue without changing
// their text or state. A changed source must be reviewed before using these photos.
module.exports = record => {
  const image = images[record.id];
  if (!image || !(record.sources || []).some(source => source.url === sources[image[1]])) return record;
  return { ...record, photo: { url: image[0], sourceUrl: sources[image[1]], credit: image[2], caption: image[3], kind: image[4], ...(image[5] ? { checkedAt: image[5], publishedAt: (record.sources.find(source => source.url === sources[image[1]]) || {}).publishedAt || '' } : {}), license: '原文配图 · 未标注开放许可' } };
};
