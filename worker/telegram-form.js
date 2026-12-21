/* di.3D: приём заявки с сайта и отправка её в Telegram-группу.

   Это код для Cloudflare Worker (бесплатный тариф). Он НЕ часть сайта и на GitHub Pages
   не запускается: его вставляют в Cloudflare по инструкции из worker/README.md.

   Секретов в этом файле нет. Ключ бота и номер группы задаются в настройках Worker:
     BOT_TOKEN       — ключ бота от @BotFather (тип «Секрет»)
     CHAT_ID         — номер группы, например -1001234567890
     ALLOWED_ORIGINS — с каких адресов принимать заявки, через запятую,
                       например https://site-production-c45280a9.up.railway.app

   Что приходит с формы (multipart/form-data): idea, contact, files (до 5), t, website.
   website — приманка для роботов (человек её не видит), t — сколько миллисекунд страница открыта. */

const MAX_FILES = 5;
const MAX_TOTAL = 40 * 1024 * 1024;   // общий размер файлов; память Worker 128 МБ, берём с запасом
const MAX_IDEA = 2000;
const MAX_CONTACT = 200;
const MIN_OPEN_MS = 1500;
const OK_FILE = /\.(jpe?g|png|webp|gif|heic|heif|pdf|stl|obj|3mf|step|stp)$/i;

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const allowed = String(env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
    const cors = { Vary: 'Origin' };
    if (allowed.includes(origin)) cors['Access-Control-Allow-Origin'] = origin;

    const reply = (status, body) =>
      new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...cors },
      });

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: { ...cors, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' },
      });
    }
    if (request.method !== 'POST') return reply(405, { ok: false, error: 'method' });
    if (!allowed.includes(origin)) return reply(403, { ok: false, error: 'origin' });
    if (!env.BOT_TOKEN || !env.CHAT_ID) return reply(500, { ok: false, error: 'not_configured' });

    const length = Number(request.headers.get('Content-Length') || 0);
    if (length > MAX_TOTAL + 1024 * 1024) return reply(413, { ok: false, error: 'too_big' });

    let form;
    try {
      form = await request.formData();
    } catch (e) {
      return reply(400, { ok: false, error: 'bad_form' });
    }

    /* Роботы: заполнили приманку или отправили слишком быстро. Отвечаем «успех», ничего не пересылая. */
    if (String(form.get('website') || '').trim() !== '') return reply(200, { ok: true, files_failed: 0 });
    if (!(Number(form.get('t')) >= MIN_OPEN_MS)) return reply(200, { ok: true, files_failed: 0 });

    const idea = String(form.get('idea') || '').trim().slice(0, MAX_IDEA);
    const contact = String(form.get('contact') || '').trim().slice(0, MAX_CONTACT);
    const files = form.getAll('files').filter((f) => typeof f !== 'string' && f.size > 0);

    if (contact.length < 3 || (!idea && files.length === 0)) return reply(400, { ok: false, error: 'empty' });
    if (files.length > MAX_FILES) return reply(400, { ok: false, error: 'too_many_files' });
    if (files.some((f) => !OK_FILE.test(f.name))) return reply(400, { ok: false, error: 'file_type' });
    if (files.reduce((sum, f) => sum + f.size, 0) > MAX_TOTAL) return reply(413, { ok: false, error: 'too_big' });

    const telegram = (method, body) => fetch('https://api.telegram.org/bot' + env.BOT_TOKEN + '/' + method, { method: 'POST', body });
    const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    const text =
      '📩 <b>Нова заявка з сайту</b>\n\n' +
      '<b>Ідея:</b>\n' + (idea ? esc(idea) : '(без тексту, дивіться файли)') + '\n\n' +
      '<b>Як зв\'язатися:</b> ' + esc(contact) +
      (files.length ? '\n<b>Файлів:</b> ' + files.length : '');

    const message = new FormData();
    message.set('chat_id', String(env.CHAT_ID));
    message.set('text', text);
    message.set('parse_mode', 'HTML');
    message.set('disable_web_page_preview', 'true');

    let sent;
    try {
      sent = await (await telegram('sendMessage', message)).json();
    } catch (e) {
      return reply(502, { ok: false, error: 'telegram' });
    }
    if (!sent || !sent.ok) return reply(502, { ok: false, error: 'telegram' });

    /* Файлы идут ответом на сообщение с заявкой, по одному */
    let failed = 0;
    for (const file of files) {
      const doc = new FormData();
      doc.set('chat_id', String(env.CHAT_ID));
      doc.set('reply_parameters', JSON.stringify({ message_id: sent.result.message_id, allow_sending_without_reply: true }));
      doc.set('document', file, file.name);
      try {
        const res = await (await telegram('sendDocument', doc)).json();
        if (!res || !res.ok) failed += 1;
      } catch (e) {
        failed += 1;
      }
    }
    return reply(200, { ok: true, files_failed: failed });
  },
};
