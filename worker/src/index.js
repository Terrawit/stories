/*
 * «Истории.» — API для админки на Cloudflare Workers.
 *
 * Worker проверяет логин и пароль владельца и только после этого проксирует
 * запросы к GitHub Contents API. GitHub-токен и пароль хранятся в секретах
 * Worker и никогда не попадают в статический сайт или браузер посетителя.
 *
 * Маршруты:
 *   POST   /api/login             { username, password } → { token, username, expiresAt }
 *   GET    /api/session           → { username, expiresAt }
 *   GET    /api/stories           → { stories, sha }
 *   PUT    /api/stories           { stories, sha?, message } → { sha }
 *   POST   /api/uploads           { base64, ext, message } → { url }
 *   DELETE /api/uploads/<file>    → 204
 */

const JSON_TYPE = 'application/json; charset=utf-8';
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const ALLOWED_EXTENSIONS = new Set(['jpg', 'png', 'webp', 'gif']);
const MAX_UPLOAD_BASE64 = 12 * 1024 * 1024;
const MAX_STORIES_CHARS = 2 * 1024 * 1024;

class HttpError extends Error {
  constructor(status, message, githubStatus) {
    super(message);
    this.status = status;
    this.githubStatus = githubStatus || 0;
  }
}

function jsonResponse(status, payload, baseHeaders) {
  const headers = new Headers(baseHeaders || {});
  headers.set('Content-Type', JSON_TYPE);
  headers.set('Cache-Control', 'no-store');
  headers.set('X-Content-Type-Options', 'nosniff');
  return new Response(JSON.stringify(payload), { status: status, headers: headers });
}

function noContentResponse(baseHeaders) {
  const headers = new Headers(baseHeaders || {});
  headers.set('Cache-Control', 'no-store');
  headers.set('X-Content-Type-Options', 'nosniff');
  return new Response(null, { status: 204, headers: headers });
}

function corsInfo(env, request) {
  const origin = request.headers.get('Origin') || '';
  const allowedOrigins = String(env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((item) => item.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  const allowed = !origin || allowedOrigins.includes(origin);
  const headers = new Headers();
  if (origin && allowed) {
    headers.set('Access-Control-Allow-Origin', origin);
    headers.set('Vary', 'Origin');
    headers.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    headers.set('Access-Control-Max-Age', '86400');
  }
  return { origin: origin, allowed: allowed, headers: headers };
}

function bytesToBase64Url(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(text) {
  let value = String(text).replace(/-/g, '+').replace(/_/g, '/');
  while (value.length % 4) value += '=';
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function bytesToBase64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

function base64ToBytes(base64) {
  const binary = atob(String(base64).replace(/\s+/g, ''));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function encodeText(text) { return bytesToBase64(encoder.encode(text)); }
function decodeText(base64) { return decoder.decode(base64ToBytes(base64)); }

async function safeEqual(a, b) {
  const [first, second] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(String(a))),
    crypto.subtle.digest('SHA-256', encoder.encode(String(b)))
  ]);
  const left = new Uint8Array(first);
  const right = new Uint8Array(second);
  let difference = 0;
  for (let i = 0; i < left.length; i += 1) difference |= left[i] ^ right[i];
  return difference === 0;
}

function requireConfigured(env) {
  const required = ['ADMIN_LOGIN', 'ADMIN_PASSWORD', 'SESSION_SECRET', 'ALLOWED_ORIGINS', 'GITHUB_OWNER', 'GITHUB_REPO', 'GITHUB_TOKEN'];
  const missing = required.filter((key) => !String(env[key] || '').trim());
  if (missing.length) {
    throw new HttpError(500, 'Worker не настроен: задайте ' + missing.join(', ') + '.');
  }
  if (String(env.SESSION_SECRET).length < 16) {
    throw new HttpError(500, 'Worker не настроен: SESSION_SECRET должен быть длинной случайной строкой (минимум 16 символов).');
  }
}

function ttlHours(env) {
  const value = Number(env.SESSION_TTL_HOURS || 12);
  if (!Number.isFinite(value) || value < 1) return 12;
  return Math.min(value, 168);
}

function branchName(env) { return String(env.GITHUB_BRANCH || 'main').trim() || 'main'; }
function dataPath(env) { return String(env.GITHUB_DATA_PATH || 'data/stories.json').replace(/^\/+/, ''); }
function uploadDir(env) { return String(env.GITHUB_UPLOAD_DIR || 'assets/uploads').replace(/^\/+|\/+$/g, ''); }

async function sessionKey(env) {
  return crypto.subtle.importKey('raw', encoder.encode(String(env.SESSION_SECRET)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

async function createSession(env) {
  const now = Math.floor(Date.now() / 1000);
  const ttl = Math.round(ttlHours(env) * 3600);
  const payload = { sub: String(env.ADMIN_LOGIN), iat: now, exp: now + ttl };
  const body = bytesToBase64Url(encoder.encode(JSON.stringify(payload)));
  const signature = await crypto.subtle.sign('HMAC', await sessionKey(env), encoder.encode(body));
  return { token: body + '.' + bytesToBase64Url(new Uint8Array(signature)), expiresAt: payload.exp * 1000 };
}

async function verifySessionToken(env, token) {
  try {
    const parts = String(token || '').split('.');
    if (parts.length !== 2) return null;
    const payloadBytes = base64UrlToBytes(parts[0]);
    const signatureBytes = base64UrlToBytes(parts[1]);
    const valid = await crypto.subtle.verify('HMAC', await sessionKey(env), signatureBytes, encoder.encode(parts[0]));
    if (!valid) return null;
    const payload = JSON.parse(decoder.decode(payloadBytes));
    if (!payload || payload.sub !== String(env.ADMIN_LOGIN)) return null;
    if (typeof payload.exp !== 'number' || payload.exp * 1000 <= Date.now()) return null;
    return payload;
  } catch (error) {
    return null;
  }
}

function bearerToken(request) {
  const header = request.headers.get('Authorization') || '';
  const match = /^Bearer\s+(.+)$/i.exec(header);
  return match ? match[1].trim() : '';
}

async function requireSession(request, env) {
  const token = bearerToken(request);
  if (!token) throw new HttpError(401, 'Нужно войти в админку.');
  const payload = await verifySessionToken(env, token);
  if (!payload) throw new HttpError(401, 'Сессия истекла или недействительна. Войдите снова.');
  return payload;
}

async function readJson(request, maxChars) {
  const declared = Number(request.headers.get('Content-Length') || 0);
  if (declared > maxChars) throw new HttpError(413, 'Слишком большой запрос.');
  const text = await request.text();
  if (text.length > maxChars) throw new HttpError(413, 'Слишком большой запрос.');
  try { return JSON.parse(text || '{}'); }
  catch (error) { throw new HttpError(400, 'Некорректный JSON в запросе.'); }
}

/* ---------------------------------------------------------------------- */
/* GitHub Contents API                                                    */
/* ---------------------------------------------------------------------- */
function githubRepositoryPath(env) {
  return '/repos/' + encodeURIComponent(env.GITHUB_OWNER) + '/' + encodeURIComponent(env.GITHUB_REPO);
}

function githubContentsPath(env, filePath) {
  return githubRepositoryPath(env) + '/contents/' + String(filePath).split('/').map(encodeURIComponent).join('/');
}

function githubError(status, data) {
  if (status === 401) return new HttpError(502, 'GitHub не принял токен из настроек Worker. Проверьте секрет GITHUB_TOKEN.', status);
  if (status === 403) return new HttpError(502, 'GitHub запретил действие. Проверьте право Contents: Read and write у токена и лимиты запросов.', status);
  if (status === 404) return new HttpError(502, 'Репозиторий, ветка или файл не найдены. Проверьте настройки Worker: GITHUB_OWNER, GITHUB_REPO, GITHUB_BRANCH.', status);
  if (status === 409 || status === 422) return new HttpError(409, 'Файл историй уже изменился. Обновите данные и повторите сохранение.', status);
  if (status === 429) return new HttpError(503, 'GitHub временно ограничил запросы. Попробуйте чуть позже.', status);
  return new HttpError(502, 'GitHub ответил ошибкой ' + status + '. Попробуйте ещё раз.', status);
}

async function githubRequest(env, apiPath, options) {
  const settings = options || {};
  const headers = new Headers();
  headers.set('Accept', 'application/vnd.github+json');
  headers.set('Authorization', 'Bearer ' + env.GITHUB_TOKEN);
  headers.set('X-GitHub-Api-Version', '2022-11-28');
  headers.set('User-Agent', 'stories-admin-worker');
  if (settings.body !== undefined) headers.set('Content-Type', 'application/json');

  let response;
  try {
    response = await fetch('https://api.github.com' + apiPath, {
      method: settings.method || 'GET',
      headers: headers,
      body: settings.body !== undefined ? JSON.stringify(settings.body) : undefined
    });
  } catch (error) {
    throw new HttpError(502, 'Нет связи с GitHub. Попробуйте чуть позже.', 0);
  }

  let data = null;
  try { data = await response.json(); } catch (error) {}
  if (!response.ok) throw githubError(response.status, data);
  return data;
}

async function getRepositoryFile(env, filePath) {
  try {
    return await githubRequest(env, githubContentsPath(env, filePath) + '?ref=' + encodeURIComponent(branchName(env)));
  } catch (error) {
    if (error.githubStatus === 404) return null;
    throw error;
  }
}

async function readStories(env) {
  const file = await getRepositoryFile(env, dataPath(env));
  if (!file) return { stories: [], sha: null };
  let payload;
  try { payload = JSON.parse(decodeText(file.content)); }
  catch (error) { throw new HttpError(502, 'Файл data/stories.json в репозитории повреждён: это не JSON.'); }
  const list = Array.isArray(payload) ? payload : (payload && Array.isArray(payload.stories) ? payload.stories : null);
  if (!list) throw new HttpError(502, 'Файл data/stories.json в репозитории имеет неверный формат.');
  return { stories: list, sha: file.sha };
}

function cleanMessage(value, fallback) {
  const text = typeof value === 'string' ? value.trim() : '';
  return (text || fallback).slice(0, 200);
}

/* ---------------------------------------------------------------------- */
/* Route handlers                                                         */
/* ---------------------------------------------------------------------- */
async function handleLogin(request, env, baseHeaders) {
  requireConfigured(env);
  const body = await readJson(request, 8192);
  const username = typeof body.username === 'string' ? body.username.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const loginOk = await safeEqual(username, env.ADMIN_LOGIN);
  const passwordOk = await safeEqual(password, env.ADMIN_PASSWORD);
  if (!loginOk || !passwordOk) {
    await new Promise((resolve) => setTimeout(resolve, 650));
    throw new HttpError(401, 'Неверный логин или пароль.');
  }
  const session = await createSession(env);
  return jsonResponse(200, { token: session.token, username: String(env.ADMIN_LOGIN), expiresAt: session.expiresAt }, baseHeaders);
}

async function handleSession(request, env, baseHeaders) {
  requireConfigured(env);
  const payload = await requireSession(request, env);
  return jsonResponse(200, { username: payload.sub, expiresAt: payload.exp * 1000 }, baseHeaders);
}

async function handleStoriesGet(request, env, baseHeaders) {
  requireConfigured(env);
  await requireSession(request, env);
  const remote = await readStories(env);
  return jsonResponse(200, remote, baseHeaders);
}

async function handleStoriesPut(request, env, baseHeaders) {
  requireConfigured(env);
  await requireSession(request, env);
  const body = await readJson(request, 8 * 1024 * 1024);
  if (!Array.isArray(body.stories)) throw new HttpError(400, 'Некорректный список историй.');
  if (body.stories.length > 500) throw new HttpError(400, 'Слишком много историй в одном файле.');
  let text;
  try { text = JSON.stringify(body.stories, null, 2) + '\n'; }
  catch (error) { throw new HttpError(400, 'Не удалось сохранить истории: неверные данные.'); }
  if (text.length > MAX_STORIES_CHARS) throw new HttpError(413, 'Файл историй получился слишком большим.');

  const putBody = {
    message: cleanMessage(body.message, 'Обновление историй'),
    content: encodeText(text),
    branch: branchName(env)
  };
  if (typeof body.sha === 'string' && body.sha) putBody.sha = body.sha;

  const result = await githubRequest(env, githubContentsPath(env, dataPath(env)), { method: 'PUT', body: putBody });
  if (!result || !result.content || !result.content.sha) throw new HttpError(502, 'GitHub не вернул подтверждение сохранения файла историй.');
  return jsonResponse(200, { sha: result.content.sha }, baseHeaders);
}

async function handleUpload(request, env, baseHeaders) {
  requireConfigured(env);
  await requireSession(request, env);
  const body = await readJson(request, 16 * 1024 * 1024);
  const ext = String(body.ext || '').toLowerCase();
  const base64 = typeof body.base64 === 'string' ? body.base64.replace(/\s+/g, '') : '';
  if (!ALLOWED_EXTENSIONS.has(ext)) throw new HttpError(400, 'Поддерживаются только JPG, PNG, WebP и GIF.');
  if (!base64 || base64.length > MAX_UPLOAD_BASE64) throw new HttpError(413, 'Фотография слишком большая для загрузки.');
  if (base64.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) throw new HttpError(400, 'Фотография повреждена или имеет неверный формат.');

  const filename = crypto.randomUUID() + '.' + ext;
  const filePath = uploadDir(env) + '/' + filename;
  const result = await githubRequest(env, githubContentsPath(env, filePath), {
    method: 'PUT',
    body: {
      message: cleanMessage(body.message, 'Добавлено изображение: ' + filename),
      content: base64,
      branch: branchName(env)
    }
  });
  if (!result || !result.content || !result.content.sha) throw new HttpError(502, 'GitHub не подтвердил загрузку фотографии.');
  return jsonResponse(201, { url: filePath, sha: result.content.sha }, baseHeaders);
}

async function handleUploadDelete(request, env, baseHeaders, filename) {
  requireConfigured(env);
  await requireSession(request, env);
  if (!/^[A-Za-z0-9-]+\.(jpg|png|webp|gif)$/.test(filename)) throw new HttpError(400, 'Некорректное имя файла.');
  const filePath = uploadDir(env) + '/' + filename;
  const file = await getRepositoryFile(env, filePath);
  if (!file) return noContentResponse(baseHeaders);
  await githubRequest(env, githubContentsPath(env, filePath), {
    method: 'DELETE',
    body: { message: 'Удалено неиспользуемое изображение', sha: file.sha, branch: branchName(env) }
  });
  return noContentResponse(baseHeaders);
}

/* ---------------------------------------------------------------------- */
/* Entry point                                                            */
/* ---------------------------------------------------------------------- */
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const method = request.method.toUpperCase();
    const cors = corsInfo(env, request);
    if (!cors.allowed) {
      return jsonResponse(403, { error: 'Этот адрес сайта не разрешён в настройках Worker (ALLOWED_ORIGINS).' }, new Headers());
    }
    if (method === 'OPTIONS') return noContentResponse(cors.headers);

    try {
      requireConfigured(env);
      if (url.pathname === '/' && method === 'GET') {
        return jsonResponse(200, { ok: true, service: 'stories-admin' }, cors.headers);
      }
      if (url.pathname === '/api/login' && method === 'POST') return await handleLogin(request, env, cors.headers);
      if (url.pathname === '/api/session' && method === 'GET') return await handleSession(request, env, cors.headers);
      if (url.pathname === '/api/stories' && method === 'GET') return await handleStoriesGet(request, env, cors.headers);
      if (url.pathname === '/api/stories' && method === 'PUT') return await handleStoriesPut(request, env, cors.headers);
      if (url.pathname === '/api/uploads' && method === 'POST') return await handleUpload(request, env, cors.headers);
      if (url.pathname.startsWith('/api/uploads/') && method === 'DELETE') {
        let filename;
        try { filename = decodeURIComponent(url.pathname.slice('/api/uploads/'.length)); }
        catch (error) { throw new HttpError(400, 'Некорректное имя файла.'); }
        return await handleUploadDelete(request, env, cors.headers, filename);
      }
      return jsonResponse(404, { error: 'Метод API не найден.' }, cors.headers);
    } catch (error) {
      if (error instanceof HttpError) return jsonResponse(error.status, { error: error.message }, cors.headers);
      return jsonResponse(500, { error: 'Внутренняя ошибка Worker. Попробуйте ещё раз.' }, cors.headers);
    }
  }
};
