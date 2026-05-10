# Greatcoach

Coaching conversations with great minds from history.

## Stack

- Vite + React + TypeScript (frontend)
- Express + `tsx` + `@anthropic-ai/sdk` (backend, local dev)
- GitHub Pages (hosting, via GitHub Actions)
- Supabase (managed Postgres + Auth, runs on AWS) for users and conversation history
- Anthropic Claude (Sonnet 4.6 default, Haiku 4.5 for cheap tasks)

The backend is a thin local proxy: the browser never sees `ANTHROPIC_API_KEY`. The same handler will move behind AWS Lambda for production.

## Auth + persistence

Auth is handled by **Supabase Auth** — we never roll our own. The frontend uses `@supabase/auth-ui-react` for sign-in / sign-up and the SDK for session management. The backend verifies the user's JWT on every request via `supabase.auth.getUser(token)` and only writes on behalf of the authenticated user.

Schema (see [`supabase/migrations/0001_init_persistence.sql`](supabase/migrations/0001_init_persistence.sql)):

- `public.users` — shadow of `auth.users` (id, display_name, created_at). Auto-populated by an `on auth.users insert` trigger.
- `public.conversations` — `(id, user_id, persona_id, started_at, title)`.
- `public.messages` — `(id, conversation_id, role, content, created_at, input_tokens, output_tokens, cache_creation_input_tokens, cache_read_input_tokens, latency_ms)`.

Row-Level Security is enabled on all three tables with policies that constrain `auth.uid() = user_id` (or, for messages, the parent conversation's user_id), so even direct browser access via the anon key cannot read another user's data.

To apply the migration locally with the Supabase CLI:

```bash
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
```

### Logging policy

Server logs `chat.cost` (token counts, cache hits, latency, persona, model) per turn — never message content, never persona prompts, never raw user identifiers. The user id is hashed before it appears in any log line.

## Develop

```bash
npm install
cp .env.example .env.local   # then set ANTHROPIC_API_KEY
npm run server               # backend on :8787 (streams Claude responses)
npm run dev                  # frontend on :5173 (proxies /api → :8787)
```

### API

All `/api/*` routes except `/api/health` require an `Authorization: Bearer <supabase-access-token>` header.

```
POST /api/chat
Content-Type: application/json
Authorization: Bearer <supabase access token>

{
  "personaId": "marcus-aurelius",
  "conversationId": "<existing id, optional>",
  "messages": [{ "role": "user", "content": "How do I face setbacks?" }],
  "speed": "default"   // or "fast" for Haiku
}
```

`POST /api/chat` creates a conversation when `conversationId` is omitted, persists the user message before streaming, and persists the assistant message with token + latency telemetry on `done`.

```
GET  /api/conversations                     # list current user's conversations
POST /api/conversations { personaId }       # create empty conversation
GET  /api/conversations/:id/messages        # full message history (owner only)
```

The response is `text/event-stream`:

- `event: ready`  — `{ personaId, model }`
- `event: delta`  — `{ text }` per streamed chunk
- `event: done`   — `{ stopReason, usage }` with token counts (incl. cache hits)
- `event: error`  — `{ status, message }` on failure

Persona system prompts are sent with `cache_control: { type: "ephemeral" }` so the persona prefix is cached across turns. Server logs one structured `chat.cost` line per request with `{personaId, model, inputTokens, outputTokens, cacheReadInputTokens, cacheCreationInputTokens, durationMs}` — no message content is logged.

### Required env vars

Frontend (`VITE_*`, inlined into the bundle — anon key only, never secrets):

| Var | Purpose |
|-----|---------|
| `VITE_SUPABASE_URL` | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Public anon key (RLS-gated) |

Server-only (never prefix `VITE_`):

| Var | Purpose | Default |
|-----|---------|---------|
| `ANTHROPIC_API_KEY` | Anthropic key (required) | — |
| `SUPABASE_URL` | Same as `VITE_SUPABASE_URL` | — |
| `SUPABASE_ANON_KEY` | Used to verify user JWTs | — |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-side writes (bypasses RLS); never ship to client | — |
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
