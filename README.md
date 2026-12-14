# Ghost Kit

Find the secret soccer player. Guess from a searchable roster; each guess gets a **similarity rank** from the API. Rank `#1` is the ghost.

## Secret selection

- Daily and session puzzles store the chosen `player_id` in Postgres (or local PGlite).
- New secrets prefer players **not used in the last 180 days**.
- If everyone was used recently, pick the **least-recently-used** player.
- The secret id/name is **not** returned by the API until a winning guess (`rank === 1`).

## API

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/api/puzzle` | Daily puzzle metadata (no secret) |
| `POST` | `/api/puzzle` | `{ "kind": "session" }` → new session puzzle |
| `POST` | `/api/guess` | `{ playerId, kind?, sessionId? }` → rank (+ secret only on win) |
| `GET` | `/api/players` | Full searchable roster |

Set `GHOST_KIT_DEBUG=1` to include debug secret fields in puzzle responses (off by default).

## Develop

```bash
npm install
npm run dev          # http://127.0.0.1:4173 (PGlite when DATABASE_URL unset)
npm run build        # next build + migrate when DATABASE_URL set
```

Published Cursor apps declare Postgres via `cursor-app.json`. Local/dev uses PGlite + `migrations/`.
