/* di.3D: маленький сервер для Railway. Отдаёт те же страницы, что и GitHub Pages.
   Только встроенные модули Node.js, устанавливать нечего. Запуск: node server.js

   Наружу видны лишь index.html и файлы сайта из папок ниже. Всё остальное в репозитории
   (brief.md, скрипты, README) по адресу сайта не открывается.
   Приём заявки из формы добавится сюда же, отдельной веткой для POST. */

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { pipeline } = require('node:stream');

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 3000;
const FOLDERS = ['css', 'js', 'images', 'img', 'media'];
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.mp4': 'video/mp4',
};
const TEXT = ['.html', '.css', '.js'];

/* Адрес из запроса → файл на диске, либо null, если такое отдавать нельзя */
function resolveFile(url) {
  let pathname;
  try {
    pathname = decodeURIComponent(url.split('?')[0]);
  } catch (e) {
    return null;
  }
  if (pathname === '/' || pathname === '/index.html') return path.join(ROOT, 'index.html');
  const parts = pathname.split('/').slice(1);
  if (!FOLDERS.includes(parts[0])) return null;
  if (parts.some((p) => p === '' || p.startsWith('.') || p.includes('\\') || p.includes('\0'))) return null;
  const file = path.join(ROOT, ...parts);
  return Object.hasOwn(TYPES, path.extname(file)) ? file : null;
}

/* «bytes=0-99» → { start, end }. Нужно для видео: без этого Safari его не проигрывает */
function parseRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header || '');
  if (!match || (!match[1] && !match[2])) return null;
  const start = match[1] ? Number(match[1]) : Math.max(size - Number(match[2]), 0);
  const end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  return { start, end, ok: start <= end && start < size };
}

function plain(res, status, text, headers) {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', ...headers });
  res.end(text);
}

const server = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return plain(res, 405, 'Method Not Allowed', { Allow: 'GET, HEAD' });
  }
  const file = resolveFile(req.url);
  if (!file) return plain(res, 404, 'Not Found');

  fs.stat(file, (error, stat) => {
    if (error || !stat.isFile()) return plain(res, 404, 'Not Found');

    const ext = path.extname(file);
    const gzip = TEXT.includes(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
    const etag = `W/"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;
    const headers = {
      'Content-Type': TYPES[ext],
      /* браузер каждый раз спрашивает, не изменился ли файл: после выкладки всё сразу свежее */
      'Cache-Control': 'no-cache',
      ETag: etag,
      'X-Content-Type-Options': 'nosniff',
    };
    if (TEXT.includes(ext)) headers.Vary = 'Accept-Encoding';
    else headers['Accept-Ranges'] = 'bytes';

    if (req.headers['if-none-match'] === etag) {
      res.writeHead(304, headers);
      return res.end();
    }

    let status = 200;
    let options;
    const range = TEXT.includes(ext) ? null : parseRange(req.headers.range, stat.size);
    if (range && !range.ok) {
      return plain(res, 416, 'Range Not Satisfiable', { 'Content-Range': `bytes */${stat.size}` });
    }
    if (range) {
      status = 206;
      options = { start: range.start, end: range.end };
      headers['Content-Range'] = `bytes ${range.start}-${range.end}/${stat.size}`;
      headers['Content-Length'] = range.end - range.start + 1;
    } else if (gzip) {
      headers['Content-Encoding'] = 'gzip';
    } else {
      headers['Content-Length'] = stat.size;
    }

    res.writeHead(status, headers);
    if (req.method === 'HEAD') return res.end();

    const streams = [fs.createReadStream(file, options)];
    if (gzip) streams.push(zlib.createGzip());
    /* ошибка здесь обычно значит, что посетитель закрыл страницу: ничего делать не нужно */
    pipeline(...streams, res, () => {});
  });
});

server.listen(PORT, '0.0.0.0', () => console.log(`di.3D: сервер слушает порт ${PORT}`));
