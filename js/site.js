/* ==========================================================================
   «Истории.» — публичная часть: язык, тема, меню, тёмная лента и чтение
   ========================================================================== */
(function () {
  'use strict';

  var root = document.documentElement;
  var THEME_KEY = 'stories-theme-v2';
  var LANG_KEY = 'stories-lang';
  var PAGE = document.body.dataset.page || 'home';

  var translations = {
    ru: {
      metaTitle: 'Истории — личный журнал текстов и фотографий',
      metaDescription: 'Личный журнал историй с фотографиями. Рассказы о путешествиях, людях и моментах, которые хочется сохранить.',
      skip: 'Перейти к содержанию',
      brandWord: 'Истории',
      brandAria: 'Истории — на главную',
      navLabel: 'Основная навигация',
      mobileNavLabel: 'Мобильная навигация',
      navFeed: 'Лента',
      navStories: 'Все истории',
      navAbout: 'О журнале',
      navAdmin: 'Вход для автора',
      headerAdmin: 'Админка',
      langLabel: 'Язык сайта',
      themeLabel: 'Тёмная тема',
      menuOpen: 'Открыть меню',
      menuClose: 'Закрыть меню',
      introKicker: 'Личный журнал текстов и фотографий',
      introTitle: 'Истории, которые',
      introTitleAccent: 'остаются.',
      heroLead: 'Тексты и кадры о том, что важно замечать. Без бесконечной ленты и лишнего шума — только истории, к которым хочется возвращаться.',
      freshTitle: 'Свежая история',
      freshMeta: 'Личный журнал',
      freshEmptyTitle: 'Пока нет опубликованных историй',
      freshEmptyText: 'Добавьте первую историю в админке — она сразу появится здесь.',
      freshEmptyCta: 'Добавить историю',
      recentTitle: 'Последние публикации',
      recentEmpty: 'Следующие истории появятся здесь.',
      featureRead: 'Читать историю',
      readStoryAria: 'Читать историю: ',
      cardReadAria: 'Открыть историю: ',
      readTime: 'мин чтения',
      minShort: 'мин',
      storiesPanelTitle: 'Сейчас в журнале',
      storiesIntro: 'Новые истории — сверху. Выбирайте любую и устраивайтесь поудобнее.',
      storiesLoading: 'Загружаем истории…',
      storiesEmptyTitle: 'Пока тихо.',
      storiesEmptyText: 'Здесь появится первая история, как только вы её опубликуете.',
      storiesEmptyCta: 'Добавить первую историю',
      storiesErrorTitle: 'Не удалось загрузить истории',
      storiesErrorText: 'Не удалось загрузить истории. Проверьте соединение и попробуйте ещё раз.',
      retry: 'Попробовать снова',
      aboutKicker: 'О журнале',
      aboutHeading: 'Тексты, кадры и пауза.',
      aboutP1: '«Истории.» — личный журнал для рассказов, которые хочется сохранить. Без бесконечной ленты и лишнего шума: только текст, фотографии и немного времени на себя.',
      aboutTag1: 'Текст',
      aboutTag2: 'Фото',
      aboutTag3: 'Пауза',
      footerTagline: 'Тексты и кадры, которые хочется сохранить.',
      footerRights: '© {year} Истории.',
      footerAdmin: 'Вход для автора',
      backToTop: 'Наверх',
      readerLoading: 'Загружаем историю…',
      readerBack: 'Все истории',
      readerAll: 'Все истории',
      readerEnd: 'Конец истории',
      readerErrorKicker: 'Ошибка',
      readerNotFoundTitle: 'История не найдена',
      readerNotFoundText: 'Возможно, её ещё не опубликовали или ссылка устарела.',
      readerErrorTitle: 'Не удалось открыть историю',
      readerErrorText: 'Не удалось загрузить историю. Проверьте соединение и попробуйте ещё раз.',
      readerBackHome: 'На главную'
    },

    en: {
      metaTitle: 'Stories — a personal journal of words and pictures',
      metaDescription: 'A personal journal of stories and photographs. Read about journeys, people and moments worth keeping.',
      skip: 'Skip to content',
      brandWord: 'Stories',
      brandAria: 'Stories — home',
      navLabel: 'Primary navigation',
      mobileNavLabel: 'Mobile navigation',
      navFeed: 'Feed',
      navStories: 'All stories',
      navAbout: 'About',
      navAdmin: 'Author login',
      headerAdmin: 'Admin',
      langLabel: 'Site language',
      themeLabel: 'Dark theme',
      menuOpen: 'Open menu',
      menuClose: 'Close menu',
      introKicker: 'A personal journal of words and pictures',
      introTitle: 'Stories that',
      introTitleAccent: 'stay.',
      heroLead: 'Words and photographs about the things worth noticing. No endless feed, no noise — just stories you’ll want to come back to.',
      freshTitle: 'Fresh story',
      freshMeta: 'Personal journal',
      freshEmptyTitle: 'No published stories yet',
      freshEmptyText: 'Add your first story in the admin panel — it will appear here right away.',
      freshEmptyCta: 'Add a story',
      recentTitle: 'Latest posts',
      recentEmpty: 'The next stories will appear here.',
      featureRead: 'Read the story',
      readStoryAria: 'Read the story: ',
      cardReadAria: 'Open the story: ',
      readTime: 'min read',
      minShort: 'min',
      storiesPanelTitle: 'Now in the journal',
      storiesIntro: 'The newest stories come first. Pick one and make yourself comfortable.',
      storiesLoading: 'Loading stories…',
      storiesEmptyTitle: 'Quiet for now.',
      storiesEmptyText: 'The first story will appear here as soon as you publish it.',
      storiesEmptyCta: 'Add the first story',
      storiesErrorTitle: 'Couldn’t load the stories',
      storiesErrorText: 'Couldn’t load stories. Check your connection and try again.',
      retry: 'Try again',
      aboutKicker: 'About',
      aboutHeading: 'Words, pictures and pause.',
      aboutP1: 'A personal journal for tales worth keeping. No endless feed, no extra noise: just words, photographs and a little time for yourself.',
      aboutTag1: 'Words',
      aboutTag2: 'Pictures',
      aboutTag3: 'Pause',
      footerTagline: 'Words and pictures worth keeping.',
      footerRights: '© {year} Stories.',
      footerAdmin: 'Author login',
      backToTop: 'Back to top',
      readerLoading: 'Loading story…',
      readerBack: 'All stories',
      readerAll: 'All stories',
      readerEnd: 'End of story',
      readerErrorKicker: 'Oops',
      readerNotFoundTitle: 'Story not found',
      readerNotFoundText: 'It may not be published yet, or the link is out of date.',
      readerErrorTitle: 'Couldn’t open the story',
      readerErrorText: 'Couldn’t load this story. Check your connection and try again.',
      readerBackHome: 'Back to home'
    }
  };

  var currentLang = root.lang === 'en' ? 'en' : 'ru';
  var currentTheme = root.dataset.theme === 'light' ? 'light' : 'dark';
  var storiesState = 'loading';
  var stories = [];
  var readerState = 'loading';
  var readerErrorKind = 'notFound';
  var currentStory = null;
  var storiesRequestId = 0;
  var storyRequestId = 0;
  var storiesPromise = null;

  var reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  var langButtons = Array.prototype.slice.call(document.querySelectorAll('.lang-switch__btn'));
  var themeToggle = document.getElementById('theme-toggle');
  var menuToggle = document.getElementById('menu-toggle');
  var mobileNav = document.getElementById('mobile-nav');
  var siteHeader = document.getElementById('site-header');

  /* ---------------------------------------------------------------------- */
  /* Helpers                                                                */
  /* ---------------------------------------------------------------------- */
  function readStorage(key) {
    try { return window.localStorage.getItem(key); } catch (error) { return null; }
  }

  function writeStorage(key, value) {
    try { window.localStorage.setItem(key, value); } catch (error) {}
  }

  function dict() {
    return translations[currentLang];
  }

  function t(key) {
    var value = dict()[key];
    return typeof value === 'string' ? value : key;
  }

  function formatCopy(value) {
    return value.replace('{year}', String(new Date().getFullYear()));
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  var STAR_PATH = 'M12 0l2.5 9.5L24 12l-9.5 2.5L12 24l-2.5-9.5L0 12l9.5-2.5L12 0z';
  var RIGHT_PATH = 'M5 12h14M13 6l6 6-6 6';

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

  function setMeta(attr, name, content) {
    var node = document.querySelector('meta[' + attr + '="' + name + '"]');
    if (node && typeof content === 'string') node.setAttribute('content', content);
  }

  function parseDate(iso) {
    var date = new Date(iso);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  function formatDate(iso, lang) {
    var date = parseDate(iso);
    if (!date) return '';
    try {
      return new Intl.DateTimeFormat(lang === 'ru' ? 'ru-RU' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
        .format(date).replace(/\s*г\.$/, '');
    } catch (error) {
      return date.toLocaleDateString();
    }
  }

  function formatShortDate(iso, lang) {
    var date = parseDate(iso);
    if (!date) return '';
    try {
      return new Intl.DateTimeFormat(lang === 'ru' ? 'ru-RU' : 'en-GB', { day: 'numeric', month: 'long' }).format(date);
    } catch (error) {
      return date.toLocaleDateString();
    }
  }

  function formatReadTime(minutes) {
    var value = Number.isFinite(Number(minutes)) ? Math.max(1, Math.round(Number(minutes))) : 1;
    return value + ' ' + t('readTime');
  }

  function formatStoriesCount(count) {
    if (currentLang === 'ru') {
      var mod10 = count % 10;
      var mod100 = count % 100;
      var word = 'историй';
      if (mod10 === 1 && mod100 !== 11) word = 'история';
      else if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) word = 'истории';
      return count + ' ' + word;
    }
    return count + (count === 1 ? ' story' : ' stories');
  }

  function wordCountOf(story) {
    var words = 0;
    (Array.isArray(story.blocks) ? story.blocks : []).forEach(function (block) {
      if (block.type !== 'text') return;
      var matched = String(block.text || '').trim().match(/\S+/g);
      if (matched) words += matched.length;
    });
    return words;
  }

  function normalizeStory(raw) {
    if (!raw || typeof raw !== 'object' || !raw.slug || typeof raw.title !== 'string') return null;
    var blocks = Array.isArray(raw.blocks) ? raw.blocks : [];
    var words = wordCountOf(raw);
    return Object.assign({}, raw, {
      excerpt: typeof raw.excerpt === 'string' ? raw.excerpt : '',
      blocks: blocks,
      cover: raw.cover && raw.cover.url ? raw.cover : null,
      lang: raw.lang === 'en' ? 'en' : 'ru',
      wordCount: words,
      readingMinutes: Math.max(1, Math.round(words / 180))
    });
  }

  function fetchPublishedStories(force) {
    if (!force && storiesPromise) return storiesPromise;
    storiesPromise = fetch('data/stories.json?ts=' + Date.now(), {
      cache: 'no-store',
      headers: { Accept: 'application/json' }
    }).then(function (response) {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return response.json();
    }).then(function (payload) {
      var list = Array.isArray(payload) ? payload : (payload && Array.isArray(payload.stories) ? payload.stories : null);
      if (!list) throw new Error('Некорректный data/stories.json');
      return list.map(normalizeStory).filter(function (story) {
        return !!story && !!story.publishedAt;
      }).sort(function (a, b) {
        return String(b.publishedAt).localeCompare(String(a.publishedAt));
      });
    }).catch(function (error) {
      storiesPromise = null;
      throw error;
    });
    return storiesPromise;
  }

  /* ---------------------------------------------------------------------- */
  /* Theme                                                                  */
  /* ---------------------------------------------------------------------- */
  function updateThemeUI() {
    if (!themeToggle) return;
    var label = t('themeLabel');
    themeToggle.setAttribute('aria-checked', String(currentTheme === 'dark'));
    themeToggle.setAttribute('aria-label', label);
    themeToggle.setAttribute('title', label);
    var themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.setAttribute('content', currentTheme === 'dark' ? '#101114' : '#f3f3f6');
  }

  function applyTheme(theme, options) {
    if (theme !== 'dark' && theme !== 'light') return;
    var animate = !!(options && options.animate);
    var persist = !options || options.persist !== false;

    function commit() {
      currentTheme = theme;
      root.dataset.theme = theme;
      updateThemeUI();
    }

    if (animate && typeof document.startViewTransition === 'function' && !reduceMotionQuery.matches) {
      document.startViewTransition(commit);
    } else {
      commit();
    }

    if (persist) writeStorage(THEME_KEY, theme);
  }

  if (themeToggle) {
    themeToggle.addEventListener('click', function () {
      applyTheme(currentTheme === 'dark' ? 'light' : 'dark', { animate: true });
    });
  }

  /* ---------------------------------------------------------------------- */
  /* Mobile menu                                                            */
  /* ---------------------------------------------------------------------- */
  var mobileQuery = window.matchMedia('(max-width: 1100px)');

  function updateMenuLabel() {
    if (!menuToggle) return;
    var isOpen = menuToggle.getAttribute('aria-expanded') === 'true';
    menuToggle.setAttribute('aria-label', t(isOpen ? 'menuClose' : 'menuOpen'));
  }

  function setMenu(open, options) {
    if (!menuToggle || !mobileNav) return;
    if (open && !mobileQuery.matches) open = false;
    var returnFocus = !!(options && options.returnFocus);

    menuToggle.setAttribute('aria-expanded', String(open));
    mobileNav.classList.toggle('is-open', open);
    mobileNav.setAttribute('aria-hidden', String(!open));
    mobileNav.inert = !open;
    if (siteHeader) siteHeader.classList.toggle('menu-open', open);
    document.body.classList.toggle('menu-open', open);
    updateMenuLabel();

    if (open) {
      var firstLink = mobileNav.querySelector('.mobile-nav__link');
      if (firstLink) firstLink.focus({ preventScroll: true });
    } else if (returnFocus) {
      menuToggle.focus({ preventScroll: true });
    }
  }

  if (menuToggle && mobileNav) {
    menuToggle.addEventListener('click', function () {
      setMenu(menuToggle.getAttribute('aria-expanded') !== 'true');
    });

    Array.prototype.forEach.call(mobileNav.querySelectorAll('a'), function (link) {
      link.addEventListener('click', function () {
        if (menuToggle.getAttribute('aria-expanded') === 'true') setMenu(false, { returnFocus: true });
      });
    });

    document.addEventListener('click', function (event) {
      if (menuToggle.getAttribute('aria-expanded') === 'true' && siteHeader && !siteHeader.contains(event.target)) setMenu(false);
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && menuToggle.getAttribute('aria-expanded') === 'true') setMenu(false, { returnFocus: true });
    });

    var handleViewportChange = function (event) {
      if (!event.matches && menuToggle.getAttribute('aria-expanded') === 'true') setMenu(false);
    };
    if (typeof mobileQuery.addEventListener === 'function') mobileQuery.addEventListener('change', handleViewportChange);
    else if (typeof mobileQuery.addListener === 'function') mobileQuery.addListener(handleViewportChange);
  }

  /* ---------------------------------------------------------------------- */
  /* Language & metadata                                                    */
  /* ---------------------------------------------------------------------- */
  function updateDocumentMeta() {
    var title = t('metaTitle');
    var description = t('metaDescription');

    if (PAGE === 'story') {
      if (readerState === 'ready' && currentStory) {
        title = currentStory.title + ' — ' + t('brandWord');
        description = currentStory.excerpt || description;
      } else if (readerState === 'error-notfound') {
        title = t('readerNotFoundTitle') + ' — ' + t('brandWord');
        description = t('readerNotFoundText');
      } else if (readerState === 'error-network') {
        title = t('readerErrorTitle') + ' — ' + t('brandWord');
        description = t('readerErrorText');
      } else {
        title = t('readerLoading') + ' — ' + t('brandWord');
        description = t('metaDescription');
      }
    }

    document.title = title;
    setMeta('name', 'description', description);
    setMeta('property', 'og:title', title);
    setMeta('property', 'og:description', description);
  }

  function applyStaticTranslations() {
    var d = dict();
    Array.prototype.forEach.call(document.querySelectorAll('[data-i18n]'), function (node) {
      var value = d[node.dataset.i18n];
      if (typeof value === 'string') node.textContent = formatCopy(value);
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-i18n-aria]'), function (node) {
      var value = d[node.dataset.i18nAria];
      if (typeof value === 'string') node.setAttribute('aria-label', formatCopy(value));
    });
  }

  function setLanguage(lang, options) {
    if (lang !== 'ru' && lang !== 'en') return;
    currentLang = lang;
    root.lang = lang;

    applyStaticTranslations();
    langButtons.forEach(function (button) {
      button.setAttribute('aria-pressed', String(button.dataset.lang === lang));
    });
    updateThemeUI();
    updateMenuLabel();

    if (PAGE === 'home') renderHome();
    else if (PAGE === 'story') refreshStoryLanguage();

    updateDocumentMeta();
    if (!options || options.persist !== false) writeStorage(LANG_KEY, lang);
  }

  langButtons.forEach(function (button) {
    button.addEventListener('click', function () {
      if (button.dataset.lang !== currentLang) setLanguage(button.dataset.lang);
    });
  });

  /* ---------------------------------------------------------------------- */
  /* Home: тёмная лента-каталог                                              */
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
    var spark = createSvg(STAR_PATH, 'story-cover__spark');
    var arc = el('span', 'story-cover__arc');
    var first = Array.from(String(story.title || 'И').trim())[0] || 'И';
    var initial = el('span', 'story-cover__initial', first.toUpperCase());
    wrap.append(spark, arc, initial);
    return wrap;
  }

  function buildCover(story, eager) {
    if (story.cover && story.cover.url) {
      var img = document.createElement('img');
      img.src = story.cover.url;
      img.alt = story.cover.alt || story.title;
      img.loading = eager ? 'eager' : 'lazy';
      img.decoding = 'async';
      return img;
    }
    return buildFallbackCover(story);
  }

  function buildMetaRow(story) {
    var meta = el('div', 'meta-row');
    var time = el('time', '', formatShortDate(story.publishedAt, currentLang));
    time.setAttribute('datetime', story.publishedAt || '');
    meta.append(time, el('span', 'meta-dot'), el('span', '', formatReadTime(story.readingMinutes)));
    return meta;
  }

  function createFreshSkeleton() {
    var wrapper = el('div', 'fresh-skeleton');
    wrapper.setAttribute('aria-hidden', 'true');
    wrapper.innerHTML = '<div class="fresh-skeleton__feature"><div class="sk fresh-skeleton__cover"></div><div class="fresh-skeleton__lines"><span class="sk"></span><span class="sk"></span><span class="sk"></span><span class="sk"></span><span class="sk"></span><span class="sk"></span></div></div><div class="fresh-skeleton__rows"><div class="fresh-skeleton__row"><span class="sk"></span><span class="sk"></span><span class="sk"></span></div><div class="fresh-skeleton__row"><span class="sk"></span><span class="sk"></span><span class="sk"></span></div><div class="fresh-skeleton__row"><span class="sk"></span><span class="sk"></span><span class="sk"></span></div><div class="fresh-skeleton__row"><span class="sk"></span><span class="sk"></span><span class="sk"></span></div></div>';
    return wrapper;
  }

  function buildFreshEmpty() {
    var wrap = el('div', 'fresh-empty');
    var icon = el('span', 'fresh-empty__icon');
    icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 5.5c2.7-.7 5.3-.4 8 1.6 2.7-2 5.3-2.3 8-1.6v12.6c-2.7-.7-5.3-.4-8 1.6-2.7-2-5.3-2.3-8-1.6Z"/><path d="M12 7.1v12.6"/></svg>';
    var link = el('a', 'btn btn--accent');
    link.href = 'admin.html';
    var arrow = el('span', 'btn__icon');
    arrow.setAttribute('aria-hidden', 'true');
    arrow.append(createSvg(RIGHT_PATH));
    link.append(el('span', '', t('freshEmptyCta')), arrow);
    wrap.append(icon, el('h3', 'fresh-empty__title', t('freshEmptyTitle')), el('p', 'fresh-empty__text', t('freshEmptyText')), link);
    return wrap;
  }

  function buildFeatureStory(story) {
    var link = el('a', 'feature-story');
    link.href = 'story.html?slug=' + encodeURIComponent(story.slug);
    link.setAttribute('aria-label', t('readStoryAria') + story.title);

    var cover = el('div', 'feature-story__cover');
    cover.append(buildCover(story, true));

    var content = el('div', 'feature-story__content');
    var title = el('h3', 'feature-story__title', story.title);
    var excerpt = el('p', 'feature-story__excerpt', story.excerpt);
    var more = el('span', 'feature-story__more');
    more.append(el('span', '', t('featureRead')), createSvg(RIGHT_PATH));
    content.append(buildMetaRow(story), title, excerpt, more);

    link.append(cover, content);
    return link;
  }

  function buildRecentItem(story) {
    var item = el('a', 'recent-item');
    item.href = 'story.html?slug=' + encodeURIComponent(story.slug);
    item.setAttribute('aria-label', t('readStoryAria') + story.title);

    var date = el('span', 'recent-item__date', formatShortDate(story.publishedAt, currentLang));
    var thumb = el('div', 'recent-item__thumb');
    thumb.append(buildCover(story, false));

    var text = el('div', 'recent-item__text');
    text.append(el('span', 'recent-item__title', story.title), el('span', 'recent-item__meta', story.excerpt));

    var minutes = Math.max(1, Math.round(Number(story.readingMinutes) || 1));
    item.append(date, thumb, text, el('span', 'recent-item__read', minutes + ' ' + t('minShort')));
    return item;
  }

  function buildFreshContent() {
    if (!stories.length) return buildFreshEmpty();

    var layout = el('div', 'fresh-layout');
    layout.append(buildFeatureStory(stories[0]));

    var recent = el('div', 'recent-list');
    var others = stories.slice(1, 5);
    if (others.length) {
      recent.append(el('h3', 'recent-list__title', t('recentTitle')));
      others.forEach(function (story) { recent.append(buildRecentItem(story)); });
    } else {
      recent.append(el('p', 'recent-empty', t('recentEmpty')));
    }
    layout.append(recent);
    return layout;
  }

  function buildStoryTile(story, index) {
    var link = el('a', 'story-tile');
    link.href = 'story.html?slug=' + encodeURIComponent(story.slug);
    link.setAttribute('aria-label', t('cardReadAria') + story.title);
    link.style.setProperty('--i', String(Math.min(index, 8)));

    var cover = el('div', 'story-tile__cover');
    cover.append(buildCover(story, false));

    var body = el('div', 'story-tile__body');
    var title = el('h3', 'story-tile__title', story.title);
    var meta = el('div', 'story-tile__meta');
    var time = el('time', '', formatShortDate(story.publishedAt, currentLang));
    time.setAttribute('datetime', story.publishedAt || '');
    meta.append(time, el('span', 'meta-dot'), el('span', '', formatReadTime(story.readingMinutes)));
    var excerpt = el('p', 'story-tile__excerpt', story.excerpt);

    body.append(title, meta, excerpt);
    link.append(cover, body);
    return link;
  }

  function renderHome() {
    if (PAGE !== 'home') return;
    var featured = document.getElementById('featured');
    var loading = document.getElementById('storiesLoading');
    var grid = document.getElementById('storiesGrid');
    var empty = document.getElementById('emptyState');
    var error = document.getElementById('storiesError');
    var count = document.getElementById('storiesCount');
    if (!featured || !loading || !grid || !empty || !error || !count) return;

    count.textContent = formatStoriesCount(stories.length);

    if (storiesState === 'loading') {
      if (!featured.querySelector('.fresh-skeleton')) featured.replaceChildren(createFreshSkeleton());
      loading.hidden = false;
      grid.hidden = true;
      empty.hidden = true;
      error.hidden = true;
      return;
    }

    if (storiesState === 'error') {
      featured.replaceChildren(buildFreshEmpty());
      loading.hidden = true;
      grid.hidden = true;
      empty.hidden = true;
      error.hidden = false;
      return;
    }

    if (stories.length) {
      featured.replaceChildren(buildFreshContent());
      grid.replaceChildren.apply(grid, stories.map(function (story, index) { return buildStoryTile(story, index); }));
      grid.dataset.count = String(Math.min(stories.length, 3));
      grid.hidden = false;
      empty.hidden = true;
    } else {
      featured.replaceChildren(buildFreshEmpty());
      grid.replaceChildren();
      grid.hidden = true;
      empty.hidden = false;
    }
    loading.hidden = true;
    error.hidden = true;
  }

  function loadStories() {
    var requestId = ++storiesRequestId;
    storiesState = 'loading';
    renderHome();

    fetchPublishedStories(true)
      .then(function (list) {
        if (requestId !== storiesRequestId) return;
        stories = list;
        storiesState = 'ready';
        renderHome();
      })
      .catch(function () {
        if (requestId !== storiesRequestId) return;
        stories = [];
        storiesState = 'error';
        renderHome();
      });
  }

  var retryStories = document.getElementById('retryStories');
  if (retryStories) retryStories.addEventListener('click', loadStories);

  /* ---------------------------------------------------------------------- */
  /* Reader — без изменений логики, только тёмное оформление                 */
  /* ---------------------------------------------------------------------- */
  function renderStory(story) {
    var article = document.getElementById('readerArticle');
    var date = document.getElementById('readerDate');
    var readTime = document.getElementById('readerReadTime');
    var title = document.getElementById('readerTitle');
    var excerpt = document.getElementById('readerExcerpt');
    var cover = document.getElementById('readerCover');
    var coverMedia = document.getElementById('readerCoverMedia');
    var blocks = document.getElementById('readerBlocks');
    if (!article || !date || !readTime || !title || !excerpt || !cover || !coverMedia || !blocks) return;

    article.lang = story.lang === 'en' ? 'en' : 'ru';
    date.setAttribute('datetime', story.publishedAt || '');
    date.textContent = formatDate(story.publishedAt, currentLang);
    readTime.textContent = formatReadTime(story.readingMinutes);
    title.textContent = story.title;
    excerpt.textContent = story.excerpt;

    coverMedia.replaceChildren();
    if (story.cover && story.cover.url) {
      var image = document.createElement('img');
      image.src = story.cover.url;
      image.alt = story.cover.alt || story.title;
      image.decoding = 'async';
      coverMedia.append(image);
      cover.hidden = false;
    } else {
      cover.hidden = true;
    }

    blocks.replaceChildren();
    (Array.isArray(story.blocks) ? story.blocks : []).forEach(function (block) {
      if (block.type === 'text') {
        var textWrap = el('div', 'reader-block reader-block--text');
        var paragraphs = String(block.text || '').replace(/\r\n?/g, '\n').split(/\n\s*\n/);
        paragraphs.forEach(function (paragraph) {
          var value = paragraph.trim();
          if (value) textWrap.append(el('p', '', value));
        });
        if (textWrap.childNodes.length) blocks.append(textWrap);
      } else if (block.type === 'image' && block.url) {
        var figure = el('figure', 'reader-block reader-block--image');
        var img = document.createElement('img');
        img.src = block.url;
        img.alt = block.alt || block.caption || story.title;
        img.loading = 'lazy';
        img.decoding = 'async';
        figure.append(img);
        if (block.caption) figure.append(el('figcaption', '', block.caption));
        blocks.append(figure);
      }
    });
  }

  function refreshReaderMeta() {
    if (!currentStory) return;
    var date = document.getElementById('readerDate');
    var readTime = document.getElementById('readerReadTime');
    if (date) {
      date.setAttribute('datetime', currentStory.publishedAt || '');
      date.textContent = formatDate(currentStory.publishedAt, currentLang);
    }
    if (readTime) readTime.textContent = formatReadTime(currentStory.readingMinutes);
  }

  function showReaderError(kind) {
    var loading = document.getElementById('readerLoading');
    var article = document.getElementById('readerArticle');
    var error = document.getElementById('readerError');
    var kicker = document.getElementById('readerErrorKicker');
    var title = document.getElementById('readerErrorTitle');
    var text = document.getElementById('readerErrorText');
    var retry = document.getElementById('retryStory');
    if (!loading || !article || !error || !kicker || !title || !text) return;

    readerErrorKind = kind;
    readerState = kind === 'notFound' ? 'error-notfound' : 'error-network';
    currentStory = null;
    loading.hidden = true;
    article.hidden = true;
    error.hidden = false;
    kicker.textContent = t('readerErrorKicker');
    if (kind === 'notFound') {
      title.textContent = t('readerNotFoundTitle');
      text.textContent = t('readerNotFoundText');
      if (retry) retry.hidden = true;
    } else {
      title.textContent = t('readerErrorTitle');
      text.textContent = t('readerErrorText');
      if (retry) retry.hidden = false;
    }
    updateDocumentMeta();
  }

  function refreshStoryLanguage() {
    if (readerState === 'ready' && currentStory) {
      refreshReaderMeta();
      updateDocumentMeta();
    } else if (readerState === 'loading') {
      updateDocumentMeta();
    } else {
      showReaderError(readerErrorKind);
    }
  }

  function loadStory() {
    var requestId = ++storyRequestId;
    var loading = document.getElementById('readerLoading');
    var article = document.getElementById('readerArticle');
    var error = document.getElementById('readerError');
    if (!loading || !article || !error) return;

    var slug;
    try { slug = new URLSearchParams(window.location.search).get('slug'); } catch (errorSlug) {
      showReaderError('notFound');
      return;
    }
    if (!slug) {
      showReaderError('notFound');
      return;
    }

    readerState = 'loading';
    currentStory = null;
    loading.hidden = false;
    article.hidden = true;
    error.hidden = true;
    updateDocumentMeta();

    fetchPublishedStories(false)
      .then(function (list) {
        if (requestId !== storyRequestId) return;
        var found = list.find(function (story) { return story.slug === slug; });
        if (!found) {
          var missing = new Error('notFound');
          missing.code = 'notFound';
          throw missing;
        }
        currentStory = found;
        readerState = 'ready';
        renderStory(currentStory);
        loading.hidden = true;
        error.hidden = true;
        article.hidden = false;
        updateDocumentMeta();
      })
      .catch(function (errorCaught) {
        if (requestId !== storyRequestId) return;
        showReaderError(errorCaught && errorCaught.code === 'notFound' ? 'notFound' : 'network');
      });
  }

  var retryStory = document.getElementById('retryStory');
  if (retryStory) retryStory.addEventListener('click', loadStory);

  /* ---------------------------------------------------------------------- */
  /* Start                                                                  */
  /* ---------------------------------------------------------------------- */
  setMenu(false);
  setLanguage(currentLang, { persist: false });
  updateDocumentMeta();

  if (PAGE === 'home') loadStories();
  else if (PAGE === 'story') loadStory();
})();
