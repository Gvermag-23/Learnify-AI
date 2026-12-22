from fastapi import APIRouter, HTTPException, Header
from pydantic import BaseModel, field_validator
from urllib.parse import urlparse
import tempfile
import os
import requests

from app.extractors.pdf import extract_pdf
from app.schemas.extraction import ExtractionResult, ProcessRequest, ProcessResponse
from app.core.config import SERVER_URL, AI_SERVICE_SECRET

router = APIRouter()

ALLOWED_UPLOAD_HOSTS = {"res.cloudinary.com", "api.cloudinary.com"}


def validate_file_url(url: str) -> str:
    """Only allow downloading from our Cloudinary account to prevent SSRF."""
    parsed = urlparse(url)
    if parsed.scheme != "https" or parsed.hostname not in ALLOWED_UPLOAD_HOSTS:
        raise HTTPException(status_code=400, detail="Invalid file URL host")
    return url


def require_service_secret(x_service_secret: str | None):
    """Reject requests not coming from our Express server."""
    if not AI_SERVICE_SECRET or x_service_secret != AI_SERVICE_SECRET:
        raise HTTPException(status_code=401, detail="Invalid service credentials")


class ExtractRequest(BaseModel):
    fileUrl: str

    @field_validator("fileUrl")
    @classmethod
    def check_url(cls, value: str) -> str:
        return validate_file_url(value)


def report_status(resource_id: str, payload: dict):
    """Callback to Express internal status endpoint with shared secret."""
    requests.patch(
        f"{SERVER_URL}/api/v1/internal/resources/{resource_id}/status",
        json=payload,
        headers={"x-service-secret": AI_SERVICE_SECRET},
        timeout=30,
    ).raise_for_status()


@router.post("/extract", response_model=ExtractionResult)
def extract_pdf_endpoint(
    request: ExtractRequest,
    x_service_secret: str | None = Header(default=None),
):
    """Download a file from Cloudinary and extract text with page numbers."""
    require_service_secret(x_service_secret)

    response = requests.get(request.fileUrl, timeout=30)
    response.raise_for_status()

    with tempfile.NamedTemporaryFile(delete=False, suffix=".pdf") as tmp:
        tmp.write(response.content)
        tmp_path = tmp.name

    try:
        return extract_pdf(tmp_path)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Extraction failed: {str(e)}")
    finally:
        os.unlink(tmp_path)


@router.post("/process", response_model=ProcessResponse)
def process_resource(
    request: ProcessRequest,
    x_service_secret: str | None = Header(default=None),
):
    """Process a resource: download, extract, update server status."""
    require_service_secret(x_service_secret)
    validate_file_url(request.fileUrl)

    try:
        report_status(request.resourceId, {"status": "processing"})

        response = requests.get(request.fileUrl, timeout=30)
        response.raise_for_status()

        suffix = ".pdf" if request.type == "pdf" else ".txt"
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            tmp.write(response.content)
            tmp_path = tmp.name

        try:
            if request.type == "pdf":
                result = extract_pdf(tmp_path)
                extracted_text = result["text"]
                page_count = result["pageCount"]
            else:
                with open(tmp_path, "r", encoding="utf-8", errors="replace") as f:
                    extracted_text = f.read()
                page_count = 1

            report_status(
                request.resourceId,
                {
                    "status": "ready",
                    "extractedTextStatus": "completed",
                    "pageCount": page_count,
                    "extractedText": extracted_text,
                },
            )

            return ProcessResponse(
                resourceId=request.resourceId,
                status="ready",
                extractedText=extracted_text,
                pageCount=page_count,
            )
        finally:
            os.unlink(tmp_path)

    except Exception as e:
        try:
            report_status(
                request.resourceId,
                {
                    "status": "failed",
                    "extractedTextStatus": "failed",
                    "errorMessage": str(e),
                },
            )
        except Exception:
            pass
        return ProcessResponse(
            resourceId=request.resourceId,
            status="failed",
            errorMessage=str(e),
        )
