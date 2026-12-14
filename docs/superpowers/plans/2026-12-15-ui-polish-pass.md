# UI Polish Pass Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship six polish improvements: pending photo skeleton, win/concede GSAP ceremony, richer share, guess-history heat, keyboard/a11y for sheets, and daily progress resume via localStorage.

**Architecture:** Keep changes client-side in `GhostKitGame` and small focused helpers/components. Reuse existing GSAP (`gsap` + `@gsap/react`) and CSS tokens. No new API routes. Persist only daily-puzzle client state keyed by puzzle date.

**Tech Stack:** Next.js 15 App Router, React 19, GSAP 3 + `@gsap/react`, TypeScript, existing short encrypted API client (`apiGet`/`apiPost`).

## Global Constraints

- Brand name in UI/copy may be **Player Unknown** (header/README); share strings may keep a short game label — do not rename routes or package blindly.
- Accent remains `#2fe06b` / CSS `--accent`.
- Respect `prefers-reduced-motion: reduce` for all new GSAP (skip or instant).
- Do not commit `.env*` secrets; do not add new npm deps unless a task explicitly requires it (GSAP already installed).
- Preserve pending-guess optimistic card + `RankCounter` behavior from current WIP.
- Worktree / branch: `feat/ui-polish-pass` under `.worktrees/ui-polish-pass` when isolated.
- Each task ends with a commit on that branch.

## File map

| File | Responsibility |
| --- | --- |
| `src/components/GhostKitGame.tsx` | Game shell; pending photo, ceremony hooks, share, history heat, a11y, resume wiring |
| `src/components/PlayerPhoto` (inline in GhostKitGame or extract) | Skeleton while pending / loading |
| `src/components/RankCounter.tsx` | Existing rank spinner (Task 1 may only consume) |
| `src/lib/share-result.ts` | Build share text + heatmap helpers |
| `src/lib/daily-progress.ts` | localStorage load/save/clear for daily guesses |
| `src/app/globals.css` | History heat, ceremony, a11y focus styles |
| `src/components/FinaleCeremony.tsx` (optional) | GSAP timeline for win/concede |

---

### Task 1: Pending photo skeleton

**Files:**
- Modify: `src/components/GhostKitGame.tsx` (`PlayerPhoto` + latest card)
- Modify: `src/app/globals.css` only if skeleton pending state needs a modifier

**Interfaces:**
- Consumes: `pendingGuess`, `latestPhotoUrl`, existing `.player-photo-skeleton`
- Produces: `PlayerPhoto` supports `showSkeleton?: boolean` (or `pending?: boolean`). When `showSkeleton` and no `url`, render skeleton wrap (not radar fallback). When `url` arrives, existing load→ready fade remains.

**Acceptance:**
- Selecting a player shows latest card with name + rank spinner + **photo skeleton** (not radar mark) until guess returns.
- After response with `photoUrl`, skeleton stays until `onLoad`, then fades to image.
- After response with no photo, fall back to radar mark as today.
- Reduced motion unchanged.

- [ ] **Step 1: Extend PlayerPhoto**

```tsx
function PlayerPhoto({
  name,
  url,
  size,
  showSkeleton = false,
}: {
  name: string;
  url?: string | null;
  size: "lg" | "sm";
  showSkeleton?: boolean;
}) {
  // ...existing load/fail state...
  if ((!url || failed) && showSkeleton && !failed) {
    return (
      <span className={`player-photo-wrap ${size}`} aria-hidden="true">
        <span className={`player-photo-skeleton ${size}`} />
      </span>
    );
  }
  if (!url || failed) {
    // existing radar fallback
  }
  // existing img + skeleton-until-load
}
```

- [ ] **Step 2: Wire latest card**

```tsx
<PlayerPhoto
  name={(pendingGuess ?? latest!.player).name}
  url={pendingGuess ? null : latestPhotoUrl}
  size="sm"
  showSkeleton={Boolean(pendingGuess) || Boolean(latestPhotoUrl && /* loading handled inside */)}
/>
```

Use `showSkeleton={Boolean(pendingGuess)}` for the no-url pending case; keep internal skeleton when url present.

- [ ] **Step 3: Manual verify**

Run: `npx tsc --noEmit -p tsconfig.json`  
Expected: exit 0

- [ ] **Step 4: Commit**

```bash
git add src/components/GhostKitGame.tsx src/app/globals.css
git commit -m "feat: show photo skeleton while guess rank is pending"
```

---

### Task 2: Win / concede GSAP ceremony

**Files:**
- Create: `src/components/FinaleCeremony.tsx` (hook or wrapper that runs a timeline on mount)
- Modify: `src/components/GhostKitGame.tsx` finale block (solved/conceded card, path chips, share)
- Modify: `src/app/globals.css` — class hooks only if needed (`.finale-ceremony`, chip stagger fallback)

**Interfaces:**
- Consumes: `outcome: "won" | "conceded"`, DOM refs/classes on secret card, path chips, share button
- Produces: `useFinaleCeremony(outcome, rootRef)` or `<FinaleCeremony active outcome rootRef />` that plays once per outcome

**Acceptance:**
- On win: card scales/fades in, path chips stagger, share button subtle pulse once.
- On concede: distinct cooler/amber-tinged settle (no celebratory overshoot).
- `prefers-reduced-motion`: set final styles instantly, no timeline.
- Does not re-fire on unrelated re-renders (guard with outcome id / played ref).

- [ ] **Step 1: Add FinaleCeremony helper**

```tsx
// src/components/FinaleCeremony.tsx
"use client";
import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
gsap.registerPlugin(useGSAP);

export function useFinaleCeremony(
  outcome: "won" | "conceded" | null,
  scopeRef: React.RefObject<HTMLElement | null>,
) {
  useGSAP(
    () => {
      if (!outcome || !scopeRef.current) return;
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const card = scopeRef.current.querySelector("[data-finale-card]");
      const chips = scopeRef.current.querySelectorAll("[data-path-chip]");
      const share = scopeRef.current.querySelector("[data-share-btn]");
      if (reduced) {
        gsap.set([card, chips, share], { clearProps: "all", opacity: 1, y: 0, scale: 1 });
        return;
      }
      const tl = gsap.timeline();
      tl.fromTo(card, { opacity: 0, y: 16, scale: 0.96 }, { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: "power2.out" });
      tl.fromTo(chips, { opacity: 0, y: 8 }, { opacity: 1, y: 0, stagger: 0.05, duration: 0.28, ease: "power2.out" }, "-=0.15");
      if (share) {
        tl.fromTo(share, { scale: 0.96 }, { scale: 1, duration: 0.35, ease: "power2.out" }, "-=0.1");
        if (outcome === "won") {
          tl.to(share, { scale: 1.04, duration: 0.18, yoyo: true, repeat: 1, ease: "power1.inOut" });
        }
      }
    },
    { dependencies: [outcome], scope: scopeRef, revertOnUpdate: true },
  );
}
```

- [ ] **Step 2: Mark finale DOM + call hook**

Add `data-finale-card`, `data-path-chip`, `data-share-btn` on existing elements; wrap finale section in a ref container; call `useFinaleCeremony(outcome, finaleRef)`.

- [ ] **Step 3: Verify**

`npx tsc --noEmit -p tsconfig.json` → exit 0

- [ ] **Step 4: Commit**

```bash
git add src/components/FinaleCeremony.tsx src/components/GhostKitGame.tsx src/app/globals.css
git commit -m "feat: add GSAP win and concede finale ceremony"
```

---

### Task 3: Share polish

**Files:**
- Create: `src/lib/share-result.ts`
- Modify: `src/components/GhostKitGame.tsx` (`copyResult`)

**Interfaces:**
- Consumes: `pathRanks: number[]`, `guesses.length`, `bestRank`, `outcome`, `puzzle.kind`, `puzzle.date`
- Produces:

```ts
export function rankHeatEmoji(rank: number): string; // 🟩 warm/hot bands, 🟨 mid, 🟦 cold — document thresholds matching rankTone
export function buildShareText(input: {
  outcome: "won" | "conceded" | null;
  guessCount: number;
  bestRank: number | null;
  pathRanks: number[];
  kind: "daily" | "session";
  date?: string;
}): string;
export async function shareOrCopy(text: string): Promise<"shared" | "copied" | "prompt">;
```

**Acceptance:**
- Share text includes emoji heatmap line(s) from guess path (chronological `pathRanks`), guess count, best rank, daily date when daily.
- Prefer `navigator.share` when available; else clipboard; else `prompt` fallback.
- Button label reflects result: `Shared!` / `Copied!` then resets.

- [ ] **Step 1: Implement `share-result.ts`** with heat mapping aligned to `rankTone` bands in `src/lib/ui.ts` (read file and match cutoffs exactly).

- [ ] **Step 2: Replace `copyResult` body** to use `buildShareText` + `shareOrCopy`; update labels.

- [ ] **Step 3: Verify** `npx tsc --noEmit` exit 0

- [ ] **Step 4: Commit**

```bash
git add src/lib/share-result.ts src/components/GhostKitGame.tsx
git commit -m "feat: richer share text with heatmap and Web Share"
```

---

### Task 4: Guess history heat

**Files:**
- Modify: `src/app/globals.css` (`.guess-row`, new `@keyframes` for rank flash)
- Modify: `src/components/GhostKitGame.tsx` (mark newest history row; stagger delay)

**Interfaces:**
- Consumes: `closestFirst`, `guesses` order
- Produces: newest submitted guess (max `order`) gets `data-fresh="true"` for one paint cycle or CSS animation class `fresh`

**Acceptance:**
- History rows stagger more clearly (e.g. `animation-delay: i * 0.06s`, cap ~10).
- When a new guess lands, that row (by `order`) briefly heat-flashes rank color.
- Pending guess does not flash history until result committed to `guesses`.

- [ ] **Step 1: CSS**

```css
.guess-row.fresh .guess-row-rank {
  animation: rank-heat 0.55s cubic-bezier(0.22, 1, 0.36, 1) both;
}
.guess-row {
  animation: rise 0.4s cubic-bezier(0.22, 1, 0.36, 1) both;
}
```

Increase stagger in inline `animationDelay` to `Math.min(i, 10) * 0.06`.

- [ ] **Step 2: Mark fresh row**

Track `lastFreshOrder` ref set when `guesses` length increases; className includes `fresh` when `g.order === lastFreshOrder`.

- [ ] **Step 3: Verify** tsc + commit

```bash
git commit -m "feat: stronger guess history stagger and rank heat flash"
```

---

### Task 5: Keyboard / a11y for sheets

**Files:**
- Modify: `src/components/GhostKitGame.tsx` (hint, concede, how sheets)
- Modify: `src/app/globals.css` if focus ring tokens needed

**Interfaces:**
- Consumes: `hintsOpen`, `concedeOpen`, `howOpen` setters
- Produces: Escape closes the topmost open sheet; focus moves into dialog on open and restores to trigger on close; `aria-modal="true"` on dialogs; rank result announced via existing `aria-live` on latest (ensure RankCounter settle updates live region text).

**Acceptance:**
- Escape closes hint / concede / how (one at a time, topmost).
- Opening a sheet focuses the dialog container or first focusable control.
- Closing restores focus to the button that opened it (store trigger ref).
- Tab cycles within sheet while open (basic focus trap).
- Do not break search Escape that only closes suggestions when dock focused and no sheet open.

- [ ] **Step 1: Add sheet a11y effect**

```tsx
useEffect(() => {
  const open = hintsOpen || concedeOpen || howOpen;
  if (!open) return;
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      if (hintsOpen) setHintsOpen(false);
      else if (concedeOpen) setConcedeOpen(false);
      else if (howOpen) setHowOpen(false);
    }
    // focus trap Tab handling on active dialog element
  };
  document.addEventListener("keydown", onKey);
  return () => document.removeEventListener("keydown", onKey);
}, [hintsOpen, concedeOpen, howOpen]);
```

- [ ] **Step 2: Focus management** on open/close with refs to trigger buttons and dialog roots; set `aria-modal` / `role="dialog"` if missing.

- [ ] **Step 3: Live region** — when `pendingGuess` clears and `latest` updates, ensure polite announcement includes final rank (hidden text or aria-label update).

- [ ] **Step 4: Verify** tsc + commit

```bash
git commit -m "feat: escape, focus trap, and live rank a11y for sheets"
```

---

### Task 6: Resume daily progress

**Files:**
- Create: `src/lib/daily-progress.ts`
- Modify: `src/components/GhostKitGame.tsx` (hydrate after daily load; persist on guess/hint/outcome; clear on session mode)

**Interfaces:**

```ts
export type StoredDailyProgress = {
  date: string; // puzzle.date
  puzzleId: string;
  guesses: Array<{ playerId: string; rank: number; order: number }>;
  hintUnlocks: HintUnlock[]; // reuse app type or serializable { kind, label, value }
  hintsLeft: number;
  outcome: "won" | "conceded" | null;
  secretPlayerId?: string;
};

export const DAILY_PROGRESS_KEY = "sp.daily.progress";
export function loadDailyProgress(date: string): StoredDailyProgress | null;
export function saveDailyProgress(data: StoredDailyProgress): void;
export function clearDailyProgress(): void;
```

**Acceptance:**
- After daily puzzle loads, if stored `date` + `puzzleId` match, restore guesses (rehydrate player objects from roster by id), hints, outcome.
- If outcome was won/conceded, restore finale (fetch secret via concede only if needed — prefer storing enough fields OR re-call concede/win payload). Prefer: store full `GuessRow`-needed player snapshots in progress to avoid extra API: `{ player: PublicPlayer, rank, order }[]` and optional `secret: PublicPlayer` + photo URLs.
- Session mode must not read/write daily progress; starting session clears nothing required but must not overwrite daily key incorrectly.
- Corrupt JSON → ignore and start fresh.
- New daily date mismatches → ignore old storage.

- [ ] **Step 1: Implement `daily-progress.ts`** with try/catch JSON parse.

- [ ] **Step 2: Persist** on successful guess, hint unlock, win, concede (daily only).

- [ ] **Step 3: Hydrate** once after `loadDaily` succeeds, before user interaction; skip splash interaction issues (progress restore under splash OK).

- [ ] **Step 4: Verify** tsc + commit

```bash
git add src/lib/daily-progress.ts src/components/GhostKitGame.tsx
git commit -m "feat: persist and resume daily guess progress"
```

---

## Plan self-review

1. **Spec coverage:** Items 1–6 from polish list each have a task.
2. **Placeholders:** None intentional; implementers must read `rankTone` cutoffs and sheet markup in repo.
3. **Types:** `StoredDailyProgress` and share helpers named consistently for later tasks.
