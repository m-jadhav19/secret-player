# Landing Animation & UI Upgrade Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the daily radar splash, lean search, 2-hint picker, concede + dual finales, top-6 player/club media via API-Football + Postgres, and short encrypted API slugs.

**Architecture:** Keep the Next.js App Router + `players.json` ranking core. Add an AES-GCM session envelope over short `/api/*` slugs. Overlay `DailySplash` on `GhostKitGame`. Resolve photos/crests server-side (Vercel Connect → API-Football) into Postgres caches. Hints and concede are new authenticated-to-puzzle server routes that never leak the secret early.

**Tech Stack:** Next.js 15, React 19, Postgres/PGlite, Web Crypto / Node `crypto`, `@vercel/connect` + API-Football, CSS (+ optional GSAP for splash exit only).

## Global Constraints

- Brand accent `#2FE06B`; ground `#000`; centered column without clipping rings/titles.
- Splash once per local calendar day (`localStorage` key `sp.splash.day`).
- Photo matching only for PL, La Liga, Serie A, Bundesliga, Ligue 1, Eredivisie.
- Suggestions: name + position · latest club | Retired (no nationality / career dump).
- Exactly 2 hints; categories nationality | position | club; no repeat category.
- Solved vs Conceded are visually distinct finales.
- API success bodies use `{ "p": "<base64url>" }` AES-256-GCM; sports keys never reach the client.
- Spec: `docs/superpowers/specs/2026-12-14-landing-animation-ui-upgrade-design.md`.

---

## File map

| File | Responsibility |
| --- | --- |
| `src/lib/api-crypto.ts` | AES-GCM seal/open + short-key JSON helpers (shared shapes) |
| `src/lib/api-session.ts` | Session id cookie + key derivation (server) |
| `src/lib/api-client.ts` | Browser client: envelope handshake, slug fetch, decrypt |
| `src/app/api/e/route.ts` | Session envelope bootstrap |
| `src/app/api/p/route.ts` | Encrypted players |
| `src/app/api/z/route.ts` | Encrypted puzzle GET/POST |
| `src/app/api/g/route.ts` | Encrypted guess |
| `src/app/api/h/route.ts` | Encrypted hint |
| `src/app/api/c/route.ts` | Encrypted concede |
| `src/lib/ui.ts` | `latestClubLabel`, lean subtitle helpers |
| `src/components/SecretPlayerLogo.tsx` | Animated + compact radar SVG |
| `src/components/DailySplash.tsx` | Daily gate, load progress, hero CTA |
| `src/components/GhostKitGame.tsx` | Wire splash, search, hints, concede, finales |
| `src/lib/photos.ts` | Player photo resolve + Postgres cache |
| `src/lib/club-logos.ts` | Club crest resolve + Postgres cache |
| `migrations/002_media_cache.sql` | `player_photos`, `club_logos` |
| `src/app/globals.css` | Accent token, splash, solved vs conceded, search/hint UI |
| `scripts/api-crypto.test.mjs` | Node test for seal/open round-trip |

---

### Task 1: API crypto primitives + session envelope

**Files:**
- Create: `src/lib/api-crypto.ts`
- Create: `src/lib/api-session.ts`
- Create: `src/app/api/e/route.ts`
- Create: `scripts/api-crypto.test.mjs`
- Modify: `.env.example` (add `SP_API_SECRET=` placeholder, no real secret)

**Interfaces:**
- Produces:
  - `sealJson(data: unknown, key: CryptoKey): Promise<string>`
  - `openJson<T>(token: string, key: CryptoKey): Promise<T>`
  - `deriveSessionKey(sessionId: string, serverSecret: string): Promise<CryptoKey>`
  - `getOrCreateSession(request: Request): Promise<{ sessionId: string; key: CryptoKey; setCookie?: string }>`
  - `encryptedJson(data: unknown, key: CryptoKey, init?: ResponseInit): Promise<NextResponse>`
  - `readEncryptedBody<T>(request: Request, key: CryptoKey): Promise<T>`

- [ ] **Step 1: Write the failing round-trip test**

```js
// scripts/api-crypto.test.mjs
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { deriveSessionKey, sealJson, openJson } from "../src/lib/api-crypto.ts";

const key = await deriveSessionKey("sess_test", "dev-secret-at-least-32-chars!!");
const token = await sealJson({ r: 12, w: false }, key);
const out = await openJson(token, key);
assert.equal(out.r, 12);
assert.equal(out.w, false);
console.log("api-crypto ok");
```

- [ ] **Step 2: Run test — expect FAIL (module missing)**

Run: `node --experimental-strip-types scripts/api-crypto.test.mjs`  
Expected: ERR_MODULE_NOT_FOUND for `api-crypto`

- [ ] **Step 3: Implement `api-crypto.ts`**

```ts
// src/lib/api-crypto.ts
import { webcrypto } from "node:crypto";

const enc = new TextEncoder();
const dec = new TextDecoder();

function b64url(buf: ArrayBuffer | Uint8Array) {
  const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = Buffer.from(u8).toString("base64");
  return s.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function fromB64url(s: string) {
  const pad = "=".repeat((4 - (s.length % 4)) % 4);
  const b64 = (s + pad).replace(/-/g, "+").replace(/_/g, "/");
  return Buffer.from(b64, "base64");
}

export async function deriveSessionKey(sessionId: string, serverSecret: string) {
  const material = await webcrypto.subtle.importKey(
    "raw",
    enc.encode(serverSecret),
    "HKDF",
    false,
    ["deriveKey"],
  );
  return webcrypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: enc.encode("sp-api-v1"), info: enc.encode(sessionId) },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function sealJson(data: unknown, key: CryptoKey) {
  const iv = webcrypto.getRandomValues(new Uint8Array(12));
  const ct = await webcrypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    enc.encode(JSON.stringify(data)),
  );
  const packed = new Uint8Array(iv.length + ct.byteLength);
  packed.set(iv, 0);
  packed.set(new Uint8Array(ct), iv.length);
  return b64url(packed);
}

export async function openJson<T>(token: string, key: CryptoKey): Promise<T> {
  const packed = fromB64url(token);
  const iv = packed.subarray(0, 12);
  const ct = packed.subarray(12);
  const pt = await webcrypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ct);
  return JSON.parse(dec.decode(pt)) as T;
}
```

- [ ] **Step 4: Implement `api-session.ts` + `POST/GET /api/e`**

Use cookie `sp_sid` (httpOnly, sameSite=lax, path=/). `SP_API_SECRET` from env (fallback only in development with a loud warning). `/api/e` returns `{ p }` containing `{ ok: true, v: 1 }` sealed with the session key so the client can verify decrypt works; also ensure Set-Cookie on first visit.

- [ ] **Step 5: Re-run test — expect PASS**

Run: `node --experimental-strip-types scripts/api-crypto.test.mjs`  
Expected: `api-crypto ok`

- [ ] **Step 6: Commit**

```bash
git add src/lib/api-crypto.ts src/lib/api-session.ts src/app/api/e/route.ts scripts/api-crypto.test.mjs .env.example
git commit -m "feat: add AES-GCM API envelope and session bootstrap"
```

---

### Task 2: Short slug routes + browser api-client

**Files:**
- Create: `src/lib/api-client.ts`
- Create: `src/app/api/p/route.ts`, `src/app/api/z/route.ts`, `src/app/api/g/route.ts`
- Modify: `src/components/GhostKitGame.tsx` (swap fetch URLs to api-client)
- Keep old `/api/players|/puzzle|/guess` temporarily returning `410` with `{ e: "gone" }` or proxy to new handlers for one release — prefer **delegate** old → new for safety then remove in a later commit.

**Interfaces:**
- Consumes: `sealJson`, `openJson`, `getOrCreateSession`, `encryptedJson`, `readEncryptedBody`
- Produces:
  - `apiGet<T>(slug: "p" | "z"): Promise<T>`
  - `apiPost<T>(slug: "z" | "g" | "h" | "c" | "e", body?: unknown): Promise<T>`
  - Guess cleartext shape after decrypt: `{ r: number; w: boolean; player: PublicPlayer; heat?: unknown; n?: number; x?: PublicPlayer; t?: string; k?: { name: string; logoUrl?: string }[] }`

- [ ] **Step 1: Port puzzle/players/guess handlers to `/api/z`, `/api/p`, `/api/g` with envelope**

Each route: resolve session key → `readEncryptedBody` for POST (GET `/api/z` and `/api/p` may take no body) → run existing logic → `encryptedJson` with short keys (`players` → `pl`, puzzle fields shortened per spec).

- [ ] **Step 2: Implement `api-client.ts`**

```ts
let ready: Promise<void> | null = null;
async function ensureSession() {
  if (!ready) {
    ready = (async () => {
      const res = await fetch("/api/e", { method: "POST", credentials: "include" });
      const { p } = await res.json();
      // derive same key is server-only — client stores last plaintext by calling open with key from /api/e response alternative:
      // Prefer: /api/e returns { p } plus header X-SP-Key material for this session only via sealed bootstrap.
    })();
  }
  return ready;
}
```

**Key distribution (lock this):** `/api/e` responds with JSON `{ p }` where plaintext is `{ v:1, k: "<base64url raw aes key>" }` encrypted under a **bootstrap key** derived from `SP_API_SECRET` + fixed info `"sp-bootstrap"` and a nonce cookie…  

Simpler locked approach for this app: `/api/e` returns **unsealed** `{ sid, k }` over HTTPS once, client keeps `k` in memory, all later `{ p }` use that raw AES key; cookie stores only `sid` for server re-derive. Document that opacity ≠ DRM.

```ts
// Client memory
let sessionKey: CryptoKey | null = null;

export async function ensureApiSession() {
  if (sessionKey) return;
  const res = await fetch("/api/e", { method: "POST", credentials: "include" });
  const data = await res.json();
  // data: { sid, k } where k is base64url raw 256-bit key generated server-side and stored hashed by sid in memory/DB for TTL
  sessionKey = await importRawAesKey(data.k);
}

export async function apiPost<T>(path: string, body?: unknown): Promise<T> {
  await ensureApiSession();
  const p = await sealJson(body ?? {}, sessionKey!);
  const res = await fetch(`/api/${path}`, {
    method: "POST",
    credentials: "include",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ p }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.e || "request failed");
  return openJson<T>(json.p, sessionKey!);
}
```

Server `/api/e` creates random AES key, stores `sid → key` in an in-memory Map with 24h TTL (PGlite/Postgres table `api_sessions` preferred for multi-instance: `sid TEXT PK, key BYTEA, expires_at`).

- [ ] **Step 3: Wire GhostKitGame fetches through `apiGet`/`apiPost`**

Replace `/api/players`, `/api/puzzle`, `/api/guess` calls; map short keys back to existing UI field names in one adapter function `expandGuess(d)`.

- [ ] **Step 4: Manual smoke**

Run: `npm run dev` → load app → guess one player → Network tab shows `/api/g` body `{p:…}` not plaintext rank.

- [ ] **Step 5: Commit**

```bash
git commit -m "feat: short encrypted API slugs and client envelope"
```

---

### Task 3: SecretPlayerLogo + DailySplash

**Files:**
- Create: `src/components/SecretPlayerLogo.tsx` (full animated SVG from approved asset; strip C2PA metadata)
- Create: `src/components/DailySplash.tsx`
- Modify: `src/components/GhostKitGame.tsx`
- Modify: `src/app/globals.css` (`--accent: #2fe06b`, splash classes, `overflow: visible` on logo)

**Interfaces:**
- Produces:
  - `<SecretPlayerLogo variant="full" | "mark" />`
  - `<DailySplash loading={boolean} progress={number} onDone={() => void} />`
  - localStorage `sp.splash.day`

- [ ] **Step 1: Add logo component** with scoped CSS module or `<style>` mirroring approved keyframes; `variant="mark"` = core hex + dot only.

- [ ] **Step 2: Implement DailySplash**

- If `localStorage.sp.splash.day === today` → `onDone()` immediately (return null).
- Else show stage; `role="progressbar"` on logo wrap; min hold 800ms; when `!loading` and hold elapsed → hero CTA “Play today’s puzzle”; on CTA set day key + `onDone()`.
- `prefers-reduced-motion`: static logo, fade only.

- [ ] **Step 3: Mount under GhostKitGame** — render splash overlay while/after `loadDaily`; game visible underneath on `#000`.

- [ ] **Step 4: Visual check** — first load splash; refresh same day skips.

- [ ] **Step 5: Commit**

```bash
git commit -m "feat: daily radar splash and brand logo"
```

---

### Task 4: Lean search + UI copy helpers

**Files:**
- Modify: `src/lib/ui.ts`
- Modify: `src/components/GhostKitGame.tsx` (suggestions + latest/history meta)
- Modify: `src/app/globals.css` if needed

**Interfaces:**
- Produces:
  - `latestClubLabel(p: Player): string` → last club or `"Retired"`
  - `playerSearchMeta(p: Player): string` → `${positionLabel(p.position)} · ${latestClubLabel(p)}`

- [ ] **Step 1: Add helpers**

```ts
export function latestClubLabel(p: Player): string {
  const last = p.clubs.at(-1)?.trim();
  if (!last) return "Retired";
  return last;
}

export function playerSearchMeta(p: Player): string {
  return `${positionLabel(p.position)} · ${latestClubLabel(p)}`;
}
```

(Optional later: `retired?: boolean` on player overrides to Retired.)

- [ ] **Step 2: Use `playerSearchMeta` in suggestion rows**; keep name as primary.

- [ ] **Step 3: Smoke search in UI** — rows show position · club only.

- [ ] **Step 4: Commit**

```bash
git commit -m "feat: lean search rows with position and latest club"
```

---

### Task 5: Hints API + UI (2 picks)

**Files:**
- Create: `src/app/api/h/route.ts`
- Modify: `src/components/GhostKitGame.tsx`
- Modify: `src/lib/secret.ts` or new `src/lib/hints.ts` for club pick helper
- Modify: `globals.css` for hint sheet

**Interfaces:**
- Consumes: encrypted body `{ kind: "nationality" | "position" | "club"; puzzle kind/sessionId; used: string[] }`
- Produces: `{ v: string; left: number; kind: string }` inside envelope  
- Server rejects if `used.length >= 2` or `kind` already in `used`.

- [ ] **Step 1: Implement `/api/h`** — load puzzle secret; map kind → value (`positionLabel` for position; for club pick a non-first career club when possible).

- [ ] **Step 2: UI** — “Hints N” button → sheet with three options (disable used kinds); show unlocked pills; block after win/concede.

- [ ] **Step 3: Smoke** — two hints work; third blocked; categories don’t repeat.

- [ ] **Step 4: Commit**

```bash
git commit -m "feat: two selectable secret hints"
```

---

### Task 6: Concede + dual final designs

**Files:**
- Create: `src/app/api/c/route.ts`
- Modify: `src/components/GhostKitGame.tsx`
- Modify: `src/app/globals.css` (`.secret-card.solved` vs `.secret-card.conceded`)

**Interfaces:**
- Produces concede response: `{ x: PublicPlayer; t?: string; k?: { name: string; logoUrl?: string }[]; guesses: number }` (guess count client-side; server returns secret + media)
- UI state: `outcome: "won" | "conceded" | null`

- [ ] **Step 1: `/api/c`** — validate puzzle; return `publicPlayer(secret)` (and later photo/logos).

- [ ] **Step 2: Concede control + confirm** — on success set `outcome = "conceded"`, `wonSecret = secret`, disable dock.

- [ ] **Step 3: Split finale chrome**

- Solved: green card, “Solved”, “Found in N guesses.”, shimmer.
- Conceded: dark muted card, “Conceded”, “Secret revealed after N guesses.”, no shimmer.

- [ ] **Step 4: Share text** reflects solved vs conceded.

- [ ] **Step 5: Commit**

```bash
git commit -m "feat: concede reveal and distinct finale designs"
```

---

### Task 7: Postgres media cache + API-Football photos/crests

**Files:**
- Create: `migrations/002_media_cache.sql`
- Create: `src/lib/photos.ts`
- Create: `src/lib/club-logos.ts`
- Create: `src/lib/api-football.ts` (Connect token + fetch helpers)
- Modify: `/api/g`, `/api/c` to attach `t` and `k` when available
- Modify: finale + latest guess UI for `<img>`

**Interfaces:**
- Produces:
  - `resolvePlayerPhoto(player: Player): Promise<string | null>`
  - `resolveClubLogos(clubNames: string[]): Promise<{ name: string; logoUrl?: string }[]>`
- Top-6 league ids (API-Football): PL 39, La Liga 140, Serie A 135, Bundesliga 78, Ligue 1 61, Eredivisie 88 (confirm against current API docs while implementing).

- [ ] **Step 1: Migration**

```sql
CREATE TABLE IF NOT EXISTS player_photos (
  player_id TEXT PRIMARY KEY,
  api_football_id INT,
  photo_url TEXT,
  status TEXT NOT NULL CHECK (status IN ('matched','unmatched','pending')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS club_logos (
  club_key TEXT PRIMARY KEY,
  api_team_id INT,
  logo_url TEXT,
  status TEXT NOT NULL CHECK (status IN ('matched','unmatched','pending')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS api_sessions (
  sid TEXT PRIMARY KEY,
  key_bytes BYTEA NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL
);
```

- [ ] **Step 2: `api-football.ts`** — `getToken` via `@vercel/connect` when available; else `API_FOOTBALL_KEY` / `APISPORTS_KEY` env for local. Base `https://v3.football.api-sports.io`.

- [ ] **Step 3: Photo resolve** — cache hit → return; else search profiles by last name + birth year/nationality; require team in top-6 when possible; store unmatched to avoid repeat burns.

- [ ] **Step 4: Club logos** — normalize club_key; search teams; prefer top-6; URL `https://media.api-sports.io/football/teams/{id}.png`.

- [ ] **Step 5: UI** — player photo on finales; crests beside club names; fallback initials/mark.

- [ ] **Step 6: Provision note** — run `npx vercel connect create api-sports --name secret-player-api-sports` (user completes auth) + `vercel env pull`.

- [ ] **Step 7: Commit**

```bash
git commit -m "feat: cache API-Football player photos and club crests"
```

---

### Task 8: Polish pass + reduced motion + accent token

**Files:**
- Modify: `src/app/globals.css`
- Modify: `src/app/layout.tsx` themeColor if needed
- Modify: empty-state copy in `GhostKitGame.tsx`

- [ ] **Step 1: Set `--accent` / `--accent-soft` to `#2fe06b`; ensure splash/game share `#000`.**
- [ ] **Step 2: Fix any `overflow: hidden` clipping logo/pings; dock suggestion sheet safe.**
- [ ] **Step 3: Empty state voice aligned with splash.**
- [ ] **Step 4: Full regression** — splash daily gate, guess, 2 hints, concede, win, encrypted network, photos when key present.
- [ ] **Step 5: Commit**

```bash
git commit -m "polish: accent, overflow, empty state for landing upgrade"
```

---

## Spec coverage checklist

| Spec item | Task |
| --- | --- |
| Daily splash + min hold + reduced motion | 3, 8 |
| Radar logo full + compact header | 3 |
| Centered column / no clip | 3, 8 |
| Lean search (name + position · club/Retired) | 4 |
| 2 hints chooser | 5 |
| Concede | 6 |
| Solved vs Conceded designs | 6 |
| Player photos top-6 | 7 |
| Club logos on finale | 7 |
| Short slugs + AES payloads | 1, 2 |
| Accent `#2FE06B` | 8 |

## Placeholder / consistency review

- Session key distribution locked as: server-generated raw AES key returned once from `/api/e`, re-derived/stored by `sid` server-side — client seals with imported raw key.
- Short response keys (`r`,`w`,`x`,`t`,`k`,`pl`,…) kept consistent across tasks 2, 5, 6, 7.
- No TBD steps remain.
