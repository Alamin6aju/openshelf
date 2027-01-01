"use client";

import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy, type RenderTask } from "pdfjs-dist";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowLeft, ArrowRight, Expand, Minus, Plus, ScanLine } from "lucide-react";
import { getSavedPage, saveReadingPage, subscribeReadingState } from "@/lib/reading-state";

GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

export function PdfJsReader({ bookId, fileUrl, title, isAuthenticated, initialPage }: { bookId: string; fileUrl: string; title: string; isAuthenticated: boolean; initialPage: number }) {
  const pageKey = `openshelf-progress-${bookId}`;
  const pageNumber = useSyncExternalStore(subscribeReadingState, () => getSavedPage(pageKey, initialPage), () => initialPage);
  const [document, setDocument] = useState<PDFDocumentProxy | null>(null);
  const [scale, setScale] = useState(1.2);
  const [fitWidth, setFitWidth] = useState(true);
  const [renderError, setRenderError] = useState("");
  const [progressError, setProgressError] = useState("");
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let disposed = false;
    const task = getDocument({ url: fileUrl });
    task.promise.then((loaded) => {
      if (!disposed) {
        setDocument(loaded);
        setRenderError("");
      }
    }).catch(() => {
      if (!disposed) setRenderError("This PDF could not be opened. Check the file and try again.");
    });
    return () => {
      disposed = true;
      void task.destroy();
    };
  }, [fileUrl]);

  useEffect(() => {
    if (!document || !canvasRef.current || !containerRef.current) return;
    let cancelled = false;
    let renderTask: RenderTask | null = null;
    document.getPage(Math.min(pageNumber, document.numPages)).then((page) => {
      if (cancelled || !canvasRef.current || !containerRef.current) return;
      const natural = page.getViewport({ scale: 1 });
      const scaleToUse = fitWidth
        ? Math.max(0.5, (containerRef.current.clientWidth - 42) / natural.width)
        : scale;
      const viewport = page.getViewport({ scale: scaleToUse });
      const canvas = canvasRef.current;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas rendering is unavailable in this browser.");
      const pixelRatio = window.devicePixelRatio || 1;
      canvas.width = Math.floor(viewport.width * pixelRatio);
      canvas.height = Math.floor(viewport.height * pixelRatio);
      canvas.style.width = `${viewport.width}px`;
      canvas.style.height = `${viewport.height}px`;
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      renderTask = page.render({ canvas, canvasContext: context, viewport });
      return renderTask.promise;
    }).then(() => {
      if (!cancelled) setRenderError("");
    }).catch((error: unknown) => {
      if (!cancelled && !(error instanceof Error && error.name === "RenderingCancelledException")) {
        setRenderError(error instanceof Error ? error.message : "This PDF page could not be rendered.");
      }
    });
    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [document, fitWidth, pageNumber, scale]);

  const goTo = useCallback((value: number) => {
    if (!document) return;
    const page = Math.max(1, Math.min(document.numPages, value));
    saveReadingPage(pageKey, page);
    if (isAuthenticated) {
      fetch(`/api/books/${bookId}/progress`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ position: { page }, percentComplete: (page / document.numPages) * 100 }),
      }).then((response) => {
        if (!response.ok) setProgressError("Reading progress could not be synced to your account.");
      }).catch(() => setProgressError("Reading progress could not be synced to your account."));
    }
  }, [bookId, document, isAuthenticated, pageKey]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.target instanceof HTMLInputElement) return;
      if (event.key === "ArrowRight" || event.key === "PageDown") {
        event.preventDefault();
        goTo(pageNumber + 1);
      } else if (event.key === "ArrowLeft" || event.key === "PageUp") {
        event.preventDefault();
        goTo(pageNumber - 1);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [goTo, pageNumber]);

  function toggleFullscreen() {
    if (!stageRef.current) return;
    if (window.document.fullscreenElement) void window.document.exitFullscreen();
    else void stageRef.current.requestFullscreen();
  }

  return (
    <div className="pdf-reader" ref={stageRef}>
      <div className="pdf-toolbar">
        <button type="button" disabled={!document || pageNumber <= 1} onClick={() => goTo(pageNumber - 1)} aria-label="Previous page"><ArrowLeft size={16} /></button>
        <label>Page <input aria-label="Current page" type="number" min="1" max={document?.numPages ?? 1} value={pageNumber} onChange={(event) => goTo(Number(event.target.value))} /></label>
        <span className="page-count">of {document?.numPages ?? "—"}</span>
        <button type="button" disabled={!document || pageNumber >= document.numPages} onClick={() => goTo(pageNumber + 1)} aria-label="Next page"><ArrowRight size={16} /></button>
        <span className="toolbar-divider" />
        <button type="button" aria-label="Zoom out" disabled={fitWidth} onClick={() => setScale((value) => Math.max(.6, value - .1))}><Minus size={15} /></button>
        <span className="zoom-value">{fitWidth ? "Fit width" : `${Math.round(scale * 100)}%`}</span>
        <button type="button" aria-label="Zoom in" disabled={fitWidth} onClick={() => setScale((value) => Math.min(2.5, value + .1))}><Plus size={15} /></button>
        <button type="button" aria-pressed={fitWidth} aria-label="Fit to width" onClick={() => setFitWidth((value) => !value)}><ScanLine size={15} /></button>
        <button type="button" aria-label="Toggle fullscreen" onClick={toggleFullscreen}><Expand size={15} /></button>
      </div>
      <div className="pdf-stage" ref={containerRef} aria-busy={!document}>
        {!document && <span className="pdf-loading" role="status">Loading PDF…</span>}
        <canvas ref={canvasRef} aria-label={`${title}, page ${pageNumber}`} />
      </div>
      {renderError && <p className="reader-error" role="alert">{renderError}</p>}
      {progressError && <p className="reader-error" role="alert">{progressError}</p>}
      <p className="reader-note">Use ← and → or Page Up and Page Down to turn pages. Your last page is saved on this device.</p>
    </div>
  );
}
