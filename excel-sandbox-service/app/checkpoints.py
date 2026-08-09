import os
import time
import uuid
from pathlib import Path

CHECKPOINT_DIR = Path(os.environ.get("CHECKPOINT_DIR", "/data/checkpoints"))
TTL_SECONDS = int(os.environ.get("CHECKPOINT_TTL_HOURS", "24")) * 3600


def new_session_id() -> str:
    return str(uuid.uuid4())


def checkpoint_path(sandbox_session_id: str) -> Path:
    CHECKPOINT_DIR.mkdir(parents=True, exist_ok=True)
    return CHECKPOINT_DIR / f"{sandbox_session_id}.parquet"


def sweep_expired(now: float | None = None) -> int:
    if not CHECKPOINT_DIR.exists():
        return 0
    now = now if now is not None else time.time()
    removed = 0
    for f in CHECKPOINT_DIR.glob("*.parquet"):
        if now - f.stat().st_mtime > TTL_SECONDS:
            f.unlink(missing_ok=True)
            removed += 1
    return removed
