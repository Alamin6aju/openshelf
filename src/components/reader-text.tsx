"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Expand, Minus, Plus, Search } from "lucide-react";

const LINES_PER_PAGE = 240;

export function TextReader({ bookId, fileUrl, title }: { bookId: string; fileUrl: string; title: string }) {
  const storageKey = `openshelf-txt-progress-${bookId}`;
  const stageRef = useRef<HTMLDivElement>(null);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(() => {
    if (typeof window === "undefined") return 1;
    const saved = Number(window.localStorage.getItem(storageKey));
    return Number.isInteger(saved) && saved > 0 ? saved : 1;
  });
  const [fontSize, setFontSize] = useState(18);
  const [lineHeight, setLineHeight] = useState("1.8");
  const [theme, setTheme] = useState<"paper" | "sepia" | "dark">("paper");
  const [query, setQuery] = useState("");
  const [matchCount, setMatchCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    fetch(fileUrl, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("The text file could not be loaded.");
        return response.text();
      })
      .then((value) => setText(value.replace(/^\uFEFF/, "")))
      .catch((reason: unknown) => {
        if (!(reason instanceof DOMException && reason.name === "AbortError")) {
          setError(reason instanceof Error ? reason.message : "The text file could not be loaded.");
        }
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [fileUrl]);

  const lines = useMemo(() => text.split(/\r?\n/), [text]);
  const totalPages = Math.max(1, Math.ceil(lines.length / LINES_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const visibleLines = lines.slice((safePage - 1) * LINES_PER_PAGE, safePage * LINES_PER_PAGE);

  useEffect(() => {
    if (!text) return;
    if (page > totalPages) setPage(totalPages);
    window.localStorage.setItem(storageKey, String(safePage));
  }, [page, safePage, storageKey, text, totalPages]);

  useEffect(() => {
    if (!query.trim()) {
      setMatchCount(0);
      return;
    }
    const needle = query.trim().toLocaleLowerCase();
    let count = 0;
    let offset = 0;
    const lowerText = text.toLocaleLowerCase();
    while ((offset = lowerText.indexOf(needle, offset)) !== -1) {
      count += 1;
      offset += needle.length;
    }
    setMatchCount(count);
  }, [query, text]);

  function goTo(nextPage: number) {
    setPage(Math.max(1, Math.min(totalPages, nextPage)));
    stageRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }

  function findNext() {
    const needle = query.trim().toLocaleLowerCase();
    if (!needle) return;
    const lowerText = text.toLocaleLowerCase();
    const start = text.length ? lowerText.indexOf(needle, Math.max(0, (safePage - 1) * text.length / totalPages)) : -1;
    if (start >= 0) {
      const lineIndex = text.slice(0, start).split(/\r?\n/).length - 1;
      goTo(Math.floor(lineIndex / LINES_PER_PAGE) + 1);
    } else {
      const first = lowerText.indexOf(needle);
      if (first >= 0) {
        const lineIndex = text.slice(0, first).split(/\r?\n/).length - 1;
        goTo(Math.floor(lineIndex / LINES_PER_PAGE) + 1);
      }
    }
  }

  function toggleFullscreen() {
    if (!stageRef.current) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void stageRef.current.requestFullscreen();
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.target instanceof HTMLInputElement) return;
      if (event.key === "ArrowRight" || event.key === "PageDown") {
        event.preventDefault();
        setPage(Math.max(1, Math.min(totalPages, safePage + 1)));
      } else if (event.key === "ArrowLeft" || event.key === "PageUp") {
        event.preventDefault();
        setPage(Math.max(1, Math.min(totalPages, safePage - 1)));
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [safePage, totalPages]);

  function highlightedLine(line: string) {
    const needle = query.trim();
    if (!needle) return line;
    const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const parts = line.split(new RegExp(`(${escaped})`, "ig"));
    return parts.map((part, index) =>
      part.toLocaleLowerCase() === needle.toLocaleLowerCase()
        ? <mark key={index}>{part}</mark>
        : <span key={index}>{part}</span>,
    );
  }

  return (
    <div className={`txt-reader theme-${theme}`} ref={stageRef}>
      <div className="txt-toolbar">
        <button type="button" disabled={safePage <= 1} onClick={() => goTo(safePage - 1)} aria-label="Previous page"><ArrowLeft size={16} /></button>
        <label>Page <input type="number" min="1" max={totalPages} value={safePage} onChange={(event) => goTo(Number(event.target.value))} /></label>
        <span className="page-count">of {loading ? "—" : totalPages}</span>
        <button type="button" disabled={safePage >= totalPages} onClick={() => goTo(safePage + 1)} aria-label="Next page"><ArrowRight size={16} /></button>
        <span className="toolbar-divider" />
        <button type="button" aria-label="Decrease font size" onClick={() => setFontSize((value) => Math.max(14, value - 1))}><Minus size={15} /></button>
        <span className="zoom-value">{fontSize}px</span>
        <button type="button" aria-label="Increase font size" onClick={() => setFontSize((value) => Math.min(28, value + 1))}><Plus size={15} /></button>
        <label className="txt-line-height">Line height
          <select value={lineHeight} onChange={(event) => setLineHeight(event.target.value)}>
            <option value="1.4">Compact</option>
            <option value="1.8">Comfortable</option>
            <option value="2.2">Spacious</option>
          </select>
        </label>
        <div className="reader-themes" aria-label="Reading theme">
          <button type="button" aria-label="Paper theme" aria-pressed={theme === "paper"} onClick={() => setTheme("paper")}><span className="theme-dot paper" /></button>
          <button type="button" aria-label="Sepia theme" aria-pressed={theme === "sepia"} onClick={() => setTheme("sepia")}><span className="theme-dot sepia" /></button>
          <button type="button" aria-label="Dark theme" aria-pressed={theme === "dark"} onClick={() => setTheme("dark")}><span className="theme-dot dark" /></button>
        </div>
        <button type="button" aria-label="Toggle fullscreen" onClick={toggleFullscreen}><Expand size={15} /></button>
      </div>
      <div className="txt-search">
        <Search size={14} />
        <input value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") findNext(); }} placeholder="Search this book" aria-label="Search this book" />
        {query && <button type="button" onClick={findNext}>{matchCount} match{matchCount === 1 ? "" : "es"}</button>}
      </div>
      <article className="txt-stage" aria-label={title} style={{ fontSize, lineHeight }}>
        {loading && <p className="txt-loading">Loading text…</p>}
        {error && <p className="reader-error" role="alert">{error}</p>}
        {!loading && !error && visibleLines.map((line, index) => (
          <p key={`${safePage}-${index}`}>{highlightedLine(line) || "\u00a0"}</p>
        ))}
      </article>
      <p className="reader-note">Use ← and → or Page Up and Page Down to turn pages. Your position is saved on this device.</p>
    </div>
  );
}
