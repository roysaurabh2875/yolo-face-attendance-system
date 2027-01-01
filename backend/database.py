import os
from pathlib import Path
from urllib.parse import quote_plus

from dotenv import dotenv_values, load_dotenv
from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, sessionmaker

PROJECT_DIR = Path(__file__).resolve().parent.parent


def _resolve_private_dir() -> Path:
    configured = (os.getenv("PRIVATE_DATA_DIR") or "").strip()
    if configured:
        return Path(configured)
    local_app_data = (os.getenv("LOCALAPPDATA") or "").strip()
    if local_app_data:
        return Path(local_app_data) / "FaceAttendancePrivate"
    return PROJECT_DIR / "data" / "private"


# Load project .env first (preferred unified config), then legacy database.env / Private dir fallbacks
if (PROJECT_DIR / ".env").is_file():
    load_dotenv(PROJECT_DIR / ".env")
if (PROJECT_DIR / "database.env").is_file():
    load_dotenv(PROJECT_DIR / "database.env", override=False)

PRIVATE_DIR = _resolve_private_dir()

if (PRIVATE_DIR / "database.env").is_file():
    for _key, _val in dotenv_values(PRIVATE_DIR / "database.env").items():
        if _val is None:
            continue
        _cur = os.getenv(_key)
        if not _cur or (_cur.startswith("your_") and _cur.endswith("_here")):
            os.environ[_key] = _val

# Prefer full DATABASE_URL if provided (e.g., Railway/Render/Aiven/RDS deployments)
_raw_db_url = (os.getenv("DATABASE_URL") or "").strip()
if _raw_db_url:
    DATABASE_URL = _raw_db_url
else:
    HOST = os.getenv("DB_HOST", "127.0.0.1").strip()
    PORT = os.getenv("DB_PORT", "3306").strip()
    NAME = os.getenv("DB_NAME", "face_attendance").strip()
    USER = (os.getenv("DB_USER") or "root").strip()
    PASSWORD = (os.getenv("DB_PASSWORD") or "").strip()

    if not USER:
        raise RuntimeError(
            "Database credentials are missing. Configure DATABASE_URL or DB_* values in .env."
        )

    DATABASE_URL = (
        f"mysql+pymysql://{quote_plus(USER)}:"
        f"{quote_plus(PASSWORD)}@{HOST}:{PORT}/{NAME}"
    )

engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,
)

SessionLocal = sessionmaker(
    bind=engine,
    autoflush=False,
    expire_on_commit=False,
)


class Base(DeclarativeBase):
    pass


def get_db():
    with SessionLocal() as db:
        yield db


def test_connection():
    with engine.connect() as connection:
        connection.execute(text("SELECT 1"))

    print("MySQL connected successfully!")
