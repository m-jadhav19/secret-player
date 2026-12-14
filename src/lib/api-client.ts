"use client";

import { importRawAesKey, openJson, sealJson } from "@/lib/api-crypto-shared";

export type PublicPlayer = {
  id: string;
  name: string;
  nationality: string;
  continent: string;
  position: string;
  line: string;
  birthYear: number;
  clubs: string[];
};

type ShortPlayers = { pl: PublicPlayer[]; c?: number };

type ShortPuzzle = {
  pid: string;
  kd: "daily" | "session";
  n: number;
  rw: number;
  d?: string | null;
  sid?: string | null;
};

export type ShortGuess = {
  r: number;
  w: boolean;
  p: PublicPlayer;
  h?: unknown;
  n?: number;
  x?: PublicPlayer;
  t?: string;
  k?: { name: string; logoUrl?: string }[];
};

let sessionKey: CryptoKey | null = null;
let ready: Promise<void> | null = null;

function clearApiSession() {
  sessionKey = null;
  ready = null;
}

export async function ensureApiSession() {
  if (sessionKey) return;
  if (!ready) {
    ready = (async () => {
      try {
        const res = await fetch("/api/e", { method: "POST", credentials: "include" });
        const data = (await res.json()) as { sid?: string; k?: string; e?: string };
        if (!res.ok || !data.k) {
          throw new Error(data.e || "session bootstrap failed");
        }
        sessionKey = await importRawAesKey(data.k);
      } catch (err) {
        ready = null;
        throw err;
      }
    })();
  }
  return ready;
}

async function withSessionRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch {
    clearApiSession();
    await ensureApiSession();
    return await fn();
  }
}

export async function apiGet<T>(slug: "p" | "z"): Promise<T> {
  return withSessionRetry(async () => {
    await ensureApiSession();
    const res = await fetch(`/api/${slug}`, { credentials: "include" });
    const json = (await res.json()) as { p?: string; e?: string };
    if (!res.ok || !json.p) {
      throw new Error(json.e || "request failed");
    }
    return openJson<T>(json.p, sessionKey!);
  });
}

type ApiSlug = "z" | "g" | "h" | "c" | "e";

export async function apiPost<T>(slug: ApiSlug, body?: unknown): Promise<T> {
  return withSessionRetry(async () => {
    await ensureApiSession();
    const p = await sealJson(body ?? {}, sessionKey!);
    const res = await fetch(`/api/${slug}`, {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ p }),
    });
    const json = (await res.json()) as { p?: string; e?: string };
    if (!res.ok) {
      throw new Error(json.e || "request failed");
    }
    if (!json.p) {
      throw new Error("missing payload");
    }
    return openJson<T>(json.p, sessionKey!);
  });
}

export function expandPlayers(d: ShortPlayers) {
  return { players: d.pl, count: d.c ?? d.pl.length };
}

export function expandPuzzle(d: ShortPuzzle) {
  return {
    puzzleId: d.pid,
    kind: d.kd,
    playerCount: d.n,
    rareWindowDays: d.rw,
    date: d.d ?? undefined,
    sessionId: d.sid ?? undefined,
  };
}

export function expandGuess(d: ShortGuess) {
  return {
    rank: d.r,
    won: d.w,
    player: d.p,
    heat: d.h,
    playerCount: d.n,
    secret: d.x,
    photoUrl: d.t,
    clubLogos: d.k,
  };
}

export type ShortHint = { v: string; left: number; kind: string };

export function expandHint(d: ShortHint) {
  return { value: d.v, left: d.left, kind: d.kind };
}

export type ShortConcede = {
  x: PublicPlayer;
  t?: string;
  k?: { name: string; logoUrl?: string }[];
};

export function expandConcede(d: ShortConcede) {
  return {
    secret: d.x,
    photoUrl: d.t,
    clubLogos: d.k,
  };
}