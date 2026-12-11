'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const apiExports = require('../miniprogram/services/api');
const { STORAGE_KEY } = require('../miniprogram/services/personal');
const LEGACY = 'youban.demo.v1';
const DRAFTS = 'youchong.privateDrafts.v1';
const event = (id, draft = false) => ({ currentTarget: { dataset: { id, draft } } });
const videoEvent = page => ({ currentTarget: { dataset: {
  id: page.data.selected.id, src: page.data.selected.video.url, attempt: page.data.videoAttempt
} } });

async function fixture(t) {
  const data = new Map(), pages = [], effects = { pauses: [], hidden: [], writesAfterUnload: 0, cloud: [] };
  const state = { readError: null, defer: false, pending: [] };
  const prior = { wx: global.wx, Page: global.Page, getPrivateLibrary: apiExports.getPrivateLibrary };
  const platform = {
    getStorageSync(key) { return structuredClone(data.get(key) || ''); },
    setStorageSync(key, value) { data.set(key, structuredClone(value)); },
    removeStorageSync() { assert.fail('reading private media cannot delete storage'); },
    removeSavedFile() { assert.fail('reading private media cannot remove saved files'); },
    createVideoContext(id, page) { return { pause() { effects.pauses.push({ id, selected: page.data.selected && page.data.selected.id }); } }; },
    hideShareMenu(options) { effects.hidden.push(options); }, stopPullDownRefresh() {},
    cloud: { callFunction() { effects.cloud.push('call'); assert.fail('local private media cannot be sent to the cloud'); },
      getTempFileURL() { assert.fail('private library cannot resolve protected cloud media'); },
      downloadFile() { assert.fail('private library cannot download protected cloud media'); } }
  };
  const community = apiExports.createApi(platform, { productMode: 'community', mode: 'demo' });
  const personal = apiExports.createApi(platform, { productMode: 'personal', mode: 'demo' });
  await community.call('bootstrap'); await personal.call('bootstrap');
  const result = await personal.call('createPost', { title: '本人历史视频', text: '私人正文', visibility: 'private' });
  const stored = data.get(STORAGE_KEY), record = stored.accounts[0].posts[0];
  record.video = { url: 'wxfile://private-video.mp4', poster: 'wxfile://private-poster.jpg', durationSeconds: 9, width: 640, height: 480 };
  record.contentType = 'video';
  stored.accounts[0].posts.push({ ...structuredClone(record), id: 'foreign-video', authorId: 'someone-else', video: { url: 'wxfile://foreign.mp4' } });
  stored.accounts[0].posts.push({ ...structuredClone(record), id: 'missing-video', video: { url: 'cloud://protected-video.mp4' } });
  data.set(STORAGE_KEY, stored);
  data.set(DRAFTS, { 'personal:personal:demo-self': { version: 1, title: '私人视频草稿', text: '未发布', visibility: 'private',
    video: { url: 'wxfile://private-draft.mp4', poster: 'cloud://protected-poster.jpg', durationSeconds: 5 }, images: [],
    pendingUploads: [{ ticketId: 'pending-video', mediaType: 'video' }], failedUploads: [] } });
  apiExports.getPrivateLibrary = async () => {
    if (state.readError) throw state.readError;
    const value = await community.getPrivateLibrary();
    if (state.defer) return new Promise(resolve => state.pending.push(() => resolve(value)));
    return value;
  };
  global.wx = platform;
  const mount = async () => {
    let definition; global.Page = value => { definition = value; };
    const file = require.resolve('../miniprogram/social/pages/private-library/index'); delete require.cache[file]; require(file);
    const page = { ...definition, data: structuredClone(definition.data), setData(values) {
      if (this._closed) effects.writesAfterUnload += 1; Object.assign(this.data, values);
    } };
    pages.push(page); await page.onLoad(); return page;
  };
  t.after(() => {
    for (const page of pages) if (!page._closed) page.onUnload();
    global.wx = prior.wx; global.Page = prior.Page; apiExports.getPrivateLibrary = prior.getPrivateLibrary;
  });
  const switchOwner = () => { const legacy = data.get(LEGACY); legacy.currentUserId = 'other'; data.set(LEGACY, legacy); };
  return { data, effects, state, mount, switchOwner, id: result.post.id };
}

test('private library displays only owner video data and keeps posts and drafts private without changing storage', async t => {
  const f = await fixture(t), before = structuredClone({ private: f.data.get(STORAGE_KEY), drafts: f.data.get(DRAFTS), communityPosts: f.data.get(LEGACY).posts }), page = await f.mount();
  assert.ok(!page.data.posts.some(post => post.id === 'foreign-video'));
  await page.showEntry(event(f.id));
  assert.equal(page.data.selected.video.url, 'wxfile://private-video.mp4');
  assert.equal(page.data.selected.video.poster, 'wxfile://private-poster.jpg');
  assert.equal(page.data.selected.video.durationSeconds, 9);
  assert.equal(page.data.selected.hasRetiredAttachment, undefined);
  await page.showEntry(event('personal-draft', true));
  assert.equal(page.data.selected.video.url, 'wxfile://private-draft.mp4');
  assert.equal(page.data.selected.video.poster, '');
  assert.equal(page.data.selected.pendingCount, 1);
  await page.showEntry(event('missing-video'));
  assert.equal(page.data.selected.video, null);
  assert.equal(page.data.selected.videoUnavailable, true);
  assert.equal(page.onShareAppMessage, undefined); assert.equal(page.onShareTimeline, undefined);
  assert.ok(f.effects.hidden.length > 0); assert.deepEqual(f.effects.cloud, []);
  assert.deepEqual({ private: f.data.get(STORAGE_KEY), drafts: f.data.get(DRAFTS), communityPosts: f.data.get(LEGACY).posts }, before,
    'viewing restored videos cannot migrate, publish or edit the archive or community posts');
});

test('returning to the list, switching sections and leaving private media pause native playback', async t => {
  const f = await fixture(t), page = await f.mount();
  await page.showEntry(event(f.id)); page.closeEntry();
  assert.equal(page.data.selected, null); assert.equal(f.effects.pauses.at(-1).selected, f.id);
  await page.showEntry(event(f.id)); page.selectSection({ currentTarget: { dataset: { section: 'drafts' } } });
  assert.equal(page.data.selected, null); assert.equal(page.data.section, 'drafts');
  assert.equal(f.effects.pauses.at(-1).id, 'private-library-video');
  await page.showEntry(event(f.id)); page.onHide();
  assert.equal(page.data.selected, null); assert.deepEqual(page.data.posts, []); assert.deepEqual(page.data.drafts, []);
  assert.equal(page._library, null); assert.equal(page._ownerId, '');
  await page.onShow(); await page.showEntry(event(f.id)); page.onUnload();
  assert.equal(page.data.selected, null); assert.deepEqual(page.data.posts, []); assert.deepEqual(page.data.drafts, []);
  assert.equal(page._library, null); assert.equal(page._ownerId, '');
  assert.equal(f.effects.writesAfterUnload, 0, 'unloaded pages clear memory without sending setData to a destroyed view');
});

test('native play rechecks the local owner and account changes or read failures stop and clear the video', async t => {
  const f = await fixture(t), page = await f.mount(); await page.showEntry(event(f.id));
  await page.verifyVideoOwner(videoEvent(page));
  assert.equal(page.data.selected.video.url, 'wxfile://private-video.mp4');
  f.switchOwner(); await page.verifyVideoOwner(videoEvent(page));
  assert.equal(page.data.selected, null); assert.deepEqual(page.data.posts, []); assert.equal(page._library, null);
  assert.match(page.data.error, /账号已切换/); assert.equal(f.effects.pauses.at(-1).selected, f.id);
  const legacy = f.data.get(LEGACY); legacy.currentUserId = 'demo-self'; f.data.set(LEGACY, legacy);
  await page.refresh(); await page.showEntry(event(f.id));
  f.state.readError = new Error('存储暂时不可读');
  await page.verifyVideoOwner(videoEvent(page));
  assert.equal(page.data.selected, null); assert.deepEqual(page.data.posts, []); assert.equal(page._library, null);
  assert.match(page.data.error, /存储暂时不可读/);
});

test('stale media events and late reads cannot reopen private video after a retry, close or unload', async t => {
  const f = await fixture(t), page = await f.mount(); await page.showEntry(event(f.id));
  const old = videoEvent(page); page.videoFailed(old); assert.ok(page.data.videoError);
  await page.retryVideo(); assert.equal(page.data.videoError, ''); assert.ok(page.data.videoAttempt > old.currentTarget.dataset.attempt);
  page.videoFailed(old); assert.equal(page.data.videoError, '', 'old native events cannot fail a new attempt');
  const current = videoEvent(page); page.closeEntry(); page.videoFailed(current);
  assert.equal(page.data.selected, null); assert.equal(page.data.videoError, '');
  f.state.defer = true;
  const opening = page.showEntry(event(f.id));
  while (!f.state.pending.length) await new Promise(resolve => setImmediate(resolve));
  page.onUnload(); f.state.pending.shift()(); await opening;
  assert.equal(page.data.selected, null); assert.deepEqual(page.data.posts, []); assert.equal(page._library, null);
  assert.equal(f.effects.writesAfterUnload, 0);
});

test('private library binds native video controls and error recovery without a share entry', () => {
  const markup = fs.readFileSync(require.resolve('../miniprogram/social/pages/private-library/index.wxml'), 'utf8');
  assert.match(markup, /<video\b[^>]*id="private-library-video"[^>]*src="\{\{selected\.video\.url\}\}"/);
  assert.match(markup, /bindplay="verifyVideoOwner"/); assert.match(markup, /binderror="videoFailed"/);
  assert.match(markup, /autoplay="\{\{false\}\}"/); assert.match(markup, /bindtap="retryVideo"/);
  assert.doesNotMatch(markup, /open-type="share"|已停用的旧附件/);
});
