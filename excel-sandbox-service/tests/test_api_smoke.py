import datetime
import io

import pandas as pd
import pytest
from fastapi.testclient import TestClient

from app import checkpoints


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(checkpoints, "CHECKPOINT_DIR", tmp_path)
    monkeypatch.setattr("app.auth.SANDBOX_SHARED_SECRET", "test-secret")
    from app.main import app
    return TestClient(app)


@pytest.fixture
def auth_headers():
    return {"X-Sandbox-Secret": "test-secret"}


@pytest.fixture
def sample_xlsx_bytes():
    df = pd.DataFrame({"Region": ["Nord", "Sud"], "Montant": [100, 200]})
    buf = io.BytesIO()
    df.to_excel(buf, index=False, engine="openpyxl")
    return buf.getvalue()


def test_healthz_no_auth_required(client):
    res = client.get("/v1/healthz")
    assert res.status_code == 200


def test_inspect_requires_secret(client, sample_xlsx_bytes):
    res = client.post("/v1/inspect", files={"file": ("f.xlsx", sample_xlsx_bytes)})
    assert res.status_code == 401


def test_full_inspect_execute_export_cycle(client, auth_headers, sample_xlsx_bytes):
    inspect_res = client.post(
        "/v1/inspect", headers=auth_headers, files={"file": ("f.xlsx", sample_xlsx_bytes)}
    )
    assert inspect_res.status_code == 200, inspect_res.text
    body = inspect_res.json()
    assert body["row_count"] == 2
    assert {c["name"] for c in body["columns"]} == {"Region", "Montant"}
    session_id = body["sandbox_session_id"]

    exec_res = client.post(
        "/v1/execute", headers=auth_headers,
        json={"sandbox_session_id": session_id, "code": "df = df[df['Montant'] > 150]"},
    )
    assert exec_res.status_code == 200, exec_res.text
    exec_body = exec_res.json()
    assert exec_body["total_rows"] == 1
    assert exec_body["rows"] == [["Sud", 200]]

    export_res = client.post("/v1/export", headers=auth_headers, json={"sandbox_session_id": session_id})
    assert export_res.status_code == 200
    assert export_res.headers["content-type"].startswith("application/vnd.openxmlformats")
    reloaded = pd.read_excel(io.BytesIO(export_res.content))
    assert list(reloaded["Region"]) == ["Sud"]


def test_execute_rejects_unsafe_code(client, auth_headers, sample_xlsx_bytes):
    inspect_res = client.post(
        "/v1/inspect", headers=auth_headers, files={"file": ("f.xlsx", sample_xlsx_bytes)}
    )
    session_id = inspect_res.json()["sandbox_session_id"]

    exec_res = client.post(
        "/v1/execute", headers=auth_headers,
        json={"sandbox_session_id": session_id, "code": "import os\nos.system('echo hi')"},
    )
    assert exec_res.status_code == 422
    assert exec_res.json()["detail"]["error_type"] == "validation"


def test_execute_unknown_session_returns_404(client, auth_headers):
    res = client.post(
        "/v1/execute", headers=auth_headers,
        json={"sandbox_session_id": "does-not-exist", "code": "df = df"},
    )
    assert res.status_code == 404


def test_inspect_handles_mixed_type_object_column(client, auth_headers):
    # Regression test: real-world spreadsheets can have a stray column
    # (e.g. from a merged header cell) mixing datetimes with blanks/text,
    # which pyarrow can't infer a single type for unless sanitized first.
    df = pd.DataFrame({
        "Region": ["Nord", "Sud", "Est"],
        "Unnamed: 1": [datetime.datetime(2026, 1, 1), "note", None],
    })
    buf = io.BytesIO()
    df.to_excel(buf, index=False, engine="openpyxl")

    res = client.post("/v1/inspect", headers=auth_headers, files={"file": ("messy.xlsx", buf.getvalue())})
    assert res.status_code == 200, res.text
    assert res.json()["row_count"] == 3


def test_inspect_skips_blank_leading_rows_in_csv(client, auth_headers):
    # Regression test: real-world exports often pad the top of the file with
    # fully blank rows before the real header - this used to produce
    # "Unnamed: N" columns and shift the real header down into the data.
    csv_bytes = (
        b",,,\n,,,\n,,,\n"
        b"Region,Montant,Anne\n"
        b"Nord,100,2026\n"
        b"Sud,200,2026\n"
    )
    res = client.post("/v1/inspect", headers=auth_headers, files={"file": ("data.csv", csv_bytes)})
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["row_count"] == 2
    assert {c["name"] for c in body["columns"]} == {"Region", "Montant", "Anne"}
    assert not any(c["name"].startswith("Unnamed") for c in body["columns"])


def test_inspect_skips_blank_leading_rows_in_xlsx(client, auth_headers):
    raw = pd.DataFrame([[None, None], [None, None], ["Region", "Montant"], ["Nord", 100], ["Sud", 200]])
    buf = io.BytesIO()
    raw.to_excel(buf, index=False, header=False, engine="openpyxl")

    res = client.post("/v1/inspect", headers=auth_headers, files={"file": ("data.xlsx", buf.getvalue())})
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["row_count"] == 2
    assert {c["name"] for c in body["columns"]} == {"Region", "Montant"}


def test_inspect_coerces_thousands_separated_amounts(client, auth_headers):
    # Regression test: amount columns quoted with a comma thousands
    # separator (common in French/African financial exports, e.g.
    # "1,489,025") must become real numbers, not text, so a "sum the
    # amounts" question works on the first try.
    csv_bytes = (
        b'Region,Montant\n'
        b'Nord,"16,565"\n'
        b'Sud,"1,489,025"\n'
        b'Est,0\n'
    )
    res = client.post("/v1/inspect", headers=auth_headers, files={"file": ("data.csv", csv_bytes)})
    assert res.status_code == 200, res.text
    body = res.json()
    montant_col = next(c for c in body["columns"] if c["name"] == "Montant")
    assert montant_col["dtype"] in ("int64", "float64")

    exec_res = client.post(
        "/v1/execute", headers=auth_headers,
        json={"sandbox_session_id": body["sandbox_session_id"], "code": "df = df[['Montant']].sum().to_frame().T"},
    )
    assert exec_res.status_code == 200, exec_res.text
    assert exec_res.json()["rows"] == [[1505590]]


def test_inspect_accepts_csv(client, auth_headers):
    csv_bytes = b"Region,Montant\nNord,100\nSud,200\n"
    res = client.post("/v1/inspect", headers=auth_headers, files={"file": ("data.csv", csv_bytes)})
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["row_count"] == 2
    assert {c["name"] for c in body["columns"]} == {"Region", "Montant"}

    exec_res = client.post(
        "/v1/execute", headers=auth_headers,
        json={"sandbox_session_id": body["sandbox_session_id"], "code": "df = df[df['Montant'] > 150]"},
    )
    assert exec_res.status_code == 200, exec_res.text
    assert exec_res.json()["rows"] == [["Sud", 200]]
