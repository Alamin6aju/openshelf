"use client";

import { useState, type FormEvent } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { validateBookFile, validateCoverFile } from "@/lib/validation";

function validBookSignature(file: File) {
  return file.slice(0, 8).arrayBuffer().then((buffer) => {
    const bytes = new Uint8Array(buffer);
    if (file.name.toLocaleLowerCase().endsWith(".pdf")) {
      return new TextDecoder().decode(bytes.subarray(0, 5)) === "%PDF-";
    }
    if (file.name.toLocaleLowerCase().endsWith(".txt")) return true;
    return bytes[0] === 0x50 && bytes[1] === 0x4b;
  });
}

function validCoverSignature(file: File) {
  return file.slice(0, 12).arrayBuffer().then((buffer) => {
    const bytes = new Uint8Array(buffer);
    return file.type === "image/jpeg" && bytes[0] === 0xff && bytes[1] === 0xd8 ||
      file.type === "image/png" &&
        bytes.subarray(0, 8).every((byte, index) => byte === [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a][index]) ||
      file.type === "image/webp" &&
        new TextDecoder().decode(bytes.subarray(0, 4)) === "RIFF" &&
        new TextDecoder().decode(bytes.subarray(8, 12)) === "WEBP";
  });
}

export function AdminBookForm() {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setStatus("");
    const form = event.currentTarget;
    const formData = new FormData(form);
    const bookFile = formData.get("bookFile");
    const coverValue = formData.get("coverFile");
    const coverFile = coverValue instanceof File && coverValue.size > 0 ? coverValue : null;
    if (!(bookFile instanceof File) || !validateBookFile(bookFile) || !await validBookSignature(bookFile)) {
      setStatus("Choose a valid PDF, EPUB, or TXT file no larger than 100 MB.");
      setBusy(false);
      return;
    }
    if (coverFile && (!validateCoverFile(coverFile) || !await validCoverSignature(coverFile))) {
      setStatus("Choose a valid JPG, PNG, or WebP cover no larger than 5 MB.");
      setBusy(false);
      return;
    }
    const metadata = {
      title: String(formData.get("title") ?? ""),
      author: String(formData.get("author") ?? ""),
      category: String(formData.get("category") ?? ""),
      slug: String(formData.get("slug") ?? ""),
      description: String(formData.get("description") ?? ""),
      language: String(formData.get("language") ?? ""),
      publicationYear: Number(formData.get("publicationYear")),
      publisher: String(formData.get("publisher") ?? ""),
      isbn: String(formData.get("isbn") ?? "").trim() || null,
      pageCount: String(formData.get("pageCount") ?? "").trim()
        ? Number(formData.get("pageCount"))
        : null,
      license: String(formData.get("license") ?? ""),
      licenseUrl: String(formData.get("licenseUrl") ?? "") || null,
      sourceUrl: String(formData.get("sourceUrl") ?? "") || null,
      attribution: String(formData.get("attribution") ?? ""),
      rightsHolder: String(formData.get("rightsHolder") ?? "") || null,
      canRead: formData.get("canRead") === "on",
      canDownload: formData.get("canDownload") === "on",
      rightsConfirmed: formData.get("rightsConfirmed") === "on",
      tags: String(formData.get("tags") ?? "").split(",").map((tag) => tag.trim()).filter(Boolean),
    };
    try {
      const response = await fetch("/api/admin/books", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          metadata,
          bookFile: { name: bookFile.name, type: bookFile.type, size: bookFile.size },
          coverFile: coverFile ? { name: coverFile.name, type: coverFile.type, size: coverFile.size } : null,
        }),
      });
      const result = await response.json() as {
        error?: string;
        message?: string;
        bookId?: string;
        bookFile?: {
          provider: "supabase" | "backblaze";
          path: string;
          token?: string;
          uploadUrl?: string;
          format: "PDF" | "EPUB" | "TXT";
          size: number;
          contentType: string;
        };
        coverFile?: { path: string; token: string; size: number } | null;
      };
      if (!response.ok) throw new Error(result.error ?? "Upload failed. Try again.");
      if (!result.bookFile || !result.bookId) throw new Error("The upload service could not continue. Try again.");
      const supabase = createSupabaseBrowserClient();
      if (result.bookFile.provider === "backblaze") {
        if (!result.bookFile.uploadUrl) throw new Error("The protected Backblaze B2 upload link is missing.");
        const uploadUrl = new URL(result.bookFile.uploadUrl);
        if (uploadUrl.protocol !== "https:" || !uploadUrl.hostname.endsWith(".backblazeb2.com")) {
          throw new Error("The protected upload link is invalid.");
        }
        const uploadResponse = await fetch(uploadUrl, {
          method: "PUT",
          headers: { "Content-Type": result.bookFile.contentType },
          body: bookFile,
        });
        if (!uploadResponse.ok) throw new Error("The book file could not be uploaded to Backblaze B2. Check bucket CORS settings.");
      } else {
        if (!supabase || !result.bookFile.token) {
          throw new Error("The upload service could not continue. Check Supabase browser configuration.");
        }
        const { error: uploadError } = await supabase.storage.from("book-files").uploadToSignedUrl(
          result.bookFile.path,
          result.bookFile.token,
          bookFile,
          { contentType: result.bookFile.contentType, upsert: true },
        );
        if (uploadError) throw new Error("The book file could not be uploaded to Supabase Storage.");
      }

      let coverUploaded = false;
      let coverWarning = "";
      if (coverFile && result.coverFile) {
        if (!supabase) throw new Error("The cover upload service could not continue. Check Supabase browser configuration.");
        const { error } = await supabase.storage.from("book-covers").uploadToSignedUrl(
          result.coverFile.path,
          result.coverFile.token,
          coverFile,
          { contentType: coverFile.type, upsert: true },
        );
        coverUploaded = !error;
        if (error) coverWarning = " The cover could not be uploaded; the draft will be saved without it.";
      }
      const finalizeResponse = await fetch(`/api/admin/books/${result.bookId}/files`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          format: result.bookFile.format,
          provider: result.bookFile.provider,
          size: result.bookFile.size,
          bookPath: result.bookFile.path,
          coverUploaded,
          coverPath: result.coverFile?.path ?? null,
        }),
      });
      const finalized = await finalizeResponse.json() as { error?: string; message?: string };
      if (!finalizeResponse.ok) throw new Error(finalized.error ?? "The uploaded files could not be verified.");
      setStatus(`${finalized.message ?? "Book saved as an unpublished draft."}${coverWarning}`);
      form.reset();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Upload failed. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return <form className="admin-form" onSubmit={submit}>
    <div className="form-grid">
      <label>Book title<input name="title" required maxLength={300} /></label>
      <label>Author<input name="author" required maxLength={200} /></label>
      <label>Subject<input name="category" required maxLength={120} /></label>
      <label>URL slug<input name="slug" required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" maxLength={300} /></label>
      <label>Publication year<input name="publicationYear" type="number" min={-3000} max={new Date().getFullYear()} required /></label>
      <label>Language<input name="language" defaultValue="English" required maxLength={35} /></label>
      <label>ISBN<input name="isbn" maxLength={32} /></label>
      <label>Page count<input name="pageCount" type="number" min="1" max="1000000" /></label>
      <label>Publisher<input name="publisher" maxLength={200} /></label>
      <label>License<input name="license" required placeholder="Public domain, CC BY 4.0…" maxLength={120} /></label>
      <label>License URL<input name="licenseUrl" type="url" maxLength={2048} /></label>
      <label>Source URL<input name="sourceUrl" type="url" maxLength={2048} /></label>
      <label>Rights holder<input name="rightsHolder" maxLength={200} /></label>
      <label>Tags<input name="tags" placeholder="Classic, Historical fiction…" maxLength={1600} /></label>
      <label>Attribution<input name="attribution" required maxLength={2000} /></label>
      <label className="form-wide">Description<textarea name="description" required minLength={1} maxLength={10000} rows={4} /></label>
      <label className="upload-field">Book file (PDF, EPUB, or TXT, max 100 MB)<input name="bookFile" type="file" accept=".pdf,.epub,.txt,application/pdf,application/epub+zip,text/plain" required /></label>
      <label className="upload-field">Cover image (JPG, PNG, or WebP, max 5 MB)<input name="coverFile" type="file" accept="image/jpeg,image/png,image/webp" /></label>
    </div>
    <div className="check-options">
      <label><input type="checkbox" name="canRead" /> Enable reading online after review</label>
      <label><input type="checkbox" name="canDownload" /> Permit downloads after review</label>
      <label className="rights-check"><input type="checkbox" name="rightsConfirmed" required /> I confirm that distribution of this specific edition is permitted, and I have recorded accurate license, source, and attribution information.</label>
    </div>
    {status && <p className="form-message" role="status">{status}</p>}
    <button className="button button-dark" type="submit" disabled={busy}>{busy ? "Uploading…" : "Save as draft"}</button>
  </form>;
}
