"""Standalone script executed as a fresh, resource-limited subprocess per call.

Not imported by the FastAPI app - invoked via subprocess with the generated
code piped through stdin, so it never shares memory or state with the
parent process. Deliberately minimal: no filesystem/network access beyond
reading the checkpoint in and writing the checkpoint out.
"""

import contextlib
import io
import json
import sys

import numpy as np
import pandas as pd

SAFE_BUILTINS = {
    "len": len, "range": range, "str": str, "int": int, "float": float,
    "bool": bool, "list": list, "dict": dict, "tuple": tuple, "set": set,
    "sum": sum, "min": min, "max": max, "sorted": sorted, "abs": abs,
    "round": round, "enumerate": enumerate, "zip": zip, "map": map,
    "filter": filter, "all": all, "any": any, "reversed": reversed,
    "print": print,
    # __import__ is needed for "import datetime"/"import re" etc. to work at
    # runtime. This doesn't widen the sandbox: validate_code() already
    # rejects any module outside ALLOWED_IMPORTS via static AST inspection
    # before this subprocess is ever spawned, so by the time code reaches
    # here every import statement it contains has already been vetted.
    "__import__": __import__,
}

MAX_PREVIEW_ROWS = 200


def _type_category(v) -> str:
    if isinstance(v, bool):
        return "bool"
    if isinstance(v, (int, float)):
        return "number"
    if isinstance(v, str):
        return "str"
    return "other"  # datetime, Timestamp, etc.


def _make_parquet_safe(df: pd.DataFrame) -> pd.DataFrame:
    """Same rationale as schema_inspect._make_parquet_safe: generated code
    can just as easily produce a genuinely mixed-type object column (e.g. a
    column that ends up with both strings and datetimes after a
    transformation) as the original file could - guard the checkpoint
    write here too. Only stringify actually-mixed columns, not uniform
    ones, so a real datetime column stays a datetime column.
    """
    df = df.copy()
    for col in df.columns:
        if df[col].dtype != "object":
            continue
        non_null = df[col].dropna()
        categories = {_type_category(v) for v in non_null}
        if len(categories) > 1:
            df[col] = df[col].map(lambda v: v if v is None else str(v))
    return df


def main() -> int:
    checkpoint_in, checkpoint_out = sys.argv[1], sys.argv[2]
    code = sys.stdin.buffer.read().decode("utf-8")

    df = pd.read_parquet(checkpoint_in)
    exec_globals = {"pd": pd, "np": np, "df": df, "__builtins__": SAFE_BUILTINS}

    # Swallow stray prints from generated code so they can't corrupt the
    # single JSON payload this script writes to stdout at the end.
    with contextlib.redirect_stdout(io.StringIO()):
        exec(compile(code, "<generated>", "exec"), exec_globals)

    result = exec_globals.get("df")
    if not isinstance(result, pd.DataFrame):
        result = pd.DataFrame(result) if result is not None else df

    result = _make_parquet_safe(result)
    result.to_parquet(checkpoint_out, index=False)

    preview = result.head(MAX_PREVIEW_ROWS)
    rows = json.loads(preview.to_json(orient="values", date_format="iso"))

    payload = {
        "columns": [str(c) for c in result.columns],
        "rows": rows,
        "total_rows": int(len(result)),
        "truncated": len(result) > MAX_PREVIEW_ROWS,
    }
    sys.stdout.write(json.dumps(payload, default=str))
    return 0


if __name__ == "__main__":
    sys.exit(main())
