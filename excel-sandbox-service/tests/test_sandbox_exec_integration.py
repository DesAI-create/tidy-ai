import datetime

import pandas as pd
import pytest

from app.sandbox_exec import CodeValidationError, SandboxExecutionError, run_sandboxed


@pytest.fixture
def checkpoint(tmp_path):
    df = pd.DataFrame({
        "Region": ["Nord", "Sud", "Nord", "Est"],
        "Amount": [100, 200, 50, 75],
    })
    path = tmp_path / "in.parquet"
    df.to_parquet(path, index=False)
    return path


def test_run_sandboxed_executes_and_updates_checkpoint(tmp_path, checkpoint):
    out_path = tmp_path / "out.parquet"
    result = run_sandboxed(
        "df = df.groupby('Region')['Amount'].sum().reset_index()",
        checkpoint, out_path, timeout_seconds=10,
    )

    assert result["columns"] == ["Region", "Amount"]
    assert result["total_rows"] == 3
    assert result["truncated"] is False
    assert sorted(result["rows"]) == sorted([["Est", 75], ["Nord", 150], ["Sud", 200]])

    assert out_path.exists()
    reloaded = pd.read_parquet(out_path)
    assert len(reloaded) == 3


def test_run_sandboxed_rejects_before_spawning_subprocess(tmp_path, checkpoint):
    out_path = tmp_path / "out.parquet"
    with pytest.raises(CodeValidationError):
        run_sandboxed("import os\nos.system('echo hi')", checkpoint, out_path, 10)
    assert not out_path.exists()


def test_run_sandboxed_surfaces_pandas_errors(tmp_path, checkpoint):
    out_path = tmp_path / "out.parquet"
    with pytest.raises(SandboxExecutionError) as exc_info:
        run_sandboxed("df = df['ColonneInexistante']", checkpoint, out_path, 10)
    assert exc_info.value.error_type == "execution"


def test_run_sandboxed_handles_mixed_type_object_column_result(tmp_path, checkpoint):
    # Regression test: generated code can itself introduce a mixed-type
    # object column (e.g. mixing a datetime with a plain string) - the
    # checkpoint write must sanitize it the same way schema_inspect does
    # for the initial load, not just at inspect time.
    out_path = tmp_path / "out.parquet"
    code = (
        "import datetime\n"
        "df['Note'] = [datetime.datetime(2026, 1, 1), 'texte', None, 42]\n"
    )
    result = run_sandboxed(code, checkpoint, out_path, timeout_seconds=10)
    assert result["total_rows"] == 4
    assert out_path.exists()


def test_run_sandboxed_times_out(tmp_path, checkpoint):
    out_path = tmp_path / "out.parquet"
    with pytest.raises(SandboxExecutionError) as exc_info:
        run_sandboxed(
            "i = 0\nwhile True:\n    i += 1",
            checkpoint, out_path, timeout_seconds=2,
        )
    assert exc_info.value.error_type == "timeout"
