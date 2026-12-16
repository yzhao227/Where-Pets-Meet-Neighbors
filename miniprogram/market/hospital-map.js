'use strict';
const geo=require('../utils/geo');
const links=require('../services/public-links');
function destinations(row){
 const title=String(row.title||'').trim(),address=String(row.address||'').trim(),city=String(row.city||'').trim();
 const fullAddress=city&&!address.includes(city)?[city,row.district,address].filter(Boolean).join(''):address;
 const point=geo.normalizePoint(row.point);
 const query=encodeURIComponent([title,fullAddress].filter(Boolean).join(' '));
 const common='&src='+encodeURIComponent('有宠有邻-爱心岛')+'&callnative=0';
 const search='https://uri.amap.com/search?keyword='+query+(city?'&city='+encodeURIComponent(city):'')+(point?'&center='+point.longitude+','+point.latitude:'')+'&view=list'+common;
 const route=point?'https://uri.amap.com/navigation?to='+encodeURIComponent([point.longitude,point.latitude,title.replace(/,/g,'，')].join(','))+'&mode=car&policy=0'+common:'';
 return {search,route,point,fullAddress};
}
function present(row){if(row.kind!=='hospital')return {};const dest=destinations(row);return {hospitalAddress:dest.fullAddress,hospitalHasPoint:!!dest.point,hospitalCanOpen:links.canOpen(dest.search)};}
module.exports={destinations,present};
