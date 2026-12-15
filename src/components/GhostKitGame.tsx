"use client";

import {
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  apiGet,
  apiPost,
  expandConcede,
  expandGuess,
  expandHint,
  expandPlayers,
  expandPuzzle,
  type PublicPlayer,
  type ShortConcede,
  type ShortGuess,
  type ShortHint,
} from "@/lib/api-client";
import {
  clearDailyProgress,
  loadDailyProgress,
  saveDailyProgress,
  type StoredDailyProgress,
  type StoredGuess,
} from "@/lib/daily-progress";
import { buildShareText, shareOrCopy } from "@/lib/share-result";
import {
  bestFuzzyDistance,
  foldSearchText,
  fuzzyThreshold,
} from "@/lib/search-text";
import {
  closeness,
  formatRank,
  playerSearchMeta,
  positionLabel,
  rankTone,
  type RankTone,
} from "@/lib/ui";
import { DailySplash } from "@/components/DailySplash";
import { useFinaleCeremony } from "@/components/FinaleCeremony";
import { RankCounter } from "@/components/RankCounter";
import { SecretPlayerLogo } from "@/components/SecretPlayerLogo";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function queryFocusable(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) =>
      el.getAttribute("aria-hidden") !== "true" &&
      !el.closest("[inert]"),
  );
}

type Player = PublicPlayer;

type PuzzleMeta = {
  puzzleId: string;
  kind: "daily" | "session";
  playerCount: number;
  rareWindowDays: number;
  date?: string | null;
  sessionId?: string | null;
};

type GuessRow = {
  player: Player;
  rank: number;
  tone: RankTone;
  order: number;
};

type HintKind = "nationality" | "position" | "club";

type HintUnlock = {
  kind: HintKind;
  label: string;
  value: string;
};

const HINT_KINDS: HintKind[] = ["nationality", "position", "club"];

const HINT_LABELS: Record<HintKind, string> = {
  nationality: "Nationality",
  position: "Position",
  club: "Club",
};

function playerInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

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
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setLoaded(false);
    setFailed(false);
  }, [url]);

  if (!url && showSkeleton && !failed) {
    return (
      <span className={`player-photo-wrap ${size}`} aria-hidden="true">
        <span className={`player-photo-skeleton ${size}`} aria-hidden="true" />
      </span>
    );
  }

  if (!url || failed) {
    return (
      <span className={`player-photo-fallback ${size}`} aria-hidden="true">
        {playerInitials(name)}
      </span>
    );
  }

  return (
    <span className={`player-photo-wrap ${size}`}>
      {!loaded ? (
        <span className={`player-photo-skeleton ${size}`} aria-hidden="true" />
      ) : null}
      <img
        className={`player-photo ${size}${loaded ? " ready" : ""}`}
        src={url}
        alt={name}
        loading="lazy"
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
      />
    </span>
  );
}

function ClubCrest({ name, logoUrl }: { name: string; logoUrl?: string }) {
  if (logoUrl) {
    return <img className="club-crest" src={logoUrl} alt="" loading="lazy" decoding="async" />;
  }
  return (
    <span className="club-crest-fallback" aria-hidden="true">
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}

export function GhostKitGame() {
  const [players, setPlayers] = useState<Player[]>([]);
  const [puzzle, setPuzzle] = useState<PuzzleMeta | null>(null);
  const [guesses, setGuesses] = useState<GuessRow[]>([]);
  const [query, setQuery] = useState("");
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<"won" | "conceded" | null>(null);
  const [wonSecret, setWonSecret] = useState<Player | null>(null);
  const [concedeOpen, setConcedeOpen] = useState(false);
  const [howOpen, setHowOpen] = useState(false);
  const [shareLabel, setShareLabel] = useState("Share result");
  const [dockFocused, setDockFocused] = useState(false);
  const [proximityPct, setProximityPct] = useState(0);
  const [splashProgress, setSplashProgress] = useState(0);
  const [splashActive, setSplashActive] = useState(true);
  const [hintsLeft, setHintsLeft] = useState(2);
  const [hintUnlocks, setHintUnlocks] = useState<HintUnlock[]>([]);
  const [hintsOpen, setHintsOpen] = useState(false);
  const [hintBusy, setHintBusy] = useState(false);
  const [secretPhotoUrl, setSecretPhotoUrl] = useState<string | null>(null);
  const [secretClubLogos, setSecretClubLogos] = useState<
    { name: string; logoUrl?: string }[]
  >([]);
  const [latestPhotoUrl, setLatestPhotoUrl] = useState<string | null>(null);
  const [pendingGuess, setPendingGuess] = useState<Player | null>(null);
  const suggestionRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const hintsTriggerRef = useRef<HTMLButtonElement>(null);
  const concedeTriggerRef = useRef<HTMLButtonElement>(null);
  const howTriggerRef = useRef<HTMLButtonElement>(null);
  const hintDialogRef = useRef<HTMLDivElement>(null);
  const concedeDialogRef = useRef<HTMLDivElement>(null);
  const howDialogRef = useRef<HTMLFormElement>(null);
  const prevHintsOpenRef = useRef(false);
  const prevConcedeOpenRef = useRef(false);
  const prevHowOpenRef = useRef(false);
  const finaleRef = useRef<HTMLDivElement>(null);
  const lastFreshOrderRef = useRef<number | null>(null);
  const prevGuessCountRef = useRef(0);
  const skipFreshFlashRef = useRef(false);
  const finaleOutcome = wonSecret && outcome ? outcome : null;
  useFinaleCeremony(finaleOutcome, finaleRef);

  const usedHintKinds = useMemo(
    () => new Set(hintUnlocks.map((h) => h.kind)),
    [hintUnlocks],
  );

  const guessedById = useMemo(() => {
    const map = new Map<string, GuessRow>();
    for (const g of guesses) map.set(g.player.id, g);
    return map;
  }, [guesses]);

  const isPlayerLocked = useCallback(
    (id: string) => guessedById.has(id) || pendingGuess?.id === id,
    [guessedById, pendingGuess],
  );

  const suggestions = useMemo(() => {
    const q = foldSearchText(query);
    if (!q) return [];
    const maxFuzzy = fuzzyThreshold(q.length);
    const scored: { p: Player; score: number }[] = [];
    for (const p of players) {
      const n = foldSearchText(p.name);
      const nat = foldSearchText(p.nationality);
      let score = 0;
      if (n === q) score = 1000;
      else if (n.startsWith(q)) score = 800 - n.length;
      else if (n.includes(q)) score = 500 - n.indexOf(q) * 5;
      else if (nat.startsWith(q)) score = 200;
      else if (maxFuzzy > 0) {
        const dist = bestFuzzyDistance(q, n);
        if (dist > 0 && dist <= maxFuzzy) score = 150 - dist * 40;
        else continue;
      } else continue;
      scored.push({ p, score });
    }
    scored.sort((a, b) => b.score - a.score || a.p.name.localeCompare(b.p.name));
    return scored.slice(0, 8).map((s) => s.p);
  }, [players, query]);

  const latest = guesses.length
    ? [...guesses].sort((a, b) => b.order - a.order)[0]!
    : null;

  const closestFirst = useMemo(
    () => [...guesses].sort((a, b) => a.rank - b.rank || a.order - b.order),
    [guesses],
  );

  const bestRank = guesses.length ? Math.min(...guesses.map((g) => g.rank)) : null;
  const playerCount = puzzle?.playerCount ?? (players.length || 508);

  useEffect(() => {
    const n = guesses.length;
    if (skipFreshFlashRef.current) {
      skipFreshFlashRef.current = false;
      prevGuessCountRef.current = n;
      return;
    }
    if (n > prevGuessCountRef.current) {
      lastFreshOrderRef.current = Math.max(...guesses.map((g) => g.order));
    } else if (n === 0) {
      lastFreshOrderRef.current = null;
    }
    prevGuessCountRef.current = n;
  }, [guesses]);

  const toStoredGuesses = useCallback((rows: GuessRow[]): StoredGuess[] => {
    return rows.map((g) => ({
      player: g.player,
      rank: g.rank,
      order: g.order,
    }));
  }, []);

  const persistDailyProgress = useCallback(
    (patch: Partial<StoredDailyProgress> & Pick<StoredDailyProgress, "guesses">) => {
      if (!puzzle || puzzle.kind !== "daily" || !puzzle.date) return;
      saveDailyProgress({
        date: puzzle.date,
        puzzleId: puzzle.puzzleId,
        guesses: patch.guesses,
        hintUnlocks: patch.hintUnlocks ?? hintUnlocks,
        hintsLeft: patch.hintsLeft ?? hintsLeft,
        outcome: patch.outcome !== undefined ? patch.outcome : outcome,
        secret: patch.secret ?? wonSecret ?? undefined,
        secretPhotoUrl:
          patch.secretPhotoUrl !== undefined ? patch.secretPhotoUrl : secretPhotoUrl,
        secretClubLogos: patch.secretClubLogos ?? secretClubLogos,
        latestPhotoUrl:
          patch.latestPhotoUrl !== undefined ? patch.latestPhotoUrl : latestPhotoUrl,
      });
    },
    [
      puzzle,
      hintUnlocks,
      hintsLeft,
      outcome,
      wonSecret,
      secretPhotoUrl,
      secretClubLogos,
      latestPhotoUrl,
    ],
  );

  // Animate proximity bar from 0 → target on each new guess
  useEffect(() => {
    if (!latest || pendingGuess) {
      setProximityPct(0);
      return;
    }
    setProximityPct(0);
    const target = Math.round(closeness(latest.rank, playerCount) * 100);
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setProximityPct(target));
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [latest, playerCount, pendingGuess]);

  // Keep keyboard-highlighted suggestion in view
  useEffect(() => {
    if (activeSuggestion < 0) return;
    suggestionRefs.current[activeSuggestion]?.scrollIntoView({
      block: "nearest",
    });
  }, [activeSuggestion]);

  useEffect(() => {
    const open = hintsOpen || concedeOpen || howOpen;
    if (!open) return;

    const activeDialog = (): HTMLElement | null => {
      if (hintsOpen) return hintDialogRef.current;
      if (concedeOpen) return concedeDialogRef.current;
      if (howOpen) return howDialogRef.current;
      return null;
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (hintsOpen) setHintsOpen(false);
        else if (concedeOpen) setConcedeOpen(false);
        else if (howOpen) setHowOpen(false);
        return;
      }
      if (e.key !== "Tab") return;
      const dialog = activeDialog();
      if (!dialog) return;
      const focusable = queryFocusable(dialog);
      if (!focusable.length) {
        e.preventDefault();
        return;
      }
      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      if (e.shiftKey) {
        if (
          document.activeElement === first ||
          !dialog.contains(document.activeElement)
        ) {
          e.preventDefault();
          last.focus();
        }
      } else if (
        document.activeElement === last ||
        !dialog.contains(document.activeElement)
      ) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [hintsOpen, concedeOpen, howOpen]);

  useEffect(() => {
    if (prevHintsOpenRef.current && !hintsOpen) {
      hintsTriggerRef.current?.focus();
    }
    let raf = 0;
    if (hintsOpen) {
      raf = requestAnimationFrame(() => {
        const dialog = hintDialogRef.current;
        if (!dialog) return;
        const focusable = queryFocusable(dialog);
        (focusable[0] ?? dialog).focus();
      });
    }
    prevHintsOpenRef.current = hintsOpen;
    return () => cancelAnimationFrame(raf);
  }, [hintsOpen]);

  useEffect(() => {
    if (prevConcedeOpenRef.current && !concedeOpen) {
      concedeTriggerRef.current?.focus();
    }
    let raf = 0;
    if (concedeOpen) {
      raf = requestAnimationFrame(() => {
        const dialog = concedeDialogRef.current;
        if (!dialog) return;
        const focusable = queryFocusable(dialog);
        (focusable[0] ?? dialog).focus();
      });
    }
    prevConcedeOpenRef.current = concedeOpen;
    return () => cancelAnimationFrame(raf);
  }, [concedeOpen]);

  useEffect(() => {
    if (prevHowOpenRef.current && !howOpen) {
      howTriggerRef.current?.focus();
    }
    let raf = 0;
    if (howOpen) {
      raf = requestAnimationFrame(() => {
        const dialog = howDialogRef.current;
        if (!dialog) return;
        const focusable = queryFocusable(dialog);
        (focusable[0] ?? dialog).focus();
      });
    }
    prevHowOpenRef.current = howOpen;
    return () => cancelAnimationFrame(raf);
  }, [howOpen]);

  const pathRanks = useMemo(
    () => [...guesses].sort((a, b) => a.order - b.order).map((g) => g.rank),
    [guesses],
  );

  const clueSource = useMemo(() => {
    const nonWin = closestFirst.find((g) => g.rank !== 1);
    return nonWin?.player ?? closestFirst[0]?.player ?? null;
  }, [closestFirst]);

  const clubLogoByName = useMemo(() => {
    const map = new Map<string, string | undefined>();
    for (const entry of secretClubLogos) map.set(entry.name, entry.logoUrl);
    return map;
  }, [secretClubLogos]);

  const loadDaily = useCallback(async () => {
    setLoading(true);
    setError(null);
    lastFreshOrderRef.current = null;
    prevGuessCountRef.current = 0;
    setGuesses([]);
    setOutcome(null);
    setWonSecret(null);
    setQuery("");
    setHintsLeft(2);
    setHintUnlocks([]);
    setHintsOpen(false);
    setConcedeOpen(false);
    setSecretPhotoUrl(null);
    setSecretClubLogos([]);
    setLatestPhotoUrl(null);
    setPendingGuess(null);
    try {
      const [playersRaw, puzzleRaw] = await Promise.all([
        apiGet<{ pl: Player[] }>("p"),
        apiGet<Parameters<typeof expandPuzzle>[0]>("z"),
      ]);
      const playersJson = expandPlayers(playersRaw);
      const puzzleJson = expandPuzzle(puzzleRaw) as PuzzleMeta;
      setPlayers(playersJson.players);
      setPuzzle(puzzleJson);

      if (
        puzzleJson.kind === "daily" &&
        puzzleJson.date &&
        puzzleJson.puzzleId
      ) {
        const stored = loadDailyProgress(puzzleJson.date);
        if (stored) {
          if (stored.puzzleId !== puzzleJson.puzzleId) {
            clearDailyProgress();
          } else {
            try {
              const restored: GuessRow[] = stored.guesses.map((g) => {
                if (!g.player?.id || typeof g.rank !== "number") {
                  throw new Error("invalid stored guess");
                }
                return {
                  player: g.player,
                  rank: g.rank,
                  order: g.order,
                  tone: rankTone(g.rank),
                };
              });
              skipFreshFlashRef.current = true;
              setGuesses(restored);
              setHintsLeft(stored.hintsLeft);
              setHintUnlocks(stored.hintUnlocks);
              if (stored.latestPhotoUrl != null) {
                setLatestPhotoUrl(stored.latestPhotoUrl);
              }
              if (stored.outcome) {
                setOutcome(stored.outcome);
                if (stored.secret) {
                  setWonSecret(stored.secret);
                  setSecretPhotoUrl(stored.secretPhotoUrl ?? null);
                  setSecretClubLogos(stored.secretClubLogos ?? []);
                }
              }
            } catch {
              clearDailyProgress();
            }
          }
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Load failed");
    } finally {
      setLoading(false);
    }
  }, []);

  const startSession = useCallback(async () => {
    setBusy(true);
    setError(null);
    lastFreshOrderRef.current = null;
    prevGuessCountRef.current = 0;
    setGuesses([]);
    setOutcome(null);
    setWonSecret(null);
    setQuery("");
    setHintsLeft(2);
    setHintUnlocks([]);
    setHintsOpen(false);
    setConcedeOpen(false);
    setSecretPhotoUrl(null);
    setSecretClubLogos([]);
    setLatestPhotoUrl(null);
    setPendingGuess(null);
    try {
      const puzzleRaw = await apiPost<Parameters<typeof expandPuzzle>[0]>("z", {
        kd: "session",
      });
      setPuzzle(expandPuzzle(puzzleRaw) as PuzzleMeta);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Session failed");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    void loadDaily();
  }, [loadDaily]);

  useEffect(() => {
    if (!loading) {
      setSplashProgress(100);
      return;
    }
    setSplashProgress(0);
    const t1 = window.setTimeout(() => setSplashProgress(35), 600);
    const t2 = window.setTimeout(() => setSplashProgress(70), 1200);
    const t3 = window.setTimeout(() => setSplashProgress(90), 1800);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [loading]);

  const submitGuess = useCallback(
    async (player: Player) => {
      if (!puzzle || busy || outcome || isPlayerLocked(player.id)) return;
      setBusy(true);
      setError(null);
      setSuggestionsOpen(false);
      setQuery("");
      setPendingGuess(player);
      setLatestPhotoUrl(null);
      setProximityPct(0);
      try {
        const raw = await apiPost<ShortGuess>("g", {
          pid: player.id,
          kd: puzzle.kind,
          sid: puzzle.sessionId ?? undefined,
        });
        const data = expandGuess(raw);
        const rank = data.rank;
        const photoUrl = data.photoUrl ?? null;
        const order = guesses.length + 1;
        const nextGuesses: GuessRow[] = [
          ...guesses,
          {
            player: data.player,
            rank,
            tone: rankTone(rank),
            order,
          },
        ];
        lastFreshOrderRef.current = order;
        setGuesses(nextGuesses);
        setLatestPhotoUrl(photoUrl);
        if (data.won && data.secret) {
          setWonSecret(data.secret);
          setSecretPhotoUrl(photoUrl);
          setSecretClubLogos(data.clubLogos ?? []);
          setOutcome("won");
        }
        if (puzzle.kind === "daily") {
          const won = Boolean(data.won && data.secret);
          persistDailyProgress({
            guesses: toStoredGuesses(nextGuesses),
            latestPhotoUrl: photoUrl,
            outcome: won ? "won" : undefined,
            ...(won && data.secret
              ? {
                  secret: data.secret,
                  secretPhotoUrl: photoUrl,
                  secretClubLogos: data.clubLogos ?? [],
                }
              : {}),
          });
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "Guess failed");
      } finally {
        setPendingGuess(null);
        setBusy(false);
      }
    },
    [
      puzzle,
      busy,
      outcome,
      guesses,
      isPlayerLocked,
      persistDailyProgress,
      toStoredGuesses,
    ],
  );

  const concedePuzzle = useCallback(async () => {
    if (!puzzle || busy || outcome) return;
    setBusy(true);
    setError(null);
    setConcedeOpen(false);
    try {
      const raw = await apiPost<ShortConcede>("c", {
        kd: puzzle.kind,
        sid: puzzle.sessionId ?? undefined,
      });
      const data = expandConcede(raw);
      setWonSecret(data.secret);
      setSecretPhotoUrl(data.photoUrl ?? null);
      setSecretClubLogos(data.clubLogos ?? []);
      setOutcome("conceded");
      setHintsOpen(false);
      if (puzzle.kind === "daily") {
        persistDailyProgress({
          guesses: toStoredGuesses(guesses),
          outcome: "conceded",
          secret: data.secret,
          secretPhotoUrl: data.photoUrl ?? null,
          secretClubLogos: data.clubLogos ?? [],
        });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Concede failed");
    } finally {
      setBusy(false);
    }
  }, [puzzle, busy, outcome, guesses, persistDailyProgress, toStoredGuesses]);

  const requestHint = useCallback(
    async (kind: HintKind) => {
      if (!puzzle || busy || hintBusy || outcome || hintsLeft <= 0) return;
      if (usedHintKinds.has(kind)) return;
      setHintBusy(true);
      setError(null);
      try {
        const raw = await apiPost<ShortHint>("h", {
          kind,
          kd: puzzle.kind,
          sid: puzzle.sessionId ?? undefined,
          used: [...usedHintKinds],
        });
        const data = expandHint(raw);
        const nextUnlock = {
          kind: kind,
          label: HINT_LABELS[kind],
          value: data.value,
        };
        const nextUnlocks = [...hintUnlocks, nextUnlock];
        setHintsLeft(data.left);
        setHintUnlocks(nextUnlocks);
        if (data.left <= 0) setHintsOpen(false);
        if (puzzle.kind === "daily") {
          persistDailyProgress({
            guesses: toStoredGuesses(guesses),
            hintUnlocks: nextUnlocks,
            hintsLeft: data.left,
          });
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "Hint failed");
      } finally {
        setHintBusy(false);
      }
    },
    [
      puzzle,
      busy,
      hintBusy,
      outcome,
      hintsLeft,
      usedHintKinds,
      hintUnlocks,
      guesses,
      persistDailyProgress,
      toStoredGuesses,
    ],
  );

  function onSearchKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" && suggestions.length) {
      e.preventDefault();
      setSuggestionsOpen(true);
      setActiveSuggestion((i) => (i < 0 ? 0 : Math.min(i + 1, suggestions.length - 1)));
    } else if (e.key === "ArrowUp" && suggestions.length) {
      e.preventDefault();
      setSuggestionsOpen(true);
      setActiveSuggestion((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
    } else if (e.key === "Home" && suggestions.length) {
      e.preventDefault();
      setSuggestionsOpen(true);
      setActiveSuggestion(0);
    } else if (e.key === "End" && suggestions.length) {
      e.preventDefault();
      setSuggestionsOpen(true);
      setActiveSuggestion(suggestions.length - 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const pick =
        activeSuggestion >= 0 && suggestions[activeSuggestion]
          ? suggestions[activeSuggestion]!
          : suggestions.find((p) => !isPlayerLocked(p.id));
      if (pick && !isPlayerLocked(pick.id)) void submitGuess(pick);
    } else if (e.key === "Escape") {
      const sheetOpen = hintsOpen || concedeOpen || howOpen;
      if (!sheetOpen && dockFocused) {
        setSuggestionsOpen(false);
        setActiveSuggestion(-1);
      }
    }
  }

  async function copyResult() {
    if (!puzzle) return;
    const text = buildShareText({
      outcome,
      guessCount: guesses.length,
      bestRank,
      pathRanks,
      kind: puzzle.kind,
      date: puzzle.date ?? undefined,
    });
    try {
      const result = await shareOrCopy(text);
      if (result === "prompt") return;
      setShareLabel(result === "shared" ? "Shared!" : "Copied!");
      setTimeout(() => setShareLabel("Share result"), 1400);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
    }
  }

  function onHowSubmit(e: FormEvent) {
    e.preventDefault();
    setHowOpen(false);
  }

  const selectedSuggestion =
    activeSuggestion >= 0
      ? suggestions[activeSuggestion]
      : suggestions.find((p) => !isPlayerLocked(p.id));

  const heroAura = !outcome && !pendingGuess && guesses.length === 0;

  return (
    <>
    <div
      className={`app${outcome === "won" ? " won celebrate" : outcome === "conceded" ? " conceded" : ""}`}
      {...(splashActive ? { inert: true } : {})}
    >
      {!outcome ? (
        <div
          className={`stage-aura${heroAura ? " hero" : " tucked"}`}
          aria-hidden="true"
        >
          <div className="stage-aura-wash" />
          <SecretPlayerLogo
            variant="full"
            decorative
            className="stage-aura-mark"
          />
        </div>
      ) : null}
      <header className="sp-header">
        <SecretPlayerLogo
          variant="mark"
          staticLogo
          className="sp-mark"
          decorative
        />
        <h1 className="sp-brand">Player Unknown</h1>
        <div className="sp-header-actions">
          {!outcome ? (
            <>
              <span className="guess-pill" key={guesses.length}>
                {guesses.length}
                <span className="guess-pill-label">
                  {" "}
                  guess{guesses.length === 1 ? "" : "es"}
                </span>
              </span>
              <button
                ref={hintsTriggerRef}
                type="button"
                className="icon-btn hint-icon-btn"
                disabled={loading || busy || hintsLeft <= 0}
                onClick={() => setHintsOpen(true)}
                aria-label={`Hints, ${hintsLeft} remaining`}
                title="Hints"
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.7.5 1.1 1.1 1.2 1.9h4.6c.1-.8.5-1.4 1.2-1.9A6 6 0 0 0 12 3Z"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span className="hint-badge">{hintsLeft}</span>
              </button>
              <button
                ref={concedeTriggerRef}
                type="button"
                className="icon-btn concede-icon-btn"
                disabled={loading || busy}
                onClick={() => setConcedeOpen(true)}
                aria-label="Concede"
                title="Concede"
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M5 21V4M5 4h9l-1.5 3.5L14 11H5"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </>
          ) : null}
          <button
            ref={howTriggerRef}
            type="button"
            className="icon-btn"
            aria-label="How to play"
            onClick={() => setHowOpen(true)}
          >
            ?
          </button>
        </div>
      </header>

      {error ? (
        <p className="error-banner" role="alert">
          {error}{" "}
          <button type="button" className="linkish" onClick={() => void loadDaily()}>
            Retry
          </button>
        </p>
      ) : null}

      {wonSecret && outcome ? (
        <div ref={finaleRef} className="finale-ceremony">
          <div className={outcome === "won" ? "solved-pill" : "conceded-pill"}>
            {outcome === "won" ? "Solved" : "Conceded"}
          </div>
          <p className="finale-title">
            {outcome === "won"
              ? `Found in ${guesses.length} guess${guesses.length === 1 ? "" : "es"}.`
              : `Secret revealed after ${guesses.length} guess${guesses.length === 1 ? "" : "es"}.`}
          </p>

          <section
            className={`secret-card ${outcome === "won" ? "solved" : "conceded"}`}
            aria-label="Secret player"
            data-finale-card
          >
            {outcome === "won" ? (
              <span className="secret-shimmer" aria-hidden="true" />
            ) : null}
            <div className="secret-head">
              <PlayerPhoto name={wonSecret.name} url={secretPhotoUrl} size="lg" />
              <div>
                <p className="rank1">RANK 1</p>
                <h2>{wonSecret.name}</h2>
              </div>
            </div>
            <dl className="secret-attrs">
              <div>
                <dt>Nationality</dt>
                <dd>{wonSecret.nationality}</dd>
              </div>
              <div>
                <dt>Position</dt>
                <dd>{positionLabel(wonSecret.position)}</dd>
              </div>
              <div className="secret-clubs-row">
                <dt>Clubs</dt>
                <dd className="club-chip-list">
                  {wonSecret.clubs.slice(0, 4).map((club) => (
                    <span key={club} className="club-chip">
                      <ClubCrest name={club} logoUrl={clubLogoByName.get(club)} />
                      <span>{club}</span>
                    </span>
                  ))}
                </dd>
              </div>
            </dl>
          </section>

          <div className="section-head">
            <h2 className="section-kicker">Your path to #1</h2>
          </div>
          <div className="path" aria-label="Guess path">
            {pathRanks.map((rank, i) => (
              <span key={`${rank}-${i}`} style={{ display: "contents" }}>
                {i > 0 ? <span className="path-arrow">→</span> : null}
                <span
                  className={`path-chip${rank === 1 ? (outcome === "won" ? " final" : " answer") : ""}`}
                  data-path-chip
                >
                  {formatRank(rank)}
                </span>
              </span>
            ))}
          </div>

          {clueSource ? (
            <>
              <div className="section-head">
                <h2 className="section-kicker">What {clueSource.name} told you</h2>
              </div>
              <div className="clue-row">
                <span className="clue-pill">{clueSource.nationality}</span>
                {clueSource.clubs[0] ? (
                  <span className="clue-pill">{clueSource.clubs[0]}</span>
                ) : null}
                <span className="clue-pill">{positionLabel(clueSource.position)}</span>
              </div>
            </>
          ) : null}

          <div className="win-actions">
            <div className="win-actions-shell">
              <button
                type="button"
                className="win-btn primary"
                data-share-btn
                onClick={() => void copyResult()}
              >
                <span className="win-btn-icon" aria-hidden="true">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v13"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
                {shareLabel}
              </button>
              <button
                type="button"
                className="win-btn ghost"
                disabled={busy}
                onClick={() => void startSession()}
              >
                <span className="win-btn-icon" aria-hidden="true">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M4.5 12a7.5 7.5 0 0 1 12.7-5.4L20 4v6h-6l2.4-2.4A5.5 5.5 0 1 0 17.5 15"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
                Play again
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
          {pendingGuess || latest ? (
            <section
              className={`latest${pendingGuess ? " pending" : ""}`}
              aria-live="polite"
              aria-busy={pendingGuess ? true : undefined}
              key={`${(pendingGuess ?? latest!.player).id}-${pendingGuess ? "pending" : `settled-${latest!.order}`}`}
            >
              <p className="latest-label">
                {pendingGuess ? "Checking guess" : "Latest guess"}
              </p>
              {!pendingGuess && latest ? (
                <p className="sr-only">
                  {latest.player.name}, rank {formatRank(latest.rank)}
                </p>
              ) : null}
              <div className="latest-row">
                <PlayerPhoto
                  name={(pendingGuess ?? latest!.player).name}
                  url={pendingGuess ? null : latestPhotoUrl}
                  size="sm"
                  showSkeleton={Boolean(pendingGuess)}
                />
                <div className="latest-copy">
                  <h2 className="latest-name">
                    {(pendingGuess ?? latest!.player).name}
                  </h2>
                  <p className="latest-meta">
                    {playerSearchMeta(pendingGuess ?? latest!.player)}
                  </p>
                </div>
                <RankCounter
                  pending={Boolean(pendingGuess)}
                  rank={pendingGuess ? null : latest!.rank}
                  tone={pendingGuess ? undefined : latest!.tone}
                />
              </div>
              <div
                className={`proximity${pendingGuess ? " pending" : ` ${latest!.tone}`}`}
                aria-hidden="true"
              >
                <span
                  style={
                    pendingGuess ? undefined : { width: `${proximityPct}%` }
                  }
                />
              </div>
            </section>
          ) : (
            <div className="empty-state">
              <p className="empty-eyebrow">
                {puzzle?.kind === "session" ? "Random" : "Daily"}
              </p>
              <h2 className="large-title">
                {loading
                  ? "Finding today\u2019s ghost\u2026"
                  : puzzle?.kind === "session"
                    ? "Find a random secret"
                    : "Find the secret"}
              </h2>
              <p className="empty-hint">
                {loading
                  ? "Fetching today\u2019s roster."
                  : "Guess by similarity rank. The secret is always #1."}
              </p>
              {!loading ? (
                <div className="mode-switch" role="group" aria-label="Game mode">
                  <button
                    type="button"
                    className={`mode-chip${puzzle?.kind === "daily" ? " active" : ""}`}
                    aria-pressed={puzzle?.kind === "daily"}
                    disabled={busy}
                    onClick={() => void loadDaily()}
                  >
                    <span className="mode-chip-icon" aria-hidden="true">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                        <rect
                          x="4"
                          y="5"
                          width="16"
                          height="15"
                          rx="2.5"
                          stroke="currentColor"
                          strokeWidth="1.75"
                        />
                        <path
                          d="M8 3v4M16 3v4M4 10h16"
                          stroke="currentColor"
                          strokeWidth="1.75"
                          strokeLinecap="round"
                        />
                      </svg>
                    </span>
                    Daily
                  </button>
                  <button
                    type="button"
                    className={`mode-chip${puzzle?.kind === "session" ? " active" : ""}`}
                    aria-pressed={puzzle?.kind === "session"}
                    disabled={busy}
                    onClick={() => void startSession()}
                  >
                    <span className="mode-chip-icon" aria-hidden="true">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                        <path
                          d="M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17Z"
                          stroke="currentColor"
                          strokeWidth="1.75"
                        />
                        <path
                          d="M12 7.5v4.2l2.8 1.8"
                          stroke="currentColor"
                          strokeWidth="1.75"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </span>
                    Random
                  </button>
                </div>
              ) : null}
            </div>
          )}

          {hintUnlocks.length > 0 ? (
            <h2 className="sr-only" id="hint-unlocks-label">
              Unlocked hints
            </h2>
          ) : null}
          {hintUnlocks.length > 0 ? (
            <div className="hint-pills" aria-labelledby="hint-unlocks-label">
              {hintUnlocks.map((h) => (
                <span key={h.kind} className="hint-pill">
                  <span className="hint-pill-k">{h.label}</span>
                  <span className="hint-pill-v">{h.value}</span>
                </span>
              ))}
            </div>
          ) : null}

          {guesses.length > 0 ? (
            <>
              <div className="section-head">
                <h2>Your guesses, closest first</h2>
                {bestRank != null ? (
                  <span className="best-chip">Best: #{formatRank(bestRank)}</span>
                ) : null}
              </div>
              <ol className="guess-list">
                {closestFirst.map((g, i) => (
                  <li
                    key={`${g.order}-${g.player.id}`}
                    className={`guess-row ${g.tone}${
                      g.order === lastFreshOrderRef.current ? " fresh" : ""
                    }`}
                    style={{ animationDelay: `${Math.min(i, 10) * 0.06}s` }}
                  >
                    <span
                      className="guess-row-fill"
                      style={{
                        width: `${Math.round(closeness(g.rank, playerCount) * 100)}%`,
                      }}
                    />
                    <div className="guess-row-copy">
                      <p className="name">{g.player.name}</p>
                      <p className="meta">{playerSearchMeta(g.player)}</p>
                    </div>
                    <div className="guess-row-rank">{formatRank(g.rank)}</div>
                  </li>
                ))}
              </ol>
            </>
          ) : null}

          <div
            className={`dock${dockFocused ? " focused" : ""}${!loading ? " ready" : ""}${
              suggestionsOpen && query.trim() ? " open" : ""
            }`}
          >
            {suggestionsOpen && query.trim() ? (
              <div className="suggestions-panel">
                {suggestions.length > 0 ? (
                  <>
                    <div className="suggestions-head">
                      <span>Matches</span>
                      <span className="suggestions-count">{suggestions.length}</span>
                    </div>
                    <ul className="suggestions" role="listbox" id="suggestions">
                      {suggestions.map((p, i) => {
                        const prior = guessedById.get(p.id);
                        const locked = Boolean(prior) || pendingGuess?.id === p.id;
                        return (
                          <li
                            key={p.id}
                            role="option"
                            aria-selected={i === activeSuggestion}
                          >
                            <button
                              type="button"
                              id={`suggestion-${p.id}`}
                              className={locked ? "used" : undefined}
                              ref={(el) => {
                                suggestionRefs.current[i] = el;
                              }}
                              aria-selected={i === activeSuggestion}
                              disabled={locked}
                              onMouseDown={(e) => e.preventDefault()}
                              onMouseEnter={() => setActiveSuggestion(i)}
                              onClick={() => {
                                if (locked) return;
                                void submitGuess(p);
                              }}
                            >
                              <span className="suggestion-copy">
                                <span className="name">{p.name}</span>
                                <span className="meta">{playerSearchMeta(p)}</span>
                              </span>
                              {prior ? (
                                <span className="already">
                                  #{formatRank(prior.rank)}
                                </span>
                              ) : pendingGuess?.id === p.id ? (
                                <span className="already">…</span>
                              ) : (
                                <span className="suggestion-go" aria-hidden="true">
                                  <img
                                    src="/football-icon.png"
                                    alt=""
                                    width={22}
                                    height={22}
                                    decoding="async"
                                  />
                                </span>
                              )}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </>
                ) : (
                  <p className="suggestions-empty" id="suggestions" role="status">
                    No players match “{query.trim()}”
                  </p>
                )}
              </div>
            ) : null}
            <div className="dock-shell">
              <div className="dock-row">
                <label className="dock-field">
                  <span className="dock-search-icon" aria-hidden="true">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                      <circle
                        cx="11"
                        cy="11"
                        r="6.5"
                        stroke="currentColor"
                        strokeWidth="1.75"
                      />
                      <path
                        d="M16.2 16.2 20 20"
                        stroke="currentColor"
                        strokeWidth="1.75"
                        strokeLinecap="round"
                      />
                    </svg>
                  </span>
                  <input
                    className="dock-input"
                    type="search"
                    autoComplete="off"
                    name="player-search"
                    spellCheck={false}
                    placeholder={loading ? "Loading…" : "Search players"}
                    disabled={loading}
                    value={query}
                    aria-label="Search players"
                    aria-autocomplete="list"
                    aria-expanded={suggestionsOpen && suggestions.length > 0}
                    aria-controls="suggestions"
                    aria-activedescendant={
                      activeSuggestion >= 0 && suggestions[activeSuggestion]
                        ? `suggestion-${suggestions[activeSuggestion]!.id}`
                        : undefined
                    }
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setSuggestionsOpen(true);
                      setActiveSuggestion(-1);
                    }}
                    onFocus={() => {
                      setDockFocused(true);
                      setSuggestionsOpen(true);
                    }}
                    onKeyDown={onSearchKeyDown}
                    onBlur={() => {
                      setDockFocused(false);
                      setTimeout(() => setSuggestionsOpen(false), 120);
                    }}
                  />
                </label>
                <button
                  type="button"
                  className="guess-btn icon"
                  aria-label="Guess"
                  title="Guess"
                  disabled={
                    busy ||
                    loading ||
                    !selectedSuggestion ||
                    isPlayerLocked(selectedSuggestion.id)
                  }
                  onClick={() => {
                    if (
                      selectedSuggestion &&
                      !isPlayerLocked(selectedSuggestion.id)
                    ) {
                      void submitGuess(selectedSuggestion);
                    }
                  }}
                >
                  <img
                    src="/football-icon.png"
                    alt=""
                    width={22}
                    height={22}
                    decoding="async"
                  />
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {hintsOpen && !outcome ? (
        <div
          className="hint-sheet-backdrop"
          role="presentation"
          onClick={() => setHintsOpen(false)}
        >
          <div
            ref={hintDialogRef}
            className="hint-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="hint-sheet-title"
            tabIndex={-1}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="hint-sheet-title">Pick a hint</h2>
            <p className="hint-sheet-sub">
              {hintsLeft} remaining · each category once
            </p>
            <ul className="hint-options">
              {HINT_KINDS.map((kind) => {
                const used = usedHintKinds.has(kind);
                return (
                  <li key={kind}>
                    <button
                      type="button"
                      className="hint-option"
                      disabled={used || hintBusy || busy}
                      onClick={() => void requestHint(kind)}
                    >
                      <span>{HINT_LABELS[kind]}</span>
                      {used ? <span className="hint-option-tag">Used</span> : null}
                    </button>
                  </li>
                );
              })}
            </ul>
            <button
              type="button"
              className="btn ghost hint-sheet-close"
              onClick={() => setHintsOpen(false)}
            >
              Close
            </button>
          </div>
        </div>
      ) : null}

      {concedeOpen ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => setConcedeOpen(false)}
        >
          <div
            ref={concedeDialogRef}
            className="modal-card concede-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="concede-title"
            tabIndex={-1}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="concede-title">Reveal the secret?</h2>
            <p className="modal-lead">
              You&apos;ll see who was #1 and this puzzle will end. Your guesses stay on the
              board.
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="btn ghost"
                disabled={busy}
                onClick={() => setConcedeOpen(false)}
              >
                Keep playing
              </button>
              <button
                type="button"
                className="btn primary"
                disabled={busy}
                onClick={() => void concedePuzzle()}
              >
                Reveal secret
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {howOpen ? (
        <div className="modal-backdrop" role="presentation" onClick={() => setHowOpen(false)}>
          <form
            ref={howDialogRef}
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="how-title"
            tabIndex={-1}
            onClick={(e) => e.stopPropagation()}
            onSubmit={onHowSubmit}
          >
            <h2 id="how-title">How to play</h2>
            <ol>
              <li>Search and guess soccer players.</li>
              <li>
                Each guess gets a <strong>rank</strong> — how close it is to the secret. The
                secret is always <strong>#1</strong>.
              </li>
              <li>Lower ranks are hotter. Use nationality, clubs, and position as clues.</li>
              <li>Unlimited guesses. Win when you land on rank 1.</li>
            </ol>
            <button className="btn primary" type="submit" style={{ width: "100%" }}>
              Got it
            </button>
          </form>
        </div>
      ) : null}
    </div>
    <DailySplash
      loading={loading}
      progress={splashProgress}
      onDone={() => {}}
      onActiveChange={setSplashActive}
    />
    </>
  );
}
