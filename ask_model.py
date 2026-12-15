#!/usr/bin/env python3
"""Отправляет brief.md бесплатной модели через OpenRouter и печатает ответ.

Запуск:  python3 ask_model.py          -> только ответ модели
         python3 ask_model.py --raw    -> ответ + сырой JSON сервера
Зависимостей нет, только стандартная библиотека Python.
"""
import json
import sys
import urllib.error
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
MODEL = "nvidia/nemotron-3.5-lightning:free"
URL = "https://openrouter.ai/api/v1/chat/completions"

TASK = (
    "Вот бриф бизнеса «di.3D». Придумай 5 коротких слоганов, а для каждой "
    "услуги из брифа — описание в 1–2 предложения. "
    "Цены не придумывай, бери только из брифа."
)


def read_env_key(name: str) -> str:
    """Достаёт значение переменной из .env, ничего не печатая."""
    env_path = HERE / ".env"
    if not env_path.exists():
        sys.exit("Нет файла .env")
    for line in env_path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        if key.strip() == name:
            value = value.strip().strip('"').strip("'")
            if not value:
                sys.exit(f"В .env переменная {name} пустая")
            return value
    sys.exit(f"В .env нет переменной {name}")


def main() -> None:
    api_key = read_env_key("OPENROUTER_API_KEY")
    brief = (HERE / "brief.md").read_text(encoding="utf-8")

    # Модель можно сменить: python3 ask_model.py --model=z-ai/glm-5.3:free
    model = MODEL
    for arg in sys.argv[1:]:
        if arg.startswith("--model="):
            model = arg.split("=", 1)[1]
    if not model.endswith(":free"):
        sys.exit("Разрешены только бесплатные модели (с :free в имени)")

    payload = {
        "model": model,
        "messages": [
            {"role": "user", "content": f"{TASK}\n\n--- БРИФ ---\n{brief}"},
        ],
    }
    req = urllib.request.Request(
        URL,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
        method="POST",
    )

    try:
        with urllib.request.urlopen(req, timeout=120) as resp:
            raw = resp.read().decode("utf-8")
    except urllib.error.HTTPError as e:
        # Печатаем только тело ошибки сервера, заголовки запроса (с ключом) — нет.
        sys.exit(f"Ошибка сервера {e.code}: {e.read().decode('utf-8', 'replace')}")
    except urllib.error.URLError as e:
        sys.exit(f"Нет связи с OpenRouter: {e.reason}")

    data = json.loads(raw)
    answer = data["choices"][0]["message"]["content"]

    print("=== ОТВЕТ МОДЕЛИ ===")
    print(answer)

    u = data.get("usage", {})
    print(
        f"\n=== ТОКЕНЫ ({data.get('model', model)}) === "
        f"prompt={u.get('prompt_tokens')} "
        f"completion={u.get('completion_tokens')} "
        f"total={u.get('total_tokens')}"
    )

    if "--raw" in sys.argv:
        print("\n=== СЫРОЙ JSON ОТ СЕРВЕРА ===")
        print(json.dumps(data, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
