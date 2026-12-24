'use strict';
const pets = require('./pets');
const SOCIAL = [['unknown','暂不填写'],['outgoing','主动亲近'],['slow','需要慢慢熟悉'],['space','喜欢保持距离'],['untested','尚未尝试社交']];
const GROUPS = [
 {key:'friendTypes',label:'朋友种类',choices:pets.TYPES.map(x=>[x.id,x.name])},
 {key:'friendSexes',label:'朋友性别',choices:[['male','公'],['female','母']]},
 {key:'friendSizes',label:'朋友体型',choices:[['small','小体型'],['medium','中体型'],['large','大体型']]},
 {key:'friendEnergies',label:'朋友活跃程度',choices:[['low','悠闲型'],['medium','适中'],['high','活力满满']]},
 {key:'availableTimes',label:'常用时间',choices:[['weekday-morning','平日上午'],['weekday-afternoon','平日下午'],['weekday-evening','平日晚上'],['weekend-morning','周末上午'],['weekend-afternoon','周末下午'],['weekend-evening','周末晚上']]}
];
// Advanced preferences remain stored for future membership support, but are inactive today.
const BASIC_GROUPS = GROUPS.filter(group=>!['friendSizes','friendEnergies'].includes(group.key));
const FILTER_KEYS = ['district','type','age','meeting'];
function basicFilters(value = {}) {
 return Object.fromEntries(FILTER_KEYS.filter(key=>value[key]).map(key=>[key,value[key]]));
}
function defaults(value = {}) {
 const result = {socialStyle:value.socialStyle || 'unknown'};
 for (const group of GROUPS) result[group.key] = (value[group.key] || []).slice();
 return result;
}
function validate(input, old, fail) {
 const result = defaults(old);
 if (input.socialStyle !== undefined) result.socialStyle = input.socialStyle;
 if (!SOCIAL.some(x=>x[0]===result.socialStyle)) fail('INVALID_INPUT','请选择有效的社交表现');
 for (const group of GROUPS) {
  const value = input[group.key] === undefined ? result[group.key] : input[group.key];
  if (!Array.isArray(value) || value.length > group.choices.length || new Set(value).size !== value.length || value.some(x=>!group.choices.some(c=>c[0]===x))) fail('INVALID_INPUT','请重新选择'+group.label);
  result[group.key] = value.slice();
 }
 return result;
}
function accepts(a, b) {
 return [['friendTypes','type'],['friendSexes','sex']].every(([key,field])=>!a[key]?.length || a[key].includes(b[field]));
}
const mutual = (a,b) => accepts(a,b) && accepts(b,a);
const areaText = value => String(value || '').trim().replace(/\s/g,'');
function areaRank(a,b) {
 const city = value => areaText(value).replace(/市$/,'');
 const district = value => areaText(value).replace(/区$/,'');
 if (!city(a.city) || city(a.city)!==city(b.city)) return 0;
 return district(a.district) && district(a.district)===district(b.district) ? 2 : 1;
}
function rank(a,b) {
 return [areaRank(a,b),Number(!!a.meeting && a.meeting===b.meeting)];
}
function reason(a,b) {
 const clues=[],area=areaRank(a,b);
 if(area===2)clues.push('公开活动片区相同');else if(area===1)clues.push('同城小伙伴');
 if(a.meeting===b.meeting && a.meeting)clues.push(a.meeting==='outdoor'?'都想一起出门':'都想先在线认识');
 return clues.join(' · ');
}
function recommend(from, items) {
 return items.filter(card=>mutual(from,card)).map(card=>({card,rank:rank(from,card)})).sort((a,b)=>{
  for(let i=0;i<a.rank.length;i++)if(a.rank[i]!==b.rank[i])return b.rank[i]-a.rank[i];
  return (a.card.ownerId+'\0'+a.card.petId).localeCompare(b.card.ownerId+'\0'+b.card.petId);
 }).map(({card})=>({...card,recommendationReason:reason(from,card)}));
}
module.exports={SOCIAL,GROUPS,BASIC_GROUPS,FILTER_KEYS,basicFilters,defaults,validate,mutual,recommend};
