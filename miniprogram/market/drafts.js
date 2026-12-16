'use strict';
const KEY='youchong.privateDrafts.v1';
function loadMap(){const value=wx.getStorageSync(KEY)||{};if(typeof value!=='object'||Array.isArray(value))throw new Error('本机草稿记录无法读取，原资料已保留');return value;}
function read(key){if(typeof wx.getStorageSync!=='function')return {value:null};try{return {value:loadMap()[key]||null};}catch(error){return {error:error.message};}}
function save(key,value){if(typeof wx.setStorageSync!=='function')return '';try{const map=loadMap();if(value===null)delete map[key];else map[key]=value;wx.setStorageSync(KEY,map);return '';}catch(error){return error.message||'草稿未能保存，请保留当前页面';}}
module.exports={read,save};
