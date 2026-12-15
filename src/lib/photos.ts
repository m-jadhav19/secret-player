import {
  apiFootballGet,
  birthYearFromDate,
  currentSeasonYear,
  getApiFootballKey,
  nameTokens,
  nationalityMatches,
  playerPhotoMediaUrl,
  profileNameMatches,
  TOP_LEAGUE_IDS,
} from "@/lib/api-football";
import { sql } from "@/lib/db";
import type { Player } from "@/lib/players";

type PhotoRow = {
  player_id: string;
  api_football_id: number | null;
  photo_url: string | null;
  status: "matched" | "unmatched" | "pending";
};

type ProfileHit = {
  id: number;
  name: string;
  firstname?: string;
  lastname?: string;
  birth?: { date?: string };
  nationality?: string;
  photo?: string | null;
};

/** Max profile candidates to run through top-6 verification (limits API churn). */
const MAX_TOP_LEAGUE_VERIFY_CANDIDATES = 6;

type PhotoMatchOutcome =
  | { status: "matched"; id: number; url: string }
  | { status: "unmatched" }
  | { status: "aborted" };

type TeamSeason = {
  team?: { id?: number; name?: string };
  leagues?: { id?: number }[];
};

async function readPhotoRow(playerId: string): Promise<PhotoRow | null> {
  const rows = await sql<PhotoRow>(
    `select player_id, api_football_id, photo_url, status
     from player_photos where player_id = $1`,
    [playerId],
  );
  return rows[0] ?? null;
}

async function upsertPhoto(
  playerId: string,
  status: PhotoRow["status"],
  apiFootballId: number | null,
  photoUrl: string | null,
): Promise<void> {
  await sql(
    `insert into player_photos (player_id, api_football_id, photo_url, status, updated_at)
     values ($1, $2, $3, $4, now())
     on conflict (player_id) do update set
       api_football_id = excluded.api_football_id,
       photo_url = excluded.photo_url,
       status = excluded.status,
       updated_at = now()`,
    [playerId, apiFootballId, photoUrl, status],
  );
}

async function playerInTopLeague(apiPlayerId: number): Promise<boolean | null> {
  const season = currentSeasonYear();
  for (const leagueId of TOP_LEAGUE_IDS) {
    const rows = await apiFootballGet<{ player?: { id?: number } }>("/players", {
      id: apiPlayerId,
      league: leagueId,
      season,
    });
    if (rows === null) return null;
    if (rows.some((row) => row.player?.id === apiPlayerId)) return true;
  }

  const teams = await apiFootballGet<TeamSeason>("/players/teams", { player: apiPlayerId });
  if (teams === null) return null;
  if (!teams.length) return false;
  for (const entry of teams) {
    const teamId = entry.team?.id;
    if (!teamId) continue;
    for (const leagueId of TOP_LEAGUE_IDS) {
      const check = await apiFootballGet<{ team?: { id?: number } }>("/teams", {
        id: teamId,
        league: leagueId,
        season,
      });
      if (check === null) return null;
      if (check.some((row) => row.team?.id === teamId)) return true;
    }
  }
  return false;
}

async function matchPlayerPhoto(player: Player): Promise<PhotoMatchOutcome> {
  const key = await getApiFootballKey();
  if (!key) return { status: "aborted" };

  const tokens = nameTokens(player.name);
  const searchTerm = tokens.length > 1 ? tokens[tokens.length - 1]! : tokens[0];
  if (!searchTerm) return { status: "aborted" };

  const profiles = await apiFootballGet<{ player?: ProfileHit } & ProfileHit>(
    "/players/profiles",
    {
      search: searchTerm,
    },
  );
  if (profiles === null) return { status: "aborted" };

  const flat = profiles.map((row) => row.player ?? row);
  const candidates = flat.filter((profile) => {
    if (
      !profileNameMatches(player.name, profile.name, {
        firstname: profile.firstname,
        lastname: profile.lastname,
      })
    ) {
      return false;
    }
    const birthYear = birthYearFromDate(profile.birth?.date);
    if (birthYear !== null && birthYear !== player.birthYear) return false;
    if (
      profile.nationality &&
      !nationalityMatches(player.nationality, profile.nationality)
    ) {
      return false;
    }
    return true;
  });

  const toVerify = candidates.slice(0, MAX_TOP_LEAGUE_VERIFY_CANDIDATES);
  for (const profile of toVerify) {
    const inTop = await playerInTopLeague(profile.id);
    if (inTop === null) return { status: "aborted" };
    if (!inTop) continue;
    const url = profile.photo?.trim() || playerPhotoMediaUrl(profile.id);
    return { status: "matched", id: profile.id, url };
  }

  return { status: "unmatched" };
}

export async function getCachedPlayerPhoto(playerId: string): Promise<string | null> {
  try {
    const row = await readPhotoRow(playerId);
    if (row?.status === "matched" && row.photo_url) return row.photo_url;
    return null;
  } catch {
    return null;
  }
}

export async function resolvePlayerPhoto(player: Player): Promise<string | null> {
  try {
    const existing = await readPhotoRow(player.id);
    if (existing) {
      if (existing.status === "matched" && existing.photo_url) return existing.photo_url;
      if (existing.status === "unmatched") return null;
    }

    const outcome = await matchPlayerPhoto(player);
    if (outcome.status === "matched") {
      await upsertPhoto(player.id, "matched", outcome.id, outcome.url);
      return outcome.url;
    }
    if (outcome.status === "unmatched") {
      await upsertPhoto(player.id, "unmatched", null, null);
    }
    // aborted: do not cache unmatched
    return null;
  } catch {
    return null;
  }
}