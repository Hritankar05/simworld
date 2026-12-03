"""Handle NVIDIA credentials supplied by the simulation workspace."""

import re

import httpx
from fastapi import APIRouter, Header, HTTPException, Response

from core.config import get_settings, nvidia_chat_options

router = APIRouter(prefix="/api/nvidia", tags=["nvidia"])


def nvidia_key(authorization: str | None) -> str | None:
    """Return the supplied credential, preserving server defaults for legacy callers."""
    if authorization is None:
        return None
    match = re.fullmatch(r"Bearer (nvapi-\S+)", authorization)
    if not match:
        raise HTTPException(status_code=401, detail="Paste a valid NVIDIA API key.")
    return match.group(1)


@router.post("/verify", status_code=204, response_class=Response)
async def verify_key(authorization: str | None = Header(default=None)) -> Response:
    key = nvidia_key(authorization)
    if not key:
        raise HTTPException(status_code=401, detail="An NVIDIA API key is required.")
    try:
        async with httpx.AsyncClient(timeout=12) as client:
            settings = get_settings()
            result = await client.post(
                "https://integrate.api.nvidia.com/v1/chat/completions",
                headers={"Authorization": f"Bearer {key}"},
                json={
                    "model": settings.NVIDIA_MODEL_TICK,
                    "stream": False,
                    **nvidia_chat_options(settings.NVIDIA_MODEL_TICK),
                    "messages": [{"role": "user", "content": "Reply OK."}],
                    "max_tokens": 4,
                },
            )
    except httpx.RequestError:
        raise HTTPException(status_code=502, detail="Could not reach NVIDIA.") from None
    if result.status_code in (401, 403, 429):
        raise HTTPException(status_code=result.status_code, detail="NVIDIA could not verify this key.")
    if not result.is_success:
        raise HTTPException(status_code=502, detail="Could not verify the key with NVIDIA.")
    return Response(status_code=204)
