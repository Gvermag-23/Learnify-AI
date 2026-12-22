from pydantic import BaseModel, Field
from typing import List, Optional


class PageInfo(BaseModel):
    pageNumber: int
    text: str


class ExtractionResult(BaseModel):
    text: str
    pages: List[PageInfo]
    pageCount: int


class ProcessRequest(BaseModel):
    resourceId: str
    userId: str = ""
    title: str = ""
    fileUrl: str
    type: str


class ProcessResponse(BaseModel):
    resourceId: str
    status: str
    extractedText: Optional[str] = None
    pageCount: Optional[int] = None
    errorMessage: Optional[str] = None
