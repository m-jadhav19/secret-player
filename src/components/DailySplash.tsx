"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { SecretPlayerLogo } from "@/components/SecretPlayerLogo";

export const SPLASH_DAY_KEY = "sp.splash.day";
const MIN_HOLD_MS = 800;

export function todayLocalDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function splashSeenToday(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(SPLASH_DAY_KEY) === todayLocalDate();
  } catch {
    return false;
  }
}

type DailySplashProps = {
  loading: boolean;
  progress: number;
  onDone: () => void;
  onActiveChange?: (active: boolean) => void;
};

export function DailySplash({ loading, progress, onDone, onActiveChange }: DailySplashProps) {
  const [active, setActive] = useState(true);
  const [holdElapsed, setHoldElapsed] = useState(false);
  const [hero, setHero] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const dismissed = useRef(false);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useLayoutEffect(() => {
    if (splashSeenToday()) {
      setActive(false);
      onDoneRef.current();
    }
  }, []);

  useLayoutEffect(() => {
    onActiveChange?.(active);
  }, [active, onActiveChange]);

  useEffect(() => {
    if (!active) return;
    const t = window.setTimeout(() => setHoldElapsed(true), MIN_HOLD_MS);
    return () => window.clearTimeout(t);
  }, [active]);

  useEffect(() => {
    if (!active || loading || !holdElapsed || hero) return;
    setHero(true);
  }, [active, loading, holdElapsed, hero]);

  const dismiss = useCallback(() => {
    if (dismissed.current || !hero) return;
    dismissed.current = true;
    try {
      localStorage.setItem(SPLASH_DAY_KEY, todayLocalDate());
    } catch {
      /* ignore */
    }
    if (reducedMotion) {
      setActive(false);
      onDoneRef.current();
      return;
    }
    setExiting(true);
    window.setTimeout(() => {
      setActive(false);
      onDoneRef.current();
    }, 320);
  }, [hero, reducedMotion]);

  if (!active) return null;

  const stageClass = [
    "sp-splash-stage",
    hero ? "hero" : "loading",
    exiting ? "exiting" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const ariaNow = Math.min(100, Math.max(0, Math.round(progress)));
  const loadingPhase = !hero;

  return (
    <div
      className={stageClass}
      aria-hidden={exiting}
      onClick={() => hero && dismiss()}
      onKeyDown={(e) => {
        if (hero && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          dismiss();
        }
      }}
      role="presentation"
    >
      <div className="sp-splash-stack">
        <div
          className="sp-splash-logo-wrap"
          {...(loadingPhase
            ? {
                role: "progressbar" as const,
                "aria-valuemin": 0,
                "aria-valuemax": 100,
                "aria-valuenow": ariaNow,
                "aria-label": "Loading puzzle",
              }
            : {})}
        >
          <SecretPlayerLogo variant="full" staticLogo={reducedMotion} titleId="sp-splash-logo-title" />
        </div>
        <p className="sp-splash-eyebrow">Daily</p>
        <h2 className="sp-splash-title">Player Unknown</h2>
        <p className="sp-splash-status">Finding today&apos;s ghost…</p>
        <p className="sp-splash-tagline">
          Guess by similarity rank. The secret is always #1.
        </p>
        <button
          type="button"
          className="sp-splash-cta btn primary"
          onClick={(e) => {
            e.stopPropagation();
            dismiss();
          }}
        >
          Play today&apos;s puzzle
        </button>
      </div>
    </div>
  );
}