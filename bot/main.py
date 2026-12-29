"""ИИ-консультант «di.3D» в Telegram. Запуск: bash bot/run.sh (см. bot/README.md).

Секреты только из переменных окружения: TELEGRAM_BOT_TOKEN, OPENROUTER_API_KEY,
OWNER_TELEGRAM_ID, DATABASE_URL. В логи не попадают тексты клиентов и контакты.
"""
import asyncio
import html
import logging
import os
import sys
import time
from collections import defaultdict, deque
from pathlib import Path

from aiogram import Bot, Dispatcher, F
from aiogram.enums import ChatAction, ParseMode
from aiogram.filters import CommandStart
from aiogram.types import LinkPreviewOptions, Message

import db
from llm import SERVICES, Consultant, LLMError

log = logging.getLogger("di3d.bot")

HERE = Path(__file__).parent
REQUIRED = ["TELEGRAM_BOT_TOKEN", "OPENROUTER_API_KEY", "OWNER_TELEGRAM_ID", "DATABASE_URL"]

MAX_TEXT = 1000          # знаков в одном сообщении клиента
MAX_PER_MINUTE = 8       # сообщений в минуту от одного человека
OWNER_NOTE_EVERY = 600   # не чаще раза в 10 минут сообщать владельцу об ошибке модели

GREETING = (
    "Вітаємо в di.3D. Друкуємо на 3D-принтері з вашої ідеї: брелоки, фігурки, "
    "іграшки для тварин, підставки, декор і мерч для бізнесу.\n\n"
    "Можете запитати про ціни, терміни, матеріали й кольори, доставку та години роботи "
    "або одразу розповісти, що хочете замовити."
)
BUSY = "Вибачте, зараз не можу відповісти. Спробуйте, будь ласка, за кілька хвилин."
TOO_LONG = "Повідомлення задовге. Напишіть, будь ласка, коротше."
TOO_FAST = "Забагато повідомлень поспіль. Зачекайте хвилинку, будь ласка."
TEXT_ONLY = "Я читаю тільки текст. Напишіть, будь ласка, словами."

dp = Dispatcher()
sent_at = defaultdict(lambda: deque(maxlen=MAX_PER_MINUTE))
state = {"last_owner_note": 0.0}


def too_fast(user_id):
    now = time.monotonic()
    q = sent_at[user_id]
    if len(q) == MAX_PER_MINUTE and now - q[0] < 60:
        return True
    q.append(now)
    return False


def who(message):
    """Строка про клиента для сообщения владельцу: имя со ссылкой и ник."""
    u = message.from_user
    name = html.escape(u.full_name or "клієнт")
    line = '<a href="tg://user?id=%d">%s</a>' % (u.id, name)
    if u.username:
        line += " (@%s)" % html.escape(u.username)
    return line


async def tell_owner(bot, text):
    """Пишет владельцу. Возвращает True, если сообщение ушло."""
    try:
        await bot.send_message(int(os.environ["OWNER_TELEGRAM_ID"]), text, parse_mode=ParseMode.HTML,
                               link_preview_options=LinkPreviewOptions(is_disabled=True))
        return True
    except Exception as e:  # ошибку не печатаем целиком: в ней может быть адрес с токеном
        log.error("владельцу не отправлено: %s", type(e).__name__)
        return False


def make_tool_runner(bot, message):
    async def run_tool(name, args):
        if name == "call_owner":
            reason = str(args.get("reason") or "").strip()[:300] or "без причины"
            last = (message.text or "")[:500]
            ok = await tell_owner(
                bot,
                "🙋 <b>Клієнт просить власника</b>\n\n<b>Клієнт:</b> %s\n<b>Причина:</b> %s\n"
                "<b>Останнє повідомлення:</b> %s" % (who(message), html.escape(reason), html.escape(last)),
            )
            log.info("виклик власника: Telegram %s", "да" if ok else "НЕТ")
            return ("Власника сповіщено. Скажи клієнту, що передав питання власнику." if ok
                    else "Не вдалося сповістити власника. Вибачся й запропонуй залишити заявку на сайті.")

        if name == "create_lead":
            need = str(args.get("need") or "").strip()[:2000]
            contact = str(args.get("contact") or "").strip()[:200]
            service = args.get("service") if args.get("service") in SERVICES else None
            if not need or len(contact) < 3:
                return "Помилка: потрібні що замовити й контакт (від 3 знаків). Запитай ще раз."
            lead_id = None
            try:
                lead_id = await db.insert_lead(need, contact, service)
            except Exception as e:
                log.error("база: заявка не записана: %s", type(e).__name__)
            ok = await tell_owner(
                bot,
                "📩 <b>Нова заявка з бота%s</b>\n\n<b>Що потрібно:</b> %s\n\n<b>Ідея:</b>\n%s\n\n"
                "<b>Як зв'язатися:</b> %s\n<b>Клієнт у Telegram:</b> %s" % (
                    " №%d" % lead_id if lead_id else "",
                    html.escape(service or "не вказано"), html.escape(need), html.escape(contact), who(message)),
            )
            log.info("заявка%s: база %s, Telegram %s", " №%d" % lead_id if lead_id else "",
                     "да" if lead_id else "НЕТ", "да" if ok else "НЕТ")
            if lead_id or ok:
                return "Заявку створено. Скажи клієнту, що власник напише за залишеним контактом."
            return "Не вдалося передати заявку. Вибачся й запропонуй залишити її у формі на сайті."

        return "Невідома функція."
    return run_tool


@dp.message(CommandStart(), F.chat.type == "private")
async def on_start(message: Message, consultant: Consultant):
    consultant.history.pop(message.chat.id, None)
    await message.answer(GREETING)


@dp.message(F.text, F.chat.type == "private")
async def on_text(message: Message, bot: Bot, consultant: Consultant):
    if len(message.text) > MAX_TEXT:
        await message.answer(TOO_LONG)
        return
    if too_fast(message.from_user.id):
        await message.answer(TOO_FAST)
        return
    await bot.send_chat_action(message.chat.id, ChatAction.TYPING)
    try:
        answer = await consultant.reply(message.chat.id, message.text, make_tool_runner(bot, message))
    except LLMError as e:
        log.error("модель: %s", e)
        await message.answer(BUSY)
        now = time.monotonic()
        if now - state["last_owner_note"] > OWNER_NOTE_EVERY:
            state["last_owner_note"] = now
            await tell_owner(bot, "⚠️ Консультант не зміг відповісти клієнту: %s" % html.escape(str(e)))
        return
    await message.answer(answer[:4000])


@dp.message(F.chat.type == "private")
async def on_other(message: Message):
    await message.answer(TEXT_ONLY)


async def main():
    logging.basicConfig(level=logging.INFO, stream=sys.stdout,
                        format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    missing = [n for n in REQUIRED if not os.environ.get(n)]
    if missing:
        print("Не заданы переменные окружения:", ", ".join(missing))
        sys.exit(1)
    try:
        int(os.environ["OWNER_TELEGRAM_ID"])
    except ValueError:
        print("OWNER_TELEGRAM_ID должен быть числом")
        sys.exit(1)

    prompt = (HERE / "system-prompt.txt").read_text(encoding="utf-8")
    knowledge = (HERE / "knowledge.md").read_text(encoding="utf-8")
    consultant = Consultant(prompt, knowledge)
    bot = Bot(token=os.environ["TELEGRAM_BOT_TOKEN"])
    log.info("консультант запущен: промпт %d знаков, знания %d знаков", len(prompt), len(knowledge))
    try:
        await dp.start_polling(bot, consultant=consultant)
    finally:
        await consultant.close()
        await db.close()


if __name__ == "__main__":
    asyncio.run(main())
