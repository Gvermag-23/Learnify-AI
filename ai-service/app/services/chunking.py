"""Recursive character text chunker that preserves exact page numbers."""
from app.schemas.chunking import ChunkInput

CHUNK_SIZE = 1000
CHUNK_OVERLAP = 200
SEPARATORS = ["\n\n", "\n", ". ", " ", ""]


def _split_text(text: str, chunk_size: int, overlap: int) -> list[str]:
    """Split text recursively on natural boundaries with overlap."""
    text = text.strip()
    if not text:
        return []
    if len(text) <= chunk_size:
        return [text]

    separator = next((s for s in SEPARATORS if s in text), "")
    if separator:
        pieces = text.split(separator)
    else:
        pieces = [text]

    chunks: list[str] = []
    current = ""
    for piece in pieces:
        candidate = f"{current}{separator}{piece}" if current else piece
        if len(candidate) <= chunk_size:
            current = candidate
        else:
            if current:
                chunks.append(current.strip())
            if len(piece) > chunk_size:
                chunks.extend(_split_text(piece, chunk_size, overlap))
                current = ""
            else:
                current = piece
            # Carry trailing context for overlap
            if overlap > 0 and chunks:
                tail = chunks[-1][-overlap:]
                if current and not current.startswith(tail):
                    current = tail + current

    if current.strip():
        chunks.append(current.strip())
    return [c for c in chunks if c]


def chunk_pages(
    *,
    user_id: str,
    resource_id: str,
    title: str,
    pages: list[dict],
    chunk_size: int = CHUNK_SIZE,
    overlap: int = CHUNK_OVERLAP,
) -> list[ChunkInput]:
    """Produce page-anchored chunks so citations never invent page numbers."""
    chunks: list[ChunkInput] = []
    counter = 0
    for page in pages:
        page_number = int(page.get("pageNumber") or 1)
        text = page.get("text") or ""
        for part in _split_text(text, chunk_size, overlap):
            counter += 1
            chunks.append(
                ChunkInput(
                    chunkId=f"{resource_id}:p{page_number}:c{counter}",
                    userId=user_id,
                    resourceId=resource_id,
                    page=page_number,
                    sourceTitle=title,
                    text=part,
                )
            )
    return chunks
