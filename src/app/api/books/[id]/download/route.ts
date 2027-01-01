import { NextResponse } from "next/server";
import { createBackblazePresignedUrl } from "@/lib/backblaze";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { books } from "@/lib/books";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    const book = books.find((item) => item.id === id);
    if (!book?.canDownload || !book.localFile) {
      return NextResponse.json({ error: "This book is not available for download." }, { status: 404 });
    }
    return NextResponse.redirect(new URL(book.localFile, _request.url), { status: 302 });
  }

  const { data: book, error } = await supabase
    .from("books")
    .select("id, title, can_download, book_files(storage_path, storage_provider, format)")
    .eq("id", id)
    .eq("is_published", true)
    .eq("can_download", true)
    .maybeSingle();
  if (error) return NextResponse.json({ error: "Unable to verify download permissions." }, { status: 500 });
  const file = book?.book_files?.[0];
  if (!book?.can_download || !file) {
    return NextResponse.json({ error: "This book is not available for download." }, { status: 404 });
  }

  if (file.storage_provider === "backblaze") {
    const safeTitle = book.title.replace(/[^a-z0-9._-]+/gi, "-").replace(/^-+|-+$/g, "").slice(0, 120) || "book";
    try {
      const signedUrl = await createBackblazePresignedUrl(file.storage_path, "GET", 60, {
        downloadFilename: `${safeTitle}.${file.format.toLocaleLowerCase()}`,
      });
      return NextResponse.redirect(signedUrl, { status: 302 });
    } catch {
      return NextResponse.json({ error: "Unable to create a protected download link." }, { status: 503 });
    }
  }

  const { data: signed, error: signingError } = await supabase.storage
    .from("book-files")
    .createSignedUrl(file.storage_path, 60, { download: true });
  if (signingError) return NextResponse.json({ error: "Unable to create a protected download link." }, { status: 500 });
  return NextResponse.redirect(signed.signedUrl, { status: 302 });
}
