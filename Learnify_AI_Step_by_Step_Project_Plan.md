# Learnify AI --- Step-by-Step Project Development Plan

> **Project type:** AI-powered personal learning workspace\
> **Primary goal:** Build a production-minded MERN application that lets
> students upload learning resources and turn them into summaries,
> notes, quizzes, flashcards, audio and source-grounded answers.

------------------------------------------------------------------------

## 1. Product vision

Learnify AI lets a student collect learning materials in one place:

-   PDF files
-   Images and scanned/handwritten notes
-   DOCX and PPTX files
-   YouTube lecture links (when transcripts are available)
-   Pasted text

After a resource is processed, the student can choose an action:

1.  Summarize it
2.  Chat with the resource
3.  Generate MCQs or written questions
4.  Create flashcards
5.  Generate structured study notes
6.  Listen using text-to-speech
7.  Build a revision plan

The application should clearly distinguish between **content extracted
from a source** and **AI-generated content**. For document-based
answers, show citations such as the file name and page number whenever
available.

### MVP definition

The first usable release should support:

-   Account registration, login and logout
-   Upload PDF and TXT files
-   Add a YouTube URL and retrieve its transcript when available
-   Organize resources into subjects/folders
-   Extract and store text
-   Generate summaries
-   Chat with one uploaded resource using RAG
-   Generate a quiz and score an attempt
-   Read generated text aloud using the browser's Web Speech API
-   Show processing status and useful error messages

Do not start with every advanced feature. Finish this MVP first.

------------------------------------------------------------------------

## 2. Recommended technology stack

  -----------------------------------------------------------------------
  Area                    Technology              Responsibility
  ----------------------- ----------------------- -----------------------
  Frontend                React + Vite            User interface

  Styling                 Tailwind CSS            Responsive design

  Routing                 React Router            Pages and protected
                                                  routes

  API calls               Axios                   Communicate with
                                                  backend

  Server state            TanStack Query          Loading, caching and
                                                  mutations

  Main backend            Node.js + Express       REST API and business
                                                  logic

  Database                MongoDB Atlas +         Users, resources,
                          Mongoose                chats, quizzes

  Authentication          bcrypt + JWT in         Secure sessions
                          HTTP-only cookies       

  File storage            Cloudinary or AWS S3    Original uploaded files

  AI service              Python + FastAPI        Document processing and
                                                  RAG

  LLM                     Groq API (or another    Summaries, answers,
                          supported provider)     question generation

  Embeddings              Hugging Face            Convert text chunks to
                          sentence-transformers   vectors

  Vector database         Qdrant                  Store and retrieve
                                                  vectors

  PDF extraction          PyMuPDF or pypdf        Extract text and page
                                                  information

  DOCX extraction         python-docx             Extract Word document
                                                  text

  PPTX extraction         python-pptx             Extract slide text

  OCR                     Tesseract or a suitable Extract text from
                          vision/OCR provider     images

  YouTube transcript      YouTube Transcript API  Retrieve available
                          or supported transcript captions
                          source                  

  Background jobs         Redis + BullMQ (Node)   Process large uploads
                          or Celery (Python)      asynchronously

  Audio                   Web Speech API          Browser-based
                          initially               text-to-speech

  Testing                 Vitest, Supertest,      Frontend, API and
                          Pytest                  AI-service tests

  Deployment              Vercel +                Host application
                          Render/Railway +        components
                          managed data services   
  -----------------------------------------------------------------------

### Stack guidance

-   Keep React, Express and MongoDB as the core application.
-   Use FastAPI as a separate AI/document-processing service.
-   Do not expose LLM, storage or database secrets in frontend code.
-   Start with one LLM provider behind a small service wrapper so it can
    be replaced later.
-   Start with a simple local vector index during experimentation if
    useful; move to Qdrant for the deployed multi-user application.
-   Use one storage provider initially. Do not integrate both Cloudinary
    and S3 without a real requirement.

------------------------------------------------------------------------

## 3. High-level architecture

``` text
                   ┌──────────────────────────┐
                   │      React Frontend      │
                   │ Upload / Library / Chat  │
                   └────────────┬─────────────┘
                                │ HTTPS / REST
                   ┌────────────▼─────────────┐
                   │   Node.js + Express API  │
                   │ Auth / Users / Resources │
                   │ Validation / Permissions │
                   └───────┬───────────┬──────┘
                           │           │
                 metadata  │           │ upload/process request
                           ▼           ▼
                  ┌────────────┐  ┌──────────────────┐
                  │  MongoDB   │  │ Object Storage   │
                  │ App data   │  │ Original files   │
                  └────────────┘  └────────┬─────────┘
                                           │
                                  ┌────────▼─────────┐
                                  │ FastAPI AI       │
                                  │ Processing       │
                                  │ Extract / Chunk  │
                                  │ Embed / Generate │
                                  └───────┬──────────┘
                                          │
                            ┌─────────────┴─────────────┐
                            ▼                           ▼
                    ┌──────────────┐             ┌────────────┐
                    │   Qdrant     │             │ LLM API    │
                    │ Vector data  │             │ Generation │
                    └──────────────┘             └────────────┘
```

### Main request flows

**Upload flow**

1.  User selects a file in React.
2.  Express authenticates the user and validates the file type and size.
3.  The file is stored in object storage.
4.  MongoDB gets a Resource record with `status: "queued"`.
5.  A background job asks the AI service to process the resource.
6.  The AI service extracts text, creates chunks and embeddings, and
    stores vectors in Qdrant.
7.  The resource status changes to `ready` or `failed`.
8.  React displays the latest status.

**RAG question flow**

1.  User asks a question about a resource.
2.  Express checks ownership and permissions.
3.  FastAPI embeds the question and searches Qdrant with the
    user's/resource filters.
4.  The most relevant chunks are passed to the LLM with instructions to
    answer only from supplied context.
5.  The response and source references are returned.
6.  Express saves the conversation and message.
7.  React displays the answer and citations.

------------------------------------------------------------------------

## 4. Suggested folder structure

Use a monorepo so the frontend, main backend and AI service remain in
one repository.

``` text
learnify-ai/
│
├── client/
│   ├── public/
│   └── src/
│       ├── api/
│       ├── assets/
│       ├── components/
│       │   ├── common/
│       │   ├── layout/
│       │   ├── resources/
│       │   ├── chat/
│       │   ├── quiz/
│       │   └── audio/
│       ├── features/
│       │   ├── auth/
│       │   ├── dashboard/
│       │   ├── library/
│       │   ├── summaries/
│       │   ├── tutor/
│       │   ├── quizzes/
│       │   └── flashcards/
│       ├── hooks/
│       ├── pages/
│       ├── routes/
│       ├── utils/
│       ├── App.jsx
│       └── main.jsx
│
├── server/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── validators/
│   │   ├── utils/
│   │   ├── jobs/
│   │   ├── app.js
│   │   └── server.js
│   └── tests/
│
├── ai-service/
│   ├── app/
│   │   ├── api/
│   │   ├── core/
│   │   ├── extractors/
│   │   ├── rag/
│   │   ├── generators/
│   │   ├── schemas/
│   │   └── main.py
│   ├── tests/
│   ├── requirements.txt
│   └── .env.example
│
├── docs/
│   ├── architecture.md
│   └── api-contract.md
├── .gitignore
├── README.md
└── .env.example
```

Keep controllers thin. Put database and business logic in services. Keep
document extraction, retrieval and generation inside the AI service.

------------------------------------------------------------------------

## 5. Database design

These are starting schemas. Add indexes and validation as implementation
progresses.

### User

``` js
{
  name: String,
  email: String,          // unique, indexed
  passwordHash: String,
  avatarUrl: String,
  createdAt: Date,
  updatedAt: Date
}
```

Never store plain-text passwords.

### Folder

``` js
{
  userId: ObjectId,
  name: String,
  subject: String,
  createdAt: Date,
  updatedAt: Date
}
```

### Resource

``` js
{
  userId: ObjectId,
  folderId: ObjectId,     // optional
  title: String,
  type: "pdf" | "image" | "docx" | "pptx" | "youtube" | "text",
  originalFileName: String,
  storageKey: String,     // or provider file identifier
  sourceUrl: String,      // for URL resources
  mimeType: String,
  sizeBytes: Number,
  status: "queued" | "processing" | "ready" | "failed",
  errorMessage: String,
  extractedTextStatus: String,
  pageCount: Number,
  createdAt: Date,
  updatedAt: Date
}
```

### Conversation

``` js
{
  userId: ObjectId,
  resourceIds: [ObjectId],
  title: String,
  createdAt: Date,
  updatedAt: Date
}
```

### Message

``` js
{
  conversationId: ObjectId,
  userId: ObjectId,
  role: "user" | "assistant",
  content: String,
  sources: [
    {
      resourceId: ObjectId,
      page: Number,
      chunkId: String,
      excerpt: String
    }
  ],
  createdAt: Date
}
```

### GeneratedContent

``` js
{
  userId: ObjectId,
  resourceId: ObjectId,
  type: "summary" | "notes" | "flashcards",
  title: String,
  content: Object,
  options: Object,
  createdAt: Date
}
```

### Quiz

``` js
{
  userId: ObjectId,
  resourceId: ObjectId,
  title: String,
  difficulty: "easy" | "medium" | "hard" | "mixed",
  questions: [
    {
      type: "mcq" | "true_false" | "short_answer",
      question: String,
      options: [String],
      correctAnswer: String,
      explanation: String
    }
  ],
  createdAt: Date
}
```

### QuizAttempt

``` js
{
  userId: ObjectId,
  quizId: ObjectId,
  answers: [Object],
  score: Number,
  totalQuestions: Number,
  completedAt: Date
}
```

**Important database rules**

-   Every private resource query must be scoped by the authenticated
    `userId`.
-   Store large extracted text separately or in chunk records if it
    becomes too large.
-   Store vectors in Qdrant, not as huge arrays in ordinary MongoDB
    documents.
-   Add indexes for frequently queried fields such as `userId`,
    `status`, `resourceId` and `conversationId`.
-   Store only the information needed to render citations; do not rely
    on an LLM to invent page numbers.

------------------------------------------------------------------------

## 6. Step-by-step implementation plan

## Phase 0 --- Planning and setup

### Step 1: Finalize the MVP

Write down what version one includes:

-   Authentication
-   Resource library
-   PDF upload
-   Text extraction
-   Summary generation
-   Resource-based chatbot
-   Quiz generation
-   Basic text-to-speech

Put all other ideas in a future-features list.

### Step 2: Create the repository

``` bash
mkdir learnify-ai
cd learnify-ai
git init
mkdir client server ai-service docs
```

Create a README and `.gitignore`. Add `.env.example` files with variable
names only, never real secrets.

### Step 3: Set up the React frontend

``` bash
cd client
npm create vite@latest . -- --template react
npm install
npm install react-router-dom axios @tanstack/react-query
npm install lucide-react
npm install -D tailwindcss
```

Follow the current Tailwind installation instructions for the Vite
version you install.

Create these initial pages:

-   Landing page
-   Register page
-   Login page
-   Dashboard
-   Resource library
-   Resource detail page
-   AI tutor page
-   Quiz page
-   Settings page

Do not connect AI yet. Use temporary mock data to build and test the
interface.

### Step 4: Set up the Express backend

``` bash
cd ../server
npm init -y
npm install express mongoose dotenv cors cookie-parser
npm install bcrypt jsonwebtoken zod
npm install multer helmet express-rate-limit
npm install -D nodemon
```

Create:

-   Express app
-   MongoDB connection
-   Central error handler
-   Not-found handler
-   Request validation
-   Environment configuration

**Milestone:** React can call a test Express endpoint and receive a
response.

------------------------------------------------------------------------

## Phase 1 --- Authentication and core MERN

### Step 5: Build authentication

Implement:

-   Register
-   Login
-   Logout
-   Get current user
-   Password hashing with bcrypt
-   JWT in a secure HTTP-only cookie
-   Authentication middleware
-   Protected frontend routes

For production, configure cookie `Secure`, `SameSite`, CORS and CSRF
protection appropriately for your deployment setup.

**Test:** A user cannot access another user's private resources by
changing an ID.

### Step 6: Build the dashboard layout

Create:

-   Sidebar navigation
-   Top navigation bar
-   User profile menu
-   Recent resources
-   Resource count
-   Quick action buttons
-   Empty states and loading states

### Step 7: Build folders and resource CRUD

Implement:

-   Create folder
-   Rename folder
-   Delete folder
-   List folders
-   Add text resource
-   View resource
-   Rename resource
-   Delete resource

**Milestone:** A logged-in user can organize and manage text resources
without any AI integration.

------------------------------------------------------------------------

## Phase 2 --- File upload and extraction

### Step 8: Add PDF upload

Start with PDF only.

-   Validate MIME type and file size on the server.
-   Generate a safe storage key.
-   Upload to Cloudinary or S3.
-   Save resource metadata in MongoDB.
-   Show upload progress in React.
-   Add delete functionality that also removes the stored file where
    appropriate.

Do not trust the filename or MIME type supplied by the browser alone.

### Step 9: Extract PDF text using Python

Set up FastAPI:

``` bash
cd ../ai-service
python -m venv venv
```

Activate the environment, then install the initial dependencies:

``` bash
pip install fastapi uvicorn python-multipart
pip install pymupdf pydantic python-dotenv
```

Create an extraction endpoint that accepts a securely authorized file
reference or a short-lived signed URL.

Return structured data:

``` json
{
  "text": "Extracted PDF content...",
  "pages": [
    {
      "pageNumber": 1,
      "text": "Content from page one..."
    }
  ]
}
```

Preserve page numbers so future chatbot answers can cite their sources.

### Step 10: Add more resource formats

Implement one format at a time:

1.  TXT
2.  DOCX
3.  PPTX
4.  Images with OCR
5.  YouTube transcript
6.  Pasted text

For images, handle OCR failures and low-quality scans gracefully.

For YouTube, handle unavailable captions, unsupported videos and
transcript-language differences.

### Step 11: Add processing status

Use statuses:

``` text
queued → processing → ready
                   ↘ failed
```

For the first prototype, processing can be synchronous for small files.
Before production, move long-running extraction and embedding work to
background jobs.

**Milestone:** Users can upload supported resources and see extracted
text and processing status.

------------------------------------------------------------------------

## Phase 3 --- AI summaries and generation

### Step 12: Connect an LLM provider

Create one backend service responsible for LLM calls.

Responsibilities:

-   Read API key from server environment variables.
-   Send prompts to the provider.
-   Validate provider responses.
-   Handle timeouts and rate limits.
-   Log safe error information.
-   Set token and input-size limits.

Never call the provider directly from React with a private API key.

### Step 13: Implement summary generation

Add summary options:

-   Short
-   Detailed
-   Bullet points
-   Chapter-wise
-   Beginner-friendly
-   Exam-oriented

Flow:

1.  User opens a resource.
2.  User selects a summary type.
3.  React calls Express.
4.  Express verifies resource ownership.
5.  Express requests generation from FastAPI.
6.  FastAPI sends extracted content to the LLM.
7.  Generated output is saved.
8.  React displays the result.

For large documents, summarize in sections and combine the section
summaries rather than sending unlimited text in one request.

### Step 14: Generate notes and flashcards

Use structured JSON output and validate it before saving.

Flashcard example:

``` json
{
  "cards": [
    {
      "front": "What is normalization?",
      "back": "A process of organizing database tables to reduce redundancy."
    }
  ]
}
```

Add edit, delete, save and review actions.

### Step 15: Generate quizzes

Allow users to select:

-   Difficulty
-   Number of questions
-   Question format
-   Topics or chapters

Generate questions with answer explanations.

Validate the generated schema. Do not accept malformed model output as a
valid quiz.

**Milestone:** A student can generate and save summaries, flashcards and
quizzes from uploaded material.

------------------------------------------------------------------------

## Phase 4 --- RAG and AI tutor

### Step 16: Learn and implement chunking

Use a recursive character text splitter or an equivalent approach.

Initial experimental configuration:

``` python
chunk_size = 1000
chunk_overlap = 200
```

These are starting values, not universal settings. Evaluate retrieval
quality and adjust them.

Keep metadata for each chunk:

-   User ID
-   Resource ID
-   Page number or slide number
-   Chunk ID
-   Source title

### Step 17: Generate embeddings

Use a sentence-transformer embedding model such as `all-MiniLM-L6-v2`.

For each chunk:

1.  Generate the embedding.
2.  Store the vector in Qdrant.
3.  Store resource and page metadata as payload.
4.  Ensure the vector belongs to the correct user and resource.

### Step 18: Implement semantic retrieval

When a user asks a question:

1.  Embed the question.
2.  Search Qdrant.
3.  Apply user and resource filters.
4.  Retrieve the most relevant chunks.
5.  Send those chunks to the LLM.
6.  Return the answer and source metadata.

### Step 19: Add chat with one document

Create a prompt that instructs the model to:

-   Use the retrieved content as its evidence.
-   Say when the answer is not present in the sources.
-   Avoid fabricating citations.
-   Give a clear beginner-friendly explanation when requested.

Display source file and page information under the answer.

### Step 20: Add multi-document chat

Allow a user to select several resources or an entire folder.

Only retrieve resources the authenticated user is authorized to access.

### Step 21: Save conversation history

Save:

-   Conversation title
-   Selected resource IDs
-   User messages
-   Assistant messages
-   Source references
-   Timestamps

Add rename, delete and continue-chat functionality.

**Milestone:** The AI tutor can answer questions from one or more
selected resources with source references.

------------------------------------------------------------------------

## Phase 5 --- Audio and examination features

### Step 22: Add text-to-speech

Start with the browser Web Speech API:

-   Play
-   Pause
-   Resume
-   Stop
-   Select an available voice
-   Change playback rate

Test voice availability across browsers. Browser speech synthesis does
not guarantee identical voices on every device.

Later, add a server-side TTS provider if downloadable audio is required.

### Step 23: Add quiz attempts and scoring

Implement:

-   Start quiz
-   Answer questions
-   Submit quiz
-   Calculate score on the backend
-   Display explanations
-   Save attempts
-   Show previous results

Do not trust a score calculated only in the browser.

### Step 24: Add adaptive revision

Track incorrect quiz topics.

Recommend:

-   Re-read relevant source pages
-   Review related flashcards
-   Generate a new quiz
-   Listen to the summary

Initially use simple rules based on quiz performance. You do not need
machine learning for this feature.

------------------------------------------------------------------------

## Phase 6 --- Advanced features

Implement these after the MVP works:

-   Voice-based questions
-   Study planner
-   Spaced repetition
-   Mind map generation
-   Document comparison
-   Export summaries to PDF
-   Search across all resources
-   Multilingual responses
-   Lecture timestamp references
-   Study streaks and analytics
-   Shared study folders

------------------------------------------------------------------------

## 7. API endpoint plan

Prefix: `/api/v1`

### Authentication

  Method   Endpoint           Purpose
  -------- ------------------ ----------------
  POST     `/auth/register`   Create account
  POST     `/auth/login`      Login
  POST     `/auth/logout`     Logout
  GET      `/auth/me`         Current user

### Folders

  Method   Endpoint         Purpose
  -------- ---------------- ----------------------
  POST     `/folders`       Create folder
  GET      `/folders`       List folders
  PATCH    `/folders/:id`   Rename/update folder
  DELETE   `/folders/:id`   Delete folder

### Resources

  Method   Endpoint                  Purpose
  -------- ------------------------- -------------------
  POST     `/resources/upload`       Upload file
  POST     `/resources/text`         Add pasted text
  POST     `/resources/youtube`      Add lecture URL
  GET      `/resources`              List resources
  GET      `/resources/:id`          Resource details
  GET      `/resources/:id/status`   Processing status
  DELETE   `/resources/:id`          Delete resource

### AI generation

  Method   Endpoint                         Purpose
  -------- -------------------------------- ---------------------------------
  POST     `/ai/resources/:id/summary`      Generate summary
  POST     `/ai/resources/:id/notes`        Generate notes
  POST     `/ai/resources/:id/flashcards`   Generate flashcards
  POST     `/ai/resources/:id/quiz`         Generate quiz
  POST     `/ai/chat`                       Ask AI about selected resources

### Conversations and quizzes

  Method   Endpoint                  Purpose
  -------- ------------------------- ---------------------
  GET      `/conversations`          List conversations
  GET      `/conversations/:id`      Get conversation
  DELETE   `/conversations/:id`      Delete conversation
  POST     `/quizzes/:id/attempts`   Submit quiz attempt
  GET      `/quizzes/:id/attempts`   Get quiz history

Every private endpoint must authenticate the user and verify ownership
of the relevant resource.

------------------------------------------------------------------------

## 8. Environment variables

Create separate `.env` files for the client, Express server and AI
service.

### Server `.env.example`

``` env
PORT=5000
MONGODB_URI=
JWT_SECRET=
CLIENT_URL=
AI_SERVICE_URL=
STORAGE_PROVIDER=
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

### AI service `.env.example`

``` env
GROQ_API_KEY=
QDRANT_URL=
QDRANT_API_KEY=
EMBEDDING_MODEL=
```

Never commit real `.env` files, API keys, database credentials or
user-uploaded documents to GitHub.

------------------------------------------------------------------------

## 9. Security and reliability checklist

Before deployment, verify:

-   [ ] Passwords are hashed.
-   [ ] Authentication cookies are HTTP-only and configured securely.
-   [ ] Cross-origin requests are restricted to trusted origins.
-   [ ] Upload size and file types are validated on the server.
-   [ ] File storage is private by default.
-   [ ] Users cannot access other users' resources.
-   [ ] Qdrant searches apply user/resource filters.
-   [ ] AI API keys remain server-side.
-   [ ] Rate limits exist on upload and AI endpoints.
-   [ ] Large processing tasks run asynchronously.
-   [ ] Errors do not expose stack traces or secrets.
-   [ ] Resource deletion also handles related vectors and stored files.
-   [ ] AI-generated answers clearly communicate uncertainty.
-   [ ] Uploaded content is treated as untrusted input; document text
    cannot override system instructions.
-   [ ] Tests cover authorization and cross-user access.

------------------------------------------------------------------------

## 10. Testing plan

### Frontend

-   Registration and login validation
-   Upload progress
-   Empty states
-   Processing states
-   API error handling
-   Responsive layout

### Express backend

-   Auth endpoints
-   Resource CRUD
-   File validation
-   User ownership checks
-   Rate limiting
-   Quiz scoring

### AI service

-   PDF extraction
-   Empty or scanned PDF handling
-   OCR errors
-   Chunking and metadata
-   Retrieval relevance
-   No-answer behavior
-   Structured JSON validation
-   LLM timeout and rate-limit behavior

### End-to-end scenario

1.  Register a new user.
2.  Upload a PDF.
3.  Wait for processing to complete.
4.  Generate a summary.
5.  Ask a question about the PDF.
6.  Verify that the answer includes a correct source reference.
7.  Generate a quiz.
8.  Submit answers and view the score.
9.  Log in as another user and verify that the first user's document is
    inaccessible.

------------------------------------------------------------------------

## 11. Suggested 10-week schedule

  Week   Main target
  ------ ------------------------------------------
  1      Planning, setup, UI and authentication
  2      Dashboard, folders and resource CRUD
  3      PDF upload, storage and text extraction
  4      Other formats and processing status
  5      LLM integration, summaries and notes
  6      Embeddings, Qdrant and basic RAG
  7      AI tutor, citations and chat history
  8      Quiz generation, attempts and flashcards
  9      Text-to-speech, analytics and polish
  10     Testing, deployment, README and demo

The schedule is a guide. Spend extra time on a phase if you cannot
explain or debug it independently.

------------------------------------------------------------------------

## 12. Definition of done

The project is ready to showcase when:

-   A new user can register and securely log in.
-   A user can upload and organize supported learning resources.
-   The application extracts text and reports processing failures
    clearly.
-   A user can generate summaries and quizzes from their resources.
-   The tutor answers questions using retrieved document content.
-   Answers display grounded source references when available.
-   Quiz attempts and learning history are saved.
-   The application is deployed and usable.
-   The GitHub README explains setup, architecture, features and
    limitations.
-   You can explain the request flow, database design, RAG pipeline,
    authentication and security decisions in an interview.

------------------------------------------------------------------------

## 13. Build rules to improve your engineering skills

1.  Build one feature at a time.
2.  Write the API contract before connecting frontend and backend.
3.  Understand each file you add.
4.  Try to debug errors before asking AI to rewrite code.
5.  Ask AI for explanations, hints and code reviews rather than blindly
    copying full modules.
6.  Commit working milestones to Git.
7.  Test each backend route in Postman before integrating it with React.
8.  Keep a `DECISIONS.md` file explaining why you chose important
    technologies.
9.  Record known limitations honestly.
10. Do not add advanced features until the MVP is stable.

## 14. First task --- Start here

Your first milestone is deliberately small:

-   [ ] Create the `learnify-ai` GitHub repository.
-   [ ] Create `client`, `server`, `ai-service` and `docs` folders.
-   [ ] Set up React + Vite.
-   [ ] Set up Express.
-   [ ] Connect Express to MongoDB Atlas.
-   [ ] Create a `/api/v1/health` endpoint.
-   [ ] Call that endpoint from React.
-   [ ] Commit the working setup.

**Do not start with RAG or the chatbot.** First make sure the frontend,
backend and database communicate correctly. Then build the project in
the order above.

------------------------------------------------------------------------

**Project name:** Learnify AI\
**Suggested tagline:** *One place for all your learning. Learn it your
way.*
