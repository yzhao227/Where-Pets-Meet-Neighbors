'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { once } = require('node:events');
const { createHash } = require('node:crypto');
const { createDemoService } = require('../miniprogram/services/demo');
const { createPersonalService } = require('../miniprogram/services/personal');
const { CURATED_POSTS } = require('../miniprogram/data/curated');
const { videoPath } = require('../miniprogram/pages/post/_media');
const archived = require('../content/batch-001/retired-video-20261022.json').items;
const product = require('../miniprogram/product');
const { handleRequest } = require('../scripts/preview-server');
const { createBundle, verifyBundle } = require('../scripts/lib/deployment');
const ROOT = path.resolve(__dirname, '..');
const STORE = 'youban.demo.v1';
const DRAFTS = 'youchong.privateDrafts.v1';
const now = () => Date.parse('2026-12-08T12:00:00+08:00');
const ids = rows => rows.map(row => row.id).sort();
const hash = value => createHash('sha256').update(value).digest('hex');

function fixture() {
  const data = new Map();
  const platform = {
    getStorageSync: key => structuredClone(data.get(key) || ''),
    setStorageSync: (key, value) => data.set(key, structuredClone(value)),
    removeStorageSync: key => data.delete(key)
  };
  return { data, platform };
}
async function demo(f) {
  const service = createDemoService(f.platform, { now });
  await service.call('bootstrap'); await service.call('bootstrap');
  return service;
}
async function everyPage(service, action = 'listPosts', payload = {}, field = 'items') {
  const rows = [], cursors = new Set(); let cursor;
  do {
    const result = await service.call(action, { ...payload, ...(cursor ? { cursor } : {}) });
    rows.push(...result[field]); cursor = result.nextCursor;
    if (cursor) { assert.equal(cursors.has(cursor), false); cursors.add(cursor); }
    assert.ok(cursors.size <= 100);
  } while (cursor);
  assert.equal(new Set(ids(rows)).size, rows.length);
  return rows;
}

test('restored reviewed videos are readable across catalogue pages, circles, authors, following and bookmarks', async () => {
  const f = fixture(), service = await demo(f), state = f.data.get(STORE);
  const editors = state.users.filter(user => user.isEditorial);
  state.follows.push(...editors.map(user => ({ userId: 'demo-self', targetUserId: user.id, createdAt: now() })));
  state.bookmarks.push(...state.posts.map(post => ({ userId: 'demo-self', postId: post.id, createdAt: now() })));
  state.circles.forEach(circle => { if (!circle.memberIds.includes('demo-self')) circle.memberIds.push('demo-self'); });
  f.data.set(STORE, state);
  for (const payload of [{}, { feed: 'following' }, { feed: 'circles' }, { bookmarked: true }]) {
    const rows = await everyPage(service, 'listPosts', payload);
    assert.deepEqual(ids(rows), ids(CURATED_POSTS));
    assert.equal(rows.filter(post => post.video).length, 13);
  }
  for (const editor of editors) assert.deepEqual(ids(await everyPage(service, 'getUserProfile', { userId: editor.id }, 'posts')), ids(state.posts.filter(post => post.authorId === editor.id)));
  for (const circle of state.circles) assert.deepEqual(ids(await everyPage(service, 'getCircle', { id: circle.id }, 'posts')), ids(state.posts.filter(post => post.circleId === circle.id)));
  const personal = createPersonalService(f.platform, { now });
  for (const post of archived) {
    for (const reader of [service, personal]) {
      const detail = await reader.call('getPost', { id: post.id });
      assert.equal(detail.post.video.url, post.video.url);
      assert.ok((await reader.call('listPosts', { query: post.title })).items.some(item => item.id === post.id));
    }
  }
});

test('restoring historical user videos preserves private visibility, owner isolation, drafts and source data', async () => {
  const f = fixture(), service = await demo(f), state = f.data.get(STORE);
  const post = { id: 'historic-private-video', authorId: 'demo-self', circleId: 'circle-neighbors', title: '私人视频', text: '仅自己可见',
    images: [], topics: [], animalTypes: [], kind: 'daily', coverIndex: 0, visibility: 'private', eventId: '', createdAt: now(),
    video: { url: 'wxfile://private-history.mp4', durationSeconds: 8 } };
  state.posts.push(post);
  f.data.set(STORE, state);
  const drafts = { 'demo:demo-self': { version: 1, text: '社区草稿', video: post.video }, 'personal:personal:demo-self': { version: 1, text: '私人草稿', video: post.video } };
  f.data.set(DRAFTS, drafts);
  assert.equal((await service.call('getPost', { id: post.id })).post.video.url, post.video.url);
  assert.ok((await service.call('listPosts', { mine: true })).items.some(item => item.id === post.id));
  const personal = createPersonalService(f.platform, { now });
  assert.equal((await personal.readLibrary('demo-self')).posts.length, 0, 'community video is not silently copied into a new personal overlay');
  const other = structuredClone(f.data.get(STORE));
  other.users.push({ ...other.users.find(user => user.id === 'demo-self'), id: 'other-viewer', nickname: '另一个本机账号' });
  other.currentUserId = 'other-viewer'; f.data.set(STORE, other);
  assert.ok(!(await everyPage(service)).some(item => item.id === post.id));
  await assert.rejects(service.call('getPost', { id: post.id }), { code: 'NOT_FOUND' });
  assert.deepEqual(f.data.get(STORE).posts.find(item => item.id === post.id), post);
  assert.deepEqual(f.data.get(DRAFTS), drafts);
});

async function request(port, url, method = 'GET', headers = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: url, method, headers }, res => {
      const chunks = []; res.on('data', chunk => chunks.push(chunk)); res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    });
    req.on('error', reject); req.end();
  });
}
test('preview serves exact packaged video bytes, HEAD and byte ranges without exposing paths outside the package', async t => {
  const server = http.createServer(handleRequest); server.listen(0, '127.0.0.1'); await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const port = server.address().port;
  for (const video of archived) {
    const source = videoPath(video.video.url);
    const full = await request(port, source);
    assert.equal(full.status, 200); assert.equal(full.headers['content-type'], 'video/mp4');
    assert.equal(hash(full.body), video.video.contentHash);
    const head = await request(port, source, 'HEAD');
    assert.equal(head.status, 200); assert.equal(head.body.length, 0); assert.equal(Number(head.headers['content-length']), full.body.length);
    const range = await request(port, source, 'GET', { range: 'bytes=0-15' });
    assert.equal(range.status, 206); assert.deepEqual(range.body, full.body.subarray(0, 16));
    assert.equal(range.headers['content-range'], 'bytes 0-15/' + full.body.length);
    assert.equal((await request(port, source, 'GET', { range: 'bytes=' + full.body.length + '-' })).status, 416);
    if (video.video.poster.startsWith('/')) {
      const poster = await request(port, video.video.poster); assert.equal(poster.status, 200);
      assert.equal(hash(poster.body), video.images[0].contentHash);
    }
  }
  for (const url of ['/miniprogram/config.js', '/media/clips/../../config.js', '/media/clips/word.mp4']) assert.equal((await request(port, url)).status, 404);
  for (const route of ['media/pages/index', 'media2/pages/index', 'media3/pages/index']) assert.equal(product.allowsNavigation('/' + route + '?id=' + archived[0].id), true);
});

test('a standalone candidate includes restored reviewed video bytes and player routes while keeping provenance intact', t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'youchong-video-restored-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const config = { appName: '有宠有邻', version: '0.5.0',
    wechat: { appid: 'wx1234567890abcdef', cloudEnv: 'local-audit-only', cloudFilePrefix: 'cloud://local-audit.bucket/' },
    operator: { name: '本机回归检查', contact: 'audit@example.invalid', retention: '仅用于本机测试，不上传或部署。', policyApproved: false, termsVersion: '2026-12-08', privacyVersion: '2026-12-08' },
    community: { city: '上海', areas: ['本机测试'], contact: 'audit@example.invalid' }, features: { phoneVerification: false, imageReviewMode: 'disabled' } };
  const result = createBundle(config, { output: path.join(directory, 'candidate') }), manifest = verifyBundle(result.directory);
  const paths = new Set(manifest.files.map(row => row.path));
  for (const post of archived) {
    const relative = 'miniprogram' + videoPath(post.video.url);
    assert.ok(paths.has(relative), relative);
    assert.equal(hash(fs.readFileSync(path.join(result.directory, relative))), post.video.contentHash);
    if (post.video.poster.startsWith('/')) assert.ok(paths.has('miniprogram' + post.video.poster));
  }
  for (const route of ['media/pages/index', 'media2/pages/index', 'media3/pages/index']) assert.ok(paths.has('miniprogram/' + route + '.js'));
  assert.equal(require(path.join(result.directory, 'miniprogram/data/curated')).CURATED_POSTS.length, 360);
  assert.ok(fs.existsSync(path.join(ROOT, 'content/batch-001/retired-video-20261022.json')));
});
