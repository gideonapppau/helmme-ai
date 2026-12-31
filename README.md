# helmme

> Save anything. Find what you meant later.

**Website, live:** https://helmme.corsacloud.com

**The app isn't open yet.** It runs on your own computer; the website shows what it does and takes names for a waiting list.

Its own idea: find a save by what else was going on, such as "that rice recipe from when I was looking for a flat".

| Folder | What it holds |
|---|---|
| `apps/site` | The website. See its [README](apps/site/README.md) |
| `apps/web` | The app: search, recent, capture, archive, settings |
| `apps/extension` | The browser button that saves a page |
| `services/api` | The API (Go). Search by what else was going on is in `services/api/around` |
| `db/migrations` | The database, in order |
| `art` | The scripts that draw the 3D pictures and icons |
| `docs` | Start with [docs/README.md](docs/README.md). `APP_CONSTITUTION.md` is the plan every feature is checked against |

## Stack (constitution §67–§70)

Next.js+TS web · Go API · Postgres+pgvector+FTS · Redis · S3-compatible storage ·
Jev decision layer as separate brand (Appendix J: judges closed sets only, via `experimental_evaluate`).

## Run the app

```powershell
docker compose up --build
# apply SQL in order:
Get-ChildItem db/migrations/*.sql | Sort-Object Name | ForEach-Object { Get-Content $_.FullName | docker exec -i helmme-ai-postgres-1 psql -U helmme -d helmme }
cd apps/web; npm install; npm run dev
```

Accounts are off until `BETTER_AUTH_SECRET` is set. Every setting is in [docs/env.md](docs/env.md).

## Run the website

```bash
cd apps/site
npm install
npm run dev
npm test
```

Put it live with `bash scripts/deploy.sh`, only with the owner's OK. The top of that file says how to go back. Afterwards, try "Tell me when it opens" on the live site.

## API

API: `POST /v1/items`, `POST /v1/search`, `GET /v1/recent`, `GET /v1/archive`,
`GET /v1/sources`, `POST /v1/sources/x/bookmarks/import`.
Web: Search · Recent · Capture · Archive · Settings (§3). Synthesis is explicit escalation.

## Invariants (constitution §91 + App. J)

Save → Done. Original immutable, capture≠enrichment, raw wins over derived,
Jev judges closed sets only, memory ("what do I know?") separate from Jev
("what should I do?").
