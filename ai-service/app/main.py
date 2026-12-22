from fastapi import FastAPI
from app.api.extract import router as extract_router
from app.api.generate import router as generate_router
from app.api.rag import router as rag_router

app = FastAPI(title="Learnify AI Service", version="0.1.0")

app.include_router(extract_router, prefix="/api")
app.include_router(generate_router, prefix="/api/generate")
app.include_router(rag_router, prefix="/api")


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.get("/")
async def root():
    return {"message": "Learnify AI Service is running"}
