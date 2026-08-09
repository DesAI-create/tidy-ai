import io
import json
import re
from pathlib import Path

import pandas as pd

MAX_SAMPLE_ROWS = 5
MAX_HEADER_SCAN_ROWS = 30
_THOUSANDS_NUMBER_RE = re.compile(r"^-?\d{1,3}(,\d{3})*(\.\d+)?$|^-?\d+(\.\d+)?$")


def _detect_header_row(raw: pd.DataFrame) -> int:
    """Real-world exports (this one included) often pad the top of the file
    with fully blank rows before the real header - naively using row 0 as
    the header then produces "Unnamed: N" columns and shifts every real
    header down into the data. Skip leading rows where every cell is empty
    and use the first non-blank row as the header instead.
    """
    limit = min(MAX_HEADER_SCAN_ROWS, len(raw))
    for i in range(limit):
        row = raw.iloc[i]
        if row.notna().any() and (row.astype(str).str.strip() != "").any():
            return i
    return 0


def _type_category(v) -> str:
    if isinstance(v, bool):
        return "bool"
    if isinstance(v, (int, float)):
        return "number"
    if isinstance(v, str):
        return "str"
    return "other"  # datetime, Timestamp, etc.


def _coerce_thousands_separated_numbers(df: pd.DataFrame) -> pd.DataFrame:
    """Amount columns exported with a comma thousands-separator (e.g.
    "16,565" or "1,489,025") come through as quoted CSV/Excel text, not
    numbers - pandas has no way to know they're numeric. Left as text,
    the very first "somme des montants" question fails or silently sums
    strings. Detect columns where every non-null value matches a
    thousands-grouped number and convert them to real numeric dtype.
    """
    df = df.copy()
    for col in df.columns:
        if df[col].dtype != "object":
            continue
        s = df[col]
        non_null = s.dropna().astype(str).str.strip()
        if non_null.empty or not non_null.map(lambda v: bool(_THOUSANDS_NUMBER_RE.match(v))).all():
            continue
        cleaned = s.where(s.isna(), s.astype(str).str.replace(",", "", regex=False))
        df[col] = pd.to_numeric(cleaned, errors="coerce")
    return df


def _make_parquet_safe(df: pd.DataFrame) -> pd.DataFrame:
    """Real-world spreadsheets often have "object" columns that genuinely mix
    types (e.g. a stray column with some datetime cells, some numbers, some
    blank/text cells) - pyarrow can't infer a single arrow type for those
    and to_parquet() raises. Only stringify columns that are ACTUALLY mixed
    (more than one type category among non-null values); a uniform column
    (all datetimes, all numbers, ...) is left alone so pyarrow can still
    infer its natural type.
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


def inspect_and_checkpoint(
    file_bytes: bytes, sheet_name: str | None, checkpoint_out: Path, filename: str = ""
) -> dict:
    is_csv = filename.lower().endswith(".csv")

    if is_csv:
        raw = pd.read_csv(io.BytesIO(file_bytes), header=None)
        header_row = _detect_header_row(raw)
        df = pd.read_csv(io.BytesIO(file_bytes), header=header_row)
        sheets = ["CSV"]
        active_sheet = "CSV"
    else:
        excel_file = pd.ExcelFile(io.BytesIO(file_bytes), engine="openpyxl")
        sheets = excel_file.sheet_names
        if not sheets:
            raise ValueError("Le fichier ne contient aucune feuille.")
        active_sheet = sheet_name if sheet_name in sheets else sheets[0]
        raw = excel_file.parse(active_sheet, header=None)
        header_row = _detect_header_row(raw)
        df = excel_file.parse(active_sheet, header=header_row)

    if df.empty:
        raise ValueError("La feuille sélectionnée est vide.")

    df = _coerce_thousands_separated_numbers(df)
    df = _make_parquet_safe(df)
    df.to_parquet(checkpoint_out, index=False)

    sample = df.head(MAX_SAMPLE_ROWS)
    sample_rows = json.loads(sample.to_json(orient="records", date_format="iso"))

    return {
        "sheets": sheets,
        "active_sheet": active_sheet,
        "columns": [{"name": str(c), "dtype": str(df[c].dtype)} for c in df.columns],
        "row_count": int(len(df)),
        "sample_rows": sample_rows,
    }
