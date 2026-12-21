# Learnify AI

> One place for all your learning. Learn it your way.

AI-powered personal learning workspace. Students upload learning resources
(PDFs, notes, YouTube lectures, pasted text) and turn them into summaries,
structured notes, quizzes, flashcards, audio, and source-grounded answers.

## Stack

| Area         | Technology                        |
| ------------ | --------------------------------- |
| Frontend     | React + Vite + Tailwind CSS       |
| Main backend | Node.js + Express + MongoDB       |
| AI service   | Python + FastAPI                  |
| LLM          | Groq API                          |
| Embeddings   | sentence-transformers             |
| Vector DB    | Qdrant                            |
| File storage | Cloudinary                        |

## Repository layout

``` text
learnify-ai/
├── client/        # React frontend (Vite)
├── server/        # Express REST API
├── ai-service/    # FastAPI document processing & RAG
└── docs/          # Architecture & API contract
```

## Setup

See each folder's README and `.env.example` files. Never commit real
`.env` files or API keys.

## Current status

Phase 0 — project scaffold.
