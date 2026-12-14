"use client";
import { useRef, type RefObject } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
gsap.registerPlugin(useGSAP);

export function useFinaleCeremony(
  outcome: "won" | "conceded" | null,
  scopeRef: RefObject<HTMLElement | null>,
) {
  const played = useRef<"won" | "conceded" | null>(null);

  useGSAP(
    () => {
      if (!outcome) {
        played.current = null;
        return;
      }
      if (!scopeRef.current) return;
      if (played.current === outcome) return;
      played.current = outcome;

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