// Pet friendship has independent state, request generations and gestures.
const controller = require('../../friendship/controller');
const s = require('../_shared');
function show(host) {
  if (!host._friendship) host._friendship = {
    ...controller, _closed: false, _hidden: false,
    data: JSON.parse(JSON.stringify(controller.data)),
    setData(values) {
      Object.assign(this.data, values);
      if (!host._closed) s.safe(host, { friendship: { ...this.data } });
    }
  };
  return host._friendship.onShow();
}
function hide(host) { if (host._friendship) host._friendship.onHide(); }
function close(host) { if (host._friendship) { hide(host); host._friendship._closed = true; host._friendship.onUnload(); } }
const handlers = {};
for (const key of Object.keys(controller)) if (typeof controller[key] === 'function' && !key.startsWith('on')) {
  handlers['friendship' + key[0].toUpperCase() + key.slice(1)] = function(event) {
    if (this._closed || this.data.feed !== 'friends' || !this._friendship || this._friendship._hidden) return;
    return this._friendship[key](event);
  };
}
module.exports = { show, hide, close, handlers };
