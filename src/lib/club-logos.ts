import {
  apiFootballGet,
  currentSeasonYear,
  normalizeKey,
  teamLogoMediaUrl,
  TOP_LEAGUE_IDS,
} from "@/lib/api-football";
import { sql } from "@/lib/db";

export type ClubLogoEntry = { name: string; logoUrl?: string };

type LogoRow = {
  club_key: string;
  api_team_id: number | null;
  logo_url: string | null;
  status: "matched" | "unmatched" | "pending";
};

type TeamHit = {
  team: { id: number; name: string; logo?: string | null };
  league?: { id?: number };
};

function clubKey(name: string): string {
  return normalizeKey(name);
}

async function readLogoRow(key: string): Promise<LogoRow | null> {
  const rows = await sql<LogoRow>(
    `select club_key, api_team_id, logo_url, status from club_logos where club_key = $1`,
    [key],
  );
  return rows[0] ?? null;
}

async function upsertLogo(
  key: string,
  status: LogoRow["status"],
  teamId: number | null,
  logoUrl: string | null,
): Promise<void> {
  await sql(
    `insert into club_logos (club_key, api_team_id, logo_url, status, updated_at)
     values ($1, $2, $3, $4, now())
     on conflict (club_key) do update set
       api_team_id = excluded.api_team_id,
       logo_url = excluded.logo_url,
       status = excluded.status,
       updated_at = now()`,
    [key, teamId, logoUrl, status],
  );
}

async function resolveClubLogo(clubName: string): Promise<string | null> {
  const key = clubKey(clubName);
  const cached = await readLogoRow(key);
  if (cached) {
    if (cached.status === "matched" && cached.logo_url) return cached.logo_url;
    if (cached.status === "unmatched") return null;
  }

  const season = currentSeasonYear();
  const search = await apiFootballGet<TeamHit>("/teams", { search: clubName });
  if (search === null) return null;
  if (search.length === 0) {
    await upsertLogo(key, "unmatched", null, null);
    return null;
  }

  const normalizedTarget = key;
  const ranked = search
    .map((row) => {
      const team = row.team;
      if (!team?.id) return null;
      const teamKey = clubKey(team.name);
      const nameScore =
        teamKey === normalizedTarget ? 3 : teamKey.includes(normalizedTarget) ? 2 : 1;
      const leagueScore =
        row.league?.id &&
        (TOP_LEAGUE_IDS as readonly number[]).includes(row.league.id)
          ? 2
          : 0;
      return { team, score: nameScore + leagueScore };
    })
    .filter((row): row is { team: TeamHit["team"]; score: number } => row !== null)
    .sort((a, b) => b.score - a.score);

  const initialScore = ranked[0]?.score ?? 0;
  const strongMatch = initialScore >= 3;
  let pick = strongMatch ? (ranked[0]?.team ?? null) : null;
  let top6Matched = false;
  let top6HadError = false;

  if (!strongMatch) {
    for (const leagueId of TOP_LEAGUE_IDS) {
      const inLeague = await apiFootballGet<TeamHit>("/teams", {
        search: clubName,
        league: leagueId,
        season,
      });
      if (inLeague === null) {
        top6HadError = true;
        continue;
      }
      const exact = inLeague.find((row) => clubKey(row.team.name) === normalizedTarget);
      if (exact?.team) {
        pick = exact.team;
        top6Matched = true;
        break;
      }
      const fuzzy = inLeague.find((row) => clubKey(row.team.name).includes(normalizedTarget));
      if (fuzzy?.team) {
        pick = fuzzy.team;
        top6Matched = true;
        break;
      }
    }
    if (!pick && !top6HadError && ranked[0]?.team) {
      pick = ranked[0].team;
    }
  }

  if (!pick?.id) {
    if (!top6HadError) {
      await upsertLogo(key, "unmatched", null, null);
    }
    return null;
  }

  const logoUrl = pick.logo?.trim() || teamLogoMediaUrl(pick.id);
  if (strongMatch || top6Matched) {
    await upsertLogo(key, "matched", pick.id, logoUrl);
  }
  return logoUrl;
}

export async function resolveClubLogos(clubNames: string[]): Promise<ClubLogoEntry[]> {
  const names = clubNames.filter((name) => typeof name === "string" && name.trim() !== "");
  const results = await Promise.all(
    names.map(async (name) => {
      try {
        const logoUrl = (await resolveClubLogo(name)) ?? undefined;
        return { name, logoUrl };
      } catch {
        return { name };
      }
    }),
  );
  return results;
}