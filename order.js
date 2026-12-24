/* di.3D: приём заявки с сайта. Вызывается из server.js для POST /zayavka.

   Порядок: 1) проверка полей, 2) запись в таблицу leads (PostgreSQL на Railway),
   3) сообщение владельцу в Telegram. Человек видит «успех», если сработало хотя бы одно из двух
   (запись или сообщение): заявка не теряется. Ошибка только если не сработало ни то, ни другое.

   Секретов в этом файле нет. Всё берётся из переменных окружения сервиса в Railway:
     DATABASE_URL        адрес базы (Railway подставляет сам, ссылкой на сервис Postgres)
     TELEGRAM_BOT_TOKEN  ключ бота от @BotFather
     OWNER_TELEGRAM_ID   номер чата, куда бот пишет о заявках
     ALLOWED_ORIGINS     по желанию: с каких адресов принимать заявки, через запятую;
                         без неё принимаются только заявки со страницы самого сайта

   Что приходит с формы (multipart/form-data): service, idea, contact, files (до 5), t, website.
   website — приманка для роботов (человек её не видит), t — сколько миллисекунд страница открыта. */

const fs = require('node:fs');
const path = require('node:path');
const { Pool } = require('pg');

/* Список услуг: тот же, что в <select id="f-service"> на странице (и в брифе). Менять вместе. */
const SERVICES = [
  'Брелоки',
  'Фігурки',
  'Іграшки для тварин',
  'Підставки',
  'Горщики, вішалки, ключниці',
  'Друк за моєю ідеєю',
  'Для бізнесу',
];
const MAX_FILES = 5;
const MAX_TOTAL = 40 * 1024 * 1024;
const MAX_IDEA = 2000;
const MAX_CONTACT = 200;
const MIN_OPEN_MS = 1500;
const OK_FILE = /\.(jpe?g|png|webp|gif|heic|heif|pdf|stl|obj|3mf|step|stp)$/i;

/* ---------- База ---------- */
let pool = null;
let tableReady = false;

function getPool() {
  if (!process.env.DATABASE_URL) return null;
  if (!pool) {
    pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 3, connectionTimeoutMillis: 5000, query_timeout: 10000 });
    pool.on('error', (e) => console.error('база: ошибка соединения:', e.message));
  }
  return pool;
}

/* Создаёт таблицу, если её нет (CREATE TABLE IF NOT EXISTS: готовая таблица и заявки не трогаются) */
async function ensureTable() {
  if (tableReady) return;
  const db = getPool();
  if (!db) throw new Error('DATABASE_URL не задан');
  await db.query(fs.readFileSync(path.join(__dirname, 'db', 'leads.sql'), 'utf8'));
  const { rows } = await db.query('SELECT count(*)::int AS n FROM leads');
  tableReady = true;
  console.log('база: таблица leads готова, заявок в ней: ' + rows[0].n);
}

/* Вызывается при запуске сервера. Сбой не останавливает сайт: страницы отдаются, а заявку
   сервер попробует записать снова при следующей отправке. */
function init() {
  return ensureTable().catch((e) => console.error('база: не удалось подготовить таблицу:', e.message));
}

async function close() {
  if (pool) await pool.end().catch(() => {});
}

/* ---------- Telegram ---------- */
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function telegram(method, body, timeoutMs) {
  return fetch('https://api.telegram.org/bot' + process.env.TELEGRAM_BOT_TOKEN + '/' + method, {
    method: 'POST',
    body,
    signal: AbortSignal.timeout(timeoutMs),
  }).then((r) => r.json());
}

/* Возвращает { sent, filesFailed }. Ошибки не бросает: пишет в лог только причину, без данных заявки. */
async function notifyOwner(lead, files) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chat = process.env.OWNER_TELEGRAM_ID;
  if (!token || !chat) {
    console.error('Telegram: не заданы TELEGRAM_BOT_TOKEN или OWNER_TELEGRAM_ID');
    return { sent: false, filesFailed: 0 };
  }
  const text =
    '📩 <b>Нова заявка з сайту' + (lead.id ? ' №' + lead.id : '') + '</b>\n\n' +
    '<b>Що потрібно:</b> ' + esc(lead.service) + '\n\n' +
    '<b>Ідея:</b>\n' + (lead.idea ? esc(lead.idea) : '(без тексту, дивіться файли)') + '\n\n' +
    '<b>Як зв\'язатися:</b> ' + esc(lead.contact) + '\n' +
    '<b>Звідки:</b> ' + (lead.utm ? esc(lead.utm) : 'без міток') +
    (files.length ? '\n<b>Файлів:</b> ' + files.length : '');

  const message = new FormData();
  message.set('chat_id', String(chat));
  message.set('text', text);
  message.set('parse_mode', 'HTML');
  message.set('disable_web_page_preview', 'true');

  let sent;
  try {
    sent = await telegram('sendMessage', message, 30000);
  } catch (e) {
    console.error('Telegram: сообщение не отправлено:', e.name);
    return { sent: false, filesFailed: 0 };
  }
  if (!sent || !sent.ok) {
    console.error('Telegram: отказ при отправке сообщения:', sent && sent.error_code, sent && sent.description);
    return { sent: false, filesFailed: 0 };
  }

  /* Файлы идут ответом на сообщение с заявкой, по одному */
  let filesFailed = 0;
  for (const file of files) {
    const doc = new FormData();
    doc.set('chat_id', String(chat));
    doc.set('reply_parameters', JSON.stringify({ message_id: sent.result.message_id, allow_sending_without_reply: true }));
    doc.set('document', file, file.name);
    try {
      const res = await telegram('sendDocument', doc, 120000);
      if (!res || !res.ok) filesFailed += 1;
    } catch (e) {
      filesFailed += 1;
    }
  }
  return { sent: true, filesFailed };
}

/* ---------- Заявка ---------- */
const reply = (status, body) => ({ status, body });

async function handle(request) {
  const origin = request.headers.get('Origin') || '';
  const own = process.env.RAILWAY_PUBLIC_DOMAIN ? 'https://' + process.env.RAILWAY_PUBLIC_DOMAIN : '';
  const allowed = String(process.env.ALLOWED_ORIGINS || own).split(',').map((s) => s.trim()).filter(Boolean);
  if (!allowed.includes(origin)) return reply(403, { ok: false, error: 'origin' });

  let form;
  try {
    form = await request.formData();
  } catch (e) {
    return reply(400, { ok: false, error: 'bad_form' });
  }

  /* Роботы: заполнили приманку или отправили слишком быстро. Отвечаем «успех», ничего не сохраняя. */
  if (String(form.get('website') || '').trim() !== '') return reply(200, { ok: true, files_failed: 0 });
  if (!(Number(form.get('t')) >= MIN_OPEN_MS)) return reply(200, { ok: true, files_failed: 0 });

  const service = String(form.get('service') || '');
  const idea = String(form.get('idea') || '').trim().slice(0, MAX_IDEA);
  const contact = String(form.get('contact') || '').trim().slice(0, MAX_CONTACT);
  /* UTM-метки: только латиница, цифры и знаки _ - / пробел; остальное вырезаем */
  const utm = String(form.get('utm') || '').toLowerCase().replace(/[^a-z0-9_ \/-]/g, '').trim().slice(0, 120);
  const files = form.getAll('files').filter((f) => typeof f !== 'string' && f.size > 0);

  if (!SERVICES.includes(service)) return reply(400, { ok: false, error: 'service' });
  if (contact.length < 3 || (!idea && files.length === 0)) return reply(400, { ok: false, error: 'empty' });
  if (files.length > MAX_FILES) return reply(400, { ok: false, error: 'too_many_files' });
  if (files.some((f) => !OK_FILE.test(f.name))) return reply(400, { ok: false, error: 'file_type' });
  if (files.reduce((sum, f) => sum + f.size, 0) > MAX_TOTAL) return reply(413, { ok: false, error: 'too_big' });

  /* 1) запись в базу: источник «сайт» и статус «новая» ставит сама таблица. В базе только названия файлов. */
  const lead = { service, idea, contact, utm, id: null };
  let saved = false;
  try {
    await ensureTable();
    const names = JSON.stringify(files.map((f) => f.name.slice(0, 200)));
    const { rows } = await getPool().query(
      'INSERT INTO leads (idea, contact, files, service, utm) VALUES ($1, $2, $3::jsonb, $4, $5) RETURNING id',
      [idea || null, contact, names, service, utm || null]
    );
    lead.id = rows[0].id;
    saved = true;
  } catch (e) {
    console.error('база: заявка не записана:', e.message);
  }

  /* 2) сообщение владельцу */
  const { sent, filesFailed } = await notifyOwner(lead, files);

  console.log('заявка' + (lead.id ? ' №' + lead.id : '') + ': база ' + (saved ? 'да' : 'НЕТ') + ', Telegram ' + (sent ? 'да' : 'НЕТ') +
    (filesFailed ? ', файлов не дошло: ' + filesFailed : ''));

  if (!saved && !sent) return reply(502, { ok: false, error: 'not_delivered' });
  /* Если сообщение в Telegram не ушло, файлы не сохранились нигде: в базе только их названия */
  return reply(200, { ok: true, recorded: true, files_failed: sent ? filesFailed : files.length });
}

module.exports = { handle, init, close, SERVICES };
