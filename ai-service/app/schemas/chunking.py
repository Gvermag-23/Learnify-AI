from pydantic import BaseModel, Field


class ChunkInput(BaseModel):
    chunkId: str
    userId: str
    resourceId: str
    page: int
    sourceTitle: str
    text: str = Field(..., min_length=1)


class PagePayload(BaseModel):
    pageNumber: int
    text: str


class IndexRequest(BaseModel):
    userId: str = Field(..., min_length=1)
    resourceId: str = Field(..., min_length=1)
    title: str = Field(default="")
    type: str = Field(default="pdf")
    pages: list[PagePayload] = Field(default_factory=list)
    text: str = Field(default="")


class IndexResponse(BaseModel):
    resourceId: str
    chunksIndexed: int


class DeleteIndexRequest(BaseModel):
    userId: str = Field(..., min_length=1)
    resourceId: str = Field(..., min_length=1)


class ChatSource(BaseModel):
    resourceId: str
    title: str
    page: int
    chunkId: str
    excerpt: str


class HistoryMessage(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    userId: str = Field(..., min_length=1)
    question: str = Field(..., min_length=1, max_length=2000)
    resourceIds: list[str] = Field(default_factory=list)
    history: list[HistoryMessage] = Field(default_factory=list)
    beginnerFriendly: bool = False


class ChatResponse(BaseModel):
    answer: str
    sources: list[ChatSource]
    retrievedCount: int
