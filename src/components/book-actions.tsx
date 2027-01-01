"use client";

import { useState, useSyncExternalStore } from "react";
import { Bookmark, Check, Heart } from "lucide-react";
import type { Book } from "@/lib/books";
import { getReadingList, isBookSaved, isBookmarked, notifyReadingState, subscribeReadingState } from "@/lib/reading-state";
import { setBookBookmark, setReadingListItem } from "@/app/auth/actions";

const STORAGE_KEY = "openshelf-reading-list";

export function BookActions({
  book,
  isAuthenticated = false,
  initialSaved = false,
  initialBookmarked = false,
}: {
  book: Book;
  isAuthenticated?: boolean;
  initialSaved?: boolean;
  initialBookmarked?: boolean;
}) {
  const localSaved = useSyncExternalStore(
    subscribeReadingState,
    () => isBookSaved(book.id),
    () => false,
  );
  const localBookmarked = useSyncExternalStore(
    subscribeReadingState,
    () => isBookmarked(book.id),
    () => false,
  );
  const [saved, setSaved] = useState(initialSaved);
  const [bookmarked, setBookmarked] = useState(initialBookmarked);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function toggleSaved() {
    setError("");
    if (isAuthenticated) {
      setBusy(true);
      const result = await setReadingListItem(book.id, !saved);
      setBusy(false);
      if (result.error) return setError(result.error);
      setSaved(Boolean(result.saved));
      return;
    }
    const current = getReadingList();
    const next = current.includes(book.id)
      ? current.filter((id) => id !== book.id)
      : [...current, book.id];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    notifyReadingState();
  }

  async function toggleBookmark() {
    setError("");
    if (isAuthenticated) {
      setBusy(true);
      const result = await setBookBookmark(book.id, !bookmarked);
      setBusy(false);
      if (result.error) return setError(result.error);
      setBookmarked(Boolean(result.bookmarked));
      return;
    }
    localStorage.setItem(`openshelf-bookmark-${book.id}`, String(!bookmarked));
    notifyReadingState();
  }

  const isSaved = isAuthenticated ? saved : localSaved;
  const isMarked = isAuthenticated ? bookmarked : localBookmarked;

  return (
    <div className="book-actions">
      <button type="button" className={`button button-outline ${isSaved ? "is-saved" : ""}`} onClick={toggleSaved} disabled={busy}>
        {isSaved ? <Check size={16} /> : <Heart size={16} />} {isSaved ? "In your reading list" : "Add to reading list"}
      </button>
      <button type="button" className={`button button-quiet ${isMarked ? "is-saved" : ""}`} onClick={toggleBookmark} aria-pressed={isMarked} disabled={busy}>
        <Bookmark size={16} fill={isMarked ? "currentColor" : "none"} /> {isMarked ? "Bookmarked" : "Bookmark"}
      </button>
      {error && <span className="form-message form-error" role="alert">{error}</span>}
    </div>
  );
}
