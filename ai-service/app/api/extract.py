from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, field_validator
from urllib.parse import urlparse
import tempfile
import os
import requests

from app.extractors.pdf import extract_pdf
from app.schemas.extraction import ExtractionResult, ProcessRequest, ProcessResponse
from app.core.config import SERVER_URL, AI_SERVICE_SECRET
from app.core.security import require_service_secret
from app.services.indexing import index_pages

router = APIRouter()

ALLOWED_UPLOAD_HOSTS = {"res.cloudinary.com", "api.cloudinary.com"}


def validate_file_url(url: str) -> str:
    """Only allow downloading from our Cloudinary account to prevent SSRF."""
    parsed = urlparse(url)
    if parsed.scheme != "https" or parsed.hostname not in ALLOWED_UPLOAD_HOSTS:
        raise HTTPException(status_code=400, detail="Invalid file URL host")
    return url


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


@router.post("/extract", response_model=ExtractionResult, dependencies=[Depends(require_service_secret)])
def extract_pdf_endpoint(request: ExtractRequest):
    """Download a file from Cloudinary and extract text with page numbers."""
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


@router.post("/process", response_model=ProcessResponse, dependencies=[Depends(require_service_secret)])
def process_resource(request: ProcessRequest):
    """Process a resource: download, extract, update server status."""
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
                pages = result["pages"]
            else:
                with open(tmp_path, "r", encoding="utf-8", errors="replace") as f:
                    extracted_text = f.read()
                page_count = 1
                pages = [{"pageNumber": 1, "text": extracted_text}]

            # Index page-anchored chunks for RAG tutor chat.
            if request.userId:
                index_pages(
                    user_id=request.userId,
                    resource_id=request.resourceId,
                    title=request.title,
                    pages=pages,
                )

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
