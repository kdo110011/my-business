"""Запрос к модели через OpenRouter: промпт, память диалога, вызов функций.

Ключ OpenRouter берётся только из переменной окружения OPENROUTER_API_KEY.
В логи не пишутся ни тексты клиентов, ни ответы модели.
"""
import asyncio
import json
import logging
import os
from collections import defaultdict, deque

import aiohttp

log = logging.getLogger("di3d.llm")

# Пока бесплатный роутер (решение владельца 2026-12-29). Платная Haiku: BOT_MODEL=anthropic/claude-haiku-5.5
MODEL = os.environ.get("BOT_MODEL") or "openrouter/free"
URL = "https://openrouter.ai/api/v1/chat/completions"
# Лимит включает «размышление» модели (около 300 токенов), поэтому с запасом: при 400 ответы обрезались
MAX_COMPLETION_TOKENS = 1200
TIMEOUT_S = 40
HISTORY_PAIRS = 10  # пар «сообщение клиента — ответ бота» на одного клиента
MAX_STEPS = 3

# Тот же список, что SERVICES в order.js и <select id="f-service"> на сайте. Менять вместе.
SERVICES = [
    "Брелоки",
    "Фігурки",
    "Іграшки для тварин",
    "Підставки",
    "Горщики, вішалки, ключниці",
    "Друк за моєю ідеєю",
    "Для бізнесу",
]

TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "create_lead",
            "description": (
                "Створити заявку, коли клієнт підтвердив, що все вірно. "
                "Викликай тільки після підтвердження клієнта."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "need": {
                        "type": "string",
                        "description": "Що потрібно: ідея, розмір, колір, якщо є. Одним-двома реченнями.",
                    },
                    "contact": {
                        "type": "string",
                        "description": "Як зв'язатися з клієнтом: нік у Telegram або Instagram (чи номер, якщо клієнт залишив сам).",
                    },
                    "service": {
                        "type": "string",
                        "enum": SERVICES,
                        "description": "Категорія, якщо зрозуміло з розмови.",
                    },
                },
                "required": ["need", "contact"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "call_owner",
            "description": (
                "Передати розмову власнику: скарга, прохання про знижку чи особливі умови, "
                "прохання покликати людину, невпевненість у відповіді або двічі поспіль не зрозумів клієнта."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "reason": {"type": "string", "description": "Коротко, чому потрібен власник."},
                },
                "required": ["reason"],
            },
        },
    },
]


class LLMError(Exception):
    """Запрос к модели не удался. Текст ошибки без секретов и без данных клиента."""


class Consultant:
    def __init__(self, system_prompt, knowledge):
        self.system = system_prompt.strip() + "\n\n# Файл знаний\n\n" + knowledge.strip()
        self.history = defaultdict(lambda: deque(maxlen=HISTORY_PAIRS * 2))
        self.locks = defaultdict(asyncio.Lock)
        self._session = None

    async def _http(self):
        if self._session is None or self._session.closed:
            self._session = aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=TIMEOUT_S))
        return self._session

    async def close(self):
        if self._session is not None and not self._session.closed:
            await self._session.close()

    async def _request(self, messages):
        key = os.environ["OPENROUTER_API_KEY"]
        body = {
            "model": MODEL,
            "messages": messages,
            "tools": TOOLS,
            "max_completion_tokens": MAX_COMPLETION_TOKENS,
        }
        session = await self._http()
        try:
            async with session.post(
                URL,
                json=body,
                headers={"Authorization": "Bearer " + key, "X-Title": "di.3D consultant"},
            ) as resp:
                data = await resp.json(content_type=None)
                if resp.status != 200:
                    raise LLMError("OpenRouter ответил %s" % resp.status)
        except asyncio.TimeoutError:
            raise LLMError("OpenRouter: таймаут")
        except aiohttp.ClientError as e:
            raise LLMError("OpenRouter: сетевая ошибка %s" % type(e).__name__)
        try:
            choice = data["choices"][0]
            if choice.get("finish_reason") == "length":
                log.warning("ответ модели обрезан по лимиту токенов")
            return choice["message"]
        except (KeyError, IndexError, TypeError):
            raise LLMError("OpenRouter: неожиданный ответ")

    async def reply(self, chat_id, text, run_tool):
        """Возвращает текст ответа клиенту.

        run_tool(name, args) -> str: выполняет create_lead или call_owner и возвращает
        короткий результат для модели.
        """
        async with self.locks[chat_id]:
            history = self.history[chat_id]
            messages = [{"role": "system", "content": self.system}, *history,
                        {"role": "user", "content": text}]
            answer = None
            for _ in range(MAX_STEPS):
                msg = await self._request(messages)
                calls = msg.get("tool_calls") or []
                if not calls:
                    answer = (msg.get("content") or "").strip()
                    break
                messages.append({"role": "assistant", "content": msg.get("content") or "",
                                 "tool_calls": calls})
                for call in calls:
                    fn = call.get("function", {})
                    try:
                        args = json.loads(fn.get("arguments") or "{}")
                    except json.JSONDecodeError:
                        args = {}
                    result = await run_tool(fn.get("name", ""), args)
                    messages.append({"role": "tool", "tool_call_id": call.get("id", ""),
                                     "content": result})
            if not answer:
                raise LLMError("модель не дала текстового ответа")
            history.append({"role": "user", "content": text})
            history.append({"role": "assistant", "content": answer})
            return answer
