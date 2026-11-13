"use client";

/**
 * components/locations/LocationSearch.tsx  — Task 11.5
 *
 * Debounced search input → /api/locations/search → dropdown.
 * Matches the .search-field / .loc-row structure from weather-app.html.
 * Keyboard-navigable (↑↓ Enter Escape).
 */

import React, { useState, useEffect, useRef, useCallback } from "react";
import type { LocationCandidate } from "@/lib/locations/types";
import { ApiError, searchLocations } from "@/lib/client/api";

export type { LocationCandidate } from "@/lib/locations/types";

export interface LocationSearchProps {
  onSelect: (candidate: LocationCandidate) => void;
  placeholder?: string;
  autoFocus?: boolean;
}

function SearchSVG() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" style={{ width: 16, height: 16, opacity: 0.6, flexShrink: 0 }}>
      <circle cx="11" cy="11" r="7" />
      <line x1="21" y1="21" x2="16.2" y2="16.2" />
    </svg>
  );
}

function SpinnerSVG() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" style={{ animation: "ls-spin 0.8s linear infinite", flexShrink: 0, opacity: 0.5 }}>
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </svg>
  );
}

export function LocationSearch({ onSelect, placeholder = "Search for a city", autoFocus = false }: LocationSearchProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<LocationCandidate[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [focusedIdx, setFocusedIdx] = useState(-1);
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const fetchResults = useCallback(async (q: string) => {
    if (q.length < 2) {
      abortRef.current?.abort();
      setLoading(false);
      setError(null);
      setResults([]);
      setOpen(false);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);
    try {
      const data = await searchLocations(q, controller.signal);
      if (controller.signal.aborted) return;
      setResults(data);
      setOpen(true);
      setFocusedIdx(-1);
    } catch (err) {
      if (controller.signal.aborted) return;
      setError(err instanceof ApiError ? err.message : "Search failed");
      setResults([]);
      setOpen(true);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => fetchResults(query), 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, fetchResults]);

  // Cancel any in-flight geocoding request when the component unmounts.
  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  function handleSelect(candidate: LocationCandidate) {
    onSelect(candidate);
    setQuery("");
    setResults([]);
    setOpen(false);
    setFocusedIdx(-1);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setFocusedIdx((prev) => Math.min(prev + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setFocusedIdx((prev) => Math.max(prev - 1, -1));
    } else if (e.key === "Enter" && focusedIdx >= 0) {
      e.preventDefault();
      handleSelect(results[focusedIdx]);
    } else if (e.key === "Escape") {
      setOpen(false);
      setFocusedIdx(-1);
    }
  }

  // Close on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (!(e.target instanceof Node)) return;
      if (!inputRef.current?.closest(".loc-search-wrap")?.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <div className="loc-search-wrap">
      {/* Input field */}
      <div className="loc-search-field">
        {loading ? <SpinnerSVG /> : <SearchSVG />}
        <input
          ref={inputRef}
          type="text"
          className="loc-search-input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => results.length > 0 && setOpen(true)}
          placeholder={placeholder}
          autoFocus={autoFocus}
          autoComplete="off"
          spellCheck={false}
          aria-label="Search for a city"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls="loc-search-results"
          role="combobox"
        />
        {query && (
          <button
            className="loc-search-clear"
            onClick={() => { setQuery(""); setResults([]); setOpen(false); inputRef.current?.focus(); }}
            aria-label="Clear search"
          >
            ×
          </button>
        )}
      </div>

      {/* Dropdown */}
      {open && (
        <ul
          id="loc-search-results"
          className="loc-search-dropdown"
          ref={listRef}
          role="listbox"
          aria-label="Location suggestions"
        >
          {error ? (
            <li className="loc-search-no-results">{error}</li>
          ) : results.length === 0 && !loading ? (
            <li className="loc-search-no-results">No cities match &ldquo;{query}&rdquo;</li>
          ) : (
            results.map((r, i) => (
              <li
                key={`${r.id ?? r.name}-${r.countryCode}-${r.latitude}`}
                role="option"
                aria-selected={focusedIdx === i}
                className={`loc-search-result${focusedIdx === i ? " loc-search-result--focused" : ""}`}
                onMouseEnter={() => setFocusedIdx(i)}
                onMouseDown={(e) => { e.preventDefault(); handleSelect(r); }}
              >
                <div className="loc-search-result__name">{r.name}</div>
                <div className="loc-search-result__meta">
                  {r.country}
                  {r.countryCode ? ` · ${r.countryCode}` : ""}
                </div>
              </li>
            ))
          )}
        </ul>
      )}

      <style>{`
        @keyframes ls-spin { to { transform: rotate(360deg); } }
        .loc-search-wrap {
          position: relative;
        }
        .loc-search-field {
          display: flex;
          align-items: center;
          gap: 10px;
          background: var(--paper-2);
          border: 1px solid var(--line-dark);
          border-radius: 12px;
          padding: 11px 14px;
        }
        .loc-search-input {
          border: none;
          background: none;
          outline: none;
          font-family: 'Inter', sans-serif;
          font-size: 14px;
          color: var(--ink);
          width: 100%;
        }
        .loc-search-input::placeholder { color: var(--ink-soft); }
        .loc-search-clear {
          background: none;
          border: none;
          cursor: pointer;
          color: var(--ink-soft);
          font-size: 18px;
          line-height: 1;
          padding: 0 2px;
          flex-shrink: 0;
        }
        .loc-search-dropdown {
          position: absolute;
          top: calc(100% + 4px);
          left: 0; right: 0;
          background: var(--paper);
          border: 1px solid var(--line-dark);
          border-radius: 12px;
          overflow-y: auto;
          max-height: min(320px, 50vh);
          z-index: 50;
          list-style: none;
          padding: 0;
          box-shadow: 0 8px 32px -8px rgba(0,0,0,0.18);
        }
        .loc-search-result {
          display: flex;
          flex-direction: column;
          gap: 2px;
          padding: 12px 14px;
          cursor: pointer;
          border-bottom: 1px solid var(--line-dark);
          transition: background 0.15s;
        }
        .loc-search-result:last-child { border-bottom: none; }
        .loc-search-result--focused,
        .loc-search-result:hover {
          background: var(--paper-2);
        }
        .loc-search-result__name {
          font-family: 'Space Grotesk', sans-serif;
          font-weight: 700;
          font-size: 15px;
          color: var(--ink);
        }
        .loc-search-result__meta {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 10.5px;
          color: var(--ink-soft);
        }
        .loc-search-no-results {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 12px;
          color: var(--ink-soft);
          padding: 20px 14px;
        }
      `}</style>
    </div>
  );
}
