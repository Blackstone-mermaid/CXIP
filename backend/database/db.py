"""
SQLite database layer.
- Built into Python — zero installation required.
- Uses aiosqlite for async access (FastAPI compatible).
- Stores JSON blobs for flexible schema (mimics MongoDB document style).
- Single file: cxip.db — created automatically on first run.
"""
import json
import aiosqlite
from datetime import datetime, timezone
from utils.config import settings

DB_PATH = settings.DB_PATH


async def get_db() -> aiosqlite.Connection:
    db = await aiosqlite.connect(DB_PATH)
    db.row_factory = aiosqlite.Row
    await db.execute("PRAGMA journal_mode=WAL")   # safe concurrent writes
    return db


async def init_db():
    """Create all tables on startup."""
    async with aiosqlite.connect(DB_PATH) as db:
        await db.executescript("""
            CREATE TABLE IF NOT EXISTS users (
                id          INTEGER PRIMARY KEY AUTOINCREMENT,
                name        TEXT NOT NULL,
                email       TEXT NOT NULL UNIQUE,
                password    TEXT NOT NULL,
                role        TEXT NOT NULL DEFAULT 'analyst',
                created_at  TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS datasets (
                id           INTEGER PRIMARY KEY AUTOINCREMENT,
                dataset_id   TEXT NOT NULL UNIQUE,
                filename     TEXT,
                file_path    TEXT,
                rows         INTEGER DEFAULT 0,
                columns      INTEGER DEFAULT 0,
                col_names    TEXT,
                detected_cols TEXT,
                missing_pct  TEXT,
                issues       TEXT,
                uploaded_by  TEXT,
                status       TEXT DEFAULT 'queued',
                progress     INTEGER DEFAULT 0,
                error        TEXT,
                created_at   TEXT,
                completed_at TEXT
            );

            CREATE TABLE IF NOT EXISTS results (
                id         INTEGER PRIMARY KEY AUTOINCREMENT,
                dataset_id TEXT NOT NULL,
                kind       TEXT NOT NULL,
                data       TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                UNIQUE(dataset_id, kind)
            );
        """)
        await db.commit()


# ─── User helpers ─────────────────────────────────────────────────────────────

async def user_find_by_email(email: str) -> dict | None:
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        async with db.execute("SELECT * FROM users WHERE email=?", (email,)) as cur:
            row = await cur.fetchone()
            return dict(row) if row else None


async def user_create(name: str, email: str, password: str, role: str = "analyst") -> dict:
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(
            "INSERT INTO users (name,email,password,role,created_at) VALUES (?,?,?,?,?)",
            (name, email, password, role, _now()),
        )
        await db.commit()
    return {"name": name, "email": email, "role": role}


# ─── Dataset helpers ───────────────────────────────────────────────────────────

async def dataset_insert(meta: dict):
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute("""
            INSERT INTO datasets
            (dataset_id,filename,file_path,rows,columns,col_names,detected_cols,
             missing_pct,issues,uploaded_by,status,progress,created_at)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
        """, (
            meta["dataset_id"], meta["filename"], meta["file_path"],
            meta["rows"], meta["columns"],
            json.dumps(meta.get("col_names", [])),
            json.dumps(meta.get("detected_cols", {})),
            json.dumps(meta.get("missing_pct", {})),
            json.dumps(meta.get("issues", [])),
            meta["uploaded_by"], meta["status"], meta["progress"],
            meta["created_at"],
        ))
        await db.commit()


async def dataset_find(dataset_id: str) -> dict | None:
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        async with db.execute("SELECT * FROM datasets WHERE dataset_id=?", (dataset_id,)) as cur:
            row = await cur.fetchone()
            return _unpack_dataset(dict(row)) if row else None


async def dataset_list() -> list:
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        async with db.execute("SELECT * FROM datasets ORDER BY created_at DESC") as cur:
            rows = await cur.fetchall()
            return [_unpack_dataset(dict(r)) for r in rows]


async def dataset_update(dataset_id: str, fields: dict):
    if not fields:
        return
    cols   = ", ".join(f"{k}=?" for k in fields)
    values = list(fields.values()) + [dataset_id]
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(f"UPDATE datasets SET {cols} WHERE dataset_id=?", values)
        await db.commit()


async def dataset_delete(dataset_id: str):
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute("DELETE FROM datasets WHERE dataset_id=?", (dataset_id,))
        await db.execute("DELETE FROM results  WHERE dataset_id=?", (dataset_id,))
        await db.commit()


def _unpack_dataset(row: dict) -> dict:
    for key in ("col_names", "detected_cols", "missing_pct", "issues"):
        if row.get(key):
            try:
                row[key] = json.loads(row[key])
            except Exception:
                pass
    return row


# ─── Results helpers (sentiment, topics, csi, churn, recommendations) ─────────

async def result_upsert(dataset_id: str, kind: str, data: dict):
    """Store any ML result as a JSON blob keyed by (dataset_id, kind)."""
    payload = json.dumps(data, default=str)
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute("""
            INSERT INTO results (dataset_id, kind, data, updated_at)
            VALUES (?,?,?,?)
            ON CONFLICT(dataset_id, kind) DO UPDATE SET data=excluded.data, updated_at=excluded.updated_at
        """, (dataset_id, kind, payload, _now()))
        await db.commit()


async def result_find(dataset_id: str, kind: str) -> dict | None:
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        async with db.execute(
            "SELECT data FROM results WHERE dataset_id=? AND kind=?",
            (dataset_id, kind)
        ) as cur:
            row = await cur.fetchone()
            if not row:
                return None
            try:
                return json.loads(row["data"])
            except Exception:
                return None


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()
