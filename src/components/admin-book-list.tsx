"use client";

import Link from "next/link";
import { useState } from "react";
import type { Book } from "@/lib/books";

export function AdminBookList({ books }: { books: (Book & { published: boolean })[] }) {
  const [items, setItems] = useState(books);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  async function toggle(book: Book & { published: boolean }) {
    setBusyId(book.id);
    setError("");
    try {
      const response = await fetch(`/api/admin/books/${book.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ published: !book.published }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not update this book.");
      setItems((current) => current.map((item) => item.id === book.id ? { ...item, published: !item.published } : item));
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Could not update this book.");
    } finally {
      setBusyId(null);
    }
  }

  return <div className="admin-list"><div className="admin-list-heading"><h2>Catalog records</h2><span>{items.length}</span></div>{error && <p className="form-message form-error" role="alert">{error}</p>}{items.length ? items.map((book) => <article className="admin-book-row" key={book.id}><div><Link href={`/books/${book.slug}`}>{book.title}</Link><span>{book.author} · {book.category}</span></div><span className={`status-pill ${book.published ? "published" : ""}`}>{book.published ? "Published" : "Draft"}</span><button type="button" disabled={busyId === book.id} onClick={() => toggle(book)}>{busyId === book.id ? "Saving…" : book.published ? "Unpublish" : "Publish"}</button></article>) : <p className="admin-list-empty">No books yet. Add the first record above.</p>}</div>;
}
