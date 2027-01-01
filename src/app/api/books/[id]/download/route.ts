import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "The library file service is not configured." }, { status: 503 });

  const { data: book, error } = await supabase
    .from("books")
    .select("id, title, can_download, book_files(storage_path)")
    .eq("id", id)
    .eq("is_published", true)
    .eq("can_download", true)
    .maybeSingle();
  if (error) return NextResponse.json({ error: "Unable to verify download permissions." }, { status: 500 });
  if (!book?.can_download || !book.book_files?.[0]) {
    return NextResponse.json({ error: "This book is not available for download." }, { status: 404 });
  }

  const { data: signed, error: signingError } = await supabase.storage
    .from("book-files")
    .createSignedUrl(book.book_files[0].storage_path, 60, { download: true });
  if (signingError) return NextResponse.json({ error: "Unable to create a protected download link." }, { status: 500 });
  return NextResponse.redirect(signed.signedUrl, { status: 302 });
}
