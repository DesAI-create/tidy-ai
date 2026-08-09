import os
import time

from app import checkpoints


def test_new_session_id_is_unique() -> None:
    assert checkpoints.new_session_id() != checkpoints.new_session_id()


def test_checkpoint_path_creates_dir(tmp_path, monkeypatch) -> None:
    target = tmp_path / "checkpoints"
    monkeypatch.setattr(checkpoints, "CHECKPOINT_DIR", target)

    session_id = "abc123"
    path = checkpoints.checkpoint_path(session_id)

    assert target.exists()
    assert path == target / "abc123.parquet"


def test_sweep_expired_removes_only_old_files(tmp_path, monkeypatch) -> None:
    monkeypatch.setattr(checkpoints, "CHECKPOINT_DIR", tmp_path)
    monkeypatch.setattr(checkpoints, "TTL_SECONDS", 3600)

    old_file = tmp_path / "old.parquet"
    new_file = tmp_path / "new.parquet"
    old_file.write_bytes(b"x")
    new_file.write_bytes(b"x")

    old_mtime = time.time() - 7200  # 2h in the past
    os.utime(old_file, (old_mtime, old_mtime))

    removed = checkpoints.sweep_expired(now=time.time())

    assert removed == 1
    assert not old_file.exists()
    assert new_file.exists()


def test_sweep_expired_noop_when_dir_missing(tmp_path, monkeypatch) -> None:
    monkeypatch.setattr(checkpoints, "CHECKPOINT_DIR", tmp_path / "does-not-exist")
    assert checkpoints.sweep_expired() == 0
