from fastapi import Header, HTTPException

from app.core.config import AI_SERVICE_SECRET


def require_service_secret(x_service_secret: str | None = Header(default=None)):
    """Reject requests not coming from our Express server."""
    if not AI_SERVICE_SECRET or x_service_secret != AI_SERVICE_SECRET:
        raise HTTPException(status_code=401, detail="Invalid service credentials")
