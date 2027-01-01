"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { Book } from "@/lib/books";

type BookMetadata = {
  title: string;
  author: string;
  category: string;
  slug: string;
  description: string;
  language: string;
  publicationYear: number;
  publisher: string | null;
  isbn: string | null;
  pageCount: number | null;
  license: string;
  licenseUrl: string | null;
  sourceUrl: string | null;
  rightsHolder: string | null;
  attribution: string;
  canRead: boolean;
  canDownload: boolean;
  rightsConfirmed: boolean;
  tags: string[];
};

type EditableBook = Book & {
  licenseUrl?: string | null;
  sourceUrl?: string | null;
  rightsHolder?: string | null;
};

export function AdminBookMetadataForm({ book, onError }: {
  book: EditableBook;
  onError: (message: string) => void;
}) {
  const router = useRouter();
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setStatus("");
    onError("");
    const formData = new FormData(event.currentTarget);
    const pageCount = String(formData.get("pageCount") ?? "").trim();
    const metadata: BookMetadata = {
      title: String(formData.get("title") ?? ""),
      author: String(formData.get("author") ?? ""),
      category: String(formData.get("category") ?? ""),
      slug: String(formData.get("slug") ?? ""),
      description: String(formData.get("description") ?? ""),
      language: String(formData.get("language") ?? ""),
      publicationYear: Number(formData.get("publicationYear")),
      publisher: String(formData.get("publisher") ?? "").trim() || null,
      isbn: String(formData.get("isbn") ?? "").trim() || null,
      pageCount: pageCount ? Number(pageCount) : null,
      license: String(formData.get("license") ?? ""),
      licenseUrl: String(formData.get("licenseUrl") ?? "").trim() || null,
      sourceUrl: String(formData.get("sourceUrl") ?? "").trim() || null,
      rightsHolder: String(formData.get("rightsHolder") ?? "").trim() || null,
      attribution: String(formData.get("attribution") ?? ""),
      canRead: formData.get("canRead") === "on",
      canDownload: formData.get("canDownload") === "on",
      rightsConfirmed: formData.get("rightsConfirmed") === "on",
      tags: String(formData.get("tags") ?? "").split(",").map((tag) => tag.trim()).filter(Boolean),
    };

    try {
      const response = await fetch(`/api/admin/books/${book.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ metadata }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Book details could not be saved.");
      setStatus("Book details saved.");
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : "Book details could not be saved.";
      setStatus(message);
      onError(message);
    } finally {
      router.refresh();
      setBusy(false);
    }
  }

  return (
    <details className="admin-edit">
      <summary>Edit metadata</summary>
      <form className="admin-form" onSubmit={submit}>
        <div className="form-grid">
          <label>Book title<input name="title" defaultValue={book.title} required maxLength={300} /></label>
          <label>Author<input name="author" defaultValue={book.author} required maxLength={200} /></label>
          <label>Subject<input name="category" defaultValue={book.category} required maxLength={120} /></label>
          <label>URL slug<input name="slug" defaultValue={book.slug} required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" maxLength={300} /></label>
          <label>Publication year<input name="publicationYear" type="number" min={-3000} max={new Date().getFullYear()} defaultValue={book.year} required /></label>
          <label>Language<input name="language" defaultValue={book.language} required maxLength={35} /></label>
          <label>Publisher<input name="publisher" defaultValue={book.publisher === "Not specified" ? "" : book.publisher} maxLength={200} /></label>
          <label>ISBN<input name="isbn" defaultValue={book.isbn ?? ""} maxLength={32} /></label>
          <label>Page count<input name="pageCount" type="number" min="1" max="1000000" defaultValue={book.pages ?? ""} /></label>
          <label>License<input name="license" defaultValue={book.license} required maxLength={120} /></label>
          <label>License URL<input name="licenseUrl" type="url" defaultValue={book.licenseUrl ?? ""} maxLength={2048} /></label>
          <label>Source URL<input name="sourceUrl" type="url" defaultValue={book.sourceUrl ?? ""} maxLength={2048} /></label>
          <label>Rights holder<input name="rightsHolder" defaultValue={book.rightsHolder ?? ""} maxLength={200} /></label>
          <label>Attribution<input name="attribution" defaultValue={book.attribution} required maxLength={2000} /></label>
          <label>Tags<input name="tags" defaultValue={book.tags?.join(", ") ?? ""} maxLength={1600} /></label>
          <label className="form-wide">Description<textarea name="description" defaultValue={book.description} required maxLength={10000} rows={4} /></label>
        </div>
        <div className="check-options">
          <label><input type="checkbox" name="canRead" defaultChecked={book.canRead} /> Enable reading online</label>
          <label><input type="checkbox" name="canDownload" defaultChecked={book.canDownload} /> Permit downloads</label>
          <label className="rights-check"><input type="checkbox" name="rightsConfirmed" required /> I reconfirm distribution rights and the accuracy of this edition’s license, source, and attribution.</label>
        </div>
        {status && <p className="form-message" role="status">{status}</p>}
        <button className="button button-dark" type="submit" disabled={busy}>{busy ? "Saving…" : "Save metadata"}</button>
      </form>
    </details>
  );
}
