// Reuse the directory controller with its own state and request counters.
// Post searches, loading and pagination must not leak into the calendar.
const controller = require('../../nearby/controller');
const s = require('../_shared');

function show(host) {
  if (host._calendar) {
    host._calendar._hidden = false;
    return host._calendar.refresh({ retain: true });
  }
  const calendar = host._calendar = Object.assign({}, controller, {
    _closed: false, _hidden: false,
    data: Object.assign(JSON.parse(JSON.stringify(controller.data)), { tab: 'activities', personalMode: s.personalMode }),
    setData(values) {
      Object.assign(this.data, values);
      if (!host._closed) s.safe(host, { calendar: Object.assign({}, this.data) });
    }
  });
  return calendar.onLoad();
}
function hide(host) { if (host._calendar) host._calendar.onHide(); }
function close(host) {
  if (!host._calendar) return;
  hide(host);
  host._calendar._closed = true;
  host._calendar.onUnload();
}
const handlers = {};
// The calendar surface uses the controller's existing event handlers. Names
// are prefixed so feed/search handlers on the host keep their own meaning.
Object.keys(controller).filter(key => typeof controller[key] === 'function' && !key.startsWith('on')).forEach(key => {
  handlers['calendar' + key[0].toUpperCase() + key.slice(1)] = function (event) {
    if (this._closed || this.data.feed !== 'activities' || !this._calendar || this._calendar._hidden) return;
    return this._calendar[key](event);
  };
});
module.exports = { show, hide, close, handlers };
