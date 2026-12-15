export const TOP_LEAGUE_IDS = [39, 140, 135, 78, 61, 88] as const;

const API_BASE = "https://v3.football.api-sports.io";

let resolvedKey: string | null | undefined;

export function playerPhotoMediaUrl(apiPlayerId: number): string {
  return `https://media.api-sports.io/football/players/${apiPlayerId}.png`;
}

export function teamLogoMediaUrl(apiTeamId: number): string {
  return `https://media.api-sports.io/football/teams/${apiTeamId}.png`;
}

export async function getApiFootballKey(): Promise<string | null> {
  if (resolvedKey !== undefined) return resolvedKey;

  const env =
    process.env.API_FOOTBALL_KEY?.trim() || process.env.APISPORTS_KEY?.trim() || "";
  if (env !== "") {
    resolvedKey = env;
    return env;
  }

  resolvedKey = await tryConnectToken();
  return resolvedKey;
}

async function tryConnectToken(): Promise<string | null> {
  try {
    const load = new Function("specifier", "return import(specifier)") as (
      specifier: string,
    ) => Promise<{ getToken?: (integration: string) => Promise<string | null> }>;
    const mod = await load("@vercel/connect");
    if (typeof mod.getToken !== "function") return null;
    const token = await mod.getToken("api-sports");
    return typeof token === "string" && token.trim() !== "" ? token.trim() : null;
  } catch {
    return null;
  }
}

type ApiEnvelope<T> = { response?: T[]; errors?: unknown };

export async function apiFootballGet<T>(
  path: string,
  params?: Record<string, string | number>,
): Promise<T[] | null> {
  const key = await getApiFootballKey();
  if (!key) return null;

  const url = new URL(`${API_BASE}${path.startsWith("/") ? path : `/${path}`}`);
  if (params) {
    for (const [name, value] of Object.entries(params)) {
      url.searchParams.set(name, String(value));
    }
  }

  try {
    const res = await fetch(url, {
      headers: { "x-apisports-key": key },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = (await res.json()) as ApiEnvelope<T>;
    if (!Array.isArray(json.response)) return null;
    return json.response;
  } catch {
    return null;
  }
}

export function normalizeKey(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export function birthYearFromDate(iso: string | null | undefined): number | null {
  if (!iso || iso.length < 4) return null;
  const year = Number.parseInt(iso.slice(0, 4), 10);
  return Number.isFinite(year) ? year : null;
}

export function nationalityMatches(roster: string, apiCountry: string): boolean {
  const a = normalizeKey(roster);
  const b = normalizeKey(apiCountry);
  return a === b || a.includes(b) || b.includes(a);
}

export function nameTokens(name: string): string[] {
  return normalizeKey(name).split(" ").filter(Boolean);
}

export function profileNameMatches(
  rosterName: string,
  apiName: string,
  extra?: { firstname?: string | null; lastname?: string | null },
): boolean {
  const partsName = [extra?.firstname, extra?.lastname]
    .filter((part): part is string => typeof part === "string" && part.trim() !== "")
    .join(" ");
  if (partsName && normalizeKey(rosterName) === normalizeKey(partsName)) return true;

  const roster = nameTokens(rosterName);
  const api = nameTokens(apiName);
  if (!roster.length || !api.length) return false;
  if (normalizeKey(rosterName) === normalizeKey(apiName)) return true;
  const rosterLast = roster[roster.length - 1]!;
  const apiLast = api[api.length - 1]!;
  if (rosterLast !== apiLast) return false;
  if (roster.length === 1) return true;
  const rosterFirst = roster[0]!;
  const apiFirst = api[0]!;
  if (rosterFirst === apiFirst || api.includes(rosterFirst)) return true;
  // "G. Donnarumma" vs "Gianluigi Donnarumma"
  if (apiFirst.length === 1 && rosterFirst.startsWith(apiFirst)) return true;
  if (rosterFirst.length === 1 && apiFirst.startsWith(rosterFirst)) return true;
  return false;
}

export function currentSeasonYear(): number {
  const now = new Date();
  return now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
}