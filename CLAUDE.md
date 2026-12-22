# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Landing page for «di.3D», a 3D-printing business in Kyiv. Plain HTML, CSS and JavaScript, no frameworks, no build, lint, or test step. The only library is `pg` (PostgreSQL driver for `order.js`, allowed by the user on 2026-12-22); the page itself has none. All paths are relative. The site lives on Railway (since 2026-12-21); the old GitHub Pages address only redirects there. `brief.md` is the source of truth for business facts and tone. `design/design.md` is the source of truth for look, layout, motion and mobile behavior (colors, type, spacing, blocks, animations, `prefers-reduced-motion`).

Files:
- `index.html` — the page.
- `css/style.css` — all styles; phone layout below 900px.
- `js/main.js` — motion, video rows, horizontal rows, later the form.
- `images/` — site pictures in WebP, each under 300 KB: `logo.webp`, `figure-N.webp`, `work-N-desktop.webp` / `work-N-mobile.webp` (video covers). Originals (PNG/JPG) live in `originals/`, which is git-ignored. Pictures below the first screen load lazily (`loading="lazy"`; video covers are set by `js/main.js` when the video is within 600px of the screen).
- `img/og-image.jpg`, `img/favicon-48.png`, `img/apple-touch-icon.png` — link preview and icons, made from the logo. The JSON-LD in `<head>` (type OnlineBusiness: no address, phone or hours exist) must match the page and brief.md; update it when prices change.
- `media/works/desktop/` and `media/works/mobile/` — print videos `work-N.mp4` (covers are in `images/`): square for desktop, 4:5 for phone. JS picks the version by width.
- Figurines are `images/figure-N.webp`, transparent background, one version for both widths. Tools: `tools/convert-video.swift`, `tools/pad-figure.swift`.
- Each media folder has a README for the user. The files there now are test placeholders the user will replace with real ones under the same names.

Allowed by the user on 2026-12-18: fonts Unbounded and Onest from Google Fonts (one `<link>`), separate CSS and JS files, a Google Maps iframe of Kyiv without a pin in «Контакти». Anything else external or any library still needs the user's approval.

## How we build (since 2026-12-18)

- The site is rebuilt from the Claude Design mockup (`design/design.md`) piece by piece. After each piece: say exactly what was done, stop, and wait for the user's «дальше». The plan is in `~/.claude/plans/` (the file for this build).
- Done, all on branch `site-v2` (not pushed, not merged): header, hero, ticker, «Послуги та ціни» (phone: swipe row with a slider indicator, no text hint; on phone the video captions are left-aligned with the video), «Для бізнесу», «Прямо з принтера» and «Фігурки» rows, «Коротко про головне» (phone: compact, two per row), FAQ, contacts with map, «Як замовити» with the form, footer, scroll reveal.
- Next: the user's review of the whole page; orders go through `order.js` (see `ORDERS.md`); next the user deploys it (push to `main`) and checks one real test order end to end.
- Texts: from the mockup, with two fixes from brief.md (business discounts without percentages; the hero line «Є ескіз або готова модель?…»). Real texts come later.
- Show the user the result on both widths (1440 and 390). Local preview: serve `/Users/admin` with `python3 -m http.server` and open `/my-business/`, so relative paths are tested under a subfolder.

## Run and deploy

- Preview: `open index.html`, or the local server above.
- Railway (since 2026-12-21): https://site-production-c45280a9.up.railway.app (project `di-3d`, service `site`; CLI at `~/.railway/bin/railway`). It serves the same files through `server.js` (Node, built-in modules only; `npm start`), rebuilt on every push to `main`. It serves only `index.html` and `css/`, `js/`, `images/`, `img/`, `media/`: a new site folder or file type must be added to `FOLDERS` / `TYPES` there. `canonical`, `og:` and JSON-LD URLs point to it.
- Old address https://kdo110011.github.io/my-business/: GitHub Pages serves the `gh-pages` branch, which holds only a redirect to Railway (`index.html`, `404.html`). Never merge it with `main`. If the Railway address changes, change it there too.
- `gh` is installed at `~/.local/bin/gh`, which is not on PATH. Prefix `export PATH=$HOME/.local/bin:$PATH`.
- Git identity is set per-repo to the GitHub noreply address (`369010401+kdo110011@users.noreply.github.com`). Don't replace it with the user's real email: commit emails are public.

## Page decisions worth knowing

- The page text is Ukrainian, polite «ви» form (set by brief.md, confirmed by the user, overriding their original request for Russian). Talk to the user in Russian.
- Prices and business discounts in brief.md were approved by the user on 2026-12-15. If prices appear on the page, take them only from brief.md, written as «від …»; never invent any. The exact price is named after the order is agreed.
- Main action (user's decision 2026-12-18): the order form with four fields: «Що потрібно» (list, required; added 2026-12-22), «Ваша ідея» (text, or a file instead), «Як з вами зв'язатися» (free text, required), files up to 5, 40 MB in total. User's decision 2026-12-18: no name and no phone field in «Як замовити», anchor `#zayavka`. Every «Написати свою ідею» button (header, first screen, after prices, business band) and every «Хочу таке саме» leads to it. Sending: `data-endpoint="zayavka"` of `#order-form` posts FormData to `server.js`, which adds per-IP and concurrency limits and calls `order.js`: it validates (service from a fixed list, contact, idea or file), writes the lead to table `leads` in Railway PostgreSQL (`db/leads.sql`, created by the server at start with `IF NOT EXISTS`; status «новая», source «сайт»), then the bot writes to the owner in Telegram. The visitor sees «Дякуємо» if at least one of the two worked (user's decision 2026-12-22). Variables only in Railway and `.env`: `TELEGRAM_BOT_TOKEN`, `OWNER_TELEGRAM_ID`, `DATABASE_URL`; never in the repo, never in the chat. Orders must go to a private chat or group, not the public `di3Dideas`: they contain client contacts. Setup and details: `ORDERS.md`. The service list in `order.js` and in `<select id="f-service">` must stay identical; form text and limits must stay in sync with `order.js` (5 files, 40 MB total, 2000 chars).
- No Telegram group on the site (user's decision 2026-12-22): the form is the only way to order, the public group `di3Dideas` is not linked anywhere. The channel `t.me/di3Dworkshop` is the showcase, second first-screen button «Подивитися наші роботи», outlined. Never point the main order action at the channel: it is view-only.
- No floating or sticky buttons, pop-ups, snow or garlands. On the phone the button sits inside the page, not pinned to the bottom. The header is the only sticky element.
- Look: light page `#f3f3f4`, text `#2a2428`, accent `#eb6130`, lines `#ccbce1`, business band `#eab8a1`. Exact values, sizes and blocks are in `design/design.md`. Print videos and figurines sit in horizontal rows (wheel, trackpad, swipe, arrow buttons; the wheel returns to the page at the row's end). Videos play muted in a loop only while visible, like a GIF; MP4, not GIF. Test media are labelled «ТЕСТ»; never pass a placeholder off as real work.
- Motion must respect `prefers-reduced-motion: reduce` (everything visible at once, no movement, videos don't autoplay and show player controls), as described in `design/design.md`.
- Location is only «Самовивіз у Києві». The user asked to leave out the specific metro station. No working hours, phone number or address exist: don't add them. The map in «Контакти» shows Kyiv without a pin (user's decision 2026-12-18).
- The new logo is `img/logo.png` (copy of `design/logo.png`; 465×539, black head with white features, transparent background, light outline). Place it directly on the light page, 56 px high in the header, no tile and no name beside it. `logo.jpg` in the repo root was replaced on 2026-12-17 with a white-on-black 560×675 version and is not part of the new design. The old CSS crop numbers for the 1254×1254 logo (`aspect-ratio:490/800`, `width:255.9%`) and the `#0c0c0c` background belong to the old page only.
- `og:image` and `og:url` must stay absolute URLs on the Railway domain for link previews in Telegram: the only exception to relative paths. `og:image` is `…/img/og-image.jpg` (1200×630, name and offer). Icons: `img/favicon-48.png` (tab) and `img/apple-touch-icon.png` (180, phone home screen). These three stay PNG/JPG, not WebP: Safari and link previews don't reliably support WebP for them. Telegram caches previews.
- brief.md was updated for the form, the map and the media rows on 2026-12-18.

## Сайт

- Одностраничный сайт бизнеса «di.3D»: `index.html`, `css/style.css`, `js/main.js`. Обычный HTML, CSS и JavaScript, без фреймворков и библиотек.
- Цвета — только переменные из `:root` в `css/style.css`, новых не вводить:
  - `--surface` `#f3f3f4` — фон страницы и карточек;
  - `--ink` `#2a2428` — текст, тёмные секции и кнопки;
  - `--muted` `#5e555b` — второстепенный текст;
  - `--accent` `#eb6130` — главная кнопка, точки ленты;
  - `--accent-strong` `#b8400f` — акцент в тексте (цены, «гарну річ», ошибки формы);
  - `--line` `#ccbce1` — рамки и линии;
  - `--band` `#eab8a1` — полоса «Для бізнесу».
- Шрифты (одна ссылка на Google Fonts): Unbounded 500/600 — заголовки, «di.3D», цифры, лента (`--display`); Onest 400/500/600/700 — весь остальной текст (`--sans`).
- Тексты на странице — на украинском, на «ви» (так в brief.md, подтверждено пользователем). С пользователем говорим по-русски. Тон — из brief.md.
- Цены, адрес и часы работы — только из brief.md, ничего не выдумывать. Адреса и часов в брифе нет, на сайт их не ставим.
- Всё должно нормально выглядеть на телефоне: раскладка телефона ниже 900px, каждую правку проверять на 390px, ничего не должно вылезать за ширину экрана.
- Пути к файлам всегда относительные. Исключение только `og:image` и `og:url`.
- Анимации выключаются при `prefers-reduced-motion: reduce`: всё видно сразу, ничего не движется, видео сами не запускаются.
- Картинки — в WebP. Видео остаются в MP4. Готово: логотип, фигурки и обложки лежат в `images/` как WebP (конвертер на машине нет, кодировал браузером через canvas). Иконки и og-image остаются PNG/JPG.

## Бизнес

**Кто мы**
- Друк з пластику «di.3D», Київ: печатаем на 3D-принтере из пластика.
- Главное предложение: «Із вашої ідеї зробимо гарну річ». Делаем под идею клиента, дорабатываем размер, форму и назначение. Срок 1–3 дня после финального согласования.

**Для кого сайт и главное действие**
- Частные люди (себе или на подарок), владельцы животных, бизнес (салоны, кафе, магазины, компании: мерч с логотипом, декор).
- Сейчас заказы идут только по знакомству. Сайт должен дать первый поток заказов со стороны.
- Главное действие: оставить заявку в форме на сайте (идея, как связаться — свободным текстом, файлы; без имени и телефона). Другого способа заказа на сайте нет (группу `di3Dideas` убрали 2026-12-22). Посмотреть работы в канале можно второй кнопкой первого экрана.

**Тон текстов**
- Украинский язык, на «ви», вежливо.
- Просто и коротко, без пафоса и обещаний «№1 у Києві».
- Без канцеляризмов и без восклицательных знаков в текстах сайта.

**Услуги и цены** (только из таблицы «Ціни» в brief.md; на сайте пишем «від …», точную цену называем после согласования)
- Брелоки: від 120 грн, детальні 200–300 грн.
- Фігурки: від 450 грн, зависит от размера и детализации.
- Горщики: від 250 грн. Підставки (телефон, геймпад, ноутбук, IQOS): від 250 грн.
- Іграшки для тварин, вішалки, ключниці, друк за ідеєю клієнта: цен в брифе нет.
- Для бизнеса действуют скидки. Проценты и порог по количеству на сайте не указываем: текст «Для бізнесу діють знижки».
- Материалы: PLA, PETG, TPU, ASA, ABS, около 20 цветов.
- Доставка: самовывоз в Киеве, Нова Пошта, Укрпошта. Оплата: наличные, перевод на карту, наложенный платёж.

**Запреты**
- Не выдумывать лишние цены, скидки, адреса и отзывы. Если чего-то нет в brief.md, спросить пользователя.
- Ключи из `.env` никогда не выводить и не вписывать в код.
- Без согласия пользователя ничего не отправлять на GitHub.
- Папку `images` не трогать: там настоящие фото (не менять, не удалять, не перезаписывать).
- Цены меняем только вместе с `brief.md` и только по просьбе пользователя.
- На сервере (Railway и всё, что на нём; решение пользователя 2026-12-22) три вещи без отдельного, осознанного разрешения пользователя не делать никогда. Разрешение даётся на каждое действие отдельно: общее «продолжай», «делай всё» или прежнее согласие на другое действие не считаются. Перед таким действием назвать его и последствия простыми словами и дождаться ответа:
  - команды от имени администратора (root, sudo, любое повышение прав), в том числе через консоль или SSH в сервис;
  - удаление чего-либо: файлов, базы данных, тома, переменных, домена, выкладок, сервиса, самого проекта `di-3d` (`railway delete`, `railway down`, `railway service delete` и аналоги);
  - всё, что связано с деньгами: тариф, оплата, платёжные данные, лимиты расходов, увеличение ресурсов (память, процессор, число экземпляров, регионы, тома), платные дополнения.
  Обычные выкладки отправкой в `main`, просмотр логов и статуса сюда не относятся.
- Перед любым изменением на сервере (переменные, база, настройки, выкладка не из `main`) спросить себя: что будет, если это не сработает? Ответ «ничего страшного» (легко вернуть, данные не затронуты): делать. Чёткого ответа нет или неясно, что пропадёт: сначала сделать копию (выгрузка базы в `backup/`, запись прежних значений настроек) и только потом менять. Копию не складывать в репозиторий (`backup/` в `.gitignore`). Правило не отменяет запреты выше: удаление, права администратора и деньги по-прежнему требуют отдельного разрешения (решение пользователя 2026-12-22).
- Выгрузка базы (решение пользователя 2026-12-22). Перед любым изменением базы PostgreSQL на Railway (схема таблицы, миграция, правка или удаление строк, смена версии кода, который пишет в базу) сначала сделать свежую выгрузку в `backup/di3d-db-ГГГГ-ММ-ДД.sql`, проверить и только потом менять. Если выгрузка за сегодня уже есть и после неё в базу ничего не писали, новую можно не делать. Как делать:
  - закрытый туннель `railway connect Postgres --tunnel-only` (SSH-ключ `~/.ssh/id_ed25519`, в Railway он записан как `di3d-mac`); вывод туннеля, где пароль, писать в файл, на экран не выводить;
  - читать базу только в режиме «только чтение» (транзакция `read_only`), на сервере ничего не менять, команды там не выполнять;
  - в файл идут описание таблицы (`db/leads.sql`), все заявки (`INSERT … OVERRIDING SYSTEM VALUE`) и значение счётчика номеров; права на файл `600`, существующий файл не перезаписывать;
  - проверить: файл не пустой и восстанавливается в чистую тестовую PostgreSQL (PGlite в служебной папке), число строк совпадает с базой, номера заявок продолжаются;
  - содержимое заявок (имена, контакты) на экран и в чат не выводить, только числа; после работы закрыть туннель и удалить файл с паролем;
  - `backup/` в `.gitignore`: выгрузки в репозиторий и на GitHub не попадают. Если выгрузка не получилась, базу не менять.

## `ask_model.py`

Sends `brief.md` to a free OpenRouter model to draft slogans and descriptions. Stdlib only: `python3 ask_model.py [--raw] [--model=<id>:free]`. It refuses any model without the `:free` suffix. The key comes from `.env` (`OPENROUTER_API_KEY`, git-ignored). Never open, print, or commit `.env`.

## brief.md is public

`brief.md` was pushed to the public repo in commit `0fd759d`, although the user first said not to publish it. After that the user approved its prices and discounts (2026-12-15), so it can stay. Do not rewrite history or force-push without the user's explicit go-ahead.
