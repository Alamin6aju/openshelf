const LIST_KEY = "openshelf-reading-list";

export function getReadingList() {
  if (typeof window === "undefined") return [];
  try {
    const value: unknown = JSON.parse(localStorage.getItem(LIST_KEY) ?? "[]");
    return Array.isArray(value) && value.every((item) => typeof item === "string")
      ? value as string[]
      : [];
  } catch {
    return [];
  }
}

export function isBookSaved(bookId: string) {
  return getReadingList().includes(bookId);
}

export function isBookmarked(bookId: string) {
  return typeof window !== "undefined" &&
    localStorage.getItem(`openshelf-bookmark-${bookId}`) === "true";
}

export function getSavedPage(key: string, fallback = 1) {
  if (typeof window === "undefined") return fallback;
  const stored = localStorage.getItem(key);
  if (stored === null) return fallback;
  const page = Number(stored);
  return Number.isInteger(page) && page > 0 ? page : fallback;
}

export function saveReadingPage(key: string, page: number) {
  localStorage.setItem(key, String(page));
  window.dispatchEvent(new Event("openshelf-reading-change"));
}

export function notifyReadingState() {
  window.dispatchEvent(new Event("openshelf-reading-change"));
}

export function subscribeReadingState(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("openshelf-reading-change", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("openshelf-reading-change", callback);
  };
}
