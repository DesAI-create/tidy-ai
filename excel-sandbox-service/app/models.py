from typing import Any

from pydantic import BaseModel


class ColumnInfo(BaseModel):
    name: str
    dtype: str


class InspectResponse(BaseModel):
    sandbox_session_id: str
    sheets: list[str]
    active_sheet: str
    columns: list[ColumnInfo]
    row_count: int
    sample_rows: list[dict[str, Any]]


class ExecuteRequest(BaseModel):
    sandbox_session_id: str
    code: str


class ExecuteResponse(BaseModel):
    columns: list[str]
    rows: list[list[Any]]
    total_rows: int
    truncated: bool
    checkpoint_updated: bool


class ExportRequest(BaseModel):
    sandbox_session_id: str


class ErrorDetail(BaseModel):
    error: str
    error_type: str
