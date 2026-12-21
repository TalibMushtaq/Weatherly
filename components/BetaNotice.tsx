"use client";

import React, { useEffect, useRef, useState } from "react";
import { IS_BETA } from "@/lib/beta";
import { acknowledgeBeta, hasAcknowledgedBeta } from "@/lib/client/storage";

/**
 * First-run beta disclosure. It is intentionally shown once per browser and
 * persists an acknowledgement locally; the persistent beta badges remain.
 */
export function BetaNotice() {
  const [open, setOpen] = useState(false);
  const continueRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!IS_BETA) return;

    // Reading localStorage after mount avoids an SSR/client hydration mismatch.
    queueMicrotask(() => {
      if (!hasAcknowledgedBeta()) setOpen(true);
    });
  }, []);

  useEffect(() => {
    if (!open) return;

    continueRef.current?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") dismiss();
    }

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  function dismiss() {
    acknowledgeBeta();
    setOpen(false);
  }

  if (!IS_BETA || !open) return null;

  return (
    <div className="beta-overlay" role="presentation" onClick={dismiss}>
      <div
        className="beta-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="beta-title"
        aria-describedby="beta-description"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="beta-eyebrow">
          <span className="beta-dot" aria-hidden="true" />
          Public beta
        </div>

        <h2 id="beta-title">Weatherly is still in beta.</h2>
        <p id="beta-description">
          Forecasts are live and merged from three independent providers, but
          the design, wording, and features are still evolving.
        </p>

        <ul className="beta-list">
          <li>Expect occasional changes and rough edges.</li>
          <li>On first launch we use GPS or your network to pick a starting city.</li>
          <li>You can change or remove your location anytime under Locations.</li>
        </ul>

        <button ref={continueRef} className="beta-cta" onClick={dismiss}>
          Continue to beta
        </button>

        <p className="beta-foot">Thanks for trying Weatherly early.</p>
      </div>
    </div>
  );
}
