import { readFileSync } from "node:fs";
import pg from "pg";

for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  if (!line || line.startsWith("#")) continue;
  const i = line.indexOf("=");
  if (i < 1) continue;
  const k = line.slice(0, i);
  const v = line.slice(i + 1).replace(/^"|"$/g, "");
  if (!(k in process.env)) process.env[k] = v;
}

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL missing");
  process.exit(1);
}

const players = JSON.parse(readFileSync("data/players.json", "utf8")).players;
const byId = new Map(players.map((p) => [p.id, p]));

const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  const { rows } = await client.query(
    `select id::text, player_id, kind, puzzle_date::text, created_at::text
     from secrets
     where kind = 'daily' and puzzle_date = (now() at time zone 'utc')::date
     limit 1`,
  );
  if (!rows[0]) {
    console.log("No daily puzzle for today (UTC)");
    process.exit(0);
  }
  const p = byId.get(rows[0].player_id);
  console.log(
    JSON.stringify(
      {
        puzzleId: rows[0].id,
        date: rows[0].puzzle_date,
        playerId: rows[0].player_id,
        name: p?.name ?? "(missing from dataset)",
        nationality: p?.nationality,
        position: p?.position,
      },
      null,
      2,
    ),
  );
} finally {
  await client.end();
}
