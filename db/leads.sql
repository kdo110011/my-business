-- Таблица заявок для PostgreSQL на Railway. Повторяет leads.db (create_db.py).
-- Запуск повторно безопасен: готовая таблица и заявки в ней остаются как есть.
-- Отличия от SQLite, смысл тот же: files хранится как JSONB (там был текст с JSON),
-- created_at как время с часовым поясом, номер ставится сам (identity).

CREATE TABLE IF NOT EXISTS leads (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    idea       TEXT CHECK (char_length(idea) <= 2000),
    contact    TEXT NOT NULL CHECK (char_length(btrim(contact)) >= 3 AND char_length(contact) <= 200),
    files      JSONB NOT NULL DEFAULT '[]'::jsonb
               CHECK (jsonb_typeof(files) = 'array' AND jsonb_array_length(files) <= 5),
    source     TEXT NOT NULL DEFAULT 'сайт',
    status     TEXT NOT NULL DEFAULT 'новая'
               CHECK (status IN ('новая', 'в работе', 'готово')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    service    TEXT,
    utm        TEXT CHECK (char_length(utm) <= 200),
    CHECK (btrim(coalesce(idea, '')) <> '' OR files <> '[]'::jsonb)
);

-- Для таблицы, созданной раньше: добавляет колонку с UTM-метками (откуда пришла заявка).
-- Колонка необязательная, старые заявки остаются с пустым значением.
ALTER TABLE leads ADD COLUMN IF NOT EXISTS utm TEXT CHECK (char_length(utm) <= 200);
