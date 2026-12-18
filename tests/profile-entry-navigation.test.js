'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const shared = require('../miniprogram/pages/_shared');

function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

function fixture(t, { personalMode = false } = {}) {
  const boot = { mode: 'demo', user: { id: 'profile-entry-test', nickname: '测试邻居', publicProfile: false, showPet: false, pets: [] }, settings: { areas: [] } };
  const effects = { calls: [], frames: [], scrolls: [] };
  const handlers = { bootstrap: () => structuredClone(boot) };
  const platform = {
    stopPullDownRefresh() {}, hideShareMenu() {},
    nextTick(callback) { effects.frames.push(callback); },
    pageScrollTo(options) {
      effects.scrolls.push({ selector: options.selector, duration: options.duration });
      if (options.success) options.success({ errMsg: 'pageScrollTo:ok' });
    }
  };
  const previous = { wx: global.wx, Page: global.Page, call: shared.api.call };
  global.wx = platform;
  shared.api.call = async action => {
    effects.calls.push(action);
    assert.equal(typeof handlers[action], 'function', 'unexpected data action: ' + action);
    return handlers[action]();
  };
  let definition;
  global.Page = value => { definition = value; };
  vm.runInNewContext(fs.readFileSync(require.resolve('../miniprogram/pages/profile/index'), 'utf8'), {
    wx: platform,
    require(request) {
      if (request === '../_shared') return { ...shared, personalMode, openVerification: from => { effects.verificationFrom = from; } };
      if (request.startsWith('../../data/')) return require('../miniprogram/data/' + request.slice('../../data/'.length));
      if (request === './friend-fields') return require('../miniprogram/pages/profile/friend-fields');
      throw new Error('Unexpected module: ' + request);
    }
  });
  const page = {
    ...definition,
    data: structuredClone(definition.data),
    setData(values, callback) { Object.assign(this.data, values); if (callback) effects.frames.push(callback); },
    photoClient() { return { pending: async () => [] }; }
  };
  const render = () => { const callbacks = effects.frames.splice(0); callbacks.forEach(callback => callback()); };
  t.after(() => {
    if (!page._closed) page.onUnload();
    global.wx = previous.wx; global.Page = previous.Page; shared.api.call = previous.call;
  });
  return { page, boot, effects, handlers, platform, render };
}

for (const section of ['personal', 'pets', 'privacy']) {
  test('profile ' + section + ' entry waits for data and the rendered page without saving anything', async t => {
    const { page, boot, effects, handlers, render } = fixture(t);
    const pending = deferred(); handlers.bootstrap = () => pending.promise;
    const loading = page.onLoad({ section });
    page.onReady(); render();
    assert.deepEqual(effects.scrolls, []);
    pending.resolve(boot); await loading;
    assert.deepEqual(effects.scrolls, [], 'data readiness alone does not imply rendered anchors');
    render();
    assert.deepEqual(effects.scrolls, [{ selector: '#profile-' + section, duration: 0 }]);
    assert.deepEqual(effects.calls, ['bootstrap']);
    assert.equal(page.data.nickname, boot.user.nickname);
    assert.equal(page.data.publicProfile, false);
    assert.equal(page.data.showPet, false);
    await page.refresh(); render();
    assert.equal(effects.scrolls.length, 1, 'later refreshes preserve the user scroll position');
  });
}

test('profile data arriving before onReady still waits for the view', async t => {
  const { page, effects, render } = fixture(t);
  await page.onLoad({ section: 'personal' }); render();
  assert.deepEqual(effects.scrolls, []);
  page.onReady(); render();
  assert.deepEqual(effects.scrolls, [{ selector: '#profile-personal', duration: 0 }]);
});

test('failed profile loads retain the requested section for an explicit retry', async t => {
  const { page, boot, effects, handlers, render } = fixture(t);
  handlers.bootstrap = () => { throw new Error('测试断网'); };
  page.onReady(); await page.onLoad({ section: 'privacy' }); render();
  assert.equal(page.data.error, '测试断网');
  assert.deepEqual(effects.scrolls, []);
  handlers.bootstrap = () => boot;
  await page.refresh(); render();
  assert.deepEqual(effects.scrolls, [{ selector: '#profile-privacy', duration: 0 }]);
});

test('unload and a new refresh invalidate previously scheduled section scrolling', async t => {
  const { page, effects, render } = fixture(t);
  page.onReady(); await page.onLoad({ section: 'personal' });
  const refresh = page.refresh(); render();
  assert.deepEqual(effects.scrolls, [], 'an old render callback cannot target a new loading screen');
  await refresh;
  page.onUnload(); render();
  assert.deepEqual(effects.scrolls, [], 'unloaded pages cannot scroll the next page');
});

test('default and unknown sections keep the original page-top entry', async t => {
  const { page, effects, render } = fixture(t);
  page.onReady();
  for (const section of [undefined, '', 'unknown', 'constructor', '#profile-privacy']) {
    await page.onLoad({ section }); render();
  }
  assert.deepEqual(effects.scrolls, []);
});

test('the retained personal version does not try to scroll to absent community privacy controls', async t => {
  const { page, effects, render } = fixture(t, { personalMode: true });
  page.onReady(); await page.onLoad({ section: 'privacy' }); render();
  assert.deepEqual(effects.scrolls, []);
});


test('verification return updates only the truthful phone status and preserves unsaved profile fields',async t=>{
 const {page,boot,effects,handlers}=fixture(t);await page.onLoad({});
 assert.equal(page.data.verificationLabel,'未核验');
 page.input({currentTarget:{dataset:{field:'privateArea'}},detail:{value:'未保存片区'}});
 page.input({currentTarget:{dataset:{field:'nickname'}},detail:{value:'未保存昵称'}});
 page.verifyIdentity();assert.equal(effects.verificationFrom,'me');
 boot.user.verification={status:'demo_verified'};await page.onShow();
 assert.equal(page.data.verificationLabel,'模拟核验');assert.equal(page.data.privateArea,'未保存片区');assert.equal(page.data.nickname,'未保存昵称');
 boot.mode='cloud';boot.user.verification={status:'phone_verified'};await page.refreshVerification();assert.equal(page.data.verificationLabel,'手机号已核验');
 handlers.bootstrap=()=>{throw Error('暂时离线');};await page.refreshVerification();assert.equal(page.data.verificationLabel,'待重新读取');assert.equal(page.data.privateArea,'未保存片区');
});
