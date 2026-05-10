# Greatcoach

Coaching conversations with great minds from history.

## Stack

- Vite + React + TypeScript (frontend)
- GitHub Pages (hosting, via GitHub Actions)
- Anthropic Claude SDK (LLM, wired in [GRE-3](https://github.com/Jiabin-Lu/greatcoach-web))

Backend is deferred until persona chat lands. When it does, it will live behind a serverless proxy on AWS so the Anthropic key never ships to the client.

## Develop

```bash
npm install
npm run dev
```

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
