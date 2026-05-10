# Greatcoach

Coaching conversations with great minds from history.

## Stack

- Vite + React + TypeScript (frontend)
- Express + `tsx` + `@anthropic-ai/sdk` (backend, local dev)
- GitHub Pages (hosting, via GitHub Actions)
- Anthropic Claude (Sonnet 4.6 default, Haiku 4.5 for cheap tasks)

The backend is a thin local proxy: the browser never sees `ANTHROPIC_API_KEY`. The same handler will move behind AWS Lambda for production.

## Develop

```bash
npm install
cp .env.example .env.local   # then set ANTHROPIC_API_KEY
npm run server               # backend on :8787 (streams Claude responses)
npm run dev                  # frontend on :5173 (proxies /api → :8787)
```

### Chat API

```
POST /api/chat
Content-Type: application/json

{
  "personaId": "marcus-aurelius",
  "messages": [{ "role": "user", "content": "How do I face setbacks?" }],
  "speed": "default"   // or "fast" for Haiku
}
```

The response is `text/event-stream`:

- `event: ready`  — `{ personaId, model }`
- `event: delta`  — `{ text }` per streamed chunk
- `event: done`   — `{ stopReason, usage }` with token counts (incl. cache hits)
- `event: error`  — `{ status, message }` on failure

Persona system prompts are sent with `cache_control: { type: "ephemeral" }` so the persona prefix is cached across turns. Server logs one structured `chat.cost` line per request with `{personaId, model, inputTokens, outputTokens, cacheReadInputTokens, cacheCreationInputTokens, durationMs}` — no message content is logged.

### Required env vars (server-only — never prefix `VITE_`)

| Var | Purpose | Default |
|-----|---------|---------|
| `ANTHROPIC_API_KEY` | Anthropic key (required) | — |
| `PORT` | Backend port | `8787` |
| `CORS_ORIGIN` | Allowed origin | `http://localhost:5173` |
| `ANTHROPIC_MODEL` | Persona model | `claude-sonnet-4-6` |
| `ANTHROPIC_MODEL_FAST` | Fast/cheap model | `claude-haiku-4-5` |

## Build

```bash
npm run build
npm run preview
```

## Deploy

Pushes to `main` deploy automatically via `.github/workflows/deploy.yml`. The repo's GitHub Pages source must be set to **GitHub Actions** in repo settings.

## Env

Copy `.env.example` to `.env.local`. Never commit secrets. Vars prefixed with `VITE_` are inlined into the client bundle — keep secrets out of those.

## Approved infra (per AGENTS.md)

- Hosting: Lovable / Superblocks / GitHub Pages
- Cloud: AWS / GCP / Azure
