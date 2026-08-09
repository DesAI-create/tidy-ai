import hmac
import os

from fastapi import Header, HTTPException

SANDBOX_SHARED_SECRET = os.environ.get("SANDBOX_SHARED_SECRET", "")


async def require_sandbox_secret(x_sandbox_secret: str = Header(default="")) -> None:
    if not SANDBOX_SHARED_SECRET or not hmac.compare_digest(x_sandbox_secret, SANDBOX_SHARED_SECRET):
        raise HTTPException(status_code=401, detail="Unauthorized")
