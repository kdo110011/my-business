"""Создаёт базу заявок leads.db. Запуск: python3 create_db.py

Повторный запуск безопасен: готовая таблица и заявки в ней остаются как есть.
Поля повторяют форму на сайте. Сами файлы в базе не хранятся, только их названия
(список вида ["эскиз.jpg"]).
В leads.db лежат контакты людей, поэтому файл вписан в .gitignore.
"""

import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).with_name("leads.db")

SCHEMA = """
CREATE TABLE IF NOT EXISTS leads (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    idea       TEXT CHECK (length(idea) <= 2000),
    contact    TEXT NOT NULL CHECK (length(trim(contact)) >= 3 AND length(contact) <= 200),
    files      TEXT NOT NULL DEFAULT '[]'
               CHECK (CASE WHEN json_valid(files)
                           THEN json_type(files) = 'array' AND json_array_length(files) <= 5
                           ELSE 0 END),
    source     TEXT NOT NULL DEFAULT 'сайт',
    status     TEXT NOT NULL DEFAULT 'новая'
               CHECK (status IN ('новая', 'в работе', 'готово')),
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    service    TEXT,
    CHECK (trim(coalesce(idea, '')) <> '' OR files <> '[]')
)
"""


def main():
    connection = sqlite3.connect(DB_PATH)
    with connection:
        connection.execute(SCHEMA)
    count = connection.execute("SELECT COUNT(*) FROM leads").fetchone()[0]
    print(f"База: {DB_PATH.name}")
    print(f"Заявок в таблице: {count}")
    print("Колонки:")
    for _, name, kind, required, default, key in connection.execute("PRAGMA table_info(leads)"):
        notes = []
        if key:
            notes.append("номер, ставится сам")
        if required:
            notes.append("обязательно")
        if default:
            notes.append(f"по умолчанию {default}")
        print(f"  {name:<11}{kind:<8}{', '.join(notes)}")
    connection.close()


if __name__ == "__main__":
    main()
