const s = require('../../../pages/_shared');
const petData = require('../../../data/pets');
const contentPolicy = require('../../../data/content-policy');
const PAGE_SIZE = 20;
const localMedia = value => typeof value === 'string' && !/^cloud:/i.test(value) ? value : '';
const blank = () => ({ user: null, posts: [], pets: [], drafts: [], selected: null, videoError: '', videoAttempt: 0, totalPosts: 0, hasMore: false });
const date = value => Number.isFinite(value) && value > 0 ? s.dateText(value) : '';
function entry(item, draft) {
  const source = item.video && localMedia(item.video.url);
  const video = source ? { url: source, poster: localMedia(item.video.poster), durationSeconds: item.video.durationSeconds || 0 } : null;
  return { id: item.id, title: item.title || (draft ? '未保存的日记草稿' : '私人日记'),
    text: typeof item.text === 'string' ? item.text : '', timeText: date(draft ? item.savedAt : item.createdAt),
    images: (Array.isArray(item.images) ? item.images : []).map(localMedia).filter(Boolean),
    video, videoUnavailable: !video && contentPolicy.isVideoPost(item),
    draft: !!draft, pendingCount: (item.pendingUploads || []).length + (item.failedUploads || []).length };
}
function hideSharing() {
  if (typeof wx.hideShareMenu === 'function') wx.hideShareMenu({ menus: ['shareAppMessage', 'shareTimeline'] });
}

s.register({
  data: { ...blank(), loading: true, error: '', section: 'posts' },
  onLoad() { this._active = true; hideSharing(); return this.refresh(); },
  onShow() { this._active = true; hideSharing(); return this.refresh(); },
  onHide() { this.forget(); },
  onUnload() { this.forget(); },
  onPullDownRefresh() { return this.refresh(); },
  pauseVideo() {
    if (this.data.selected && this.data.selected.video && typeof wx.createVideoContext === 'function') {
      try { wx.createVideoContext('private-library-video', this).pause(); } catch (_) {}
    }
  },
  clearLibrary(values = {}) {
    this.pauseVideo();
    this._entryRequest = (this._entryRequest || 0) + 1;
    this._library = null; this._ownerId = '';
    const data = { ...blank(), loading: false, error: '', ...values };
    // The shared lifecycle marks unload before this callback. Clear retained
    // private data in memory without writing to an already destroyed view.
    if (this._closed) Object.assign(this.data, data);
    else s.safe(this, data);
  },
  forget() {
    this._active = false; this._request = (this._request || 0) + 1;
    this.clearLibrary({ loading: true });
  },
  async refresh() {
    const request = this._request = (this._request || 0) + 1;
    this.clearLibrary({ loading: true });
    try {
      const library = await s.api.getPrivateLibrary();
      if (this._closed || !this._active || request !== this._request) return;
      this._library = library; this._ownerId = library.ownerId; this._loaded = true;
      s.safe(this, { user: library.user, posts: library.posts.slice(0, PAGE_SIZE).map(item => entry(item)),
        totalPosts: library.posts.length, hasMore: library.posts.length > PAGE_SIZE,
        pets: library.pets.map(pet => ({ ...pet, photo: localMedia(pet.photo),
          typeLabel: (petData.TYPES.find(type => type.id === pet.type) || {}).name || '宠物', ageLabel: petData.ageLabel(pet) })),
        drafts: library.drafts.map(item => entry(item, true)), loading: false });
    } catch (error) {
      if (!this._closed && this._active && request === this._request) s.safe(this, { ...blank(), loading: false, error: error.message || '本机私人资料暂时无法读取，原数据仍保留。' });
    } finally { if (wx.stopPullDownRefresh) wx.stopPullDownRefresh(); }
  },
  async currentLibrary() {
    const ownerId = this._ownerId, request = this._request;
    let library;
    try { library = await s.api.getPrivateLibrary(); }
    catch (error) {
      if (this._closed || !this._active || request !== this._request) return null;
      this._request += 1;
      this.clearLibrary({ error: error.message || '本机私人资料暂时无法读取，请重新读取。' });
      return null;
    }
    if (this._closed || !this._active || request !== this._request) return null;
    if (library.ownerId !== ownerId) {
      this._request += 1;
      this.clearLibrary({ error: '本机账号已切换，请重新读取当前账号的私人资料。' });
      return null;
    }
    this._library = library;
    return library;
  },
  selectSection(e) {
    const section = e.currentTarget.dataset.section;
    if (['posts', 'pets', 'drafts'].includes(section)) { this.closeEntry(); s.safe(this, { section }); }
  },
  async showEntry(e) {
    const request = this._entryRequest = (this._entryRequest || 0) + 1;
    this.pauseVideo(); s.safe(this, { selected: null, videoError: '' });
    try {
      const library = await this.currentLibrary();
      if (!library || request !== this._entryRequest) return;
      const isDraft = e.currentTarget.dataset.draft === true || e.currentTarget.dataset.draft === 'true';
      const item = (isDraft ? library.drafts : library.posts).find(row => row.id === e.currentTarget.dataset.id);
      s.safe(this, { selected: item ? entry(item, isDraft) : null, videoAttempt: request });
    } catch (error) { if (this._active && request === this._entryRequest) s.safe(this, { selected: null, error: error.message || '资料暂时无法读取' }); }
  },
  closeEntry() { this._entryRequest = (this._entryRequest || 0) + 1; this.pauseVideo(); s.safe(this, { selected: null, videoError: '' }); },
  currentVideoEvent(e) {
    const selected = this.data.selected, data = e && e.currentTarget && e.currentTarget.dataset;
    return !this._closed && this._active && selected && selected.video && data &&
      data.id === selected.id && data.src === selected.video.url && Number(data.attempt) === this.data.videoAttempt;
  },
  async verifyVideoOwner(e) { if (this.currentVideoEvent(e)) await this.currentLibrary(); },
  videoFailed(e) {
    if (this.currentVideoEvent(e)) { this.pauseVideo(); s.safe(this, { videoError: '本机视频暂时无法播放，原始资料仍保留。' }); }
  },
  retryVideo() {
    const selected = this.data.selected;
    if (selected && selected.video) return this.showEntry({ currentTarget: { dataset: { id: selected.id, draft: selected.draft } } });
  },
  async loadMore() {
    try {
      const library = await this.currentLibrary();
      if (!library) return;
      const count = this.data.posts.length + PAGE_SIZE;
      s.safe(this, { posts: library.posts.slice(0, count).map(item => entry(item)), hasMore: library.posts.length > count });
    } catch (error) { s.toast(error.message || '暂时无法加载更多日记'); }
  }
});
