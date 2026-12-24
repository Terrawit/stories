/* ==========================================================================
   «Истории.» — статическая админка для GitHub Pages.
   Вход по логину и паролю через Cloudflare Worker; Worker сам коммитит
   истории и фотографии в GitHub. Черновики — локально в браузере.
   ========================================================================== */
(function () {
  'use strict';

  var root = document.documentElement;
  var THEME_KEY = 'stories-theme-v2';
  var TOKEN_KEY = 'stories-admin-session';
  var DRAFTS_KEY = 'stories-local-drafts-v1';

  var MAX_IMAGES = 15;
  var MAX_SOURCE_FILE = 20 * 1024 * 1024;
  var ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  var STAR_PATH = 'M12 0l2.5 9.5L24 12l-9.5 2.5L12 24l-2.5-9.5L0 12l9.5-2.5L12 0z';
  var UP_PATH = 'M12 19V5M6 11l6-6 6 6';
  var DOWN_PATH = 'M12 5v14M6 13l6 6 6-6';
  var TRASH_PATH = 'M4 7h16M9 7V4.8h6V7M7 7l.8 12.2h8.4L17 7M10 11v4.5M14 11v4.5';
  var IMAGE_PATH = 'M3.5 4.5h17v15h-17zM4 16.5l4.8-4.5 3.6 3.4 2.6-2.3 5 4.4';

  var cfg = window.STORIES_CONFIG || {};
  var API_BASE = String(cfg.apiBase || '').trim().replace(/\/+$/, '');
  var UPLOADS_DIR = 'assets/uploads';

  function $(id) { return document.getElementById(id); }

  var els = {
    theme: $('admin-theme-toggle'),
    logout: $('logoutBtn'),
    boot: $('bootLoading'),
    authView: $('authView'),
    dashboardView: $('dashboardView'),
    editorView: $('editorView'),
    authForm: $('authForm'),
    authKicker: $('authKicker'),
    authHeading: $('authHeading'),
    authSubtitle: $('authSubtitle'),
    authUsername: $('authUsername'),
    authPassword: $('authPassword'),
    authError: $('authError'),
    authSubmit: $('authSubmit'),
    authSubmitText: $('authSubmitText'),
    authNote: $('authNote'),
    dashboardSummary: $('dashboardSummary'),
    newStoryBtn: $('newStoryBtn'),
    emptyNewStoryBtn: $('emptyNewStoryBtn'),
    adminEmpty: $('adminEmpty'),
    adminStories: $('adminStories'),
    editorBack: $('editorBack'),
    editorKicker: $('editorKicker'),
    editorHeading: $('editorHeading'),
    editorStatus: $('editorStatus'),
    storyForm: $('storyForm'),
    formError: $('formError'),
    formErrorBottom: $('formErrorBottom'),
    storyTitle: $('storyTitle'),
    storyExcerpt: $('storyExcerpt'),
    titleCount: $('titleCount'),
    coverEditor: $('coverEditor'),
    coverEmpty: $('coverEmpty'),
    coverPreview: $('coverPreview'),
    coverPreviewImg: $('coverPreviewImg'),
    coverPickBtn: $('coverPickBtn'),
    coverReplaceBtn: $('coverReplaceBtn'),
    coverRemoveBtn: $('coverRemoveBtn'),
    coverInput: $('coverInput'),
    blocksList: $('blocksList'),
    addTextBtn: $('addTextBtn'),
    addImageBtn: $('addImageBtn'),
    storyPublished: $('storyPublished'),
    saveStoryBtn: $('saveStoryBtn'),
    saveStoryText: $('saveStoryText'),
    deleteDialog: $('deleteDialog'),
    deleteText: $('deleteText'),
    deleteCancel: $('deleteCancel'),
    deleteConfirm: $('deleteConfirm'),
    toast: $('toast')
  };

  var state = {
    token: '',
    authenticated: false,
    username: '',
    remoteStories: [],
    remoteSha: null,
    localDrafts: [],
    currentStoryId: null,
    editor: null,
    dirty: false,
    saving: false,
    busy: false,
    pendingDelete: null,
    pendingDeleteIsRemote: false
  };

  /* ---------------------------------------------------------------------- */
  /* Small helpers                                                          */
  /* ---------------------------------------------------------------------- */
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function createSvg(pathData, className) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    if (className) svg.setAttribute('class', className);
    var path = document.createElementNS(ns, 'path');
    path.setAttribute('d', pathData);
    svg.appendChild(path);
    return svg;
  }

  function uuid() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    var bytes = new Uint8Array(16);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(bytes);
    else for (var i = 0; i < 16; i += 1) bytes[i] = Math.floor(Math.random() * 256);
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    var hex = Array.prototype.map.call(bytes, function (b) { return b.toString(16).padStart(2, '0'); }).join('');
    return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-' + hex.slice(12, 16) + '-' + hex.slice(16, 20) + '-' + hex.slice(20);
  }

  function formatDate(iso) {
    var date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    try {
      return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }).format(date).replace(/\s*г\.$/, '');
    } catch (error) {
      return date.toLocaleDateString();
    }
  }

  function plural(count, one, few, many) {
    var mod10 = count % 10;
    var mod100 = count % 100;
    if (mod10 === 1 && mod100 !== 11) return one;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
    return many;
  }

  function scrollToTop() {
    try { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); }
    catch (error) { window.scrollTo(0, 0); }
  }

  var toastTimer = null;
  function showToast(message, tone) {
    if (!els.toast) return;
    els.toast.textContent = message;
    els.toast.classList.toggle('toast--error', tone === 'error');
    els.toast.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      els.toast.classList.remove('is-visible');
    }, tone === 'error' ? 5600 : 3900);
  }

  function wordCountOf(story) {
    var words = 0;
    (story.blocks || []).forEach(function (block) {
      if (block.type !== 'text') return;
      var found = String(block.text || '').trim().match(/\S+/g);
      if (found) words += found.length;
    });
    return words;
  }

  function normalizeStoredStory(raw) {
    if (!raw || typeof raw !== 'object' || !raw.id || !raw.slug || typeof raw.title !== 'string') return null;
    var blocks = Array.isArray(raw.blocks) ? raw.blocks : [];
    var words = wordCountOf({ blocks: blocks });
    var now = new Date().toISOString();
    return Object.assign({}, raw, {
      id: String(raw.id),
      slug: String(raw.slug),
      title: String(raw.title),
      excerpt: typeof raw.excerpt === 'string' ? raw.excerpt : '',
      cover: raw.cover && raw.cover.url ? raw.cover : null,
      blocks: blocks,
      lang: raw.lang === 'en' ? 'en' : 'ru',
      createdAt: raw.createdAt || now,
      updatedAt: raw.updatedAt || raw.createdAt || now,
      publishedAt: raw.publishedAt || null,
      readingMinutes: Math.max(1, Math.round(words / 180))
    });
  }

  function loadLocalDrafts() {
    try {
      var raw = window.localStorage.getItem(DRAFTS_KEY);
      if (!raw) return [];
      var list = JSON.parse(raw);
      if (!Array.isArray(list)) return [];
      return list.map(normalizeStoredStory).filter(Boolean).map(function (story) {
        return Object.assign({}, story, { publishedAt: null });
      });
    } catch (error) {
      return [];
    }
  }

  function storeLocalDrafts(list) {
    try {
      window.localStorage.setItem(DRAFTS_KEY, JSON.stringify(list));
    } catch (error) {
      throw new Error('Браузер не смог сохранить черновик: недостаточно места в localStorage.');
    }
    state.localDrafts = list;
  }

  /* ---------------------------------------------------------------------- */
  /* Admin API (Cloudflare Worker)                                          */
  /* ---------------------------------------------------------------------- */
  function apiError(message, status) {
    var error = new Error(message);
    error.status = status || 0;
    return error;
  }

  async function api(pathName, options) {
    if (!API_BASE) {
      throw apiError('Не настроен адрес API. Впишите адрес вашего Cloudflare Worker в js/config.js (apiBase).', 0);
    }
    var config = options || {};
    var headers = { Accept: 'application/json' };
    if (state.token) headers.Authorization = 'Bearer ' + state.token;
    var fetchOptions = { method: config.method || 'GET', headers: headers, cache: 'no-store' };
    if (config.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      fetchOptions.body = JSON.stringify(config.body);
    }

    var response;
    try {
      response = await fetch(API_BASE + pathName, fetchOptions);
    } catch (error) {
      throw apiError('Нет связи с сервером админки. Проверьте интернет и попробуйте ещё раз.', 0);
    }
    if (response.status === 204) return null;
    var data = null;
    try { data = await response.json(); } catch (error) {}
    if (!response.ok) {
      var message = (data && typeof data.error === 'string' && data.error) || ('Сервер админки ответил ошибкой ' + response.status + '.');
      throw apiError(message, response.status);
    }
    return data;
  }

  async function loadRemoteStories() {
    var remote = await api('/api/stories');
    if (!remote || !Array.isArray(remote.stories)) throw apiError('Сервер админки вернул неверный список историй.', 0);
    return { stories: remote.stories.map(normalizeStoredStory).filter(Boolean), sha: remote.sha || null };
  }

  async function commitStories(stories, message) {
    var result = await api('/api/stories', {
      method: 'PUT',
      body: { stories: stories, sha: state.remoteSha || null, message: message }
    });
    if (!result || typeof result.sha !== 'string' || !result.sha) throw apiError('Сервер не подтвердил сохранение файла историй.', 0);
    state.remoteSha = result.sha;
  }

  async function uploadImage(base64, ext, message) {
    var result = await api('/api/uploads', { method: 'POST', body: { base64: base64, ext: ext, message: message } });
    if (!result || typeof result.url !== 'string' || result.url.indexOf(UPLOADS_DIR + '/') !== 0) {
      throw apiError('Сервер не подтвердил загрузку фотографии.', 0);
    }
    return result.url;
  }

  function collectStoryImages(story) {
    var urls = [];
    if (story && story.cover && story.cover.url) urls.push(story.cover.url);
    (story && Array.isArray(story.blocks) ? story.blocks : []).forEach(function (block) {
      if (block.type === 'image' && block.url) urls.push(block.url);
    });
    return urls;
  }

  function referencedImages() {
    var set = {};
    state.remoteStories.concat(state.localDrafts).forEach(function (story) {
      collectStoryImages(story).forEach(function (url) { set[url] = true; });
    });
    return set;
  }

  async function deleteUnusedImage(url) {
    if (typeof url !== 'string' || url.indexOf(UPLOADS_DIR + '/') !== 0) return;
    var filename = url.slice(UPLOADS_DIR.length + 1);
    if (!filename || filename.indexOf('/') !== -1 || filename.indexOf('..') !== -1) return;
    try {
      await api('/api/uploads/' + encodeURIComponent(filename), { method: 'DELETE' });
    } catch (error) {}
  }

  async function cleanupOldImages(oldStory) {
    if (!oldStory) return;
    var refs = referencedImages();
    var unique = Array.from(new Set(collectStoryImages(oldStory)));
    for (var i = 0; i < unique.length; i += 1) {
      if (!refs[unique[i]]) await deleteUnusedImage(unique[i]);
    }
  }

  async function cleanupNewImages(urls) {
    var refs = referencedImages();
    var unique = Array.from(new Set(urls || []));
    for (var i = 0; i < unique.length; i += 1) {
      if (!refs[unique[i]]) await deleteUnusedImage(unique[i]);
    }
  }

  /* ---------------------------------------------------------------------- */
  /* Theme                                                                  */
  /* ---------------------------------------------------------------------- */
  function getTheme() {
    return root.dataset.theme === 'light' ? 'light' : 'dark';
  }

  function updateThemeUI() {
    if (!els.theme) return;
    var isDark = getTheme() === 'dark';
    els.theme.setAttribute('aria-checked', String(isDark));
    els.theme.setAttribute('aria-label', 'Тёмная тема');
    els.theme.setAttribute('title', 'Тёмная тема');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', isDark ? '#101114' : '#f3f3f6');
  }

  function setTheme(theme) {
    if (theme !== 'dark' && theme !== 'light') return;
    root.dataset.theme = theme;
    try { window.localStorage.setItem(THEME_KEY, theme); } catch (error) {}
    updateThemeUI();
  }

  if (els.theme) {
    els.theme.addEventListener('click', function () {
      setTheme(getTheme() === 'dark' ? 'light' : 'dark');
    });
  }

  /* ---------------------------------------------------------------------- */
  /* Views & password sign-in through Cloudflare Worker                    */
  /* ---------------------------------------------------------------------- */
  function showView(name) {
    els.boot.hidden = true;
    els.authView.hidden = name !== 'auth';
    els.dashboardView.hidden = name !== 'dashboard';
    els.editorView.hidden = name !== 'editor';
    els.logout.hidden = !state.authenticated;
    document.body.dataset.view = name;
    scrollToTop();
  }

  function setAuthError(message) {
    els.authError.textContent = message || '';
    els.authError.hidden = !message;
  }

  function prefillAuthForm() {
    if (!els.authUsername.value) els.authUsername.value = 'FallenPad';
    els.authPassword.value = '';
  }

  function showAuth(message) {
    state.authenticated = false;
    state.username = '';
    state.editor = null;
    state.dirty = false;
    state.currentStoryId = null;
    setAuthError('');
    els.authKicker.textContent = 'Доступ автора';
    els.authHeading.textContent = 'Вход в админку';
    els.authSubtitle.textContent = 'Войдите, чтобы управлять историями и фотографиями.';
    els.authSubmitText.textContent = 'Войти';
    els.authNote.textContent = 'Пароль проверяет защищённый Cloudflare Worker. В файлах сайта нет ни пароля, ни ключей GitHub.';
    prefillAuthForm();
    if (message) setAuthError(message);
    showView('auth');
  }

  function setAuthBusy(busy) {
    state.busy = busy;
    if (!els.authSubmit) return;
    els.authSubmit.disabled = busy;
    els.authSubmitText.textContent = busy ? 'Проверяем…' : 'Войти';
  }

  function rememberSession(token) {
    try {
      window.sessionStorage.setItem(TOKEN_KEY, token);
    } catch (error) {}
  }

  function forgetSession() {
    state.token = '';
    try {
      window.sessionStorage.removeItem(TOKEN_KEY);
    } catch (error) {}
  }

  async function signInWithPassword(username, password, options) {
    var opts = options || {};
    if (!API_BASE) throw apiError('Не настроен адрес API. Впишите адрес вашего Cloudflare Worker в js/config.js (apiBase).', 0);
    if (!opts.restore) setAuthBusy(true);
    try {
      if (opts.restore) {
        var session = await api('/api/session');
        state.username = (session && session.username) || username || 'FallenPad';
      } else {
        var login = await api('/api/login', { method: 'POST', body: { username: username, password: password } });
        if (!login || typeof login.token !== 'string' || !login.token) throw apiError('Сервер не выдал сессию. Попробуйте ещё раз.', 0);
        state.token = login.token;
        state.username = login.username || username;
        rememberSession(login.token);
        els.authPassword.value = '';
      }
      state.authenticated = true;
      var remote = await loadRemoteStories();
      state.remoteStories = remote.stories;
      state.remoteSha = remote.sha;
      state.localDrafts = loadLocalDrafts();
      renderDashboard();
      showView('dashboard');
      if (!opts.restore) showToast('Вход выполнен. Здравствуйте, ' + state.username + '!');
      return true;
    } catch (error) {
      forgetSession();
      state.authenticated = false;
      state.username = '';
      throw error;
    } finally {
      if (!opts.restore) setAuthBusy(false);
    }
  }

  els.authForm.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (state.busy) return;
    setAuthError('');
    var username = els.authUsername.value.trim();
    var password = els.authPassword.value;
    if (!username) {
      setAuthError('Введите логин.');
      els.authUsername.focus();
      return;
    }
    if (!password) {
      setAuthError('Введите пароль.');
      els.authPassword.focus();
      return;
    }
    try {
      await signInWithPassword(username, password, {});
    } catch (error) {
      els.authPassword.value = '';
      setAuthError(error.message || 'Не удалось войти.');
      els.authPassword.focus();
    }
  });

  els.logout.addEventListener('click', function () {
    if (state.dirty && els.editorView && !els.editorView.hidden && !window.confirm('Есть несохранённые изменения. Всё равно выйти из админки?')) return;
    forgetSession();
    state.authenticated = false;
    state.username = '';
    state.remoteStories = [];
    state.localDrafts = loadLocalDrafts();
    state.remoteSha = null;
    state.currentStoryId = null;
    state.editor = null;
    state.dirty = false;
    showAuth('');
    showToast('Вы вышли из админки. Сессия закрыта.');
  });

  /* ---------------------------------------------------------------------- */
  /* Dashboard                                                              */
  /* ---------------------------------------------------------------------- */
  function coverTone(story) {
    var text = String(story.slug || story.title || 'story');
    var hash = 0;
    for (var i = 0; i < text.length; i += 1) hash = ((hash * 31) + text.charCodeAt(i)) >>> 0;
    return hash % 4;
  }

  function buildFallbackCover(story) {
    var wrap = el('div', 'story-cover story-cover--' + coverTone(story));
    wrap.setAttribute('aria-hidden', 'true');
    var first = Array.from(String(story.title || 'И').trim())[0] || 'И';
    wrap.append(createSvg(STAR_PATH, 'story-cover__spark'), el('span', 'story-cover__arc'), el('span', 'story-cover__initial', first.toUpperCase()));
    return wrap;
  }

  function buildCover(story) {
    if (story.cover && story.cover.url) {
      var img = document.createElement('img');
      img.src = story.cover.url;
      img.alt = '';
      img.loading = 'lazy';
      img.decoding = 'async';
      return img;
    }
    return buildFallbackCover(story);
  }

  function allDashboardItems() {
    var remote = state.remoteStories.map(function (story) { return Object.assign({ _local: false }, story); });
    var local = state.localDrafts.map(function (story) { return Object.assign({ _local: true, publishedAt: null }, story); });
    return remote.concat(local).sort(function (a, b) {
      return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
    });
  }

  function findStory(id) {
    return state.remoteStories.find(function (story) { return story.id === id; }) ||
      state.localDrafts.find(function (story) { return story.id === id; }) || null;
  }

  function renderDashboard() {
    var items = allDashboardItems();
    var published = state.remoteStories.length;
    var drafts = state.localDrafts.length;
    var total = items.length;

    els.dashboardSummary.textContent = total
      ? total + ' ' + plural(total, 'история', 'истории', 'историй') + ' · ' + published + ' опубликовано · ' + drafts + ' ' + plural(drafts, 'черновик', 'черновика', 'черновиков') + (drafts ? ' (в браузере)' : '')
      : 'Пока нет историй';
    els.adminEmpty.hidden = total !== 0;
    els.adminStories.hidden = total === 0;
    els.adminStories.replaceChildren();

    items.forEach(function (story) {
      var isLocal = !!story._local;
      var card = el('article', 'admin-story');
      card.dataset.id = story.id;
      card.dataset.source = isLocal ? 'local' : 'remote';

      var thumb = el('div', 'admin-story__thumb');
      thumb.append(buildCover(story));

      var main = el('div', 'admin-story__main');
      var top = el('div', 'admin-story__top');
      var badge = el('span', 'status-badge ' + (isLocal ? 'status-badge--draft' : 'status-badge--published'), isLocal ? 'Черновик' : 'Опубликовано');
      var date = el('span', 'admin-story__date', (isLocal ? 'Сохранён локально ' : 'Обновлено ') + formatDate(story.updatedAt));
      top.append(badge, date);
      main.append(top, el('h2', 'admin-story__title', story.title), el('p', 'admin-story__excerpt', story.excerpt || ''));

      var actions = el('div', 'admin-story__actions');
      var editBtn = el('button', 'admin-action admin-action--primary', 'Редактировать');
      editBtn.type = 'button';
      editBtn.dataset.action = 'edit';
      editBtn.dataset.id = story.id;
      actions.append(editBtn);
      if (!isLocal && story.publishedAt) {
        var openLink = el('a', 'admin-action', 'Открыть');
        openLink.href = 'story.html?slug=' + encodeURIComponent(story.slug);
        openLink.target = '_blank';
        openLink.rel = 'noopener';
        actions.append(openLink);
      }
      var deleteBtn = el('button', 'admin-action admin-action--danger', 'Удалить');
      deleteBtn.type = 'button';
      deleteBtn.dataset.action = 'delete';
      deleteBtn.dataset.id = story.id;
      actions.append(deleteBtn);

      card.append(thumb, main, actions);
      els.adminStories.append(card);
    });
  }

  els.adminStories.addEventListener('click', function (event) {
    var actionNode = event.target.closest('[data-action]');
    if (!actionNode) return;
    var story = findStory(actionNode.dataset.id);
    if (!story) return;
    if (actionNode.dataset.action === 'edit') openEditor(story.id);
    else if (actionNode.dataset.action === 'delete') openDeleteDialog(story);
  });

  els.newStoryBtn.addEventListener('click', function () { openEditor(null); });
  els.emptyNewStoryBtn.addEventListener('click', function () { openEditor(null); });

  /* ---------------------------------------------------------------------- */
  /* Editor: model & rendering                                              */
  /* ---------------------------------------------------------------------- */
  function blockCounts(blocks) {
    var images = 0;
    blocks.forEach(function (block) { if (block.type === 'image' && block.src) images += 1; });
    return images;
  }

  function updateEditorStatus() {
    var published = els.storyPublished.checked;
    var existingRemote = state.currentStoryId ? state.remoteStories.find(function (story) { return story.id === state.currentStoryId; }) : null;
    els.editorStatus.className = 'status-badge ' + (published ? 'status-badge--published' : 'status-badge--draft');
    if (!published) els.editorStatus.textContent = 'Черновик';
    else if (existingRemote) els.editorStatus.textContent = 'Опубликовано';
    else els.editorStatus.textContent = 'К публикации';
  }

  function openEditor(id) {
    var story = id ? findStory(id) : null;
    if (id && !story) {
      showToast('История не найдена. Обновите список.', 'error');
      return;
    }

    if (story) {
      state.editor = {
        title: story.title || '',
        excerpt: story.excerpt || '',
        cover: story.cover && story.cover.url ? { src: story.cover.url } : null,
        blocks: (story.blocks || []).map(function (block) {
          if (block.type === 'text') return { type: 'text', text: block.text || '' };
          return { type: 'image', src: block.url || '', caption: block.caption || '' };
        }),
        published: !!story.publishedAt
      };
      if (!state.editor.blocks.length) state.editor.blocks.push({ type: 'text', text: '' });
      els.editorKicker.textContent = 'Редактирование';
      els.editorHeading.textContent = 'Редактирование истории';
    } else {
      state.editor = {
        title: '',
        excerpt: '',
        cover: null,
        blocks: [{ type: 'text', text: '' }],
        published: true
      };
      els.editorKicker.textContent = 'Новая публикация';
      els.editorHeading.textContent = 'Новая история';
    }

    state.currentStoryId = story ? story.id : null;
    state.dirty = false;

    els.storyTitle.value = state.editor.title;
    els.storyExcerpt.value = state.editor.excerpt;
    els.storyPublished.checked = state.editor.published;
    els.titleCount.textContent = String(state.editor.title.length);
    clearFormErrors();
    renderCoverEditor();
    renderBlocks();
    updateEditorStatus();
    showView('editor');
  }

  function markDirty() { state.dirty = true; }

  function clearFormErrors() {
    [els.formError, els.formErrorBottom].forEach(function (node) {
      node.hidden = true;
      node.textContent = '';
    });
  }

  function showFormError(message, where) {
    clearFormErrors();
    var node = where === 'bottom' ? els.formErrorBottom : els.formError;
    node.textContent = message;
    node.hidden = false;
  }

  els.storyTitle.addEventListener('input', function () {
    state.editor.title = els.storyTitle.value;
    els.titleCount.textContent = String(els.storyTitle.value.length);
    markDirty();
  });

  els.storyExcerpt.addEventListener('input', function () {
    state.editor.excerpt = els.storyExcerpt.value;
    markDirty();
  });

  els.storyPublished.addEventListener('change', function () {
    state.editor.published = els.storyPublished.checked;
    updateEditorStatus();
    markDirty();
  });

  els.editorBack.addEventListener('click', function () {
    if (state.saving) return;
    if (state.dirty && !window.confirm('Изменения не сохранены. Выйти из редактора?')) return;
    state.dirty = false;
    renderDashboard();
    showView('dashboard');
  });

  window.addEventListener('beforeunload', function (event) {
    if (!state.dirty || !els.editorView || els.editorView.hidden) return;
    event.preventDefault();
    event.returnValue = '';
  });

  /* ---- Cover editor ---- */
  function renderCoverEditor() {
    var cover = state.editor && state.editor.cover;
    if (cover && cover.src) {
      els.coverEmpty.hidden = true;
      els.coverPreview.hidden = false;
      els.coverPreviewImg.src = cover.src;
      els.coverPreviewImg.alt = '';
    } else {
      els.coverPreview.hidden = true;
      els.coverEmpty.hidden = false;
      els.coverPreviewImg.removeAttribute('src');
    }
  }

  els.coverPickBtn.addEventListener('click', function () { els.coverInput.click(); });
  els.coverReplaceBtn.addEventListener('click', function () { els.coverInput.click(); });
  els.coverRemoveBtn.addEventListener('click', function () {
    state.editor.cover = null;
    markDirty();
    renderCoverEditor();
  });
  els.coverInput.addEventListener('change', function () {
    var file = els.coverInput.files && els.coverInput.files[0];
    els.coverInput.value = '';
    if (file) handleCoverFile(file);
  });
  els.coverEditor.addEventListener('click', function (event) {
    if (event.target.closest('button')) return;
    if (state.editor && !state.editor.cover) els.coverInput.click();
  });
  els.coverEditor.addEventListener('dragover', function (event) {
    if (!event.dataTransfer || Array.prototype.indexOf.call(event.dataTransfer.types, 'Files') === -1) return;
    event.preventDefault();
    els.coverEditor.classList.add('is-dragover');
  });
  els.coverEditor.addEventListener('dragleave', function (event) {
    if (!els.coverEditor.contains(event.relatedTarget)) els.coverEditor.classList.remove('is-dragover');
  });
  els.coverEditor.addEventListener('drop', function (event) {
    event.preventDefault();
    els.coverEditor.classList.remove('is-dragover');
    var file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
    if (file) handleCoverFile(file);
  });

  /* ---- Content blocks ---- */
  function getBlockFromEvent(target) {
    var card = target.closest('.content-block');
    if (!card) return null;
    var index = Number(card.dataset.index);
    if (!Number.isInteger(index) || index < 0 || index >= state.editor.blocks.length) return null;
    return { index: index, block: state.editor.blocks[index], card: card };
  }

  function renderBlocks() {
    els.blocksList.replaceChildren();
    if (!state.editor || !state.editor.blocks.length) {
      els.blocksList.append(el('div', 'blocks-empty', 'Добавьте текст или фотографию — здесь появится содержание истории.'));
      return;
    }

    state.editor.blocks.forEach(function (block, index) {
      var total = state.editor.blocks.length;
      var card = el('div', 'content-block content-block--' + block.type);
      card.dataset.index = String(index);

      var head = el('div', 'content-block__head');
      var type = el('span', 'content-block__type');
      type.append(createSvg(block.type === 'text' ? 'M5 6h14M5 11h14M5 16h9' : IMAGE_PATH), el('span', '', block.type === 'text' ? 'Текст' : 'Фото'));

      var tools = el('div', 'block-tools');
      var up = el('button', 'icon-button');
      up.type = 'button';
      up.dataset.blockAction = 'up';
      up.disabled = index === 0;
      up.setAttribute('aria-label', 'Переместить блок ' + (index + 1) + ' выше');
      up.title = 'Выше';
      up.append(createSvg(UP_PATH));
      var down = el('button', 'icon-button');
      down.type = 'button';
      down.dataset.blockAction = 'down';
      down.disabled = index === total - 1;
      down.setAttribute('aria-label', 'Переместить блок ' + (index + 1) + ' ниже');
      down.title = 'Ниже';
      down.append(createSvg(DOWN_PATH));
      var remove = el('button', 'icon-button icon-button--danger');
      remove.type = 'button';
      remove.dataset.blockAction = 'delete';
      remove.disabled = total === 1;
      remove.setAttribute('aria-label', 'Удалить блок ' + (index + 1));
      remove.title = 'Удалить блок';
      remove.append(createSvg(TRASH_PATH));
      tools.append(up, down, remove);
      head.append(type, tools);

      var body = el('div', 'content-block__body');

      if (block.type === 'text') {
        var textarea = el('textarea', 'block-textarea');
        textarea.value = block.text || '';
        textarea.placeholder = 'Продолжите историю…';
        textarea.setAttribute('aria-label', 'Текст блока ' + (index + 1));
        textarea.rows = 5;
        body.append(textarea);
      } else {
        var grid = el('div', 'block-image-grid');
        var area = el('div', 'block-image-area');
        if (block.src) {
          var img = document.createElement('img');
          img.src = block.src;
          img.alt = '';
          area.append(img);
          var replace = el('button', 'block-image-replace', 'Заменить');
          replace.type = 'button';
          replace.dataset.blockAction = 'pick';
          area.append(replace);
        } else {
          var drop = el('div', 'image-drop');
          drop.dataset.dropIndex = String(index);
          drop.append(createSvg(IMAGE_PATH));
          var pick = el('button', 'btn btn--ghost', 'Выбрать фото');
          pick.type = 'button';
          pick.dataset.blockAction = 'pick';
          drop.append(pick, el('span', 'image-drop__hint', 'или перетащите файл сюда'));
          area.append(drop);
        }
        var field = el('label', 'field block-image__field');
        var captionId = 'block-caption-' + index;
        field.setAttribute('for', captionId);
        field.append(el('span', 'field__label', 'Подпись к фото'));
        var caption = el('input', 'field__input block-image__caption');
        caption.id = captionId;
        caption.type = 'text';
        caption.maxLength = 300;
        caption.autocomplete = 'off';
        caption.placeholder = 'Необязательно: что на снимке';
        caption.value = block.caption || '';
        field.append(caption, el('span', 'block-image__note', 'Подпись появится под фотографией на странице истории.'));
        grid.append(area, field);
        var fileInput = el('input', 'sr-only');
        fileInput.type = 'file';
        fileInput.accept = 'image/jpeg,image/png,image/webp,image/gif';
        fileInput.tabIndex = -1;
        fileInput.dataset.blockFile = String(index);
        body.append(grid, fileInput);
      }

      card.append(head, body);
      els.blocksList.append(card);
    });
  }

  els.blocksList.addEventListener('click', function (event) {
    var actionNode = event.target.closest('[data-block-action]');
    if (!actionNode) return;
    var found = getBlockFromEvent(actionNode);
    if (!found) return;
    var index = found.index;
    var action = actionNode.dataset.blockAction;

    if (action === 'pick') {
      var input = found.card.querySelector('input[data-block-file]');
      if (input) input.click();
      return;
    }

    if (action === 'delete') {
      if (state.editor.blocks.length === 1) return;
      state.editor.blocks.splice(index, 1);
      markDirty();
      renderBlocks();
      return;
    }

    if (action === 'up' || action === 'down') {
      var target = action === 'up' ? index - 1 : index + 1;
      if (target < 0 || target >= state.editor.blocks.length) return;
      var moved = state.editor.blocks.splice(index, 1)[0];
      state.editor.blocks.splice(target, 0, moved);
      markDirty();
      renderBlocks();
      var newCard = els.blocksList.querySelector('.content-block[data-index="' + target + '"]');
      var focusTarget = newCard && newCard.querySelector('[data-block-action="' + action + '"]');
      if (focusTarget) focusTarget.focus({ preventScroll: true });
    }
  });

  els.blocksList.addEventListener('input', function (event) {
    var target = event.target;
    var found = getBlockFromEvent(target);
    if (!found) return;
    if (target.classList.contains('block-textarea')) {
      found.block.text = target.value;
      markDirty();
    } else if (target.classList.contains('block-image__caption')) {
      found.block.caption = target.value;
      markDirty();
    }
  });

  els.blocksList.addEventListener('change', function (event) {
    var target = event.target;
    if (!target.matches || !target.matches('input[data-block-file]')) return;
    var file = target.files && target.files[0];
    var index = Number(target.dataset.blockFile);
    target.value = '';
    if (file && Number.isInteger(index)) handleBlockFile(index, file);
  });

  els.blocksList.addEventListener('dragover', function (event) {
    var drop = event.target.closest('.image-drop');
    if (!drop) return;
    if (!event.dataTransfer || Array.prototype.indexOf.call(event.dataTransfer.types, 'Files') === -1) return;
    event.preventDefault();
    drop.classList.add('is-dragover');
  });
  els.blocksList.addEventListener('dragleave', function (event) {
    var drop = event.target.closest('.image-drop');
    if (drop && !drop.contains(event.relatedTarget)) drop.classList.remove('is-dragover');
  });
  els.blocksList.addEventListener('drop', function (event) {
    var drop = event.target.closest('.image-drop');
    if (!drop) return;
    event.preventDefault();
    drop.classList.remove('is-dragover');
    var file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
    if (file) handleBlockFile(Number(drop.dataset.dropIndex), file);
  });

  function addTextBlock() {
    state.editor.blocks.push({ type: 'text', text: '' });
    markDirty();
    renderBlocks();
    var cards = els.blocksList.querySelectorAll('.content-block--text');
    var last = cards[cards.length - 1];
    var textarea = last && last.querySelector('.block-textarea');
    if (textarea) {
      textarea.focus({ preventScroll: true });
      textarea.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
  }

  function addImageBlock() {
    if (blockCounts(state.editor.blocks) + (state.editor.cover ? 1 : 0) >= MAX_IMAGES) {
      showToast('В одной истории можно использовать не больше ' + MAX_IMAGES + ' изображений.', 'error');
      return;
    }
    state.editor.blocks.push({ type: 'image', src: '', caption: '' });
    markDirty();
    renderBlocks();
    var cards = els.blocksList.querySelectorAll('.content-block--image');
    var last = cards[cards.length - 1];
    var pick = last && last.querySelector('[data-block-action="pick"]');
    if (pick) {
      pick.focus({ preventScroll: true });
      pick.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
  }

  els.addTextBtn.addEventListener('click', addTextBlock);
  els.addImageBtn.addEventListener('click', addImageBlock);

  /* ---------------------------------------------------------------------- */
  /* Image processing                                                       */
  /* ---------------------------------------------------------------------- */
  function readAsDataUrl(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result || '')); };
      reader.onerror = function () { reject(new Error('Не удалось прочитать файл.')); };
      reader.readAsDataURL(file);
    });
  }

  function loadImageFromUrl(url) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('Это изображение не удалось открыть в браузере.')); };
      img.src = url;
    });
  }

  function prepareImageFile(file) {
    if (!file) return Promise.reject(new Error('Файл не выбран.'));
    if (ALLOWED_TYPES.indexOf(file.type) === -1) {
      return Promise.reject(new Error('Поддерживаются JPG, PNG, WebP и GIF.'));
    }
    if (file.size > MAX_SOURCE_FILE) {
      return Promise.reject(new Error('Файл слишком большой. Максимум — 20 МБ.'));
    }

    if (file.type === 'image/gif') {
      if (file.size > 5 * 1024 * 1024) return Promise.reject(new Error('GIF больше 5 МБ не поддерживается.'));
      return readAsDataUrl(file);
    }

    var objectUrl = URL.createObjectURL(file);
    return loadImageFromUrl(objectUrl).then(function (img) {
      var width = img.naturalWidth || img.width;
      var height = img.naturalHeight || img.height;
      if (!width || !height) throw new Error('Не удалось определить размер изображения.');
      var scale = Math.min(1, 1920 / Math.max(width, height));
      var outWidth = Math.max(1, Math.round(width * scale));
      var outHeight = Math.max(1, Math.round(height * scale));
      var canvas = document.createElement('canvas');
      canvas.width = outWidth;
      canvas.height = outHeight;
      var ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Браузер не поддерживает обработку изображений.');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, outWidth, outHeight);
      var dataUrl = canvas.toDataURL('image/webp', 0.86);
      if (dataUrl.indexOf('data:image/webp') !== 0) dataUrl = canvas.toDataURL('image/jpeg', 0.88);
      return dataUrl;
    }).finally(function () {
      URL.revokeObjectURL(objectUrl);
    });
  }

  function handleCoverFile(file) {
    prepareImageFile(file).then(function (dataUrl) {
      state.editor.cover = { src: dataUrl };
      clearFormErrors();
      markDirty();
      renderCoverEditor();
      showToast('Обложка добавлена');
    }).catch(function (error) {
      showToast(error.message, 'error');
    });
  }

  function handleBlockFile(index, file) {
    if (!state.editor || !state.editor.blocks[index]) return;
    if (blockCounts(state.editor.blocks) + (state.editor.cover ? 1 : 0) >= MAX_IMAGES &&
        !(state.editor.blocks[index].type === 'image' && state.editor.blocks[index].src)) {
      showToast('В одной истории можно использовать не больше ' + MAX_IMAGES + ' изображений.', 'error');
      return;
    }
    prepareImageFile(file).then(function (dataUrl) {
      if (!state.editor || !state.editor.blocks[index]) return;
      state.editor.blocks[index].src = dataUrl;
      clearFormErrors();
      markDirty();
      renderBlocks();
    }).catch(function (error) {
      showToast(error.message, 'error');
    });
  }

  /* ---------------------------------------------------------------------- */
  /* Validation                                                             */
  /* ---------------------------------------------------------------------- */
  function validateEditor() {
    clearFormErrors();
    if (!els.storyTitle.value.trim()) {
      showFormError('Укажите заголовок истории.', 'top');
      els.storyTitle.focus();
      els.storyTitle.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return false;
    }
    if (blockCounts(state.editor.blocks) + (state.editor.cover ? 1 : 0) > MAX_IMAGES) {
      showFormError('В одной истории можно использовать не больше ' + MAX_IMAGES + ' изображений.', 'bottom');
      return false;
    }

    var missingImageIndex = -1;
    state.editor.blocks.forEach(function (block, index) {
      if (missingImageIndex === -1 && block.type === 'image' && !block.src) missingImageIndex = index;
    });
    if (missingImageIndex !== -1) {
      showFormError('В блоке с фотографией не выбрано изображение. Добавьте его или удалите пустой блок.', 'bottom');
      var card = els.blocksList.querySelector('.content-block[data-index="' + missingImageIndex + '"]');
      var pick = card && card.querySelector('[data-block-action="pick"]');
      if (pick) {
        pick.focus({ preventScroll: true });
        pick.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
      return false;
    }

    var hasContent = state.editor.blocks.some(function (block) {
      return (block.type === 'text' && block.text.trim()) || (block.type === 'image' && block.src);
    });
    if (!hasContent) {
      showFormError('Добавьте хотя бы один текст или фотографию.', 'bottom');
      els.addTextBtn.focus();
      return false;
    }
    return true;
  }

  /* ---------------------------------------------------------------------- */
  /* Text helpers for publishing                                            */
  /* ---------------------------------------------------------------------- */
  function deriveExcerpt(text) {
    var flat = String(text || '').replace(/\s+/g, ' ').trim();
    if (flat.length <= 210) return flat;
    var slice = flat.slice(0, 210);
    var cut = slice.lastIndexOf(' ');
    return (cut > 110 ? slice.slice(0, cut) : slice).replace(/[,.;:!?\-—\s]+$/, '') + '…';
  }

  function detectLanguage(text) {
    var cyrillic = (String(text).match(/[А-Яа-яЁё]/g) || []).length;
    var latin = (String(text).match(/[A-Za-z]/g) || []).length;
    return cyrillic >= latin * 0.4 ? 'ru' : 'en';
  }

  var TRANSLIT = {
    а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z',
    и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r',
    с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch',
    ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
    і: 'i', ї: 'yi', є: 'ye', ґ: 'g', ў: 'u'
  };

  function slugify(text, fallbackSuffix) {
    var mapped = Array.from(String(text).toLowerCase()).map(function (char) {
      return Object.prototype.hasOwnProperty.call(TRANSLIT, char) ? TRANSLIT[char] : char;
    }).join('');
    var slug = mapped.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 72).replace(/-+$/g, '');
    if (!slug) slug = 'story-' + fallbackSuffix;
    return slug || 'story';
  }

  function uniqueSlug(base, ownId) {
    var all = state.remoteStories.concat(state.localDrafts).filter(function (story) { return story.id !== ownId; });
    var candidate = base;
    var number = 2;
    while (all.some(function (story) { return story.slug === candidate; })) {
      candidate = base + '-' + number;
      number += 1;
    }
    return candidate;
  }

  function parseDataUrl(src) {
    var match = /^data:image\/(png|jpeg|webp|gif);base64,([A-Za-z0-9+/=\s]+)$/.exec(String(src || ''));
    if (!match) throw new Error('Неподдерживаемый формат изображения. Используйте JPG, PNG, WebP или GIF.');
    return { ext: match[1] === 'jpeg' ? 'jpg' : match[1], base64: match[2].replace(/\s+/g, '') };
  }

  async function materializeImages(title, coverSrc, rawBlocks) {
    var newUrls = [];
    var cache = {};

    async function resolveSource(src) {
      if (typeof src !== 'string' || !src) throw new Error('Не выбрано изображение.');
      if (src.indexOf('data:') === 0) {
        if (cache[src]) return cache[src];
        var parsed = parseDataUrl(src);
        var url = await uploadImage(parsed.base64, parsed.ext, 'Добавлено изображение');
        cache[src] = url;
        newUrls.push(url);
        return url;
      }
      if (src.indexOf(UPLOADS_DIR + '/') === 0 && !src.includes('..') && /^[A-Za-z0-9_./-]+$/.test(src)) return src;
      throw new Error('Ссылка на изображение должна вести на файл из папки ' + UPLOADS_DIR + '.');
    }

    try {
      var cover = null;
      if (coverSrc) cover = { url: await resolveSource(coverSrc), alt: title };
      var blocks = [];
      for (var i = 0; i < rawBlocks.length; i += 1) {
        var block = rawBlocks[i];
        if (block.type === 'text') {
          var text = block.text.trim();
          if (text) blocks.push({ type: 'text', text: text });
        } else if (block.type === 'image') {
          var url = await resolveSource(block.src);
          var caption = (block.caption || '').trim();
          blocks.push({ type: 'image', url: url, caption: caption, alt: caption || title });
        }
      }
      return { cover: cover, blocks: blocks, newUrls: newUrls };
    } catch (error) {
      await cleanupNewImages(newUrls);
      throw error;
    }
  }

  function setSaving(busy) {
    state.saving = busy;
    els.saveStoryBtn.disabled = busy;
    els.saveStoryText.textContent = busy ? 'Сохраняем…' : 'Сохранить историю';
  }

  els.storyForm.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (state.saving) return;
    if (!validateEditor()) return;

    var title = els.storyTitle.value.trim();
    var excerpt = els.storyExcerpt.value.trim();
    var published = els.storyPublished.checked;
    var coverSrc = state.editor.cover && state.editor.cover.src ? state.editor.cover.src : null;
    var rawBlocks = state.editor.blocks.map(function (block) {
      if (block.type === 'text') return { type: 'text', text: block.text };
      return { type: 'image', src: block.src, caption: (block.caption || '').trim() };
    }).filter(function (block) {
      return block.type === 'image' || block.text.trim();
    });

    var id = state.currentStoryId || uuid();
    var existingRemote = state.currentStoryId ? state.remoteStories.find(function (story) { return story.id === state.currentStoryId; }) : null;
    var existingLocal = state.currentStoryId ? state.localDrafts.find(function (story) { return story.id === state.currentStoryId; }) : null;
    var previous = existingRemote || existingLocal || null;

    setSaving(true);
    var materialized = null;
    try {
      materialized = await materializeImages(title, coverSrc, rawBlocks);
      var now = new Date().toISOString();
      var joinedText = materialized.blocks.filter(function (block) { return block.type === 'text'; }).map(function (block) { return block.text; }).join('\n\n');
      var finalExcerpt = excerpt || deriveExcerpt(joinedText) || title;
      var slug = previous ? previous.slug : uniqueSlug(slugify(title, id.slice(0, 8)), id);
      var story = {
        id: id,
        slug: slug,
        title: title,
        excerpt: finalExcerpt,
        cover: materialized.cover,
        blocks: materialized.blocks,
        lang: detectLanguage(title + ' ' + joinedText),
        createdAt: previous ? previous.createdAt : now,
        updatedAt: now,
        publishedAt: published ? ((existingRemote && existingRemote.publishedAt) || now) : null
      };

      if (published) {
        var nextRemote = state.remoteStories.filter(function (item) { return item.id !== id; });
        nextRemote.push(story);
        nextRemote.sort(function (a, b) { return String(b.publishedAt).localeCompare(String(a.publishedAt)); });
        await commitStories(nextRemote, (existingRemote ? 'Обновлена история: «' : 'Опубликована история: «') + title + '»');
        state.remoteStories = nextRemote;
        if (existingLocal) storeLocalDrafts(state.localDrafts.filter(function (item) { return item.id !== id; }));
        await cleanupOldImages(previous);
        showToast('История опубликована в GitHub');
      } else {
        if (existingRemote) {
          var remainingRemote = state.remoteStories.filter(function (item) { return item.id !== id; });
          await commitStories(remainingRemote, 'История снята с публикации: «' + title + '»');
          state.remoteStories = remainingRemote;
        }
        storeLocalDrafts(state.localDrafts.filter(function (item) { return item.id !== id; }).concat([story]));
        await cleanupOldImages(previous);
        showToast('Черновик сохранён в этом браузере');
      }

      state.saving = false;
      setSaving(false);
      state.dirty = false;
      state.currentStoryId = null;
      state.editor = null;
      renderDashboard();
      showView('dashboard');
    } catch (error) {
      state.saving = false;
      setSaving(false);
      if (materialized && materialized.newUrls && materialized.newUrls.length) await cleanupNewImages(materialized.newUrls);
      if (error.status === 401) {
        forgetSession();
        showAuth(error.message || 'Сессия истекла. Войдите снова.');
      } else {
        showFormError(error.message || 'Не удалось сохранить историю.', 'bottom');
        showToast('Не удалось сохранить историю', 'error');
      }
    }
  });

  /* ---------------------------------------------------------------------- */
  /* Delete dialog                                                          */
  /* ---------------------------------------------------------------------- */
  function openDeleteDialog(story) {
    var isRemote = state.remoteStories.some(function (item) { return item.id === story.id; });
    state.pendingDelete = story;
    state.pendingDeleteIsRemote = isRemote;
    els.deleteText.textContent = isRemote
      ? '«' + story.title + '» будет удалена с сайта после коммита в GitHub. Неиспользуемые фотографии также будут удалены. Это действие нельзя отменить.'
      : 'Локальный черновик «' + story.title + '» будет удалён из этого браузера. Это действие нельзя отменить.';
    els.deleteDialog.showModal();
    document.body.classList.add('modal-open');
    els.deleteCancel.focus({ preventScroll: true });
  }

  function closeDeleteDialog() {
    if (els.deleteDialog.open) els.deleteDialog.close();
  }

  els.deleteCancel.addEventListener('click', closeDeleteDialog);
  els.deleteDialog.addEventListener('close', function () {
    document.body.classList.remove('modal-open');
    state.pendingDelete = null;
    state.pendingDeleteIsRemote = false;
  });
  els.deleteDialog.addEventListener('click', function (event) {
    if (event.target !== els.deleteDialog) return;
    var rect = els.deleteDialog.getBoundingClientRect();
    var inside = event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
    if (!inside) closeDeleteDialog();
  });
  els.deleteConfirm.addEventListener('click', async function () {
    var story = state.pendingDelete;
    if (!story || state.busy) return;
    state.busy = true;
    els.deleteConfirm.disabled = true;
    try {
      if (state.pendingDeleteIsRemote) {
        var nextRemote = state.remoteStories.filter(function (item) { return item.id !== story.id; });
        await commitStories(nextRemote, 'Удалена история: «' + story.title + '»');
        state.remoteStories = nextRemote;
        await cleanupOldImages(story);
        showToast('История удалена из GitHub');
      } else {
        var local = state.localDrafts.find(function (item) { return item.id === story.id; }) || story;
        storeLocalDrafts(state.localDrafts.filter(function (item) { return item.id !== story.id; }));
        await cleanupOldImages(local);
        showToast('Черновик удалён');
      }
      closeDeleteDialog();
      renderDashboard();
      showView('dashboard');
    } catch (error) {
      if (error.status === 401) {
        closeDeleteDialog();
        forgetSession();
        state.authenticated = false;
        state.remoteStories = [];
        state.localDrafts = loadLocalDrafts();
        showAuth(error.message || 'Сессия истекла. Войдите снова.');
      } else {
        showToast(error.message || 'Не удалось удалить историю', 'error');
      }
    } finally {
      state.busy = false;
      els.deleteConfirm.disabled = false;
    }
  });

  /* ---------------------------------------------------------------------- */
  /* Boot                                                                   */
  /* ---------------------------------------------------------------------- */
  async function boot() {
    updateThemeUI();
    state.localDrafts = loadLocalDrafts();
    var storedToken = '';
    try { storedToken = window.sessionStorage.getItem(TOKEN_KEY) || ''; } catch (error) {}
    if (!API_BASE) {
      showAuth('Не настроен адрес API. Впишите адрес вашего Cloudflare Worker в js/config.js (apiBase).');
      return;
    }
    if (!storedToken) { showAuth(''); return; }
    state.token = storedToken;
    try {
      await signInWithPassword('', '', { restore: true });
    } catch (error) {
      showAuth(error.message || 'Не удалось восстановить вход.');
    }
  }

  boot();
})();
