# Omni Audit

Omni Audit is a compliance assistant that extracts policy PDFs, stores searchable chunks, and generates Gemini embeddings asynchronously with BullMQ.

## Prerequisites

- Node.js 20 or newer
- Docker Desktop, or local PostgreSQL and Redis installations
- A Gemini API key with access to `gemini-embedding-001` and the configured chat model

## Local setup

1. Copy `.env.example` to `.env` and set `GEMINI_API_KEY` and `JWT_SECRET`.
2. Start PostgreSQL and Redis:

```powershell
docker compose up -d
```

3. Install dependencies and initialize the database:

```powershell
npm install
npm run migrate
```

4. Run the API, PDF worker, and client in separate terminals:

```powershell
npm start
npm run worker
npm run client
```

The API is available at `http://localhost:3000` and the client at `http://localhost:5173`.

## Processing behavior

Uploads parse the PDF and store 4500-character chunks with 200-character overlap before returning. Embeddings are generated asynchronously by BullMQ in batches of 10 texts. A document becomes `completed` only after all chunk embeddings are stored, and only completed documents can answer questions.

Embedding retries log the BullMQ job id, batch number, payload character count, API call count, retry count, and full Gemini 429 response. Successful batches are persisted immediately, so a retried job resumes from chunks that still lack embeddings.

## Verification

```powershell
npm test
npm run client:build
```
