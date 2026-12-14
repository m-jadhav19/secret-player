"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { formatRank, type RankTone } from "@/lib/ui";

gsap.registerPlugin(useGSAP);

const DIGITS = "0123456789";
const STRIP = `${DIGITS}${DIGITS}${DIGITS}`;

type RankCounterProps = {
  pending: boolean;
  rank: number | null;
  tone?: RankTone;
};

export function RankCounter({ pending, rank, tone }: RankCounterProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const valueRef = useRef<HTMLSpanElement>(null);
  const reduced = useRef(false);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;

      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      reduced.current = mq.matches;

      const strips = gsap.utils.toArray<HTMLElement>(
        root.querySelectorAll("[data-rank-strip]"),
      );

      if (pending) {
        gsap.set(root, { clearProps: "color" });
        strips.forEach((strip, i) => {
          const col = strip.parentElement;
          const h = col?.clientHeight || 32;
          gsap.set(strip, { y: 0 });
          gsap.to(strip, {
            y: -h * DIGITS.length,
            duration: reduced.current ? 0.01 : 0.42 + i * 0.1,
            ease: "none",
            repeat: -1,
          });
        });
        return;
      }

      gsap.killTweensOf(strips);

      if (rank == null || !valueRef.current) return;

      if (reduced.current) {
        valueRef.current.textContent = formatRank(rank);
        return;
      }

      const start = Math.min(
        999,
        Math.max(rank + 28, rank + 18 + Math.floor(Math.random() * 70)),
      );
      const state = { n: start };
      valueRef.current.textContent = formatRank(Math.round(state.n));

      gsap.fromTo(
        root,
        { scale: 0.92, opacity: 0.55 },
        { scale: 1, opacity: 1, duration: 0.35, ease: "power2.out" },
      );

      gsap.to(state, {
        n: rank,
        duration: 0.95,
        ease: "power3.out",
        onUpdate: () => {
          if (valueRef.current) {
            valueRef.current.textContent = formatRank(Math.round(state.n));
          }
        },
        onComplete: () => {
          if (valueRef.current) valueRef.current.textContent = formatRank(rank);
        },
      });
    },
    { dependencies: [pending, rank], scope: rootRef, revertOnUpdate: true },
  );

  if (pending) {
    return (
      <div
        ref={rootRef}
        className="latest-rank pending"
        aria-label="Calculating rank"
      >
        <span className="rank-ticker" aria-hidden="true">
          {[0, 1, 2].map((col) => (
            <span key={col} className="rank-ticker-digit">
              <span data-rank-strip className="rank-ticker-strip">
                {STRIP.split("").map((d, i) => (
                  <span key={`${col}-${i}`}>{d}</span>
                ))}
              </span>
            </span>
          ))}
        </span>
      </div>
    );
  }

  return (
    <div
      ref={rootRef}
      className={`latest-rank${tone ? ` ${tone}` : ""}`}
      aria-label={rank != null ? `Rank ${formatRank(rank)}` : undefined}
    >
      <span ref={valueRef}>{rank != null ? formatRank(rank) : "—"}</span>
    </div>
  );
}
