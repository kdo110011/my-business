"""Запись заявки из бота в таблицу leads (PostgreSQL на Railway).

Единственная операция: один INSERT. Никаких CREATE, UPDATE, DELETE: таблицу и её схему
создаёт сервер сайта (db/leads.sql). Адрес базы берётся только из DATABASE_URL.
"""
import logging
import os

import asyncpg

log = logging.getLogger("di3d.db")

SOURCE = "бот"
_pool = None


async def _get_pool():
    global _pool
    if _pool is None:
        _pool = await asyncpg.create_pool(os.environ["DATABASE_URL"], min_size=1, max_size=2,
                                          timeout=10, command_timeout=10)
    return _pool


async def insert_lead(idea, contact, service):
    """Записывает заявку, возвращает её номер. Статус «новая» ставит сама таблица."""
    pool = await _get_pool()
    return await pool.fetchval(
        "INSERT INTO leads (idea, contact, files, service, source) "
        "VALUES ($1, $2, '[]'::jsonb, $3, $4) RETURNING id",
        idea, contact, service, SOURCE,
    )


async def close():
    if _pool is not None:
        await _pool.close()
