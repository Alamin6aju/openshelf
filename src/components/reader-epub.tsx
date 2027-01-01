"use client";

import ePub, { type Book as EpubBook, type Rendition } from "epubjs";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Bookmark, Minus, Moon, Plus, Sun } from "lucide-react";
import type { Book } from "@/lib/books";
import { notifyReadingState } from "@/lib/reading-state";

type Theme = "light" | "dark" | "sepia";
type NavigationItem = { label: string; href: string; subitems?: NavigationItem[] };

export default function EpubReader({ book, fileUrl, isAuthenticated, initialCfi }: { book: Book; fileUrl: string; isAuthenticated: boolean; initialCfi: string | null }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const renditionRef = useRef<Rendition | null>(null);
  const [toc, setToc] = useState<NavigationItem[]>([]);
  const [chapter, setChapter] = useState("");
  const [progress, setProgress] = useState(0);
  const [fontSize, setFontSize] = useState(100);
  const [lineHeight, setLineHeight] = useState(1.65);
  const [margin, setMargin] = useState(24);
  const [theme, setTheme] = useState<Theme>("light");
  const [error, setError] = useState("");
  const progressKey = `openshelf-progress-${book.id}`;

  useEffect(() => {
    if (!containerRef.current) return;
    let active = true;
    let epubBook: EpubBook | undefined;
    let progressTimer: ReturnType<typeof setTimeout> | undefined;
    const rendition = (epubBook = ePub(fileUrl)).renderTo(containerRef.current, {
      width: "100%",
      height: "100%",
      flow: "paginated",
      spread: "none",
    });
    renditionRef.current = rendition;
    epubBook.loaded.navigation.then(({ toc: contents }) => {
      if (active) setToc(contents as NavigationItem[]);
    }).catch(() => {
      if (active) setError("The table of contents could not be loaded.");
    });
    rendition.on("relocated", (location: {
      start: { percentage?: number; cfi: string; displayed: { page: number } };
    }) => {
      if (!active) return;
      const nextProgress = Math.round((location.start.percentage ?? 0) * 100);
      setProgress(nextProgress);
      setChapter(location.start.displayed.page ? `Page ${location.start.displayed.page}` : "");
      localStorage.setItem(progressKey, location.start.cfi);
      localStorage.setItem(`openshelf-progress-percent-${book.id}`, String(nextProgress));
      notifyReadingState();
      if (isAuthenticated) {
        clearTimeout(progressTimer);
        progressTimer = setTimeout(() => {
          fetch(`/api/books/${book.id}/progress`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ position: { cfi: location.start.cfi }, percentComplete: nextProgress }),
          }).then((response) => {
            if (!response.ok && active) setError("Reading progress could not be synced to your account.");
          }).catch(() => {
            if (active) setError("Reading progress could not be synced to your account.");
          });
        }, 800);
      }
    });
    const saved = localStorage.getItem(progressKey) || initialCfi;
    rendition.display(saved || undefined).catch(() => {
      if (active) setError("This EPUB could not be opened. The file may be damaged or use an unsupported layout.");
    });
    return () => {
      active = false;
      clearTimeout(progressTimer);
      rendition.destroy();
      epubBook?.destroy();
      renditionRef.current = null;
    };
  }, [book.id, fileUrl, initialCfi, isAuthenticated, progressKey]);

  useEffect(() => {
    const rendition = renditionRef.current;
    if (!rendition) return;
    const palette = theme === "dark"
      ? { background: "#18211d", color: "#e9e6dc" }
      : theme === "sepia"
        ? { background: "#f1e6d0", color: "#463d30" }
        : { background: "#fbfaf6", color: "#202a25" };
    rendition.themes.default({
      body: {
        background: `${palette.background} !important`,
        color: `${palette.color} !important`,
        "font-size": `${fontSize}% !important`,
        "line-height": `${lineHeight} !important`,
        margin: `${margin}px !important`,
      },
      p: { "line-height": `${lineHeight} !important` },
    });
  }, [fontSize, lineHeight, margin, theme]);

  function changeLocation(direction: "previous" | "next") {
    const rendition = renditionRef.current;
    if (!rendition) return;
    const action = direction === "previous" ? rendition.prev : rendition.next;
    action.call(rendition).catch(() => setError("The page could not be loaded. Try another chapter."));
  }

  function flatten(items: NavigationItem[]): NavigationItem[] {
    return items.flatMap((item) => [item, ...(item.subitems ? flatten(item.subitems) : [])]);
  }

  return (
    <div className={`epub-reader theme-${theme}`}>
      <div className="epub-toolbar">
        <div className="epub-nav"><button type="button" aria-label="Previous page" onClick={() => changeLocation("previous")}><ArrowLeft size={17} /></button><span>{chapter || book.title}</span><button type="button" aria-label="Next page" onClick={() => changeLocation("next")}><ArrowRight size={17} /></button></div>
        <div className="epub-controls">
          <label>Text <button type="button" aria-label="Decrease text size" onClick={() => setFontSize(Math.max(80, fontSize - 10))}><Minus size={13} /></button><span>{fontSize}%</span><button type="button" aria-label="Increase text size" onClick={() => setFontSize(Math.min(180, fontSize + 10))}><Plus size={13} /></button></label>
          <label>Spacing <select value={lineHeight} onChange={(event) => setLineHeight(Number(event.target.value))}><option value="1.4">Compact</option><option value="1.65">Comfortable</option><option value="1.9">Relaxed</option></select></label>
          <label>Margins <select value={margin} onChange={(event) => setMargin(Number(event.target.value))}><option value="12">Narrow</option><option value="24">Regular</option><option value="42">Wide</option></select></label>
          <div className="reader-themes" role="group" aria-label="Reading theme"><button type="button" onClick={() => setTheme("light")} aria-label="Light theme" aria-pressed={theme === "light"}><Sun size={15} /></button><button type="button" onClick={() => setTheme("sepia")} aria-label="Sepia theme" aria-pressed={theme === "sepia"}>S</button><button type="button" onClick={() => setTheme("dark")} aria-label="Dark theme" aria-pressed={theme === "dark"}><Moon size={15} /></button></div>
        </div>
      </div>
      <div className="epub-progress" role="progressbar" aria-label="Reading progress" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${progress}%` }} /></div>
      <div className="epub-workspace">
        <details className="epub-toc"><summary>Contents</summary><nav aria-label="Table of contents">{flatten(toc).map((item) => <button key={item.href} type="button" onClick={() => renditionRef.current?.display(item.href)}>{item.label}</button>)}</nav></details>
        <div className="epub-stage"><div className="epub-page" ref={containerRef} /></div>
      </div>
      {error && <p className="reader-error" role="alert">{error}</p>}
      <p className="reader-note"><Bookmark size={13} /> Your reading position is saved on this device.</p>
    </div>
  );
}
