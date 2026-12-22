"""Qdrant vector store with user/resource payload isolation."""
import logging
import os
import uuid
from functools import lru_cache

from qdrant_client import QdrantClient, models

from app.core.config import QDRANT_URL, QDRANT_API_KEY
from app.services.embeddings import embedding_dimension

logger = logging.getLogger(__name__)
COLLECTION = "learnify_chunks"
LOCAL_PATH = os.getenv("QDRANT_LOCAL_PATH", "./.qdrant_data")


@lru_cache(maxsize=1)
def get_client() -> QdrantClient:
    """Use Qdrant server when available, otherwise local persistent Qdrant."""
    url = (QDRANT_URL or "").strip()
    if url and url != "http://localhost:6333":
        try:
            client = QdrantClient(url=url, api_key=QDRANT_API_KEY or None, timeout=5)
            client.get_collections()
            logger.info("Using Qdrant server at %s", url)
            return client
        except Exception as exc:
            logger.warning("Qdrant server unavailable (%s); falling back to local storage", type(exc).__name__)

    # Also try localhost server if explicitly running
    if url == "http://localhost:6333":
        try:
            client = QdrantClient(url=url, api_key=QDRANT_API_KEY or None, timeout=2)
            client.get_collections()
            logger.info("Using Qdrant server at %s", url)
            return client
        except Exception:
            pass

    logger.info("Using local persistent Qdrant at %s", LOCAL_PATH)
    return QdrantClient(path=LOCAL_PATH)


def ensure_collection():
    client = get_client()
    if not client.collection_exists(COLLECTION):
        client.create_collection(
            collection_name=COLLECTION,
            vectors_config=models.VectorParams(
                size=embedding_dimension(),
                distance=models.Distance.COSINE,
            ),
        )
        for field in ("userId", "resourceId"):
            client.create_payload_index(
                collection_name=COLLECTION,
                field_name=field,
                field_schema=models.PayloadSchemaType.KEYWORD,
            )


def upsert_chunks(chunks: list, vectors: list[list[float]]):
    if not chunks:
        return
    ensure_collection()
    points = [
        models.PointStruct(
            id=str(uuid.uuid5(uuid.NAMESPACE_URL, chunk.chunkId)),
            vector=vector,
            payload={
                "chunkId": chunk.chunkId,
                "userId": chunk.userId,
                "resourceId": chunk.resourceId,
                "page": chunk.page,
                "sourceTitle": chunk.sourceTitle,
                "text": chunk.text,
            },
        )
        for chunk, vector in zip(chunks, vectors)
    ]
    get_client().upsert(collection_name=COLLECTION, points=points, wait=True)


def delete_resource(user_id: str, resource_id: str):
    try:
        if not get_client().collection_exists(COLLECTION):
            return
    except Exception:
        return
    get_client().delete(
        collection_name=COLLECTION,
        points_selector=models.FilterSelector(
            filter=models.Filter(
                must=[
                    models.FieldCondition(key="userId", match=models.MatchValue(value=user_id)),
                    models.FieldCondition(key="resourceId", match=models.MatchValue(value=resource_id)),
                ]
            )
        ),
        wait=True,
    )


def search(user_id: str, query_vector: list[float], resource_ids: list[str], limit: int = 6) -> list[dict]:
    if not resource_ids:
        return []
    ensure_collection()
    results = get_client().query_points(
        collection_name=COLLECTION,
        query=query_vector,
        limit=limit,
        query_filter=models.Filter(
            must=[
                models.FieldCondition(key="userId", match=models.MatchValue(value=user_id)),
                models.FieldCondition(key="resourceId", match=models.MatchAny(any=resource_ids)),
            ]
        ),
        with_payload=True,
    )
    return [point.payload for point in results.points]
