# Secret Player — Landing Animation & UI/UX Upgrade

**Date:** 2026-12-14  
**Status:** Approved  
**Approach:** CSS-first + light GSAP

## Goal

Add a once-per-day landing splash with the animated radar brand mark, then hand off cleanly into the game. Polish typography and spacing so the centered layout feels intentional on mobile and desktop without clipping or squashing content.

## Decisions (locked)

| Topic | Choice |
| --- | --- |
| Splash cadence | Once per calendar day, remembered in `localStorage` |
| Visual system | Dark / green (Option B), ground `#000`; brand accent aligns to logo `#2FE06B` (update `--accent` tokens to match) |
| Brand mark | User-provided animated radar SVG (intro + hunt loop) |
| Progress metaphor | Logo animation itself (rings / trails / pings) — no separate bar or spinner |
| Layout | Keep centered column; prevent clipping and content shrinkage |
| Motion stack | CSS for logo keyframes + layout; light GSAP for splash ↔ game handoff |
| Fast loads | If puzzle ready in &lt; ~600ms, skip splash or hold briefly then go to hero/game |
| Reduced motion | Crossfade only; disable SVG hunt/ping loops |
| Player photos | API-Football via Vercel Connect; cache in Postgres; roster stays `players.json` |
| Photo leagues | Top 6 only: PL, La Liga, Serie A, Bundesliga, Ligue 1, Eredivisie |
| Concede | Button ends guesses, reveals secret as “Conceded” (not Solved), with photo when available |
| Search rows | Name + **position** + latest club (or **Retired**) — no nationality / full career list in suggestions |
| Hints | 2 per puzzle; player chooses each from nationality / position / club |
| Club logos | On final screens, crests for clubs listed on the secret card (API-Football teams + Postgres cache) |
| Final screens | **Solved** (win) and **Conceded** (reveal) use two distinct visual designs |
| API surface | Short route slugs + encrypted opaque payloads (Option A) |

## Splash experience

### Structure

1. **Full-viewport stage** on `#000` (same ground as the game shell so the handoff never flashes a different color).
2. **Centered stack** (logo → `DAILY` eyebrow → `Secret Player` title → status / CTA). Stack width is comfortable (`min(420px, 100%)`) with `overflow: visible` on the logo so rings and pings are never clipped.
3. **Accessible progress:** logo wrapper is `role="progressbar"` with `aria-valuenow` updated as load advances; status text “Finding today’s ghost…”.

### Sequence

1. **Intro (~0–1.7s):** SVG core draws, dot pops, outer rings emerge (existing SVG timings).
2. **Loading:** Title + eyebrow + status fade up; `aria-valuenow` tracks load; hunt loop may run while waiting on network.
3. **Ready → hero (~700ms):** Same title scales up in place; logo may grow slightly; status swaps for short tagline; primary CTA (“Play today’s puzzle”) last, staggered ~60–80ms. Light GSAP timeline optional for this handoff only.
4. **Enter game:** User taps the CTA (or taps the stage). Stage exits (GSAP opacity/y or CSS). Game shell is already mounted underneath so there is no blank frame. Persist the daily key on dismiss.

### Daily gate

- Key e.g. `sp.splash.day = YYYY-MM-DD` (local timezone).
- If today’s key is set → skip splash entirely, show game.
- On dismiss (CTA / stage tap) → set today’s key.
- Honor `prefers-reduced-motion`: static logo (no hunt/trail/ping), simple fade in/out.

### Fast-load rule

- **Already seen today:** skip splash (no flash).
- **First visit of the day:** always run splash through at least a **minimum hold** (~800–1200ms from mount) even if APIs return in &lt;600ms, then enable the hero CTA. Never show a sub-second incomplete flicker.

## Logo asset

- Source: user-provided animated SVG (`viewBox="0 0 240 240"`, `color` / `currentColor` = `#2FE06B`).
- **Strip** embedded C2PA/`metadata` before shipping.
- Prefer a React component (e.g. `SecretPlayerLogo`) that inlines the SVG + scoped CSS (or CSS module) so keyframes don’t leak.
- Header mark uses a **compact static or reduced** version of the same geometry (core hex + dot, optional one ring) so the dock header doesn’t run the full 5s hunt loop continuously. Splash/hero uses the full animated mark.

## Layout & “non-restrictive” column

“Centered column” stays, but:

- Do **not** clip overflowing brand/motion (`overflow: visible` on logo containers).
- Do **not** shrink type or cards with aggressive `scale` / tiny max-widths that truncate names.
- Desktop: keep max content width in the current ballpark (~560px) **or** slightly roomier padding; prioritize readable type and full player names over filling the viewport.
- Mobile: full-bleed padding, sticky dock unchanged in behavior; safe-area respected.
- Dock / modals: ensure focus rings and suggestion sheets aren’t cut off by `overflow: hidden` on parents.

## Typography & copy

- **Eyebrow:** `DAILY` — higher contrast than tertiary grey (≈72–78% white), tracked uppercase; present on splash and carried into empty/hero moments where it fits.
- **Title:** `Secret Player` — strong weight, tight tracking; splash title is the **same element** that scales into the larger splash/hero size (no swap to a different string).
- **Status:** `Finding today’s ghost…` during load.
- **Empty state (post-splash):** Sharper large title + one supporting line (existing “Find the secret” / rank hint), aligned with splash voice.
- Keep system / SF-like stack already in the app (preserve current design system; no unrelated font overhaul).

## In-game UX (in scope, light polish)

- Header uses updated compact logo.
- Empty state and section titles: clearer hierarchy, slightly better spacing.
- Existing guess/win CSS micro-animations stay CSS unless a handoff needs GSAP.
- No two-pane desktop layout in this pass.

## Search & suggestions

- Expand/improve search matching (name-focused; keep keyboard nav).
- **Suggestion row copy:** player **name** as primary; secondary line is **position** · **latest club** (last entry in `clubs[]`), or **position** · **Retired** when marked retired / no usable latest club.
- Do **not** show nationality or multi-club career strings in the suggestion list.
- “Already guessed” affordance stays.
- Latest-guess / history meta: prefer the same lean pattern (**name** + **position** · latest club / Retired) for consistency.

## Hints (2 total)

During an active puzzle (not won/conceded):

- Player has **2 hints**.
- Each use opens a small chooser: **Nationality** · **Position** · **Club** (one club from the secret’s career — prefer a distinctive / non-obvious club when possible).
- Each choice reveals that attribute of the **secret** and consumes one hint. The same category cannot be chosen twice.
- Show remaining count (e.g. “Hints 2”) and unlocked hint pills in the play UI.
- Server-authoritative: `POST /api/hint` with `{ kind, puzzle… }` returns the value and decrements; never send unused hint types’ values early.
- Hints unavailable after win/concede; remaining unused hints are simply left.

## Player photos (API-Football + Postgres)

### Approach

Keep the existing curated `players.json` roster and ranking. Enrich with photos via **API-Sports / API-Football**, credentials via **Vercel Connect** (`api-sports`), and cache matches in **Postgres** (Neon already provisioned).

### League scope (photo resolution only)

Only resolve/cache photos for players that can be matched within the **top 6 leagues**:

1. Premier League  
2. La Liga  
3. Serie A  
4. Bundesliga  
5. Ligue 1  
6. Eredivisie  

Search/match against API-Football using name (+ birth year / nationality when needed), constrained to those league contexts. If no confident match → no photo (UI fallback: initials or compact brand mark). Do **not** replace the full game roster with a live API sync in this pass.

### Cache schema (Postgres)

Table e.g. `player_photos`:

- `player_id` (PK, our roster id)  
- `api_football_id` (nullable int)  
- `photo_url` (nullable text, e.g. `https://media.api-sports.io/football/players/{id}.png`)  
- `status` (`matched` | `unmatched` | `pending`)  
- `updated_at`

Lookup path: guess/win UI needs photo → read cache → on miss, server resolves once via API-Football → write cache → return URL. Prefer returning `photoUrl` on winning `POST /api/guess` (and optionally on each guess row once cached) so the client does not call the sports API directly.

### UI placement

- **Final screens (win + concede):** player photo on the secret card; `alt` = player name.  
- **Club crests:** for each club shown on the card (up to ~4), resolve team logo via API-Football (`media.api-sports.io/football/teams/{id}.png`), cache in Postgres (`club_logos`: club name key → `api_team_id`, `logo_url`, status). Show crest + club name; missing crest falls back to text-only. Prefer top-6 league teams when disambiguating names.  
- **Latest guess card:** optional smaller player headshot once cached (same fallback).  
- History rows: out of scope unless trivial reuse of cached URL.

## Final screens — two designs

Win and concede share data (secret player, photo, club crests, path, share / play again) but **must feel different**:

### Solved (successful guess, rank 1)

- Accent-forward celebration: green secret card, “Solved” pill, shimmer / soft pop (existing motion language).  
- Copy: “Found in N guesses.”  
- Path chips end on highlighted `#1`.  
- Mood: victory / lock-on.

### Conceded (reveal / gave up)

- Cooler, muted reveal: elevated dark card (not full green fill), “Conceded” pill in secondary/warning tone, no victory shimmer.  
- Copy: “Secret revealed after N guesses.” (or similar).  
- Same photo + club crests + attrs, but quieter typography and no celebratory path finale styling (final chip can still show `#1` as the answer without the win pulse).  
- Mood: reveal / autopsy, not celebration.

Share / Play again actions remain on both; share text should reflect solved vs conceded.

## Concede

Add a **Concede** control (ghost/secondary style, reachable from the playing state — e.g. near header or dock).

Behavior:

1. Confirm lightly (inline confirm or short modal: “Reveal the secret and end this puzzle?”).  
2. On confirm: server reveals the secret (`POST /api/concede`) that returns the secret player **without** requiring rank 1.  
3. Client enters the **Conceded** final design (not Solved), with guess count preserved.  
4. Load photo + club crests via the same cache paths as a win.  
5. **Play again** / share still available; daily splash key unchanged.

Do not allow further guesses after concede. Ranking/rarity windows unchanged.

## API — short slugs + encrypted payloads

Obfuscate the HTTP surface so casual DevTools inspection doesn’t show plain puzzle/guess/hint JSON. Treat this as **transport opacity**, not a substitute for server-side secret rules (secret still only released on win/concede).

### Short route slugs

| Purpose | Slug |
| --- | --- |
| Players roster | `GET /api/p` |
| Puzzle meta | `GET/POST /api/z` |
| Guess | `POST /api/g` |
| Hint | `POST /api/h` |
| Concede / reveal | `POST /api/c` |
| Session envelope (optional) | `POST /api/e` |

Legacy long paths may 404 or redirect once clients move over; prefer slugs only in the upgraded client.

### Payload envelope

- **Requests** (mutating): `{ "s": "<short-slug-or-omit>", "p": "<base64url ciphertext>" }` or body is solely `{ "p": "..." }`.
- **Responses:** `{ "p": "<base64url ciphertext>" }` on success; errors may use a compact `{ "p": "..." }` or minimal `{ "e": "<code>" }` without leaking internals.
- Cipher: **AES-256-GCM** (Web Crypto / Node `crypto`). Cleartext inside is compact JSON with **short keys** (e.g. `r` rank, `w` won, `x` secret player, `t` photoUrl, `k` clubs/logos, `n` hintsLeft) to keep payloads small.
- **Keying:** on app load, `POST /api/e` establishes a short-lived session: server returns encrypted blob or derives a session key from a server secret + session id (HttpOnly cookie or opaque `sid`). Client decrypts with the session key held only in memory. Rotate per session / daily.
- Sports / Connect credentials **never** appear in these payloads; only our app data.
- Roster (`/api/p`) may stay lightly protected the same way or use a compressed opaque blob — same envelope preferred for consistency.

### Client

- Thin `apiClient` encrypts outbound bodies and decrypts `p` before the UI sees data.
- No plaintext secret/hint values in network logs under normal success paths.

## Technical shape

```
src/components/SecretPlayerLogo.tsx   # SVG + animations
src/components/DailySplash.tsx        # stage, daily gate, progress a11y, GSAP exit
src/components/GhostKitGame.tsx       # splash, search, hints, concede, photos
src/lib/photos.ts                     # Postgres cache + API-Football resolve (top-6)
src/lib/ui.ts                         # lean subtitle helpers (latest club / Retired)
src/lib/api-crypto.ts                 # AES-GCM envelope + short-key JSON
src/lib/api-client.ts                 # slug routes + encrypt/decrypt
src/app/api/p/route.ts                # players
src/app/api/z/route.ts                # puzzle
src/app/api/g/route.ts                # guess
src/app/api/h/route.ts                # hint
src/app/api/c/route.ts                # concede
src/app/api/e/route.ts                # session envelope / key material
migrations/…                          # player_photos, club_logos (+ hint usage if persisted)
src/app/globals.css                   # column overflow/padding, type tokens if needed
```

- Add `gsap` only if splash handoff is clearer in GSAP than CSS; logo keyframes stay CSS.  
- Add `@vercel/connect` for API-Sports token at runtime; never expose the sports key to the client.  
- Splash overlays the game while data loads so dismiss has no blank frame.  
- Hint usage may be session/client-tracked for session puzzles; for daily, prefer server-side or durable client key so refresh can’t farm extra hints casually (best-effort).

## Out of scope

- Two-column / split desktop layout  
- Light theme / white loader panel from the Borderlands reference (motion ideas only; colors stay dark/green)  
- Full roster replacement / sync from API-Football  
- Reworking similarity ranking math  

## Success criteria

- First visit of the day shows the radar splash; later visits the same day go straight to the game.
- No horizontal clipping of logo rings or title; player names remain readable.
- Splash and game share the same black ground; no color flash on handoff.
- `prefers-reduced-motion` users get a static mark and a simple fade.
- Lighthouse/a11y: progressbar (or equivalent) exposes loading; CTA keyboard-reachable.
- Win and concede reveal show a player photo when a top-6 league match is cached; otherwise a clean fallback.
- Final screens show club crests for listed clubs when cached; text fallback otherwise.
- Solved and Conceded use clearly different visual designs (celebration vs muted reveal).
- Concede ends guessing, reveals the secret, and does not use the “Solved” win treatment.
- Suggestions show name + position + latest club (or Retired); no nationality/career dump.
- At most two hints per puzzle; each is a chosen nationality / position / club reveal about the secret.
- App API uses short slugs; success bodies are opaque AES-GCM payloads (not plain JSON in DevTools).
