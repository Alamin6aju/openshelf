"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Book } from "@/lib/books";

type AdminBook = Book & { published: boolean; archived: boolean };

export function AdminBookList({ books }: { books: AdminBook[] }) {
  const router = useRouter();
  const [items, setItems] = useState(books);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  async function update(book: AdminBook, body: { published: boolean } | { archived: boolean }) {
    setBusyId(book.id);
    setError("");
    try {
      const response = await fetch(`/api/admin/books/${book.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not update this book.");
      setItems((current) => current.map((item) => item.id === book.id
        ? "published" in body
          ? { ...item, published: body.published }
          : { ...item, archived: body.archived, published: body.archived ? false : item.published }
        : item));
      router.refresh();
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Could not update this book.");
    } finally {
      setBusyId(null);
    }
  }

  async function remove(book: AdminBook) {
    if (!window.confirm(`Permanently delete “${book.title}” and its stored files? This cannot be undone.`)) return;
    setBusyId(book.id);
    setError("");
    try {
      const response = await fetch(`/api/admin/books/${book.id}`, { method: "DELETE" });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not delete this book.");
      setItems((current) => current.filter((item) => item.id !== book.id));
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Could not delete this book.");
    } finally {
      router.refresh();
      setBusyId(null);
    }
  }

  return (
    <div className="admin-list">
      <div className="admin-list-heading"><h2>Catalog records</h2><span>{items.length}</span></div>
      {error && <p className="form-message form-error" role="alert">{error}</p>}
      {items.length ? items.map((book) => (
        <article className="admin-book-row" key={book.id}>
          <div>
            <Link href={`/books/${book.slug}`}>{book.title}</Link>
            <span>{book.author} · {book.category}</span>
          </div>
          <span className={`status-pill ${book.published ? "published" : ""}`}>
            {book.archived ? "Archived" : book.published ? "Published" : "Draft"}
          </span>
          {book.archived
            ? <button type="button" disabled={busyId === book.id} onClick={() => update(book, { archived: false })}>{busyId === book.id ? "Saving…" : "Restore"}</button>
            : <button type="button" disabled={busyId === book.id} onClick={() => update(book, { published: !book.published })}>
                {busyId === book.id ? "Saving…" : book.published ? "Unpublish" : "Publish"}
              </button>}
          {!book.archived && <button type="button" disabled={busyId === book.id} onClick={() => update(book, { archived: true })}>{busyId === book.id ? "Saving…" : "Archive"}</button>}
          <button type="button" disabled={busyId === book.id} onClick={() => remove(book)}>{busyId === book.id ? "Saving…" : "Delete"}</button>
        </article>
      )) : <p className="admin-list-empty">No books yet. Add the first record above.</p>}
    </div>
  );
}
