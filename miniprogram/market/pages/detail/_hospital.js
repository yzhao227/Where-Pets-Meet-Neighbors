const s=require('../../../pages/_shared');
const links=require('../../../services/public-links');
const location=require('../../../services/nearby-location');
const hospital=require('../../hospital-map');
const copy=data=>new Promise((resolve,reject)=>wx.setClipboardData({data,success:resolve,fail:()=>reject(new Error('复制失败，请重试'))}));
const methods={
 openHospitalMap(e){return s.action(this,async()=>{
  const item=this.data.item;if(item.kind!=='hospital')return;
  const dest=hospital.destinations(item),route=e.currentTarget.dataset.id==='route',url=route&&dest.route?dest.route:dest.search;
  if(route&&!dest.route&&!await s.confirm('先在高德找到这家店','这条推荐尚未标记地图位置。请按名称和详细地址核对门店，再在高德点击“路线”。','去查找'))return;
  if(links.canOpen(url)){try{await links.open(url,item.title);return;}catch(error){if(error.code==='LINK_CANCELLED')return;}}
  if(await s.confirm('在高德查看','当前环境无法直接打开高德页面。可复制链接到手机浏览器打开，核对门店后查看路线、照片和营业信息。','复制链接')){await copy(url);s.toast('链接已复制，请在浏览器打开');}
 });},
 hospitalSystemMap(){return s.action(this,async()=>{const item=this.data.item,dest=hospital.destinations(item);if(item.kind==='hospital')await location.navigateTo(dest.point,{name:item.title,address:dest.fullAddress});});},
 copyHospitalAddress(){return s.action(this,async()=>{const item=this.data.item;if(item.kind!=='hospital')return;await copy(item.title+'\n'+hospital.destinations(item).fullAddress);s.toast('店名和地址已复制');});}
};
module.exports={methods,present:hospital.present};
