import asyncio
import io
import logging
import os
from contextlib import asynccontextmanager

import pandas as pd
from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import Response

from .auth import require_sandbox_secret
from .checkpoints import checkpoint_path, new_session_id, sweep_expired
from .models import ExecuteRequest, ExportRequest
from .sandbox_exec import CodeValidationError, SandboxExecutionError, run_sandboxed
from .schema_inspect import inspect_and_checkpoint

logger = logging.getLogger("excel_sandbox")

SWEEP_INTERVAL_SECONDS = 3600


async def _sweep_loop() -> None:
    while True:
        await asyncio.sleep(SWEEP_INTERVAL_SECONDS)
        try:
            removed = sweep_expired()
            if removed:
                logger.info("Checkpoint sweep removed %d expired file(s)", removed)
        except Exception:
            logger.exception("Checkpoint sweep failed")


@asynccontextmanager
async def lifespan(_: FastAPI):
    task = asyncio.create_task(_sweep_loop())
    yield
    task.cancel()


app = FastAPI(title="excel-sandbox-service", lifespan=lifespan)


@app.get("/v1/healthz")
async def healthz():
    return {"status": "ok"}


@app.post("/v1/inspect", dependencies=[Depends(require_sandbox_secret)])
async def inspect(file: UploadFile = File(...), sheet_name: str | None = Form(default=None)):
    file_bytes = await file.read()
    sandbox_session_id = new_session_id()
    out_path = checkpoint_path(sandbox_session_id)

    try:
        result = await asyncio.to_thread(
            inspect_and_checkpoint, file_bytes, sheet_name, out_path, file.filename or ""
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e)) from e
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Fichier illisible : {e}") from e

    return {"sandbox_session_id": sandbox_session_id, **result}


@app.post("/v1/execute", dependencies=[Depends(require_sandbox_secret)])
async def execute(req: ExecuteRequest):
    in_path = checkpoint_path(req.sandbox_session_id)
    if not in_path.exists():
        raise HTTPException(status_code=404, detail="Session inconnue ou expirée.")

    timeout_seconds = int(os.environ.get("EXEC_TIMEOUT_SECONDS", "10"))
    tmp_out = in_path.with_suffix(".parquet.tmp")

    try:
        result = await asyncio.to_thread(run_sandboxed, req.code, in_path, tmp_out, timeout_seconds)
    except CodeValidationError as e:
        raise HTTPException(status_code=422, detail={"error": str(e), "error_type": "validation"}) from e
    except SandboxExecutionError as e:
        raise HTTPException(status_code=422, detail={"error": str(e), "error_type": e.error_type}) from e

    tmp_out.replace(in_path)
    return {**result, "checkpoint_updated": True}


@app.post("/v1/export", dependencies=[Depends(require_sandbox_secret)])
async def export(req: ExportRequest):
    in_path = checkpoint_path(req.sandbox_session_id)
    if not in_path.exists():
        raise HTTPException(status_code=404, detail="Session inconnue ou expirée.")

    df = await asyncio.to_thread(pd.read_parquet, in_path)
    buffer = io.BytesIO()
    df.to_excel(buffer, index=False, engine="openpyxl")

    return Response(
        content=buffer.getvalue(),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    )
