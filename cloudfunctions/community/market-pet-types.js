'use strict';
const options=[{id:'cat',label:'猫咪'},{id:'dog',label:'狗狗'},{id:'rabbit',label:'兔子'},{id:'hamster',label:'仓鼠'},{id:'guinea_pig',label:'豚鼠'},{id:'bird',label:'鸟类'},{id:'fish',label:'鱼类'},{id:'turtle',label:'龟类'},{id:'other',label:'其他宠物'}];
const ids=options.map(option=>option.id);
const labels=Object.fromEntries(options.map(option=>[option.id,option.label]));
module.exports={options,ids,labels};
