/**
 * Seasonal roster sync: refresh latest clubs from API-Football for the seed roster,
 * then write data/players.json as the on-disk backup the app loads.
 *
 * Usage:
 *   npm run sync-roster
 *   npm run sync-roster -- --dry-run --limit=20
 *   npm run sync-roster -- --delay=400 --player=donnarumma
 *
 * Note: avoid `--only=` — npm reserves that flag.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const playersPath = join(root, "data", "players.json");
const API_BASE = "https://v3.football.api-sports.io";

function loadEnvFile(filePath) {
  if (!existsSync(filePath)) return;
  for (const line of readFileSync(filePath, "utf8").split(/\r?\n/)) {
    if (!line || line.startsWith("#")) continue;
    const i = line.indexOf("=");
    if (i < 1) continue;
    const k = line.slice(0, i).trim();
    const v = line.slice(i + 1).trim().replace(/^["']|["']$/g, "");
    if (!(k in process.env)) process.env[k] = v;
  }
}

loadEnvFile(join(root, ".env.local"));
loadEnvFile(join(root, ".env"));

function parseArgs(argv) {
  const out = { dryRun: false, limit: 0, delay: 350, player: "" };
  for (const arg of argv) {
    if (arg === "--dry-run") out.dryRun = true;
    else if (arg.startsWith("--limit=")) out.limit = Number(arg.slice(8)) || 0;
    else if (arg.startsWith("--delay=")) out.delay = Number(arg.slice(8)) || 350;
    else if (arg.startsWith("--player=")) out.player = arg.slice(9).toLowerCase();
  }
  return out;
}

function currentSeasonYear(now = new Date()) {
  return now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
}

function normalizeKey(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/æ/g, "ae")
    .replace(/ø/g, "o")
    .replace(/ł/g, "l")
    .replace(/ß/g, "ss")
    .replace(/œ/g, "oe")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function nameTokens(name) {
  return normalizeKey(name).split(" ").filter(Boolean);
}

function birthYearFromDate(iso) {
  if (!iso || iso.length < 4) return null;
  const year = Number.parseInt(iso.slice(0, 4), 10);
  return Number.isFinite(year) ? year : null;
}

function nationalityMatches(roster, apiCountry) {
  const a = normalizeKey(roster);
  const b = normalizeKey(apiCountry);
  return a === b || a.includes(b) || b.includes(a);
}

function profileNameMatches(rosterName, apiName, extra = {}) {
  const partsName = [extra.firstname, extra.lastname]
    .filter((part) => typeof part === "string" && part.trim() !== "")
    .join(" ");
  if (partsName && normalizeKey(rosterName) === normalizeKey(partsName)) return true;

  const roster = nameTokens(rosterName);
  const api = nameTokens(apiName);
  if (!roster.length || !api.length) return false;
  if (normalizeKey(rosterName) === normalizeKey(apiName)) return true;
  const rosterLast = roster[roster.length - 1];
  const apiLast = api[api.length - 1];
  if (rosterLast !== apiLast) return false;
  if (roster.length === 1) return true;
  const rosterFirst = roster[0];
  const apiFirst = api[0];
  if (rosterFirst === apiFirst || api.includes(rosterFirst)) return true;
  if (apiFirst.length === 1 && rosterFirst.startsWith(apiFirst)) return true;
  if (rosterFirst.length === 1 && apiFirst.startsWith(rosterFirst)) return true;
  return false;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function apiGet(path, params, key) {
  const url = new URL(`${API_BASE}${path.startsWith("/") ? path : `/${path}`}`);
  for (const [name, value] of Object.entries(params ?? {})) {
    url.searchParams.set(name, String(value));
  }
  const res = await fetch(url, {
    headers: { "x-apisports-key": key },
    cache: "no-store",
  });
  if (!res.ok) {
    return { ok: false, status: res.status, data: null, errors: `HTTP ${res.status}` };
  }
  const json = await res.json();
  if (json.errors && Object.keys(json.errors).length) {
    return { ok: false, status: res.status, data: null, errors: json.errors };
  }
  if (!Array.isArray(json.response)) {
    return { ok: false, status: res.status, data: null, errors: "invalid response" };
  }
  return { ok: true, status: res.status, data: json.response, errors: null };
}

function upsertLatestClub(clubs, apiClubName) {
  const key = normalizeKey(apiClubName);
  if (!key) return { clubs, changed: false };
  if (normalizeKey(clubs.at(-1) ?? "") === key) {
    return { clubs, changed: false };
  }
  const prior = clubs.find((c) => normalizeKey(c) === key);
  const next = clubs.filter((c) => normalizeKey(c) !== key);
  next.push(prior ?? apiClubName.trim());
  return { clubs: next, changed: true };
}

function latestClubFromTeams(teams, seasonsWanted) {
  let best = null;
  for (const entry of teams) {
    const name = entry?.team?.name;
    if (!name || typeof name !== "string") continue;
    const seasons = Array.isArray(entry.seasons) ? entry.seasons : [];
    for (const season of seasons) {
      if (!seasonsWanted.includes(season)) continue;
      if (!best || season > best.season) {
        best = { season, name: name.trim() };
      }
    }
  }
  return best;
}

async function loadCachedApiIds() {
  const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!url) return new Map();
  const client = new pg.Client({ connectionString: url });
  try {
    await client.connect();
    const { rows } = await client.query(
      `select player_id, api_football_id
       from player_photos
       where api_football_id is not null`,
    );
    return new Map(rows.map((r) => [r.player_id, Number(r.api_football_id)]));
  } catch {
    return new Map();
  } finally {
    await client.end().catch(() => {});
  }
}

async function resolveApiId(player, key, delayMs) {
  if (player.apiFootballId) return { id: player.apiFootballId, error: null };

  const tokens = nameTokens(player.name);
  const searchTerm = tokens.length > 1 ? tokens[tokens.length - 1] : tokens[0];
  if (!searchTerm || searchTerm.length < 3) return null;

  await sleep(delayMs);
  const profilesRes = await apiGet("/players/profiles", { search: searchTerm }, key);
  if (!profilesRes.ok) {
    return { id: null, error: profilesRes.errors };
  }

  const profiles = profilesRes.data.map((row) => row?.player ?? row);
  const candidates = profiles.filter((profile) => {
    if (
      !profileNameMatches(player.name, profile.name ?? "", {
        firstname: profile.firstname,
        lastname: profile.lastname,
      })
    ) {
      return false;
    }
    const birthYear = birthYearFromDate(profile.birth?.date);
    if (birthYear !== null && birthYear !== player.birthYear) return false;
    if (profile.nationality && !nationalityMatches(player.nationality, profile.nationality)) {
      return false;
    }
    return true;
  });

  if (candidates.length === 1) return { id: candidates[0].id, error: null };

  // Prefer a candidate who has teams in recent seasons.
  const season = currentSeasonYear();
  const wanted = [season, season - 1];
  for (const profile of candidates.slice(0, 5)) {
    await sleep(delayMs);
    const teamsRes = await apiGet("/players/teams", { player: profile.id }, key);
    if (!teamsRes.ok) continue;
    if (latestClubFromTeams(teamsRes.data, wanted)) return { id: profile.id, error: null };
  }

  return { id: candidates[0]?.id ?? null, error: null };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const key =
    process.env.API_FOOTBALL_KEY?.trim() ||
    process.env.APISPORTS_KEY?.trim() ||
    "";
  if (!key) {
    console.error("Missing API_FOOTBALL_KEY (or APISPORTS_KEY) in env.");
    process.exit(1);
  }

  const file = JSON.parse(readFileSync(playersPath, "utf8"));
  let players = Array.isArray(file.players) ? file.players : [];
  if (args.player) {
    players = players.filter(
      (p) =>
        String(p.id).toLowerCase().includes(args.player) ||
        String(p.name).toLowerCase().includes(args.player),
    );
  }
  if (args.limit > 0) players = players.slice(0, args.limit);

  const season = currentSeasonYear();
  const seasonsWanted = [season, season - 1];
  const cachedIds = await loadCachedApiIds();

  console.log(
    `Syncing ${players.length} players for seasons ${seasonsWanted.join(", ")}` +
      (args.dryRun ? " (dry-run)" : ""),
  );

  const byId = new Map((file.players ?? []).map((p) => [p.id, { ...p }]));
  let updated = 0;
  let matched = 0;
  let unmatched = 0;
  let unchanged = 0;
  let errors = 0;

  for (const seed of players) {
    const player = byId.get(seed.id) ?? { ...seed };
    if (!player.apiFootballId && cachedIds.has(player.id)) {
      player.apiFootballId = cachedIds.get(player.id);
    }

    try {
      let apiId = player.apiFootballId ?? null;
      if (!apiId) {
        const resolved = await resolveApiId(player, key, args.delay);
        if (resolved.error) {
          errors += 1;
          byId.set(player.id, player);
          console.log(`  ! ${player.name} — API error ${JSON.stringify(resolved.error)}`);
          continue;
        }
        apiId = resolved.id;
      }
      if (!apiId) {
        unmatched += 1;
        byId.set(player.id, player);
        console.log(`  ? ${player.name} — no API match`);
        continue;
      }

      matched += 1;
      player.apiFootballId = apiId;

      await sleep(args.delay);
      const teamsRes = await apiGet("/players/teams", { player: apiId }, key);
      if (!teamsRes.ok) {
        errors += 1;
        byId.set(player.id, player);
        console.log(`  ! ${player.name} — teams fetch failed ${JSON.stringify(teamsRes.errors)}`);
        continue;
      }

      const latest = latestClubFromTeams(teamsRes.data, seasonsWanted);
      if (!latest) {
        unchanged += 1;
        byId.set(player.id, player);
        console.log(`  · ${player.name} — no club in last 2 seasons`);
        continue;
      }

      const before = player.clubs ?? [];
      const { clubs, changed } = upsertLatestClub(before, latest.name);
      player.clubs = clubs;
      byId.set(player.id, player);

      if (changed) {
        updated += 1;
        console.log(
          `  ✓ ${player.name} — ${before.at(-1) ?? "∅"} → ${clubs.at(-1)} (${latest.season})`,
        );
      } else {
        unchanged += 1;
        console.log(`  · ${player.name} — already ${clubs.at(-1)}`);
      }
    } catch (err) {
      errors += 1;
      console.log(`  ! ${player.name} — ${err?.message ?? err}`);
      byId.set(player.id, player);
    }
  }

  const nextPlayers = (file.players ?? []).map((p) => {
    const updatedPlayer = byId.get(p.id);
    return updatedPlayer ? { ...p, ...updatedPlayer, index: p.index } : p;
  });

  const payload = {
    generatedAt: file.generatedAt ?? new Date().toISOString(),
    syncedAt: new Date().toISOString(),
    syncSeason: season,
    source: "api-football",
    count: nextPlayers.length,
    players: nextPlayers,
  };

  if (!args.dryRun) {
    writeFileSync(playersPath, JSON.stringify(payload));
    console.log(`\nWrote backup → ${playersPath}`);
  } else {
    console.log("\nDry-run: players.json not written");
  }

  console.log(
    JSON.stringify({ matched, updated, unchanged, unmatched, errors, season }, null, 2),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
