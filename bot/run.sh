#!/bin/bash
# Запуск ИИ-консультанта на этом компьютере: bash bot/run.sh
# Берёт токен бота, ключ OpenRouter и ID владельца из .env в корне проекта,
# открывает закрытый туннель к базе Railway и запускает бота.
# Ctrl+C останавливает бота и закрывает туннель. Секреты на экран не выводятся.

set -u
cd "$(dirname "$0")/.." || exit 1

PY="bot/.venv/bin/python"
RAILWAY="$HOME/.railway/bin/railway"

[ -x "$PY" ] || { echo "Нет bot/.venv. Сначала установите пакеты (см. bot/README.md)."; exit 1; }
[ -x "$RAILWAY" ] || { echo "Не найден Railway CLI: $RAILWAY"; exit 1; }
[ -f .env ] || { echo "Нет файла .env в корне проекта."; exit 1; }

if pgrep -f "bot/main.py" >/dev/null; then
  echo "Бот уже запущен в другом окне. Одновременно может работать только один."
  exit 1
fi

# Токен бота, ключ OpenRouter, ID владельца: из .env в переменные окружения этого запуска
set -a
# shellcheck disable=SC1091
. ./.env
set +a

umask 077
TUNNEL_OUT="$(mktemp)"
TUNNEL_PID=""

cleanup() {
  if [ -n "$TUNNEL_PID" ]; then
    pkill -P "$TUNNEL_PID" 2>/dev/null
    kill "$TUNNEL_PID" 2>/dev/null
  fi
  rm -f "$TUNNEL_OUT"
  echo "Бот остановлен, туннель закрыт."
}
trap cleanup EXIT
trap 'exit 130' INT TERM

echo "Открываю туннель к базе..."
"$RAILWAY" connect Postgres --tunnel-only >"$TUNNEL_OUT" 2>&1 &
TUNNEL_PID=$!

for _ in $(seq 1 30); do
  grep -q "tunnel open" "$TUNNEL_OUT" 2>/dev/null && break
  kill -0 "$TUNNEL_PID" 2>/dev/null || { echo "Туннель не открылся. Проверьте, что вы вошли в Railway (railway whoami)."; exit 1; }
  sleep 1
done

DATABASE_URL="$("$PY" -I bot/tunnel_url.py "$TUNNEL_OUT")" || exit 1
export DATABASE_URL

echo "Туннель открыт. Запускаю бота. Остановка: Ctrl+C."
"$PY" bot/main.py
