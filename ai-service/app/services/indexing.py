from app.services.chunking import chunk_pages
from app.services.embeddings import embed_texts
from app.services.vector_store import delete_resource, upsert_chunks


def index_pages(*, user_id: str, resource_id: str, title: str, pages: list[dict]) -> int:
    """Replace all vectors for a resource with fresh page-anchored chunks."""
    delete_resource(user_id, resource_id)
    chunks = chunk_pages(
        user_id=user_id,
        resource_id=resource_id,
        title=title,
        pages=pages,
    )
    if not chunks:
        return 0
    vectors = embed_texts([c.text for c in chunks])
    upsert_chunks(chunks, vectors)
    return len(chunks)
