from fastapi import APIRouter, Depends, HTTPException, Query

from app.core.security import require_service_secret
from app.schemas.chunking import ChatRequest, ChatResponse, DeleteIndexRequest, IndexRequest, IndexResponse
from app.services.indexing import index_pages
from app.services.llm import LLMError
from app.services.rag import answer_question
from app.services.vector_store import delete_resource

router = APIRouter(dependencies=[Depends(require_service_secret)])


@router.post("/rag/index", response_model=IndexResponse)
def index_resource(request: IndexRequest):
    """Chunk and embed a resource's text into Qdrant."""
    try:
        pages = [p.model_dump() for p in request.pages]
        if not pages and request.text.strip():
            pages = [{"pageNumber": 1, "text": request.text}]
        count = index_pages(
            user_id=request.userId,
            resource_id=request.resourceId,
            title=request.title,
            pages=pages,
        )
        return IndexResponse(resourceId=request.resourceId, chunksIndexed=count)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Indexing failed: {type(exc).__name__}")


@router.delete("/rag/resources/{resource_id}")
def delete_indexed_resource(
    resource_id: str,
    userId: str = Query(..., min_length=1),
):
    delete_resource(userId, resource_id)
    return {"status": "deleted", "resourceId": resource_id}


@router.post("/chat", response_model=ChatResponse)
def chat(request: ChatRequest):
    """Answer a question grounded in the user's selected resources."""
    try:
        return answer_question(
            user_id=request.userId,
            question=request.question,
            resource_ids=request.resourceIds,
            history=request.history,
            beginner_friendly=request.beginnerFriendly,
        )
    except LLMError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)
