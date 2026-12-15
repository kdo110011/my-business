# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Landing page for «di.3D», a 3D-printing business in Kyiv. The whole site is one static file, `index.html` (CSS inline, no JS, no libraries, no external images), plus `logo.jpg`. There is no build, lint, or test step. `brief.md` is the source of truth for business facts and tone.

## Run and deploy

- Preview: `open index.html`.
- Deploy: GitHub Pages serves `main` from the repo root at https://kdo110011.github.io/my-business/. A push to `main` rebuilds it in 1–2 minutes.
- Check a build: `gh api repos/kdo110011/my-business/pages/builds/latest --jq .status` (wait for `built`).
- `gh` is installed at `~/.local/bin/gh`, which is not on PATH. Prefix `export PATH=$HOME/.local/bin:$PATH`.
- Git identity is set per-repo to the GitHub noreply address (`369010401+kdo110011@users.noreply.github.com`). Don't replace it with the user's real email: commit emails are public.

## Page decisions worth knowing

- The page text is Ukrainian, polite «ви» form (set by brief.md, confirmed by the user, overriding their original request for Russian). Talk to the user in Russian.
- Prices and business discounts in brief.md were approved by the user on 2026-12-15. If prices appear on the page, take them only from brief.md, written as «від …»; never invent any. The exact price is named after the order is agreed.
- Two CTA buttons, in this order: (1) channel `t.me/di3Dworkshop` is the showcase of finished works; (2) group `t.me/di3Dideas` is where orders and ideas arrive. Button 1 is filled, button 2 is outlined. Don't point the main order action at the channel: it is view-only.
- Location is only «Самовивіз у Києві». The user asked to leave out the specific metro station. No working hours exist in the brief.
- `logo.jpg` is a 1254×1254 square with a lot of empty black margin. The `h1` crops it with CSS (wrapper `aspect-ratio:490/800`, image `width:255.9%` with negative percentage margins). If the logo file or its size changes, those numbers must be recomputed. The page background `#0c0c0c` is matched to the logo's black.
- `og:image` and `og:url` must stay absolute URLs on the Pages domain for link previews in Telegram. Telegram caches previews.

## Бизнес

**Кто мы**
- Друк з пластику «di.3D», Київ: печатаем на 3D-принтере из пластика.
- Главное предложение: «Із вашої ідеї зробимо гарну річ». Делаем под идею клиента, дорабатываем размер, форму и назначение. Срок 1–3 дня после финального согласования.

**Для кого сайт и главное действие**
- Частные люди (себе или на подарок), владельцы животных, бизнес (салоны, кафе, магазины, компании: мерч с логотипом, декор).
- Сейчас заказы идут только по знакомству. Сайт должен дать первый поток заказов со стороны.
- Главное действие: оставить заявку в Telegram. Сначала посмотреть работы в канале, потом написать идею в группе.

**Тон текстов**
- Украинский язык, на «ви», вежливо.
- Просто и коротко, без пафоса и обещаний «№1 у Києві».
- Без канцеляризмов и без восклицательных знаков в текстах сайта.

**Услуги и цены** (только из колонки «Пропозиція для сайту» в brief.md; на сайте пишем «від …», точную цену называем после согласования)
- Брелоки: від 120 грн, детальні 200–300 грн.
- Фігурки: від 450 грн, зависит от размера и детализации.
- Горщики: від 250 грн. Підставки (телефон, геймпад, ноутбук, IQOS): від 250 грн.
- Іграшки для тварин, вішалки, ключниці, друк за ідеєю клієнта: цен в брифе нет.
- Для бизнеса от 20 шт.: скидка 10–20% в зависимости от количества.
- Материалы: PLA, PETG, TPU, ASA, ABS, около 20 цветов.
- Доставка: самовывоз в Киеве, Нова Пошта, Укрпошта. Оплата: наличные, перевод на карту, наложенный платёж.

**Запреты**
- Не выдумывать лишние цены, скидки, адреса и отзывы. Если чего-то нет в brief.md, спросить пользователя.
- Ключи из `.env` никогда не выводить и не вписывать в код.
- Без согласия пользователя ничего не отправлять на GitHub.
- Папку `images` не трогать: там настоящие фото (не менять, не удалять, не перезаписывать).
- Цены меняем только вместе с `brief.md` и только по просьбе пользователя.

## `ask_model.py`

Sends `brief.md` to a free OpenRouter model to draft slogans and descriptions. Stdlib only: `python3 ask_model.py [--raw] [--model=<id>:free]`. It refuses any model without the `:free` suffix. The key comes from `.env` (`OPENROUTER_API_KEY`, git-ignored). Never open, print, or commit `.env`.

## brief.md is public

`brief.md` was pushed to the public repo in commit `0fd759d`, although the user first said not to publish it. After that the user approved its prices and discounts (2026-12-15), so it can stay. Its to-do list still has «Утвердить цены» unchecked. Do not rewrite history or force-push without the user's explicit go-ahead.
