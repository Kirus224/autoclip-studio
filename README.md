# AutoClip Studio (Frontend + API Dev Stub)

Web app para produtividade (dashboard para auto-clipper).

## Stack

- React + Vite + Tailwind (via CDN)
- TanStack Query (React Query)
- Axios (API client)

## API (OpenAPI)

A UI consome estritamente os endpoints definidos em `openapi.yml` (na raiz do repo).

- Base URL via env: `VITE_API_BASE_URL` (default: `http://localhost:8080`).
- MVP local: sem login/auth (API publica).

## Instalacao (Frontend + Backend)

```bash
cd autoclip-studio
npm run install:all
```

## Rodando (Frontend + Backend)

```bash
cd autoclip-studio
npm run dev:all
```

Por padrao:

- Frontend: `http://localhost:3000`
- API: `http://localhost:8080`

## Rodando separado

```bash
cd autoclip-studio
npm run dev
```

```bash
cd autoclip-studio
npm run dev:api
```

## Smoke test (API)

```bash
cd autoclip-studio
npm run smoke:api
```

## Primeiro uso (fluxo recomendado)

1. `/sources`: crie uma Source (ex: platform `youtube`, `twitch`, etc).
2. `/ingests`: crie um Ingest apontando para a Source e um `raw_video_url`.
3. Abra o Ingest e clique `Reprocess` (cria um job `process`).
4. `/clips` ou `/review`: revise candidatos, aprove/rejeite.
5. `/publishing`: registre uma account (metadata) e publique/agende clips aprovados.
