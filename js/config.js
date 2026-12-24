/*
 * Адрес API админки — Cloudflare Worker «stories-admin».
 * Пароль, GitHub-токен и SESSION_SECRET хранятся только в настройках Worker.
 */
window.STORIES_CONFIG = {
  apiBase: 'https://stories-admin.terrawit-stories.workers.dev'
};
